import { FortressCell as Cell, FORTRESS_SIZE, TroopUnit, type FortressGrid, type Point, type TroopPlacement } from "./types.js";

export const DAILY_BUILD_BUDGET = 24;
export const CELL_COST: Record<Cell, number> = { Empty: 0, Wall: 2, SpikeTrap: 3, Turret: 3, Archer: 3, Barricade: 5, Spawn: 0, Keep: 0 };
const raiders = (count: number, prefix: string): TroopPlacement[] => Array.from({ length: count }, (_, i) => ({ id: `${prefix}-${i}`, unit: TroopUnit.Raider }));
export const WAVES: readonly (readonly TroopPlacement[])[] = [
  raiders(4, "orcling-1"),
  [{ id: "giant-1", unit: TroopUnit.Tank }, ...raiders(4, "orcling-2")],
  [{ id: "giant-2", unit: TroopUnit.Tank }, ...raiders(4, "orcling-3"), ...raiders(2, "troop")]
];

export function createStarterGrid(): Cell[][] {
  return [
    [Cell.Empty, Cell.Empty, Cell.Empty, Cell.Empty, Cell.Keep],
    [Cell.Empty, Cell.Wall, Cell.Empty, Cell.Wall, Cell.Empty],
    [Cell.Spawn, Cell.Empty, Cell.Empty, Cell.Empty, Cell.Empty],
    [Cell.Empty, Cell.Wall, Cell.SpikeTrap, Cell.Empty, Cell.Spawn],
    [Cell.Empty, Cell.Empty, Cell.SpikeTrap, Cell.Wall, Cell.Empty]
  ];
}

export function gridCost(grid: FortressGrid): number {
  return grid.flat().reduce((total, cell) => total + CELL_COST[cell], 0);
}

/** Runtime validation is shared by the editor and the API; rows are y, columns x. */
export function validateFortress(value: unknown, budget = DAILY_BUILD_BUDGET): string | null {
  if (!Array.isArray(value) || value.length !== FORTRESS_SIZE || value.some(row => !Array.isArray(row) || row.length !== FORTRESS_SIZE)) return "Fortress must be a 5×5 grid.";
  const cells: unknown[] = value.flat();
  if (cells.some(cell => typeof cell !== "string" || !Object.values(Cell).includes(cell as Cell))) return "Unknown fortress cell.";
  const grid = value as FortressGrid;
  const spawnCount = cells.filter(cell => cell === Cell.Spawn).length;
  if (spawnCount < 1 || spawnCount > 2 || cells.filter(cell => cell === Cell.Keep).length !== 1) return "Use one or two Spawns and exactly one Keep.";
  if (gridCost(grid) > budget) return `Daily budget exceeded (${gridCost(grid)}/${budget}).`;
  for (const startIndex of cells.flatMap((cell, index) => cell === Cell.Spawn ? [index] : [])) {
  const start = { x: startIndex % 5, y: Math.floor(startIndex / 5) };
  const queue: Point[] = [start];
  const seen = new Set([`${start.x},${start.y}`]);
  let reachable = false;
  for (let i = 0; i < queue.length; i++) {
    const point = queue[i];
    if (grid[point.y][point.x] === Cell.Keep) { reachable = true; break; }
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
      const x = point.x + dx, y = point.y + dy;
      if (x < 0 || y < 0 || x >= 5 || y >= 5 || grid[y][x] === Cell.Wall || seen.has(`${x},${y}`)) continue;
      seen.add(`${x},${y}`); queue.push({ x, y });
    }
  }
  if (!reachable) return "Leave an open path from each Spawn to Keep.";
  }
  return null;
}

export function dateSeed(date: Date): string { return date.toISOString().slice(0, 10); }
export function dailyNumber(seed: string): number { return Math.floor(Date.parse(seed) / 86_400_000) - Math.floor(Date.UTC(2026, 0, 1) / 86_400_000) + 1; }
