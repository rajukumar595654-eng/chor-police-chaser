export type GamePhase = 'home' | 'intro' | 'playing' | 'won' | 'lost';

export type DifficultyLevel = 'simple' | 'medium' | 'difficult';
export type GraphicsQuality = 'low' | 'high';

export type BiomeType = 'city' | 'bridge' | 'jungle' | 'khandar';

export type WeaponKind = 'football' | 'ball' | 'bottle' | 'lathi';

export type CollectibleKind = 'coin' | 'diamond' | 'mango' | 'star' | 'gift';

export interface GameSettings {
  sound: boolean;
  music: boolean;
  difficulty: DifficultyLevel;
  vibration: boolean;
  graphics: GraphicsQuality;
}

export interface InventoryCounts {
  gift: number;
  coin: number;
  diamond: number;
  mango: number;
  star: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  distanceToChor: number;
  runMeters: number;
  nextWeaponMeters: number;
  chorStaggerRemaining: number; // 0..5 seconds
  chorHits: number; // 0, 1, 2
  biome: BiomeType;
  runLoot: InventoryCounts;
  lastWeaponKicked: WeaponKind | null;
  catchReason: 'proximity' | 'double_hit' | null;
}

export interface GameCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onCollect: (kind: CollectibleKind, amount: number) => void;
  onPhaseChange: (phase: GamePhase, runLoot: InventoryCounts) => void;
}
