import { context } from "@devvit/web/client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const standaloneMode = import.meta.env.VITE_STANDALONE_MODE === "true" && !context?.subredditName;
let pending: Promise<SupabaseClient> | undefined;

export function getStandaloneClient(): Promise<SupabaseClient> {
  if (!standaloneMode) return Promise.reject(new Error("Accounts are available in the standalone game."));
  pending ??= (async () => {
    const response = await fetch("/api/config", { cache: "no-store" });
    const config = await response.json();
    if (!response.ok || !config.url || !config.publishableKey) throw new Error(config.error ?? "Account service is unavailable. Please retry.");
    return createClient(config.url, config.publishableKey);
  })().catch(error => { pending = undefined; throw error; });
  return pending;
}
