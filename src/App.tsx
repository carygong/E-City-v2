import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  AlertCircle,
  Bell,
  BellOff,
  BellRing,
  Briefcase,
  Calendar,
  Clock,
  Compass,
  LogIn,
  MessageSquare,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { CommuteMapPanel } from './components/CommuteMapPanel';
import { CurrencyIcon } from './components/CurrencyIcon';
import { ExerciseAlarmPanel } from './components/ExerciseAlarmPanel';
import { FocusAndHomePanel } from './components/FocusAndHomePanel';
import { FriendsChatPanel } from './components/FriendsChatPanel';
import { MarketplacePanel } from './components/MarketplacePanel';
import { OnboardingSurvey } from './components/OnboardingSurvey';
import { PixelAvatar } from './components/PixelAvatar';
import { SettingsPanel } from './components/SettingsPanel';
import { StartingScreen } from './components/StartingScreen';
import { haversineDistanceMeters, useDeviceLocation } from './hooks/useDeviceLocation';
import {
  DEFAULT_PERIODS,
  FREE_WORKOUT_SET_BONUS,
  buildScheduleFromSurvey,
  getFreeWorkoutCoinRate,
  type AppLanguage,
  type AppTheme,
  type AvatarSlot,
  type BugReportEntry,
  type CitizenCredentials,
  type CitizenSurveyData,
  type ExercisePanelMode,
  type ExerciseType,
  type FriendContact,
  type HomeMuteState,
  type LedgerEntry,
  type MarketplaceCategory,
  type MarketplaceItem,
  type MarketplaceOrder,
  type PermissionPreferences,
  type PlaceLocation,
  type ProfileCustomization,
  type TargetUnit,
  type VacationDay,
  type WorkPeriod,
  minutesToTime,
  timeToMinutes,
} from './types/civic';
import {
  DEFAULT_PROFILE_CUSTOMIZATION,
  STARTER_UNLOCKED_COSMETICS,
  makeCosmeticKey,
  normalizeProfileCustomization,
} from './utils/avatarData';
import { getLiveZonedTime } from './utils/countryTimezones';
import { getTranslations } from './utils/i18n';

type ActiveSection = 'alarm' | 'commute' | 'focus' | 'friends' | 'marketplace' | 'survey' | 'settings';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? '';
const SURVEY_STORAGE_KEY = 'civicpace_survey_v1';
const THEME_STORAGE_KEY = 'civicpace_theme_v1';
const LANG_STORAGE_KEY = 'civicpace_lang_v1';
const TZ_STORAGE_KEY = 'civicpace_tz_v1';
const EMAIL_STORAGE_KEY = 'civicpace_profile_email_v1';
const GOOGLE_STORAGE_KEY = 'civicpace_google_acct_v1';
const FRIENDS_STORAGE_KEY = 'civicpace_friends_v1';
const PERMS_STORAGE_KEY = 'civicpace_perms_v1';
const BUGS_STORAGE_KEY = 'civicpace_bugs_v1';
const LOGGED_OUT_KEY = 'civicpace_logged_out_v1';
const HOME_STORAGE_KEY = 'civicpace_home_loc_v1';
const HOME_MANUAL_KEY = 'civicpace_home_manual_v1';
const MARKET_ORDERS_KEY = 'civicpace_market_orders_v1';
const DAILY_STOCK_KEY = 'dawnpaws_daily_market_stock_v1';
const PROFILE_CUSTOM_KEY = 'civicpace_profile_custom_v1';
const UNLOCKED_COSMETICS_KEY = 'civicpace_unlocked_cosmetics_v1';
const USERNAME_STORAGE_KEY = 'civicpace_username_v1';
const WEEKEND_ALARM_ENABLED_KEY = 'civicpace_weekend_alarm_enabled_v1';
const WEEKEND_WAKE_TIME_KEY = 'civicpace_weekend_wake_time_v1';
const VACATION_DAYS_STORAGE_KEY = 'civicpace_vacation_days_v1';

interface ServerCitizenAccount {
  username: string;
  email: string;
  displayName: string;
  displayTitle: string;
  bio: string;
  role?: string;
  avatar?: ProfileCustomization['avatar'];
  state?: Record<string, unknown>;
}

const DEFAULT_HOME: PlaceLocation = {
  name: 'Home Residence',
  address: '1420 Market St, San Francisco, CA',
  lat: 37.7764,
  lng: -122.4178,
};

const DEFAULT_WORKPLACE: PlaceLocation = {
  name: 'Central Campus',
  address: '500 Van Ness Ave, San Francisco, CA',
  lat: 37.7804,
  lng: -122.4202,
};

function normalizeExerciseType(raw: unknown): ExerciseType {
  if (
    raw === 'jumping_jacks' ||
    raw === 'squats' ||
    raw === 'pushups' ||
    raw === 'high_knees' ||
    raw === 'lunges' ||
    raw === 'plank_hold' ||
    raw === 'burpees' ||
    raw === 'mountain_climbers' ||
    raw === 'situps' ||
    raw === 'wall_sit'
  ) {
    return raw;
  }
  if (raw === 'squat_jumps' || raw === 'calf_raises') return 'squats';
  if (raw === 'overhead_press') return 'pushups';
  return 'jumping_jacks';
}

function loadJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function loadInitialSurvey(): CitizenSurveyData | null {
  try {
    const raw = window.localStorage.getItem(SURVEY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CitizenSurveyData;
    if (parsed && typeof parsed === 'object' && typeof parsed.name === 'string') {
      return {
        ...parsed,
        exerciseType: normalizeExerciseType(parsed.exerciseType),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const [survey, setSurvey] = useState<CitizenSurveyData | null>(() => loadInitialSurvey());
  const [showStartScreen, setShowStartScreen] = useState<boolean>(true);
  const [activeSection, setActiveSection] = useState<ActiveSection>('alarm');
  const [settingsTab, setSettingsTab] = useState<'all' | 'profile'>('all');
  const [marketplaceCategory, setMarketplaceCategory] = useState<'all' | MarketplaceCategory>('all');
  const [showTimeSimulator, setShowTimeSimulator] = useState<boolean>(false);

  // Theme & Language (persisted)
  const [theme, setTheme] = useState<AppTheme>(() => {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const [language, setLanguage] = useState<AppLanguage>(() => {
    const stored = window.localStorage.getItem(LANG_STORAGE_KEY) as AppLanguage | null;
    if (stored && ['en', 'es', 'fr', 'zh', 'ja', 'ko', 'ru'].includes(stored)) {
      return stored;
    }
    return 'en';
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // Ignore storage errors
    }
  }, [language]);

  const t = getTranslations(language);

  // Auth / Session Lock state (Bearer token kept strictly in memory)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const skipNextAutoSyncRef = useRef<boolean>(false);
  const [loggedOut, setLoggedOut] = useState<boolean>(() => {
    return window.localStorage.getItem(LOGGED_OUT_KEY) === 'true';
  });
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  // Region timezone (defaults to survey timezone if completed)
  const [activeTimezone, setActiveTimezone] = useState<string>(() => {
    const stored = window.localStorage.getItem(TZ_STORAGE_KEY);
    if (stored) return stored;
    return survey?.timezone ?? '';
  });

  useEffect(() => {
    try {
      if (activeTimezone) {
        window.localStorage.setItem(TZ_STORAGE_KEY, activeTimezone);
      }
    } catch {
      // Ignore storage errors
    }
  }, [activeTimezone]);

  // Clock mode: automatically detect real time in the user's selected country timezone, or switch to Day Simulator
  const [useLiveClock, setUseLiveClock] = useState(true);
  const [simMinutes, setSimMinutes] = useState<number>(() =>
    survey?.completed ? timeToMinutes(survey.weekdayWakeTime) : 7 * 60
  );
  const [liveNowDate, setLiveNowDate] = useState<Date>(() => new Date());

  useEffect(() => {
    if (!useLiveClock) return;
    setLiveNowDate(new Date());
    const id = window.setInterval(() => {
      setLiveNowDate(new Date());
    }, 1000);
    return () => window.clearInterval(id);
  }, [useLiveClock]);

  const liveZonedTime = useMemo(
    () => getLiveZonedTime(activeTimezone || survey?.timezone, liveNowDate),
    [activeTimezone, liveNowDate, survey?.timezone]
  );

  const [dayPreviewMode, setDayPreviewMode] = useState<'auto' | 'weekday' | 'weekend'>('auto');
  const currentTimeMinutes = useLiveClock ? liveZonedTime.totalMinutes : simMinutes;
  const isWeekend =
    dayPreviewMode === 'auto' ? liveZonedTime.isWeekend : dayPreviewMode === 'weekend';
  const dayLabel =
    dayPreviewMode === 'auto'
      ? `${liveZonedTime.weekdayShort} · ${liveZonedTime.isWeekend ? 'Weekend' : 'Weekday'}`
      : dayPreviewMode === 'weekend'
        ? 'Weekend (Preview)'
        : 'Weekday (Preview)';

  // Phase 1: Morning Exercise Alarm (Weekday + Weekend schedule)
  const [alarmTime, setAlarmTime] = useState<string>(() =>
    survey?.completed ? survey.weekdayWakeTime : '07:00'
  );
  const [weekendAlarmEnabled, setWeekendAlarmEnabled] = useState<boolean>(() => {
    try {
      const stored = window.localStorage.getItem(WEEKEND_ALARM_ENABLED_KEY);
      if (stored === 'false') return false;
      if (stored === 'true') return true;
    } catch {
      // Ignore storage errors
    }
    return survey?.weekendAlarmEnabled ?? true;
  });
  const [weekendWakeTime, setWeekendWakeTime] = useState<string>(() => {
    try {
      const stored = window.localStorage.getItem(WEEKEND_WAKE_TIME_KEY);
      if (stored) return stored;
    } catch {
      // Ignore storage errors
    }
    return survey?.weekendWakeTime ?? '09:00';
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(WEEKEND_ALARM_ENABLED_KEY, String(weekendAlarmEnabled));
      window.localStorage.setItem(WEEKEND_WAKE_TIME_KEY, weekendWakeTime);
    } catch {
      // Ignore storage errors
    }
  }, [weekendAlarmEnabled, weekendWakeTime]);

  const alarmSuppressedForWeekend = isWeekend && !weekendAlarmEnabled;
  const effectiveWakeTime = alarmSuppressedForWeekend
    ? null
    : isWeekend
      ? weekendWakeTime
      : alarmTime;

  const [exerciseType, setExerciseType] = useState<ExerciseType>(() =>
    survey?.completed ? survey.exerciseType : 'jumping_jacks'
  );
  const [targetUnit, setTargetUnit] = useState<TargetUnit>(() =>
    survey?.completed ? survey.exerciseTargetMode : 'reps'
  );
  const [targetReps, setTargetReps] = useState<number>(() =>
    survey?.completed ? survey.exerciseTargetAmount : 20
  );
  const [completedReps, setCompletedReps] = useState<number>(0);
  const [alarmRinging, setAlarmRinging] = useState<boolean>(false);
  const [morningUnlocked, setMorningUnlocked] = useState<boolean>(false);
  const alarmAudioCtxRef = useRef<AudioContext | null>(null);

  // Anytime Free Workout (Earn Dawn Coins whenever you want, no alarm siren)
  const [exerciseMode, setExerciseMode] = useState<ExercisePanelMode>('alarm');
  const [freeExerciseType, setFreeExerciseType] = useState<ExerciseType>(() =>
    survey?.completed ? survey.exerciseType : 'jumping_jacks'
  );
  const [freeTargetUnit, setFreeTargetUnit] = useState<TargetUnit>('reps');
  const [freeTargetAmount, setFreeTargetAmount] = useState<number>(15);
  const [freeCompletedAmount, setFreeCompletedAmount] = useState<number>(0);
  const [freeSessionCoinsEarned, setFreeSessionCoinsEarned] = useState<number>(0);
  const [freeTotalSetsCompleted, setFreeTotalSetsCompleted] = useState<number>(0);
  const [freeTotalCoinsEarned, setFreeTotalCoinsEarned] = useState<number>(0);
  const freeProgressRef = useRef<{
    completed: number;
    bonusAwarded: boolean;
    sessionCoins: number;
    ledgerId: string;
  }>({
    completed: 0,
    bonusAwarded: false,
    sessionCoins: 0,
    ledgerId: `led_free_${Date.now()}`,
  });

  // Start alarm tone automatically only after leaving the starting screen with onboarding completed (unless disabled on weekends)
  useEffect(() => {
    if (alarmSuppressedForWeekend) {
      setAlarmRinging(false);
      return;
    }
    if (!showStartScreen && survey?.completed && !loggedOut && !morningUnlocked && completedReps === 0) {
      setAlarmRinging(true);
    }
  }, [
    alarmSuppressedForWeekend,
    showStartScreen,
    survey?.completed,
    loggedOut,
    morningUnlocked,
    completedReps,
  ]);

  // Persistent high-volume dual-oscillator wake-up alarm siren across all tabs/sections
  useEffect(() => {
    if (
      showStartScreen ||
      !survey?.completed ||
      loggedOut ||
      !alarmRinging ||
      morningUnlocked ||
      alarmSuppressedForWeekend
    ) {
      return;
    }

    let cancelled = false;
    const playLoudAlarmBurst = () => {
      if (cancelled) return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        if (!alarmAudioCtxRef.current) {
          alarmAudioCtxRef.current = new AudioCtx();
        }
        const ctx = alarmAudioCtxRef.current;
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }

        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-10, ctx.currentTime);
        compressor.ratio.setValueAtTime(12, ctx.currentTime);
        compressor.connect(ctx.destination);

        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.85, ctx.currentTime);
        masterGain.gain.setValueAtTime(0.85, ctx.currentTime + 0.42);
        masterGain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.52);
        masterGain.connect(compressor);

        const osc1 = ctx.createOscillator();
        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(880, ctx.currentTime);
        osc1.frequency.setValueAtTime(1240, ctx.currentTime + 0.14);
        osc1.frequency.setValueAtTime(880, ctx.currentTime + 0.28);
        osc1.connect(masterGain);

        const osc2 = ctx.createOscillator();
        osc2.type = 'square';
        osc2.frequency.setValueAtTime(440, ctx.currentTime);
        osc2.frequency.setValueAtTime(620, ctx.currentTime + 0.14);
        osc2.frequency.setValueAtTime(440, ctx.currentTime + 0.28);
        osc2.connect(masterGain);

        osc1.start(ctx.currentTime);
        osc2.start(ctx.currentTime);
        osc1.stop(ctx.currentTime + 0.53);
        osc2.stop(ctx.currentTime + 0.53);
      } catch {
        // Ignore browser autoplay restrictions until first user gesture
      }
    };

    playLoudAlarmBurst();
    const resumeOnGesture = () => {
      if (alarmAudioCtxRef.current && alarmAudioCtxRef.current.state === 'suspended') {
        void alarmAudioCtxRef.current.resume().then(() => playLoudAlarmBurst());
      }
    };
    window.addEventListener('pointerdown', resumeOnGesture);
    window.addEventListener('keydown', resumeOnGesture);
    const interval = window.setInterval(playLoudAlarmBurst, 680);
    return () => {
      cancelled = true;
      window.removeEventListener('pointerdown', resumeOnGesture);
      window.removeEventListener('keydown', resumeOnGesture);
      window.clearInterval(interval);
    };
  }, [
    alarmRinging,
    alarmSuppressedForWeekend,
    loggedOut,
    morningUnlocked,
    showStartScreen,
    survey?.completed,
  ]);

  // Phase 2: Commute, Friend Bonus & Live Device Location
  const {
    location: liveLocation,
    status: locationStatus,
    error: locationError,
    refreshLocation,
  } = useDeviceLocation();

  const [homeManuallySet, setHomeManuallySet] = useState<boolean>(() => {
    return window.localStorage.getItem(HOME_MANUAL_KEY) === 'true';
  });
  const [homeLocation, setHomeLocation] = useState<PlaceLocation>(() =>
    loadJsonStorage<PlaceLocation>(HOME_STORAGE_KEY, DEFAULT_HOME)
  );
  const [workplaceLocation, setWorkplaceLocation] = useState<PlaceLocation | null>(() =>
    survey?.completed && survey.workplace ? survey.workplace : DEFAULT_WORKPLACE
  );

  // Sync detected GPS location to Home automatically until user chooses a custom Home pin
  useEffect(() => {
    if (!liveLocation || homeManuallySet) return;
    setHomeLocation({
      name: liveLocation.name ? `Home (${liveLocation.name})` : 'Home (Detected Location)',
      address: liveLocation.address,
      lat: liveLocation.lat,
      lng: liveLocation.lng,
      placeId: liveLocation.placeId,
    });
  }, [homeManuallySet, liveLocation]);

  useEffect(() => {
    try {
      window.localStorage.setItem(HOME_STORAGE_KEY, JSON.stringify(homeLocation));
    } catch {
      // Ignore storage errors
    }
  }, [homeLocation]);

  const handleManualHomeChange = useCallback((loc: PlaceLocation) => {
    setHomeLocation(loc);
    setHomeManuallySet(true);
    try {
      window.localStorage.setItem(HOME_MANUAL_KEY, 'true');
    } catch {
      // Ignore
    }
  }, []);

  const handleSetCurrentAsHome = useCallback(() => {
    if (!liveLocation) {
      refreshLocation();
      return;
    }
    setHomeLocation({
      name: liveLocation.name ? `Home (${liveLocation.name})` : 'Home (Current GPS)',
      address: liveLocation.address,
      lat: liveLocation.lat,
      lng: liveLocation.lng,
      placeId: liveLocation.placeId,
    });
    setHomeManuallySet(false);
    try {
      window.localStorage.removeItem(HOME_MANUAL_KEY);
    } catch {
      // Ignore
    }
  }, [liveLocation, refreshLocation]);

  const distanceFromHomeMeters = useMemo(
    () => (liveLocation ? Math.round(haversineDistanceMeters(liveLocation, homeLocation)) : null),
    [homeLocation, liveLocation]
  );
  const distanceFromWorkMeters = useMemo(
    () =>
      liveLocation && workplaceLocation
        ? Math.round(haversineDistanceMeters(liveLocation, workplaceLocation))
        : null,
    [liveLocation, workplaceLocation]
  );

  const [friends, setFriends] = useState<FriendContact[]>(() =>
    loadJsonStorage<FriendContact[]>(FRIENDS_STORAGE_KEY, [
      { id: 'fr_alex', name: 'Alex Rivera', contact: 'alex.rivera@campus.edu', relation: 'Friend' },
    ])
  );
  useEffect(() => {
    try {
      window.localStorage.setItem(FRIENDS_STORAGE_KEY, JSON.stringify(friends));
    } catch {
      // Ignore
    }
  }, [friends]);

  const [friendName, setFriendName] = useState<string>('Alex Rivera');
  const [friendCoWalking, setFriendCoWalking] = useState<boolean>(false);
  const [walkProgressPct, setWalkProgressPct] = useState<number>(0);
  const [arrivedAtWork, setArrivedAtWork] = useState<boolean>(false);
  const [isAtHome, setIsAtHome] = useState<boolean>(false);
  const [commuteTrackingActive, setCommuteTrackingActive] = useState<boolean>(false);
  const [trackedMetersWalked, setTrackedMetersWalked] = useState<number>(0);
  const [trackedTrail, setTrackedTrail] = useState<google.maps.LatLngLiteral[]>([]);
  const [trackingElapsedSeconds, setTrackingElapsedSeconds] = useState<number>(0);
  const lastTrackedGpsRef = useRef<google.maps.LatLngLiteral | null>(null);
  const pendingRewardMetersRef = useRef<number>(0);

  // Auto-detect At Home vs At Workplace/School from live GPS geofence (150m radius)
  useEffect(() => {
    if (!liveLocation) return;
    if (distanceFromWorkMeters !== null && distanceFromWorkMeters <= 150) {
      setArrivedAtWork(true);
      setIsAtHome(false);
    } else if (distanceFromHomeMeters !== null && distanceFromHomeMeters <= 150) {
      setIsAtHome(true);
      setArrivedAtWork(false);
    } else {
      setIsAtHome(false);
    }
  }, [distanceFromHomeMeters, distanceFromWorkMeters, liveLocation]);

  const [coins, setCoins] = useState<number>(80);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [marketplaceOrders, setMarketplaceOrders] = useState<MarketplaceOrder[]>(() =>
    loadJsonStorage<MarketplaceOrder[]>(MARKET_ORDERS_KEY, [])
  );
  const [dailyStockRecord, setDailyStockRecord] = useState<{
    dateKey: string;
    counts: Record<string, number>;
  }>(() =>
    loadJsonStorage<{ dateKey: string; counts: Record<string, number> }>(DAILY_STOCK_KEY, {
      dateKey: '',
      counts: {},
    })
  );

  const activeDailyCounts = useMemo(
    () => (dailyStockRecord.dateKey === liveZonedTime.dateKey ? dailyStockRecord.counts : {}),
    [dailyStockRecord, liveZonedTime.dateKey]
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(MARKET_ORDERS_KEY, JSON.stringify(marketplaceOrders));
      window.localStorage.setItem(DAILY_STOCK_KEY, JSON.stringify(dailyStockRecord));
    } catch {
      // Ignore storage errors
    }
  }, [dailyStockRecord, marketplaceOrders]);

  // Phase 3 & 4: Work Periods, Home Mute, Bedtime & Settings State
  const [periods, setPeriods] = useState<WorkPeriod[]>(() =>
    survey?.completed
      ? buildScheduleFromSurvey(survey.workArrivalTime, survey.workLeaveTime, survey.breaks)
      : DEFAULT_PERIODS
  );
  const [bedtime, setBedtime] = useState<string>(() =>
    survey?.completed ? survey.sleepTime : '22:30'
  );
  const [credentials, setCredentials] = useState<CitizenCredentials>(() => ({
    username:
      survey?.username ||
      window.localStorage.getItem(USERNAME_STORAGE_KEY) ||
      'citizen01',
    password: survey?.password || 'focus2026',
  }));

  useEffect(() => {
    try {
      if (credentials.username) {
        window.localStorage.setItem(USERNAME_STORAGE_KEY, credentials.username);
      }
    } catch {
      // Ignore storage errors
    }
  }, [credentials.username]);
  const [profileEmail, setProfileEmail] = useState<string>(() => {
    return window.localStorage.getItem(EMAIL_STORAGE_KEY) || survey?.email || '';
  });
  const [googleAccount, setGoogleAccount] = useState<string>(() => {
    return window.localStorage.getItem(GOOGLE_STORAGE_KEY) || '';
  });
  const [permissionPrefs, setPermissionPrefs] = useState<PermissionPreferences>(() => {
    const loaded = loadJsonStorage<Partial<PermissionPreferences>>(PERMS_STORAGE_KEY, {});
    return {
      autoStartExerciseCamera: loaded.autoStartExerciseCamera ?? true,
      allowSosDuringLocks: loaded.allowSosDuringLocks ?? true,
      breakReturnAlerts: loaded.breakReturnAlerts ?? true,
      scheduleStatusNotifications: loaded.scheduleStatusNotifications ?? true,
    };
  });
  const [vacationDays, setVacationDays] = useState<VacationDay[]>(() =>
    loadJsonStorage<VacationDay[]>(VACATION_DAYS_STORAGE_KEY, [])
  );
  const [bugReports, setBugReports] = useState<BugReportEntry[]>(() =>
    loadJsonStorage<BugReportEntry[]>(BUGS_STORAGE_KEY, [])
  );
  const [profileCustomization, setProfileCustomization] = useState<ProfileCustomization>(() =>
    normalizeProfileCustomization(
      loadJsonStorage<unknown>(PROFILE_CUSTOM_KEY, DEFAULT_PROFILE_CUSTOMIZATION)
    )
  );
  const [unlockedCosmetics, setUnlockedCosmetics] = useState<string[]>(() =>
    loadJsonStorage<string[]>(UNLOCKED_COSMETICS_KEY, STARTER_UNLOCKED_COSMETICS)
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(EMAIL_STORAGE_KEY, profileEmail);
      window.localStorage.setItem(GOOGLE_STORAGE_KEY, googleAccount);
      window.localStorage.setItem(PERMS_STORAGE_KEY, JSON.stringify(permissionPrefs));
      window.localStorage.setItem(VACATION_DAYS_STORAGE_KEY, JSON.stringify(vacationDays));
      window.localStorage.setItem(BUGS_STORAGE_KEY, JSON.stringify(bugReports));
      window.localStorage.setItem(PROFILE_CUSTOM_KEY, JSON.stringify(profileCustomization));
      window.localStorage.setItem(UNLOCKED_COSMETICS_KEY, JSON.stringify(unlockedCosmetics));
    } catch {
      // Ignore
    }
  }, [
    bugReports,
    googleAccount,
    permissionPrefs,
    profileCustomization,
    profileEmail,
    unlockedCosmetics,
    vacationDays,
  ]);

  const [homeMute, setHomeMute] = useState<HomeMuteState>({
    active: false,
    durationMinutes: 60,
    startedAtMinutes: 17 * 60,
    mutedAppIds: [],
    overrideAttemptsCompleted: 0,
  });

  const buildAccountPayload = useCallback(
    (overrides?: {
      survey?: CitizenSurveyData | null;
      email?: string;
      username?: string;
    }) => {
      const targetSurvey = overrides?.survey !== undefined ? overrides.survey : survey;
      const targetEmail = overrides?.email ?? (targetSurvey?.email || profileEmail);
      const targetUsername = overrides?.username ?? credentials.username;
      return {
        email: targetEmail,
        displayName: targetSurvey?.name || targetUsername,
        displayTitle: profileCustomization.displayTitle,
        bio: profileCustomization.bio,
        role: targetSurvey?.role,
        avatar: profileCustomization.avatar,
        state: {
          survey: targetSurvey,
          profileEmail: targetEmail,
          googleAccount,
          profileCustomization,
          unlockedCosmetics,
          coins,
          ledger: ledger.slice(0, 80),
          marketplaceOrders: marketplaceOrders.slice(0, 60),
          dailyStockRecord,
          friends,
          periods,
          bedtime,
          activeTimezone: targetSurvey?.timezone || activeTimezone,
          language,
          theme,
          permissionPrefs,
          homeLocation,
          workplaceLocation: targetSurvey?.workplace || workplaceLocation,
          weekendAlarmEnabled,
          weekendWakeTime,
          vacationDays,
          freeTotalSetsCompleted,
          freeTotalCoinsEarned,
        },
      };
    },
    [
      activeTimezone,
      bedtime,
      coins,
      credentials.username,
      dailyStockRecord,
      freeTotalCoinsEarned,
      freeTotalSetsCompleted,
      friends,
      googleAccount,
      homeLocation,
      language,
      ledger,
      marketplaceOrders,
      periods,
      permissionPrefs,
      profileCustomization,
      profileEmail,
      survey,
      theme,
      unlockedCosmetics,
      vacationDays,
      weekendAlarmEnabled,
      weekendWakeTime,
      workplaceLocation,
    ]
  );

  const applySavedAccount = useCallback(
    (account: ServerCitizenAccount, passwordValue?: string) => {
      skipNextAutoSyncRef.current = true;
      const savedState = (account.state ?? {}) as Record<string, unknown>;
      const rawSurvey = (savedState.survey ?? null) as CitizenSurveyData | null;
      const normalizedSurvey: CitizenSurveyData | null =
        rawSurvey && typeof rawSurvey === 'object' && typeof rawSurvey.name === 'string'
          ? {
              ...rawSurvey,
              username: rawSurvey.username || account.username,
              exerciseType: normalizeExerciseType(rawSurvey.exerciseType),
            }
          : null;

      setSurvey(normalizedSurvey);
      try {
        if (normalizedSurvey) {
          window.localStorage.setItem(SURVEY_STORAGE_KEY, JSON.stringify(normalizedSurvey));
        } else {
          window.localStorage.removeItem(SURVEY_STORAGE_KEY);
        }
        window.localStorage.removeItem(LOGGED_OUT_KEY);
      } catch {
        // Ignore storage errors
      }

      setCredentials((prev) => ({
        username: account.username,
        password: passwordValue ?? normalizedSurvey?.password ?? prev.password,
      }));
      setProfileEmail(
        typeof savedState.profileEmail === 'string'
          ? savedState.profileEmail
          : account.email || normalizedSurvey?.email || ''
      );
      if (typeof savedState.googleAccount === 'string') {
        setGoogleAccount(savedState.googleAccount);
      }

      const rawCustom = savedState.profileCustomization ?? {
        displayTitle: account.displayTitle,
        bio: account.bio,
        avatar: account.avatar,
      };
      setProfileCustomization(normalizeProfileCustomization(rawCustom));

      if (Array.isArray(savedState.unlockedCosmetics)) {
        setUnlockedCosmetics(savedState.unlockedCosmetics as string[]);
      }
      if (typeof savedState.coins === 'number') {
        setCoins(savedState.coins);
      } else if (typeof savedState.points === 'number' || typeof savedState.tokens === 'number') {
        const legacyPoints = typeof savedState.points === 'number' ? savedState.points : 0;
        const legacyTokens = typeof savedState.tokens === 'number' ? savedState.tokens : 0;
        setCoins(legacyPoints + legacyTokens * 10);
      }
      if (Array.isArray(savedState.ledger)) {
        const normalizedLedger: LedgerEntry[] = (
          savedState.ledger as Array<Record<string, unknown>>
        ).map((entry) => {
          const coinsDelta =
            typeof entry.coinsDelta === 'number'
              ? entry.coinsDelta
              : (typeof entry.pointsDelta === 'number' ? entry.pointsDelta : 0) +
                (typeof entry.tokensDelta === 'number' ? entry.tokensDelta * 10 : 0);
          return {
            id: String(entry.id || `led_${Math.random().toString(36).slice(2, 8)}`),
            timestamp: String(entry.timestamp || ''),
            reason: String(entry.reason || ''),
            coinsDelta,
            tag: (entry.tag === 'exchange'
              ? 'discipline'
              : entry.tag || 'discipline') as LedgerEntry['tag'],
          };
        });
        setLedger(normalizedLedger);
      }
      if (Array.isArray(savedState.marketplaceOrders)) {
        const normalizedOrders: MarketplaceOrder[] = (
          savedState.marketplaceOrders as Array<Record<string, unknown>>
        ).map((ord) => ({
          id: String(ord.id || ''),
          itemId: String(ord.itemId || ''),
          title: String(ord.title || ''),
          currency: 'coins',
          pricePaid:
            typeof ord.pricePaid === 'number'
              ? ord.currency === 'tokens'
                ? ord.pricePaid * 10
                : ord.pricePaid
              : 0,
          recipient: String(ord.recipient || 'Your Account'),
          voucherCode: String(ord.voucherCode || ''),
          purchasedAt: String(ord.purchasedAt || ''),
        }));
        setMarketplaceOrders(normalizedOrders);
      }
      if (
        savedState.dailyStockRecord &&
        typeof savedState.dailyStockRecord === 'object'
      ) {
        setDailyStockRecord(
          savedState.dailyStockRecord as { dateKey: string; counts: Record<string, number> }
        );
      }
      if (Array.isArray(savedState.friends)) {
        setFriends(savedState.friends as FriendContact[]);
      }
      if (Array.isArray(savedState.periods)) {
        setPeriods(savedState.periods as WorkPeriod[]);
      } else if (normalizedSurvey?.completed) {
        setPeriods(
          buildScheduleFromSurvey(
            normalizedSurvey.workArrivalTime,
            normalizedSurvey.workLeaveTime,
            normalizedSurvey.breaks
          )
        );
      }
      if (typeof savedState.bedtime === 'string') {
        setBedtime(savedState.bedtime);
      } else if (normalizedSurvey?.completed) {
        setBedtime(normalizedSurvey.sleepTime);
      }
      if (typeof savedState.activeTimezone === 'string') {
        setActiveTimezone(savedState.activeTimezone);
      } else if (normalizedSurvey?.timezone) {
        setActiveTimezone(normalizedSurvey.timezone);
      }
      if (
        typeof savedState.language === 'string' &&
        ['en', 'es', 'fr', 'zh', 'ja', 'ko', 'ru'].includes(savedState.language)
      ) {
        setLanguage(savedState.language as AppLanguage);
      }
      if (savedState.theme === 'dark' || savedState.theme === 'light') {
        setTheme(savedState.theme);
      }
      if (savedState.permissionPrefs && typeof savedState.permissionPrefs === 'object') {
        const loadedPerms = savedState.permissionPrefs as Partial<PermissionPreferences>;
        setPermissionPrefs({
          autoStartExerciseCamera: loadedPerms.autoStartExerciseCamera ?? true,
          allowSosDuringLocks: loadedPerms.allowSosDuringLocks ?? true,
          breakReturnAlerts: loadedPerms.breakReturnAlerts ?? true,
          scheduleStatusNotifications: loadedPerms.scheduleStatusNotifications ?? true,
        });
      }
      if (Array.isArray(savedState.vacationDays)) {
        setVacationDays(savedState.vacationDays as VacationDay[]);
      }
      if (savedState.homeLocation && typeof savedState.homeLocation === 'object') {
        setHomeLocation(savedState.homeLocation as PlaceLocation);
      }
      if (savedState.workplaceLocation && typeof savedState.workplaceLocation === 'object') {
        setWorkplaceLocation(savedState.workplaceLocation as PlaceLocation);
      } else if (normalizedSurvey?.workplace) {
        setWorkplaceLocation(normalizedSurvey.workplace);
      }

      if (typeof savedState.freeTotalSetsCompleted === 'number') {
        setFreeTotalSetsCompleted(savedState.freeTotalSetsCompleted);
      }
      if (typeof savedState.freeTotalCoinsEarned === 'number') {
        setFreeTotalCoinsEarned(savedState.freeTotalCoinsEarned);
      }

      if (normalizedSurvey?.completed) {
        setAlarmTime(normalizedSurvey.weekdayWakeTime);
        setExerciseType(normalizedSurvey.exerciseType);
        setTargetUnit(normalizedSurvey.exerciseTargetMode);
        setTargetReps(normalizedSurvey.exerciseTargetAmount);
      }

      const nextWeekendEnabled =
        typeof savedState.weekendAlarmEnabled === 'boolean'
          ? savedState.weekendAlarmEnabled
          : normalizedSurvey?.weekendAlarmEnabled ?? true;
      const nextWeekendWake =
        typeof savedState.weekendWakeTime === 'string'
          ? savedState.weekendWakeTime
          : normalizedSurvey?.weekendWakeTime ?? '09:00';
      setWeekendAlarmEnabled(nextWeekendEnabled);
      setWeekendWakeTime(nextWeekendWake);

      setLoggedOut(false);
      setShowStartScreen(false);
      setActiveSection('alarm');
    },
    []
  );

  // Sync account updates automatically whenever signed in with a server Bearer token
  useEffect(() => {
    if (!authToken) return;
    if (skipNextAutoSyncRef.current) {
      skipNextAutoSyncRef.current = false;
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        await fetch('/api/accounts/me', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(buildAccountPayload()),
        });
      } catch {
        // Ignore transient background sync errors
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [authToken, buildAccountPayload]);

  const handleLoginAccount = useCallback(
    async (
      identifier: string,
      passwordInput: string
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch('/api/accounts/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            identifier: identifier.trim(),
            password: passwordInput,
          }),
        });
        const data = (await res.json()) as {
          token?: string;
          account?: ServerCitizenAccount;
          error?: string;
        };

        if (res.ok && data.token && data.account) {
          setAuthToken(data.token);
          applySavedAccount(data.account, passwordInput);
          return { ok: true };
        }

        // Seamless migration: if a user already had local credentials before backend saving existed, register & save them
        const idClean = identifier.trim().replace(/^@+/, '').toLowerCase();
        const matchesLocal =
          idClean === credentials.username.toLowerCase() ||
          (survey?.email && idClean === survey.email.trim().toLowerCase()) ||
          (profileEmail && idClean === profileEmail.trim().toLowerCase());
        const matchesLocalPass =
          passwordInput === credentials.password ||
          (survey?.password && passwordInput === survey.password);

        if (survey?.completed && matchesLocal && matchesLocalPass) {
          const regRes = await fetch('/api/accounts/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              username: credentials.username,
              password: passwordInput,
              ...buildAccountPayload(),
            }),
          });
          const regData = (await regRes.json()) as {
            token?: string;
            account?: ServerCitizenAccount;
          };
          if (regRes.ok && regData.token && regData.account) {
            setAuthToken(regData.token);
            applySavedAccount(regData.account, passwordInput);
            return { ok: true };
          }
        }

        return {
          ok: false,
          error: data.error || 'Username/email or password did not match any saved account.',
        };
      } catch {
        return { ok: false, error: 'Unable to reach ECITY account server.' };
      }
    },
    [
      applySavedAccount,
      buildAccountPayload,
      credentials.password,
      credentials.username,
      profileEmail,
      survey,
    ]
  );

  const handleSaveAccountCredentials = useCallback(
    async (
      nextUsernameRaw: string,
      nextPassword: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const cleaned = nextUsernameRaw.trim().replace(/^@+/, '');
      if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(cleaned)) {
        return {
          ok: false,
          error:
            'Username must be 3–24 characters using letters, numbers, dots, hyphens, or underscores.',
        };
      }
      if (nextPassword.length < 4) {
        return { ok: false, error: 'Password must be at least 4 characters.' };
      }

      try {
        if (authToken) {
          const res = await fetch('/api/accounts/me', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({
              newUsername: cleaned,
              newPassword: nextPassword,
              ...buildAccountPayload({ username: cleaned }),
            }),
          });
          const data = (await res.json()) as {
            token?: string;
            account?: ServerCitizenAccount;
            error?: string;
          };
          if (!res.ok) {
            return { ok: false, error: data.error || 'Could not update saved account.' };
          }
          if (data.token) setAuthToken(data.token);
          setCredentials({ username: cleaned, password: nextPassword });
          setSurvey((prev) => (prev ? { ...prev, username: cleaned } : prev));
          return { ok: true };
        }

        const res = await fetch('/api/accounts/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: cleaned,
            password: nextPassword,
            ...buildAccountPayload({ username: cleaned }),
          }),
        });
        const data = (await res.json()) as {
          token?: string;
          account?: ServerCitizenAccount;
          error?: string;
        };
        if (!res.ok || !data.token) {
          return { ok: false, error: data.error || 'Could not save account.' };
        }
        setAuthToken(data.token);
        setCredentials({ username: cleaned, password: nextPassword });
        setSurvey((prev) => (prev ? { ...prev, username: cleaned } : prev));
        return { ok: true };
      } catch {
        return { ok: false, error: 'Unable to reach ECITY account server.' };
      }
    },
    [authToken, buildAccountPayload]
  );

  const handleCompleteSurvey = useCallback(
    async (data: CitizenSurveyData): Promise<{ ok: boolean; error?: string }> => {
      const desiredUsername = (data.username || credentials.username).trim().replace(/^@+/, '');
      const normalizedData: CitizenSurveyData = {
        ...data,
        username: desiredUsername,
      };
      const payload = buildAccountPayload({
        survey: normalizedData,
        email: normalizedData.email,
        username: desiredUsername,
      });

      try {
        if (authToken) {
          const res = await fetch('/api/accounts/me', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({
              newUsername: desiredUsername,
              newPassword: normalizedData.password,
              ...payload,
            }),
          });
          const resData = (await res.json()) as { token?: string; error?: string };
          if (!res.ok) {
            return { ok: false, error: resData.error || 'Could not save survey account.' };
          }
          if (resData.token) setAuthToken(resData.token);
        } else {
          const res = await fetch('/api/accounts/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              username: desiredUsername,
              password: normalizedData.password,
              ...payload,
            }),
          });
          const resData = (await res.json()) as { token?: string; error?: string };
          if (!res.ok || !resData.token) {
            return { ok: false, error: resData.error || 'Could not register account.' };
          }
          setAuthToken(resData.token);
        }
      } catch {
        return { ok: false, error: 'Unable to save account to ECITY server.' };
      }

      try {
        window.localStorage.setItem(SURVEY_STORAGE_KEY, JSON.stringify(normalizedData));
      } catch {
        // Ignore storage quota issues
      }
      setCredentials({ username: desiredUsername, password: normalizedData.password });
      setSurvey(normalizedData);
      setActiveTimezone(normalizedData.timezone);
      setProfileEmail(normalizedData.email);
      setAlarmTime(normalizedData.weekdayWakeTime);
      const nextWeekendEnabled = normalizedData.weekendAlarmEnabled ?? true;
      const nextWeekendWake = normalizedData.weekendWakeTime ?? '09:00';
      setWeekendAlarmEnabled(nextWeekendEnabled);
      setWeekendWakeTime(nextWeekendWake);
      setSimMinutes(
        timeToMinutes(isWeekend ? nextWeekendWake : normalizedData.weekdayWakeTime)
      );
      setUseLiveClock(true);
      setBedtime(normalizedData.sleepTime);
      setExerciseType(normalizedData.exerciseType);
      setTargetUnit(normalizedData.exerciseTargetMode);
      setTargetReps(normalizedData.exerciseTargetAmount);
      setCompletedReps(0);
      setMorningUnlocked(false);
      setAlarmRinging(!(isWeekend && !nextWeekendEnabled));
      if (normalizedData.workplace) {
        setWorkplaceLocation(normalizedData.workplace);
      }
      setPeriods(
        buildScheduleFromSurvey(
          normalizedData.workArrivalTime,
          normalizedData.workLeaveTime,
          normalizedData.breaks
        )
      );
      setActiveSection('alarm');
      return { ok: true };
    },
    [authToken, buildAccountPayload, credentials.username, isWeekend]
  );

  const handleUnlockSurveyForEdit = useCallback(() => {
    setAlarmRinging(false);
    setSurvey((prev) => {
      if (!prev) return null;
      const unlocked: CitizenSurveyData = { ...prev, completed: false };
      try {
        window.localStorage.setItem(SURVEY_STORAGE_KEY, JSON.stringify(unlocked));
      } catch {
        // Ignore storage errors
      }
      return unlocked;
    });
  }, []);

  const handleLogOut = useCallback((resetAllData: boolean) => {
    setAlarmRinging(false);
    setAuthToken(null);
    if (resetAllData) {
      try {
        [
          SURVEY_STORAGE_KEY,
          TZ_STORAGE_KEY,
          EMAIL_STORAGE_KEY,
          GOOGLE_STORAGE_KEY,
          FRIENDS_STORAGE_KEY,
          PERMS_STORAGE_KEY,
          BUGS_STORAGE_KEY,
          LOGGED_OUT_KEY,
          PROFILE_CUSTOM_KEY,
          UNLOCKED_COSMETICS_KEY,
          USERNAME_STORAGE_KEY,
          WEEKEND_ALARM_ENABLED_KEY,
          WEEKEND_WAKE_TIME_KEY,
          VACATION_DAYS_STORAGE_KEY,
        ].forEach((k) => window.localStorage.removeItem(k));
      } catch {
        // Ignore
      }
      setSurvey(null);
      setLoggedOut(false);
      setMorningUnlocked(false);
      setCompletedReps(0);
      setWeekendAlarmEnabled(true);
      setWeekendWakeTime('09:00');
      setVacationDays([]);
      setDayPreviewMode('auto');
      setActiveTimezone('');
      setGoogleAccount('');
      setProfileCustomization(DEFAULT_PROFILE_CUSTOMIZATION);
      setUnlockedCosmetics(STARTER_UNLOCKED_COSMETICS);
      setActiveSection('alarm');
      setShowStartScreen(true);
    } else {
      try {
        window.localStorage.setItem(LOGGED_OUT_KEY, 'true');
      } catch {
        // Ignore
      }
      setLoggedOut(true);
      setLoginIdentifier('');
      setLoginPassword('');
      setLoginError(null);
    }
  }, []);

  const handleSignBackIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginSubmitting(true);
    const result = await handleLoginAccount(loginIdentifier, loginPassword);
    setLoginSubmitting(false);
    if (!result.ok) {
      setLoginError(result.error || 'Username/email or password did not match this account.');
    }
  };

  const appendLedger = useCallback(
    (entry: Omit<LedgerEntry, 'id' | 'timestamp'>) => {
      setLedger((prev) => [
        {
          ...entry,
          id: `led_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          timestamp: minutesToTime(currentTimeMinutes),
        },
        ...prev,
      ]);
    },
    [currentTimeMinutes]
  );

  // Exercise completion handler (reps or seconds)
  const handleRepVerified = useCallback(
    (increment: number) => {
      if (increment <= 0) return;
      setCompletedReps((prev) => {
        const next = Math.min(targetReps, prev + increment);
        if (next >= targetReps && !morningUnlocked) {
          setMorningUnlocked(true);
          setAlarmRinging(false);
          setCoins((c) => c + 40);
          const unitStr = targetUnit === 'seconds' ? 'sec' : 'reps';
          appendLedger({
            reason: `Morning wake-up ${exerciseType.replace('_', ' ')} completed (${targetReps} ${unitStr})`,
            coinsDelta: 40,
            tag: 'exercise',
          });
        }
        return next;
      });
    },
    [appendLedger, exerciseType, morningUnlocked, targetReps, targetUnit]
  );

  const handleResetExercise = useCallback(() => {
    setCompletedReps(0);
    setMorningUnlocked(false);
    setAlarmRinging(!alarmSuppressedForWeekend);
  }, [alarmSuppressedForWeekend]);

  const handleStartNextFreeSet = useCallback(() => {
    freeProgressRef.current = {
      completed: 0,
      bonusAwarded: false,
      sessionCoins: 0,
      ledgerId: `led_free_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    };
    setFreeCompletedAmount(0);
    setFreeSessionCoinsEarned(0);
  }, []);

  const handleFreeExerciseTypeChange = useCallback(
    (nextType: ExerciseType) => {
      if (freeProgressRef.current.completed > 0) {
        handleStartNextFreeSet();
      }
      setFreeExerciseType(nextType);
    },
    [handleStartNextFreeSet]
  );

  const handleFreeTargetUnitChange = useCallback(
    (nextUnit: TargetUnit) => {
      if (freeProgressRef.current.completed > 0) {
        handleStartNextFreeSet();
      }
      setFreeTargetUnit(nextUnit);
    },
    [handleStartNextFreeSet]
  );

  const handleFreeTargetAmountChange = useCallback(
    (nextAmount: number) => {
      if (freeProgressRef.current.completed > 0) {
        handleStartNextFreeSet();
      }
      setFreeTargetAmount(nextAmount);
    },
    [handleStartNextFreeSet]
  );

  const handleFreeRepVerified = useCallback(
    (increment: number) => {
      if (increment <= 0) return;
      const cur = freeProgressRef.current;
      if (cur.completed >= freeTargetAmount) return;

      const nextCompleted = Math.min(freeTargetAmount, cur.completed + increment);
      const actualDelta = nextCompleted - cur.completed;
      if (actualDelta <= 0) return;

      const rate = getFreeWorkoutCoinRate(freeExerciseType, freeTargetUnit);
      const baseCoins = actualDelta * rate;
      const reachedTarget = nextCompleted >= freeTargetAmount && !cur.bonusAwarded;
      const bonusCoins = reachedTarget ? FREE_WORKOUT_SET_BONUS : 0;
      const totalDelta = baseCoins + bonusCoins;

      cur.completed = nextCompleted;
      if (reachedTarget) cur.bonusAwarded = true;
      cur.sessionCoins += totalDelta;

      setFreeCompletedAmount(nextCompleted);
      setFreeSessionCoinsEarned(cur.sessionCoins);
      if (reachedTarget) {
        setFreeTotalSetsCompleted((s) => s + 1);
      }
      setFreeTotalCoinsEarned((c) => c + totalDelta);
      setCoins((c) => c + totalDelta);

      const exLabel = freeExerciseType.replace(/_/g, ' ');
      const unitLabel = freeTargetUnit === 'seconds' ? 'sec' : 'reps';
      const reason = reachedTarget
        ? `Free workout complete: ${nextCompleted}/${freeTargetAmount} ${unitLabel} ${exLabel} (+${FREE_WORKOUT_SET_BONUS} bonus)`
        : `Free workout: ${nextCompleted}/${freeTargetAmount} ${unitLabel} ${exLabel}`;
      const entryId = cur.ledgerId;
      const timestamp = minutesToTime(currentTimeMinutesRef.current);
      const sessionCoinsSnapshot = cur.sessionCoins;

      setLedger((prev) => {
        const existingIdx = prev.findIndex((e) => e.id === entryId);
        const updatedEntry: LedgerEntry = {
          id: entryId,
          timestamp,
          reason,
          coinsDelta: sessionCoinsSnapshot,
          tag: 'exercise',
        };
        if (existingIdx >= 0) {
          const next = [...prev];
          next[existingIdx] = updatedEntry;
          return next;
        }
        return [updatedEntry, ...prev];
      });
    },
    [freeExerciseType, freeTargetAmount, freeTargetUnit]
  );

  // Walking segment coins (+15% with friend)
  const handleAwardWalkSegmentCoins = useCallback(
    (metersWalked: number, withFriend: boolean) => {
      const base = Math.max(5, Math.round(metersWalked / 40));
      const awarded = withFriend ? Math.round(base * 1.15) : base;
      setCoins((c) => c + awarded);
      appendLedger({
        reason: withFriend
          ? `Walked ${metersWalked}m with ${friendName || 'friend'} (+15% co-walk bonus)`
          : `Walked ${metersWalked}m along mapped route`,
        coinsDelta: awarded,
        tag: withFriend ? 'friend_bonus' : 'commute',
      });
    },
    [appendLedger, friendName]
  );

  // Arrival check-in (On time bonus vs flat -50 Dawn Coins late penalty)
  const handleArriveAtDestination = useCallback(
    (_distanceMeters: number, isLate: boolean, minutesLate: number) => {
      setArrivedAtWork(true);
      setIsAtHome(false);
      setWalkProgressPct(100);

      if (isLate) {
        const penalty = 50;
        setCoins((c) => Math.max(0, c - penalty));
        appendLedger({
          reason: `Arrived ${minutesLate} min late to ${workplaceLocation?.name ?? 'destination'}`,
          coinsDelta: -penalty,
          tag: 'late_penalty',
        });
      } else {
        const baseArrival = 50;
        const total = friendCoWalking ? Math.round(baseArrival * 1.15) : baseArrival;
        setCoins((c) => c + total);
        appendLedger({
          reason: friendCoWalking
            ? `On-time arrival with ${friendName || 'friend'} (+15% bonus)`
            : `On-time arrival at ${workplaceLocation?.name ?? 'destination'}`,
          coinsDelta: total,
          tag: friendCoWalking ? 'friend_bonus' : 'commute',
        });
      }
    },
    [appendLedger, friendCoWalking, friendName, workplaceLocation]
  );

  const handlePurchaseMarketplaceItem = useCallback(
    (item: MarketplaceItem, recipient: string) => {
      if (typeof item.dailyStock === 'number') {
        const currentBought = activeDailyCounts[item.id] ?? 0;
        if (currentBought >= item.dailyStock) return;
      }

      if (coins < item.price) return;
      setCoins((c) => c - item.price);
      appendLedger({
        reason: `Unlocked "${item.title}" for ${recipient}`,
        coinsDelta: -item.price,
        tag: 'marketplace',
      });

      if (typeof item.dailyStock === 'number') {
        setDailyStockRecord((prev) => {
          const baseCounts = prev.dateKey === liveZonedTime.dateKey ? prev.counts : {};
          return {
            dateKey: liveZonedTime.dateKey,
            counts: {
              ...baseCounts,
              [item.id]: (baseCounts[item.id] ?? 0) + 1,
            },
          };
        });
      }

      if (recipient === 'Your Account') {
        const key = makeCosmeticKey(item.avatarSlot, item.cosmeticId);
        setUnlockedCosmetics((prev) => (prev.includes(key) ? prev : [...prev, key]));
        setProfileCustomization((prev) => ({
          ...prev,
          avatar: {
            ...prev.avatar,
            [item.avatarSlot]: item.cosmeticId,
          },
        }));
      }

      const codeSegment = Math.random().toString(36).slice(2, 6).toUpperCase();
      const order: MarketplaceOrder = {
        id: `ord_${Date.now()}_${codeSegment}`,
        itemId: item.id,
        title: item.title,
        currency: 'coins',
        pricePaid: item.price,
        recipient,
        voucherCode: `DAWN-${codeSegment}-${String(Date.now()).slice(-4)}`,
        purchasedAt: minutesToTime(currentTimeMinutes),
      };
      setMarketplaceOrders((prev) => [order, ...prev]);
    },
    [activeDailyCounts, appendLedger, coins, currentTimeMinutes, liveZonedTime.dateKey]
  );

  const handleEquipCosmetic = useCallback((slot: AvatarSlot, cosmeticId: string) => {
    setProfileCustomization((prev) => ({
      ...prev,
      avatar: {
        ...prev.avatar,
        [slot]: cosmeticId,
      },
    }));
  }, []);

  // Active work or break period lookup
  const activePeriod = useMemo<WorkPeriod | null>(() => {
    for (const p of periods) {
      const start = timeToMinutes(p.startTime);
      const end = timeToMinutes(p.endTime);
      if (currentTimeMinutes >= start && currentTimeMinutes < end) {
        return p;
      }
    }
    return null;
  }, [currentTimeMinutes, periods]);

  const workPeriods = useMemo(() => periods.filter((p) => p.type === 'work'), [periods]);
  const todayVacation = useMemo(
    () => vacationDays.find((v) => v.date === liveZonedTime.dateKey) ?? null,
    [liveZonedTime.dateKey, vacationDays]
  );
  const upcomingVacations = useMemo(
    () =>
      [...vacationDays]
        .filter((v) => v.date >= liveZonedTime.dateKey)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [liveZonedTime.dateKey, vacationDays]
  );
  const isDuringWorkHours =
    !todayVacation &&
    (activePeriod?.type === 'work' || (arrivedAtWork && activePeriod?.type !== 'break' && !isAtHome));

  const [showNotificationPanel, setShowNotificationPanel] = useState(false);
  const [quickVacDate, setQuickVacDate] = useState<string>(() => liveZonedTime.dateKey);
  const [quickVacLabel, setQuickVacLabel] = useState<string>('');
  const [notificationToast, setNotificationToast] = useState<{
    id: string;
    title: string;
    body: string;
    timestamp: string;
  } | null>(null);
  const lastAutoDigestKeyRef = useRef<string>('');

  const handleAddVacationDay = useCallback((day: VacationDay) => {
    setVacationDays((prev) =>
      [...prev, day].sort((a, b) => a.date.localeCompare(b.date))
    );
  }, []);

  const handleRemoveVacationDay = useCallback((id: string) => {
    setVacationDays((prev) => prev.filter((v) => v.id !== id));
  }, []);

  const pushScheduleNotification = useCallback((): boolean => {
    if (!permissionPrefs.scheduleStatusNotifications || isDuringWorkHours) {
      return false;
    }

    const totalWorkMins = workPeriods.reduce(
      (acc, wp) => acc + Math.max(0, timeToMinutes(wp.endTime) - timeToMinutes(wp.startTime)),
      0
    );
    const workSpan =
      workPeriods.length > 0
        ? `${workPeriods[0].startTime}–${workPeriods[workPeriods.length - 1].endTime} (${(
            totalWorkMins / 60
          ).toFixed(1)}h)`
        : 'No work hours scheduled';
    const vacSummary = todayVacation
      ? `Today is Vacation (${todayVacation.label})`
      : upcomingVacations.length > 0
        ? `Next vacation: ${upcomingVacations[0].label} (${upcomingVacations[0].date}) · ${upcomingVacations.length} upcoming`
        : '0 upcoming vacation days scheduled';

    const title = todayVacation
      ? `Vacation Day: ${todayVacation.label}`
      : 'Vacation Days & Work Hours';
    const body = `${vacSummary} | Work hours: ${workSpan}`;
    const id = `notif_${Date.now()}`;

    setNotificationToast({
      id,
      title,
      body,
      timestamp: minutesToTime(currentTimeMinutes),
    });

    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
      } catch {
        // Ignore browser notification errors in restricted iframes
      }
    }
    return true;
  }, [
    currentTimeMinutes,
    isDuringWorkHours,
    permissionPrefs.scheduleStatusNotifications,
    todayVacation,
    upcomingVacations,
    workPeriods,
  ]);

  // Immediately dismiss any pushed notification when entering work hours or disabling schedule notifications
  useEffect(() => {
    if (isDuringWorkHours || !permissionPrefs.scheduleStatusNotifications) {
      setNotificationToast(null);
    }
  }, [isDuringWorkHours, permissionPrefs.scheduleStatusNotifications]);

  // Auto-dismiss notification toast after 9 seconds
  useEffect(() => {
    if (!notificationToast) return;
    const timer = window.setTimeout(() => setNotificationToast(null), 9000);
    return () => window.clearTimeout(timer);
  }, [notificationToast]);

  // Push daily vacation & work-hours digest once per day ONLY outside work hours
  useEffect(() => {
    if (
      showStartScreen ||
      loggedOut ||
      !survey?.completed ||
      !permissionPrefs.scheduleStatusNotifications ||
      isDuringWorkHours
    ) {
      return;
    }
    const digestKey = `${liveZonedTime.dateKey}_${vacationDays.length}_${workPeriods.length}`;
    if (lastAutoDigestKeyRef.current === digestKey) return;
    lastAutoDigestKeyRef.current = digestKey;
    pushScheduleNotification();
  }, [
    isDuringWorkHours,
    liveZonedTime.dateKey,
    loggedOut,
    permissionPrefs.scheduleStatusNotifications,
    pushScheduleNotification,
    showStartScreen,
    survey?.completed,
    vacationDays.length,
    workPeriods.length,
  ]);

  const arrivalDeadlineMinutes = useMemo(() => {
    const firstWork = periods.find((p) => p.type === 'work');
    return firstWork ? timeToMinutes(firstWork.startTime) : 8 * 60 + 30;
  }, [periods]);

  const currentTimeMinutesRef = useRef(currentTimeMinutes);
  const arrivalDeadlineMinutesRef = useRef(arrivalDeadlineMinutes);
  const arrivedAtWorkRef = useRef(arrivedAtWork);
  const friendCoWalkingRef = useRef(friendCoWalking);

  useEffect(() => {
    currentTimeMinutesRef.current = currentTimeMinutes;
    arrivalDeadlineMinutesRef.current = arrivalDeadlineMinutes;
    arrivedAtWorkRef.current = arrivedAtWork;
    friendCoWalkingRef.current = friendCoWalking;
  }, [arrivalDeadlineMinutes, arrivedAtWork, currentTimeMinutes, friendCoWalking]);

  const handleToggleCommuteTracking = useCallback(
    (active: boolean) => {
      if (active) {
        refreshLocation();
        if (liveLocation) {
          const pt = { lat: liveLocation.lat, lng: liveLocation.lng };
          lastTrackedGpsRef.current = pt;
          setTrackedTrail((prev) => (prev.length === 0 ? [pt] : prev));
        }
      }
      setCommuteTrackingActive(active);
    },
    [liveLocation, refreshLocation]
  );

  const handleResetCommuteTracking = useCallback(() => {
    setCommuteTrackingActive(false);
    setTrackedMetersWalked(0);
    setTrackedTrail([]);
    setTrackingElapsedSeconds(0);
    setWalkProgressPct(0);
    lastTrackedGpsRef.current = null;
    pendingRewardMetersRef.current = 0;
  }, []);

  // Elapsed timer while commute tracker is ON (runs even across section switches)
  useEffect(() => {
    if (!commuteTrackingActive) return;
    const id = window.setInterval(() => {
      setTrackingElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [commuteTrackingActive]);

  // Real GPS commute distance, breadcrumb trail, 50m Dawn Coin milestones, & 120m auto check-in
  useEffect(() => {
    if (!commuteTrackingActive || !liveLocation) return;

    const currentPt: google.maps.LatLngLiteral = {
      lat: liveLocation.lat,
      lng: liveLocation.lng,
    };

    if (!lastTrackedGpsRef.current) {
      lastTrackedGpsRef.current = currentPt;
      setTrackedTrail((prev) => (prev.length === 0 ? [currentPt] : prev));
    } else {
      const stepMeters = haversineDistanceMeters(lastTrackedGpsRef.current, liveLocation);
      if (stepMeters >= 4 && stepMeters <= 500) {
        lastTrackedGpsRef.current = currentPt;
        setTrackedTrail((prev) => [...prev, currentPt]);
        setTrackedMetersWalked((prev) => prev + Math.round(stepMeters));
        pendingRewardMetersRef.current += stepMeters;
        if (pendingRewardMetersRef.current >= 50) {
          const awardedMeters = Math.round(pendingRewardMetersRef.current);
          pendingRewardMetersRef.current = 0;
          handleAwardWalkSegmentCoins(awardedMeters, friendCoWalkingRef.current);
        }
      }
    }

    if (workplaceLocation && distanceFromWorkMeters !== null) {
      const totalSpan = Math.max(100, haversineDistanceMeters(homeLocation, workplaceLocation));
      const pct = Math.max(
        0,
        Math.min(100, Math.round(((totalSpan - distanceFromWorkMeters) / totalSpan) * 100))
      );
      setWalkProgressPct(pct);

      if (distanceFromWorkMeters <= 120 && !arrivedAtWorkRef.current) {
        const minsLate = Math.max(0, currentTimeMinutesRef.current - arrivalDeadlineMinutesRef.current);
        handleArriveAtDestination(distanceFromWorkMeters, minsLate > 0, minsLate);
      }
    }
  }, [
    commuteTrackingActive,
    distanceFromWorkMeters,
    handleArriveAtDestination,
    handleAwardWalkSegmentCoins,
    homeLocation,
    liveLocation,
    workplaceLocation,
  ]);

  // Bedtime -30m lock check (handles midnight 00:00 wrap cleanly)
  const isBedtimeLocked = useMemo(() => {
    const bedMins = timeToMinutes(bedtime);
    const lockStart = ((bedMins - 30) % 1440 + 1440) % 1440;
    const wakeMins = timeToMinutes(isWeekend ? weekendWakeTime : alarmTime);
    if (lockStart < wakeMins) {
      return currentTimeMinutes >= lockStart && currentTimeMinutes < wakeMins;
    }
    return currentTimeMinutes >= lockStart || currentTimeMinutes < wakeMins;
  }, [alarmTime, bedtime, currentTimeMinutes, isWeekend, weekendWakeTime]);

  // Home mute expiration check
  useEffect(() => {
    if (!homeMute.active) return;
    if (currentTimeMinutes >= homeMute.startedAtMinutes + homeMute.durationMinutes) {
      setHomeMute((prev) => ({
        ...prev,
        active: false,
        overrideAttemptsCompleted: 0,
      }));
    }
  }, [currentTimeMinutes, homeMute.active, homeMute.durationMinutes, homeMute.startedAtMinutes]);

  const handleActivateHomeMute = useCallback(
    (durationMinutes: number, appIds: string[]) => {
      setHomeMute({
        active: true,
        durationMinutes,
        startedAtMinutes: currentTimeMinutes,
        mutedAppIds: appIds,
        overrideAttemptsCompleted: 0,
      });
      setCoins((c) => c + 25);
      appendLedger({
        reason: `Activated irreversible Home Mute (${durationMinutes}m)`,
        coinsDelta: 25,
        tag: 'discipline',
      });
    },
    [appendLedger, currentTimeMinutes]
  );

  const handleSubmitOverrideAttempt = useCallback(
    (usernameInput: string, passwordInput: string): boolean => {
      if (
        usernameInput.trim() === credentials.username &&
        passwordInput === credentials.password
      ) {
        setHomeMute((prev) => {
          const nextCount = prev.overrideAttemptsCompleted + 1;
          if (nextCount >= 20) {
            return {
              ...prev,
              active: false,
              mutedAppIds: [],
              overrideAttemptsCompleted: 0,
            };
          }
          return {
            ...prev,
            overrideAttemptsCompleted: nextCount,
          };
        });
        return true;
      }
      return false;
    },
    [credentials.password, credentials.username]
  );

  const jumpToPhasePreset = (preset: {
    minutes: number;
    section: ActiveSection;
    atHome?: boolean;
    arrived?: boolean;
  }) => {
    setUseLiveClock(false);
    setSimMinutes(preset.minutes);
    setActiveSection(preset.section);
    if (typeof preset.atHome === 'boolean') {
      setIsAtHome(preset.atHome);
    }
    if (typeof preset.arrived === 'boolean') {
      setArrivedAtWork(preset.arrived);
    }
  };

  const activePolicyText = isBedtimeLocked
    ? 'Bedtime Lock (-30m)'
    : homeMute.active
      ? 'Irreversible Home Mute'
      : todayVacation
        ? `Vacation · ${todayVacation.label}`
        : activePeriod?.type === 'work'
          ? 'Focus Apps Locked'
          : activePeriod?.type === 'break'
            ? 'Break: Apps Unlocked'
            : alarmSuppressedForWeekend
              ? 'Weekend · No Alarm'
              : alarmRinging && !morningUnlocked
                ? isWeekend
                  ? 'Weekend Wake-Up Due'
                  : 'Wake-Up Exercise Due'
                : 'Open Schedule';

  const surveyGateActive = !survey?.completed;
  const exerciseUnitShort = targetUnit === 'seconds' ? 'sec' : 'reps';
  const displayedTimezone = activeTimezone || survey?.timezone || '';

  const content = showStartScreen ? (
    <StartingScreen
      avatar={profileCustomization.avatar}
      displayTitle={profileCustomization.displayTitle}
      citizenName={survey?.name}
      username={credentials.username}
      hasCompletedSurvey={Boolean(survey?.completed)}
      isLoggedOut={loggedOut}
      theme={theme}
      onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      onSelectSpecies={(species, defaultFur) =>
        setProfileCustomization((prev) => ({
          ...prev,
          avatar: { ...prev.avatar, species, furColor: defaultFur },
        }))
      }
      onStart={() => setShowStartScreen(false)}
      onLoginAccount={handleLoginAccount}
      onCustomizeAvatar={() => {
        setShowStartScreen(false);
        setSettingsTab('profile');
        setActiveSection('settings');
      }}
    />
  ) : (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Tier 1/2 GMP Quota Banner (Case A) */}
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Bar Contract: [Brand wordmark] — [Nav links] — [Settings + Primary Action] */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              if (!surveyGateActive && !loggedOut) setActiveSection('alarm');
            }}
            className="text-lg font-display font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            ECITY
          </a>

          {!surveyGateActive && !loggedOut && (
            <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
              <button
                type="button"
                onClick={() => setActiveSection('alarm')}
                className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeSection === 'alarm'
                    ? 'text-slate-900 border-blue-600 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {t.navAlarm}
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('commute')}
                className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeSection === 'commute'
                    ? 'text-slate-900 border-blue-600 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {t.navCommute}
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('focus')}
                className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeSection === 'focus'
                    ? 'text-slate-900 border-blue-600 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {t.navFocus}
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('friends')}
                className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeSection === 'friends'
                    ? 'text-slate-900 border-blue-600 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {t.navFriends}
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('marketplace')}
                className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeSection === 'marketplace'
                    ? 'text-slate-900 border-blue-600 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {t.navMarketplace}
              </button>
            </nav>
          )}

          <div className="flex items-center gap-2 shrink-0">
            {loggedOut ? (
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                Signed Out
              </span>
            ) : surveyGateActive ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveSection((s) => (s === 'settings' ? 'alarm' : 'settings'))}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>{activeSection === 'settings' ? 'Back to Survey' : t.navSettings}</span>
                </button>
                <span className="hidden sm:inline text-xs font-medium text-slate-500 whitespace-nowrap">
                  Onboarding Required
                </span>
              </div>
            ) : (
              <>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowNotificationPanel((v) => !v)}
                    aria-label="Vacation days and work hours notifications"
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                      showNotificationPanel
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : isDuringWorkHours
                          ? 'border-amber-300 bg-amber-50 text-amber-800'
                          : 'border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {isDuringWorkHours || !permissionPrefs.scheduleStatusNotifications ? (
                      <BellOff className="w-3.5 h-3.5" />
                    ) : (
                      <Bell className="w-3.5 h-3.5 text-blue-600" />
                    )}
                    <span className="hidden sm:inline">
                      {isDuringWorkHours ? 'Work Quiet' : 'Alerts'}
                    </span>
                  </button>

                  {showNotificationPanel && (
                    <div
                      role="dialog"
                      aria-label="Vacation days and work hours notification panel"
                      className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-lg p-4 space-y-3.5 z-50"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            Vacation Days &amp; Work Hours
                          </h3>
                          <p className="text-[11px] text-slate-500">
                            {isDuringWorkHours
                              ? 'Silent mode active — no notifications are pushed during work hours.'
                              : permissionPrefs.scheduleStatusNotifications
                                ? 'Notifications enabled outside work hours.'
                                : 'Schedule notifications turned off.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowNotificationPanel(false)}
                          aria-label="Close notifications panel"
                          className="p-1 text-slate-400 hover:text-slate-700"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <label className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs text-slate-800 cursor-pointer">
                        <span className="font-medium">
                          Notify outside work hours
                        </span>
                        <input
                          type="checkbox"
                          checked={permissionPrefs.scheduleStatusNotifications}
                          onChange={(e) =>
                            setPermissionPrefs((prev) => ({
                              ...prev,
                              scheduleStatusNotifications: e.target.checked,
                            }))
                          }
                          className="w-4 h-4 accent-blue-600 shrink-0"
                        />
                      </label>

                      {/* Work Hours Overview */}
                      <div className="p-3 rounded-lg border border-slate-200 space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
                          <span className="flex items-center gap-1.5">
                            <Briefcase className="w-3.5 h-3.5 text-blue-600" />
                            <span>Work Hours</span>
                          </span>
                          <span
                            className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                              isDuringWorkHours
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {isDuringWorkHours ? 'IN WORK HOURS (PAUSED)' : 'OUTSIDE WORK'}
                          </span>
                        </div>
                        {workPeriods.length === 0 ? (
                          <p className="text-[11px] text-slate-500">No work periods configured.</p>
                        ) : (
                          <ul className="space-y-1 text-xs text-slate-600">
                            {workPeriods.map((wp) => (
                              <li key={wp.id} className="flex items-center justify-between gap-2">
                                <span className="truncate">{wp.label}</span>
                                <span className="font-mono tabular-nums text-slate-900 shrink-0">
                                  {wp.startTime}–{wp.endTime}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      {/* Vacation Days Overview & Quick Add */}
                      <div className="p-3 rounded-lg border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
                          <span className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Vacation Days</span>
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">
                            {vacationDays.length} saved
                          </span>
                        </div>

                        {vacationDays.length === 0 ? (
                          <p className="text-[11px] text-slate-500">
                            No vacation days added yet.
                          </p>
                        ) : (
                          <ul className="space-y-1 max-h-24 overflow-y-auto text-xs">
                            {vacationDays.map((vac) => (
                              <li
                                key={vac.id}
                                className="flex items-center justify-between gap-2 text-slate-700"
                              >
                                <span className="truncate">
                                  <strong className="font-mono text-slate-900 mr-1.5">
                                    {vac.date}
                                  </strong>
                                  {vac.label}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveVacationDay(vac.id)}
                                  aria-label={`Remove ${vac.label}`}
                                  className="p-0.5 text-slate-400 hover:text-red-600 shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}

                        <div className="flex gap-1.5 pt-1 border-t border-slate-100">
                          <input
                            type="date"
                            value={quickVacDate}
                            onChange={(e) => setQuickVacDate(e.target.value)}
                            aria-label="Quick vacation date"
                            className="h-8 px-1.5 rounded border border-slate-300 text-[11px] font-mono w-32"
                          />
                          <input
                            type="text"
                            value={quickVacLabel}
                            onChange={(e) => setQuickVacLabel(e.target.value)}
                            placeholder="Label"
                            aria-label="Quick vacation label"
                            className="flex-1 min-w-0 h-8 px-2 rounded border border-slate-300 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!quickVacDate) return;
                              handleAddVacationDay({
                                id: `vac_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                                date: quickVacDate,
                                label: quickVacLabel.trim() || 'Vacation Day',
                              });
                              setQuickVacLabel('');
                            }}
                            className="h-8 px-2.5 rounded bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800 whitespace-nowrap"
                          >
                            Add
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowNotificationPanel(false);
                            setSettingsTab('all');
                            setActiveSection('settings');
                          }}
                          className="text-xs font-medium text-slate-600 hover:text-slate-900 underline"
                        >
                          Notification Settings
                        </button>
                        <button
                          type="button"
                          disabled={isDuringWorkHours || !permissionPrefs.scheduleStatusNotifications}
                          onClick={() => pushScheduleNotification()}
                          className="h-8 px-3 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                        >
                          {isDuringWorkHours ? 'Paused (Work Hours)' : 'Push Summary'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSettingsTab('all');
                    setActiveSection('settings');
                  }}
                  aria-label={t.navSettings}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                    activeSection === 'settings'
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t.navSettings}</span>
                </button>
                {morningUnlocked && activeSection !== 'commute' && (
                  <button
                    type="button"
                    onClick={() => setActiveSection('commute')}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
                  >
                    {t.ctaTrackCommute}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main id="top" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-10 space-y-5">
        {!loggedOut && !surveyGateActive && !isDuringWorkHours && notificationToast && (
          <div
            role="status"
            aria-live="polite"
            className="bg-white border-2 border-blue-600 rounded-xl p-3.5 shadow-sm flex items-start justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <Bell className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900">
                  {notificationToast.title}{' '}
                  <span className="font-mono font-normal text-slate-500 ml-1">
                    · {notificationToast.timestamp}
                  </span>
                </p>
                <p className="text-xs text-slate-600 mt-0.5">{notificationToast.body}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setNotificationToast(null)}
              aria-label="Dismiss notification"
              className="p-1 text-slate-400 hover:text-slate-700 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {loggedOut ? (
          <section className="max-w-md mx-auto bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5 mt-6">
            <div className="space-y-1">
              <p className="text-xs font-medium text-blue-700">ECITY Account</p>
              <h1 className="text-xl font-display font-bold text-slate-900">
                Session Signed Out
              </h1>
              <p className="text-xs text-slate-600">
                Sign back in with your username ({credentials.username}) or locked survey email to resume your schedule.
              </p>
            </div>

            <form onSubmit={(e) => void handleSignBackIn(e)} className="space-y-4">
              <div>
                <label htmlFor="login-id" className="block text-xs font-medium text-slate-700 mb-1">
                  Username or Email
                </label>
                <input
                  id="login-id"
                  type="text"
                  required
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder={survey?.email || credentials.username}
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label htmlFor="login-pass" className="block text-xs font-medium text-slate-700 mb-1">
                  Password
                </label>
                <input
                  id="login-pass"
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              {loginError && (
                <p role="alert" className="text-xs text-red-700 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{loginError}</span>
                </p>
              )}

              <button
                type="submit"
                disabled={loginSubmitting}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                <span>{loginSubmitting ? 'Signing In...' : 'Sign In & Restore Account'}</span>
              </button>
            </form>

            <div className="pt-3 border-t border-slate-100 text-center">
              <button
                type="button"
                onClick={() => handleLogOut(true)}
                className="text-xs font-medium text-slate-500 hover:text-red-600 underline"
              >
                Reset &amp; Start Fresh Onboarding
              </button>
            </div>
          </section>
        ) : surveyGateActive ? (
          activeSection === 'settings' ? (
            <SettingsPanel
              theme={theme}
              onThemeChange={setTheme}
              language={language}
              onLanguageChange={setLanguage}
              activeTimezone={displayedTimezone}
              onActiveTimezoneChange={setActiveTimezone}
              credentials={credentials}
              onCredentialsChange={setCredentials}
              isAccountSaved={Boolean(authToken)}
              onSaveAccountCredentials={handleSaveAccountCredentials}
              homeMuteActive={homeMute.active}
              survey={survey}
              profileEmail={profileEmail}
              onProfileEmailChange={setProfileEmail}
              googleAccount={googleAccount}
              onGoogleAccountChange={setGoogleAccount}
              friends={friends}
              onAddFriend={(fr) => setFriends((prev) => [fr, ...prev])}
              onRemoveFriend={(id) => setFriends((prev) => prev.filter((f) => f.id !== id))}
              activeCoWalkFriendName={friendName}
              onSelectCoWalkFriend={(name) => {
                setFriendName(name);
                setFriendCoWalking(true);
              }}
              permissionPrefs={permissionPrefs}
              onPermissionPrefsChange={setPermissionPrefs}
              bugReports={bugReports}
              onAddBugReport={(rep) => setBugReports((prev) => [rep, ...prev])}
              onOpenSurvey={() => setActiveSection('alarm')}
              onLogOut={handleLogOut}
              profile={profileCustomization}
              onProfileChange={setProfileCustomization}
              unlockedCosmetics={unlockedCosmetics}
              initialCategory={settingsTab}
              vacationDays={vacationDays}
              onAddVacationDay={handleAddVacationDay}
              onRemoveVacationDay={handleRemoveVacationDay}
              workPeriods={workPeriods}
              isDuringWorkHours={isDuringWorkHours}
              todayDateKey={liveZonedTime.dateKey}
              onPushScheduleNotification={pushScheduleNotification}
            />
          ) : (
            <OnboardingSurvey
              initialSurvey={survey}
              defaultUsername={credentials.username !== 'citizen01' ? credentials.username : ''}
              onCompleteSurvey={handleCompleteSurvey}
              onUnlockForEdit={handleUnlockSurveyForEdit}
              onLoginAccount={handleLoginAccount}
              hasGoogleMaps={Boolean(MAPS_API_KEY)}
              liveLocation={liveLocation}
              locationStatus={locationStatus}
              onRefreshLocation={refreshLocation}
            />
          )
        ) : (
          <>
            {/* Compact Single-Row Citizen Bar */}
            <section aria-label="Citizen status summary" className="pb-4 border-b border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsTab('profile');
                      setActiveSection('settings');
                    }}
                    title="Customize Pixel Avatar"
                    className="group shrink-0 focus-visible:outline-2"
                  >
                    <PixelAvatar
                      config={profileCustomization.avatar}
                      size={40}
                      label={`${survey?.name || credentials.username} Avatar`}
                      className="group-hover:-translate-y-0.5 transition-transform"
                    />
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <span className="truncate">{survey?.name || credentials.username}</span>
                      <span className="text-xs font-mono font-normal text-slate-500 hidden sm:inline">
                        @{credentials.username}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                        {dayLabel} · {useLiveClock ? liveZonedTime.formatted12 : `${minutesToTime(currentTimeMinutes)} (Preview)`}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span className="text-blue-700 font-medium">{activePolicyText}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {locationStatus === 'known' && liveLocation
                          ? isAtHome
                            ? 'At Home'
                            : arrivedAtWork
                              ? 'At Destination'
                              : 'GPS Active'
                          : locationStatus === 'detecting'
                            ? 'Locating...'
                            : 'GPS Needed'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => setActiveSection('survey')}
                        className="hover:text-slate-900 hover:underline whitespace-nowrap"
                      >
                        {t.navSurvey}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right: Minimal Wallet, Morning Gate & Schedule Preview Toggle */}
                <div className="flex flex-wrap items-center gap-4 sm:gap-5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveSection('alarm')}
                    title={t.kpiExerciseGate}
                    className="flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 whitespace-nowrap"
                  >
                    <span className="hidden sm:inline text-slate-500">{t.kpiExerciseGate}:</span>
                    <span className={`font-mono font-semibold tabular-nums ${morningUnlocked ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-900'}`}>
                      {completedReps}/{targetReps} {exerciseUnitShort}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveSection('marketplace')}
                    title={t.kpiCoins}
                    className="flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <CurrencyIcon size={18} />
                    <span className="text-sm font-mono font-bold tabular-nums text-amber-700 dark:text-amber-400">
                      {coins}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowTimeSimulator((v) => !v)}
                    title="Preview schedule at another time of day"
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
                      showTimeSimulator || !useLiveClock
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{useLiveClock ? 'Preview' : 'Previewing'}</span>
                  </button>
                </div>
              </div>

              {/* Compact Inline Schedule Preview Strip (only when toggled open) */}
              {showTimeSimulator && (
                <div className="pt-3 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                      {(
                        [
                          { id: 'auto', label: `Auto (${liveZonedTime.weekdayShort})` },
                          { id: 'weekday', label: 'Weekday' },
                          { id: 'weekend', label: 'Weekend' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDayPreviewMode(opt.id)}
                          className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                            dayPreviewMode === opt.id
                              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <input
                      type="time"
                      value={minutesToTime(simMinutes)}
                      onChange={(e) => {
                        setUseLiveClock(false);
                        setSimMinutes(timeToMinutes(e.target.value));
                      }}
                      aria-label="Simulated time of day"
                      className="h-8 px-2 rounded-md border border-slate-300 text-xs font-mono tabular-nums bg-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        jumpToPhasePreset({
                          minutes: timeToMinutes(effectiveWakeTime ?? weekendWakeTime),
                          section: 'alarm',
                          atHome: true,
                          arrived: false,
                        })
                      }
                      className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-xs text-slate-700 hover:border-slate-400 whitespace-nowrap"
                    >
                      {effectiveWakeTime ? `Wake (${effectiveWakeTime})` : 'Wake (Off)'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        jumpToPhasePreset({
                          minutes: ((arrivalDeadlineMinutes - 25) % 1440 + 1440) % 1440,
                          section: 'commute',
                          atHome: false,
                          arrived: false,
                        })
                      }
                      className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-xs text-slate-700 hover:border-slate-400 whitespace-nowrap"
                    >
                      Commute
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        jumpToPhasePreset({
                          minutes: (arrivalDeadlineMinutes + 20) % 1440,
                          section: 'focus',
                          atHome: false,
                          arrived: true,
                        })
                      }
                      className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-xs text-slate-700 hover:border-slate-400 whitespace-nowrap"
                    >
                      Focus Lock
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const firstBreak = periods.find((p) => p.type === 'break');
                        const mins = firstBreak ? timeToMinutes(firstBreak.startTime) + 5 : 10 * 60 + 10;
                        jumpToPhasePreset({ minutes: mins, section: 'focus', atHome: false, arrived: true });
                      }}
                      className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-xs text-slate-700 hover:border-slate-400 whitespace-nowrap"
                    >
                      Break
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const lockMin = ((timeToMinutes(bedtime) - 25) % 1440 + 1440) % 1440;
                        jumpToPhasePreset({ minutes: lockMin, section: 'focus', atHome: true, arrived: false });
                      }}
                      className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-xs text-slate-700 hover:border-slate-400 whitespace-nowrap"
                    >
                      Bedtime
                    </button>
                  </div>

                  {(!useLiveClock || dayPreviewMode !== 'auto') && (
                    <button
                      type="button"
                      onClick={() => {
                        setLiveNowDate(new Date());
                        setUseLiveClock(true);
                        setDayPreviewMode('auto');
                        setShowTimeSimulator(false);
                      }}
                      className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap"
                    >
                      Return to Live ({liveZonedTime.formatted12})
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* Active Section */}
            {activeSection === 'alarm' && (
              <ExerciseAlarmPanel
                mode={exerciseMode}
                onModeChange={setExerciseMode}
                alarmTime={alarmTime}
                onAlarmTimeChange={setAlarmTime}
                weekendAlarmEnabled={weekendAlarmEnabled}
                onWeekendAlarmEnabledChange={setWeekendAlarmEnabled}
                weekendWakeTime={weekendWakeTime}
                onWeekendWakeTimeChange={setWeekendWakeTime}
                isWeekend={isWeekend}
                dayLabel={dayLabel}
                exerciseType={exerciseType}
                onExerciseTypeChange={setExerciseType}
                targetUnit={targetUnit}
                onTargetUnitChange={setTargetUnit}
                targetReps={targetReps}
                onTargetRepsChange={setTargetReps}
                completedReps={completedReps}
                onRepVerified={handleRepVerified}
                onResetExercise={handleResetExercise}
                alarmRinging={alarmRinging}
                onTriggerAlarm={() => {
                  if (alarmSuppressedForWeekend) return;
                  setMorningUnlocked(false);
                  setCompletedReps(0);
                  setAlarmRinging(true);
                }}
                morningUnlocked={morningUnlocked}
                freeExerciseType={freeExerciseType}
                onFreeExerciseTypeChange={handleFreeExerciseTypeChange}
                freeTargetUnit={freeTargetUnit}
                onFreeTargetUnitChange={handleFreeTargetUnitChange}
                freeTargetAmount={freeTargetAmount}
                onFreeTargetAmountChange={handleFreeTargetAmountChange}
                freeCompletedAmount={freeCompletedAmount}
                freeSessionCoinsEarned={freeSessionCoinsEarned}
                freeTotalSetsCompleted={freeTotalSetsCompleted}
                freeTotalCoinsEarned={freeTotalCoinsEarned}
                onFreeRepVerified={handleFreeRepVerified}
                onStartNextFreeSet={handleStartNextFreeSet}
                coins={coins}
              />
            )}

            {activeSection === 'commute' && (
              MAPS_API_KEY ? (
                <CommuteMapPanel
                  homeLocation={homeLocation}
                  onHomeLocationChange={handleManualHomeChange}
                  workplaceLocation={workplaceLocation}
                  onWorkplaceLocationChange={setWorkplaceLocation}
                  liveLocation={liveLocation}
                  locationStatus={locationStatus}
                  locationError={locationError}
                  onRefreshLocation={refreshLocation}
                  onSetCurrentAsHome={handleSetCurrentAsHome}
                  commuteTrackingActive={commuteTrackingActive}
                  onToggleCommuteTracking={handleToggleCommuteTracking}
                  onResetCommuteTracking={handleResetCommuteTracking}
                  trackedMetersWalked={trackedMetersWalked}
                  trackedTrail={trackedTrail}
                  trackingElapsedSeconds={trackingElapsedSeconds}
                  friendName={friendName}
                  onFriendNameChange={setFriendName}
                  friendCoWalking={friendCoWalking}
                  onToggleFriendCoWalking={setFriendCoWalking}
                  walkProgressPct={walkProgressPct}
                  onWalkProgressChange={setWalkProgressPct}
                  arrivedAtWork={arrivedAtWork}
                  onArriveAtDestination={handleArriveAtDestination}
                  onAwardWalkSegmentCoins={handleAwardWalkSegmentCoins}
                  arrivalDeadlineMinutes={arrivalDeadlineMinutes}
                  currentTimeMinutes={currentTimeMinutes}
                  isBreakOrReturn={activePeriod?.type === 'break'}
                  coins={coins}
                  ledger={ledger}
                  wakeUpExerciseLabel={exerciseType.replace('_', ' ')}
                />
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
                  <h2 className="text-lg font-bold text-slate-900">Google Maps API Key Required</h2>
                  <p className="text-sm text-slate-600">
                    VITE_GOOGLE_MAPS_API_KEY is not configured in the environment. Enable Google Maps setup to load live route tracking.
                  </p>
                </div>
              )
            )}

            {activeSection === 'friends' && (
              <FriendsChatPanel
                citizenName={survey?.name || credentials.username}
                currentUsername={credentials.username}
                avatar={profileCustomization.avatar}
                friends={friends}
                onAddFriend={(fr) => setFriends((prev) => [fr, ...prev])}
                activeCoWalkFriendName={friendName}
                friendCoWalking={friendCoWalking}
                onSelectCoWalkFriend={(name) => {
                  setFriendName(name);
                  setFriendCoWalking(true);
                }}
                workplaceName={workplaceLocation?.name}
                onOpenCommuteMap={() => setActiveSection('commute')}
              />
            )}

            {activeSection === 'focus' && (
              <FocusAndHomePanel
                periods={periods}
                onAddPeriod={(p) => setPeriods((prev) => [...prev, p])}
                onUpdatePeriod={(id, patch) =>
                  setPeriods((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)))
                }
                onDeletePeriod={(id) => setPeriods((prev) => prev.filter((p) => p.id !== id))}
                currentTimeMinutes={currentTimeMinutes}
                activePeriod={activePeriod}
                arrivedAtWork={arrivedAtWork}
                isAtHome={isAtHome}
                onToggleAtHome={(atHome) => {
                  setIsAtHome(atHome);
                  if (atHome) setArrivedAtWork(false);
                }}
                liveLocation={liveLocation}
                locationStatus={locationStatus}
                distanceFromHomeMeters={distanceFromHomeMeters}
                onRefreshLocation={refreshLocation}
                bedtime={bedtime}
                onBedtimeChange={setBedtime}
                isBedtimeLocked={isBedtimeLocked}
                homeMute={homeMute}
                onActivateHomeMute={handleActivateHomeMute}
                onSubmitOverrideAttempt={handleSubmitOverrideAttempt}
                credentials={credentials}
                onCredentialsChange={setCredentials}
                onOpenMapsApp={() => setActiveSection('commute')}
                onOpenSettingsApp={() => setActiveSection('settings')}
                todayVacation={todayVacation}
              />
            )}

            {activeSection === 'marketplace' && (
              <MarketplacePanel
                coins={coins}
                friends={friends}
                orders={marketplaceOrders}
                avatar={profileCustomization.avatar}
                unlockedCosmetics={unlockedCosmetics}
                dateKey={liveZonedTime.dateKey}
                secondsUntilReset={liveZonedTime.secondsUntilMidnight}
                dailyPurchaseCounts={activeDailyCounts}
                initialCategory={marketplaceCategory}
                onPurchaseItem={handlePurchaseMarketplaceItem}
                onEquipCosmetic={handleEquipCosmetic}
                onOpenAvatarStudio={() => {
                  setSettingsTab('profile');
                  setActiveSection('settings');
                }}
                onOpenFreeWorkout={() => {
                  setExerciseMode('free');
                  setActiveSection('alarm');
                }}
              />
            )}

            {activeSection === 'survey' && (
              <OnboardingSurvey
                initialSurvey={survey}
                defaultUsername={credentials.username !== 'citizen01' ? credentials.username : ''}
                onCompleteSurvey={handleCompleteSurvey}
                onUnlockForEdit={handleUnlockSurveyForEdit}
                onLoginAccount={handleLoginAccount}
                hasGoogleMaps={Boolean(MAPS_API_KEY)}
                liveLocation={liveLocation}
                locationStatus={locationStatus}
                onRefreshLocation={refreshLocation}
                onCloseView={() => setActiveSection('alarm')}
              />
            )}

            {activeSection === 'settings' && (
              <SettingsPanel
                theme={theme}
                onThemeChange={setTheme}
                language={language}
                onLanguageChange={setLanguage}
                activeTimezone={displayedTimezone}
                onActiveTimezoneChange={setActiveTimezone}
                credentials={credentials}
                onCredentialsChange={setCredentials}
                isAccountSaved={Boolean(authToken)}
                onSaveAccountCredentials={handleSaveAccountCredentials}
                homeMuteActive={homeMute.active}
                survey={survey}
                profileEmail={profileEmail}
                onProfileEmailChange={setProfileEmail}
                googleAccount={googleAccount}
                onGoogleAccountChange={setGoogleAccount}
                friends={friends}
                onAddFriend={(fr) => setFriends((prev) => [fr, ...prev])}
                onRemoveFriend={(id) => setFriends((prev) => prev.filter((f) => f.id !== id))}
                activeCoWalkFriendName={friendName}
                onSelectCoWalkFriend={(name) => {
                  setFriendName(name);
                  setFriendCoWalking(true);
                }}
                permissionPrefs={permissionPrefs}
                onPermissionPrefsChange={setPermissionPrefs}
                bugReports={bugReports}
                onAddBugReport={(rep) => setBugReports((prev) => [rep, ...prev])}
                onOpenSurvey={() => setActiveSection('survey')}
                onLogOut={handleLogOut}
                profile={profileCustomization}
                onProfileChange={setProfileCustomization}
                unlockedCosmetics={unlockedCosmetics}
                initialCategory={settingsTab}
                onGoToMarketplace={(cat) => {
                  setMarketplaceCategory(cat ?? 'all');
                  setActiveSection('marketplace');
                }}
                vacationDays={vacationDays}
                onAddVacationDay={handleAddVacationDay}
                onRemoveVacationDay={handleRemoveVacationDay}
                workPeriods={workPeriods}
                isDuringWorkHours={isDuringWorkHours}
                todayDateKey={liveZonedTime.dateKey}
                onPushScheduleNotification={pushScheduleNotification}
              />
            )}
          </>
        )}
      </main>

      {/* Quiet Footer */}
      {!surveyGateActive && !loggedOut && (
        <footer className="hidden md:block border-t border-slate-200 bg-white">
          <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between text-xs text-slate-500">
            <span>ECITY</span>
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => setActiveSection('survey')}
                className="hover:text-slate-900 transition-colors"
              >
                {t.navSurvey}
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('friends')}
                className="hover:text-slate-900 transition-colors"
              >
                {t.navFriends}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSettingsTab('all');
                  setActiveSection('settings');
                }}
                className="hover:text-slate-900 transition-colors"
              >
                {t.navSettings}
              </button>
            </div>
          </div>
        </footer>
      )}

      {/* Mobile Bottom Tab Navigation (<= 15% mobile viewport cap) */}
      {!surveyGateActive && !loggedOut && (
        <nav
          aria-label="Mobile section navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 grid grid-cols-6 h-14"
        >
          <button
            type="button"
            onClick={() => setActiveSection('alarm')}
            className={`flex flex-col items-center justify-center text-[10px] font-medium ${
              activeSection === 'alarm' ? 'text-blue-600' : 'text-slate-600'
            }`}
          >
            <BellRing className="w-4 h-4" />
            <span className="truncate max-w-full px-0.5">Alarm</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('commute')}
            className={`flex flex-col items-center justify-center text-[10px] font-medium ${
              activeSection === 'commute' ? 'text-blue-600' : 'text-slate-600'
            }`}
          >
            <Compass className="w-4 h-4" />
            <span className="truncate max-w-full px-0.5">Commute</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('focus')}
            className={`flex flex-col items-center justify-center text-[10px] font-medium ${
              activeSection === 'focus' ? 'text-blue-600' : 'text-slate-600'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span className="truncate max-w-full px-0.5">Lock</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('friends')}
            className={`flex flex-col items-center justify-center text-[10px] font-medium ${
              activeSection === 'friends' ? 'text-blue-600' : 'text-slate-600'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span className="truncate max-w-full px-0.5">Friends</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('marketplace')}
            className={`flex flex-col items-center justify-center text-[10px] font-medium ${
              activeSection === 'marketplace' ? 'text-blue-600' : 'text-slate-600'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="truncate max-w-full px-0.5">Market</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSettingsTab('all');
              setActiveSection('settings');
            }}
            className={`flex flex-col items-center justify-center text-[10px] font-medium ${
              activeSection === 'settings' ? 'text-blue-600' : 'text-slate-600'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span className="truncate max-w-full px-0.5">Settings</span>
          </button>
        </nav>
      )}
    </div>
  );

  if (!MAPS_API_KEY) {
    return content;
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      libraries={['places', 'routes', 'marker']}
      language="en"
      region="US"
    >
      {content}
    </APIProvider>
  );
}
