import { describe, expect, it, vi } from "vitest";
import { createApi } from "./api";
import { createMemoryStore } from "./store";
import { handleApiRequest } from "./router";
import { createStarterGrid, WAVES } from "../shared/rules";
import { simulateRaid } from "../shared/engine";
import { FortressCell as Cell } from "../shared/types";

const now = new Date("2026-11-29T12:00:00Z");
const day = "2026-11-29";
describe("daily API", () => {
  it("loads a real starter without invented stats, and publishes one immutable daily fortress", async () => {
    const store = createMemoryStore(); const api = createApi(store,{playerId:"alice"},now);
    const daily = await api.daily();
    expect(daily.fortress?.raids).toBe(0); expect(daily.buildBudget).toBe(24);
    const grid = createStarterGrid();
    const submission = await api.submit({dateSeed:day,grid});
    expect((await api.submit({dateSeed:day,grid})).fortress.id).toBe(submission.fortress.id);
    grid[0][0]=Cell.Wall;
    await expect(api.submit({dateSeed:day,grid})).rejects.toThrow("already published");
    const daily2 = await api.daily(); expect(daily2.fortress?.author).not.toBe("alice");
    expect((await api.leaderboard())[0].author).toBe("alice");
  });
  it("atomically deduplicates concurrent raid reports and verifies outcomes server-side", async () => {
    const api = createApi(createMemoryStore(),{playerId:"alice"},now);
    const daily = await api.daily(); const fortress = daily.fortress!;
    const result = simulateRaid(fortress.grid,WAVES[0]).result;
    const request = {dateSeed:day,fortressId:fortress.id,wave:0,result};
    const results = await Promise.all(Array.from({length:8},()=>api.raid(request)));
    expect(results.every(item=>item.defender.raids===1)).toBe(true);
    expect(results[0].completedWaves).toEqual([0]);
    await expect(api.raid({...request,result:result==="win"?"loss":"win"})).rejects.toThrow("does not match");
    await expect(api.raid({...request,dateSeed:"2026-11-28"})).rejects.toThrow("new daily");
  });
  it("increments streaks only on successful consecutive dates, not same-day replay", async () => {
    const store=createMemoryStore();
    const play=async(date:Date)=>{
      const api=createApi(store,{playerId:"alice"},date), daily=await api.daily();
      const wave=WAVES.findIndex(troops=>simulateRaid(daily.fortress!.grid,troops).result==="win");
      expect(wave).toBeGreaterThanOrEqual(0);
      return api.raid({dateSeed:daily.dateSeed,fortressId:daily.fortress!.id,wave,result:"win"});
    };
    expect((await play(now)).streak.current).toBe(1);
    expect((await play(now)).streak.current).toBe(1);
    expect((await play(new Date("2026-11-30T12:00:00Z"))).streak.current).toBe(2);
    expect((await play(new Date("2026-12-02T12:00:00Z"))).streak.current).toBe(1);
  });
  it("rejects malformed input and derives player identity from the trusted session", async () => {
    const store=createMemoryStore();
    const api=createApi(store,{playerId:null},now);
    await expect(api.submit({dateSeed:day,grid:createStarterGrid(),playerId:"spoofed"})).rejects.toThrow("Sign in");
    const response=await handleApiRequest(new Request("http://app/api/submit-fortress",{method:"POST",body:"{"}),store,{playerId:"alice"},now);
    expect(response.status).toBe(400);
    const response2=await handleApiRequest(new Request("http://app/api/submit-fortress",{method:"POST",body:JSON.stringify({dateSeed:day,grid:null})}),store,{playerId:"alice"},now);
    expect(response2.status).toBe(400);
  });
  it("posts a verified summary once, even when the share button is retried", async () => {
    const comment=vi.fn(async()=>"t1_verified");
    const api=createApi(createMemoryStore(),{playerId:"alice",postId:"t3_post",comment},now);
    await expect(api.share()).rejects.toThrow("Complete a community raid");
    const daily=await api.daily();
    await api.raid({dateSeed:day,fortressId:daily.fortress!.id,wave:0,result:simulateRaid(daily.fortress!.grid,WAVES[0]).result});
    expect(await api.share()).toEqual({commentId:"t1_verified"});
    expect(await api.share()).toEqual({commentId:"t1_verified"});
    expect(comment).toHaveBeenCalledTimes(1);
  });
});
