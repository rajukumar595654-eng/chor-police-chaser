import React from 'react';
import { Home, RotateCcw, Trophy } from 'lucide-react';
import { InventoryCounts } from '../types/game';

interface EndScreenModalProps {
  won: boolean;
  catchReason: 'proximity' | 'double_hit' | null;
  runMeters: number;
  runLoot: InventoryCounts;
  onReplay: () => void;
  onHome: () => void;
}

export const EndScreenModal: React.FC<EndScreenModalProps> = ({
  won,
  catchReason,
  runMeters,
  runLoot,
  onReplay,
  onHome,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.72)' }}
    >
      <div className="w-full max-w-md rounded-3xl border-4 border-slate-900 bg-amber-50 p-6 text-center shadow-2xl">
        <div
          className={`mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-slate-900 ${
            won ? 'bg-emerald-400 text-slate-900' : 'bg-rose-500 text-white'
          }`}
        >
          <Trophy className="h-9 w-9" />
        </div>

        <h2 className="font-display text-3xl font-black tracking-tight text-slate-900">
          {won ? 'Chor Pakda Gaya!' : 'Chor Bhaag Gaya!'}
        </h2>
        {won && catchReason === 'double_hit' && (
          <p className="mt-1.5 font-display text-base font-extrabold text-emerald-700">
            2 Hits! Chor Gir Gaya!
          </p>
        )}
        <p className="mt-1 font-mono-num text-sm font-bold text-slate-600">
          {runMeters}m
        </p>

        {/* Loot Summary */}
        <div className="my-5 grid grid-cols-5 gap-2 rounded-2xl border-2 border-slate-900/15 bg-white p-3">
          <div className="flex flex-col items-center">
            <span className="text-xs font-bold text-pink-600">Gift</span>
            <span className="font-mono-num text-base font-black text-slate-900">+{runLoot.gift}</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-xs font-bold text-amber-600">Coin</span>
            <span className="font-mono-num text-base font-black text-slate-900">+{runLoot.coin}</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-xs font-bold text-sky-600">Heera</span>
            <span className="font-mono-num text-base font-black text-slate-900">+{runLoot.diamond}</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-xs font-bold text-orange-600">Mango</span>
            <span className="font-mono-num text-base font-black text-slate-900">+{runLoot.mango}</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-xs font-bold text-yellow-600">Star</span>
            <span className="font-mono-num text-base font-black text-slate-900">+{runLoot.star}</span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={onHome}
            aria-label="Home"
            className="flex h-14 w-16 cursor-pointer items-center justify-center rounded-2xl border-2 border-slate-900 bg-white text-slate-900 shadow-[0_5px_0_#0f172a] transition-transform active:translate-y-1 active:shadow-[0_1px_0_#0f172a] hover:bg-slate-100"
          >
            <Home className="h-6 w-6" />
          </button>

          <button
            type="button"
            onClick={onReplay}
            className="flex h-14 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-slate-900 bg-emerald-500 font-display text-xl font-black text-white shadow-[0_5px_0_#0f172a] transition-transform active:translate-y-1 active:shadow-[0_1px_0_#0f172a] hover:bg-emerald-400"
          >
            <RotateCcw className="h-5 w-5 stroke-[2.5]" />
            <span>PLAY AGAIN</span>
          </button>
        </div>
      </div>
    </div>
  );
};
