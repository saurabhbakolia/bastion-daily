import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";
import { handleApiRequest } from "./router.js";
import { createSupabaseStore } from "./supabase-store.js";

export interface StandaloneEnvironment {
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_SECRET_KEY?: string;
  CRON_SECRET?: string;
}
const response = (status: number, error: string) => Response.json({ ok: false, error }, { status, headers: { "Cache-Control": "no-store" } });

export async function handleStandaloneRequest(request: Request, env: StandaloneEnvironment, injectedClient?: SupabaseClient): Promise<Response> {
  const path = new URL(request.url).pathname;
  const url = env.SUPABASE_URL, publicKey = env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publicKey || !env.SUPABASE_SECRET_KEY) return response(503, "Standalone service is being configured. Please try again shortly.");
  if (path === "/api/config" && request.method === "GET") {
    return Response.json({ url, publishableKey: publicKey }, { headers: { "Cache-Control": "no-store" } });
  }
  const client = injectedClient ?? createClient(url, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  if (path === "/api/cleanup" && request.method === "GET") {
    const received = Buffer.from(request.headers.get("Authorization") ?? ""), expected = Buffer.from(`Bearer ${env.CRON_SECRET ?? ""}`);
    if (!env.CRON_SECRET || received.length !== expected.length || !timingSafeEqual(received, expected)) return response(401, "Unauthorized.");
    const result = await client.rpc("bastion_prune");
    return result.error ? response(500, "Cleanup failed.") : Response.json({ ok: true });
  }
  const authorization = request.headers.get("Authorization");
  let playerId: string | null = null;
  if (authorization) {
    if (!authorization.startsWith("Bearer ")) return response(401, "Please sign in again.");
    try {
      const { data, error } = await client.auth.getUser(authorization.slice(7));
      if (error || !data.user) return response(401, "Your session expired. Please sign in again.");
      playerId = data.user.id;
    } catch { return response(503, "Account service unavailable. Please retry."); }
  }
  if (path === "/api/report" && request.method === "POST") {
    if (!playerId) return response(401, "Sign in to send a report or data request.");
    let body: { category?: unknown; message?: unknown };
    try { body = await request.json(); } catch { return response(400, "Invalid report."); }
    if (!body || typeof body.category !== "string" || !["bug", "safety", "data"].includes(body.category) || typeof body.message !== "string" || body.message.trim().length < 10 || body.message.length > 3000) return response(400, "Choose a report type and enter 10–3000 characters.");
    const result = await client.from("bastion_reports").insert({ reporter_id: playerId, category: body.category, message: body.message.trim() }).select("id").single();
    if (result.error?.code === "23505") return response(429, "You already sent this type of report today. Please wait for review.");
    if (result.error) return response(503, "Could not save your report. Please retry.");
    return Response.json({ ok: true, data: { id: result.data.id } }, { headers: { "Cache-Control": "no-store" } });
  }
  return handleApiRequest(request, createSupabaseStore(client), { playerId, standalone: true, playerName: playerId ? `Builder-${playerId.slice(0, 8)}` : undefined });
}
