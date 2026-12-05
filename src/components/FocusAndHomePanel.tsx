import React, { useState } from 'react';
import {
  Compass,
  Gamepad2,
  KeyRound,
  Lock,
  MessageSquare,
  Moon,
  Phone,
  Plus,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Tv,
  Unlock,
  Users,
} from 'lucide-react';
import {
  CITIZEN_APPS,
  type AppCategory,
  type CitizenAppItem,
  type CitizenCredentials,
  type HomeMuteState,
  type VacationDay,
  type WorkPeriod,
  minutesToTime,
  timeToMinutes,
} from '../types/civic';

import type { KnownDeviceLocation, LocationStatus } from '../hooks/useDeviceLocation';

interface FocusAndHomePanelProps {
  periods: WorkPeriod[];
  onAddPeriod: (period: WorkPeriod) => void;
  onUpdatePeriod: (id: string, patch: Partial<WorkPeriod>) => void;
  onDeletePeriod: (id: string) => void;
  currentTimeMinutes: number;
  activePeriod: WorkPeriod | null;
  arrivedAtWork: boolean;
  isAtHome: boolean;
  onToggleAtHome: (atHome: boolean) => void;
  liveLocation: KnownDeviceLocation | null;
  locationStatus: LocationStatus;
  distanceFromHomeMeters: number | null;
  onRefreshLocation: () => void;
  bedtime: string;
  onBedtimeChange: (time: string) => void;
  isBedtimeLocked: boolean;
  homeMute: HomeMuteState;
  onActivateHomeMute: (durationMinutes: number, appIds: string[]) => void;
  onSubmitOverrideAttempt: (username: string, password: string) => boolean;
  credentials: CitizenCredentials;
  onCredentialsChange: (creds: CitizenCredentials) => void;
  onOpenMapsApp: () => void;
  onOpenSettingsApp?: () => void;
  todayVacation?: VacationDay | null;
}

function getAppIcon(app: CitizenAppItem) {
  switch (app.id) {
    case 'messages':
      return <MessageSquare className="w-5 h-5" />;
    case 'google_maps':
      return <Compass className="w-5 h-5" />;
    case 'settings':
      return <Settings className="w-5 h-5" />;
    case 'phone_sos':
      return <Phone className="w-5 h-5" />;
    default:
      break;
  }
  const catIcons: Record<AppCategory, React.ReactNode> = {
    necessity: <ShieldCheck className="w-5 h-5" />,
    social: <Users className="w-5 h-5" />,
    gaming: <Gamepad2 className="w-5 h-5" />,
    streaming: <Tv className="w-5 h-5" />,
  };
  return catIcons[app.category];
}

export const FocusAndHomePanel: React.FC<FocusAndHomePanelProps> = ({
  periods,
  onAddPeriod,
  onUpdatePeriod,
  onDeletePeriod,
  currentTimeMinutes,
  activePeriod,
  arrivedAtWork,
  isAtHome,
  onToggleAtHome,
  liveLocation,
  locationStatus,
  distanceFromHomeMeters,
  onRefreshLocation,
  bedtime,
  onBedtimeChange,
  isBedtimeLocked,
  homeMute,
  onActivateHomeMute,
  onSubmitOverrideAttempt,
  credentials,
  onCredentialsChange,
  onOpenMapsApp,
  onOpenSettingsApp,
  todayVacation = null,
}) => {
  const [newLabel, setNewLabel] = useState('Study Session');
  const [newType, setNewType] = useState<'work' | 'break'>('work');
  const [newStart, setNewStart] = useState('15:15');
  const [newEnd, setNewEnd] = useState('16:30');

  const [muteDuration, setMuteDuration] = useState<number>(60);
  const [selectedMuteApps, setSelectedMuteApps] = useState<string[]>(
    CITIZEN_APPS.filter((a) => !a.alwaysAllowed).map((a) => a.id)
  );
  const [overrideUser, setOverrideUser] = useState('');
  const [overridePass, setOverridePass] = useState('');
  const [overrideError, setOverrideError] = useState<string | null>(null);
  const [openedAppNotice, setOpenedAppNotice] = useState<string | null>(null);

  const bedtimeMinutes = timeToMinutes(bedtime);
  const bedtimeLockStartsAt = minutesToTime(bedtimeMinutes - 30);

  // Determine lock reason for each app
  const getAppLockReason = (app: CitizenAppItem): string | null => {
    if (app.alwaysAllowed) return null;

    if (isBedtimeLocked) {
      return `Locked for bedtime prep (30m before ${bedtime})`;
    }

    if (homeMute.active && homeMute.mutedAppIds.includes(app.id)) {
      const remainingMute = Math.max(
        0,
        homeMute.startedAtMinutes + homeMute.durationMinutes - currentTimeMinutes
      );
      return `Muted at home (${remainingMute > 0 ? `${remainingMute}m left` : 'active'}) — irreversible without 20x override`;
    }

    if (!todayVacation && (activePeriod?.type === 'work' || (arrivedAtWork && activePeriod?.type !== 'break' && !isAtHome))) {
      return activePeriod
        ? `Shut down during ${activePeriod.label} (unlocks at ${activePeriod.endTime})`
        : 'Shut down while at workplace / school';
    }

    return null;
  };

  const handleAppClick = (app: CitizenAppItem) => {
    const lockReason = getAppLockReason(app);
    if (lockReason) {
      setOpenedAppNotice(`${app.name} is blocked: ${lockReason}`);
      return;
    }
    if (app.id === 'google_maps') {
      onOpenMapsApp();
      return;
    }
    if (app.id === 'settings' && onOpenSettingsApp) {
      onOpenSettingsApp();
      return;
    }
    setOpenedAppNotice(`${app.name} opened — permitted right now.`);
  };

  const handleAddPeriod = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    onAddPeriod({
      id: `p_${Date.now()}`,
      label: newLabel.trim(),
      type: newType,
      startTime: newStart,
      endTime: newEnd,
    });
    setNewLabel(newType === 'work' ? 'Study Block' : 'Short Break');
  };

  const handleToggleMuteApp = (id: string) => {
    setSelectedMuteApps((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleOverrideSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setOverrideError(null);
    const ok = onSubmitOverrideAttempt(overrideUser, overridePass);
    if (ok) {
      setOverrideUser('');
      setOverridePass('');
    } else {
      setOverrideError('Credentials did not match. Counter did not advance.');
    }
  };

  const isWorkPeriodLocked =
    !todayVacation &&
    (activePeriod?.type === 'work' || (arrivedAtWork && activePeriod?.type !== 'break' && !isAtHome));
  const isBreakUnlocked = activePeriod?.type === 'break';

  return (
    <section aria-labelledby="focus-heading" className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Phone App Shield Simulator */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-blue-700">Device Focus Enforcement</p>
              <h2 id="focus-heading" className="text-xl font-bold text-slate-900 mt-0.5">
                Citizen Phone App Shield
              </h2>
            </div>
            <span
              className={`text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                isBedtimeLocked || isWorkPeriodLocked || homeMute.active
                  ? 'text-red-700'
                  : 'text-emerald-700'
              }`}
            >
              {isBedtimeLocked || isWorkPeriodLocked || homeMute.active ? (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Restricted</span>
                </>
              ) : (
                <>
                  <Unlock className="w-3.5 h-3.5" />
                  <span>All Unlocked</span>
                </>
              )}
            </span>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-2">
            <p className="font-semibold text-slate-900">
              {isBedtimeLocked
                ? `Bedtime Lock Active (30 min before ${bedtime})`
                : homeMute.active
                  ? `Home Irreversible Mute Active (${homeMute.durationMinutes} min)`
                  : todayVacation
                    ? `Vacation Day (${todayVacation.label}): Work Locks Paused`
                    : isBreakUnlocked
                      ? `Break Period (${activePeriod?.startTime}–${activePeriod?.endTime}): All Apps Unlocked`
                      : isWorkPeriodLocked
                        ? `${activePeriod?.label ?? 'Work/School Hours'}: Only Necessities Allowed`
                        : 'Free Period: All Apps Available'}
            </p>
            <p className="text-slate-500">
              Texting, Settings, Google Maps, and Phone & SOS stay accessible at all times.
            </p>
            {isBreakUnlocked && (
              <div className="pt-1 flex items-center justify-between gap-2 border-t border-slate-200">
                <span className="text-amber-800 font-medium">
                  Break ends at {activePeriod?.endTime} — location tracker ready for return to class.
                </span>
                <button
                  type="button"
                  onClick={onOpenMapsApp}
                  className="px-2.5 py-1 rounded bg-blue-600 text-white font-semibold hover:bg-blue-500 whitespace-nowrap"
                >
                  Open Tracker
                </button>
              </div>
            )}
          </div>

          {/* Interactive App Grid */}
          <div className="grid grid-cols-3 gap-2.5">
            {CITIZEN_APPS.map((app) => {
              const lockReason = getAppLockReason(app);
              const locked = Boolean(lockReason);
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => handleAppClick(app)}
                  className={`p-3 rounded-xl border text-left transition-colors min-h-[88px] flex flex-col justify-between ${
                    locked
                      ? 'bg-slate-100 border-slate-200 text-slate-400 hover:border-red-400'
                      : app.alwaysAllowed
                        ? 'bg-white border-slate-200 text-slate-900 hover:border-blue-600'
                        : 'bg-emerald-50 border-emerald-400 text-slate-900 hover:border-emerald-600'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={locked ? 'text-slate-400' : 'text-blue-600'}>
                      {getAppIcon(app)}
                    </span>
                    {locked ? (
                      <Lock className="w-3.5 h-3.5 text-red-500" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5 text-emerald-600" />
                    )}
                  </div>
                  <div>
                    <span className="block text-xs font-semibold truncate">{app.name}</span>
                    <span className="block text-[10px] text-slate-500 truncate">
                      {locked ? 'Shut down' : app.alwaysAllowed ? 'Essential' : 'Unlocked'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {openedAppNotice && (
            <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-800">
              {openedAppNotice}
            </div>
          )}
        </div>

        {/* Right: Work / School Periods & Breaks */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Work / School Periods & Break Schedule
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Define exact class or shift windows. Social media and games shut down during work periods and unlock during breaks.
            </p>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
            {periods.map((period) => {
              const isCurrent = activePeriod?.id === period.id;
              return (
                <div
                  key={period.id}
                  className={`p-3 flex flex-wrap items-center justify-between gap-3 ${
                    isCurrent ? 'bg-blue-50' : 'bg-white'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-[180px] flex-1">
                    <span
                      className={`text-xs font-semibold w-12 shrink-0 ${
                        period.type === 'work'
                          ? 'text-blue-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {period.type === 'work' ? 'Focus' : 'Break'}
                    </span>
                    <input
                      type="text"
                      value={period.label}
                      onChange={(e) => onUpdatePeriod(period.id, { label: e.target.value })}
                      aria-label="Period label"
                      className="text-sm font-medium text-slate-900 bg-transparent border-b border-transparent focus:border-slate-300 focus:outline-none flex-1 min-w-0"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      value={period.startTime}
                      onChange={(e) => onUpdatePeriod(period.id, { startTime: e.target.value })}
                      aria-label="Period start time"
                      className="h-9 px-2 rounded border border-slate-200 text-xs font-mono tabular-nums"
                    />
                    <span className="text-xs text-slate-400">to</span>
                    <input
                      type="time"
                      value={period.endTime}
                      onChange={(e) => onUpdatePeriod(period.id, { endTime: e.target.value })}
                      aria-label="Period end time"
                      className="h-9 px-2 rounded border border-slate-200 text-xs font-mono tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => onDeletePeriod(period.id)}
                      aria-label={`Remove ${period.label}`}
                      className="p-2 text-slate-400 hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Add New Period */}
          <form onSubmit={handleAddPeriod} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2">
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Period or Break name"
              className="sm:col-span-4 h-10 px-3 rounded-lg border border-slate-300 text-xs"
            />
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as 'work' | 'break')}
              className="sm:col-span-2 h-10 px-2 rounded-lg border border-slate-300 text-xs bg-white"
            >
              <option value="work">Work / Class</option>
              <option value="break">Break</option>
            </select>
            <input
              type="time"
              value={newStart}
              onChange={(e) => setNewStart(e.target.value)}
              className="sm:col-span-2 h-10 px-2 rounded-lg border border-slate-300 text-xs font-mono"
            />
            <input
              type="time"
              value={newEnd}
              onChange={(e) => setNewEnd(e.target.value)}
              className="sm:col-span-2 h-10 px-2 rounded-lg border border-slate-300 text-xs font-mono"
            />
            <button
              type="submit"
              className="sm:col-span-2 h-10 px-3 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </form>
        </div>
      </div>

      {/* Bottom Row: Home Irreversible Mute (30m–3h) + 20x Override & Bedtime -30m Lock */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Home Irreversible Mute */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-blue-700">Home Evening Discipline</p>
              <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                Irreversible Home App Mute (30m – 3h)
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                {liveLocation
                  ? `Known location: ${liveLocation.address}${
                      distanceFromHomeMeters !== null
                        ? ` (${(distanceFromHomeMeters / 1000).toFixed(2)} km from Home)`
                        : ''
                    }`
                  : locationStatus === 'detecting'
                    ? 'Detecting live location...'
                    : 'GPS location pending — refresh or toggle At Home manually.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onRefreshLocation}
                className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                Refresh GPS
              </button>
              <button
                type="button"
                onClick={() => onToggleAtHome(!isAtHome)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  isAtHome
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {isAtHome ? 'Location: At Home' : 'Set Location: At Home'}
              </button>
            </div>
          </div>

          {!homeMute.active ? (
            <div className="space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Once you arrive home, lock distracting apps for 30 minutes to 3 hours. Once started, there is no undo button—the only override requires typing your username and password 20 times.
              </p>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">Mute Duration</span>
                  <span className="font-mono font-bold tabular-nums text-slate-900">
                    {muteDuration} minutes ({(muteDuration / 60).toFixed(1)}h)
                  </span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={180}
                  step={15}
                  value={muteDuration}
                  onChange={(e) => setMuteDuration(Number(e.target.value))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono text-slate-500">
                  <span>30m</span>
                  <span>1h</span>
                  <span>2h</span>
                  <span>3h</span>
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-medium text-slate-700">Apps to Mute</span>
                <div className="flex flex-wrap gap-2">
                  {CITIZEN_APPS.filter((a) => !a.alwaysAllowed).map((app) => {
                    const selected = selectedMuteApps.includes(app.id);
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => handleToggleMuteApp(app.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                          selected
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {app.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                disabled={!isAtHome || selectedMuteApps.length === 0}
                onClick={() => onActivateHomeMute(muteDuration, selectedMuteApps)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 disabled:opacity-45 transition-colors"
              >
                {isAtHome
                  ? `Lock Selected Apps for ${muteDuration}m (Irreversible)`
                  : 'Switch Location to "At Home" Above to Activate'}
              </button>
            </div>
          ) : (
            <div className="space-y-4 p-4 rounded-xl bg-red-50/60 border border-red-200">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 text-red-800">
                  <ShieldAlert className="w-5 h-5 shrink-0" />
                  <div>
                    <h4 className="text-sm font-bold">Irreversible Home Mute Active</h4>
                    <p className="text-xs text-red-700">
                      {homeMute.mutedAppIds.length} apps muted for {homeMute.durationMinutes} min. No cancel button is permitted.
                    </p>
                  </div>
                </div>
                <span className="text-sm font-mono font-bold tabular-nums text-red-900 shrink-0">
                  {homeMute.overrideAttemptsCompleted} / 20
                </span>
              </div>

              <div className="w-full h-3 bg-red-100 dark:bg-red-950/60 border-2 border-red-400 overflow-hidden">
                <div
                  className="h-full bg-red-600 transition-all duration-200"
                  style={{ width: `${(homeMute.overrideAttemptsCompleted / 20) * 100}%` }}
                />
              </div>

              <form onSubmit={handleOverrideSubmit} className="space-y-3">
                <p className="text-xs text-slate-700">
                  To unlock early, type your exact username and password <strong>20 separate times</strong> (paste disabled):
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={overrideUser}
                    onChange={(e) => setOverrideUser(e.target.value)}
                    onPaste={(e) => e.preventDefault()}
                    placeholder="Type username"
                    autoComplete="off"
                    className="h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                  <input
                    type="password"
                    value={overridePass}
                    onChange={(e) => setOverridePass(e.target.value)}
                    onPaste={(e) => e.preventDefault()}
                    placeholder="Type password"
                    autoComplete="off"
                    className="h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                </div>
                {overrideError && <p className="text-xs text-red-700 font-medium">{overrideError}</p>}
                <button
                  type="submit"
                  className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 transition-colors"
                >
                  Submit Override Entry ({homeMute.overrideAttemptsCompleted + 1} of 20)
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Bedtime -30m Auto-Lock & Citizen Credentials */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Moon className="w-4 h-4 text-blue-600" />
                <h3 className="text-base font-bold text-slate-900">Bedtime -30m Auto-Lock</h3>
              </div>
              <span className={`text-xs font-semibold ${isBedtimeLocked ? 'text-red-700' : 'text-slate-600'}`}>
                {isBedtimeLocked ? 'Locked Now' : `Locks at ${bedtimeLockStartsAt}`}
              </span>
            </div>

            <p className="text-xs text-slate-600">
              Automatically shuts down all unnecessary apps 30 minutes before your scheduled bedtime so you are rested for tomorrow&apos;s wake-up exercise.
            </p>

            <div className="flex items-center justify-between gap-4 pt-2 border-t border-slate-100">
              <label htmlFor="bedtime-input" className="text-xs font-medium text-slate-700">
                Target Bedtime
              </label>
              <input
                id="bedtime-input"
                type="time"
                value={bedtime}
                onChange={(e) => onBedtimeChange(e.target.value)}
                className="h-10 px-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-slate-700" />
              <h3 className="text-base font-bold text-slate-900">Citizen Override Credentials</h3>
            </div>
            <p className="text-xs text-slate-500">
              Set the username and password required if you ever attempt the 20x irreversible mute override.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="cred-user" className="block text-xs text-slate-600 mb-1">
                  Username
                </label>
                <input
                  id="cred-user"
                  type="text"
                  value={credentials.username}
                  disabled={homeMute.active}
                  onChange={(e) => onCredentialsChange({ ...credentials, username: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs disabled:bg-slate-100"
                />
              </div>
              <div>
                <label htmlFor="cred-pass" className="block text-xs text-slate-600 mb-1">
                  Password
                </label>
                <input
                  id="cred-pass"
                  type="text"
                  value={credentials.password}
                  disabled={homeMute.active}
                  onChange={(e) => onCredentialsChange({ ...credentials, password: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs disabled:bg-slate-100"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
