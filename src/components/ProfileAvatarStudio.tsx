import React, { useState } from 'react';
import { Lock, Shuffle, ShoppingBag, Sparkles } from 'lucide-react';
import type {
  AvatarConfig,
  AvatarSlot,
  MarketplaceCategory,
  ProfileCustomization,
} from '../types/civic';
import {
  ANIMAL_SPECIES,
  AVATAR_MARKETPLACE_ITEMS,
  CITIZEN_TITLES,
  COSMETIC_CATALOG,
  EXPRESSIONS,
  FUR_COLORS,
  FUR_PATTERNS,
  makeCosmeticKey,
} from '../utils/avatarData';
import { PixelAvatar } from './PixelAvatar';

interface ProfileAvatarStudioProps {
  citizenName: string;
  profile: ProfileCustomization;
  onProfileChange: (next: ProfileCustomization) => void;
  unlockedCosmetics: string[];
  onGoToMarketplace?: (category?: MarketplaceCategory) => void;
}

const SLOT_TABS: { id: 'animal' | 'frame' | 'outfit' | 'headgear' | 'eyewear' | 'backdrop'; label: string }[] = [
  { id: 'animal', label: 'Animal & Fur' },
  { id: 'frame', label: 'Frames' },
  { id: 'outfit', label: 'Outfits' },
  { id: 'headgear', label: 'Headgear' },
  { id: 'eyewear', label: 'Eyewear' },
  { id: 'backdrop', label: 'Backdrops' },
];

export const ProfileAvatarStudio: React.FC<ProfileAvatarStudioProps> = ({
  citizenName,
  profile,
  onProfileChange,
  unlockedCosmetics,
  onGoToMarketplace,
}) => {
  const [activeTab, setActiveTab] = useState<'animal' | 'frame' | 'outfit' | 'headgear' | 'eyewear' | 'backdrop'>('animal');

  const updateAvatar = (patch: Partial<AvatarConfig>) => {
    onProfileChange({
      ...profile,
      avatar: { ...profile.avatar, ...patch },
    });
  };

  const handleRandomize = () => {
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const unlockedBySlot = (slot: AvatarSlot) =>
      COSMETIC_CATALOG.filter(
        (c) => c.slot === slot && (c.starter || unlockedCosmetics.includes(makeCosmeticKey(slot, c.id)))
      );

    updateAvatar({
      species: pick(ANIMAL_SPECIES).id,
      furColor: pick(FUR_COLORS).hex,
      pattern: pick(FUR_PATTERNS).id,
      expression: pick(EXPRESSIONS).id,
      outfit: pick(unlockedBySlot('outfit')).id,
      headgear: pick(unlockedBySlot('headgear')).id,
      eyewear: pick(unlockedBySlot('eyewear')).id,
      backdrop: pick(unlockedBySlot('backdrop')).id,
      frame: pick(unlockedBySlot('frame')).id,
    });
  };

  const slotToMarketCategory = (slot: AvatarSlot): MarketplaceCategory => {
    if (slot === 'frame') return 'frames';
    if (slot === 'outfit') return 'outfits';
    if (slot === 'headgear') return 'headgear';
    if (slot === 'eyewear') return 'eyewear';
    return 'backdrops';
  };

  const activeSpeciesLabel =
    ANIMAL_SPECIES.find((s) => s.id === profile.avatar.species)?.label ?? 'Animal';

  const renderWardrobeGrid = (slot: 'frame' | 'outfit' | 'headgear' | 'eyewear' | 'backdrop') => {
    const items = COSMETIC_CATALOG.filter((c) => c.slot === slot);
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {items.map((item) => {
          const key = makeCosmeticKey(slot, item.id);
          const isUnlocked = item.starter || unlockedCosmetics.includes(key);
          const isEquipped = profile.avatar[slot] === item.id;
          const marketMatch = AVATAR_MARKETPLACE_ITEMS.find(
            (m) => m.avatarSlot === slot && m.cosmeticId === item.id
          );

          return (
            <div
              key={item.id}
              className={`p-3 border-2 flex items-center justify-between gap-3 transition-colors ${
                isEquipped
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/30'
                  : isUnlocked
                    ? 'border-slate-300 bg-white hover:border-slate-900'
                    : 'border-slate-200 bg-slate-50 opacity-90'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <PixelAvatar
                  config={{ ...profile.avatar, [slot]: item.id }}
                  size={44}
                  label={item.label}
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{item.label}</p>
                  <p className="text-[11px] text-slate-500">
                    {isUnlocked
                      ? isEquipped
                        ? 'Equipped'
                        : item.starter
                          ? 'Starter Item'
                          : 'Unlocked Prize'
                      : marketMatch
                        ? `${marketMatch.isLimitedDaily ? 'Limited Daily' : 'Prize'} · ${marketMatch.price} coins`
                        : 'Locked'}
                  </p>
                </div>
              </div>

              {isUnlocked ? (
                <button
                  type="button"
                  onClick={() => updateAvatar({ [slot]: item.id })}
                  className={`px-3 py-1.5 text-xs font-bold border-2 whitespace-nowrap shrink-0 ${
                    isEquipped
                      ? 'border-blue-700 bg-blue-600 text-white'
                      : 'border-slate-900 bg-white text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {isEquipped ? 'Equipped' : 'Equip'}
                </button>
              ) : onGoToMarketplace ? (
                <button
                  type="button"
                  onClick={() => onGoToMarketplace(slotToMarketCategory(slot))}
                  className="px-2.5 py-1.5 text-[11px] font-semibold border border-amber-600 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-300 hover:bg-amber-100 flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Lock className="w-3 h-3" />
                  <span>Unlock</span>
                </button>
              ) : (
                <span className="text-[11px] font-mono text-slate-500 flex items-center gap-1 shrink-0">
                  <Lock className="w-3 h-3" />
                  Market
                </span>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="bg-white border-2 border-slate-200 rounded-xl p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-lg font-display font-bold text-slate-900">
            Animal Pixel Avatar &amp; Profile Studio
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Pick your animal sprite, coat color, markings, and profile title. Unlock extra outfits, hats, eyewear, and backdrops in the Marketplace.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRandomize}
            className="min-h-[38px] px-3 py-1.5 border-2 border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Randomize</span>
          </button>
          {onGoToMarketplace && (
            <button
              type="button"
              onClick={() => onGoToMarketplace('headgear')}
              className="min-h-[38px] px-3 py-1.5 border-2 border-slate-900 bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 flex items-center gap-1.5 whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Avatar Prizes</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Preview + Title/Bio */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center bg-slate-50 border border-slate-200 rounded-lg p-5">
        <div className="md:col-span-4 flex flex-col items-center gap-2">
          <PixelAvatar
            config={profile.avatar}
            size={116}
            label={`${citizenName || 'Citizen'} ${activeSpeciesLabel} Avatar`}
            className="shadow-[3px_3px_0px_rgba(15,23,42,0.2)]"
          />
          <div className="text-center">
            <p className="text-sm font-display font-bold text-slate-900">
              {citizenName || 'Citizen'} · {activeSpeciesLabel}
            </p>
            <p className="text-xs font-mono text-blue-700">{profile.displayTitle}</p>
          </div>
        </div>

        <div className="md:col-span-8 space-y-3">
          <div>
            <label htmlFor="profile-title-select" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Citizen Title
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CITIZEN_TITLES.map((title) => {
                const active = profile.displayTitle === title;
                return (
                  <button
                    key={title}
                    type="button"
                    onClick={() => onProfileChange({ ...profile, displayTitle: title })}
                    className={`px-2.5 py-1 text-xs font-semibold border transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:border-slate-900'
                    }`}
                  >
                    {title}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="profile-bio-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Profile Motto / Bio
            </label>
            <input
              id="profile-bio-input"
              type="text"
              maxLength={120}
              value={profile.bio}
              onChange={(e) => onProfileChange({ ...profile, bio: e.target.value })}
              placeholder="Write your daily discipline motto..."
              className="w-full h-10 px-3 border border-slate-300 bg-white text-xs text-slate-900"
            />
          </div>
        </div>
      </div>

      {/* Slot Selector Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
        {SLOT_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'animal' ? (
        <div className="space-y-5">
          {/* Animal Species Picker */}
          <div className="space-y-2">
            <span className="block text-xs font-bold text-slate-800">Animal Species</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {ANIMAL_SPECIES.map((sp) => {
                const active = profile.avatar.species === sp.id;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => updateAvatar({ species: sp.id, furColor: sp.defaultFur })}
                    className={`p-2.5 border-2 text-xs font-bold text-left flex items-center gap-2.5 transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950/30'
                        : 'border-slate-300 bg-white text-slate-800 hover:border-slate-900'
                    }`}
                  >
                    <PixelAvatar
                      config={{
                        ...profile.avatar,
                        species: sp.id,
                        furColor: sp.defaultFur,
                      }}
                      size={36}
                      label={sp.label}
                    />
                    <span className="truncate">{sp.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Coat Color */}
          <div className="space-y-2">
            <span className="block text-xs font-bold text-slate-800">Coat &amp; Fur Color</span>
            <div className="flex flex-wrap gap-2.5">
              {FUR_COLORS.map((fc) => {
                const active = profile.avatar.furColor.toLowerCase() === fc.hex.toLowerCase();
                return (
                  <button
                    key={fc.id}
                    type="button"
                    onClick={() => updateAvatar({ furColor: fc.hex })}
                    title={fc.label}
                    aria-label={`Coat color ${fc.label}`}
                    className={`w-10 h-10 border-2 flex items-center justify-center transition-transform ${
                      active ? 'border-blue-600 scale-105 ring-2 ring-blue-500/40' : 'border-slate-900'
                    }`}
                    style={{ backgroundColor: fc.hex }}
                  >
                    {active && <span className="w-2.5 h-2.5 bg-white border border-slate-900" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fur Markings */}
          <div className="space-y-2">
            <span className="block text-xs font-bold text-slate-800">Coat Markings</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {FUR_PATTERNS.map((pat) => {
                const active = profile.avatar.pattern === pat.id;
                return (
                  <button
                    key={pat.id}
                    type="button"
                    onClick={() => updateAvatar({ pattern: pat.id })}
                    className={`min-h-[40px] px-3 py-2 border-2 text-xs font-bold ${
                      active
                        ? 'border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950/30'
                        : 'border-slate-300 bg-white text-slate-800 hover:border-slate-900'
                    }`}
                  >
                    {pat.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Expression */}
          <div className="space-y-2">
            <span className="block text-xs font-bold text-slate-800">Expression</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {EXPRESSIONS.map((exp) => {
                const active = profile.avatar.expression === exp.id;
                return (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => updateAvatar({ expression: exp.id })}
                    className={`min-h-[40px] px-3 py-2 border-2 text-xs font-bold ${
                      active
                        ? 'border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950/30'
                        : 'border-slate-300 bg-white text-slate-800 hover:border-slate-900'
                    }`}
                  >
                    {exp.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        renderWardrobeGrid(activeTab)
      )}

      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-600" />
          <span>Unlocked Avatar Items: {unlockedCosmetics.length}</span>
        </span>
        <span>Saved automatically to your profile</span>
      </div>
    </div>
  );
};
