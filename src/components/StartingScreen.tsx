import React, { useState } from 'react';
import { AlertCircle, ArrowRight, LogIn, Moon, Palette, Sun } from 'lucide-react';
import type { AnimalSpecies, AppTheme, AvatarConfig } from '../types/civic';
import { ANIMAL_SPECIES } from '../utils/avatarData';
import { PixelAvatar } from './PixelAvatar';

interface StartingScreenProps {
  avatar: AvatarConfig;
  displayTitle: string;
  citizenName?: string;
  username?: string;
  hasCompletedSurvey: boolean;
  isLoggedOut: boolean;
  theme: AppTheme;
  onToggleTheme: () => void;
  onSelectSpecies: (species: AnimalSpecies, defaultFur: string) => void;
  onStart: () => void;
  onCustomizeAvatar?: () => void;
  onLoginAccount: (identifier: string, password: string) => Promise<{ ok: boolean; error?: string }>;
}

export const StartingScreen: React.FC<StartingScreenProps> = ({
  avatar,
  displayTitle,
  citizenName,
  username,
  hasCompletedSurvey,
  isLoggedOut,
  theme,
  onToggleTheme,
  onSelectSpecies,
  onStart,
  onCustomizeAvatar,
  onLoginAccount,
}) => {
  const activeSpecies = ANIMAL_SPECIES.find((s) => s.id === avatar.species) ?? ANIMAL_SPECIES[0];
  const [showLoginBox, setShowLoginBox] = useState(false);
  const [loginId, setLoginId] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const primaryCtaLabel = isLoggedOut
    ? 'Continue to Sign In'
    : hasCompletedSurvey
      ? `Enter ECITY${citizenName ? ` · ${citizenName}` : ''}`
      : 'Start Setup Survey';

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    if (!loginId.trim() || !loginPass) {
      setLoginError('Enter your username or email and password.');
      return;
    }
    setLoginBusy(true);
    const result = await onLoginAccount(loginId.trim(), loginPass);
    setLoginBusy(false);
    if (!result.ok) {
      setLoginError(result.error || 'Could not log in to that account.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between p-4 sm:p-8">
      {/* Top Bar */}
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between gap-4">
        <span className="text-xl font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          ECITY
        </span>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="min-h-[40px] px-3.5 py-2 border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:border-slate-900 flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-4 h-4 text-amber-500" />
              <span>Light Mode</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-blue-600" />
              <span>Dark Mode</span>
            </>
          )}
        </button>
      </header>

      {/* Main Centered Welcome Stage */}
      <main className="max-w-6xl w-full mx-auto my-auto py-8">
        <div className="bg-white border-2 border-slate-200 rounded-xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left: Clean Editorial Intro + Core Value + CTA */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <p className="text-xs font-medium text-blue-700">
                Daily Discipline · Live Route Tracking · Animal Sprites
              </p>
              <h1 className="text-3xl sm:text-5xl font-display font-bold tracking-tight text-slate-900 text-balance leading-[1.1]">
                Build better mornings with your pixel companion.
              </h1>
              <p className="text-sm sm:text-base text-slate-600 max-w-xl leading-relaxed">
                Verify morning exercise on camera to stop your alarm, track your walk to school or work for Dawn Coins, and protect your focus hours.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-5 border-t border-slate-100">
              <div className="space-y-1">
                <p className="text-sm font-display font-bold text-slate-900">Exercise Alarm</p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Complete camera-verified reps to dismiss the morning ring.
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-display font-bold text-slate-900">Route Rewards</p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Walk routes on Google Maps with friends for +15% Dawn Coins.
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-display font-bold text-slate-900">Focus Shield</p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Guard study blocks, home mutes, and bedtime prep automatically.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onStart}
                className="min-h-[46px] px-6 py-3 border-2 border-slate-900 bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <span>{primaryCtaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowLoginBox((v) => !v);
                  setLoginError(null);
                }}
                className="min-h-[46px] px-4 py-3 border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:border-slate-900 flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <LogIn className="w-4 h-4" />
                <span>{showLoginBox ? 'Hide Log In' : 'Log In to Account'}</span>
              </button>

              {hasCompletedSurvey && !isLoggedOut && onCustomizeAvatar && (
                <button
                  type="button"
                  onClick={onCustomizeAvatar}
                  className="min-h-[46px] px-4 py-3 border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:border-slate-900 flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <Palette className="w-4 h-4" />
                  <span>Customize Avatar</span>
                </button>
              )}
            </div>

            {showLoginBox && (
              <form
                onSubmit={(e) => void handleLoginSubmit(e)}
                className="p-4 border border-slate-200 bg-slate-50 rounded-lg space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-900">
                    Log In to Saved Account
                  </p>
                  {username && hasCompletedSurvey && (
                    <span className="text-[11px] font-mono text-slate-500">
                      Current: @{username}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    required
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    placeholder="Username or email"
                    aria-label="Account username or email"
                    className="h-10 px-3 border border-slate-300 bg-white rounded-md text-xs text-slate-900"
                  />
                  <input
                    type="password"
                    required
                    value={loginPass}
                    onChange={(e) => setLoginPass(e.target.value)}
                    placeholder="Password"
                    aria-label="Account password"
                    className="h-10 px-3 border border-slate-300 bg-white rounded-md text-xs text-slate-900"
                  />
                  <button
                    type="submit"
                    disabled={loginBusy}
                    className="h-10 px-4 bg-slate-900 text-white text-xs font-semibold rounded-md hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                  >
                    {loginBusy ? 'Signing In...' : 'Restore Account'}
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
          </div>

          {/* Right: Animal Companion Stage */}
          <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-6 space-y-5">
            <div className="flex flex-col items-center text-center gap-3">
              <PixelAvatar
                config={avatar}
                size={140}
                label={`${activeSpecies.label} Companion`}
                className="shadow-[3px_3px_0px_rgba(15,23,42,0.25)]"
              />
              <div>
                <p className="text-base font-display font-bold text-slate-900">
                  {activeSpecies.label}
                </p>
                <p className="text-xs font-mono text-blue-700">{displayTitle}</p>
              </div>
            </div>

            <div className="space-y-2.5 pt-4 border-t border-slate-200">
              <span className="block text-xs font-medium text-slate-600 text-center">
                Choose Your Animal Companion
              </span>
              <div className="grid grid-cols-4 gap-2">
                {ANIMAL_SPECIES.map((sp) => {
                  const selected = avatar.species === sp.id;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => onSelectSpecies(sp.id, sp.defaultFur)}
                      title={sp.label}
                      aria-label={`Select ${sp.label}`}
                      className={`p-2 border text-center flex flex-col items-center gap-1 transition-colors ${
                        selected
                          ? 'border-blue-600 bg-blue-50 text-blue-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                      }`}
                    >
                      <PixelAvatar
                        config={{ ...avatar, species: sp.id, furColor: sp.defaultFur }}
                        size={36}
                        label={sp.label}
                      />
                      <span className="text-[11px] font-medium truncate max-w-full">
                        {sp.label.split(' ').pop()}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="max-w-6xl w-full mx-auto text-center text-xs text-slate-500">
        ECITY · Daily Discipline &amp; Route Companion
      </footer>
    </div>
  );
};
