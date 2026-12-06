import type { StandaloneEnvironment } from "./standalone.js";

/** Same-origin Vercel gateway; the private service key stays in Supabase. */
export async function proxyStandaloneRequest(request: Request, env: StandaloneEnvironment & {SUPABASE_EDGE_URL?: string}): Promise<Response> {
  const fail=(status:number,error:string)=>Response.json({ok:false,error},{status,headers:{"Cache-Control":"no-store"}});
  if(!env.SUPABASE_URL || !env.SUPABASE_PUBLISHABLE_KEY || !env.SUPABASE_EDGE_URL) return fail(503,"Standalone service is being configured. Please retry shortly.");
  const path=new URL(request.url).pathname;
  if(path==="/api/config" && request.method==="GET")return Response.json({url:env.SUPABASE_URL,publishableKey:env.SUPABASE_PUBLISHABLE_KEY},{headers:{"Cache-Control":"no-store"}});
  if(!["/api/daily","/api/leaderboard","/api/submit-fortress","/api/raid-result","/api/report","/api/share"].includes(path))return fail(404,"Endpoint not found.");
  if(!["GET","POST"].includes(request.method))return fail(405,"Method not allowed.");
  const base=new URL(env.SUPABASE_EDGE_URL);
  if(base.origin!==new URL(env.SUPABASE_URL).origin || !base.pathname.startsWith("/functions/v1/"))throw new Error("Invalid game backend configuration");
  const headers=new Headers({"Content-Type":"application/json",apikey:env.SUPABASE_PUBLISHABLE_KEY});
  const authorization=request.headers.get("Authorization");if(authorization)headers.set("Authorization",authorization);
  const body=request.method==="POST"?await request.text():undefined;
  if(body && Buffer.byteLength(body)>32_768)return fail(413,"Request too large.");
  try {
    const result=await fetch(env.SUPABASE_EDGE_URL.replace(/\/$/,"")+path,{method:request.method,headers,body,signal:AbortSignal.timeout(25_000),redirect:"error"});
    if(!result.headers.get("Content-Type")?.includes("application/json"))return fail(503,"Game backend unavailable. Please retry.");
    return new Response(await result.text(),{status:result.status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
  }catch{return fail(503,"Game backend unavailable. Please retry.");}
}
