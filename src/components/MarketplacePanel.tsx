import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Dumbbell,
  Eye,
  Flame,
  Gift,
  Palette,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Ticket,
} from 'lucide-react';
import type {
  AvatarConfig,
  AvatarSlot,
  FriendContact,
  MarketplaceCategory,
  MarketplaceItem,
  MarketplaceOrder,
} from '../types/civic';
import {
  getDailyMarketplaceSelection,
  makeCosmeticKey,
} from '../utils/avatarData';
import { CurrencyIcon } from './CurrencyIcon';
import { PixelAvatar, PixelCosmeticPreview } from './PixelAvatar';

interface MarketplacePanelProps {
  coins: number;
  friends: FriendContact[];
  orders: MarketplaceOrder[];
  avatar: AvatarConfig;
  unlockedCosmetics: string[];
  dateKey: string;
  secondsUntilReset: number;
  dailyPurchaseCounts: Record<string, number>;
  initialCategory?: 'all' | MarketplaceCategory;
  onPurchaseItem: (item: MarketplaceItem, recipient: string) => void;
  onEquipCosmetic: (slot: AvatarSlot, cosmeticId: string) => void;
  onOpenAvatarStudio: () => void;
  onOpenFreeWorkout?: () => void;
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(
    2,
    '0'
  )}`;
}

export const MarketplacePanel: React.FC<MarketplacePanelProps> = ({
  coins,
  friends,
  orders,
  avatar,
  unlockedCosmetics,
  dateKey,
  secondsUntilReset,
  dailyPurchaseCounts,
  initialCategory = 'all',
  onPurchaseItem,
  onEquipCosmetic,
  onOpenAvatarStudio,
  onOpenFreeWorkout,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | MarketplaceCategory>(initialCategory);
  const [rotationFilter, setRotationFilter] = useState<'all' | 'limited' | 'standard'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState<MarketplaceItem | null>(null);
  const [previewItem, setPreviewItem] = useState<MarketplaceItem | null>(null);
  const [recipientMode, setRecipientMode] = useState<'self' | string>('self');
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const [lastOrderBanner, setLastOrderBanner] = useState<string | null>(null);

  useEffect(() => {
    setCategoryFilter(initialCategory);
  }, [initialCategory]);

  const dailySelection = useMemo(() => getDailyMarketplaceSelection(dateKey), [dateKey]);

  const getRemainingStock = (item: MarketplaceItem): number | null => {
    if (typeof item.dailyStock !== 'number') return null;
    const boughtToday = dailyPurchaseCounts[item.id] ?? 0;
    return Math.max(0, item.dailyStock - boughtToday);
  };

  const matchesFilters = (item: MarketplaceItem) => {
    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.categoryLabel.toLowerCase().includes(q)
    );
  };

  const filteredLimitedItems = useMemo(() => {
    if (rotationFilter === 'standard') return [];
    return dailySelection.limitedItems.filter(matchesFilters);
  }, [categoryFilter, dailySelection.limitedItems, rotationFilter, searchQuery]);

  const filteredStandardItems = useMemo(() => {
    if (rotationFilter === 'limited') return [];
    return dailySelection.standardItems.filter(matchesFilters);
  }, [categoryFilter, dailySelection.standardItems, rotationFilter, searchQuery]);

  const previewAvatarConfig = useMemo<AvatarConfig>(() => {
    if (!previewItem) return avatar;
    return {
      ...avatar,
      [previewItem.avatarSlot]: previewItem.cosmeticId,
    };
  }, [avatar, previewItem]);

  const handleConfirmPurchase = () => {
    if (!selectedItem) return;
    const remaining = getRemainingStock(selectedItem);
    if (remaining !== null && remaining <= 0) return;

    const recipient = recipientMode === 'self' ? 'Your Account' : recipientMode;
    onPurchaseItem(selectedItem, recipient);
    setLastOrderBanner(
      recipientMode === 'self'
        ? `Unlocked & equipped "${selectedItem.title}" on your Pixel Avatar (-${selectedItem.price} coins).`
        : `Gifted "${selectedItem.title}" voucher to ${recipient} (-${selectedItem.price} coins).`
    );
    setSelectedItem(null);
    setPreviewItem(null);
    setRecipientMode('self');
  };

  const canAfford = (item: MarketplaceItem) => coins >= item.price;

  const isUnlocked = (item: MarketplaceItem) =>
    unlockedCosmetics.includes(makeCosmeticKey(item.avatarSlot, item.cosmeticId));

  const isEquipped = (item: MarketplaceItem) =>
    avatar[item.avatarSlot] === item.cosmeticId;

  const handleCopyVoucher = (order: MarketplaceOrder) => {
    void navigator.clipboard?.writeText(order.voucherCode);
    setCopiedOrderId(order.id);
    window.setTimeout(() => setCopiedOrderId(null), 2000);
  };

  const renderPrizeCard = (item: MarketplaceItem) => {
    const unlocked = isUnlocked(item);
    const equipped = isEquipped(item);
    const affordable = canAfford(item);
    const remainingStock = getRemainingStock(item);
    const soldOut = remainingStock !== null && remainingStock <= 0;
    const deficit = Math.max(0, item.price - coins);

    return (
      <article
        key={item.id}
        className={`group bg-white border-2 rounded-xl overflow-hidden flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5 ${
          item.isLimitedDaily
            ? soldOut && !unlocked
              ? 'border-slate-300 opacity-85'
              : 'border-amber-500'
            : 'border-slate-200'
        }`}
      >
        <div>
          <div className="aspect-[4/3] w-full bg-slate-100 border-b-2 border-slate-200 p-4 flex items-center justify-center relative">
            <div className="w-36 h-36">
              <PixelCosmeticPreview
                slot={item.avatarSlot}
                cosmeticId={item.cosmeticId}
                baseAvatar={avatar}
                size={144}
              />
            </div>

            {remainingStock !== null && (
              <span
                className={`absolute top-2.5 left-2.5 px-2 py-0.5 border text-[11px] font-mono font-bold tabular-nums ${
                  soldOut
                    ? 'border-slate-400 bg-slate-200 text-slate-700'
                    : item.isLimitedDaily
                      ? 'border-amber-600 bg-amber-50 text-amber-900'
                      : 'border-slate-300 bg-white/95 text-slate-700'
                }`}
              >
                {soldOut ? 'Sold Out Today' : `${remainingStock} of ${item.dailyStock} left`}
              </span>
            )}

            {!item.isLimitedDaily && item.originalPrice && (
              <span className="absolute top-2.5 right-2.5 px-2 py-0.5 border border-emerald-600 bg-emerald-50 text-emerald-800 text-[11px] font-mono font-bold">
                Daily Deal
              </span>
            )}

            <button
              type="button"
              onClick={() => setPreviewItem(item)}
              className="absolute bottom-2.5 right-2.5 px-2.5 py-1 border-2 border-slate-900 bg-white/95 text-slate-900 text-[11px] font-bold hover:bg-blue-50 flex items-center gap-1"
            >
              <Eye className="w-3 h-3" />
              <span>Preview</span>
            </button>
          </div>

          <div className="p-5 space-y-2">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>{item.categoryLabel}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  item.isLimitedDaily
                    ? 'font-semibold text-amber-700'
                    : item.originalPrice
                      ? 'font-semibold text-emerald-700'
                      : ''
                }
              >
                {unlocked ? 'Owned' : item.rarity && item.rarity !== 'Standard' ? item.rarity : item.availability}
              </span>
            </div>
            <h3 className="text-base font-display font-bold text-slate-900 leading-snug">
              {item.title}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
          </div>
        </div>

        <div className="px-5 pb-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] text-slate-500 block">
              {unlocked ? 'Wardrobe' : item.isLimitedDaily ? 'Limited Price' : 'Prize Cost'}
            </span>
            <div className="flex items-center gap-1.5 mt-0.5">
              {!unlocked && <CurrencyIcon size={18} />}
              <span
                className={`text-sm font-mono font-bold tabular-nums ${
                  unlocked ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {unlocked
                  ? equipped
                    ? 'Equipped'
                    : 'Unlocked'
                  : `${item.price} coins`}
              </span>
              {!unlocked && item.originalPrice && (
                <span className="text-[11px] font-mono tabular-nums text-slate-400 line-through">
                  {item.originalPrice}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {unlocked ? (
              <>
                <button
                  type="button"
                  onClick={() => onEquipCosmetic(item.avatarSlot, item.cosmeticId)}
                  className={`min-h-[40px] px-3.5 py-2 border-2 text-xs font-bold transition-colors whitespace-nowrap ${
                    equipped
                      ? 'border-blue-700 bg-blue-600 text-white'
                      : 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  {equipped ? 'Equipped' : 'Equip'}
                </button>
                {friends.length > 0 && (
                  <button
                    type="button"
                    disabled={!affordable || soldOut}
                    onClick={() => {
                      setSelectedItem(item);
                      setRecipientMode(friends[0].name);
                    }}
                    title={soldOut ? 'Daily stock sold out' : 'Gift voucher to a friend'}
                    className="min-h-[40px] px-2.5 py-2 border-2 border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 text-xs font-bold flex items-center gap-1"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>Gift</span>
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                disabled={!affordable || soldOut}
                onClick={() => {
                  setSelectedItem(item);
                  setRecipientMode('self');
                }}
                className={`min-h-[40px] px-4 py-2 border-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  soldOut
                    ? 'border-slate-200 bg-slate-100 text-slate-500 cursor-not-allowed'
                    : affordable
                      ? 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
                      : 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                }`}
              >
                {soldOut
                  ? 'Sold Out'
                  : affordable
                    ? 'Unlock'
                    : `Need ${deficit} coins`}
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  const hasAnyMatches = filteredLimitedItems.length > 0 || filteredStandardItems.length > 0;

  return (
    <section aria-labelledby="marketplace-heading" className="space-y-6">
      {/* Header, Avatar Dressing Room & Wallet Strip */}
      <div className="bg-white border-2 border-slate-200 rounded-xl p-6 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Live Avatar Dressing Room */}
          <div className="lg:col-span-5 flex items-center gap-4 p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <PixelAvatar
              config={previewAvatarConfig}
              size={88}
              label={previewItem ? `Previewing ${previewItem.title}` : 'Your Pixel Avatar'}
              className="shadow-[2px_2px_0px_rgba(15,23,42,0.2)]"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-xs font-semibold text-blue-700">
                {previewItem ? `Previewing: ${previewItem.title}` : 'Avatar Dressing Room'}
              </p>
              <p className="text-xs text-slate-600 leading-snug">
                {previewItem
                  ? 'Click Unlock to equip this item on your animal avatar.'
                  : 'Stock rotates daily with limited-edition cosmetics and daily deals.'}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {previewItem && (
                  <button
                    type="button"
                    onClick={() => setPreviewItem(null)}
                    className="px-2.5 py-1 text-xs font-semibold border border-slate-300 bg-white text-slate-700 hover:border-slate-900"
                  >
                    Reset Preview
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenAvatarStudio}
                  className="px-3 py-1.5 text-xs font-semibold border border-slate-900 bg-slate-900 text-white hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span>Customize Avatar</span>
                </button>
              </div>
            </div>
          </div>

          {/* Store Title, Daily Reset Timer & Balance */}
          <div className="lg:col-span-7 flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 max-w-md">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-500 tabular-nums">
                <span className="font-semibold text-amber-700 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Daily Rotation · {dateKey}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>Resets in {formatCountdown(secondsUntilReset)}</span>
              </div>
              <h2 id="marketplace-heading" className="text-2xl font-display font-bold text-slate-900">
                Daily Avatar Prize Marketplace
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Daily rotation with boosted stock, animated main-screen frames, limited prizes, and markdown deals.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs flex items-center gap-3">
                <CurrencyIcon size={28} />
                <div>
                  <span className="text-slate-500 block">Dawn Coins</span>
                  <span className="text-lg font-mono font-bold tabular-nums text-amber-700">
                    {coins} coins
                  </span>
                </div>
              </div>
              {onOpenFreeWorkout && (
                <button
                  type="button"
                  onClick={onOpenFreeWorkout}
                  className="min-h-[48px] px-3.5 py-2 border-2 border-emerald-700 bg-emerald-600 text-white hover:bg-emerald-700 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Dumbbell className="w-4 h-4" />
                  <span>Earn Coins</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'all', label: 'All Slots' },
                  { id: 'frames', label: 'Frames' },
                  { id: 'headgear', label: 'Headgear' },
                  { id: 'eyewear', label: 'Eyewear' },
                  { id: 'outfits', label: 'Outfits' },
                  { id: 'backdrops', label: 'Backdrops' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    categoryFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'all', label: "Today's All" },
                  { id: 'limited', label: 'Limited Today' },
                  { id: 'standard', label: 'Daily Deals' },
                ] as const
              ).map((tier) => (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setRotationFilter(tier.id)}
                  className={`px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    rotationFilter === tier.id
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {tier.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-end min-w-[200px]">
            <div className="relative w-full sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search today's prizes..."
                aria-label="Search marketplace items"
                className="w-full h-10 pl-9 pr-3 border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
        </div>

        {lastOrderBanner && (
          <div className="p-3 border-2 border-emerald-600 bg-emerald-50 text-emerald-900 text-xs flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-medium">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>{lastOrderBanner}</span>
            </span>
            <button
              type="button"
              onClick={() => setLastOrderBanner(null)}
              className="font-bold underline whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Inline Redemption Confirmation Module */}
      {selectedItem && (
        <div className="bg-white border-2 border-blue-600 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <PixelAvatar
                config={{ ...avatar, [selectedItem.avatarSlot]: selectedItem.cosmeticId }}
                size={68}
                label={selectedItem.title}
              />
              <div className="space-y-1">
                <p className="text-xs font-bold text-blue-700">
                  Confirm {selectedItem.isLimitedDaily ? 'Limited Daily Prize' : 'Avatar Prize'} Redemption
                </p>
                <h3 className="text-lg font-display font-bold text-slate-900">{selectedItem.title}</h3>
                <p className="text-xs text-slate-600">{selectedItem.description}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 font-mono font-bold text-lg tabular-nums text-slate-900">
              <CurrencyIcon size={24} />
              <span>{selectedItem.price} coins</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
            <div>
              <label htmlFor="mkt-recipient" className="block text-xs font-bold text-slate-700 mb-1.5">
                Unlock Target
              </label>
              <select
                id="mkt-recipient"
                value={recipientMode}
                onChange={(e) => setRecipientMode(e.target.value)}
                className="w-full h-10 px-3 border-2 border-slate-300 bg-white text-xs text-slate-900"
              >
                <option value="self">Your Avatar Wardrobe (Unlock &amp; Equip)</option>
                {friends.map((fr) => (
                  <option key={fr.id} value={fr.name}>
                    Gift Voucher to {fr.name} ({fr.relation})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedItem(null);
                  setRecipientMode('self');
                }}
                className="min-h-[40px] px-4 py-2 border-2 border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  !canAfford(selectedItem) ||
                  ((getRemainingStock(selectedItem) ?? 1) <= 0)
                }
                onClick={handleConfirmPurchase}
                className="min-h-[40px] px-5 py-2 border-2 border-slate-900 bg-blue-600 text-white text-xs font-bold hover:bg-blue-500 disabled:opacity-45 flex items-center gap-1.5"
              >
                {recipientMode === 'self' ? <ShoppingBag className="w-3.5 h-3.5" /> : <Gift className="w-3.5 h-3.5" />}
                <span>
                  {recipientMode === 'self' ? 'Unlock & Equip' : `Send Gift to ${recipientMode}`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Daily Rotating Prize Showcase */}
      {!hasAnyMatches ? (
        <div className="bg-white border-2 border-slate-200 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-bold text-slate-900">No prizes in today&apos;s rotation match your filter</p>
          <p className="text-xs text-slate-500">Clear your search or switch filters to see all of today&apos;s rotating items.</p>
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('all');
              setRotationFilter('all');
              setSearchQuery('');
            }}
            className="mt-2 px-4 py-2 border-2 border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {filteredLimitedItems.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Flame className="w-4 h-4 text-amber-600" />
                  <h3 className="text-base font-display font-bold text-slate-900">
                    Today&apos;s Limited Prizes
                  </h3>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  Capped daily stock · Rotates at midnight ({formatCountdown(secondsUntilReset)})
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                {filteredLimitedItems.map((item) => renderPrizeCard(item))}
              </div>
            </div>
          )}

          {filteredStandardItems.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-600" />
                  <h3 className="text-base font-display font-bold text-slate-900">
                    Today&apos;s Rotating Wardrobe &amp; Deals
                  </h3>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {filteredStandardItems.length} featured today
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredStandardItems.map((item) => renderPrizeCard(item))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Redeemed Inventory & Vouchers */}
      <div className="bg-white border-2 border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Ticket className="w-4 h-4 text-blue-600" />
            <h3 className="text-base font-display font-bold text-slate-900">
              Unlocked Cosmetics &amp; Gift Vouchers
            </h3>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {orders.length} redeemed
          </span>
        </div>

        {orders.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500 space-y-1">
            <ShieldCheck className="w-5 h-5 mx-auto text-slate-400" />
            <p>No avatar prizes unlocked yet. Earn Dawn Coins from morning workouts and walks to customize your sprite.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {orders.map((order) => (
              <div
                key={order.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 truncate">{order.title}</p>
                  <p className="text-slate-500">
                    For {order.recipient} · {order.purchasedAt} ·{' '}
                    <span className="font-mono">-{order.pricePaid} coins</span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2.5 py-1 border border-slate-300 bg-slate-100 font-mono text-slate-800">
                    {order.voucherCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyVoucher(order)}
                    className="px-2.5 py-1 border-2 border-slate-300 text-slate-700 hover:bg-slate-50 flex items-center gap-1"
                  >
                    {copiedOrderId === order.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
