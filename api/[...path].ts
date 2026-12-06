import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handleStandaloneRequest } from "../src/server/standalone.js";
import { proxyStandaloneRequest } from "../src/server/edge-proxy.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  try {
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) if (typeof value === "string") headers.set(key, value);
    const body = req.method === "GET" || req.method === "HEAD" ? undefined : typeof req.body === "string" ? req.body : JSON.stringify(req.body ?? {});
    if (body && Buffer.byteLength(body) > 32_768) { res.status(413).json({ ok: false, error: "Request too large." }); return; }
    const request = new Request(`https://standalone${req.url}`, { method: req.method, headers, body });
    const result = process.env.SUPABASE_EDGE_URL
      ? await proxyStandaloneRequest(request, process.env)
      : await handleStandaloneRequest(request, process.env);
    res.status(result.status).setHeader("Content-Type", "application/json");
    res.send(await result.text());
  } catch (error) {
    console.error("Standalone request failed", error instanceof Error ? error.message : "Unknown error");
    res.status(500).json({ ok: false, error: "Game service unavailable. Please retry." });
  }
}
