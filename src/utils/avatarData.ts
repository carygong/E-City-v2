import type {
  AnimalSpecies,
  AvatarConfig,
  AvatarSlot,
  FurPattern,
  MarketplaceItem,
  ProfileCustomization,
} from '../types/civic';

export interface AnimalSpeciesMeta {
  id: AnimalSpecies;
  label: string;
  defaultFur: string;
}

export interface FurColorMeta {
  id: string;
  label: string;
  hex: string;
  shadow: string;
  muzzle: string;
}

export const ANIMAL_SPECIES: AnimalSpeciesMeta[] = [
  { id: 'fox', label: 'Red Fox', defaultFur: '#EA580C' },
  { id: 'cat', label: 'Tabby Cat', defaultFur: '#64748B' },
  { id: 'shiba', label: 'Shiba Inu', defaultFur: '#D97706' },
  { id: 'panda', label: 'Giant Panda', defaultFur: '#F8FAFC' },
  { id: 'rabbit', label: 'Sprint Bunny', defaultFur: '#F8FAFC' },
  { id: 'frog', label: 'Pond Frog', defaultFur: '#22C55E' },
  { id: 'owl', label: 'Scholar Owl', defaultFur: '#78350F' },
  { id: 'bear', label: 'Timber Bear', defaultFur: '#78350F' },
];

export const FUR_COLORS: FurColorMeta[] = [
  { id: 'fox_amber', label: 'Fox Amber', hex: '#EA580C', shadow: '#C2410C', muzzle: '#FEF3C7' },
  { id: 'shiba_gold', label: 'Honey Gold', hex: '#D97706', shadow: '#B45309', muzzle: '#FFFBEB' },
  { id: 'snow_white', label: 'Snow Cream', hex: '#F8FAFC', shadow: '#CBD5E1', muzzle: '#FFFFFF' },
  { id: 'chestnut', label: 'Chestnut', hex: '#78350F', shadow: '#451A03', muzzle: '#E7D3B8' },
  { id: 'pond_leaf', label: 'Meadow Green', hex: '#22C55E', shadow: '#15803D', muzzle: '#DCFCE7' },
  { id: 'slate_tabby', label: 'Slate Gray', hex: '#64748B', shadow: '#334155', muzzle: '#E2E8F0' },
  { id: 'midnight', label: 'Midnight', hex: '#1E293B', shadow: '#09090B', muzzle: '#CBD5E1' },
  { id: 'sakura', label: 'Blossom Pink', hex: '#F472B6', shadow: '#DB2777', muzzle: '#FCE7F3' },
];

export const FUR_PATTERNS: { id: FurPattern; label: string }[] = [
  { id: 'classic', label: 'Classic Coat' },
  { id: 'tuxedo', label: 'Cream Tuxedo' },
  { id: 'blush', label: 'Rosy Cheeks' },
  { id: 'spotted', label: 'Freckled' },
];

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  species: 'fox',
  furColor: '#EA580C',
  pattern: 'classic',
  expression: 'determined',
  outfit: 'civic_tee',
  eyewear: 'none',
  headgear: 'none',
  backdrop: 'parchment_sky',
  frame: 'none',
  companion: 'none',
};

export const DEFAULT_PROFILE_CUSTOMIZATION: ProfileCustomization = {
  displayTitle: 'Trail Fox',
  bio: 'Waking up on time, walking routes with allies, and staying locked in during deep work.',
  avatar: DEFAULT_AVATAR_CONFIG,
};

export function normalizeProfileCustomization(raw: unknown): ProfileCustomization {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_PROFILE_CUSTOMIZATION;
  }
  const obj = raw as Partial<ProfileCustomization> & { avatar?: Partial<AvatarConfig> };
  const rawAvatar = obj.avatar;
  const validSpecies = ANIMAL_SPECIES.some((s) => s.id === rawAvatar?.species);
  const validPattern = FUR_PATTERNS.some((p) => p.id === rawAvatar?.pattern);

  return {
    displayTitle:
      typeof obj.displayTitle === 'string' && obj.displayTitle.trim()
        ? obj.displayTitle
        : DEFAULT_PROFILE_CUSTOMIZATION.displayTitle,
    bio: typeof obj.bio === 'string' ? obj.bio : DEFAULT_PROFILE_CUSTOMIZATION.bio,
    avatar: {
      species: validSpecies && rawAvatar?.species ? rawAvatar.species : DEFAULT_AVATAR_CONFIG.species,
      furColor:
        typeof rawAvatar?.furColor === 'string' && rawAvatar.furColor.startsWith('#')
          ? rawAvatar.furColor
          : DEFAULT_AVATAR_CONFIG.furColor,
      pattern: validPattern && rawAvatar?.pattern ? rawAvatar.pattern : DEFAULT_AVATAR_CONFIG.pattern,
      expression:
        rawAvatar?.expression === 'focused' ||
        rawAvatar?.expression === 'cheerful' ||
        rawAvatar?.expression === 'determined' ||
        rawAvatar?.expression === 'wink'
          ? rawAvatar.expression
          : DEFAULT_AVATAR_CONFIG.expression,
      outfit: typeof rawAvatar?.outfit === 'string' ? rawAvatar.outfit : DEFAULT_AVATAR_CONFIG.outfit,
      eyewear: typeof rawAvatar?.eyewear === 'string' ? rawAvatar.eyewear : DEFAULT_AVATAR_CONFIG.eyewear,
      headgear: typeof rawAvatar?.headgear === 'string' ? rawAvatar.headgear : DEFAULT_AVATAR_CONFIG.headgear,
      backdrop: typeof rawAvatar?.backdrop === 'string' ? rawAvatar.backdrop : DEFAULT_AVATAR_CONFIG.backdrop,
      frame: typeof rawAvatar?.frame === 'string' ? rawAvatar.frame : DEFAULT_AVATAR_CONFIG.frame,
      companion: typeof rawAvatar?.companion === 'string' ? rawAvatar.companion : DEFAULT_AVATAR_CONFIG.companion,
    },
  };
}

export const STARTER_UNLOCKED_COSMETICS: string[] = [
  'outfit:civic_tee',
  'outfit:track_hoodie',
  'headgear:none',
  'headgear:beanie',
  'eyewear:none',
  'eyewear:round_glasses',
  'backdrop:parchment_sky',
  'backdrop:blueprint_grid',
  'frame:none',
  'frame:classic_wood',
  'companion:none',
];

export const EXPRESSIONS: { id: AvatarConfig['expression']; label: string }[] = [
  { id: 'determined', label: 'Focused' },
  { id: 'cheerful', label: 'Happy' },
  { id: 'focused', label: 'Calm' },
  { id: 'wink', label: 'Wink' },
];

export const CITIZEN_TITLES: string[] = [
  'Trail Fox',
  'Early Bird',
  'Focus Knight',
  'Dawn Striker',
  'Schedule Owl',
  'Pixel Scout',
];

export interface CosmeticOptionMeta {
  id: string;
  slot: AvatarSlot;
  label: string;
  starter: boolean;
  animated?: boolean;
}

export const COSMETIC_CATALOG: CosmeticOptionMeta[] = [
  // Outfits
  { id: 'civic_tee', slot: 'outfit', label: 'ECITY Crew Tee', starter: true },
  { id: 'track_hoodie', slot: 'outfit', label: 'Runner Hoodie', starter: true },
  { id: 'varsity_jacket', slot: 'outfit', label: 'Varsity Jacket', starter: false },
  { id: 'mage_cloak', slot: 'outfit', label: 'Midnight Scholar Cloak', starter: false },
  { id: 'gold_tracksuit', slot: 'outfit', label: 'Gold-Trim Tracksuit', starter: false },
  { id: 'cyber_runner', slot: 'outfit', label: 'Pace Striker Suit', starter: false },
  { id: 'bamboo_gi', slot: 'outfit', label: 'Bamboo Dojo Gi', starter: false },
  { id: 'royal_cape', slot: 'outfit', label: 'Crimson Dawn Mantle', starter: false },

  // Headgear
  { id: 'none', slot: 'headgear', label: 'No Headgear', starter: true },
  { id: 'beanie', slot: 'headgear', label: 'Knit Beanie', starter: true },
  { id: 'retro_cap', slot: 'headgear', label: 'Retro Arcade Cap', starter: false },
  { id: 'pixel_headset', slot: 'headgear', label: '8-Bit Study Headset', starter: false },
  { id: 'scholar_beret', slot: 'headgear', label: 'Honor Beret', starter: false },
  { id: 'golden_crown', slot: 'headgear', label: 'Dawn Champion Crown', starter: false },
  { id: 'sakura_flower', slot: 'headgear', label: 'Sakura Blossom Clip', starter: false },
  { id: 'wizard_hat', slot: 'headgear', label: 'Arcane Focus Hat', starter: false },
  { id: 'halo_ring', slot: 'headgear', label: 'Golden Dawn Halo', starter: false },
  { id: 'viking_helm', slot: 'headgear', label: 'Nordic Sprint Helm', starter: false },

  // Eyewear
  { id: 'none', slot: 'eyewear', label: 'No Eyewear', starter: true },
  { id: 'round_glasses', slot: 'eyewear', label: 'Wire Frames', starter: true },
  { id: 'pixel_shades', slot: 'eyewear', label: '8-Bit Deal Shades', starter: false },
  { id: 'focus_visor', slot: 'eyewear', label: 'Tactical Focus Visor', starter: false },
  { id: 'crimson_goggles', slot: 'eyewear', label: 'Sprinter Goggles', starter: false },
  { id: 'star_shades', slot: 'eyewear', label: 'Superstar Pixel Shades', starter: false },
  { id: 'monocle_gold', slot: 'eyewear', label: 'Gilded Monocle', starter: false },

  // Backdrops
  { id: 'parchment_sky', slot: 'backdrop', label: 'Morning Parchment', starter: true },
  { id: 'blueprint_grid', slot: 'backdrop', label: 'Sky Blueprint', starter: true },
  { id: 'sunset_skyline', slot: 'backdrop', label: 'Sunset Rooftop', starter: false },
  { id: 'starlight_aura', slot: 'backdrop', label: 'Midnight Starlight', starter: false },
  { id: 'emerald_grove', slot: 'backdrop', label: 'Pixel Park Trail', starter: false },
  { id: 'aurora_night', slot: 'backdrop', label: 'Aurora Borealis Sky', starter: false },
  { id: 'sakura_bloom', slot: 'backdrop', label: 'Sakura Breeze Park', starter: false },

  // Main Screen Frames (Animated & Classic)
  { id: 'none', slot: 'frame', label: 'No Frame', starter: true },
  { id: 'classic_wood', slot: 'frame', label: 'Oak Pixel Frame', starter: true },
  { id: 'neon_pulse', slot: 'frame', label: 'Electric Pulse Frame', starter: false, animated: true },
  { id: 'flame_crest', slot: 'frame', label: 'Ember Runner Frame', starter: false, animated: true },
  { id: 'cyber_circuit', slot: 'frame', label: 'Circuit Trace Frame', starter: false, animated: true },
  { id: 'golden_shimmer', slot: 'frame', label: 'Golden Dawn Frame', starter: false, animated: true },
  { id: 'sakura_petals', slot: 'frame', label: 'Drifting Sakura Frame', starter: false, animated: true },
  { id: 'aurora_flux', slot: 'frame', label: 'Aurora Prism Frame', starter: false, animated: true },
];

export const STANDARD_MARKETPLACE_ITEMS: MarketplaceItem[] = [
  {
    id: 'mkt_frame_neon_pulse',
    title: 'Electric Pulse Frame (Animated)',
    category: 'frames',
    categoryLabel: 'Frames',
    currency: 'coins',
    price: 70,
    description: 'Animated cyan & cobalt pixel frame that pulses on your main screen avatar.',
    availability: 'Daily Rotation',
    avatarSlot: 'frame',
    cosmeticId: 'neon_pulse',
    dailyStock: 30,
    rarity: 'Standard',
  },
  {
    id: 'mkt_frame_flame_crest',
    title: 'Ember Runner Frame (Animated)',
    category: 'frames',
    categoryLabel: 'Frames',
    currency: 'coins',
    price: 85,
    description: 'Flickering amber pixel embers animate around your main screen avatar corners.',
    availability: 'Daily Rotation',
    avatarSlot: 'frame',
    cosmeticId: 'flame_crest',
    dailyStock: 25,
    rarity: 'Standard',
  },
  {
    id: 'mkt_frame_cyber_circuit',
    title: 'Circuit Trace Frame (Animated)',
    category: 'frames',
    categoryLabel: 'Frames',
    currency: 'coins',
    price: 90,
    description: 'Animated slate & sky-blue circuit nodes glowing live on your main screen profile.',
    availability: 'Daily Rotation',
    avatarSlot: 'frame',
    cosmeticId: 'cyber_circuit',
    dailyStock: 25,
    rarity: 'Standard',
  },
  {
    id: 'mkt_retro_cap',
    title: 'Retro Arcade Cap',
    category: 'headgear',
    categoryLabel: 'Headgear',
    currency: 'coins',
    price: 45,
    description: 'Two-tone red and cream pixel baseball cap tailored to fit over your animal sprite.',
    availability: 'Daily Rotation',
    avatarSlot: 'headgear',
    cosmeticId: 'retro_cap',
    dailyStock: 30,
    rarity: 'Standard',
  },
  {
    id: 'mkt_pixel_headset',
    title: '8-Bit Study Headset',
    category: 'headgear',
    categoryLabel: 'Headgear',
    currency: 'coins',
    price: 75,
    description: 'Over-ear pixel acoustic headphones crafted for deep work blocks and library sprints.',
    availability: 'Daily Rotation',
    avatarSlot: 'headgear',
    cosmeticId: 'pixel_headset',
    dailyStock: 25,
    rarity: 'Standard',
  },
  {
    id: 'mkt_scholar_beret',
    title: 'Honor Scholar Beret',
    category: 'headgear',
    categoryLabel: 'Headgear',
    currency: 'coins',
    price: 95,
    description: 'Emerald academy beret awarded to disciplined citizens who hit consecutive morning goals.',
    availability: 'Daily Rotation',
    avatarSlot: 'headgear',
    cosmeticId: 'scholar_beret',
    dailyStock: 25,
    rarity: 'Standard',
  },
  {
    id: 'mkt_golden_crown',
    title: 'Dawn Champion Crown',
    category: 'headgear',
    categoryLabel: 'Headgear',
    currency: 'coins',
    price: 180,
    description: 'Gleaming 16-bit royal crown with ruby center pixel for top-tier streak champions.',
    availability: 'Daily Rotation',
    avatarSlot: 'headgear',
    cosmeticId: 'golden_crown',
    dailyStock: 20,
    rarity: 'Standard',
  },
  {
    id: 'mkt_pixel_shades',
    title: '8-Bit Deal Shades',
    category: 'eyewear',
    categoryLabel: 'Eyewear',
    currency: 'coins',
    price: 50,
    description: 'Classic stepped black pixel sunglasses with crisp white glint highlights.',
    availability: 'Daily Rotation',
    avatarSlot: 'eyewear',
    cosmeticId: 'pixel_shades',
    dailyStock: 35,
    rarity: 'Standard',
  },
  {
    id: 'mkt_focus_visor',
    title: 'Tactical Focus Visor',
    category: 'eyewear',
    categoryLabel: 'Eyewear',
    currency: 'coins',
    price: 90,
    description: 'Cobalt-tinted HUD visor signifying uninterrupted focus-lock mode.',
    availability: 'Daily Rotation',
    avatarSlot: 'eyewear',
    cosmeticId: 'focus_visor',
    dailyStock: 25,
    rarity: 'Standard',
  },
  {
    id: 'mkt_crimson_goggles',
    title: 'Sprinter Commute Goggles',
    category: 'eyewear',
    categoryLabel: 'Eyewear',
    currency: 'coins',
    price: 65,
    description: 'Amber-lensed courier goggles built for brisk morning walks with allies.',
    availability: 'Daily Rotation',
    avatarSlot: 'eyewear',
    cosmeticId: 'crimson_goggles',
    dailyStock: 30,
    rarity: 'Standard',
  },
  {
    id: 'mkt_varsity_jacket',
    title: 'Campus Varsity Jacket',
    category: 'outfits',
    categoryLabel: 'Outfits',
    currency: 'coins',
    price: 80,
    description: 'Cobalt and cream pixel letterman jacket with striped cuffs and collar.',
    availability: 'Daily Rotation',
    avatarSlot: 'outfit',
    cosmeticId: 'varsity_jacket',
    dailyStock: 25,
    rarity: 'Standard',
  },
  {
    id: 'mkt_mage_cloak',
    title: 'Midnight Scholar Cloak',
    category: 'outfits',
    categoryLabel: 'Outfits',
    currency: 'coins',
    price: 120,
    description: 'Deep indigo hooded mantle with gold clasp for late-evening focus discipline.',
    availability: 'Daily Rotation',
    avatarSlot: 'outfit',
    cosmeticId: 'mage_cloak',
    dailyStock: 25,
    rarity: 'Standard',
  },
  {
    id: 'mkt_gold_tracksuit',
    title: 'Gold-Trim Tracksuit',
    category: 'outfits',
    categoryLabel: 'Outfits',
    currency: 'coins',
    price: 150,
    description: 'High-visibility emerald and gold athletic jacket earned by morning exercise veterans.',
    availability: 'Daily Rotation',
    avatarSlot: 'outfit',
    cosmeticId: 'gold_tracksuit',
    dailyStock: 20,
    rarity: 'Standard',
  },
  {
    id: 'mkt_cyber_runner',
    title: 'Pace Striker Suit',
    category: 'outfits',
    categoryLabel: 'Outfits',
    currency: 'coins',
    price: 130,
    description: 'Armored dark slate and sky-blue courier vest with shoulder plates.',
    availability: 'Daily Rotation',
    avatarSlot: 'outfit',
    cosmeticId: 'cyber_runner',
    dailyStock: 20,
    rarity: 'Standard',
  },
  {
    id: 'mkt_sunset_skyline',
    title: 'Sunset Rooftop Backdrop',
    category: 'backdrops',
    categoryLabel: 'Backdrops',
    currency: 'coins',
    price: 55,
    description: 'Warm amber pixel dusk gradient behind silhouetted city rooftops.',
    availability: 'Daily Rotation',
    avatarSlot: 'backdrop',
    cosmeticId: 'sunset_skyline',
    dailyStock: 30,
    rarity: 'Standard',
  },
  {
    id: 'mkt_starlight_aura',
    title: 'Midnight Starlight Backdrop',
    category: 'backdrops',
    categoryLabel: 'Backdrops',
    currency: 'coins',
    price: 90,
    description: 'Deep pixel night sky dotted with twinkling 1-pixel golden stars and crescent moon.',
    availability: 'Daily Rotation',
    avatarSlot: 'backdrop',
    cosmeticId: 'starlight_aura',
    dailyStock: 25,
    rarity: 'Standard',
  },
  {
    id: 'mkt_emerald_grove',
    title: 'Pixel Park Trail Backdrop',
    category: 'backdrops',
    categoryLabel: 'Backdrops',
    currency: 'coins',
    price: 60,
    description: 'Crisp sunlit park canopy and pixel trail scenery for co-walk enthusiasts.',
    availability: 'Daily Rotation',
    avatarSlot: 'backdrop',
    cosmeticId: 'emerald_grove',
    dailyStock: 30,
    rarity: 'Standard',
  },
];

export const DAILY_LIMITED_POOL: MarketplaceItem[] = [
  {
    id: 'ltd_frame_golden_shimmer',
    title: 'Golden Dawn Frame (Animated)',
    category: 'frames',
    categoryLabel: 'Frames',
    currency: 'coins',
    price: 140,
    description: 'Animated 24k gold pixel border with sparkling corner glints for your main screen.',
    availability: 'Limited Today',
    avatarSlot: 'frame',
    cosmeticId: 'golden_shimmer',
    isLimitedDaily: true,
    dailyStock: 12,
    rarity: 'Ultra Rare',
  },
  {
    id: 'ltd_frame_sakura_petals',
    title: 'Drifting Sakura Frame (Animated)',
    category: 'frames',
    categoryLabel: 'Frames',
    currency: 'coins',
    price: 105,
    description: 'Animated blossom pink frame with gently drifting corner petals on the main screen.',
    availability: 'Limited Today',
    avatarSlot: 'frame',
    cosmeticId: 'sakura_petals',
    isLimitedDaily: true,
    dailyStock: 15,
    rarity: 'Limited Edition',
  },
  {
    id: 'ltd_frame_aurora_flux',
    title: 'Aurora Prism Frame (Animated)',
    category: 'frames',
    categoryLabel: 'Frames',
    currency: 'coins',
    price: 150,
    description: 'Animated emerald & violet aurora border with twinkling pixel stars on the main screen.',
    availability: 'Limited Today',
    avatarSlot: 'frame',
    cosmeticId: 'aurora_flux',
    isLimitedDaily: true,
    dailyStock: 10,
    rarity: 'Ultra Rare',
  },
  {
    id: 'ltd_halo_ring',
    title: 'Golden Dawn Halo',
    category: 'headgear',
    categoryLabel: 'Headgear',
    currency: 'coins',
    price: 140,
    description: 'Radiant floating 8-bit solar halo reserved for early-riser champions.',
    availability: 'Limited Today',
    avatarSlot: 'headgear',
    cosmeticId: 'halo_ring',
    isLimitedDaily: true,
    dailyStock: 10,
    rarity: 'Ultra Rare',
  },
  {
    id: 'ltd_sakura_flower',
    title: 'Sakura Blossom Clip',
    category: 'headgear',
    categoryLabel: 'Headgear',
    currency: 'coins',
    price: 90,
    description: 'Seasonal cherry-blossom pixel pin tucked cleanly beside your animal ear.',
    availability: 'Limited Today',
    avatarSlot: 'headgear',
    cosmeticId: 'sakura_flower',
    isLimitedDaily: true,
    dailyStock: 18,
    rarity: 'Limited Edition',
  },
  {
    id: 'ltd_wizard_hat',
    title: 'Arcane Focus Hat',
    category: 'headgear',
    categoryLabel: 'Headgear',
    currency: 'coins',
    price: 130,
    description: 'Wide-brimmed midnight wizard hat with golden band and starlight gleam.',
    availability: 'Limited Today',
    avatarSlot: 'headgear',
    cosmeticId: 'wizard_hat',
    isLimitedDaily: true,
    dailyStock: 14,
    rarity: 'Limited Edition',
  },
  {
    id: 'ltd_viking_helm',
    title: 'Nordic Sprint Helm',
    category: 'headgear',
    categoryLabel: 'Headgear',
    currency: 'coins',
    price: 115,
    description: 'Forged slate pixel helmet with twin ivory horns for relentless commuters.',
    availability: 'Limited Today',
    avatarSlot: 'headgear',
    cosmeticId: 'viking_helm',
    isLimitedDaily: true,
    dailyStock: 14,
    rarity: 'Limited Edition',
  },
  {
    id: 'ltd_star_shades',
    title: 'Superstar Pixel Shades',
    category: 'eyewear',
    categoryLabel: 'Eyewear',
    currency: 'coins',
    price: 85,
    description: 'Dazzling golden star-shaped frames worn by punctual co-walk squad leaders.',
    availability: 'Limited Today',
    avatarSlot: 'eyewear',
    cosmeticId: 'star_shades',
    isLimitedDaily: true,
    dailyStock: 18,
    rarity: 'Limited Edition',
  },
  {
    id: 'ltd_monocle_gold',
    title: 'Gilded Scholar Monocle',
    category: 'eyewear',
    categoryLabel: 'Eyewear',
    currency: 'coins',
    price: 100,
    description: 'Brass-rimmed pixel monocle with sky tint and trailing gold chain.',
    availability: 'Limited Today',
    avatarSlot: 'eyewear',
    cosmeticId: 'monocle_gold',
    isLimitedDaily: true,
    dailyStock: 15,
    rarity: 'Limited Edition',
  },
  {
    id: 'ltd_bamboo_gi',
    title: 'Bamboo Dojo Gi',
    category: 'outfits',
    categoryLabel: 'Outfits',
    currency: 'coins',
    price: 110,
    description: 'Crisp martial training uniform bound with a master emerald sash.',
    availability: 'Limited Today',
    avatarSlot: 'outfit',
    cosmeticId: 'bamboo_gi',
    isLimitedDaily: true,
    dailyStock: 15,
    rarity: 'Limited Edition',
  },
  {
    id: 'ltd_royal_cape',
    title: 'Crimson Dawn Mantle',
    category: 'outfits',
    categoryLabel: 'Outfits',
    currency: 'coins',
    price: 160,
    description: 'Plush scarlet royal cape with ivory trim and golden shoulder clasps.',
    availability: 'Limited Today',
    avatarSlot: 'outfit',
    cosmeticId: 'royal_cape',
    isLimitedDaily: true,
    dailyStock: 10,
    rarity: 'Ultra Rare',
  },
  {
    id: 'ltd_aurora_night',
    title: 'Aurora Borealis Sky',
    category: 'backdrops',
    categoryLabel: 'Backdrops',
    currency: 'coins',
    price: 135,
    description: 'Northern emerald and violet pixel ribbons dancing above a pine ridge.',
    availability: 'Limited Today',
    avatarSlot: 'backdrop',
    cosmeticId: 'aurora_night',
    isLimitedDaily: true,
    dailyStock: 14,
    rarity: 'Ultra Rare',
  },
  {
    id: 'ltd_sakura_bloom',
    title: 'Sakura Breeze Park',
    category: 'backdrops',
    categoryLabel: 'Backdrops',
    currency: 'coins',
    price: 95,
    description: 'Pastel morning sky framed by blooming sakura boughs and drifting petals.',
    availability: 'Limited Today',
    avatarSlot: 'backdrop',
    cosmeticId: 'sakura_bloom',
    isLimitedDaily: true,
    dailyStock: 16,
    rarity: 'Limited Edition',
  },
];

export const AVATAR_MARKETPLACE_ITEMS: MarketplaceItem[] = [
  ...DAILY_LIMITED_POOL,
  ...STANDARD_MARKETPLACE_ITEMS,
];

function hashStringSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = hashStringSeed(seedStr) || 1;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export interface DailyMarketplaceSelection {
  dateKey: string;
  limitedItems: MarketplaceItem[];
  standardItems: MarketplaceItem[];
  allTodayItems: MarketplaceItem[];
}

export function getDailyMarketplaceSelection(dateKey: string): DailyMarketplaceSelection {
  const shuffledLimited = seededShuffle(DAILY_LIMITED_POOL, `${dateKey}-limited`);
  // Guarantee at least 2 limited frames + varied categories across 6 limited slots
  const pickedLimited: MarketplaceItem[] = [];
  const limitedFrames = shuffledLimited.filter((i) => i.category === 'frames').slice(0, 2);
  pickedLimited.push(...limitedFrames);

  const usedCategories = new Set<string>(pickedLimited.map((i) => i.category));
  for (const item of shuffledLimited) {
    if (pickedLimited.length >= 6) break;
    if (!usedCategories.has(item.category) && !pickedLimited.some((p) => p.id === item.id)) {
      pickedLimited.push(item);
      usedCategories.add(item.category);
    }
  }
  for (const item of shuffledLimited) {
    if (pickedLimited.length >= 6) break;
    if (!pickedLimited.some((p) => p.id === item.id)) {
      pickedLimited.push(item);
    }
  }

  const shuffledStandard = seededShuffle(STANDARD_MARKETPLACE_ITEMS, `${dateKey}-standard`);
  // Guarantee at least 2 animated standard frames appear in today's rotation
  const standardFrames = shuffledStandard.filter((i) => i.category === 'frames').slice(0, 2);
  const pickedStandard: MarketplaceItem[] = [...standardFrames];
  for (const item of shuffledStandard) {
    if (pickedStandard.length >= 10) break;
    if (!pickedStandard.some((p) => p.id === item.id)) {
      pickedStandard.push(item);
    }
  }

  const standardItems = pickedStandard.map((item, idx) => {
    // Top 3 daily rotating standard items receive a Daily Deal markdown
    if (idx < 3) {
      const discounted = Math.max(15, Math.round((item.price * 0.8) / 5) * 5);
      if (discounted < item.price) {
        return {
          ...item,
          originalPrice: item.price,
          price: discounted,
          rarity: 'Daily Deal' as const,
          availability: 'Today Only Deal',
        };
      }
    }
    return item;
  });

  return {
    dateKey,
    limitedItems: pickedLimited,
    standardItems,
    allTodayItems: [...pickedLimited, ...standardItems],
  };
}

export function makeCosmeticKey(slot: AvatarSlot, id: string): string {
  return `${slot}:${id}`;
}
