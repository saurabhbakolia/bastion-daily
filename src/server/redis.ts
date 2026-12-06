import { redis } from "@devvit/redis";
import type { Store } from "./store";

/** Optimistic Redis transactions keep a raid, defender stats, and streak in sync. */
export const redisStore: Store = {
  async read<T>(key: string, fallback: T) {
    const raw = await redis.get(key);
    return raw === undefined ? fallback : JSON.parse(raw) as T;
  },
  async atomic<T>(keys: string[], update: (values: Record<string, unknown>) => { value: T; writes: Record<string, unknown> }) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const transaction = await redis.watch(...keys);
      let started = false;
      let finished = false;
      try {
        // TxClient.get queues commands rather than returning values. Watch first,
        // then read through the regular client; EXEC verifies the watched keys.
        const raw = await redis.mGet(keys);
        const change = update(Object.fromEntries(keys.map((key, i) => [key, raw[i] == null ? undefined : JSON.parse(raw[i]!)])));
        const entries = Object.entries(change.writes);
        if (!entries.length) { await transaction.unwatch(); finished = true; return change.value; }
        await transaction.multi(); started = true;
        for (const [key, value] of entries) {
          if (!keys.includes(key)) throw new Error("Transaction wrote an unwatched key");
          await transaction.set(key, JSON.stringify(value));
          if (!key.includes(":streak:")) await transaction.expire(key, 60 * 60 * 24 * 14);
        }
        const result = await transaction.exec(); finished = true;
        // This SDK returns an empty array when a watched-key conflict aborts EXEC.
        if (result?.length) return change.value;
      } finally {
        if (!finished) {
          if (started) await transaction.discard(); else await transaction.unwatch();
        }
      }
    }
    throw new Error("The daily pool is busy. Please retry.");
  }
};
