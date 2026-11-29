import React from 'react';
import { HelpCircle, Play, Settings } from 'lucide-react';

interface HomeOverlayProps {
  onPlay: () => void;
  onOpenSettings: () => void;
  onOpenRules: () => void;
}

export const HomeOverlay: React.FC<HomeOverlayProps> = ({
  onPlay,
  onOpenSettings,
  onOpenRules,
}) => {
  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col items-center justify-between pt-20 pb-8 sm:pt-24 sm:pb-12">
      {/* Bespoke Inline SVG Title Lockup */}
      <div className="flex flex-col items-center px-4 text-center">
        <svg
          className="h-24 w-auto max-w-[92vw] drop-shadow-[0_6px_16px_rgba(15,23,42,0.45)] sm:h-32"
          viewBox="0 0 540 150"
          fill="none"
        >
          <defs>
            <linearGradient id="titleGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="55%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#EA580C" />
            </linearGradient>
          </defs>
          <text
            x="270"
            y="66"
            textAnchor="middle"
            fontFamily="Outfit, sans-serif"
            fontWeight="900"
            fontSize="54"
            letterSpacing="2"
            stroke="#0F172A"
            strokeWidth="10"
            paintOrder="stroke"
            fill="url(#titleGrad)"
          >
            CHOR POLICE
          </text>
          <rect x="175" y="84" width="190" height="44" rx="12" fill="#E11D48" stroke="#0F172A" strokeWidth="5" />
          <text
            x="270"
            y="116"
            textAnchor="middle"
            fontFamily="Outfit, sans-serif"
            fontWeight="900"
            fontSize="28"
            letterSpacing="6"
            fill="#FFFFFF"
          >
            RUN
          </text>
        </svg>
      </div>

      {/* Home Screen has ONLY 3 buttons: Left SETTINGS, Center BIG PLAY, Right RULES (?) */}
      <div className="pointer-events-auto flex items-center justify-center gap-6 px-4 sm:gap-10">
        {/* Left: SETTINGS Button */}
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Settings"
          className="flex h-16 w-16 cursor-pointer items-center justify-center rounded-2xl border-2 border-slate-900 bg-white text-slate-900 shadow-[0_6px_0_#0f172a] transition-transform active:translate-y-1 active:shadow-[0_2px_0_#0f172a] hover:bg-amber-50 sm:h-18 sm:w-18"
        >
          <Settings className="h-8 w-8 stroke-[2.4]" />
        </button>

        {/* Center: BIG PLAY Button */}
        <button
          type="button"
          onClick={onPlay}
          aria-label="Play"
          className="flex h-24 w-44 cursor-pointer items-center justify-center gap-2.5 rounded-3xl border-4 border-slate-900 bg-gradient-to-b from-emerald-400 to-emerald-600 font-display text-3xl font-black tracking-wider text-white shadow-[0_8px_0_#0f172a] transition-transform active:translate-y-1.5 active:shadow-[0_2px_0_#0f172a] hover:from-emerald-300 hover:to-emerald-500 sm:h-26 sm:w-52 sm:text-4xl"
        >
          <Play className="h-9 w-9 fill-white stroke-white" />
          <span>PLAY</span>
        </button>

        {/* Right: RULES (?) Button */}
        <button
          type="button"
          onClick={onOpenRules}
          aria-label="Rules"
          className="flex h-16 w-16 cursor-pointer items-center justify-center rounded-2xl border-2 border-slate-900 bg-white text-slate-900 shadow-[0_6px_0_#0f172a] transition-transform active:translate-y-1 active:shadow-[0_2px_0_#0f172a] hover:bg-amber-50 sm:h-18 sm:w-18"
        >
          <HelpCircle className="h-8 w-8 stroke-[2.4]" />
        </button>
      </div>
    </div>
  );
};
