import React from 'react';
import { HudSnapshot, InventoryCounts } from '../types/game';

interface TopHudProps {
  inventory: InventoryCounts;
  hud: HudSnapshot;
}

export const TopHud: React.FC<TopHudProps> = ({ inventory, hud }) => {
  const isPlaying = hud.phase === 'playing';

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col items-center px-3 pt-2.5 sm:px-6 sm:pt-3">
      {/* Always-Visible Top Bar */}
      <div
        className="flex w-full max-w-4xl items-center justify-between gap-2 rounded-2xl border border-amber-900/20 px-3 py-2 shadow-lg sm:px-5"
        style={{ backgroundColor: 'rgba(15, 23, 42, 0.84)' }}
      >
        {/* Left & Center: Gift, Coin, Diamond Heera, Mango, Star */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
          {/* Gift */}
          <div className="flex items-center gap-1.5">
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none">
              <rect x="3" y="9" width="18" height="12" rx="2" fill="#EC4899" />
              <rect x="2" y="6" width="20" height="4" rx="1.5" fill="#F472B6" />
              <rect x="10.5" y="6" width="3" height="15" fill="#FACC15" />
              <path d="M12 6C10.5 3 7 3 7 5.5C7 6.5 9.5 6 12 6ZM12 6C13.5 3 17 3 17 5.5C17 6.5 14.5 6 12 6Z" fill="#FDE047" />
            </svg>
            <span className="font-mono-num text-sm font-bold text-white sm:text-base">
              {inventory.gift}
            </span>
          </div>

          {/* Coin */}
          <div className="flex items-center gap-1.5">
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="9.5" fill="#FACC15" stroke="#B45309" strokeWidth="1.5" />
              <circle cx="12" cy="12" r="6" fill="#FDE047" />
              <path d="M12 8.5L13 10.8L15.5 11.1L13.7 12.8L14.2 15.2L12 14L9.8 15.2L10.3 12.8L8.5 11.1L11 10.8Z" fill="#B45309" />
            </svg>
            <span className="font-mono-num text-sm font-bold text-amber-200 sm:text-base">
              {inventory.coin}
            </span>
          </div>

          {/* Diamond (Heera) */}
          <div className="flex items-center gap-1.5">
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none">
              <polygon points="12,2 21,9 12,22 3,9" fill="#38BDF8" />
              <polygon points="12,2 17,9 12,22 7,9" fill="#7DD3FC" />
              <polygon points="3,9 21,9 17,4.5 7,4.5" fill="#BAE6FD" opacity="0.65" />
            </svg>
            <span className="font-mono-num text-sm font-bold text-sky-200 sm:text-base">
              {inventory.diamond}
            </span>
          </div>

          {/* Mango */}
          <div className="flex items-center gap-1.5">
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none">
              <path
                d="M14.5 4.5C18.5 4.5 20.5 8 19.2 13C17.9 18 13.5 21 9.5 20.5C5.5 20 4.5 16.5 6.2 12.8C7.8 9.2 10.8 4.5 14.5 4.5Z"
                fill="#F59E0B"
              />
              <path d="M14.5 4.5C15.5 2.5 18 2 19.5 3.5C18 5 16 5.2 14.5 4.5Z" fill="#16A34A" />
            </svg>
            <span className="font-mono-num text-sm font-bold text-orange-200 sm:text-base">
              {inventory.mango}
            </span>
          </div>

          {/* Star */}
          <div className="flex items-center gap-1.5">
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2.5L14.9 8.4L21.4 9.3L16.7 13.9L17.8 20.4L12 17.3L6.2 20.4L7.3 13.9L2.6 9.3L9.1 8.4L12 2.5Z"
                fill="#FDE047"
                stroke="#CA8A04"
                strokeWidth="1.2"
              />
            </svg>
            <span className="font-mono-num text-sm font-bold text-yellow-200 sm:text-base">
              {inventory.star}
            </span>
          </div>
        </div>

        {/* Right: Distance to Chor */}
        <div className="flex shrink-0 items-center gap-2 border-l border-white/15 pl-3 sm:pl-4">
          <svg className="h-5 w-5 shrink-0 text-rose-400" viewBox="0 0 24 24" fill="none">
            <circle cx="13" cy="5" r="2.2" fill="#F43F5E" />
            <path
              d="M9.5 10.5L13 8.5L16.5 11.5L19 10M13 8.5L11.5 14L8.5 19M11.5 14L15 16.5L14.5 21"
              stroke="#F43F5E"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="font-mono-num text-base font-extrabold tracking-tight text-white sm:text-lg">
            {hud.distanceToChor}m
          </span>
        </div>
      </div>

      {/* Gameplay-only compact non-interactive weapon & stagger readout */}
      {isPlaying && (
        <div className="mt-2 flex items-center gap-3">
          <div
            className="rounded-lg border border-white/15 px-3 py-1 text-xs font-semibold tracking-wide text-amber-200 shadow-md"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.78)' }}
          >
            {hud.nextWeaponMeters > 0 ? (
              <span className="font-mono-num">Next Weapon in {hud.nextWeaponMeters}m</span>
            ) : (
              <span className="text-emerald-300">Weapon Ahead!</span>
            )}
          </div>

          {hud.chorHits === 1 && hud.chorStaggerRemaining > 0 && (
            <div
              className="rounded-lg border border-rose-400/50 px-3 py-1 text-xs font-bold text-rose-200 shadow-md"
              style={{ backgroundColor: 'rgba(153, 27, 27, 0.88)' }}
            >
              <span className="font-mono-num">HIT 1/2 · {hud.chorStaggerRemaining.toFixed(1)}s</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
