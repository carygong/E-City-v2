import React from 'react';
import type { AnimalSpecies, AvatarConfig, AvatarSlot } from '../types/civic';
import { FUR_COLORS } from '../utils/avatarData';

interface PixelAvatarProps {
  config: AvatarConfig;
  size?: number;
  className?: string;
  label?: string;
}

function getFurPalette(furHex: string): { main: string; shadow: string; muzzle: string } {
  const match = FUR_COLORS.find((c) => c.hex.toLowerCase() === furHex.toLowerCase());
  if (match) {
    return { main: match.hex, shadow: match.shadow, muzzle: match.muzzle };
  }
  return { main: furHex, shadow: '#475569', muzzle: '#FEF3C7' };
}

function isDarkColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.42;
}

function renderBackdrop(backdropId: string) {
  switch (backdropId) {
    case 'blueprint_grid':
      return (
        <g>
          <rect width="24" height="24" fill="#1E3A8A" />
          <rect x="0" y="6" width="24" height="1" fill="#2563EB" />
          <rect x="0" y="12" width="24" height="1" fill="#2563EB" />
          <rect x="0" y="18" width="24" height="1" fill="#2563EB" />
          <rect x="6" y="0" width="1" height="24" fill="#2563EB" />
          <rect x="12" y="0" width="1" height="24" fill="#2563EB" />
          <rect x="18" y="0" width="1" height="24" fill="#2563EB" />
        </g>
      );
    case 'sunset_skyline':
      return (
        <g>
          <rect width="24" height="8" fill="#F97316" />
          <rect y="8" width="24" height="7" fill="#FB923C" />
          <rect y="15" width="24" height="9" fill="#FDE047" />
          <rect x="17" y="3" width="4" height="4" fill="#FEF08A" />
          <rect x="0" y="15" width="4" height="9" fill="#312E81" />
          <rect x="4" y="17" width="3" height="7" fill="#1E1B4B" />
          <rect x="18" y="14" width="6" height="10" fill="#312E81" />
          <rect x="19" y="16" width="1" height="1" fill="#FDE047" />
          <rect x="21" y="18" width="1" height="1" fill="#FDE047" />
        </g>
      );
    case 'starlight_aura':
      return (
        <g>
          <rect width="24" height="24" fill="#0F172A" />
          <rect x="2" y="3" width="1" height="1" fill="#FACC15" />
          <rect x="5" y="7" width="1" height="1" fill="#E2E8F0" />
          <rect x="19" y="4" width="1" height="1" fill="#FACC15" />
          <rect x="21" y="9" width="1" height="1" fill="#93C5FD" />
          <rect x="3" y="14" width="1" height="1" fill="#93C5FD" />
          <rect x="20" y="16" width="1" height="1" fill="#FACC15" />
          <rect x="18" y="2" width="2" height="3" fill="#FEF08A" />
          <rect x="19" y="3" width="1" height="1" fill="#0F172A" />
        </g>
      );
    case 'emerald_grove':
      return (
        <g>
          <rect width="24" height="16" fill="#BAE6FD" />
          <rect y="16" width="24" height="8" fill="#16A34A" />
          <rect x="2" y="3" width="4" height="2" fill="#FFFFFF" />
          <rect x="17" y="4" width="5" height="2" fill="#FFFFFF" />
          <rect x="1" y="11" width="3" height="5" fill="#15803D" />
          <rect x="2" y="16" width="1" height="3" fill="#78350F" />
          <rect x="20" y="10" width="3" height="6" fill="#15803D" />
          <rect x="21" y="16" width="1" height="3" fill="#78350F" />
        </g>
      );
    case 'aurora_night':
      return (
        <g>
          <rect width="24" height="24" fill="#090D1F" />
          <rect x="1" y="3" width="6" height="2" fill="#10B981" />
          <rect x="4" y="2" width="8" height="2" fill="#34D399" />
          <rect x="10" y="4" width="9" height="2" fill="#8B5CF6" />
          <rect x="16" y="3" width="6" height="2" fill="#C084FC" />
          <rect x="3" y="7" width="1" height="1" fill="#FEF08A" />
          <rect x="20" y="7" width="1" height="1" fill="#E2E8F0" />
          <rect x="2" y="12" width="1" height="1" fill="#34D399" />
          <rect x="21" y="13" width="1" height="1" fill="#C084FC" />
          <rect x="0" y="19" width="24" height="5" fill="#0F172A" />
          <rect x="2" y="17" width="2" height="2" fill="#1E293B" />
          <rect x="19" y="16" width="3" height="3" fill="#1E293B" />
        </g>
      );
    case 'sakura_bloom':
      return (
        <g>
          <rect width="24" height="16" fill="#FDF2F8" />
          <rect y="16" width="24" height="8" fill="#FCE7F3" />
          <rect x="0" y="3" width="4" height="1" fill="#78350F" />
          <rect x="2" y="1" width="3" height="3" fill="#F472B6" />
          <rect x="3" y="2" width="1" height="1" fill="#FBCFE8" />
          <rect x="19" y="2" width="4" height="3" fill="#F472B6" />
          <rect x="20" y="3" width="2" height="1" fill="#FCE7F3" />
          <rect x="4" y="9" width="1" height="1" fill="#F472B6" />
          <rect x="20" y="11" width="1" height="1" fill="#F472B6" />
          <rect x="2" y="15" width="1" height="1" fill="#F9A8D4" />
          <rect x="19" y="17" width="2" height="1" fill="#F472B6" />
        </g>
      );
    case 'parchment_sky':
    default:
      return (
        <g>
          <rect width="24" height="24" fill="#EAE2D0" />
          <rect x="2" y="2" width="20" height="20" fill="#F5EFE2" />
          <rect x="3" y="3" width="1" height="1" fill="#D6CCBA" />
          <rect x="20" y="3" width="1" height="1" fill="#D6CCBA" />
        </g>
      );
  }
}

function renderOutfit(outfitId: string) {
  switch (outfitId) {
    case 'track_hoodie':
      return (
        <g>
          <rect x="6" y="17" width="12" height="7" fill="#0F172A" />
          <rect x="7" y="18" width="10" height="6" fill="#334155" />
          <rect x="10" y="18" width="4" height="2" fill="#475569" />
          <rect x="10" y="20" width="1" height="3" fill="#E2E8F0" />
          <rect x="13" y="20" width="1" height="3" fill="#E2E8F0" />
        </g>
      );
    case 'varsity_jacket':
      return (
        <g>
          <rect x="6" y="17" width="12" height="7" fill="#1D4ED8" />
          <rect x="6" y="18" width="2" height="6" fill="#F8FAFC" />
          <rect x="16" y="18" width="2" height="6" fill="#F8FAFC" />
          <rect x="9" y="17" width="6" height="2" fill="#F8FAFC" />
          <rect x="11" y="19" width="2" height="5" fill="#1E3A8A" />
          <rect x="9" y="20" width="1" height="2" fill="#FACC15" />
        </g>
      );
    case 'mage_cloak':
      return (
        <g>
          <rect x="5" y="17" width="14" height="7" fill="#312E81" />
          <rect x="7" y="17" width="10" height="7" fill="#4338CA" />
          <rect x="10" y="17" width="4" height="2" fill="#FACC15" />
          <rect x="11" y="19" width="2" height="5" fill="#1E1B4B" />
        </g>
      );
    case 'gold_tracksuit':
      return (
        <g>
          <rect x="6" y="17" width="12" height="7" fill="#047857" />
          <rect x="6" y="17" width="1" height="7" fill="#FACC15" />
          <rect x="17" y="17" width="1" height="7" fill="#FACC15" />
          <rect x="11" y="17" width="2" height="7" fill="#FACC15" />
          <rect x="9" y="17" width="2" height="2" fill="#065F46" />
          <rect x="13" y="17" width="2" height="2" fill="#065F46" />
        </g>
      );
    case 'cyber_runner':
      return (
        <g>
          <rect x="5" y="17" width="14" height="7" fill="#1E293B" />
          <rect x="5" y="17" width="3" height="2" fill="#38BDF8" />
          <rect x="16" y="17" width="3" height="2" fill="#38BDF8" />
          <rect x="8" y="18" width="8" height="6" fill="#0F172A" />
          <rect x="10" y="19" width="4" height="2" fill="#38BDF8" />
          <rect x="11" y="22" width="2" height="2" fill="#64748B" />
        </g>
      );
    case 'bamboo_gi':
      return (
        <g>
          <rect x="6" y="17" width="12" height="7" fill="#F8FAFC" />
          <rect x="6" y="17" width="2" height="7" fill="#E2E8F0" />
          <rect x="16" y="17" width="2" height="7" fill="#E2E8F0" />
          <rect x="9" y="17" width="2" height="3" fill="#0F172A" />
          <rect x="13" y="17" width="2" height="3" fill="#0F172A" />
          <rect x="7" y="21" width="10" height="2" fill="#059669" />
          <rect x="11" y="21" width="2" height="3" fill="#10B981" />
        </g>
      );
    case 'royal_cape':
      return (
        <g>
          <rect x="5" y="17" width="14" height="7" fill="#991B1B" />
          <rect x="7" y="18" width="10" height="6" fill="#DC2626" />
          <rect x="8" y="17" width="8" height="2" fill="#FEF3C7" />
          <rect x="7" y="17" width="2" height="2" fill="#FACC15" />
          <rect x="15" y="17" width="2" height="2" fill="#FACC15" />
          <rect x="11" y="19" width="2" height="5" fill="#7F1D1D" />
        </g>
      );
    case 'civic_tee':
    default:
      return (
        <g>
          <rect x="6" y="17" width="12" height="7" fill="#2563EB" />
          <rect x="8" y="18" width="8" height="6" fill="#3B82F6" />
          <rect x="10" y="17" width="4" height="2" fill="#FFFFFF" />
        </g>
      );
  }
}

function renderAnimalEars(species: AnimalSpecies, main: string, shadow: string, muzzle: string) {
  switch (species) {
    case 'fox':
      return (
        <g>
          {/* Left pointed fox ear with dark tip */}
          <rect x="6" y="3" width="2" height="2" fill="#1E293B" />
          <rect x="6" y="5" width="3" height="3" fill={main} />
          <rect x="7" y="5" width="1" height="2" fill={muzzle} />
          {/* Right pointed fox ear */}
          <rect x="16" y="3" width="2" height="2" fill="#1E293B" />
          <rect x="15" y="5" width="3" height="3" fill={main} />
          <rect x="16" y="5" width="1" height="2" fill={muzzle} />
        </g>
      );
    case 'cat':
      return (
        <g>
          <rect x="6" y="4" width="2" height="1" fill={main} />
          <rect x="6" y="5" width="3" height="3" fill={main} />
          <rect x="7" y="5" width="1" height="2" fill="#FB7185" />
          <rect x="16" y="4" width="2" height="1" fill={main} />
          <rect x="15" y="5" width="3" height="3" fill={main} />
          <rect x="16" y="5" width="1" height="2" fill="#FB7185" />
        </g>
      );
    case 'shiba':
      return (
        <g>
          <rect x="6" y="4" width="3" height="4" fill={main} />
          <rect x="7" y="5" width="1" height="2" fill={shadow} />
          <rect x="15" y="4" width="3" height="4" fill={main} />
          <rect x="16" y="5" width="1" height="2" fill={shadow} />
        </g>
      );
    case 'panda':
      return (
        <g>
          <rect x="6" y="4" width="3" height="3" fill="#1E293B" />
          <rect x="5" y="5" width="1" height="2" fill="#1E293B" />
          <rect x="15" y="4" width="3" height="3" fill="#1E293B" />
          <rect x="18" y="5" width="1" height="2" fill="#1E293B" />
        </g>
      );
    case 'rabbit':
      return (
        <g>
          <rect x="7" y="1" width="3" height="6" fill={main} />
          <rect x="8" y="2" width="1" height="4" fill="#F9A8D4" />
          <rect x="14" y="1" width="3" height="6" fill={main} />
          <rect x="15" y="2" width="1" height="4" fill="#F9A8D4" />
        </g>
      );
    case 'frog':
      return (
        <g>
          {/* Frog eye-crest domes */}
          <rect x="7" y="5" width="4" height="3" fill={main} />
          <rect x="8" y="6" width="2" height="1" fill={muzzle} />
          <rect x="13" y="5" width="4" height="3" fill={main} />
          <rect x="14" y="6" width="2" height="1" fill={muzzle} />
        </g>
      );
    case 'owl':
      return (
        <g>
          {/* Feathered owl horn tufts */}
          <rect x="5" y="4" width="2" height="2" fill={shadow} />
          <rect x="6" y="5" width="3" height="3" fill={main} />
          <rect x="17" y="4" width="2" height="2" fill={shadow} />
          <rect x="15" y="5" width="3" height="3" fill={main} />
        </g>
      );
    case 'bear':
    default:
      return (
        <g>
          <rect x="6" y="4" width="3" height="3" fill={main} />
          <rect x="7" y="5" width="1" height="1" fill={muzzle} />
          <rect x="15" y="4" width="3" height="3" fill={main} />
          <rect x="16" y="5" width="1" height="1" fill={muzzle} />
        </g>
      );
  }
}

function renderAnimalFace(
  config: AvatarConfig,
  main: string,
  shadow: string,
  muzzle: string
) {
  const { species, pattern, expression } = config;
  const darkCoat = isDarkColor(main);
  const eyeFill = species === 'panda' || darkCoat ? '#FFFFFF' : '#0F172A';
  const browColor = darkCoat ? '#CBD5E1' : '#0F172A';

  return (
    <g>
      {/* Neck / Fur Ruff */}
      <rect x="9" y="15" width="6" height="3" fill={shadow} />
      <rect x="10" y="16" width="4" height="2" fill={pattern === 'tuxedo' ? '#FFFFFF' : muzzle} />

      {/* Head Silhouette */}
      <rect x="7" y="7" width="10" height="9" fill={main} />
      <rect x="6" y="9" width="12" height="6" fill={main} />
      <rect x="8" y="15" width="8" height="2" fill={main} />
      {/* Subtle side shading */}
      <rect x="6" y="13" width="1" height="2" fill={shadow} />
      <rect x="17" y="13" width="1" height="2" fill={shadow} />

      {/* Species-specific base markings */}
      {species === 'fox' && (
        <g>
          {/* Cream fox cheeks & muzzle */}
          <rect x="6" y="12" width="4" height="3" fill={muzzle} />
          <rect x="14" y="12" width="4" height="3" fill={muzzle} />
          <rect x="9" y="12" width="6" height="4" fill={muzzle} />
          <rect x="10" y="11" width="4" height="1" fill={muzzle} />
        </g>
      )}

      {species === 'cat' && (
        <g>
          {/* Forehead tabby stripes */}
          <rect x="11" y="7" width="2" height="2" fill={shadow} />
          <rect x="9" y="7" width="1" height="1" fill={shadow} />
          <rect x="14" y="7" width="1" height="1" fill={shadow} />
          {/* Whiskers */}
          <rect x="4" y="12" width="2" height="1" fill="#334155" />
          <rect x="4" y="14" width="2" height="1" fill="#334155" />
          <rect x="18" y="12" width="2" height="1" fill="#334155" />
          <rect x="18" y="14" width="2" height="1" fill="#334155" />
          {/* Muzzle oval */}
          <rect x="9" y="12" width="6" height="3" fill={muzzle} />
        </g>
      )}

      {species === 'shiba' && (
        <g>
          {/* Classic Shiba eyebrow dots & cream lower face */}
          <rect x="9" y="8" width="2" height="1" fill={muzzle} />
          <rect x="13" y="8" width="2" height="1" fill={muzzle} />
          <rect x="7" y="12" width="10" height="4" fill={muzzle} />
          <rect x="9" y="11" width="6" height="1" fill={muzzle} />
        </g>
      )}

      {species === 'panda' && (
        <g>
          {/* Signature dark panda eye patches */}
          <rect x="8" y="9" width="3" height="4" fill="#1E293B" />
          <rect x="13" y="9" width="3" height="4" fill="#1E293B" />
          <rect x="9" y="12" width="6" height="3" fill="#FFFFFF" />
        </g>
      )}

      {species === 'rabbit' && (
        <g>
          <rect x="9" y="12" width="6" height="3" fill={muzzle} />
          <rect x="6" y="12" width="1" height="2" fill={muzzle} />
          <rect x="17" y="12" width="1" height="2" fill={muzzle} />
        </g>
      )}

      {species === 'frog' && (
        <g>
          {/* Wide pale frog jaw */}
          <rect x="8" y="13" width="8" height="3" fill={muzzle} />
        </g>
      )}

      {species === 'owl' && (
        <g>
          {/* Cream facial discs */}
          <rect x="7" y="9" width="4" height="4" fill={muzzle} />
          <rect x="13" y="9" width="4" height="4" fill={muzzle} />
          <rect x="10" y="10" width="4" height="3" fill={muzzle} />
          {/* Brow V */}
          <rect x="11" y="8" width="2" height="2" fill={shadow} />
        </g>
      )}

      {species === 'bear' && (
        <g>
          <rect x="9" y="11" width="6" height="4" fill={muzzle} />
        </g>
      )}

      {/* Custom Coat Pattern overlays */}
      {pattern === 'tuxedo' && (
        <g>
          <rect x="8" y="13" width="8" height="3" fill="#FFFFFF" />
          <rect x="10" y="12" width="4" height="2" fill="#FFFFFF" />
        </g>
      )}

      {pattern === 'spotted' && (
        <g>
          <rect x="8" y="8" width="1" height="1" fill={shadow} />
          <rect x="15" y="8" width="1" height="1" fill={shadow} />
          <rect x="7" y="11" width="1" height="1" fill={shadow} />
          <rect x="16" y="11" width="1" height="1" fill={shadow} />
        </g>
      )}

      {(pattern === 'blush' || species === 'frog') && (
        <g>
          <rect x="7" y="12" width="2" height="1" fill="#FB7185" />
          <rect x="15" y="12" width="2" height="1" fill="#FB7185" />
        </g>
      )}

      {/* Eyes & Expression */}
      {expression === 'wink' ? (
        <>
          <rect x="9" y="10" width="1" height="2" fill={eyeFill} />
          {species === 'panda' && <rect x="9" y="10" width="1" height="1" fill="#38BDF8" />}
          <rect x="14" y="11" width="2" height="1" fill={eyeFill} />
        </>
      ) : (
        <>
          <rect x="9" y="10" width="1" height="2" fill={eyeFill} />
          <rect x="14" y="10" width="1" height="2" fill={eyeFill} />
          {/* Eye catchlight for non-dark eyes */}
          {eyeFill === '#0F172A' && (
            <>
              <rect x="9" y="10" width="1" height="1" fill="#0F172A" />
              <rect x="14" y="10" width="1" height="1" fill="#0F172A" />
            </>
          )}
        </>
      )}

      {/* Determined Brows */}
      {expression === 'determined' && species !== 'panda' && (
        <>
          <rect x="8" y="9" width="3" height="1" fill={browColor} />
          <rect x="13" y="9" width="3" height="1" fill={browColor} />
        </>
      )}

      {/* Nose / Beak */}
      {species === 'owl' ? (
        <g>
          <rect x="11" y="11" width="2" height="2" fill="#F59E0B" />
          <rect x="11" y="13" width="2" height="1" fill="#D97706" />
        </g>
      ) : species === 'cat' || species === 'rabbit' ? (
        <rect x="11" y="12" width="2" height="1" fill="#FB7185" />
      ) : species === 'frog' ? (
        <>
          <rect x="10" y="12" width="1" height="1" fill="#15803D" />
          <rect x="13" y="12" width="1" height="1" fill="#15803D" />
        </>
      ) : (
        <rect x="11" y="12" width="2" height="1" fill="#0F172A" />
      )}

      {/* Mouth / Grin */}
      {species !== 'owl' && (
        expression === 'cheerful' || expression === 'wink' ? (
          <g>
            <rect x="10" y="14" width="4" height="1" fill="#7F1D1D" />
            {species === 'shiba' ? (
              <rect x="11" y="14" width="2" height="1" fill="#FB7185" />
            ) : species === 'rabbit' ? (
              <rect x="11" y="14" width="2" height="1" fill="#FFFFFF" />
            ) : (
              <rect x="11" y="14" width="2" height="1" fill="#FB7185" />
            )}
          </g>
        ) : (
          <g>
            <rect x="10" y="14" width="1" height="1" fill="#1E293B" />
            <rect x="13" y="14" width="1" height="1" fill="#1E293B" />
            <rect x="11" y="13" width="2" height="1" fill="#1E293B" />
          </g>
        )
      )}
    </g>
  );
}

function renderEyewear(eyewearId: string) {
  switch (eyewearId) {
    case 'round_glasses':
      return (
        <g>
          <rect x="8" y="9" width="3" height="3" fill="none" stroke="#1E293B" strokeWidth="1" />
          <rect x="13" y="9" width="3" height="3" fill="none" stroke="#1E293B" strokeWidth="1" />
          <rect x="11" y="10" width="2" height="1" fill="#1E293B" />
        </g>
      );
    case 'pixel_shades':
      return (
        <g>
          <rect x="7" y="9" width="10" height="1" fill="#09090B" />
          <rect x="8" y="10" width="3" height="2" fill="#09090B" />
          <rect x="13" y="10" width="3" height="2" fill="#09090B" />
          <rect x="9" y="10" width="1" height="1" fill="#FFFFFF" />
          <rect x="14" y="10" width="1" height="1" fill="#FFFFFF" />
        </g>
      );
    case 'focus_visor':
      return (
        <g>
          <rect x="7" y="9" width="10" height="3" fill="#1D4ED8" />
          <rect x="8" y="10" width="8" height="1" fill="#60A5FA" />
          <rect x="8" y="9" width="2" height="1" fill="#DBEAFE" />
        </g>
      );
    case 'crimson_goggles':
      return (
        <g>
          <rect x="7" y="9" width="10" height="1" fill="#7F1D1D" />
          <rect x="8" y="9" width="3" height="3" fill="#F59E0B" />
          <rect x="13" y="9" width="3" height="3" fill="#F59E0B" />
          <rect x="9" y="10" width="1" height="1" fill="#FEF3C7" />
          <rect x="14" y="10" width="1" height="1" fill="#FEF3C7" />
        </g>
      );
    case 'star_shades':
      return (
        <g>
          <rect x="7" y="9" width="10" height="1" fill="#B45309" />
          <rect x="8" y="9" width="3" height="3" fill="#FACC15" />
          <rect x="13" y="9" width="3" height="3" fill="#FACC15" />
          <rect x="9" y="8" width="1" height="5" fill="#FEF08A" />
          <rect x="14" y="8" width="1" height="5" fill="#FEF08A" />
          <rect x="9" y="10" width="1" height="1" fill="#0F172A" />
          <rect x="14" y="10" width="1" height="1" fill="#0F172A" />
        </g>
      );
    case 'monocle_gold':
      return (
        <g>
          <rect x="13" y="9" width="3" height="3" fill="#BAE6FD" fillOpacity="0.45" stroke="#EAB308" strokeWidth="1" />
          <rect x="16" y="12" width="1" height="4" fill="#FACC15" />
          <rect x="14" y="10" width="1" height="1" fill="#FFFFFF" />
        </g>
      );
    case 'none':
    default:
      return null;
  }
}

function renderHeadgear(headgearId: string) {
  switch (headgearId) {
    case 'beanie':
      return (
        <g>
          <rect x="8" y="4" width="8" height="3" fill="#EA580C" />
          <rect x="7" y="6" width="10" height="2" fill="#C2410C" />
          <rect x="11" y="3" width="2" height="1" fill="#FDBA74" />
        </g>
      );
    case 'retro_cap':
      return (
        <g>
          <rect x="8" y="4" width="8" height="3" fill="#DC2626" />
          <rect x="10" y="5" width="4" height="1" fill="#FEF2F2" />
          <rect x="7" y="7" width="12" height="1" fill="#991B1B" />
        </g>
      );
    case 'pixel_headset':
      return (
        <g>
          <rect x="7" y="4" width="10" height="2" fill="#1E293B" />
          <rect x="5" y="8" width="2" height="5" fill="#2563EB" />
          <rect x="17" y="8" width="2" height="5" fill="#2563EB" />
          <rect x="5" y="9" width="1" height="3" fill="#93C5FD" />
          <rect x="18" y="9" width="1" height="3" fill="#93C5FD" />
        </g>
      );
    case 'scholar_beret':
      return (
        <g>
          <rect x="7" y="4" width="10" height="3" fill="#047857" />
          <rect x="8" y="3" width="7" height="2" fill="#10B981" />
          <rect x="11" y="2" width="1" height="2" fill="#064E3B" />
        </g>
      );
    case 'golden_crown':
      return (
        <g>
          <rect x="8" y="5" width="8" height="2" fill="#EAB308" />
          <rect x="8" y="3" width="2" height="2" fill="#FACC15" />
          <rect x="11" y="2" width="2" height="3" fill="#FEF08A" />
          <rect x="14" y="3" width="2" height="2" fill="#FACC15" />
          <rect x="11" y="5" width="2" height="1" fill="#DC2626" />
        </g>
      );
    case 'sakura_flower':
      return (
        <g>
          <rect x="15" y="4" width="3" height="3" fill="#F472B6" />
          <rect x="14" y="5" width="1" height="1" fill="#FBCFE8" />
          <rect x="18" y="5" width="1" height="1" fill="#FBCFE8" />
          <rect x="16" y="3" width="1" height="1" fill="#FBCFE8" />
          <rect x="16" y="5" width="1" height="1" fill="#FACC15" />
        </g>
      );
    case 'wizard_hat':
      return (
        <g>
          <rect x="6" y="6" width="12" height="1" fill="#312E81" />
          <rect x="8" y="5" width="8" height="1" fill="#FACC15" />
          <rect x="9" y="3" width="6" height="2" fill="#4338CA" />
          <rect x="10" y="1" width="4" height="2" fill="#6366F1" />
          <rect x="12" y="2" width="1" height="1" fill="#FEF08A" />
        </g>
      );
    case 'halo_ring':
      return (
        <g>
          <rect x="8" y="2" width="8" height="1" fill="#FACC15" />
          <rect x="9" y="1" width="6" height="1" fill="#FEF08A" />
          <rect x="10" y="2" width="4" height="1" fill="#FEF9C3" />
        </g>
      );
    case 'viking_helm':
      return (
        <g>
          <rect x="8" y="4" width="8" height="3" fill="#64748B" />
          <rect x="7" y="6" width="10" height="1" fill="#FACC15" />
          <rect x="5" y="5" width="2" height="2" fill="#FEF3C7" />
          <rect x="4" y="3" width="2" height="2" fill="#FDE68A" />
          <rect x="17" y="5" width="2" height="2" fill="#FEF3C7" />
          <rect x="18" y="3" width="2" height="2" fill="#FDE68A" />
        </g>
      );
    case 'none':
    default:
      return null;
  }
}

function getFrameGlowClass(frameId?: string): string {
  switch (frameId) {
    case 'neon_pulse':
    case 'cyber_circuit':
      return 'ecity-frame-glow-cyan';
    case 'golden_shimmer':
      return 'ecity-frame-glow-gold';
    case 'sakura_petals':
    case 'aurora_flux':
      return 'ecity-frame-glow-aurora';
    case 'flame_crest':
      return 'ecity-frame-glow-flame';
    default:
      return '';
  }
}

function renderFrame(frameId?: string) {
  switch (frameId) {
    case 'classic_wood':
      return (
        <g>
          <rect x="0" y="0" width="24" height="1" fill="#78350F" />
          <rect x="0" y="23" width="24" height="1" fill="#78350F" />
          <rect x="0" y="0" width="1" height="24" fill="#78350F" />
          <rect x="23" y="0" width="1" height="24" fill="#78350F" />
          <rect x="1" y="1" width="22" height="1" fill="#B45309" fillOpacity="0.65" />
          <rect x="0" y="0" width="2" height="2" fill="#FACC15" />
          <rect x="22" y="0" width="2" height="2" fill="#FACC15" />
          <rect x="0" y="22" width="2" height="2" fill="#FACC15" />
          <rect x="22" y="22" width="2" height="2" fill="#FACC15" />
        </g>
      );
    case 'neon_pulse':
      return (
        <g>
          <rect x="0" y="0" width="24" height="1" fill="#0284C7" />
          <rect x="0" y="23" width="24" height="1" fill="#0284C7" />
          <rect x="0" y="0" width="1" height="24" fill="#0284C7" />
          <rect x="23" y="0" width="1" height="24" fill="#0284C7" />
          <g className="ecity-anim-pulse">
            <rect x="0" y="0" width="3" height="1" fill="#38BDF8" />
            <rect x="0" y="0" width="1" height="3" fill="#38BDF8" />
            <rect x="21" y="23" width="3" height="1" fill="#38BDF8" />
            <rect x="23" y="21" width="1" height="3" fill="#38BDF8" />
            <rect x="10" y="0" width="4" height="1" fill="#BAE6FD" />
            <rect x="10" y="23" width="4" height="1" fill="#BAE6FD" />
          </g>
          <g className="ecity-anim-pulse-alt">
            <rect x="21" y="0" width="3" height="1" fill="#7DD3FC" />
            <rect x="23" y="0" width="1" height="3" fill="#7DD3FC" />
            <rect x="0" y="23" width="3" height="1" fill="#7DD3FC" />
            <rect x="0" y="21" width="1" height="3" fill="#7DD3FC" />
            <rect x="0" y="10" width="1" height="4" fill="#BAE6FD" />
            <rect x="23" y="10" width="1" height="4" fill="#BAE6FD" />
          </g>
        </g>
      );
    case 'golden_shimmer':
      return (
        <g>
          <rect x="0" y="0" width="24" height="1" fill="#B45309" />
          <rect x="0" y="23" width="24" height="1" fill="#B45309" />
          <rect x="0" y="0" width="1" height="24" fill="#B45309" />
          <rect x="23" y="0" width="1" height="24" fill="#B45309" />
          <rect x="1" y="1" width="22" height="1" fill="#FACC15" fillOpacity="0.45" />
          <rect x="1" y="22" width="22" height="1" fill="#FACC15" fillOpacity="0.45" />
          <g className="ecity-anim-pulse">
            <rect x="0" y="0" width="2" height="2" fill="#FEF08A" />
            <rect x="22" y="22" width="2" height="2" fill="#FEF08A" />
            <rect x="6" y="0" width="3" height="1" fill="#FEF9C3" />
            <rect x="15" y="23" width="3" height="1" fill="#FEF9C3" />
          </g>
          <g className="ecity-anim-pulse-alt">
            <rect x="22" y="0" width="2" height="2" fill="#FEF08A" />
            <rect x="0" y="22" width="2" height="2" fill="#FEF08A" />
            <rect x="15" y="0" width="3" height="1" fill="#FEF9C3" />
            <rect x="6" y="23" width="3" height="1" fill="#FEF9C3" />
          </g>
        </g>
      );
    case 'sakura_petals':
      return (
        <g>
          <rect x="0" y="0" width="24" height="1" fill="#DB2777" />
          <rect x="0" y="23" width="24" height="1" fill="#DB2777" />
          <rect x="0" y="0" width="1" height="24" fill="#DB2777" />
          <rect x="23" y="0" width="1" height="24" fill="#DB2777" />
          <g className="ecity-anim-drift">
            <rect x="1" y="1" width="2" height="2" fill="#F9A8D4" />
            <rect x="2" y="2" width="1" height="1" fill="#FDF2F8" />
            <rect x="20" y="2" width="2" height="1" fill="#F472B6" />
            <rect x="2" y="20" width="1" height="2" fill="#F472B6" />
            <rect x="20" y="20" width="2" height="2" fill="#F9A8D4" />
          </g>
          <g className="ecity-anim-pulse">
            <rect x="11" y="0" width="2" height="1" fill="#FBCFE8" />
            <rect x="11" y="23" width="2" height="1" fill="#FBCFE8" />
          </g>
        </g>
      );
    case 'aurora_flux':
      return (
        <g>
          <rect x="0" y="0" width="24" height="1" fill="#059669" />
          <rect x="0" y="23" width="24" height="1" fill="#7C3AED" />
          <rect x="0" y="0" width="1" height="24" fill="#10B981" />
          <rect x="23" y="0" width="1" height="24" fill="#8B5CF6" />
          <g className="ecity-anim-pulse">
            <rect x="0" y="0" width="4" height="1" fill="#34D399" />
            <rect x="12" y="0" width="4" height="1" fill="#A78BFA" />
            <rect x="0" y="12" width="1" height="4" fill="#34D399" />
            <rect x="23" y="8" width="1" height="4" fill="#C084FC" />
          </g>
          <g className="ecity-anim-pulse-alt">
            <rect x="6" y="0" width="4" height="1" fill="#C084FC" />
            <rect x="18" y="23" width="4" height="1" fill="#34D399" />
            <rect x="2" y="23" width="4" height="1" fill="#A78BFA" />
            <rect x="1" y="1" width="1" height="1" fill="#FEF08A" />
            <rect x="22" y="1" width="1" height="1" fill="#FEF08A" />
            <rect x="22" y="22" width="1" height="1" fill="#FEF08A" />
          </g>
        </g>
      );
    case 'flame_crest':
      return (
        <g>
          <rect x="0" y="0" width="24" height="1" fill="#C2410C" />
          <rect x="0" y="23" width="24" height="1" fill="#9A3412" />
          <rect x="0" y="0" width="1" height="24" fill="#EA580C" />
          <rect x="23" y="0" width="1" height="24" fill="#EA580C" />
          <g className="ecity-anim-flicker">
            <rect x="0" y="0" width="2" height="2" fill="#FACC15" />
            <rect x="22" y="0" width="2" height="2" fill="#FACC15" />
            <rect x="1" y="21" width="1" height="2" fill="#FB923C" />
            <rect x="22" y="21" width="1" height="2" fill="#FB923C" />
            <rect x="9" y="0" width="2" height="1" fill="#FDE047" />
            <rect x="13" y="0" width="2" height="1" fill="#FB923C" />
            <rect x="0" y="6" width="1" height="2" fill="#FACC15" />
            <rect x="23" y="6" width="1" height="2" fill="#FACC15" />
          </g>
        </g>
      );
    case 'cyber_circuit':
      return (
        <g>
          <rect x="0" y="0" width="24" height="1" fill="#0F172A" />
          <rect x="0" y="23" width="24" height="1" fill="#0F172A" />
          <rect x="0" y="0" width="1" height="24" fill="#0F172A" />
          <rect x="23" y="0" width="1" height="24" fill="#0F172A" />
          <g className="ecity-anim-pulse">
            <rect x="2" y="0" width="5" height="1" fill="#06B6D4" />
            <rect x="17" y="23" width="5" height="1" fill="#06B6D4" />
            <rect x="0" y="1" width="1" height="1" fill="#67E8F9" />
            <rect x="23" y="22" width="1" height="1" fill="#67E8F9" />
          </g>
          <g className="ecity-anim-pulse-alt">
            <rect x="17" y="0" width="5" height="1" fill="#38BDF8" />
            <rect x="2" y="23" width="5" height="1" fill="#38BDF8" />
            <rect x="23" y="2" width="1" height="4" fill="#22D3EE" />
            <rect x="0" y="18" width="1" height="4" fill="#22D3EE" />
          </g>
        </g>
      );
    case 'none':
    default:
      return null;
  }
}

export const PixelAvatar: React.FC<PixelAvatarProps> = ({
  config,
  size = 80,
  className = '',
  label = 'Citizen Animal Avatar',
}) => {
  const { main, shadow, muzzle } = getFurPalette(config.furColor);
  const frameGlow = getFrameGlowClass(config.frame);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
      className={`pixel-art-crisp border-2 border-slate-900 dark:border-slate-500 shrink-0 ${frameGlow} ${className}`}
    >
      {renderBackdrop(config.backdrop)}

      {/* Ears behind head & hats so animal silhouette stays recognizable */}
      {renderAnimalEars(config.species, main, shadow, muzzle)}

      {/* Animal Head & Facial Features */}
      {renderAnimalFace(config, main, shadow, muzzle)}

      {/* Outfit */}
      {renderOutfit(config.outfit)}

      {/* Eyewear */}
      {renderEyewear(config.eyewear)}

      {/* Headgear */}
      {renderHeadgear(config.headgear)}

      {/* Main Screen Pixel Frame Overlay */}
      {renderFrame(config.frame)}
    </svg>
  );
};

export const PixelCosmeticPreview: React.FC<{
  slot: AvatarSlot;
  cosmeticId: string;
  baseAvatar: AvatarConfig;
  size?: number;
}> = ({ slot, cosmeticId, baseAvatar, size = 120 }) => {
  const previewConfig: AvatarConfig = {
    ...baseAvatar,
    [slot]: cosmeticId,
  };
  return (
    <PixelAvatar
      config={previewConfig}
      size={size}
      label={`Preview of ${cosmeticId}`}
      className="w-full h-full"
    />
  );
};
