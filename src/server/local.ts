// Local-only transport. This module is imported by Vite, never the Devvit bundle.
import { randomUUID } from "node:crypto";
import { readFile, writeFile, rename } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { createMemoryStore } from "./store";
import { handleApiRequest } from "./router";

export function localApi(): Plugin {
  const filename = new URL("../../.bastion-local.json", import.meta.url);
  const storeReady = readFile(filename, "utf8").then(text => JSON.parse(text) as Record<string, unknown>).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return {}; throw error;
  }).then(initial => createMemoryStore(initial, async values => {
    await writeFile(new URL(`${filename.href}.tmp`), JSON.stringify(values));
    await rename(new URL(`${filename.href}.tmp`), filename);
  }));
  const middleware = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url?.startsWith("/api/")) return next();
    try {
      const cookie = req.headers.cookie?.match(/(?:^|;\s*)bastion_player=([a-z0-9-]+)/i)?.[1];
      const playerId = cookie ?? `local-${randomUUID()}`;
      if (!cookie) res.setHeader("Set-Cookie", `bastion_player=${playerId}; HttpOnly; SameSite=Lax; Path=/; Max-Age=31536000`);
      let body = "";
      for await (const chunk of req) { body += chunk.toString(); if (body.length > 32_768) { res.writeHead(413).end(); return; } }
      const request = new Request(`http://localhost${req.url}`, { method: req.method, ...(body ? { body, headers: { "Content-Type": "application/json" } } : {}) });
      const response = await handleApiRequest(request, await storeReady, { playerId, local: true });
      res.writeHead(response.status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(await response.text());
    } catch (error) {
      console.error(error); res.writeHead(500, { "Content-Type": "application/json" }).end(JSON.stringify({ ok: false, error: "Local server could not load or save data." }));
    }
  };
  return { name: "bastion-local-api", configureServer(server) { server.middlewares.use(middleware); }, configurePreviewServer(server) { server.middlewares.use(middleware); } };
}
