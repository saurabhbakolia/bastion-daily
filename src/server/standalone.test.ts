import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createSupabaseFixture } from "../../tests/helpers/supabase-fixture";
import { createSupabaseStore } from "./supabase-store";
import { createApi } from "./api";
import { handleStandaloneRequest } from "./standalone";
import { createStarterGrid, WAVES } from "../shared/rules";
import { simulateRaid } from "../shared/engine";

let fixture: Awaited<ReturnType<typeof createSupabaseFixture>>;
const alice="11111111-1111-4111-8111-111111111111", bob="22222222-2222-4222-8222-222222222222";
const env={SUPABASE_URL:"https://test.supabase.co",SUPABASE_PUBLISHABLE_KEY:"public-test-key",SUPABASE_SECRET_KEY:"server-secret-test",CRON_SECRET:"cron-test"};
beforeAll(async()=>{fixture=await createSupabaseFixture();},30_000);
beforeEach(async()=>{await fixture.db.exec("truncate public.bastion_state,public.bastion_reports");fixture.users.clear();fixture.users.set("alice-token",{id:alice,email:"alice@example.test"});fixture.users.set("bob-token",{id:bob,email:"bob@example.test"});});
afterAll(async()=>{await fixture?.db.close();});

describe("standalone PostgreSQL backend",()=>{
  it("atomically rejects stale snapshots and rolls back unwatched writes",async()=>{
    const args={p_expected:{counter:0},p_writes:{counter:{value:1,expiresAt:null}}};
    expect((await fixture.client.rpc("bastion_commit",args)).data).toBe(true);
    expect((await fixture.client.rpc("bastion_commit",args)).data).toBe(false);
    expect((await fixture.client.rpc("bastion_commit",{p_expected:{counter:1},p_writes:{counter:{value:2,expiresAt:null},unwatched:{value:99,expiresAt:null}}})).error).toBeTruthy();
    expect(await createSupabaseStore(fixture.client).read("counter",0)).toBe(1);
  });
  it("persists multiple players, excludes self raids, verifies combat, and deduplicates concurrent results",async()=>{
    const store=createSupabaseStore(fixture.client),now=new Date("2026-12-06T12:00:00Z");
    const a=createApi(store,{playerId:alice,standalone:true,playerName:"Builder-11111111"},now);
    const b=createApi(store,{playerId:bob,standalone:true,playerName:"Builder-22222222"},now);
    const initial=await b.daily();expect(initial.fortress?.id).toContain(":training");
    await a.submit({dateSeed:"2026-12-06",grid:createStarterGrid()});
    const daily=await b.daily();expect(daily.fortress?.author).toBe(alice);
    expect((await a.daily()).fortress?.author).not.toBe(alice);
    const fortress=daily.fortress!,wave=WAVES.findIndex(troops=>simulateRaid(fortress.grid,troops).result==="win");
    expect(wave).toBeGreaterThanOrEqual(0);
    const result={dateSeed:daily.dateSeed,fortressId:fortress.id,wave,result:"win"};
    await expect(b.raid({...result,result:"loss"})).rejects.toThrow("does not match");
    await Promise.all(Array.from({length:4},()=>b.raid(result)));
    const reloaded=await createApi(createSupabaseStore(fixture.client),{playerId:bob,standalone:true},now).daily();
    expect(reloaded.fortress?.raids).toBe(1);expect(reloaded.streak.current).toBe(1);
    expect((await a.leaderboard())[0].author).toBe("Builder-11111111");
  });
  it("denies browser roles access to state and privileged RPCs",async()=>{
    for(const role of ["anon","authenticated"]) {
      await fixture.db.exec(`set role ${role}`);
      try {
        await expect(fixture.db.query("select * from public.bastion_state")).rejects.toThrow(/permission denied/);
        await expect(fixture.db.query("select public.bastion_commit('{}','{}')")).rejects.toThrow(/permission denied/);
        await expect(fixture.db.query("select * from public.bastion_reports")).rejects.toThrow(/permission denied/);
      } finally {await fixture.db.exec("reset role");}
    }
  });
  it("expires daily records while retaining streaks, then prunes expired records",async()=>{
    await fixture.db.query("insert into public.bastion_state(key,value,expires_at) values ('expired','1',now()-interval '1 day'),('streak','2',null)");
    const store=createSupabaseStore(fixture.client);
    expect(await store.read("expired",0)).toBe(0);expect(await store.read("streak",0)).toBe(2);
    const denied=await handleStandaloneRequest(new Request("http://app/api/cleanup"),env,fixture.client);expect(denied.status).toBe(401);
    const cleanup=await handleStandaloneRequest(new Request("http://app/api/cleanup",{headers:{Authorization:"Bearer cron-test"}}),env,fixture.client);expect(cleanup.status).toBe(200);
    expect((await fixture.db.query("select * from public.bastion_state where key='expired'")).rows).toHaveLength(0);
  });
  it("exposes only public config and trusts verified tokens rather than client-supplied identity",async()=>{
    const config=await handleStandaloneRequest(new Request("http://app/api/config"),env,fixture.client);
    expect(await config.text()).not.toContain(env.SUPABASE_SECRET_KEY);
    const request=(token?:string)=>new Request("http://app/api/submit-fortress",{method:"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify({dateSeed:new Date().toISOString().slice(0,10),grid:createStarterGrid(),playerId:bob})});
    expect((await handleStandaloneRequest(request(),env,fixture.client)).status).toBe(401);
    expect((await handleStandaloneRequest(request("forged-token"),env,fixture.client)).status).toBe(401);
    const signed=await handleStandaloneRequest(request("alice-token"),env,fixture.client);
    expect(signed.status).toBe(200);expect((await signed.json()).data.fortress.author).toBe(alice);
  });
  it("saves support reports privately with a per-account daily category limit",async()=>{
    const request=(token:string)=>new Request("http://app/api/report",{method:"POST",headers:{Authorization:`Bearer ${token}`},body:JSON.stringify({category:"data",message:"Please provide access to my game data.",reporter_id:bob})});
    const first=await handleStandaloneRequest(request("alice-token"),env,fixture.client);expect(first.status).toBe(200);
    expect((await handleStandaloneRequest(request("alice-token"),env,fixture.client)).status).toBe(429);
    const rows=await fixture.db.query<{reporter_id:string}>("select reporter_id from public.bastion_reports");
    expect(rows.rows[0].reporter_id).toBe(alice);
  });
});
