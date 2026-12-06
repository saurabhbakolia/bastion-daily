import { context } from "@devvit/web/client";
import { DAILY_BUILD_BUDGET, dailyNumber, dateSeed } from "../shared/rules";
import type { ApiResponse, DailyChallenge } from "../shared/types";
import { getStandaloneClient, standaloneMode } from "./standaloneAuth";

// Explicit build target, never a fallback for a failed Reddit backend request.
export const browserPractice = import.meta.env.VITE_PRACTICE_MODE === "true" && !context?.subredditName;

export async function api<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  if (browserPractice) {
    signal?.throwIfAborted();
    if (path === "daily" && body === undefined) {
      const today = dateSeed(new Date());
      const challenge: DailyChallenge = {
        dateSeed: today, dailyNumber: dailyNumber(today), buildBudget: DAILY_BUILD_BUDGET,
        fortress: null, ownFortress: null, playerId: null,
        streak: { playerId: "", current: 0, best: 0 }, completedWaves: [],
        canComment: false, local: false, practice: true
      };
      return challenge as T;
    }
    if (path === "leaderboard" && body === undefined) return [] as T;
    throw new Error("Community features are available in the Reddit game. This site is browser practice.");
  }
  const headers: Record<string, string> = body === undefined ? {} : { "Content-Type": "application/json" };
  if (standaloneMode) {
    const {data,error} = await (await getStandaloneClient()).auth.getSession();
    if (error) throw error;
    if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
  }
  const response = await fetch(`/api/${path}`, { method: body === undefined ? "GET" : "POST", credentials: "same-origin", headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal });
  if (!response.headers.get("Content-Type")?.includes("application/json")) throw new Error(`Game service unavailable (${response.status}). Please retry.`);
  const result = await response.json() as ApiResponse<T>;
  if (!response.ok || !result.ok || result.data === undefined) throw new Error(result.error || "The request failed. Please retry.");
  return result.data;
}
