import React from 'react';
import { Volume2, VolumeX, Music, Smartphone, Monitor, X } from 'lucide-react';
import { DifficultyLevel, GameSettings, GraphicsQuality } from '../types/game';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onClose,
}) => {
  const toggle = (key: 'sound' | 'music' | 'vibration') => {
    onChange({ ...settings, [key]: !settings[key] });
  };

  const setDifficulty = (difficulty: DifficultyLevel) => {
    onChange({ ...settings, difficulty });
  };

  const setGraphics = (graphics: GraphicsQuality) => {
    onChange({ ...settings, graphics });
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.72)' }}
    >
      <div className="w-full max-w-md rounded-3xl border-4 border-slate-900 bg-amber-50 p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-2xl font-black text-slate-900">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-2 border-slate-900 bg-white text-slate-900 hover:bg-rose-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Sound ON/OFF */}
          <div className="flex items-center justify-between rounded-2xl border-2 border-slate-900/15 bg-white px-4 py-3">
            <div className="flex items-center gap-3 font-bold text-slate-800">
              {settings.sound ? (
                <Volume2 className="h-5 w-5 text-emerald-600" />
              ) : (
                <VolumeX className="h-5 w-5 text-slate-400" />
              )}
              <span>Sound</span>
            </div>
            <button
              type="button"
              onClick={() => toggle('sound')}
              className={`min-w-20 cursor-pointer rounded-xl px-4 py-1.5 text-sm font-extrabold transition-colors ${
                settings.sound
                  ? 'bg-emerald-500 text-white'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              {settings.sound ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Music ON/OFF */}
          <div className="flex items-center justify-between rounded-2xl border-2 border-slate-900/15 bg-white px-4 py-3">
            <div className="flex items-center gap-3 font-bold text-slate-800">
              <Music className={`h-5 w-5 ${settings.music ? 'text-emerald-600' : 'text-slate-400'}`} />
              <span>Music</span>
            </div>
            <button
              type="button"
              onClick={() => toggle('music')}
              className={`min-w-20 cursor-pointer rounded-xl px-4 py-1.5 text-sm font-extrabold transition-colors ${
                settings.music
                  ? 'bg-emerald-500 text-white'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              {settings.music ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Difficulty: Simple / Medium / Difficult */}
          <div className="rounded-2xl border-2 border-slate-900/15 bg-white px-4 py-3">
            <div className="mb-2.5 text-sm font-bold text-slate-800">Difficulty</div>
            <div className="grid grid-cols-3 gap-2">
              {(['simple', 'medium', 'difficult'] as DifficultyLevel[]).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setDifficulty(level)}
                  className={`cursor-pointer rounded-xl py-2 text-xs font-extrabold capitalize transition-colors sm:text-sm ${
                    settings.difficulty === level
                      ? 'bg-amber-500 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          {/* Vibration */}
          <div className="flex items-center justify-between rounded-2xl border-2 border-slate-900/15 bg-white px-4 py-3">
            <div className="flex items-center gap-3 font-bold text-slate-800">
              <Smartphone
                className={`h-5 w-5 ${settings.vibration ? 'text-emerald-600' : 'text-slate-400'}`}
              />
              <span>Vibration</span>
            </div>
            <button
              type="button"
              onClick={() => toggle('vibration')}
              className={`min-w-20 cursor-pointer rounded-xl px-4 py-1.5 text-sm font-extrabold transition-colors ${
                settings.vibration
                  ? 'bg-emerald-500 text-white'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              {settings.vibration ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Graphics: Low / High */}
          <div className="flex items-center justify-between rounded-2xl border-2 border-slate-900/15 bg-white px-4 py-3">
            <div className="flex items-center gap-3 font-bold text-slate-800">
              <Monitor className="h-5 w-5 text-sky-600" />
              <span>Graphics</span>
            </div>
            <div className="flex gap-1.5 rounded-xl bg-slate-100 p-1">
              {(['low', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setGraphics(q)}
                  className={`cursor-pointer rounded-lg px-3.5 py-1 text-xs font-extrabold uppercase transition-colors ${
                    settings.graphics === q
                      ? 'bg-sky-500 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
