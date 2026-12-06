import { FortressCell, FORTRESS_SIZE, TroopUnit, type Direction, type FortressGrid, type GameState, type Point, type RaidEvent, type RaidFrame, type RaidSimulation, type TroopFrame, type TroopPlacement } from "./types.js";

export const BOARD_SIZE = 8;

const UNIT_HEALTH: Record<TroopUnit, number> = { [TroopUnit.Raider]: 30, [TroopUnit.Tank]: 80 };
const KEEP_HEALTH = 100;
const TURRET_DAMAGE = 12;
const SPIKE_DAMAGE = 20;
const KEEP_DAMAGE: Record<TroopUnit, number> = { [TroopUnit.Raider]: 10, [TroopUnit.Tank]: 20 };

/**
 * Runs a complete deterministic raid. A troop moves one BFS step per tick;
 * defenses resolve in stable grid/placement order, so identical inputs always
 * produce byte-for-byte equivalent replay data.
 */
export function simulateRaid(grid: FortressGrid, troopPlacements: readonly TroopPlacement[]): RaidSimulation {
  validateGrid(grid);
  const spawn = findCell(grid, FortressCell.Spawn);
  const keep = findCell(grid, FortressCell.Keep);
  if (!spawn || !keep || troopPlacements.length === 0) return { result: "loss", replay: [] };
  const ids = new Set<string>();
  for (const placement of troopPlacements) {
    const point = placement.position ?? spawn;
    if (ids.has(placement.id) || !Object.values(TroopUnit).includes(placement.unit) || !Number.isInteger(point.x) || !Number.isInteger(point.y) || !inBounds(point) || grid[point.y][point.x] === FortressCell.Wall) throw new Error("Invalid troop placement");
    ids.add(placement.id);
  }
  const spawns = grid.flatMap((row, y) => row.flatMap((cell, x) => cell === FortressCell.Spawn ? [{ x, y }] : []));
  const initial = troopPlacements.map((placement, index) => ({
    id: placement.id,
    unit: placement.unit,
    position: placement.position ?? spawns[index % spawns.length],
    health: UNIT_HEALTH[placement.unit],
    alive: true
  }));
  let troops = initial.map(copyTroop);
  let keepHealth = KEEP_HEALTH;
  const replay: RaidFrame[] = [{ tick: 0, keepHealth, troops: troops.map(copyTroop), events: [] }];
  const paths = new Map<string, Point[]>();
  const slowed = new Set<string>();
  for (const troop of troops) paths.set(troop.id, findPath(grid, troop.position, keep));
  if (troops.some((troop) => paths.get(troop.id)?.length === 0)) return { result: "loss", replay };

  for (let tick = 1; tick <= FORTRESS_SIZE * FORTRESS_SIZE * 4; tick += 1) {
    const events: RaidEvent[] = [];
    troops = troops.map((troop) => {
      if (!troop.alive) return troop;
      if (slowed.delete(troop.id)) return { ...troop };
      const path = paths.get(troop.id) ?? [];
      const next = path[1] ?? troop.position;
      if (samePoint(next, troop.position)) return troop;
      paths.set(troop.id, path.slice(1));
      if (grid[next.y][next.x] === FortressCell.Barricade) slowed.add(troop.id);
      events.push({ type: "move", troopId: troop.id, from: troop.position, to: next });
      return { ...troop, position: next };
    });

    for (let y = 0; y < FORTRESS_SIZE; y += 1) for (let x = 0; x < FORTRESS_SIZE; x += 1) {
      if (grid[y][x] === FortressCell.Turret || grid[y][x] === FortressCell.Archer) {
        const target = troops.find((troop) => troop.alive && troop.health > 0 && turretCanHit({ x, y }, troop.position, grid));
        if (target) {
          target.health -= TURRET_DAMAGE;
          events.push({ type: "turret-hit", troopId: target.id, amount: TURRET_DAMAGE, position: target.position });
        }
      }
    }

    troops = troops.map((troop) => {
      if (!troop.alive) return troop;
      const cell = grid[troop.position.y][troop.position.x];
      if (troop.health > 0 && cell === FortressCell.SpikeTrap) {
        troop.health -= SPIKE_DAMAGE;
        events.push({ type: "spike-hit", troopId: troop.id, amount: SPIKE_DAMAGE, position: troop.position });
      }
      if (troop.health <= 0) {
        events.push({ type: "troop-destroyed", troopId: troop.id });
        return { ...troop, health: 0, alive: false };
      }
      return troop;
    });

    for (const troop of troops) if (troop.alive && keepHealth > 0 && samePoint(troop.position, keep)) {
      const amount = Math.min(keepHealth, KEEP_DAMAGE[troop.unit]);
      keepHealth -= amount;
      events.push({ type: "keep-hit", troopId: troop.id, amount });
    }
    const frame: RaidFrame = { tick, keepHealth: Math.max(0, keepHealth), troops: troops.map(copyTroop), events };
    replay.push(frame);
    if (keepHealth <= 0) return { result: "win", replay };
    if (!troops.some((troop) => troop.alive)) return { result: "loss", replay };
  }
  return { result: "loss", replay };
}

function validateGrid(grid: FortressGrid): void {
  if (grid.length !== FORTRESS_SIZE || grid.some((row) => row.length !== FORTRESS_SIZE)) throw new Error("Fortress grid must be 5x5");
}

function findCell(grid: FortressGrid, cell: FortressCell): Point | undefined {
  for (let y = 0; y < FORTRESS_SIZE; y += 1) for (let x = 0; x < FORTRESS_SIZE; x += 1) if (grid[y][x] === cell) return { x, y };
  return undefined;
}

function findPath(grid: FortressGrid, from: Point, goal: Point): Point[] {
  const queue: Point[] = [from];
  const previous = new Map<string, Point | undefined>([[pointKey(from), undefined]]);
  while (queue.length) {
    const current = queue.shift()!;
    if (samePoint(current, goal)) break;
    for (const next of neighbors(current)) {
      if (!inBounds(next) || grid[next.y][next.x] === FortressCell.Wall || previous.has(pointKey(next))) continue;
      previous.set(pointKey(next), current);
      queue.push(next);
    }
  }
  if (!previous.has(pointKey(goal))) return [];
  const path: Point[] = [];
  for (let current: Point | undefined = goal; current; current = previous.get(pointKey(current))) path.unshift(current);
  return path;
}

function turretCanHit(turret: Point, target: Point, grid: FortressGrid): boolean {
  const sameRow = turret.y === target.y;
  const sameColumn = turret.x === target.x;
  if (!sameRow && !sameColumn) return false;
  if (Math.abs(turret.x - target.x) + Math.abs(turret.y - target.y) > 3) return false;
  const dx = Math.sign(target.x - turret.x), dy = Math.sign(target.y - turret.y);
  for (let point = { x: turret.x + dx, y: turret.y + dy }; !samePoint(point, target); point = { x: point.x + dx, y: point.y + dy }) if (grid[point.y][point.x] === FortressCell.Wall) return false;
  return true;
}

function neighbors(point: Point): Point[] { return [{ x: point.x, y: point.y - 1 }, { x: point.x - 1, y: point.y }, { x: point.x + 1, y: point.y }, { x: point.x, y: point.y + 1 }]; }
function inBounds(point: Point): boolean { return point.x >= 0 && point.y >= 0 && point.x < FORTRESS_SIZE && point.y < FORTRESS_SIZE; }
function pointKey(point: Point): string { return `${point.x},${point.y}`; }
function samePoint(a: Point, b: Point): boolean { return a.x === b.x && a.y === b.y; }
function copyTroop(troop: TroopFrame): TroopFrame { return { ...troop, position: { ...troop.position } }; }

export function createGame(seed: number, highScore = 0): GameState {
  const target = targetFor(seed);
  return { seed, tick: 0, score: 0, highScore, player: { x: 0, y: 0 }, target, status: "idle" };
}

export function startGame(state: GameState): GameState {
  return { ...state, status: "playing" };
}

export function step(state: GameState, direction: Direction): GameState {
  if (state.status !== "playing") return state;
  const delta: Record<Direction, Point> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
  const next = { x: state.player.x + delta[direction].x, y: state.player.y + delta[direction].y };
  if (next.x < 0 || next.y < 0 || next.x >= BOARD_SIZE || next.y >= BOARD_SIZE) return { ...state, status: "lost" };
  const score = state.score + (next.x === state.target.x && next.y === state.target.y ? 100 : 10);
  const reached = next.x === state.target.x && next.y === state.target.y;
  return { ...state, player: next, tick: state.tick + 1, score, highScore: Math.max(state.highScore, score), status: reached ? "won" : "playing" };
}

function targetFor(seed: number): Point {
  const value = Math.abs(Math.sin(seed * 12.9898) * 43758.5453);
  return { x: 2 + Math.floor(value * 5) % 6, y: 1 + Math.floor(value * 11) % 7 };
}
