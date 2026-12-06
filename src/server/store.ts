export interface Change<T> { value: T; writes: Record<string, unknown>; }
export interface Store {
  read<T>(key: string, fallback: T): Promise<T>;
  atomic<T>(keys: string[], update: (values: Record<string, unknown>) => Change<T>): Promise<T>;
}

export const KEYS = {
  pool: (day: string) => `bastion:v2:pool:${day}`,
  assignment: (day: string, player: string) => `bastion:v2:assignment:${day}:${player}`,
  progress: (day: string, player: string, fortress: string) => `bastion:v2:raids:${day}:${player}:${fortress}`,
  streak: (player: string) => `bastion:v2:streak:${player}`,
  share: (post: string, day: string, player: string) => `bastion:v2:share:${post}:${day}:${player}`
};

/** Serialized transactions used only by local development and tests. */
export function createMemoryStore(initial: Record<string, unknown> = {}, persist?: (values: Record<string, unknown>) => Promise<void>): Store {
  let values = structuredClone(initial);
  let pending: Promise<unknown> = Promise.resolve();
  return {
    async read<T>(key: string, fallback: T) { await pending; return structuredClone((values[key] ?? fallback) as T); },
    atomic<T>(keys: string[], update: (values: Record<string, unknown>) => Change<T>) {
      const task = pending.then(async () => {
        const snapshot = Object.fromEntries(keys.map(key => [key, structuredClone(values[key])]));
        const change = update(snapshot);
        const next = { ...values, ...structuredClone(change.writes) };
        await persist?.(next);
        values = next;
        return structuredClone(change.value);
      });
      pending = task.catch(() => undefined);
      return task;
    }
  };
}
