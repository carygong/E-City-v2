export type ExerciseType =
  | 'jumping_jacks'
  | 'squats'
  | 'pushups'
  | 'high_knees'
  | 'lunges'
  | 'plank_hold'
  | 'burpees'
  | 'mountain_climbers'
  | 'situps'
  | 'wall_sit';

export type TargetUnit = 'reps' | 'seconds';

export type ExercisePanelMode = 'alarm' | 'free';

export const FREE_WORKOUT_SET_BONUS = 15;

export function getFreeWorkoutCoinRate(type: ExerciseType, unit: TargetUnit): number {
  if (unit === 'seconds') return 1;
  if (type === 'burpees' || type === 'pushups') return 3;
  return 2;
}

export type CitizenRole =
  | 'Elementary Student'
  | 'High School Student'
  | 'University Student'
  | 'Adult Worker'
  | 'Senior Worker (60+)';

export interface SurveyBreakWindow {
  id: string;
  label: string;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
}

export interface CitizenSurveyData {
  completed: boolean;
  username?: string;
  name: string;
  age: number; // 13 - 130
  role: CitizenRole;
  timezone: string;
  weekdayWakeTime: string; // 03:00 - 11:00
  weekendAlarmEnabled?: boolean;
  weekendWakeTime?: string; // 03:00 - 14:00 (when weekendAlarmEnabled is true)
  sleepTime: string; // 18:00 - 00:00 (24h, 00:00 = midnight)
  exerciseType: ExerciseType;
  exerciseTargetMode: TargetUnit;
  exerciseTargetAmount: number;
  workplace: PlaceLocation | null;
  workArrivalTime: string;
  workLeaveTime: string;
  breaks: SurveyBreakWindow[];
  email: string;
  password: string;
}

export type AppCategory = 'necessity' | 'social' | 'gaming' | 'streaming';

export interface CitizenAppItem {
  id: string;
  name: string;
  category: AppCategory;
  alwaysAllowed: boolean;
  description: string;
}

export interface WorkPeriod {
  id: string;
  label: string;
  type: 'work' | 'break';
  startTime: string; // HH:MM (24h)
  endTime: string; // HH:MM (24h)
}

export interface PlaceLocation {
  name: string;
  address: string;
  lat: number;
  lng: number;
  placeId?: string;
}

export interface LedgerEntry {
  id: string;
  timestamp: string;
  reason: string;
  coinsDelta: number;
  tag: 'exercise' | 'commute' | 'friend_bonus' | 'late_penalty' | 'discipline' | 'marketplace';
}

export interface HomeMuteState {
  active: boolean;
  durationMinutes: number; // 30 to 180
  startedAtMinutes: number;
  mutedAppIds: string[];
  overrideAttemptsCompleted: number; // 0 to 20
}

export interface CitizenCredentials {
  username: string;
  password: string;
}

export interface ExerciseAnalysisResult {
  personDetected: boolean;
  matchingExercise: boolean;
  formStage: string;
  repIncrement: number;
  formScore: number;
  coachingCue: string;
}

export interface CommuteBriefing {
  departureAdvice: string;
  pacingTip: string;
  riskOfLateness: string;
  estimatedCoins: number;
}

export type AppTheme = 'light' | 'dark';

export type AppLanguage = 'en' | 'es' | 'fr' | 'zh' | 'ja' | 'ko' | 'ru';

export interface FriendContact {
  id: string;
  name: string;
  username?: string;
  contact: string;
  relation: 'Friend' | 'Classmate' | 'Coworker' | 'Emergency';
  avatar?: AvatarConfig;
  displayTitle?: string;
}

export interface CitizenAccountPublic {
  username: string;
  displayName: string;
  displayTitle: string;
  role?: CitizenRole;
  avatar: AvatarConfig;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderName: string;
  senderSpecies: AnimalSpecies;
  senderFurColor: string;
  text: string;
  timestamp: string;
  kind: 'text' | 'cowalk_invite';
  routeLabel?: string;
}

export interface OnlineSquadMember {
  clientId: string;
  displayName: string;
  species: AnimalSpecies;
  furColor: string;
  roomId: string;
  coWalking: boolean;
}

export interface BugReportEntry {
  id: string;
  category: string;
  title: string;
  description: string;
  submittedAt: string;
  status: string;
}

export interface VacationDay {
  id: string;
  date: string; // YYYY-MM-DD
  label: string;
}

export interface PermissionPreferences {
  autoStartExerciseCamera: boolean;
  allowSosDuringLocks: boolean;
  breakReturnAlerts: boolean;
  scheduleStatusNotifications: boolean;
}

export type MarketplaceCategory = 'headgear' | 'eyewear' | 'outfits' | 'backdrops' | 'frames';
export type MarketplaceCurrency = 'coins';
export type AvatarSlot = 'headgear' | 'eyewear' | 'outfit' | 'backdrop' | 'frame' | 'companion';
export type AnimalSpecies = 'fox' | 'cat' | 'shiba' | 'panda' | 'rabbit' | 'frog' | 'owl' | 'bear';
export type FurPattern = 'classic' | 'tuxedo' | 'blush' | 'spotted';

export interface AvatarConfig {
  species: AnimalSpecies;
  furColor: string;
  pattern: FurPattern;
  expression: 'focused' | 'cheerful' | 'determined' | 'wink';
  outfit: string;
  eyewear: string;
  headgear: string;
  backdrop: string;
  frame: string;
  companion: string;
}

export interface ProfileCustomization {
  displayTitle: string;
  bio: string;
  avatar: AvatarConfig;
}

export interface MarketplaceItem {
  id: string;
  title: string;
  category: MarketplaceCategory;
  categoryLabel: string;
  currency: MarketplaceCurrency;
  price: number;
  originalPrice?: number;
  description: string;
  availability: string;
  avatarSlot: AvatarSlot;
  cosmeticId: string;
  isLimitedDaily?: boolean;
  dailyStock?: number;
  rarity?: 'Daily Deal' | 'Limited Edition' | 'Ultra Rare' | 'Standard';
}

export interface MarketplaceOrder {
  id: string;
  itemId: string;
  title: string;
  currency: MarketplaceCurrency;
  pricePaid: number;
  recipient: string;
  voucherCode: string;
  purchasedAt: string;
}

export const CITIZEN_ROLES: CitizenRole[] = [
  'Elementary Student',
  'High School Student',
  'University Student',
  'Adult Worker',
  'Senior Worker (60+)',
];

export const CITIZEN_APPS: CitizenAppItem[] = [
  {
    id: 'messages',
    name: 'Messages',
    category: 'necessity',
    alwaysAllowed: true,
    description: 'Texting & urgent citizen messaging',
  },
  {
    id: 'google_maps',
    name: 'Google Maps',
    category: 'necessity',
    alwaysAllowed: true,
    description: 'Commute route & return-to-class tracker',
  },
  {
    id: 'settings',
    name: 'Settings',
    category: 'necessity',
    alwaysAllowed: true,
    description: 'Device preferences & accessibility',
  },
  {
    id: 'phone_sos',
    name: 'Phone & SOS',
    category: 'necessity',
    alwaysAllowed: true,
    description: 'Calls & emergency contacts',
  },
  {
    id: 'pulse_social',
    name: 'Pulse Social',
    category: 'social',
    alwaysAllowed: false,
    description: 'Short-form feeds & stories',
  },
  {
    id: 'chirp_feed',
    name: 'Chirp Feed',
    category: 'social',
    alwaysAllowed: false,
    description: 'Real-time social timeline',
  },
  {
    id: 'orbit_arena',
    name: 'Orbit Arena',
    category: 'gaming',
    alwaysAllowed: false,
    description: 'Competitive multiplayer game',
  },
  {
    id: 'pixel_quest',
    name: 'Pixel Quest',
    category: 'gaming',
    alwaysAllowed: false,
    description: 'RPG mobile adventure',
  },
  {
    id: 'stream_box',
    name: 'StreamBox',
    category: 'streaming',
    alwaysAllowed: false,
    description: 'Video & entertainment streams',
  },
];

export const DEFAULT_PERIODS: WorkPeriod[] = [
  { id: 'p1', label: 'Period 1: Core Focus', type: 'work', startTime: '08:30', endTime: '10:00' },
  { id: 'b1', label: 'Morning Break', type: 'break', startTime: '10:00', endTime: '10:20' },
  { id: 'p2', label: 'Period 2: Deep Work', type: 'work', startTime: '10:20', endTime: '12:00' },
  { id: 'b2', label: 'Lunch Break', type: 'break', startTime: '12:00', endTime: '12:45' },
  { id: 'p3', label: 'Period 3: Afternoon Session', type: 'work', startTime: '12:45', endTime: '15:00' },
];

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function minutesToTime(mins: number): string {
  const wrapped = ((mins % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function buildScheduleFromSurvey(
  arrivalTime: string,
  leaveTime: string,
  breaks: SurveyBreakWindow[]
): WorkPeriod[] {
  const startMin = timeToMinutes(arrivalTime);
  const endMin = timeToMinutes(leaveTime);
  if (endMin <= startMin) {
    return [
      {
        id: 'work_main',
        label: 'Work / School Session',
        type: 'work',
        startTime: arrivalTime,
        endTime: leaveTime,
      },
    ];
  }

  const validBreaks = [...breaks]
    .filter((b) => {
      const bs = timeToMinutes(b.startTime);
      const be = timeToMinutes(b.endTime);
      return bs >= startMin && be <= endMin && be > bs;
    })
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

  const result: WorkPeriod[] = [];
  let cursor = startMin;
  let focusIdx = 1;

  for (const brk of validBreaks) {
    const bs = timeToMinutes(brk.startTime);
    const be = timeToMinutes(brk.endTime);
    if (bs > cursor) {
      result.push({
        id: `work_${focusIdx}`,
        label: `Period ${focusIdx}: Focus Session`,
        type: 'work',
        startTime: minutesToTime(cursor),
        endTime: minutesToTime(bs),
      });
      focusIdx += 1;
    }
    result.push({
      id: brk.id,
      label: brk.label || 'Break',
      type: 'break',
      startTime: brk.startTime,
      endTime: brk.endTime,
    });
    cursor = Math.max(cursor, be);
  }

  if (cursor < endMin) {
    result.push({
      id: `work_${focusIdx}`,
      label: `Period ${focusIdx}: Focus Session`,
      type: 'work',
      startTime: minutesToTime(cursor),
      endTime: minutesToTime(endMin),
    });
  }

  return result;
}
