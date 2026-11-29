import { useCallback, useEffect, useRef, useState } from 'react';
import { SoundEngine } from './audio/SoundEngine';
import { EndScreenModal } from './components/EndScreenModal';
import { HomeOverlay } from './components/HomeOverlay';
import { RulesModal } from './components/RulesModal';
import { SettingsModal } from './components/SettingsModal';
import { TopHud } from './components/TopHud';
import { ChorPoliceEngine } from './game/ChorPoliceEngine';
import {
  CollectibleKind,
  GamePhase,
  GameSettings,
  HudSnapshot,
  InventoryCounts,
} from './types/game';

const SETTINGS_KEY = 'chor_police_run_settings_v1';
const INVENTORY_KEY = 'chor_police_run_inventory_v1';

const DEFAULT_SETTINGS: GameSettings = {
  sound: true,
  music: true,
  difficulty: 'medium',
  vibration: true,
  graphics: 'high',
};

const DEFAULT_INVENTORY: InventoryCounts = {
  gift: 0,
  coin: 0,
  diamond: 0,
  mango: 0,
  star: 0,
};

const INITIAL_HUD: HudSnapshot = {
  phase: 'home',
  distanceToChor: 48,
  runMeters: 0,
  nextWeaponMeters: 165,
  chorStaggerRemaining: 0,
  chorHits: 0,
  biome: 'city',
  runLoot: { ...DEFAULT_INVENTORY },
  lastWeaponKicked: null,
  catchReason: null,
};

function loadSaved<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ChorPoliceEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() =>
    loadSaved(SETTINGS_KEY, DEFAULT_SETTINGS),
  );
  const [inventory, setInventory] = useState<InventoryCounts>(() =>
    loadSaved(INVENTORY_KEY, DEFAULT_INVENTORY),
  );
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [showSettings, setShowSettings] = useState(false);
  const [showRules, setShowRules] = useState(false);

  // Swipe tracking refs
  const swipeStartRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  // Persist settings & apply to engine
  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    engineRef.current?.applySettings(next);
  }, []);

  // Mount Three.js engine once in isolated container
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const sound = new SoundEngine();
    sound.setSettings(settings.sound, settings.music);
    soundRef.current = sound;

    const engine = new ChorPoliceEngine(
      container,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onCollect: (kind: CollectibleKind, amount: number) => {
          setInventory((prev) => {
            const next = { ...prev, [kind]: prev[kind] + amount };
            try {
              localStorage.setItem(INVENTORY_KEY, JSON.stringify(next));
            } catch {
              // Ignore
            }
            return next;
          });
        },
        onPhaseChange: (phase: GamePhase) => {
          if (phase === 'won') {
            // Bonus catch reward!
            setInventory((prev) => {
              const next = {
                ...prev,
                gift: prev.gift + 1,
                coin: prev.coin + 25,
                star: prev.star + 3,
              };
              try {
                localStorage.setItem(INVENTORY_KEY, JSON.stringify(next));
              } catch {
                // Ignore
              }
              return next;
            });
          }
        },
      },
      sound,
      settings,
    );

    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Mount once; settings updates flow via engineRef.current.applySettings
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard controls (Swipe alternative for desktop play)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        engine.swipeLeft();
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        engine.swipeRight();
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        e.preventDefault();
        engine.swipeUp();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        engine.swipeDown();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Pointer & Touch Swipe Detection (zero-latency threshold trigger)
  const beginSwipe = (x: number, y: number) => {
    swipeStartRef.current = { x, y, active: true };
  };

  const moveSwipe = (x: number, y: number) => {
    const s = swipeStartRef.current;
    if (!s.active) return;

    const dx = x - s.x;
    const dy = y - s.y;
    const threshold = 26;

    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    s.active = false;
    const engine = engineRef.current;
    if (!engine) return;

    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx > 0) engine.swipeRight();
      else engine.swipeLeft();
    } else {
      if (dy < 0) engine.swipeUp();
      else engine.swipeDown();
    }
  };

  const endSwipe = () => {
    swipeStartRef.current.active = false;
  };

  const handlePlay = () => {
    setShowSettings(false);
    setShowRules(false);
    engineRef.current?.startNewRun();
  };

  const handleHome = () => {
    engineRef.current?.resetToHome();
  };

  const isActiveGame = hud.phase === 'intro' || hud.phase === 'playing';

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-sky-200 select-none"
      onPointerDown={(e) => {
        if (isActiveGame) beginSwipe(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (isActiveGame) moveSwipe(e.clientX, e.clientY);
      }}
      onPointerUp={endSwipe}
      onPointerCancel={endSwipe}
    >
      {/* Isolated Three.js WebGL Mount */}
      <div ref={canvasMountRef} className="fixed inset-0 h-full w-full" />

      {/* Top HUD ALWAYS visible in home and game */}
      <TopHud inventory={inventory} hud={hud} />

      {/* Home Screen (only 3 buttons: Play, Settings, Rules) */}
      {hud.phase === 'home' && !showSettings && !showRules && (
        <HomeOverlay
          onPlay={handlePlay}
          onOpenSettings={() => setShowSettings(true)}
          onOpenRules={() => setShowRules(true)}
        />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Rules Modal (Icon-Only) */}
      {showRules && <RulesModal onClose={() => setShowRules(false)} />}

      {/* Win / Lose End Screen */}
      {(hud.phase === 'won' || hud.phase === 'lost') && (
        <EndScreenModal
          won={hud.phase === 'won'}
          catchReason={hud.catchReason}
          runMeters={hud.runMeters}
          runLoot={hud.runLoot}
          onReplay={handlePlay}
          onHome={handleHome}
        />
      )}
    </div>
  );
}
