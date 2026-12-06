import { ApiError, createApi, type Session } from "./api.js";
import type { Store } from "./store.js";

export async function handleApiRequest(request: Request, store: Store, session: Session, now?: Date): Promise<Response> {
  const api = createApi(store, session, now);
  const path = new URL(request.url).pathname;
  try {
    let data: unknown;
    if (path === "/api/daily" && request.method === "GET") data = await api.daily();
    else if (path === "/api/leaderboard" && request.method === "GET") data = await api.leaderboard();
    else if (path === "/api/raid-result" && request.method === "POST") data = await api.raid(await request.json());
    else if (path === "/api/submit-fortress" && request.method === "POST") data = await api.submit(await request.json());
    else if (path === "/api/share" && request.method === "POST") data = await api.share();
    else throw new ApiError(404, "Endpoint not found.");
    return Response.json({ ok: true, data }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const status = error instanceof ApiError ? error.status : error instanceof SyntaxError ? 400 : 500;
    if (status === 500) console.error(error);
    return Response.json({ ok: false, error: status === 500 ? "Unable to save right now. Please retry." : error instanceof Error ? error.message : "Invalid request." }, { status });
  }
}
