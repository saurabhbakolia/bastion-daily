import {afterEach,describe,expect,it,vi} from "vitest";
import {proxyStandaloneRequest} from "./edge-proxy.js";

const env={SUPABASE_URL:"https://example.supabase.co",SUPABASE_PUBLISHABLE_KEY:"public-key",SUPABASE_EDGE_URL:"https://example.supabase.co/functions/v1/bastion-game",SUPABASE_SECRET_KEY:"never-forward-this"};
afterEach(()=>vi.unstubAllGlobals());
describe("standalone gateway",()=>{
  it("exposes public config without a database key or backend call",async()=>{
    const fetch=vi.fn();vi.stubGlobal("fetch",fetch);
    const r=await proxyStandaloneRequest(new Request("http://app/api/config"),env);
    expect(r.status).toBe(200);expect(await r.text()).not.toContain(env.SUPABASE_SECRET_KEY);expect(fetch).not.toHaveBeenCalled();
  });
  it("forwards only the caller bearer token and public apikey to the configured project",async()=>{
    const fetch=vi.fn(async()=>Response.json({ok:true,data:{saved:true}}));vi.stubGlobal("fetch",fetch);
    const r=await proxyStandaloneRequest(new Request("http://app/api/raid-result",{method:"POST",headers:{Authorization:"Bearer player-session",Cookie:"private-cookie"},body:'{"wave":0}'}),env);
    expect(r.status).toBe(200);const [url,options]=fetch.mock.calls[0] as unknown as [string,RequestInit];
    expect(url).toBe(env.SUPABASE_EDGE_URL+"/api/raid-result");
    const headers=new Headers(options.headers);expect(headers.get("Authorization")).toBe("Bearer player-session");expect(headers.get("apikey")).toBe("public-key");expect(headers.has("Cookie")).toBe(false);
    expect(JSON.stringify(options)).not.toContain(env.SUPABASE_SECRET_KEY);
  });
  it("preserves authorization failures and does not turn them into practice mode",async()=>{
    vi.stubGlobal("fetch",vi.fn(async()=>Response.json({ok:false,error:"Please sign in again"},{status:401})));
    const r=await proxyStandaloneRequest(new Request("http://app/api/daily"),env);expect(r.status).toBe(401);
    expect(await r.text()).toContain("Please sign in again");
  });
});
