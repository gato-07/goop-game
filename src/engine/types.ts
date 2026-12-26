export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Facing = 1 | -1;

export type MeleeWeapon = 'blade' | 'whip' | 'hammer' | 'boomerang';

export type ElementType = 'none' | 'acid' | 'magma' | 'cryo' | 'voltaic';

export type MagicElement = Exclude<ElementType, 'none'>;

export type TileType = 'floor' | 'wall' | 'hazard' | 'boost' | 'altar' | 'portal';

export type FloorDecor = 'none' | 'path' | 'moss' | 'cracked' | 'rune' | 'puddle';

export type MapPropKind =
  | 'brazier'
  | 'mushroom'
  | 'crystal'
  | 'bones'
  | 'pillar'
  | 'fern'
  | 'lantern';

export interface MapProp {
  kind: MapPropKind;
  x: number;
  y: number;
  col: number;
  row: number;
  variant: number;
}

export type EnemyKind =
  | 'crawler'
  | 'jumper'
  | 'spitter'
  | 'charger'
  | 'boss'
  | 'grinch_boss'
  | 'mech_boss'
  | 'frost_boss'
  | 'magma_boss'
  | 'void_boss'
  | 'orbiter'
  | 'bulwark'
  | 'bomber'
  | 'phantom';

export function isBossEnemyKind(kind: EnemyKind): boolean {
  return (
    kind === 'boss' ||
    kind === 'grinch_boss' ||
    kind === 'mech_boss' ||
    kind === 'frost_boss' ||
    kind === 'magma_boss' ||
    kind === 'void_boss'
  );
}

export type PickupKind = 'orb' | 'heart' | 'energy';

export type GameMode =
  | 'title'
  | 'character_select'
  | 'playing'
  | 'paused'
  | 'upgrade'
  | 'level_clear'
  | 'gameover'
  | 'victory';

export interface EnemySpawn {
  kind: EnemyKind;
  x: number;
  y: number;
}

export interface PickupSpawn {
  kind: PickupKind;
  x: number;
  y: number;
}

export interface LevelPalette {
  floorBase: string;
  floorAlt: string;
  floorDetail: string;
  wallTop: string;
  wallFront: string;
  wallAccent: string;
  hazardBase: string;
  hazardGlow: string;
  accentColor: string;
}

export interface WaveDefinition {
  delay: number;
  spawns: { kind: EnemyKind; count: number }[];
}

export interface LevelDefinition {
  id: number;
  name: string;
  subtitle: string;
  palette: LevelPalette;
  grid: string[];
  waves: WaveDefinition[];
}

export interface ParsedLevel {
  id: number;
  biomeId?: 1 | 2 | 3;
  arenaNumber?: number;
  layoutKind?: string;
  enemyLevelRange?: { min: number; max: number };
  name: string;
  subtitle: string;
  palette: LevelPalette;
  width: number;
  height: number;
  tileSize: number;
  tiles: TileType[][];
  decor: FloorDecor[][];
  props: MapProp[];
  playerSpawn: Vec2;
  enemies: EnemySpawn[];
  pickups: PickupSpawn[];
  altarPoints: Vec2[];
  portalRect: Rect | null;
  waves: WaveDefinition[];
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  fromPlayer: boolean;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
  pierce: number;
  element?: ElementType;
  hitIds: Set<number>;
  shape?:
    | 'orb'
    | 'slash_wave'
    | 'acid_glob'
    | 'cryo_shard'
    | 'boomerang'
    | 'gift_bomb'
    | 'spectral_dagger'
    | 'mech_missile';
  homing?: boolean;
  angle?: number;
  arcWidth?: number;
  canParry?: boolean;
  spawnAcidPool?: boolean;
  boomerang?: {
    returning: boolean;
    originX: number;
    originY: number;
    maxDist: number;
    speed: number;
    spinAngle: number;
    sparkle: boolean;
    ownerId?: string;
  };
}

export interface GroundHazardZone {
  id: number;
  kind: 'acid_pool';
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  tickInterval: number;
  damagePerTick: number;
  ownerIsPlayer: boolean;
  color: string;
}

export interface LightningBeamEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
  width: number;
}

export interface FlameStreamEffect {
  id: number;
  x: number;
  y: number;
  angle: number;
  range: number;
  halfArc: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  tickInterval: number;
  damagePerTick: number;
  knockback: number;
  followLocalPlayer: boolean;
}

export interface SlashEffect {
  x: number;
  y: number;
  radius: number;
  angle: number;
  arc: number;
  comboStep: 1 | 2 | 3;
  color?: string;
  life: number;
  maxLife: number;
}

export interface WhipEffect {
  originX: number;
  originY: number;
  tipX: number;
  tipY: number;
  facing: Facing;
  color?: string;
  life: number;
  maxLife: number;
}

export interface LightningArc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface RingEffect {
  x: number;
  y: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export type CoopRole = 'solo' | 'host' | 'client';

export type PlayerLifeState = 'alive' | 'downed';

export interface CoopPlayerPalette {
  slotIndex: 0 | 1 | 2 | 3;
  label: string;
  nameColor: string;
  ringColor: string;
  badgeBg: string;
}
