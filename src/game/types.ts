export type RoomId = 'hallway' | 'kitchen' | 'living' | 'bathroom';

export type FloorIndex = 0 | 1;

export type ItemId =
  | 'soap'
  | 'pepper'
  | 'glue'
  | 'egg'
  | 'banana'
  | 'cushion'
  | 'dye'
  | 'alarm'
  | 'chili_oil'
  | 'confetti_bomb';

export type PrankId =
  | 'soap_slip'
  | 'pepper_tea'
  | 'glue_chair'
  | 'egg_microwave'
  | 'bend_antenna'
  | 'banana_slip'
  | 'cushion_chair'
  | 'dye_bath'
  | 'flood_sink'
  | 'alarm_fridge'
  | 'chili_slip'
  | 'confetti_wardrobe';

export type PropId =
  | 'wardrobe_hall'
  | 'wardrobe_living'
  | 'coat_rack'
  | 'hall_drawer'
  | 'fridge'
  | 'microwave'
  | 'tea_cup'
  | 'kitchen_table'
  | 'kitchen_cabinet'
  | 'tv'
  | 'armchair'
  | 'living_rug'
  | 'nightstand'
  | 'bath_sink'
  | 'bath_cabinet'
  | 'bathtub'
  | 'toilet'
  | 'faucet';

export type CameraMode = 'full' | 'artem' | 'natasha';

export type GamePhase = 'title' | 'playing' | 'paused' | 'won' | 'lost';

export interface PrankDefinition {
  id: PrankId;
  title: string;
  hint: string;
  targetPropId: PropId;
  requiredItem?: ItemId;
  pickupPropId?: PropId;
  room: RoomId;
  reactionText: string;
  angerGain: number;
  points: number;
  reactionType:
    | 'slip'
    | 'sneeze'
    | 'stuck'
    | 'boom'
    | 'shock'
    | 'toot'
    | 'dye'
    | 'flood'
    | 'jump';
  soundKey:
    | 'slip'
    | 'sneeze'
    | 'glue'
    | 'boom'
    | 'zap'
    | 'toot'
    | 'bubbles'
    | 'alarm';
}

export interface ItemPickupConfig {
  id: ItemId;
  name: string;
  shortLabel: string;
  icon: string;
  color: string;
  propId: PropId;
  room: RoomId;
}

export interface PatrolStep {
  room: RoomId;
  propId: PropId;
  x: number;
  duration: number;
  activity: 'tv' | 'tea' | 'sink' | 'bath' | 'hall' | 'fridge' | 'microwave' | 'armchair' | 'carpet';
  label: string;
  checkPranks?: PrankId[];
}

export interface EpisodeConfig {
  id: number;
  title: string;
  subtitle: string;
  timeLimit: number;
  natashaSpeed: number;
  angerTarget: number;
  starThresholds: [number, number, number];
  items: ItemPickupConfig[];
  pranks: PrankDefinition[];
  patrol: PatrolStep[];
}

export interface SavedEpisodeRecord {
  stars: number;
  bestScore: number;
  bestTime: number;
}

export type SavedProgress = Record<number, SavedEpisodeRecord>;

export interface ProjectedPoint {
  x: number;
  y: number;
  visible: boolean;
}

export interface FloatingTextUI {
  id: number;
  text: string;
  subtext?: string;
  color: string;
  x: number;
  y: number;
}

export interface NatashaBubbleUI {
  visible: boolean;
  x: number;
  y: number;
  mode: 'patrol' | 'alert' | 'confused' | 'prank';
  label: string;
  activityIcon: string;
  progress: number;
}

export interface PromptTooltipUI {
  visible: boolean;
  x: number;
  y: number;
  title: string;
  action: string;
  keyHint: string;
  canUse: boolean;
}

export interface PrankStatusUI {
  id: PrankId;
  title: string;
  hint: string;
  state: 'todo' | 'armed' | 'done';
  requiredItem?: ItemId;
}

export interface InventorySlotUI {
  id: ItemId;
  name: string;
  icon: string;
  color: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  episodeId: number;
  episodeTitle: string;
  lives: number;
  maxLives: number;
  score: number;
  combo: number;
  comboTimer: number;
  anger: number;
  angerTarget: number;
  timeLeft: number;
  pranksDone: number;
  pranksTotal: number;
  pranksList: PrankStatusUI[];
  inventory: InventorySlotUI[];
  selectedItem: ItemId | null;
  isHidden: boolean;
  cameraMode: CameraMode;
  muted: boolean;
  musicMuted: boolean;
  natashaBubble: NatashaBubbleUI;
  hoveredPrompt: PromptTooltipUI;
  nearbyPrompt: PromptTooltipUI;
  floatingTexts: FloatingTextUI[];
  earnedStars: number;
  lossReason: string | null;
  savedProgress: SavedProgress;
  artemRoom: RoomId;
  natashaRoom: RoomId;
}

export const ROOM_LABELS: Record<RoomId, string> = {
  hallway: 'Коридор',
  kitchen: 'Кухня',
  living: 'Вітальня',
  bathroom: 'Ванна',
};

export const ROOM_FLOOR: Record<RoomId, FloorIndex> = {
  hallway: 0,
  kitchen: 0,
  living: 1,
  bathroom: 1,
};

export const FLOOR_Y = {
  0: 0,
  1: 4.2,
} as const;

export const ROOM_BOUNDS: Record<RoomId, { minX: number; maxX: number; centerX: number }> = {
  hallway: { minX: -8.35, maxX: -1.85, centerX: -5.1 },
  kitchen: { minX: 1.85, maxX: 8.35, centerX: 5.1 },
  living: { minX: -8.35, maxX: -1.85, centerX: -5.1 },
  bathroom: { minX: 1.85, maxX: 8.35, centerX: 5.1 },
};

export const PROP_POSITIONS: Record<PropId, { x: number; y: number; z: number; room: RoomId; interactX: number; interactZ: number }> = {
  wardrobe_hall: { x: -7.55, y: 0, z: -1.45, room: 'hallway', interactX: -6.95, interactZ: -0.25 },
  coat_rack: { x: -5.3, y: 0, z: -1.65, room: 'hallway', interactX: -5.3, interactZ: -0.5 },
  hall_drawer: { x: -3.35, y: 0, z: -1.55, room: 'hallway', interactX: -3.35, interactZ: -0.35 },

  fridge: { x: 2.85, y: 0, z: -1.4, room: 'kitchen', interactX: 2.95, interactZ: -0.15 },
  microwave: { x: 4.65, y: 1.15, z: -1.55, room: 'kitchen', interactX: 4.65, interactZ: -0.3 },
  kitchen_cabinet: { x: 7.55, y: 0, z: -1.45, room: 'kitchen', interactX: 7.1, interactZ: -0.25 },
  kitchen_table: { x: 5.55, y: 0, z: 0.4, room: 'kitchen', interactX: 4.55, interactZ: 0.9 },
  tea_cup: { x: 5.55, y: 1.0, z: 0.4, room: 'kitchen', interactX: 4.65, interactZ: 0.9 },

  wardrobe_living: { x: -7.7, y: 4.2, z: -1.45, room: 'living', interactX: -6.95, interactZ: -0.25 },
  tv: { x: -5.95, y: 4.2, z: -1.5, room: 'living', interactX: -5.95, interactZ: -0.25 },
  living_rug: { x: -4.15, y: 4.22, z: 0.65, room: 'living', interactX: -4.15, interactZ: 0.85 },
  armchair: { x: -2.8, y: 4.2, z: -0.85, room: 'living', interactX: -3.45, interactZ: 0.2 },
  nightstand: { x: -4.25, y: 4.2, z: -1.65, room: 'living', interactX: -4.25, interactZ: -0.45 },

  bath_sink: { x: 2.95, y: 4.2, z: -1.55, room: 'bathroom', interactX: 2.95, interactZ: -0.35 },
  faucet: { x: 2.95, y: 5.15, z: -1.7, room: 'bathroom', interactX: 2.95, interactZ: -0.35 },
  bath_cabinet: { x: 4.55, y: 4.2, z: -1.65, room: 'bathroom', interactX: 4.55, interactZ: -0.45 },
  bathtub: { x: 6.85, y: 4.2, z: -1.25, room: 'bathroom', interactX: 6.05, interactZ: 0.05 },
  toilet: { x: 7.75, y: 4.2, z: 0.55, room: 'bathroom', interactX: 6.85, interactZ: 0.75 },
};
