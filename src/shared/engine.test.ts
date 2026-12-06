import { describe, expect, it } from "vitest";
import { simulateRaid } from "./engine";
import { CELL_COST, createStarterGrid, gridCost, validateFortress, WAVES } from "./rules";
import { FortressCell as Cell, TroopUnit } from "./types";

describe("fortress rules and simulation", () => {
  it("uses the specified prices and keeps both spawn routes open", () => {
    expect([CELL_COST.Wall, CELL_COST.SpikeTrap, CELL_COST.Archer, CELL_COST.Barricade]).toEqual([2,3,3,5]);
    const grid = createStarterGrid();
    expect(gridCost(grid)).toBe(14); expect(validateFortress(grid)).toBeNull();
    grid[0][3] = Cell.Wall; grid[1][4] = Cell.Wall;
    expect(validateFortress(grid)).toContain("open path");
    expect(validateFortress(null)).toContain("5×5");
    expect(validateFortress([["invalid"]])).toContain("5×5");
    expect(validateFortress(Array.from({length:5},()=>Array(5).fill("bogus")))).toContain("Unknown");
  });
  it("is deterministic, does not mutate inputs or earlier replay snapshots", () => {
    const grid = createStarterGrid();
    const before = JSON.stringify(grid);
    const first = simulateRaid(grid, WAVES[0]);
    expect(simulateRaid(grid, WAVES[0])).toEqual(first);
    expect(JSON.stringify(grid)).toBe(before);
    expect(first.replay[0].troops.every(troop=>troop.health===30)).toBe(true);
    const firstHealth = first.replay[0].troops[0].health;
    const last = first.replay.at(-1)!;
    last.troops[0].health = 0;
    expect(first.replay[0].troops[0].health).toBe(firstHealth);
    expect(first.replay[0].troops[0].position).not.toEqual(first.replay[0].troops[1].position);
  });
  it("resolves an undefended keep as an attacker win", () => {
    const grid = Array.from({length:5},()=>Array<Cell>(5).fill(Cell.Empty));
    grid[0][0]=Cell.Spawn; grid[4][4]=Cell.Keep;
    const result = simulateRaid(grid, [{id:"r",unit:TroopUnit.Raider}]);
    expect(result.result).toBe("win"); expect(result.replay.at(-1)?.keepHealth).toBe(0);
  });
  it("targets living units and lets barricades delay movement", () => {
    const grid = Array.from({length:5},()=>Array<Cell>(5).fill(Cell.Empty));
    grid[0][0]=Cell.Spawn; grid[0][4]=Cell.Keep; grid[0][1]=Cell.Barricade; grid[0][3]=Cell.Archer;
    const result = simulateRaid(grid, [{id:"r",unit:TroopUnit.Raider}]);
    expect(result.result).toBe("loss");
    expect(result.replay[1].troops[0].position).toEqual(result.replay[2].troops[0].position);
    expect(result.replay.flatMap(frame=>frame.events).some(event=>event.type==="turret-hit")).toBe(true);
  });
});
