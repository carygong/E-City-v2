import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellOff,
  Briefcase,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  EyeOff,
  Globe,
  HelpCircle,
  KeyRound,
  Languages,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  MessageSquareWarning,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  Sun,
  Trash2,
  User,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import {
  timeToMinutes,
  type AppLanguage,
  type AppTheme,
  type BugReportEntry,
  type CitizenAccountPublic,
  type CitizenCredentials,
  type CitizenSurveyData,
  type FriendContact,
  type MarketplaceCategory,
  type PermissionPreferences,
  type ProfileCustomization,
  type VacationDay,
  type WorkPeriod,
} from '../types/civic';
import { DEFAULT_AVATAR_CONFIG } from '../utils/avatarData';
import { PixelAvatar } from './PixelAvatar';
import { ProfileAvatarStudio } from './ProfileAvatarStudio';
import {
  formatShortTimeForIana,
  getCountryTimezoneOptions,
  getLiveZonedTime,
  getLocalCountryTimezone,
} from '../utils/countryTimezones';
import { getTranslations, SUPPORTED_LANGUAGES } from '../utils/i18n';

type SettingsCategory =
  | 'all'
  | 'theme'
  | 'profile'
  | 'friends'
  | 'permissions'
  | 'help'
  | 'region'
  | 'language'
  | 'logout';

type PermStatus = 'granted' | 'denied' | 'prompt' | 'unknown';

interface SettingsPanelProps {
  theme: AppTheme;
  onThemeChange: (theme: AppTheme) => void;
  language: AppLanguage;
  onLanguageChange: (lang: AppLanguage) => void;
  activeTimezone: string;
  onActiveTimezoneChange: (tz: string) => void;
  credentials: CitizenCredentials;
  onCredentialsChange: (creds: CitizenCredentials) => void;
  isAccountSaved?: boolean;
  onSaveAccountCredentials?: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  homeMuteActive: boolean;
  survey: CitizenSurveyData | null;
  profileEmail: string;
  onProfileEmailChange: (email: string) => void;
  googleAccount: string;
  onGoogleAccountChange: (email: string) => void;
  friends: FriendContact[];
  onAddFriend: (friend: FriendContact) => void;
  onRemoveFriend: (id: string) => void;
  activeCoWalkFriendName: string;
  onSelectCoWalkFriend: (name: string) => void;
  permissionPrefs: PermissionPreferences;
  onPermissionPrefsChange: (prefs: PermissionPreferences) => void;
  bugReports: BugReportEntry[];
  onAddBugReport: (report: BugReportEntry) => void;
  onOpenSurvey: () => void;
  onLogOut: (resetAllData: boolean) => void;
  profile: ProfileCustomization;
  onProfileChange: (next: ProfileCustomization) => void;
  unlockedCosmetics: string[];
  onGoToMarketplace?: (category?: MarketplaceCategory) => void;
  initialCategory?: SettingsCategory;
  vacationDays?: VacationDay[];
  onAddVacationDay?: (day: VacationDay) => void;
  onRemoveVacationDay?: (id: string) => void;
  workPeriods?: WorkPeriod[];
  isDuringWorkHours?: boolean;
  todayDateKey?: string;
  onPushScheduleNotification?: () => boolean;
}

const FAQ_ITEMS: { q: string; a: string }[] = [
  {
    q: 'How do I silence the morning wake-up alarm?',
    a: 'Start your camera in the Wake-Up Alarm tab and perform your assigned exercise (from 10 options including Jumping Jacks, Squats, Push-ups, Burpees, Mountain Climbers, Sit-ups, Wall Sit, and more). The skeletal limb tracker counts your reps or hold seconds automatically—manual rep entry is disabled.',
  },
  {
    q: 'How does the +15% friend commute bonus work?',
    a: 'Set your school or workplace on Google Maps, invite or select a friend from Friends Chat or Settings, and toggle "Co-Walking With Friend" while walking along the mapped route to earn 15% extra Dawn Coins.',
  },
  {
    q: 'Why are social media and gaming apps shut down automatically?',
    a: 'During scheduled class or work periods, during an active Irreversible Home Mute (30m–3h), and 30 minutes before your bedtime, only essential apps (Messages, Google Maps, Settings, Phone & SOS) stay unlocked.',
  },
  {
    q: 'How do I edit my locked survey or cancel an active Home Mute?',
    a: 'To protect your discipline goals, editing the Profile Survey requires typing your locked email and password 10 times, and ending an active Home Mute early requires typing your username and password 20 times.',
  },
];

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  theme,
  onThemeChange,
  language,
  onLanguageChange,
  activeTimezone,
  onActiveTimezoneChange,
  credentials,
  onCredentialsChange,
  isAccountSaved = false,
  onSaveAccountCredentials,
  homeMuteActive,
  survey,
  profileEmail,
  onProfileEmailChange,
  googleAccount,
  onGoogleAccountChange,
  friends,
  onAddFriend,
  onRemoveFriend,
  activeCoWalkFriendName,
  onSelectCoWalkFriend,
  permissionPrefs,
  onPermissionPrefsChange,
  bugReports,
  onAddBugReport,
  onOpenSurvey,
  onLogOut,
  profile,
  onProfileChange,
  unlockedCosmetics,
  onGoToMarketplace,
  initialCategory = 'all',
  vacationDays = [],
  onAddVacationDay,
  onRemoveVacationDay,
  workPeriods = [],
  isDuringWorkHours = false,
  todayDateKey = '',
  onPushScheduleNotification,
}) => {
  const t = getTranslations(language);
  const [category, setCategory] = useState<SettingsCategory>(initialCategory);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  // Profile local edit state
  const [showPass, setShowPass] = useState(false);
  const [googleInput, setGoogleInput] = useState(googleAccount);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingAccount, setSavingAccount] = useState(false);

  useEffect(() => {
    setGoogleInput(googleAccount);
  }, [googleAccount]);

  // Friends add form & @username search
  const [newFriendName, setNewFriendName] = useState('');
  const [newFriendContact, setNewFriendContact] = useState('');
  const [newFriendRelation, setNewFriendRelation] = useState<FriendContact['relation']>('Friend');
  const [friendUsernameQuery, setFriendUsernameQuery] = useState('');
  const [friendSearchResults, setFriendSearchResults] = useState<CitizenAccountPublic[]>([]);
  const [searchingUsernames, setSearchingUsernames] = useState(false);
  const [friendLookupNotice, setFriendLookupNotice] = useState<string | null>(null);

  // Permissions state
  const [cameraPerm, setCameraPerm] = useState<PermStatus>('unknown');
  const [locationPerm, setLocationPerm] = useState<PermStatus>('unknown');
  const [notifPerm, setNotifPerm] = useState<PermStatus>('unknown');
  const [permFeedback, setPermFeedback] = useState<string | null>(null);
  const [vacDate, setVacDate] = useState<string>(todayDateKey || new Date().toISOString().slice(0, 10));
  const [vacLabel, setVacLabel] = useState<string>('');

  // Help & Feedback state
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [bugCategory, setBugCategory] = useState('Exercise Camera & Limb Tracking');
  const [bugTitle, setBugTitle] = useState('');
  const [bugDescription, setBugDescription] = useState('');
  const [submittingBug, setSubmittingBug] = useState(false);
  const [bugError, setBugError] = useState<string | null>(null);
  const [bugSuccess, setBugSuccess] = useState<string | null>(null);

  // Region timezone state
  const countryTimezones = useMemo(() => getCountryTimezoneOptions(), []);
  const localCountryTz = useMemo(
    () => getLocalCountryTimezone(countryTimezones),
    [countryTimezones]
  );
  const [tzSearch, setTzSearch] = useState('');
  const [liveNow, setLiveNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setLiveNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const filteredTimezones = useMemo(() => {
    const q = tzSearch.trim().toLowerCase();
    if (!q) return countryTimezones;
    return countryTimezones.filter(
      (opt) =>
        opt.country.toLowerCase().includes(q) ||
        opt.offsetLabel.toLowerCase().includes(q) ||
        opt.aliases.some((a) => a.toLowerCase().includes(q))
    );
  }, [countryTimezones, tzSearch]);

  // Log out confirmation state
  const [confirmLogoutMode, setConfirmLogoutMode] = useState<'none' | 'lock' | 'reset'>('none');

  // Query real browser permission states
  const refreshPermissions = useCallback(async () => {
    if (typeof Notification !== 'undefined') {
      setNotifPerm(
        Notification.permission === 'default' ? 'prompt' : (Notification.permission as PermStatus)
      );
    }
    if (navigator.permissions && typeof navigator.permissions.query === 'function') {
      try {
        const cam = await navigator.permissions.query({ name: 'camera' as PermissionName });
        setCameraPerm(cam.state as PermStatus);
      } catch {
        setCameraPerm('unknown');
      }
      try {
        const geo = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
        setLocationPerm(geo.state as PermStatus);
      } catch {
        setLocationPerm('unknown');
      }
    }
  }, []);

  useEffect(() => {
    void refreshPermissions();
  }, [refreshPermissions]);

  const requestCameraPermission = async () => {
    setPermFeedback(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setPermFeedback('Camera API is unavailable in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach((track) => track.stop());
      setCameraPerm('granted');
      setPermFeedback('Camera access verified and granted.');
    } catch (err) {
      setCameraPerm('denied');
      setPermFeedback(
        err instanceof Error ? `Camera permission declined: ${err.message}` : 'Camera permission declined.'
      );
    }
  };

  const requestLocationPermission = () => {
    setPermFeedback(null);
    if (!navigator.geolocation) {
      setPermFeedback('Geolocation API is unavailable in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => {
        setLocationPerm('granted');
        setPermFeedback('Location permission verified and granted.');
      },
      (err) => {
        setLocationPerm('denied');
        setPermFeedback(`Location request returned: ${err.message}`);
      },
      { timeout: 6000 }
    );
  };

  const requestNotificationPermission = async () => {
    setPermFeedback(null);
    if (typeof Notification === 'undefined') {
      setPermFeedback('Browser notifications are not supported here.');
      return;
    }
    const result = await Notification.requestPermission();
    setNotifPerm(result === 'default' ? 'prompt' : (result as PermStatus));
    setPermFeedback(`Notifications status: ${result}`);
  };

  const testAlarmAudio = () => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        setPermFeedback('Web Audio is unavailable.');
        return;
      }
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.26);
      setPermFeedback('Audio playback permission confirmed.');
    } catch {
      setPermFeedback('Audio playback requires direct interaction.');
    }
  };

  useEffect(() => {
    if (category !== 'all' && category !== 'friends') return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearchingUsernames(true);
      try {
        const res = await fetch(
          `/api/accounts/search?q=${encodeURIComponent(friendUsernameQuery.trim())}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as { accounts?: CitizenAccountPublic[] };
        if (!cancelled && Array.isArray(data.accounts)) {
          setFriendSearchResults(data.accounts);
        }
      } catch {
        // Ignore transient search error
      } finally {
        if (!cancelled) setSearchingUsernames(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [category, friendUsernameQuery]);

  const handleSaveGoogleAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = googleInput.trim();
    onGoogleAccountChange(cleaned);
    setProfileError(null);
    setProfileNotice(
      cleaned ? `Google Account (${cleaned}) saved to profile.` : 'Google Account unlinked.'
    );
  };

  const handlePersistAccountCredentials = async () => {
    if (!onSaveAccountCredentials) return;
    setProfileError(null);
    setProfileNotice(null);
    setSavingAccount(true);
    const res = await onSaveAccountCredentials(credentials.username, credentials.password);
    setSavingAccount(false);
    if (!res.ok) {
      setProfileError(res.error || 'Could not save account credentials.');
      return;
    }
    setProfileNotice(
      `Account @${credentials.username.replace(/^@+/, '')} saved. You can log in anytime or let others add you by username.`
    );
  };

  const handleAddAccountFriend = (acc: CitizenAccountPublic) => {
    if (acc.username.toLowerCase() === credentials.username.trim().toLowerCase()) {
      setFriendLookupNotice('That is your own account.');
      return;
    }
    if (friends.some((f) => f.username?.toLowerCase() === acc.username.toLowerCase())) {
      setFriendLookupNotice(`@${acc.username} is already in your friends list.`);
      return;
    }
    onAddFriend({
      id: `fr_${acc.username.toLowerCase()}`,
      name: acc.displayName || acc.username,
      username: acc.username,
      contact: `@${acc.username}`,
      relation: 'Friend',
      avatar: { ...DEFAULT_AVATAR_CONFIG, ...acc.avatar },
      displayTitle: acc.displayTitle,
    });
    setFriendLookupNotice(`Added @${acc.username} to your friends list.`);
    setFriendUsernameQuery('');
  };

  const handleLookupExactUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    setFriendLookupNotice(null);
    const cleaned = friendUsernameQuery.trim().replace(/^@+/, '');
    if (!cleaned) return;
    try {
      const res = await fetch(`/api/accounts/lookup/${encodeURIComponent(cleaned)}`);
      const data = (await res.json()) as { account?: CitizenAccountPublic; error?: string };
      if (!res.ok || !data.account) {
        setFriendLookupNotice(data.error || `No saved account found for "@${cleaned}".`);
        return;
      }
      handleAddAccountFriend(data.account);
    } catch {
      setFriendLookupNotice('Unable to look up that username right now.');
    }
  };

  const handleCreateFriend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFriendName.trim()) return;
    onAddFriend({
      id: `fr_${Date.now()}`,
      name: newFriendName.trim(),
      contact: newFriendContact.trim() || 'App Citizen',
      relation: newFriendRelation,
    });
    setNewFriendName('');
    setNewFriendContact('');
  };

  const handleSubmitBugReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setBugError(null);
    setBugSuccess(null);
    if (!bugTitle.trim() || !bugDescription.trim()) {
      setBugError('Please provide both an issue title and description.');
      return;
    }
    setSubmittingBug(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: bugCategory,
          title: bugTitle.trim(),
          description: bugDescription.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit report.');
      }
      onAddBugReport(data as BugReportEntry);
      setBugTitle('');
      setBugDescription('');
      setBugSuccess(`Submitted report ${(data as BugReportEntry).id}. Thank you for helping improve ECITY.`);
    } catch (err) {
      setBugError(err instanceof Error ? err.message : 'Unable to send bug report.');
    } finally {
      setSubmittingBug(false);
    }
  };

  const showSection = (sec: Exclude<SettingsCategory, 'all'>) =>
    category === 'all' || category === sec;

  const navItems: {
    id: SettingsCategory;
    label: string;
    detail: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'all',
      label: 'All Settings',
      detail: 'Complete overview',
      icon: <ShieldCheck className="w-4 h-4" />,
    },
    {
      id: 'theme',
      label: t.secTheme,
      detail: theme === 'dark' ? t.themeDark : t.themeLight,
      icon: theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />,
    },
    {
      id: 'profile',
      label: t.secProfile,
      detail: credentials.username,
      icon: <User className="w-4 h-4" />,
    },
    {
      id: 'friends',
      label: t.secFriends,
      detail: `${friends.length} saved`,
      icon: <Users className="w-4 h-4" />,
    },
    {
      id: 'permissions',
      label: t.secPermissions,
      detail: 'Camera · Location',
      icon: <Camera className="w-4 h-4" />,
    },
    {
      id: 'help',
      label: t.secHelp,
      detail: 'Q&A · Report bug',
      icon: <HelpCircle className="w-4 h-4" />,
    },
    {
      id: 'region',
      label: t.secRegion,
      detail: activeTimezone || 'Timezone',
      icon: <Globe className="w-4 h-4" />,
    },
    {
      id: 'language',
      label: t.secLanguage,
      detail: SUPPORTED_LANGUAGES.find((l) => l.code === language)?.name ?? 'English',
      icon: <Languages className="w-4 h-4" />,
    },
    {
      id: 'logout',
      label: t.secLogout,
      detail: 'Session & account',
      icon: <LogOut className="w-4 h-4" />,
    },
  ];

  const renderPermLabel = (status: PermStatus) => {
    if (status === 'granted') {
      return <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Allowed</span>;
    }
    if (status === 'denied') {
      return <span className="text-xs font-semibold text-red-700 dark:text-red-400">Blocked</span>;
    }
    if (status === 'prompt') {
      return <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">Ask on Use</span>;
    }
    return <span className="text-xs font-medium text-slate-500">Tap to Verify</span>;
  };

  const detectedClock = getLiveZonedTime(activeTimezone || localCountryTz.value, liveNow);

  return (
    <section aria-labelledby="settings-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Navigation Sidebar */}
      <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-4 space-y-3 lg:sticky lg:top-20">
        <div className="px-2 pb-3 border-b border-slate-100 flex items-center gap-3">
          <PixelAvatar
            config={profile.avatar}
            size={48}
            label={`${survey?.name || credentials.username} Avatar`}
          />
          <div className="min-w-0">
            <h2 id="settings-heading" className="text-lg font-bold text-slate-900 truncate">
              {t.settingsTitle}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">{profile.displayTitle}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1.5">
          {navItems.map((item) => {
            const active = category === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCategory(item.id)}
                className={`w-full px-3 py-2.5 rounded-lg text-left flex items-center justify-between gap-2 transition-colors ${
                  active
                    ? 'bg-blue-50 text-blue-700 font-semibold border border-blue-200 dark:border-blue-800'
                    : 'text-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className={active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}>
                    {item.icon}
                  </span>
                  <span className="text-xs sm:text-sm truncate">{item.label}</span>
                </span>
                <span className="hidden lg:inline text-[11px] text-slate-500 truncate max-w-[110px]">
                  {item.detail}
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Settings Cards */}
      <div className="lg:col-span-8 space-y-6">
        {/* 1. Theme: Dark / Light Mode */}
        {showSection('theme') && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">{t.secTheme}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Switch between clean daylight contrast and low-glare Dark Mode.
                </p>
              </div>
              <span className="text-xs font-mono font-semibold text-blue-700">
                {theme === 'dark' ? t.themeDark : t.themeLight}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onThemeChange('light')}
                className={`p-4 rounded-lg border text-left transition-colors flex items-center justify-between gap-3 ${
                  theme === 'light'
                    ? 'border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950/30'
                    : 'border-slate-200 hover:border-slate-400 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Sun className="w-5 h-5 text-amber-500" />
                  <div>
                    <span className="block text-sm font-semibold">{t.themeLight}</span>
                    <span className="block text-xs text-slate-500">Crisp daylight surfaces</span>
                  </div>
                </div>
                {theme === 'light' && <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => onThemeChange('dark')}
                className={`p-4 rounded-lg border text-left transition-colors flex items-center justify-between gap-3 ${
                  theme === 'dark'
                    ? 'border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950/30'
                    : 'border-slate-200 hover:border-slate-400 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Moon className="w-5 h-5 text-blue-500" />
                  <div>
                    <span className="block text-sm font-semibold">{t.themeDark}</span>
                    <span className="block text-xs text-slate-500">Deep slate night comfort</span>
                  </div>
                </div>
                {theme === 'dark' && <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />}
              </button>
            </div>
          </div>
        )}

        {/* 2. Profile: Avatar Studio + Username, Password, Email, Google Account */}
        {showSection('profile') && (
          <div className="space-y-6">
            <ProfileAvatarStudio
              citizenName={survey?.name || credentials.username}
              profile={profile}
              onProfileChange={onProfileChange}
              unlockedCosmetics={unlockedCosmetics}
              onGoToMarketplace={onGoToMarketplace}
            />
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">{t.secProfile}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Manage your username, password, contact email, and linked Google Account.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenSurvey}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {survey?.completed ? 'View Locked Survey' : 'Complete Survey'}
              </button>
            </div>

            {homeMuteActive && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                Username and password edits are locked while an Irreversible Home Mute is active.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="settings-username" className="block text-xs font-medium text-slate-600 mb-1">
                  Username
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="settings-username"
                    type="text"
                    disabled={homeMuteActive}
                    value={credentials.username}
                    onChange={(e) =>
                      onCredentialsChange({ ...credentials, username: e.target.value })
                    }
                    className="w-full h-11 pl-9 pr-3 rounded-lg border border-slate-300 text-sm disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="settings-password" className="block text-xs font-medium text-slate-600 mb-1">
                  Password
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="settings-password"
                    type={showPass ? 'text' : 'password'}
                    disabled={homeMuteActive}
                    value={credentials.password}
                    onChange={(e) =>
                      onCredentialsChange({ ...credentials, password: e.target.value })
                    }
                    className="w-full h-11 pl-9 pr-10 rounded-lg border border-slate-300 text-sm disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((s) => !s)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="settings-email" className="block text-xs font-medium text-slate-600 mb-1">
                  Email Address {survey?.completed ? '(Survey Lock Active)' : ''}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="settings-email"
                    type="email"
                    value={survey?.completed ? survey.email : profileEmail}
                    readOnly={Boolean(survey?.completed)}
                    onChange={(e) => onProfileEmailChange(e.target.value)}
                    placeholder="citizen@example.com"
                    className="w-full h-11 pl-9 pr-3 rounded-lg border border-slate-300 text-sm read-only:opacity-75"
                  />
                </div>
                {survey?.completed && (
                  <span className="block text-[11px] text-slate-500 mt-1">
                    Unlock Profile Survey (10x entry) to modify locked survey email.
                  </span>
                )}
              </div>

              <form onSubmit={handleSaveGoogleAccount}>
                <label htmlFor="settings-google" className="block text-xs font-medium text-slate-600 mb-1">
                  Google Account
                </label>
                <div className="flex gap-2">
                  <input
                    id="settings-google"
                    type="email"
                    value={googleInput}
                    onChange={(e) => setGoogleInput(e.target.value)}
                    placeholder="yourname@gmail.com"
                    className="flex-1 min-w-0 h-11 px-3 rounded-lg border border-slate-300 text-sm"
                  />
                  <button
                    type="submit"
                    className="h-11 px-3.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap"
                  >
                    {googleAccount && googleInput.trim() === googleAccount ? 'Saved' : 'Save'}
                  </button>
                </div>
                <span className="block text-[11px] text-slate-500 mt-1">
                  {googleAccount
                    ? `Linked Google Account: ${googleAccount}`
                    : 'Enter a Gmail / Google email to associate with your profile.'}
                </span>
              </form>
            </div>

              {onSaveAccountCredentials && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <span className="text-xs text-slate-600">
                    {isAccountSaved
                      ? `Saved on server as @${credentials.username.replace(/^@+/, '')}`
                      : 'Save your username and password so logging in restores your full account.'}
                  </span>
                  <button
                    type="button"
                    disabled={homeMuteActive || savingAccount}
                    onClick={() => void handlePersistAccountCredentials()}
                    className="h-10 px-4 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 disabled:opacity-50 whitespace-nowrap"
                  >
                    {savingAccount
                      ? 'Saving...'
                      : isAccountSaved
                        ? 'Save Account Changes'
                        : 'Save Account'}
                  </button>
                </div>
              )}

              {profileError && (
                <p role="alert" className="text-xs font-medium text-red-700 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{profileError}</span>
                </p>
              )}

              {profileNotice && (
                <p className="text-xs font-medium text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{profileNotice}</span>
                </p>
              )}
            </div>
          </div>
        )}

        {/* 3. Friends: Add by Username + Contacts */}
        {showSection('friends') && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-900">{t.secFriends}</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Find saved citizens by @username or add personal contacts. Pick any friend as your active +15% co-walk partner.
              </p>
            </div>

            {/* Search Saved Accounts by Username */}
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
              <form onSubmit={(e) => void handleLookupExactUsername(e)} className="flex flex-wrap gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={friendUsernameQuery}
                    onChange={(e) => {
                      setFriendUsernameQuery(e.target.value);
                      setFriendLookupNotice(null);
                    }}
                    placeholder="Find saved citizen by @username..."
                    aria-label="Search friends by username"
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 whitespace-nowrap"
                >
                  Add by @Username
                </button>
              </form>

              {friendLookupNotice && (
                <p className="text-xs font-medium text-blue-700">{friendLookupNotice}</p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto">
                {searchingUsernames ? (
                  <p className="text-xs text-slate-500">Searching saved accounts...</p>
                ) : (
                  friendSearchResults
                    .filter((acc) => acc.username.toLowerCase() !== credentials.username.trim().toLowerCase())
                    .map((acc) => {
                      const alreadyAdded = friends.some(
                        (f) => f.username?.toLowerCase() === acc.username.toLowerCase()
                      );
                      return (
                        <div
                          key={acc.username}
                          className="p-2.5 rounded-lg border border-slate-200 bg-white flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <PixelAvatar
                              config={{ ...DEFAULT_AVATAR_CONFIG, ...acc.avatar }}
                              size={32}
                              label={acc.displayName}
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 truncate">
                                {acc.displayName}
                              </p>
                              <p className="text-[11px] font-mono text-slate-500 truncate">
                                @{acc.username}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={alreadyAdded}
                            onClick={() => handleAddAccountFriend(acc)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border whitespace-nowrap shrink-0 ${
                              alreadyAdded
                                ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                                : 'border-slate-300 bg-slate-50 text-slate-800 hover:border-blue-600'
                            }`}
                          >
                            {alreadyAdded ? 'Added' : 'Add'}
                          </button>
                        </div>
                      );
                    })
                )}
              </div>
            </div>

            <form onSubmit={handleCreateFriend} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                required
                value={newFriendName}
                onChange={(e) => setNewFriendName(e.target.value)}
                placeholder="Manual friend or contact name"
                className="sm:col-span-4 h-10 px-3 rounded-lg border border-slate-300 text-xs"
              />
              <input
                type="text"
                value={newFriendContact}
                onChange={(e) => setNewFriendContact(e.target.value)}
                placeholder="Phone or email"
                className="sm:col-span-4 h-10 px-3 rounded-lg border border-slate-300 text-xs"
              />
              <select
                value={newFriendRelation}
                onChange={(e) =>
                  setNewFriendRelation(e.target.value as FriendContact['relation'])
                }
                aria-label="Contact relationship"
                className="sm:col-span-2 h-10 px-2 rounded-lg border border-slate-300 bg-white text-xs"
              >
                <option value="Friend">Friend</option>
                <option value="Classmate">Classmate</option>
                <option value="Coworker">Coworker</option>
                <option value="Emergency">Emergency</option>
              </select>
              <button
                type="submit"
                className="sm:col-span-2 h-10 px-3 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </form>

            {friends.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                No contacts saved yet. Add a friend above to track co-walks together.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {friends.map((fr) => {
                  const isActiveBuddy =
                    activeCoWalkFriendName.trim().toLowerCase() === fr.name.trim().toLowerCase();
                  return (
                    <div
                      key={fr.id}
                      className="p-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {fr.avatar && (
                          <PixelAvatar
                            config={{ ...DEFAULT_AVATAR_CONFIG, ...fr.avatar }}
                            size={32}
                            label={fr.name}
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900 truncate">
                              {fr.name}
                            </span>
                            <span className="text-[11px] font-medium text-slate-500">
                              · {fr.relation}
                            </span>
                          </div>
                          <span className="text-xs text-slate-500 block truncate">
                            {fr.username ? `@${fr.username}` : fr.contact}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectCoWalkFriend(fr.name)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                            isActiveBuddy
                              ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                              : 'border-slate-200 text-slate-700 hover:border-blue-600'
                          }`}
                        >
                          {isActiveBuddy ? 'Active Co-Walk (+15%)' : 'Set Co-Walk Buddy'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveFriend(fr.id)}
                          aria-label={`Remove ${fr.name}`}
                          className="p-2 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 4. Permissions: Camera, Location, Notifications, Audio & Enforcement */}
        {showSection('permissions') && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-900">{t.secPermissions}</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Inspect and request live browser access for Camera, Location, Notifications, and Alarm Audio.
              </p>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
              <div className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Camera className="w-4 h-4 text-blue-600 shrink-0" />
                  <div>
                    <span className="block text-sm font-semibold text-slate-900">Camera</span>
                    <span className="block text-xs text-slate-500">
                      Required for morning exercise limb tracking
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {renderPermLabel(cameraPerm)}
                  <button
                    type="button"
                    onClick={() => void requestCameraPermission()}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Verify Camera
                  </button>
                </div>
              </div>

              <div className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                  <div>
                    <span className="block text-sm font-semibold text-slate-900">Location (GPS)</span>
                    <span className="block text-xs text-slate-500">
                      Used by Google Maps commute & break return-to-class tracking
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {renderPermLabel(locationPerm)}
                  <button
                    type="button"
                    onClick={requestLocationPermission}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Verify Location
                  </button>
                </div>
              </div>

              <div className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Bell className="w-4 h-4 text-blue-600 shrink-0" />
                  <div>
                    <span className="block text-sm font-semibold text-slate-900">Notifications</span>
                    <span className="block text-xs text-slate-500">
                      Break end reminders, late warnings & bedtime -30m alerts
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {renderPermLabel(notifPerm)}
                  <button
                    type="button"
                    onClick={() => void requestNotificationPermission()}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Enable Alerts
                  </button>
                </div>
              </div>

              <div className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Volume2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <div>
                    <span className="block text-sm font-semibold text-slate-900">Alarm Audio Output</span>
                    <span className="block text-xs text-slate-500">
                      Tests Web Audio synthesizer used by the morning siren
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={testAlarmAudio}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Test Tone
                </button>
              </div>
            </div>

            {permFeedback && (
              <p className="text-xs font-medium text-blue-700">{permFeedback}</p>
            )}

            {/* Policy Enforcement Preferences */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <span className="block text-xs font-semibold text-slate-700">
                App & Safety Permissions
              </span>
              <label className="flex items-center justify-between gap-3 text-xs text-slate-700 cursor-pointer">
                <span>Always permit Phone & Emergency SOS during work/bedtime locks</span>
                <input
                  type="checkbox"
                  checked={permissionPrefs.allowSosDuringLocks}
                  onChange={(e) =>
                    onPermissionPrefsChange({
                      ...permissionPrefs,
                      allowSosDuringLocks: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-blue-600"
                />
              </label>
              <label className="flex items-center justify-between gap-3 text-xs text-slate-700 cursor-pointer">
                <span>Prompt for live camera check as soon as alarm rings</span>
                <input
                  type="checkbox"
                  checked={permissionPrefs.autoStartExerciseCamera}
                  onChange={(e) =>
                    onPermissionPrefsChange({
                      ...permissionPrefs,
                      autoStartExerciseCamera: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-blue-600"
                />
              </label>
              <label className="flex items-center justify-between gap-3 text-xs text-slate-700 cursor-pointer">
                <span>Enable return-to-class location warning before breaks end</span>
                <input
                  type="checkbox"
                  checked={permissionPrefs.breakReturnAlerts}
                  onChange={(e) =>
                    onPermissionPrefsChange({
                      ...permissionPrefs,
                      breakReturnAlerts: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-blue-600"
                />
              </label>
              <label className="flex items-center justify-between gap-3 text-xs text-slate-700 cursor-pointer">
                <span>
                  Notify me about vacation days &amp; work hours (automatically suppressed during work hours)
                </span>
                <input
                  type="checkbox"
                  checked={permissionPrefs.scheduleStatusNotifications}
                  onChange={(e) =>
                    onPermissionPrefsChange({
                      ...permissionPrefs,
                      scheduleStatusNotifications: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-blue-600"
                />
              </label>
            </div>

            {/* Vacation Days & Work Hours Notification Panel */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    {isDuringWorkHours ? (
                      <BellOff className="w-4 h-4 text-amber-700" />
                    ) : (
                      <Bell className="w-4 h-4 text-blue-600" />
                    )}
                    <span>Vacation Days &amp; Work Hours Notifications</span>
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {isDuringWorkHours
                      ? 'Work hours are currently active — all pushed notifications are paused until your work block ends.'
                      : permissionPrefs.scheduleStatusNotifications
                        ? 'Outside work hours — vacation days and work hour reminders can be pushed cleanly.'
                        : 'Schedule notifications are currently turned off.'}
                  </p>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-bold whitespace-nowrap ${
                    isDuringWorkHours
                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                      : permissionPrefs.scheduleStatusNotifications
                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                        : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {isDuringWorkHours
                    ? 'PAUSED · WORK HOURS'
                    : permissionPrefs.scheduleStatusNotifications
                      ? 'READY · OUTSIDE WORK'
                      : 'DISABLED'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Work Hours Summary */}
                <div className="p-3.5 rounded-lg bg-white border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900">
                    <span className="flex items-center gap-1.5">
                      <Briefcase className="w-3.5 h-3.5 text-blue-600" />
                      <span>Configured Work Hours</span>
                    </span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {(() => {
                        const totalMins = workPeriods.reduce(
                          (acc, p) => acc + Math.max(0, timeToMinutes(p.endTime) - timeToMinutes(p.startTime)),
                          0
                        );
                        return `${(totalMins / 60).toFixed(1)}h/day`;
                      })()}
                    </span>
                  </div>
                  {workPeriods.length === 0 ? (
                    <p className="text-xs text-slate-500">No work hours scheduled.</p>
                  ) : (
                    <ul className="space-y-1.5 text-xs">
                      {workPeriods.map((wp) => (
                        <li
                          key={wp.id}
                          className="flex items-center justify-between gap-2 text-slate-700"
                        >
                          <span className="truncate">{wp.label}</span>
                          <span className="font-mono tabular-nums text-slate-900 shrink-0">
                            {wp.startTime}–{wp.endTime}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Vacation Days Manager */}
                <div className="p-3.5 rounded-lg bg-white border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Vacation Days</span>
                    </span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {vacationDays.length} saved
                    </span>
                  </div>

                  {vacationDays.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No vacation days scheduled yet. Add one below.
                    </p>
                  ) : (
                    <ul className="space-y-1.5 max-h-28 overflow-y-auto">
                      {vacationDays.map((vac) => (
                        <li
                          key={vac.id}
                          className="flex items-center justify-between gap-2 text-xs text-slate-700"
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                              {vac.date}
                            </span>
                            <span className="truncate">{vac.label}</span>
                            {todayDateKey && vac.date === todayDateKey && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                TODAY
                              </span>
                            )}
                          </div>
                          {onRemoveVacationDay && (
                            <button
                              type="button"
                              onClick={() => onRemoveVacationDay(vac.id)}
                              aria-label={`Remove vacation ${vac.label}`}
                              className="p-1 text-slate-400 hover:text-red-600 shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  {onAddVacationDay && (
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                      <input
                        type="date"
                        value={vacDate}
                        onChange={(e) => setVacDate(e.target.value)}
                        aria-label="Vacation date"
                        className="h-9 px-2 rounded-md border border-slate-300 text-xs font-mono"
                      />
                      <input
                        type="text"
                        value={vacLabel}
                        onChange={(e) => setVacLabel(e.target.value)}
                        placeholder="Vacation label (e.g. Holiday)"
                        aria-label="Vacation label"
                        className="flex-1 min-w-[120px] h-9 px-2.5 rounded-md border border-slate-300 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!vacDate) return;
                          onAddVacationDay({
                            id: `vac_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                            date: vacDate,
                            label: vacLabel.trim() || 'Vacation Day',
                          });
                          setVacLabel('');
                        }}
                        className="h-9 px-3 rounded-md bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap"
                      >
                        Add Day
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {onPushScheduleNotification && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Notifications never push during active work hours.</span>
                  </span>
                  <button
                    type="button"
                    disabled={isDuringWorkHours || !permissionPrefs.scheduleStatusNotifications}
                    onClick={() => {
                      const sent = onPushScheduleNotification();
                      setPermFeedback(
                        sent
                          ? 'Vacation days & work hours notification pushed.'
                          : 'Notifications are paused during work hours or disabled.'
                      );
                    }}
                    className="h-9 px-3.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    {isDuringWorkHours ? 'Paused During Work Hours' : 'Push Vacation & Work Summary'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 5. Help & Feedback: Q&A + Report an issue or bug */}
        {showSection('help') && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div>
              <h3 className="text-base font-bold text-slate-900">{t.secHelp}</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Browse frequently asked questions or submit a bug report directly.
              </p>
            </div>

            {/* Q&A Accordion */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-700">Q&amp;A</span>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {FAQ_ITEMS.map((item, idx) => {
                  const open = openFaqIdx === idx;
                  return (
                    <div key={item.q}>
                      <button
                        type="button"
                        onClick={() => setOpenFaqIdx(open ? null : idx)}
                        className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <span className="text-xs sm:text-sm font-semibold text-slate-900">
                          {item.q}
                        </span>
                        {open ? (
                          <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                      </button>
                      {open && (
                        <p className="px-4 pb-3.5 text-xs text-slate-600 leading-relaxed">
                          {item.a}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Report an issue or bug */}
            <form onSubmit={handleSubmitBugReport} className="space-y-3 pt-4 border-t border-slate-100">
              <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <MessageSquareWarning className="w-4 h-4 text-blue-600" />
                <span>Report an Issue or Bug</span>
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={bugCategory}
                  onChange={(e) => setBugCategory(e.target.value)}
                  aria-label="Issue category"
                  className="h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs"
                >
                  <option value="Exercise Camera & Limb Tracking">Exercise Camera & Limb Tracking</option>
                  <option value="Google Maps & Commute">Google Maps & Commute</option>
                  <option value="App Lock & Schedule">App Lock & Schedule</option>
                  <option value="Settings & Account">Settings & Account</option>
                  <option value="Other Bug">Other Bug</option>
                </select>
                <input
                  type="text"
                  value={bugTitle}
                  onChange={(e) => setBugTitle(e.target.value)}
                  placeholder="Short issue summary"
                  className="h-10 px-3 rounded-lg border border-slate-300 text-xs"
                />
              </div>

              <textarea
                rows={3}
                value={bugDescription}
                onChange={(e) => setBugDescription(e.target.value)}
                placeholder="Describe what happened and how to reproduce it..."
                className="w-full p-3 rounded-lg border border-slate-300 text-xs resize-y"
              />

              {bugError && (
                <p role="alert" className="text-xs text-red-700 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{bugError}</span>
                </p>
              )}

              {bugSuccess && (
                <p className="text-xs text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{bugSuccess}</span>
                </p>
              )}

              <button
                type="submit"
                disabled={submittingBug}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 flex items-center gap-2"
              >
                {submittingBug && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Submit Bug Report</span>
              </button>

              {bugReports.length > 0 && (
                <div className="pt-3 space-y-1.5">
                  <span className="block text-[11px] font-medium text-slate-500">
                    Recent Submitted Reports
                  </span>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                    {bugReports.slice(0, 4).map((rep) => (
                      <div key={rep.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <span className="font-mono font-semibold text-slate-700 mr-2">
                            {rep.id}
                          </span>
                          <span className="font-medium text-slate-900 truncate">{rep.title}</span>
                        </div>
                        <span className="text-[11px] font-semibold text-emerald-700 shrink-0">
                          {rep.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </form>
          </div>
        )}

        {/* 6. Region: Timezone */}
        {showSection('region') && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">{t.secRegion} · Timezone</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select your country timezone to keep Live Detected Time accurate.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onActiveTimezoneChange(localCountryTz.value);
                  setTzSearch('');
                }}
                className="text-xs font-medium text-blue-700 underline"
              >
                Use detected ({localCountryTz.country})
              </button>
            </div>

            <div className="px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-500">Active Country Timezone</span>
              <div className="text-right">
                <span className="block text-sm font-semibold text-slate-900">
                  {activeTimezone || localCountryTz.value}
                </span>
                <span className="block text-xs font-mono tabular-nums text-blue-700">
                  {detectedClock.formatted12} ({detectedClock.dateLabel})
                </span>
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={tzSearch}
                onChange={(e) => setTzSearch(e.target.value)}
                placeholder="Search country for timezone..."
                aria-label="Search region timezone"
                className="w-full h-10 pl-9 pr-8 rounded-lg border border-slate-300 text-xs"
              />
              {tzSearch && (
                <button
                  type="button"
                  onClick={() => setTzSearch('')}
                  aria-label="Clear region search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
              {filteredTimezones.map((opt) => {
                const selected = activeTimezone === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onActiveTimezoneChange(opt.value)}
                    className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between gap-2 ${
                      selected
                        ? 'bg-blue-50 text-blue-800 font-semibold'
                        : 'text-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      {selected && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                      <span className="truncate">{opt.country}</span>
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 shrink-0">
                      {formatShortTimeForIana(opt.iana, liveNow)} · {opt.offsetLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 7. Language: English, Spanish, French, Chinese, Japanese, Korean, Russian */}
        {showSection('language') && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">{t.secLanguage}</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Choose the interface language for navigation, metrics, and settings.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {SUPPORTED_LANGUAGES.map((lang) => {
                const active = language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => onLanguageChange(lang.code)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-50 text-blue-800'
                        : 'border-slate-200 hover:border-slate-300 text-slate-800'
                    }`}
                  >
                    <span className="block text-xs font-bold">{lang.nativeName}</span>
                    <span className="block text-[11px] text-slate-500 mt-0.5">{lang.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 8. Log Out */}
        {showSection('logout') && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">{t.secLogout}</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Sign out of your active ECITY session or reset saved local data to start fresh.
              </p>
            </div>

            {confirmLogoutMode === 'none' ? (
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmLogoutMode('lock')}
                  className="min-h-[42px] px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t.logoutButton}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmLogoutMode('reset')}
                  className="min-h-[42px] px-4 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50"
                >
                  Log Out & Clear Session Data
                </button>
              </div>
            ) : (
              <div className="p-4 rounded-lg border border-red-200 bg-red-50/70 space-y-3">
                <p className="text-xs font-medium text-red-900">
                  {confirmLogoutMode === 'reset'
                    ? 'Confirm clearing local survey, contacts, and settings to return to fresh onboarding?'
                    : 'Confirm signing out? You will need your profile credentials to unlock this session.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const resetAll = confirmLogoutMode === 'reset';
                      setConfirmLogoutMode('none');
                      onLogOut(resetAll);
                    }}
                    className="px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800"
                  >
                    {confirmLogoutMode === 'reset' ? 'Confirm Reset & Log Out' : 'Confirm Log Out'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmLogoutMode('none')}
                    className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
