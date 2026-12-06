// Deployed with the shared game modules by scripts/package-edge-function.mjs.
import { handleStandaloneRequest } from "./src/server/standalone.ts";

Deno.serve(async (request: Request) => {
  try {
    const pathname=new URL(request.url).pathname;
    const index=pathname.indexOf("/api/");
    if(index<0)return Response.json({ok:false,error:"Endpoint not found."},{status:404});
    const body=request.method==="GET" || request.method==="HEAD" ? undefined : await request.text();
    if(body && new TextEncoder().encode(body).length>32_768)return Response.json({ok:false,error:"Request too large."},{status:413});
    return await handleStandaloneRequest(new Request("https://game"+pathname.slice(index),{method:request.method,headers:request.headers,body}),{
      SUPABASE_URL:Deno.env.get("SUPABASE_URL"),
      SUPABASE_PUBLISHABLE_KEY:Deno.env.get("SUPABASE_ANON_KEY"),
      SUPABASE_SECRET_KEY:Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
    });
  }catch(error){
    console.error("Game request failed",error instanceof Error?error.message:"Unknown error");
    return Response.json({ok:false,error:"Game service unavailable. Please retry."},{status:500,headers:{"Cache-Control":"no-store"}});
  }
});
