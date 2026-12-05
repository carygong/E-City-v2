import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { WebSocket, WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const DATA_DIR = path.resolve(__dirname, '.ecity-data');
const ACCOUNTS_FILE = path.resolve(DATA_DIR, 'accounts.json');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

interface StoredCitizenAccount {
  username: string;
  usernameLower: string;
  email: string;
  passwordHash: string;
  displayName: string;
  displayTitle: string;
  bio: string;
  role?: string;
  avatar: Record<string, unknown>;
  state: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,24}$/;

function cleanUsernameInput(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/^@+/, '');
  if (!USERNAME_REGEX.test(trimmed)) return null;
  return trimmed;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  try {
    const [salt, originalHex] = storedHash.split(':');
    if (!salt || !originalHex) return false;
    const derived = crypto.scryptSync(password, salt, 64);
    const originalBuf = Buffer.from(originalHex, 'hex');
    if (derived.length !== originalBuf.length) return false;
    return crypto.timingSafeEqual(derived, originalBuf);
  } catch {
    return false;
  }
}

function signSessionToken(usernameLower: string): string {
  const payload = {
    sub: usernameLower,
    iat: Date.now(),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifySessionToken(authHeader: string | undefined): string | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payloadB64 = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payloadB64 || !sig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(payloadB64)
      .digest('base64url');
    const sigBuf = Buffer.from(sig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: number;
    };
    if (!parsed.sub || typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return null;
    }
    return parsed.sub;
  } catch {
    return null;
  }
}

function assertAccountsPathSafe(): void {
  if (!ACCOUNTS_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid accounts storage path.');
  }
}

function readAccountsStore(): StoredCitizenAccount[] {
  try {
    assertAccountsPathSafe();
    if (!fs.existsSync(ACCOUNTS_FILE)) return [];
    const raw = fs.readFileSync(ACCOUNTS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredCitizenAccount[]) : [];
  } catch {
    return [];
  }
}

function writeAccountsStore(accounts: StoredCitizenAccount[]): void {
  assertAccountsPathSafe();
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempPath = path.resolve(DATA_DIR, `accounts.${process.pid}.tmp`);
  if (!tempPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temporary storage path.');
  }
  fs.writeFileSync(tempPath, JSON.stringify(accounts, null, 2), 'utf8');
  fs.renameSync(tempPath, ACCOUNTS_FILE);
}

function toClientAccount(acc: StoredCitizenAccount) {
  return {
    username: acc.username,
    email: acc.email,
    displayName: acc.displayName,
    displayTitle: acc.displayTitle,
    bio: acc.bio,
    role: acc.role,
    avatar: acc.avatar,
    state: acc.state,
    createdAt: acc.createdAt,
    updatedAt: acc.updatedAt,
  };
}

function toPublicAccount(acc: StoredCitizenAccount) {
  return {
    username: acc.username,
    displayName: acc.displayName,
    displayTitle: acc.displayTitle,
    role: acc.role,
    avatar: acc.avatar,
  };
}

interface ServerChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  senderSpecies: string;
  senderFurColor: string;
  text: string;
  timestamp: string;
  kind: 'text' | 'cowalk_invite';
  routeLabel?: string;
}

interface ConnectedChatClient {
  ws: WebSocket;
  clientId: string;
  displayName: string;
  species: string;
  furColor: string;
  roomId: string;
  coWalking: boolean;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/accounts/register', (req, res) => {
    try {
      const body = (req.body || {}) as {
        username?: unknown;
        password?: unknown;
        email?: unknown;
        displayName?: unknown;
        displayTitle?: unknown;
        bio?: unknown;
        role?: unknown;
        avatar?: unknown;
        state?: unknown;
      };

      const username = cleanUsernameInput(body.username);
      if (!username) {
        return res.status(400).json({
          error: 'Username must be 3–24 characters using letters, numbers, dots, hyphens, or underscores.',
        });
      }

      if (typeof body.password !== 'string' || body.password.length < 4 || body.password.length > 128) {
        return res.status(400).json({
          error: 'Password must be between 4 and 128 characters.',
        });
      }

      const usernameLower = username.toLowerCase();
      const accounts = readAccountsStore();
      if (accounts.some((a) => a.usernameLower === usernameLower)) {
        return res.status(409).json({
          error: `Username "@${username}" is already taken. Choose another username or log in.`,
        });
      }

      const email = typeof body.email === 'string' ? body.email.trim().slice(0, 120) : '';
      const displayName =
        typeof body.displayName === 'string' && body.displayName.trim()
          ? body.displayName.trim().slice(0, 60)
          : username;
      const displayTitle =
        typeof body.displayTitle === 'string' && body.displayTitle.trim()
          ? body.displayTitle.trim().slice(0, 60)
          : 'Dawn Paws Walker';
      const bio = typeof body.bio === 'string' ? body.bio.trim().slice(0, 280) : '';
      const role = typeof body.role === 'string' ? body.role.trim().slice(0, 60) : undefined;
      const avatar =
        body.avatar && typeof body.avatar === 'object' && !Array.isArray(body.avatar)
          ? (body.avatar as Record<string, unknown>)
          : {};
      const state =
        body.state && typeof body.state === 'object' && !Array.isArray(body.state)
          ? (body.state as Record<string, unknown>)
          : {};

      const nowIso = new Date().toISOString();
      const created: StoredCitizenAccount = {
        username,
        usernameLower,
        email,
        passwordHash: hashPassword(body.password),
        displayName,
        displayTitle,
        bio,
        role,
        avatar,
        state,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      accounts.push(created);
      writeAccountsStore(accounts);

      const token = signSessionToken(usernameLower);
      return res.status(201).json({
        token,
        account: toClientAccount(created),
      });
    } catch {
      return res.status(500).json({ error: 'Unable to save citizen account.' });
    }
  });

  app.post('/api/accounts/login', (req, res) => {
    try {
      const body = (req.body || {}) as {
        identifier?: unknown;
        password?: unknown;
      };

      if (typeof body.identifier !== 'string' || !body.identifier.trim()) {
        return res.status(400).json({ error: 'Username or email is required.' });
      }
      if (typeof body.password !== 'string' || !body.password) {
        return res.status(400).json({ error: 'Password is required.' });
      }

      const rawId = body.identifier.trim().toLowerCase();
      const normalizedId = rawId.replace(/^@+/, '');
      const accounts = readAccountsStore();

      const matched = accounts.find(
        (acc) =>
          (acc.usernameLower === normalizedId || (acc.email && acc.email.toLowerCase() === rawId)) &&
          verifyPassword(body.password as string, acc.passwordHash)
      );

      if (!matched) {
        return res.status(401).json({
          error: 'Username/email or password did not match any saved ECITY account.',
        });
      }

      matched.updatedAt = new Date().toISOString();
      writeAccountsStore(accounts);

      const token = signSessionToken(matched.usernameLower);
      return res.json({
        token,
        account: toClientAccount(matched),
      });
    } catch {
      return res.status(500).json({ error: 'Unable to verify login credentials.' });
    }
  });

  app.get('/api/accounts/me', (req, res) => {
    const sub = verifySessionToken(req.headers.authorization);
    if (!sub) {
      return res.status(401).json({ error: 'Valid session token is required.' });
    }
    const accounts = readAccountsStore();
    const acc = accounts.find((a) => a.usernameLower === sub);
    if (!acc) {
      return res.status(404).json({ error: 'Account not found.' });
    }
    return res.json({ account: toClientAccount(acc) });
  });

  app.put('/api/accounts/me', (req, res) => {
    const sub = verifySessionToken(req.headers.authorization);
    if (!sub) {
      return res.status(401).json({ error: 'Valid session token is required.' });
    }

    try {
      const accounts = readAccountsStore();
      const idx = accounts.findIndex((a) => a.usernameLower === sub);
      if (idx === -1) {
        return res.status(404).json({ error: 'Account not found.' });
      }

      const body = (req.body || {}) as {
        newUsername?: unknown;
        newPassword?: unknown;
        email?: unknown;
        displayName?: unknown;
        displayTitle?: unknown;
        bio?: unknown;
        role?: unknown;
        avatar?: unknown;
        state?: unknown;
      };

      const target = { ...accounts[idx] };

      if (typeof body.newUsername === 'string' && body.newUsername.trim()) {
        const nextUsername = cleanUsernameInput(body.newUsername);
        if (!nextUsername) {
          return res.status(400).json({
            error: 'Username must be 3–24 characters using letters, numbers, dots, hyphens, or underscores.',
          });
        }
        const nextLower = nextUsername.toLowerCase();
        if (nextLower !== target.usernameLower && accounts.some((a) => a.usernameLower === nextLower)) {
          return res.status(409).json({
            error: `Username "@${nextUsername}" is already in use.`,
          });
        }
        target.username = nextUsername;
        target.usernameLower = nextLower;
      }

      if (typeof body.newPassword === 'string' && body.newPassword.length > 0) {
        if (body.newPassword.length < 4 || body.newPassword.length > 128) {
          return res.status(400).json({
            error: 'Password must be between 4 and 128 characters.',
          });
        }
        target.passwordHash = hashPassword(body.newPassword);
      }

      if (typeof body.email === 'string') {
        target.email = body.email.trim().slice(0, 120);
      }
      if (typeof body.displayName === 'string' && body.displayName.trim()) {
        target.displayName = body.displayName.trim().slice(0, 60);
      }
      if (typeof body.displayTitle === 'string' && body.displayTitle.trim()) {
        target.displayTitle = body.displayTitle.trim().slice(0, 60);
      }
      if (typeof body.bio === 'string') {
        target.bio = body.bio.trim().slice(0, 280);
      }
      if (typeof body.role === 'string' && body.role.trim()) {
        target.role = body.role.trim().slice(0, 60);
      }
      if (body.avatar && typeof body.avatar === 'object' && !Array.isArray(body.avatar)) {
        target.avatar = body.avatar as Record<string, unknown>;
      }
      if (body.state && typeof body.state === 'object' && !Array.isArray(body.state)) {
        target.state = body.state as Record<string, unknown>;
      }

      target.updatedAt = new Date().toISOString();
      accounts[idx] = target;
      writeAccountsStore(accounts);

      const token = signSessionToken(target.usernameLower);
      return res.json({
        token,
        account: toClientAccount(target),
      });
    } catch {
      return res.status(500).json({ error: 'Unable to update saved account.' });
    }
  });

  app.get('/api/accounts/search', (req, res) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q : '';
    const q = rawQuery.trim().replace(/^@+/, '').toLowerCase();
    const accounts = readAccountsStore();

    let matches: StoredCitizenAccount[];
    if (!q) {
      matches = [...accounts].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 12);
    } else {
      matches = accounts
        .filter(
          (acc) =>
            acc.usernameLower.includes(q) ||
            acc.displayName.toLowerCase().includes(q)
        )
        .sort((a, b) => {
          const aExact = a.usernameLower === q ? 0 : a.usernameLower.startsWith(q) ? 1 : 2;
          const bExact = b.usernameLower === q ? 0 : b.usernameLower.startsWith(q) ? 1 : 2;
          if (aExact !== bExact) return aExact - bExact;
          return a.usernameLower.localeCompare(b.usernameLower);
        })
        .slice(0, 15);
    }

    return res.json({
      accounts: matches.map(toPublicAccount),
    });
  });

  app.get('/api/accounts/lookup/:username', (req, res) => {
    const cleaned = cleanUsernameInput(req.params.username);
    if (!cleaned) {
      return res.status(400).json({ error: 'Invalid username format.' });
    }
    const lower = cleaned.toLowerCase();
    const accounts = readAccountsStore();
    const found = accounts.find((a) => a.usernameLower === lower);
    if (!found) {
      return res.status(404).json({ error: `No citizen account found for "@${cleaned}".` });
    }
    return res.json({ account: toPublicAccount(found) });
  });

  app.post('/api/exercise/verify', async (req, res) => {
    try {
      const {
        exerciseType,
        imageBase64,
        mimeType = 'image/jpeg',
        completedReps = 0,
        targetReps = 10,
        previousStage = 'ready',
      } = req.body as {
        exerciseType?: string;
        imageBase64?: string;
        mimeType?: string;
        completedReps?: number;
        targetReps?: number;
        previousStage?: string;
      };

      if (!exerciseType || !imageBase64) {
        return res.status(400).json({
          error: 'exerciseType and imageBase64 are required.',
        });
      }

      const validExercises: Record<string, string> = {
        jumping_jacks:
          'Jumping Jacks (arms raised overhead while feet jump wide, returning hands to sides)',
        squats:
          'Squats (standing upright, lowering hips back and down near parallel with balanced knees, returning upright)',
        pushups:
          'Push-ups (straight plank body lowering chest toward floor to ~90° elbows and pressing back up)',
        high_knees:
          'High Knees (running in place driving knees alternately up to hip height with upright torso)',
        lunges:
          'Lunges (split-stance step forward lowering back knee near floor with ~90° front knee, pressing back upright)',
        plank_hold:
          'Plank Hold (horizontal forearm or straight-arm plank holding straight shoulder-hip-ankle alignment)',
        burpees:
          'Burpees (dropping from standing into a squat/plank and springing back upright)',
        mountain_climbers:
          'Mountain Climbers (horizontal plank position driving alternating knees briskly toward chest)',
        situps:
          'Sit-ups (lying back with bent knees, curling torso upright toward knees and lowering back down)',
        wall_sit:
          'Wall Sit (upright back braced against wall with knees bent near 90° parallel isometric hold)',
      };

      const exerciseLabel = validExercises[exerciseType];
      if (!exerciseLabel) {
        return res.status(400).json({ error: 'Invalid exerciseType.' });
      }

      const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
      const ai = getAiClient();

      const prompt = [
        `You are an AI fitness referee verifying a morning wake-up alarm exercise: ${exerciseLabel}.`,
        `Current citizen progress: ${completedReps} of ${targetReps}. Previous detected stage: "${previousStage}".`,
        `Inspect the camera frame carefully:`,
        `1. Set personDetected=true if a human body/upper-body is clearly visible in frame.`,
        `2. Set matchingExercise=true if their posture matches performing or preparing for ${exerciseType}.`,
        `3. Classify formStage as "ready" (starting position), "active_peak" (bottom of push-up/squat/lunge/burpee, high knee or climber drive, arms-up jack, sit-up peak, or active plank/wall-sit hold), "return_complete" (completed upward return), or "unclear" (no clear exercise pose).`,
        `4. Award repIncrement=1 ONLY when the person visibly executes strong active hold or completes a valid repetition posture relative to "${previousStage}". Otherwise repIncrement=0.`,
        `5. Provide a concise 1-sentence coachingCue encouraging wake-up readiness and proper form.`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              personDetected: {
                type: Type.BOOLEAN,
                description: 'Whether a person is clearly visible in the camera frame.',
              },
              matchingExercise: {
                type: Type.BOOLEAN,
                description: 'Whether the posture matches the selected mandatory exercise.',
              },
              formStage: {
                type: Type.STRING,
                description: 'One of: ready, active_peak, return_complete, unclear',
              },
              repIncrement: {
                type: Type.INTEGER,
                description: '0 or 1 rep verified from this frame.',
              },
              formScore: {
                type: Type.INTEGER,
                description: 'Posture quality score from 0 to 100.',
              },
              coachingCue: {
                type: Type.STRING,
                description: 'One concise coaching sentence for the citizen.',
              },
            },
            required: [
              'personDetected',
              'matchingExercise',
              'formStage',
              'repIncrement',
              'formScore',
              'coachingCue',
            ],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      const safeIncrement = parsed.repIncrement > 0 ? 1 : 0;

      return res.json({
        personDetected: Boolean(parsed.personDetected),
        matchingExercise: Boolean(parsed.matchingExercise),
        formStage: typeof parsed.formStage === 'string' ? parsed.formStage : 'unclear',
        repIncrement: safeIncrement,
        formScore: typeof parsed.formScore === 'number' ? Math.max(0, Math.min(100, parsed.formScore)) : 0,
        coachingCue:
          typeof parsed.coachingCue === 'string' && parsed.coachingCue.length > 0
            ? parsed.coachingCue
            : 'Keep your frame clear and steady to verify each repetition.',
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Unable to verify exercise frame with Gemini.';
      const status =
        typeof error === 'object' && error !== null && 'status' in error && typeof (error as { status: unknown }).status === 'number'
          ? (error as { status: number }).status
          : 500;
      return res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
    }
  });

  app.post('/api/commute/briefing', async (req, res) => {
    try {
      const {
        destinationName,
        distanceMeters,
        durationSeconds,
        minutesUntilStart,
        friendName,
        wakeUpExercise,
      } = req.body as {
        destinationName?: string;
        distanceMeters?: number;
        durationSeconds?: number;
        minutesUntilStart?: number;
        friendName?: string;
        wakeUpExercise?: string;
      };

      if (!destinationName || typeof distanceMeters !== 'number' || typeof durationSeconds !== 'number') {
        return res.status(400).json({
          error: 'destinationName, distanceMeters, and durationSeconds are required.',
        });
      }

      const ai = getAiClient();
      const walkMinutes = Math.max(1, Math.round(durationSeconds / 60));
      const baseCoins = Math.max(15, Math.round(distanceMeters / 50));
      const finalCoins = friendName ? Math.round(baseCoins * 1.15) : baseCoins;

      const prompt = [
        `Generate a concise, practical morning commute briefing for a citizen walking to "${destinationName}".`,
        `Distance: ${(distanceMeters / 1000).toFixed(2)} km (${walkMinutes} min walk).`,
        `Minutes until first period starts: ${minutesUntilStart ?? 30}.`,
        `Co-walking friend: ${friendName ? `${friendName} (+15% bonus active)` : 'Solo walk'}.`,
        `Wake-up exercise completed: ${wakeUpExercise ?? 'mandatory morning set'}.`,
        `Calculate riskOfLateness ("on_track", "tight", or "late") based on whether ${walkMinutes} min walk fits inside ${minutesUntilStart ?? 30} min remaining.`,
        `Keep departureAdvice and pacingTip crisp, encouraging, and directly actionable (1-2 sentences each).`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              departureAdvice: { type: Type.STRING },
              pacingTip: { type: Type.STRING },
              riskOfLateness: { type: Type.STRING },
            },
            required: ['departureAdvice', 'pacingTip', 'riskOfLateness'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json({
        departureAdvice: parsed.departureAdvice ?? 'Head out promptly along your mapped walking route.',
        pacingTip: parsed.pacingTip ?? 'Maintain a brisk steady pace to earn full Dawn Coins on arrival.',
        riskOfLateness: parsed.riskOfLateness ?? (walkMinutes > (minutesUntilStart ?? 30) ? 'late' : 'on_track'),
        estimatedCoins: finalCoins,
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Unable to generate commute briefing.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/feedback', (req, res) => {
    const { category, title, description } = req.body as {
      category?: string;
      title?: string;
      description?: string;
    };

    if (!title || !title.trim() || !description || !description.trim()) {
      return res.status(400).json({
        error: 'Both a brief issue title and description are required.',
      });
    }

    const reportId = `BUG-${Date.now().toString(36).toUpperCase()}`;
    return res.json({
      id: reportId,
      category: typeof category === 'string' && category.trim() ? category.trim() : 'General',
      title: title.trim(),
      description: description.trim(),
      submittedAt: new Date().toISOString(),
      status: 'Logged',
    });
  });

  app.get('/api/location/reverse', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ error: 'Valid lat and lng query parameters are required.' });
    }

    const mapsKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '';
    if (mapsKey) {
      try {
        const gmpUrl = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(`${lat},${lng}`)}&key=${encodeURIComponent(mapsKey)}`;
        const gmpRes = await fetch(gmpUrl, { signal: AbortSignal.timeout(4500) });
        if (gmpRes.ok) {
          const gmpData = (await gmpRes.json()) as {
            status?: string;
            results?: Array<{
              formatted_address?: string;
              place_id?: string;
              address_components?: Array<{ long_name?: string; types?: string[] }>;
            }>;
          };
          if (gmpData.status === 'OK' && gmpData.results && gmpData.results.length > 0) {
            const top = gmpData.results[0];
            const formatted = top.formatted_address || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
            const neighborhood =
              top.address_components?.find((c) =>
                c.types?.some((t) => t === 'neighborhood' || t === 'locality' || t === 'sublocality')
              )?.long_name || formatted.split(',')[0];
            return res.json({
              name: neighborhood || 'Current Location',
              address: formatted,
              placeId: top.place_id,
              provider: 'google_geocoding',
            });
          }
        }
      } catch {
        // Fall through to Nominatim fallback
      }
    }

    try {
      const osmUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        String(lat)
      )}&lon=${encodeURIComponent(String(lng))}`;
      const osmRes = await fetch(osmUrl, {
        headers: {
          'User-Agent': 'ECITY/1.0 (citizen-location-resolver)',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(4500),
      });
      if (osmRes.ok) {
        const osmData = (await osmRes.json()) as {
          name?: string;
          display_name?: string;
          address?: {
            road?: string;
            house_number?: string;
            neighbourhood?: string;
            suburb?: string;
            city?: string;
            town?: string;
            village?: string;
            state?: string;
          };
        };
        const a = osmData.address;
        const streetPart = [a?.house_number, a?.road].filter(Boolean).join(' ').trim();
        const cityPart = a?.city || a?.town || a?.village || a?.suburb || a?.neighbourhood || '';
        const shortName =
          osmData.name || streetPart || cityPart || osmData.display_name?.split(',')[0] || 'Detected Location';
        const formatted =
          [streetPart, cityPart, a?.state].filter(Boolean).join(', ') ||
          osmData.display_name ||
          `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
        return res.json({
          name: shortName,
          address: formatted,
          provider: 'nominatim',
        });
      }
    } catch {
      // Fallback to coordinate label
    }

    return res.json({
      name: 'Detected GPS Location',
      address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
      provider: 'coordinates',
    });
  });

  const roomMessages = new Map<string, ServerChatMessage[]>();
  const connectedClients = new Map<WebSocket, ConnectedChatClient>();

  app.get('/api/friends/chat/:roomId', (req, res) => {
    const roomId = String(req.params.roomId || 'squad-lounge').slice(0, 64);
    res.json({
      roomId,
      messages: roomMessages.get(roomId) ?? [],
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  const getOnlineUsersPayload = () =>
    Array.from(connectedClients.values()).map((c) => ({
      clientId: c.clientId,
      displayName: c.displayName,
      species: c.species,
      furColor: c.furColor,
      roomId: c.roomId,
      coWalking: c.coWalking,
    }));

  const broadcastPresence = () => {
    const payload = JSON.stringify({
      type: 'presence:update',
      onlineUsers: getOnlineUsersPayload(),
    });
    for (const client of connectedClients.keys()) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  };

  httpServer.on('upgrade', (request, socket, head) => {
    const reqUrl = request.url || '/';
    const pathname = reqUrl.split('?')[0];
    if (pathname === '/ws/friends') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      try {
        const data = JSON.parse(String(raw)) as {
          type?: string;
          roomId?: string;
          clientId?: string;
          displayName?: string;
          species?: string;
          furColor?: string;
          coWalking?: boolean;
          text?: string;
          kind?: 'text' | 'cowalk_invite';
          routeLabel?: string;
        };

        if (data.type === 'room:join') {
          const roomId = (data.roomId || 'squad-lounge').slice(0, 64);
          const clientMeta: ConnectedChatClient = {
            ws,
            clientId: (data.clientId || `usr_${Date.now()}`).slice(0, 48),
            displayName: (data.displayName || 'Citizen').slice(0, 40),
            species: (data.species || 'fox').slice(0, 24),
            furColor: (data.furColor || '#EA580C').slice(0, 16),
            roomId,
            coWalking: Boolean(data.coWalking),
          };
          connectedClients.set(ws, clientMeta);

          ws.send(
            JSON.stringify({
              type: 'room:init',
              roomId,
              messages: roomMessages.get(roomId) ?? [],
              onlineUsers: getOnlineUsersPayload(),
            })
          );
          broadcastPresence();
          return;
        }

        if (data.type === 'presence:update') {
          const existing = connectedClients.get(ws);
          if (existing) {
            if (typeof data.displayName === 'string' && data.displayName.trim()) {
              existing.displayName = data.displayName.trim().slice(0, 40);
            }
            if (typeof data.species === 'string') existing.species = data.species.slice(0, 24);
            if (typeof data.furColor === 'string') existing.furColor = data.furColor.slice(0, 16);
            if (typeof data.coWalking === 'boolean') existing.coWalking = data.coWalking;
            broadcastPresence();
          }
          return;
        }

        if (data.type === 'chat:send') {
          const sender = connectedClients.get(ws);
          if (!sender) return;
          const roomId = (data.roomId || sender.roomId || 'squad-lounge').slice(0, 64);
          const cleanText = typeof data.text === 'string' ? data.text.trim().slice(0, 500) : '';
          if (!cleanText) return;

          const message: ServerChatMessage = {
            id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            roomId,
            senderId: sender.clientId,
            senderName: sender.displayName,
            senderSpecies: sender.species,
            senderFurColor: sender.furColor,
            text: cleanText,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            kind: data.kind === 'cowalk_invite' ? 'cowalk_invite' : 'text',
            routeLabel:
              typeof data.routeLabel === 'string' && data.routeLabel.trim()
                ? data.routeLabel.trim().slice(0, 80)
                : undefined,
          };

          const existingHistory = roomMessages.get(roomId) ?? [];
          const nextHistory = [...existingHistory, message].slice(-100);
          roomMessages.set(roomId, nextHistory);

          const broadcastPayload = JSON.stringify({
            type: 'chat:message',
            message,
          });
          for (const [clientWs, meta] of connectedClients.entries()) {
            if (clientWs.readyState === WebSocket.OPEN && meta.roomId === roomId) {
              clientWs.send(broadcastPayload);
            }
          }
        }
      } catch {
        // Ignore malformed WebSocket payloads
      }
    });

    ws.on('close', () => {
      if (connectedClients.delete(ws)) {
        broadcastPresence();
      }
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ECITY server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ECITY server:', err);
  process.exit(1);
});
