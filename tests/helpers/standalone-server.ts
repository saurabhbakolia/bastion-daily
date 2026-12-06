// Local integration harness. Never used by Vercel or the Reddit app.
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { createSupabaseFixture } from "./supabase-fixture";
import { handleStandaloneRequest } from "../../src/server/standalone";

if (process.env.BASTION_TEST_SERVER !== "1") throw new Error("Test server requires BASTION_TEST_SERVER=1");
const fixture = await createSupabaseFixture();
const accounts = new Map<string,{id:string; email:string; password:string}>();
const refreshTokens = new Map<string,string>();
const origin = "http://127.0.0.1:4180";
const env = {SUPABASE_URL:`${origin}/mock-supabase`,SUPABASE_PUBLISHABLE_KEY:"fixture-public",SUPABASE_SECRET_KEY:"fixture-server-only",CRON_SECRET:"fixture-cron-only"};
const session = (account:{id:string; email:string}) => {
  const encode=(value:unknown)=>Buffer.from(JSON.stringify(value)).toString("base64url");
  const access_token=`${encode({alg:"HS256",typ:"JWT"})}.${encode({sub:account.id,aud:"authenticated",role:"authenticated",exp:Math.floor(Date.now()/1000)+3600})}.fixture`;
  const refresh_token=randomUUID();
  fixture.users.set(access_token,account);refreshTokens.set(refresh_token,account.email);
  return {access_token,refresh_token,expires_in:3600,token_type:"bearer",user:{...account,password:undefined,aud:"authenticated",role:"authenticated",created_at:new Date().toISOString(),app_metadata:{provider:"email",providers:["email"]},user_metadata:{},identities:[]}};
};
const root = resolve("dist/client");
const server=createServer(async(req,res)=>{
  try {
    const url=new URL(req.url!,origin);
    let body="";for await(const chunk of req){body+=chunk.toString();if(body.length>32768){res.writeHead(413).end();return;}}
    if(url.pathname==="/__test/reset" && req.method==="POST") {
      await fixture.db.exec("truncate public.bastion_state,public.bastion_reports");
      accounts.clear();refreshTokens.clear();fixture.users.clear();
      res.writeHead(204).end();return;
    }
    if(url.pathname.startsWith("/mock-supabase/auth/v1/")) {
      const input=body?JSON.parse(body):{};
      const authUser=fixture.users.get(req.headers.authorization?.replace(/^Bearer /,"")??"");
      const json=(status:number,data:unknown)=>{res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(data));};
      if(url.pathname.endsWith("/signup")) {
        if(accounts.has(input.email)){json(400,{msg:"Account already registered"});return;}
        const account={id:randomUUID(),email:input.email,password:input.password};accounts.set(account.email,account);json(200,session(account));return;
      }
      if(url.pathname.endsWith("/token")) {
        const email=url.searchParams.get("grant_type")==="refresh_token"?refreshTokens.get(input.refresh_token):input.email;
        const account=accounts.get(email);
        if(!account || (url.searchParams.get("grant_type")!=="refresh_token" && account.password!==input.password)){json(400,{msg:"Invalid login credentials"});return;}
        json(200,session(account));return;
      }
      if(url.pathname.endsWith("/logout")){res.writeHead(204).end();return;}
      if(url.pathname.endsWith("/recover")){json(200,{});return;}
      if(url.pathname.endsWith("/user") && authUser) {
        const account=accounts.get(authUser.email)!;if(input.password)account.password=input.password;
        json(200,session(account).user);return;
      }
      json(401,{msg:"Unauthorized"});return;
    }
    if(url.pathname.startsWith("/api/")) {
      const headers=new Headers();for(const [name,value]of Object.entries(req.headers))if(typeof value==="string")headers.set(name,value);
      const request=new Request(url,{method:req.method,headers,...(body?{body}:{})});
      const response=await handleStandaloneRequest(request,env,fixture.client);
      res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());return;
    }
    const filename=resolve(root,url.pathname==="/"?"index.html":`.${url.pathname}`);
    if(!filename.startsWith(root+sep)){res.writeHead(404).end();return;}
    const types:Record<string,string>={".html":"text/html",".js":"application/javascript",".css":"text/css",".png":"image/png"};
    res.writeHead(200,{"Content-Type":types[extname(filename)]??"application/octet-stream"});res.end(await readFile(filename));
  }catch(error){console.error(error);if(!res.headersSent)res.writeHead(500,{"Content-Type":"application/json"});res.end(JSON.stringify({ok:false,error:"Fixture request failed"}));}
});
server.listen(4180,"127.0.0.1",()=>console.log(`Standalone integration fixture ready: ${origin}`));
process.on("SIGINT",()=>{server.close();void fixture.db.close().then(()=>process.exit(0));});
