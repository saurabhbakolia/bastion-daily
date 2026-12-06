export type Direction = "up" | "down" | "left" | "right";

export interface Point { x: number; y: number; }

export const FORTRESS_SIZE = 5;

export enum FortressCell {
  Empty = "Empty",
  Wall = "Wall",
  SpikeTrap = "SpikeTrap",
  Turret = "Turret",
  Archer = "Archer",
  Barricade = "Barricade",
  Spawn = "Spawn",
  Keep = "Keep"
}

export type FortressGrid = readonly (readonly FortressCell[])[];

export enum TroopUnit {
  Raider = "Raider",
  Tank = "Tank"
}

export interface TroopPlacement {
  id: string;
  unit: TroopUnit;
  position?: Point;
}

export interface TroopFrame {
  id: string;
  unit: TroopUnit;
  position: Point;
  health: number;
  alive: boolean;
}

export type RaidEvent =
  | { type: "move"; troopId: string; from: Point; to: Point }
  | { type: "turret-hit"; troopId: string; amount: number; position: Point }
  | { type: "spike-hit"; troopId: string; amount: number; position: Point }
  | { type: "keep-hit"; troopId: string; amount: number }
  | { type: "troop-destroyed"; troopId: string };

export interface RaidFrame {
  tick: number;
  keepHealth: number;
  troops: readonly TroopFrame[];
  events: readonly RaidEvent[];
}

export type RaidResult = "win" | "loss";

export interface RaidSimulation {
  result: RaidResult;
  replay: readonly RaidFrame[];
}

export interface GameState {
  seed: number;
  tick: number;
  score: number;
  highScore: number;
  player: Point;
  target: Point;
  status: "idle" | "playing" | "won" | "lost";
}

export interface LeaderboardEntry { username: string; score: number; }
export interface ApiResponse<T> { ok: boolean; data?: T; error?: string; }

export interface CommunityFortress {
  id: string;
  author: string;
  authorName?: string;
  grid: FortressGrid;
  submittedAt: string;
  raids: number;
  wins: number;
}

export interface DailyChallenge {
  dateSeed: string;
  dailyNumber: number;
  buildBudget: number;
  fortress: CommunityFortress | null;
  ownFortress: CommunityFortress | null;
  playerId: string | null;
  streak: PlayerStreak;
  completedWaves: number[];
  canComment: boolean;
  local: boolean;
  practice?: boolean;
  standalone?: boolean;
  playerName?: string;
}

export interface RaidResultRequest { fortressId: string; result: RaidResult; wave: number; dateSeed: string; }
export interface DefenderStats { fortressId: string; raids: number; wins: number; winRate: number; }
export interface PlayerStreak { playerId: string; current: number; best: number; lastDateSeed?: string; }
export interface RaidResultResponse { defender: DefenderStats; streak: PlayerStreak; result: RaidResult; completedWaves: number[]; }
export interface SubmitFortressRequest { grid: FortressGrid; dateSeed: string; }
export interface SubmitFortressResponse { fortress: CommunityFortress; remainingBudget: number; }
export interface FortressRanking extends DefenderStats { author: string; }
export interface ShareResponse { commentId: string; }
