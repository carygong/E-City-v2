import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AdvancedMarker,
  Map as GoogleMap,
  type MapMouseEvent,
  Pin,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Lock,
  LogIn,
  MapPin,
  Plus,
  Search,
  Trash2,
  Unlock,
  User,
  X,
} from 'lucide-react';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';
import {
  CITIZEN_ROLES,
  type CitizenRole,
  type CitizenSurveyData,
  type ExerciseType,
  type PlaceLocation,
  type SurveyBreakWindow,
  type TargetUnit,
  timeToMinutes,
} from '../types/civic';
import {
  formatShortTimeForIana,
  getCountryTimezoneOptions,
  getLiveZonedTime,
  getLocalCountryTimezone,
} from '../utils/countryTimezones';
import type { KnownDeviceLocation, LocationStatus } from '../hooks/useDeviceLocation';

interface OnboardingSurveyProps {
  initialSurvey: CitizenSurveyData | null;
  defaultUsername?: string;
  onCompleteSurvey: (data: CitizenSurveyData) => Promise<{ ok: boolean; error?: string }> | void;
  onUnlockForEdit: () => void;
  onLoginAccount?: (identifier: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  hasGoogleMaps: boolean;
  liveLocation?: KnownDeviceLocation | null;
  locationStatus?: LocationStatus;
  onRefreshLocation?: () => void;
  onCloseView?: () => void;
}



const EXERCISE_OPTIONS: {
  id: ExerciseType;
  label: string;
  recommendedUnit: TargetUnit;
  recommendedAmount: number;
}[] = [
  { id: 'jumping_jacks', label: 'Jumping Jacks', recommendedUnit: 'reps', recommendedAmount: 20 },
  { id: 'squats', label: 'Squats', recommendedUnit: 'reps', recommendedAmount: 15 },
  { id: 'pushups', label: 'Push-ups', recommendedUnit: 'reps', recommendedAmount: 10 },
  { id: 'high_knees', label: 'High Knees', recommendedUnit: 'reps', recommendedAmount: 24 },
  { id: 'lunges', label: 'Lunges', recommendedUnit: 'reps', recommendedAmount: 12 },
  { id: 'plank_hold', label: 'Plank Hold', recommendedUnit: 'seconds', recommendedAmount: 30 },
  { id: 'burpees', label: 'Burpees', recommendedUnit: 'reps', recommendedAmount: 10 },
  { id: 'mountain_climbers', label: 'Mountain Climbers', recommendedUnit: 'reps', recommendedAmount: 20 },
  { id: 'situps', label: 'Sit-ups', recommendedUnit: 'reps', recommendedAmount: 15 },
  { id: 'wall_sit', label: 'Wall Sit', recommendedUnit: 'seconds', recommendedAmount: 30 },
];

function isValidExerciseType(val: unknown): val is ExerciseType {
  return (
    val === 'jumping_jacks' ||
    val === 'squats' ||
    val === 'pushups' ||
    val === 'high_knees' ||
    val === 'lunges' ||
    val === 'plank_hold' ||
    val === 'burpees' ||
    val === 'mountain_climbers' ||
    val === 'situps' ||
    val === 'wall_sit'
  );
}

const SLEEP_SLOTS: { value: string; label: string }[] = [
  { value: '18:00', label: '6:00 PM' },
  { value: '19:00', label: '7:00 PM' },
  { value: '20:00', label: '8:00 PM' },
  { value: '21:00', label: '9:00 PM' },
  { value: '21:30', label: '9:30 PM' },
  { value: '22:00', label: '10:00 PM' },
  { value: '22:30', label: '10:30 PM' },
  { value: '23:00', label: '11:00 PM' },
  { value: '23:30', label: '11:30 PM' },
  { value: '00:00', label: '12:00 AM (Midnight)' },
];

function SurveyMapPanController({ target }: { target: { lat: number; lng: number } | null }) {
  const map = useMap();
  const targetLat = target?.lat;
  const targetLng = target?.lng;
  useEffect(() => {
    if (!map || targetLat == null || targetLng == null) return;
    map.panTo({ lat: targetLat, lng: targetLng });
  }, [map, targetLat, targetLng]);
  return null;
}

interface GooglePlaceSelectorProps {
  selectedPlace: PlaceLocation | null;
  onSelectPlace: (place: PlaceLocation) => void;
  liveLocation?: KnownDeviceLocation | null;
  locationStatus?: LocationStatus;
  onRefreshLocation?: () => void;
}

const GooglePlaceSelector: React.FC<GooglePlaceSelectorProps> = ({
  selectedPlace,
  onSelectPlace,
  liveLocation,
  locationStatus,
  onRefreshLocation,
}) => {
  const [query, setQuery] = useState(selectedPlace?.name ?? '');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const autocompleteOrigin = useMemo(
    () => (liveLocation ? { lat: liveLocation.lat, lng: liveLocation.lng } : undefined),
    [liveLocation?.lat, liveLocation?.lng]
  );
  const { suggestions, isLoading, error, retry, resetSession } = useAutocompleteSuggestions(query, {
    origin: autocompleteOrigin,
  });

  const handlePickSuggestion = async (
    suggestion: google.maps.places.AutocompleteSuggestion
  ) => {
    const prediction = suggestion.placePrediction;
    if (!prediction) return;
    try {
      const place = prediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location', 'viewport'],
      });
      if (!place.location) return;
      const lat =
        typeof place.location.lat === 'function'
          ? place.location.lat()
          : Number(place.location.lat);
      const lng =
        typeof place.location.lng === 'function'
          ? place.location.lng()
          : Number(place.location.lng);

      const nextPlace: PlaceLocation = {
        name: place.displayName || prediction.text.text,
        address: place.formattedAddress || prediction.text.text,
        lat,
        lng,
        placeId: place.id,
      };
      onSelectPlace(nextPlace);
      setQuery(nextPlace.name);
      setDropdownOpen(false);
      resetSession();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('429') ||
        msg.includes('OVER_QUERY_LIMIT')
      ) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      console.error('Failed to resolve selected place:', err);
    }
  };

  const handleMapClick = useCallback(
    async (e: MapMouseEvent) => {
      const latLng = e.detail.latLng;
      if (!latLng) return;
      const lat = Number(latLng.lat);
      const lng = Number(latLng.lng);
      setDropdownOpen(false);

      try {
        const res = await fetch(
          `/api/location/reverse?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`
        );
        if (res.ok) {
          const data = (await res.json()) as { name?: string; address?: string; placeId?: string };
          const nextName = data.name || 'Pinned School / Workplace';
          onSelectPlace({
            name: nextName,
            address: data.address || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
            lat,
            lng,
            placeId: data.placeId,
          });
          setQuery(nextName);
          return;
        }
      } catch {
        // Fallback below
      }

      onSelectPlace({
        name: 'Pinned School / Workplace',
        address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        lat,
        lng,
      });
    },
    [onSelectPlace]
  );

  const panTarget = selectedPlace ?? liveLocation ?? null;
  const mapCenter = panTarget
    ? { lat: panTarget.lat, lng: panTarget.lng }
    : { lat: 37.7793, lng: -122.4193 };

  return (
    <div className="space-y-3">
      <div className="relative">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="survey-place-search"
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setDropdownOpen(true);
            }}
            onFocus={() => setDropdownOpen(true)}
            placeholder="Search your school or workplace on Google Maps..."
            className="w-full h-11 pl-9 pr-4 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          {isLoading && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
              Searching...
            </span>
          )}
        </div>

        {error && (
          <div className="text-xs text-red-700 flex items-center justify-between pt-1.5">
            <span>Place search unavailable.</span>
            <button type="button" onClick={retry} className="underline font-medium">
              Retry
            </button>
          </div>
        )}

        {dropdownOpen && suggestions.length > 0 && (
          <ul
            role="listbox"
            className="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-52 overflow-y-auto divide-y divide-slate-100"
          >
            {suggestions.map((s, idx) => {
              const label = s.placePrediction?.text?.text || 'Unnamed place';
              return (
                <li key={s.placePrediction?.placeId ?? idx}>
                  <button
                    type="button"
                    onClick={() => void handlePickSuggestion(s)}
                    className="w-full text-left px-3.5 py-2.5 text-sm text-slate-800 hover:bg-blue-50 flex items-start gap-2.5"
                  >
                    <MapPin className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span>
          {liveLocation
            ? `Known location: ${liveLocation.address} (${liveLocation.lat.toFixed(4)}, ${liveLocation.lng.toFixed(4)})`
            : locationStatus === 'detecting'
              ? 'Detecting your current location...'
              : 'Location permission needed to center map automatically.'}
        </span>
        {onRefreshLocation && (
          <button
            type="button"
            onClick={onRefreshLocation}
            className="text-blue-700 font-medium hover:underline whitespace-nowrap"
          >
            {liveLocation ? 'Refresh Location' : 'Detect My Location'}
          </button>
        )}
      </div>

      <div className="h-56 w-full rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          defaultCenter={mapCenter}
          defaultZoom={14}
          gestureHandling="greedy"
          disableDefaultUI={false}
          onClick={(ev) => void handleMapClick(ev)}
          className="w-full h-full"
        >
          <SurveyMapPanController target={panTarget} />
          {liveLocation && (
            <AdvancedMarker
              position={{ lat: liveLocation.lat, lng: liveLocation.lng }}
              title={`Your Known Location: ${liveLocation.address}`}
            >
              <div className="w-4 h-4 bg-blue-600 border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a]" />
            </AdvancedMarker>
          )}
          {selectedPlace && (
            <AdvancedMarker
              position={{ lat: selectedPlace.lat, lng: selectedPlace.lng }}
              title={selectedPlace.name}
            >
              <Pin background="#16A34A" borderColor="#14532D" glyphColor="#FFFFFF" />
            </AdvancedMarker>
          )}
        </GoogleMap>
      </div>

      {selectedPlace ? (
        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">{selectedPlace.name}</p>
            <p className="text-xs text-slate-600 truncate">{selectedPlace.address}</p>
          </div>
          <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
            {selectedPlace.lat.toFixed(4)}, {selectedPlace.lng.toFixed(4)}
          </span>
        </div>
      ) : (
        <p className="text-xs text-slate-500">
          Search by address or click directly on Google Maps to drop your school or workplace pin.
        </p>
      )}
    </div>
  );
};

export const OnboardingSurvey: React.FC<OnboardingSurveyProps> = ({
  initialSurvey,
  defaultUsername = '',
  onCompleteSurvey,
  onUnlockForEdit,
  onLoginAccount,
  hasGoogleMaps,
  liveLocation,
  locationStatus,
  onRefreshLocation,
  onCloseView,
}) => {
  const isLocked = Boolean(initialSurvey?.completed);
  const countryTimezones = useMemo(() => getCountryTimezoneOptions(), []);
  const localCountryTz = useMemo(
    () => getLocalCountryTimezone(countryTimezones),
    [countryTimezones]
  );

  const [liveNow, setLiveNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => {
      setLiveNow(new Date());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Form fields
  const [name, setName] = useState(initialSurvey?.name ?? '');
  const [username, setUsername] = useState(initialSurvey?.username ?? defaultUsername);
  const [usernameEdited, setUsernameEdited] = useState(Boolean(initialSurvey?.username));
  const [age, setAge] = useState<string>(initialSurvey ? String(initialSurvey.age) : '18');
  const [role, setRole] = useState<CitizenRole>(initialSurvey?.role ?? 'University Student');
  const [timezone, setTimezone] = useState(initialSurvey?.timezone ?? '');
  const [timezoneSearch, setTimezoneSearch] = useState('');
  const [weekdayWakeTime, setWeekdayWakeTime] = useState(initialSurvey?.weekdayWakeTime ?? '07:00');
  const [weekendAlarmEnabled, setWeekendAlarmEnabled] = useState<boolean>(
    initialSurvey?.weekendAlarmEnabled ?? true
  );
  const [weekendWakeTime, setWeekendWakeTime] = useState(
    initialSurvey?.weekendWakeTime ?? '09:00'
  );
  const [sleepTime, setSleepTime] = useState(initialSurvey?.sleepTime ?? '22:30');
  const [exerciseType, setExerciseType] = useState<ExerciseType>(
    isValidExerciseType(initialSurvey?.exerciseType)
      ? initialSurvey.exerciseType
      : 'jumping_jacks'
  );
  const [exerciseTargetMode, setExerciseTargetMode] = useState<TargetUnit>(
    initialSurvey?.exerciseTargetMode ?? 'reps'
  );
  const [exerciseTargetAmount, setExerciseTargetAmount] = useState<string>(
    initialSurvey ? String(initialSurvey.exerciseTargetAmount) : '20'
  );
  const [workplace, setWorkplace] = useState<PlaceLocation | null>(
    initialSurvey?.workplace ?? null
  );
  const [manualAddress, setManualAddress] = useState(initialSurvey?.workplace?.address ?? '');
  const [workArrivalTime, setWorkArrivalTime] = useState(
    initialSurvey?.workArrivalTime ?? '08:30'
  );
  const [workLeaveTime, setWorkLeaveTime] = useState(initialSurvey?.workLeaveTime ?? '15:30');
  const [breaks, setBreaks] = useState<SurveyBreakWindow[]>(
    initialSurvey?.breaks ?? [
      { id: 'brk_1', label: 'Morning Break', startTime: '10:00', endTime: '10:20' },
      { id: 'brk_2', label: 'Lunch Break', startTime: '12:00', endTime: '12:45' },
    ]
  );
  const [email, setEmail] = useState(initialSurvey?.email ?? '');
  const [password, setPassword] = useState(initialSurvey?.password ?? '');
  const [formError, setFormError] = useState<string | null>(null);
  const [submittingSurvey, setSubmittingSurvey] = useState(false);

  // Returning account login toggle inside survey header
  const [showReturningLogin, setShowReturningLogin] = useState(false);
  const [loginId, setLoginId] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);

  // Sync local form state when initialSurvey is unlocked or changed
  useEffect(() => {
    if (!initialSurvey) return;
    setName(initialSurvey.name);
    if (initialSurvey.username) {
      setUsername(initialSurvey.username);
      setUsernameEdited(true);
    }
    setAge(String(initialSurvey.age));
    setRole(initialSurvey.role);
    setTimezone(initialSurvey.timezone);
    setWeekdayWakeTime(initialSurvey.weekdayWakeTime);
    setWeekendAlarmEnabled(initialSurvey.weekendAlarmEnabled ?? true);
    setWeekendWakeTime(initialSurvey.weekendWakeTime ?? '09:00');
    setSleepTime(initialSurvey.sleepTime);
    setExerciseType(
      isValidExerciseType(initialSurvey.exerciseType)
        ? initialSurvey.exerciseType
        : 'jumping_jacks'
    );
    setExerciseTargetMode(initialSurvey.exerciseTargetMode);
    setExerciseTargetAmount(String(initialSurvey.exerciseTargetAmount));
    setWorkplace(initialSurvey.workplace);
    setManualAddress(initialSurvey.workplace?.address ?? '');
    setWorkArrivalTime(initialSurvey.workArrivalTime);
    setWorkLeaveTime(initialSurvey.workLeaveTime);
    setBreaks(initialSurvey.breaks);
    setEmail(initialSurvey.email);
    setPassword(initialSurvey.password);
  }, [initialSurvey]);

  // Locked 10x Email + Password Challenge State
  const [unlockAttemptsDone, setUnlockAttemptsDone] = useState(0);
  const [unlockEmailInput, setUnlockEmailInput] = useState('');
  const [unlockPasswordInput, setUnlockPasswordInput] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const filteredCountryTimezones = useMemo(() => {
    const q = timezoneSearch.trim().toLowerCase();
    if (!q) return countryTimezones;
    return countryTimezones.filter(
      (opt) =>
        opt.country.toLowerCase().includes(q) ||
        opt.offsetLabel.toLowerCase().includes(q) ||
        opt.aliases.some((a) => a.toLowerCase().includes(q))
    );
  }, [countryTimezones, timezoneSearch]);

  const detectedSelectedTime = useMemo(
    () => getLiveZonedTime(timezone || localCountryTz.value, liveNow),
    [liveNow, localCountryTz.value, timezone]
  );

  const handleAddBreak = () => {
    setBreaks((prev) => [
      ...prev,
      {
        id: `brk_${Date.now()}`,
        label: `Break ${prev.length + 1}`,
        startTime: '13:30',
        endTime: '13:45',
      },
    ]);
  };

  const handleUpdateBreak = (id: string, patch: Partial<SurveyBreakWindow>) => {
    setBreaks((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const handleRemoveBreak = (id: string) => {
    setBreaks((prev) => prev.filter((b) => b.id !== id));
  };

  const handleSubmitSurvey = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Please input your name.');
      return;
    }

    const cleanUsername = username.trim().replace(/^@+/, '');
    if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(cleanUsername)) {
      setFormError('Username must be 3–24 characters using letters, numbers, dots, hyphens, or underscores.');
      return;
    }

    const numericAge = parseInt(age, 10);
    if (Number.isNaN(numericAge) || numericAge < 13 || numericAge > 130) {
      setFormError('Age must be between 13 and 130.');
      return;
    }

    if (!timezone) {
      setFormError('Please select your timezone.');
      return;
    }

    const wakeMins = timeToMinutes(weekdayWakeTime);
    if (wakeMins < 3 * 60 || wakeMins > 11 * 60) {
      setFormError('Weekday wake-up time must be between 3:00 AM and 11:00 AM.');
      return;
    }

    if (weekendAlarmEnabled) {
      const weekendWakeMins = timeToMinutes(weekendWakeTime);
      if (weekendWakeMins < 3 * 60 || weekendWakeMins > 14 * 60) {
        setFormError('Weekend wake-up time must be between 3:00 AM and 2:00 PM.');
        return;
      }
    }

    const sleepMins = timeToMinutes(sleepTime);
    const validSleep = sleepMins === 0 || (sleepMins >= 18 * 60 && sleepMins <= 23 * 60 + 59);
    if (!validSleep) {
      setFormError('Night sleep time must be between 6:00 PM and 12:00 AM.');
      return;
    }

    const numericTarget = parseInt(exerciseTargetAmount, 10);
    if (Number.isNaN(numericTarget) || numericTarget < 3 || numericTarget > 600) {
      setFormError('Please enter a valid exercise target (3 to 600).');
      return;
    }

    let finalPlace = workplace;
    if (!finalPlace && !hasGoogleMaps && manualAddress.trim()) {
      finalPlace = {
        name: manualAddress.trim().split(',')[0] || 'Workplace / School',
        address: manualAddress.trim(),
        lat: 37.7804,
        lng: -122.4202,
      };
    }

    if (!finalPlace) {
      setFormError('Please select your school or workplace using Google Maps.');
      return;
    }

    const arrivalMins = timeToMinutes(workArrivalTime);
    const leaveMins = timeToMinutes(workLeaveTime);
    if (leaveMins <= arrivalMins) {
      setFormError('Workplace departure time must be later than arrival time.');
      return;
    }

    for (const brk of breaks) {
      const bs = timeToMinutes(brk.startTime);
      const be = timeToMinutes(brk.endTime);
      if (be <= bs) {
        setFormError(`Break "${brk.label || 'Break'}" must end after it starts.`);
        return;
      }
      if (bs < arrivalMins || be > leaveMins) {
        setFormError(
          `Break "${brk.label || 'Break'}" must fall within your arrival (${workArrivalTime}) and departure (${workLeaveTime}) hours.`
        );
        return;
      }
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setFormError('Please enter a valid email address so your survey can be locked.');
      return;
    }

    if (password.length < 4) {
      setFormError('Please set a lock password of at least 4 characters.');
      return;
    }

    setSubmittingSurvey(true);
    const res = await onCompleteSurvey({
      completed: true,
      username: cleanUsername,
      name: trimmedName,
      age: numericAge,
      role,
      timezone,
      weekdayWakeTime,
      weekendAlarmEnabled,
      weekendWakeTime,
      sleepTime,
      exerciseType,
      exerciseTargetMode,
      exerciseTargetAmount: numericTarget,
      workplace: finalPlace,
      workArrivalTime,
      workLeaveTime,
      breaks,
      email: trimmedEmail,
      password,
    });
    setSubmittingSurvey(false);
    if (res && !res.ok) {
      setFormError(res.error || 'Could not save this account.');
    }
  };

  const handleReturningLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onLoginAccount) return;
    setLoginError(null);
    setLoginBusy(true);
    const res = await onLoginAccount(loginId.trim(), loginPass);
    setLoginBusy(false);
    if (!res.ok) {
      setLoginError(res.error || 'Account credentials did not match.');
    }
  };

  const handleSubmitUnlockEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!initialSurvey) return;
    setUnlockError(null);

    const emailMatches =
      unlockEmailInput.trim().toLowerCase() === initialSurvey.email.trim().toLowerCase();
    const passMatches = unlockPasswordInput === initialSurvey.password;

    if (!emailMatches || !passMatches) {
      setUnlockError('Email or password does not match your locked survey credentials.');
      return;
    }

    const next = unlockAttemptsDone + 1;
    setUnlockEmailInput('');
    setUnlockPasswordInput('');

    if (next >= 10) {
      setUnlockAttemptsDone(0);
      onUnlockForEdit();
    } else {
      setUnlockAttemptsDone(next);
    }
  };

  // Locked View: Cannot be changed unless Email + Password entered 10 times
  if (isLocked && initialSurvey) {
    const selectedExLabel =
      EXERCISE_OPTIONS.find((x) => x.id === initialSurvey.exerciseType)?.label ??
      initialSurvey.exerciseType;

    return (
      <section aria-labelledby="locked-survey-heading" className="max-w-5xl mx-auto space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h2 id="locked-survey-heading" className="text-xl font-bold text-slate-900">
                  Citizen Profile & Schedule Locked
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  Your onboarding survey is sealed. Changes are blocked unless you verify your email and password 10 times.
                </p>
              </div>
            </div>
            {onCloseView && (
              <button
                type="button"
                onClick={onCloseView}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 whitespace-nowrap"
              >
                Return to Dashboard
              </button>
            )}
          </div>

          {/* Read-Only Saved Answers Grid */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <dt className="text-xs text-slate-500">Citizen Name & Age</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">
                {initialSurvey.name} · {initialSurvey.age} yrs
              </dd>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <dt className="text-xs text-slate-500">Student / Worker Type</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">{initialSurvey.role}</dd>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <dt className="text-xs text-slate-500">Timezone & Detected Time</dt>
              <dd className="text-xs font-semibold text-slate-900 mt-1">
                {initialSurvey.timezone}
              </dd>
              <dd className="font-mono text-xs font-bold tabular-nums text-blue-700 mt-0.5">
                {getLiveZonedTime(initialSurvey.timezone, liveNow).formatted12}
              </dd>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <dt className="text-xs text-slate-500">Wake-Up &amp; Sleep Schedule</dt>
              <dd className="font-mono font-semibold tabular-nums text-slate-900 mt-0.5 text-xs">
                Weekdays {initialSurvey.weekdayWakeTime} ·{' '}
                {initialSurvey.weekendAlarmEnabled === false
                  ? 'Weekend No Alarm'
                  : `Weekend ${initialSurvey.weekendWakeTime ?? '09:00'}`}{' '}
                · Sleep {initialSurvey.sleepTime === '00:00' ? '00:00 (12 AM)' : initialSurvey.sleepTime}
              </dd>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <dt className="text-xs text-slate-500">Mandatory Morning Exercise</dt>
              <dd className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                {selectedExLabel} ({initialSurvey.exerciseTargetAmount}{' '}
                {initialSurvey.exerciseTargetMode === 'seconds' ? 'sec' : 'reps'})
              </dd>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <dt className="text-xs text-slate-500">School / Work Place & Hours</dt>
              <dd className="font-semibold text-slate-900 mt-0.5 truncate">
                {initialSurvey.workplace?.name ?? 'Not set'} ({initialSurvey.workArrivalTime} –{' '}
                {initialSurvey.workLeaveTime})
              </dd>
            </div>
            <div className="sm:col-span-2 lg:col-span-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <dt className="text-xs text-slate-500 mb-1">Scheduled Breaks</dt>
              <dd className="text-xs font-medium text-slate-800 flex flex-wrap gap-3">
                {initialSurvey.breaks.length > 0 ? (
                  initialSurvey.breaks.map((b) => (
                    <span key={b.id} className="font-mono tabular-nums">
                      {b.label}: {b.startTime}–{b.endTime}
                    </span>
                  ))
                ) : (
                  <span>No breaks configured</span>
                )}
              </dd>
            </div>
          </dl>

          {/* 10x Email + Password Challenge */}
          <form
            onSubmit={handleSubmitUnlockEntry}
            className="p-5 rounded-lg border border-red-200 bg-red-50/60 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Unlock className="w-4 h-4 text-red-700" />
                  <span>Unlock Survey to Edit (10 Verification Entries Required)</span>
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Paste is disabled. Type your locked email ({initialSurvey.email}) and password 10 consecutive times to unlock changes.
                </p>
              </div>
              <span className="text-sm font-mono font-bold tabular-nums text-red-700">
                {unlockAttemptsDone} / 10
              </span>
            </div>

            <div className="w-full h-2.5 bg-red-100 dark:bg-red-950/60 border border-red-300 overflow-hidden">
              <div
                className="h-full bg-red-600 transition-all duration-200"
                style={{ width: `${(unlockAttemptsDone / 10) * 100}%` }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="unlock-email" className="block text-xs font-medium text-slate-700 mb-1">
                  Email (Attempt {unlockAttemptsDone + 1}/10)
                </label>
                <input
                  id="unlock-email"
                  type="email"
                  required
                  value={unlockEmailInput}
                  onChange={(e) => setUnlockEmailInput(e.target.value)}
                  onPaste={(e) => e.preventDefault()}
                  onDrop={(e) => e.preventDefault()}
                  autoComplete="off"
                  placeholder="Type your email"
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>
              <div>
                <label htmlFor="unlock-pass" className="block text-xs font-medium text-slate-700 mb-1">
                  Password
                </label>
                <input
                  id="unlock-pass"
                  type="password"
                  required
                  value={unlockPasswordInput}
                  onChange={(e) => setUnlockPasswordInput(e.target.value)}
                  onPaste={(e) => e.preventDefault()}
                  onDrop={(e) => e.preventDefault()}
                  autoComplete="off"
                  placeholder="Type your password"
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full h-11 px-4 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 transition-colors whitespace-nowrap"
                >
                  Verify Entry ({unlockAttemptsDone + 1}/10)
                </button>
              </div>
            </div>

            {unlockError && (
              <p role="alert" className="text-xs font-medium text-red-700 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{unlockError}</span>
              </p>
            )}
          </form>
        </div>
      </section>
    );
  }

  // Unlocked / Initial Entry Onboarding Survey Form
  return (
    <section aria-labelledby="onboarding-survey-heading" className="max-w-5xl mx-auto space-y-5">
      {showReturningLogin && onLoginAccount && (
        <form
          onSubmit={(e) => void handleReturningLoginSubmit(e)}
          className="bg-white border border-blue-200 rounded-xl p-5 sm:p-6 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Log In to Saved ECITY Account</h2>
              <p className="text-xs text-slate-500">
                Restore your avatar, frames, Dawn Coins, and friends list.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowReturningLogin(false)}
              className="text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              placeholder="Username or email"
              aria-label="Login username or email"
              className="h-10 px-3 rounded-lg border border-slate-300 text-xs"
            />
            <input
              type="password"
              required
              value={loginPass}
              onChange={(e) => setLoginPass(e.target.value)}
              placeholder="Password"
              aria-label="Login password"
              className="h-10 px-3 rounded-lg border border-slate-300 text-xs"
            />
            <button
              type="submit"
              disabled={loginBusy}
              className="h-10 px-4 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{loginBusy ? 'Signing In...' : 'Log In'}</span>
            </button>
          </div>
          {loginError && (
            <p role="alert" className="text-xs text-red-700 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{loginError}</span>
            </p>
          )}
        </form>
      )}

      <form
        onSubmit={(e) => void handleSubmitSurvey(e)}
        className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-8"
      >
        <div className="border-b border-slate-100 pb-5 flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-medium text-blue-700">Citizen Onboarding · Mandatory Setup</p>
            <h1
              id="onboarding-survey-heading"
              className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-slate-900"
            >
              Citizen Daily Efficiency Survey
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl">
              Complete your profile and daily routine below. Once saved, your account and schedule lock in place so friends can find you by username.
            </p>
          </div>
          {onLoginAccount && (
            <button
              type="button"
              onClick={() => {
                setShowReturningLogin((v) => !v);
                setLoginError(null);
              }}
              className="min-h-[38px] px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:border-slate-900 flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{showReturningLogin ? 'Hide Log In' : 'Already have an account? Log In'}</span>
            </button>
          )}
        </div>

        {/* Section 1: Identity & Role */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label htmlFor="survey-name" className="block text-sm font-semibold text-slate-900 mb-1.5">
              1. What is your name?
            </label>
            <input
              id="survey-name"
              type="text"
              required
              value={name}
              onChange={(e) => {
                const nextName = e.target.value;
                setName(nextName);
                if (!usernameEdited) {
                  const suggested = nextName
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '_')
                    .replace(/^_+|_+$/g, '')
                    .slice(0, 18);
                  if (suggested.length >= 3) {
                    setUsername(suggested);
                  }
                }
              }}
              placeholder="Input your name"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label htmlFor="survey-age" className="block text-sm font-semibold text-slate-900 mb-1.5">
              2. How old are you? <span className="font-normal text-slate-500">(13–130)</span>
            </label>
            <div className="flex items-center gap-3">
              <input
                id="survey-age"
                type="number"
                min={13}
                max={130}
                required
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-28 h-11 px-3.5 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <input
                type="range"
                min={13}
                max={130}
                value={Math.min(130, Math.max(13, parseInt(age || '18', 10) || 18))}
                onChange={(e) => setAge(e.target.value)}
                aria-label="Age slider"
                className="flex-1 accent-blue-600 cursor-pointer"
              />
            </div>
          </div>

          <div className="md:col-span-2 space-y-2">
            <span className="block text-sm font-semibold text-slate-900">
              3. What type of student/worker are you?
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {CITIZEN_ROLES.map((item) => {
                const active = role === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setRole(item)}
                    className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-semibold transition-colors text-center ${
                      active
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="md:col-span-2 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="survey-timezone-search" className="text-sm font-semibold text-slate-900">
                4. What is your timezone?
              </label>
              <button
                type="button"
                onClick={() => {
                  setTimezone(localCountryTz.value);
                  setTimezoneSearch('');
                }}
                className="text-xs font-medium text-blue-700 hover:text-blue-600 underline"
              >
                Use detected ({localCountryTz.country})
              </button>
            </div>

            {/* Selected Country Timezone & Detected Time Readout */}
            <div className="px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium text-slate-500">Selected Country Timezone:</span>
              <div className="text-right">
                <span
                  className={`text-sm font-semibold block ${
                    timezone ? 'text-slate-900' : 'text-slate-400'
                  }`}
                >
                  {timezone || 'Select Timezone'}
                </span>
                <span className="text-xs font-mono tabular-nums text-blue-700 block">
                  Detected current time: {detectedSelectedTime.formatted12} ({detectedSelectedTime.dateLabel})
                </span>
              </div>
            </div>

            {/* Country Timezone Search Bar */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="survey-timezone-search"
                type="text"
                value={timezoneSearch}
                onChange={(e) => setTimezoneSearch(e.target.value)}
                placeholder="Search country for timezone (e.g. United States, Canada, Japan, UK)..."
                className="w-full h-11 pl-9 pr-9 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {timezoneSearch && (
                <button
                  type="button"
                  onClick={() => setTimezoneSearch('')}
                  aria-label="Clear country search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Filtered Country List */}
            <div
              role="listbox"
              aria-label="Country timezones"
              className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100"
            >
              {filteredCountryTimezones.length === 0 ? (
                <p className="px-3.5 py-3 text-xs text-slate-500">
                  No matching countries found for "{timezoneSearch}".
                </p>
              ) : (
                filteredCountryTimezones.map((opt) => {
                  const selected = timezone === opt.value;
                  const shortNow = formatShortTimeForIana(opt.iana, liveNow);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => setTimezone(opt.value)}
                      className={`w-full px-3.5 py-2.5 text-left text-sm flex items-center justify-between gap-3 transition-colors ${
                        selected
                          ? 'bg-blue-50 text-blue-800 font-semibold'
                          : 'text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        {selected && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                        <span className="truncate">{opt.country}</span>
                      </span>
                      <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                        {shortNow} · {opt.offsetLabel}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Section 2: Sleep & Morning Exercise */}
        <div className="pt-6 border-t border-slate-100 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="survey-wake-time" className="block text-sm font-semibold text-slate-900 mb-1.5">
                5. When do you have to wake up during the weekdays?{' '}
                <span className="font-normal text-slate-500">(3am – 11am)</span>
              </label>
              <div className="space-y-2">
                <input
                  id="survey-wake-time"
                  type="time"
                  min="03:00"
                  max="11:00"
                  required
                  value={weekdayWakeTime}
                  onChange={(e) => setWeekdayWakeTime(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <div className="flex flex-wrap gap-1.5">
                  {['05:30', '06:30', '07:00', '08:00', '09:30'].map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setWeekdayWakeTime(slot)}
                      className={`px-2.5 py-1 rounded text-xs font-mono border ${
                        weekdayWakeTime === slot
                          ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                          : 'border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="survey-sleep-time" className="block text-sm font-semibold text-slate-900 mb-1.5">
                6. When do you sleep at night?{' '}
                <span className="font-normal text-slate-500">(6pm – 12am)</span>
              </label>
              <div className="space-y-2">
                <select
                  id="survey-sleep-time"
                  value={
                    SLEEP_SLOTS.some((s) => s.value === sleepTime) ? sleepTime : 'custom'
                  }
                  onChange={(e) => {
                    if (e.target.value !== 'custom') setSleepTime(e.target.value);
                  }}
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {SLEEP_SLOTS.map((slot) => (
                    <option key={slot.value} value={slot.value}>
                      {slot.label} ({slot.value})
                    </option>
                  ))}
                  {!SLEEP_SLOTS.some((s) => s.value === sleepTime) && (
                    <option value="custom">Custom ({sleepTime})</option>
                  )}
                </select>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 whitespace-nowrap">Exact time:</span>
                  <input
                    type="time"
                    value={sleepTime}
                    onChange={(e) => setSleepTime(e.target.value)}
                    aria-label="Custom sleep time"
                    className="h-9 px-2.5 rounded-md border border-slate-300 text-xs font-mono tabular-nums text-slate-900"
                  />
                </div>
              </div>
            </div>

            <div className="md:col-span-2 p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <label htmlFor="survey-weekend-wake-time" className="block text-sm font-semibold text-slate-900">
                    Weekend Wake-Up Schedule <span className="font-normal text-slate-500">(Sat &amp; Sun · 3am – 2pm)</span>
                  </label>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pick a weekend wake-up alarm time or turn off alarms completely during the weekend.
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setWeekendAlarmEnabled(true)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                      weekendAlarmEnabled
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Set Weekend Time
                  </button>
                  <button
                    type="button"
                    onClick={() => setWeekendAlarmEnabled(false)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                      !weekendAlarmEnabled
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    No Alarm on Weekends
                  </button>
                </div>
              </div>

              {weekendAlarmEnabled ? (
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    id="survey-weekend-wake-time"
                    type="time"
                    min="03:00"
                    max="14:00"
                    required
                    value={weekendWakeTime}
                    onChange={(e) => setWeekendWakeTime(e.target.value)}
                    className="w-40 h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {['08:00', '09:00', '10:00', '11:00', '12:00'].map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setWeekendWakeTime(slot)}
                        className={`px-2.5 py-1.5 rounded text-xs font-mono border bg-white ${
                          weekendWakeTime === slot
                            ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                            : 'border-slate-200 text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs font-medium text-emerald-700">
                  Weekend alarms disabled — no wake-up siren or mandatory exercise alarm will ring on Saturdays or Sundays.
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <span className="block text-sm font-semibold text-slate-900">
                7. What exercise would you like to do when you wake up?
              </span>
              <div className="grid grid-cols-2 gap-2">
                {EXERCISE_OPTIONS.map((opt) => {
                  const active = exerciseType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setExerciseType(opt.id);
                        setExerciseTargetMode(opt.recommendedUnit);
                        setExerciseTargetAmount(String(opt.recommendedAmount));
                      }}
                      className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                        active
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="survey-exercise-amount" className="block text-sm font-semibold text-slate-900">
                8. How much exercise do you want to do (amount or time)?
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setExerciseTargetMode('reps')}
                  className={`h-9 rounded-md text-xs font-semibold transition-colors ${
                    exerciseTargetMode === 'reps'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  Amount (Reps)
                </button>
                <button
                  type="button"
                  onClick={() => setExerciseTargetMode('seconds')}
                  className={`h-9 rounded-md text-xs font-semibold transition-colors ${
                    exerciseTargetMode === 'seconds'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  Time (Seconds)
                </button>
              </div>
              <div className="flex items-center gap-3 pt-1">
                <input
                  id="survey-exercise-amount"
                  type="number"
                  min={3}
                  max={600}
                  required
                  value={exerciseTargetAmount}
                  onChange={(e) => setExerciseTargetAmount(e.target.value)}
                  className="w-28 h-11 px-3.5 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <span className="text-sm font-medium text-slate-600">
                  {exerciseTargetMode === 'seconds' ? 'seconds hold / drill' : 'repetitions'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Section 3: Workplace / School on Google Maps + Hours + Breaks */}
        <div className="pt-6 border-t border-slate-100 space-y-6">
          <div className="space-y-2">
            <label htmlFor="survey-place-search" className="block text-sm font-semibold text-slate-900">
              9. Where do you go to school or work?{' '}
              <span className="font-normal text-slate-500">(Use Google Maps to select places)</span>
            </label>
            {hasGoogleMaps ? (
              <GooglePlaceSelector
                selectedPlace={workplace}
                onSelectPlace={setWorkplace}
                liveLocation={liveLocation}
                locationStatus={locationStatus}
                onRefreshLocation={onRefreshLocation}
              />
            ) : (
              <input
                id="survey-place-search"
                type="text"
                required
                value={manualAddress}
                onChange={(e) => setManualAddress(e.target.value)}
                placeholder="Enter school or workplace address"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm text-slate-900"
              />
            )}
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-semibold text-slate-900">
              10. When do you arrive at your workplace and when do you leave?
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="survey-arrival" className="block text-xs font-medium text-slate-600 mb-1">
                  Arrival Time
                </label>
                <div className="relative">
                  <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="survey-arrival"
                    type="time"
                    required
                    value={workArrivalTime}
                    onChange={(e) => setWorkArrivalTime(e.target.value)}
                    className="w-full h-11 pl-9 pr-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="survey-leave" className="block text-xs font-medium text-slate-600 mb-1">
                  Leave Time
                </label>
                <div className="relative">
                  <Clock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="survey-leave"
                    type="time"
                    required
                    value={workLeaveTime}
                    onChange={(e) => setWorkLeaveTime(e.target.value)}
                    className="w-full h-11 pl-9 pr-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-900">
                11. When are your breaks?
              </span>
              <button
                type="button"
                onClick={handleAddBreak}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Break</span>
              </button>
            </div>

            {breaks.length === 0 ? (
              <p className="text-xs text-slate-500">No breaks added yet. Click “Add Break” to schedule unlocked windows.</p>
            ) : (
              <div className="space-y-2.5">
                {breaks.map((brk) => (
                  <div
                    key={brk.id}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center p-3 rounded-lg bg-slate-50 border border-slate-200"
                  >
                    <input
                      type="text"
                      value={brk.label}
                      onChange={(e) => handleUpdateBreak(brk.id, { label: e.target.value })}
                      placeholder="Break name"
                      aria-label="Break label"
                      className="sm:col-span-5 h-10 px-3 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-900"
                    />
                    <input
                      type="time"
                      value={brk.startTime}
                      onChange={(e) => handleUpdateBreak(brk.id, { startTime: e.target.value })}
                      aria-label="Break start time"
                      className="sm:col-span-3 h-10 px-2.5 rounded-md border border-slate-300 bg-white text-xs font-mono tabular-nums text-slate-900"
                    />
                    <input
                      type="time"
                      value={brk.endTime}
                      onChange={(e) => handleUpdateBreak(brk.id, { endTime: e.target.value })}
                      aria-label="Break end time"
                      className="sm:col-span-3 h-10 px-2.5 rounded-md border border-slate-300 bg-white text-xs font-mono tabular-nums text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveBreak(brk.id)}
                      aria-label="Remove break"
                      className="sm:col-span-1 h-10 flex items-center justify-center rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Section 4: Survey Lock Account Credentials */}
        <div className="pt-6 border-t border-slate-100 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Lock className="w-4 h-4 text-slate-700" />
              <span>Account &amp; Survey Lock Credentials</span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Saving creates your ECITY citizen account so logging in restores everything and others can add you by @username. Editing later requires typing your email and password 10 times.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="survey-username" className="block text-xs font-medium text-slate-600 mb-1">
                Public Username (@handle)
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="survey-username"
                  type="text"
                  required
                  minLength={3}
                  maxLength={24}
                  value={username}
                  onChange={(e) => {
                    setUsernameEdited(true);
                    setUsername(e.target.value);
                  }}
                  placeholder="citizen01"
                  className="w-full h-11 pl-9 pr-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>
            <div>
              <label htmlFor="survey-email" className="block text-xs font-medium text-slate-600 mb-1">
                Email Address
              </label>
              <input
                id="survey-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="citizen@example.com"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div>
              <label htmlFor="survey-password" className="block text-xs font-medium text-slate-600 mb-1">
                Password
              </label>
              <input
                id="survey-password"
                type="password"
                required
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create account password"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
        </div>

        {formError && (
          <div role="alert" className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-red-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
          <span className="text-xs text-slate-500">
            All schedule periods, wake-up alarm, and commute destination sync automatically upon saving.
          </span>
          <button
            type="submit"
            disabled={submittingSurvey}
            className="min-h-[46px] px-6 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 disabled:opacity-50 transition-colors flex items-center gap-2 whitespace-nowrap"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{submittingSurvey ? 'Saving Account...' : 'Save Account & Lock Survey'}</span>
          </button>
        </div>
      </form>
    </section>
  );
};
