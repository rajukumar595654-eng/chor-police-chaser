import React from 'react';
import { ArrowDown, ArrowLeftRight, ArrowUp, X } from 'lucide-react';

interface RulesModalProps {
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ onClose }) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.72)' }}
    >
      <div className="w-full max-w-md rounded-3xl border-4 border-slate-900 bg-amber-50 p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-2xl font-black text-slate-900">?</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Rules"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-2 border-slate-900 bg-white text-slate-900 hover:bg-rose-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* ONLY ICONS, NO LONG TEXT */}
        <div className="grid grid-cols-2 gap-3.5">
          {/* Swipe Up = Jump */}
          <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-slate-900/15 bg-white p-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-100 text-sky-600">
              <ArrowUp className="h-7 w-7 stroke-[2.8]" />
            </div>
            <span className="font-display text-sm font-extrabold text-slate-800">JUMP</span>
          </div>

          {/* Swipe Down = Slide */}
          <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-slate-900/15 bg-white p-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
              <ArrowDown className="h-7 w-7 stroke-[2.8]" />
            </div>
            <span className="font-display text-sm font-extrabold text-slate-800">SLIDE</span>
          </div>

          {/* Swipe Left/Right = Lane */}
          <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-slate-900/15 bg-white p-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
              <ArrowLeftRight className="h-7 w-7 stroke-[2.8]" />
            </div>
            <span className="font-display text-sm font-extrabold text-slate-800">LANE</span>
          </div>

          {/* Football -> Hit Chor */}
          <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-slate-900/15 bg-white p-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-100">
              <svg className="h-8 w-8" viewBox="0 0 32 32" fill="none">
                <circle cx="16" cy="16" r="12" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.2" />
                <polygon points="16,9 21,13 19,19 13,19 11,13" fill="#0F172A" />
                <path d="M16 4V9M26 11L21 13M23 24L19 19M9 24L13 19M6 11L11 13" stroke="#0F172A" strokeWidth="2" />
              </svg>
            </div>
            <span className="font-display text-sm font-extrabold text-slate-800">HIT CHOR</span>
          </div>

          {/* 2 Hits (5s) = Catch */}
          <div className="col-span-2 flex items-center justify-center gap-4 rounded-2xl border-2 border-slate-900/15 bg-white p-4">
            <div className="flex items-center gap-1.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-500 font-display text-base font-black text-white">
                2×
              </span>
              <span className="font-mono-num text-sm font-bold text-slate-600">(5s)</span>
            </div>
            <span className="text-lg font-black text-slate-400">→</span>
            <div className="flex items-center gap-2">
              <svg className="h-9 w-9" viewBox="0 0 32 32" fill="none">
                <circle cx="11" cy="18" r="6" stroke="#0F172A" strokeWidth="2.8" />
                <circle cx="23" cy="18" r="6" stroke="#0F172A" strokeWidth="2.8" />
                <path d="M15 13L19 13" stroke="#0F172A" strokeWidth="2.8" strokeLinecap="round" />
              </svg>
              <span className="font-display text-base font-black text-emerald-600">CATCH!</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
