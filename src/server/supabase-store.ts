import type { SupabaseClient } from "@supabase/supabase-js";
import type { Store } from "./store.js";

type Row = { key: string; value: unknown; version: number; expires_at: string | null };
const active = (row: Row) => !row.expires_at || Date.parse(row.expires_at) > Date.now();

export function createSupabaseStore(client: SupabaseClient): Store {
  return {
    async read<T>(key: string, fallback: T) {
      const { data, error } = await client.from("bastion_state").select("key,value,version,expires_at").eq("key", key).maybeSingle();
      if (error) throw error;
      return data && active(data as Row) ? data.value as T : fallback;
    },
    async atomic<T>(keys: string[], update: Parameters<Store["atomic"]>[1]) {
      const uniqueKeys = [...new Set(keys)].sort();
      for (let attempt = 0; attempt < 8; attempt++) {
        const { data, error } = await client.from("bastion_state").select("key,value,version,expires_at").in("key", uniqueKeys);
        if (error) throw error;
        const rows = new Map((data as Row[]).map(row => [row.key, row]));
        const values = Object.fromEntries(uniqueKeys.map(key => {
          const row = rows.get(key);
          return [key, row && active(row) ? row.value : undefined];
        }));
        const change = update(values);
        const expected = Object.fromEntries(uniqueKeys.map(key => [key, rows.get(key)?.version ?? 0]));
        const writes = Object.fromEntries(Object.entries(change.writes).map(([key, value]) => {
          if (!uniqueKeys.includes(key)) throw new Error("Transaction wrote an unwatched key");
          return [key, { value, expiresAt: key.includes(":streak:") ? null : new Date(Date.now() + 14 * 86_400_000).toISOString() }];
        }));
        // Validate even read-only transactions for a consistent snapshot.
        const result = await client.rpc("bastion_commit", { p_expected: expected, p_writes: writes });
        if (result.error) throw result.error;
        if (result.data === true) return change.value as T;
        await new Promise(resolve => setTimeout(resolve, 10 * (attempt + 1) + Math.random() * 20));
      }
      throw new Error("The daily pool is busy. Please retry.");
    }
  };
}
