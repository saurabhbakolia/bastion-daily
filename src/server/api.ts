import { simulateRaid } from "../shared/engine.js";
import { createStarterGrid, DAILY_BUILD_BUDGET, dailyNumber, dateSeed, gridCost, validateFortress, WAVES } from "../shared/rules.js";
import type { CommunityFortress, DailyChallenge, DefenderStats, FortressRanking, PlayerStreak, RaidResultRequest, RaidResultResponse, ShareResponse, SubmitFortressRequest, SubmitFortressResponse } from "../shared/types.js";
import { KEYS, type Store } from "./store.js";

export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }
export interface Session { playerId: string | null; playerName?: string; standalone?: boolean; postId?: string; local?: boolean; comment?: (text: string) => Promise<string>; }
type Progress = Record<string, "win" | "loss">;
const emptyStreak = (playerId: string): PlayerStreak => ({ playerId, current: 0, best: 0 });
const stats = (fortress: CommunityFortress): DefenderStats => ({ fortressId: fortress.id, raids: fortress.raids, wins: fortress.wins, winRate: fortress.raids ? fortress.wins / fortress.raids : 0 });
const hash = (value: string) => [...value].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
function object(value: unknown): Record<string, unknown> { if (!value || typeof value !== "object" || Array.isArray(value)) throw new ApiError(400, "Expected a JSON object."); return value as Record<string, unknown>; }

export function createApi(store: Store, session: Session, now = new Date()) {
  const today = dateSeed(now), poolKey = KEYS.pool(today);
  const yesterday = dateSeed(new Date(now.getTime() - 86_400_000));
  const activeStreak = (value: PlayerStreak): PlayerStreak => ({ ...value, current: value.lastDateSeed === today || value.lastDateSeed === yesterday ? value.current : 0 });
  const player = session.playerId;
  const requirePlayer = () => { if (!player) throw new ApiError(401, session.standalone ? "Sign in to publish fortresses and save raids." : "Sign in to Reddit to save or share."); return player; };
  const requireToday = (body: Record<string, unknown>) => { if (body.dateSeed !== today) throw new ApiError(409, "A new daily puzzle is available. Reload to play it."); };
  const initialFortress = (): CommunityFortress => ({ id: `${today}:training`, author: "BastionDaily", grid: createStarterGrid(), submittedAt: `${today}T00:00:00.000Z`, raids: 0, wins: 0 });

  return {
    async daily(): Promise<DailyChallenge> {
      const assignmentKey = KEYS.assignment(today, player ?? "guest");
      const fortress = await store.atomic([poolKey, assignmentKey], values => {
        const pool = (values[poolKey] as CommunityFortress[] | undefined) ?? [initialFortress()];
        const community = pool.filter(item => item.author !== player && !item.id.endsWith(":training"));
        const eligible = community.length ? community : pool.filter(item => item.author !== player);
        const assigned = eligible.find(item => item.id === values[assignmentKey]) ?? eligible[hash(`${today}:${player ?? "guest"}`) % eligible.length] ?? null;
        return { value: assigned, writes: { [poolKey]: pool, [assignmentKey]: assigned?.id ?? null } };
      });
      const pool = await store.read<CommunityFortress[]>(poolKey, []);
      const streak = activeStreak(player ? await store.read(KEYS.streak(player), emptyStreak(player)) : emptyStreak(""));
      const progress = player && fortress ? await store.read<Progress>(KEYS.progress(today, player, fortress.id), {}) : {};
      return { dateSeed: today, dailyNumber: dailyNumber(today), buildBudget: DAILY_BUILD_BUDGET, fortress, ownFortress: pool.find(item => item.author === player) ?? null, playerId: player, streak, completedWaves: Object.keys(progress).map(Number), canComment: Boolean(session.comment && session.postId && player), local: Boolean(session.local), ...(session.standalone ? { standalone: true, playerName: session.playerName } : {}) };
    },

    async submit(input: unknown): Promise<SubmitFortressResponse> {
      const author = requirePlayer(), body = object(input); requireToday(body);
      const error = validateFortress(body.grid);
      if (error) throw new ApiError(400, error);
      const request = body as unknown as SubmitFortressRequest;
      return store.atomic([poolKey], values => {
        const pool = (values[poolKey] as CommunityFortress[] | undefined) ?? [initialFortress()];
        const existing = pool.find(item => item.author === author);
        if (existing) {
          if (JSON.stringify(existing.grid) !== JSON.stringify(request.grid)) throw new ApiError(409, "Your daily fortress is already published. Keep experimenting in Test Defense; publish a new one tomorrow.");
          return { value: { fortress: existing, remainingBudget: DAILY_BUILD_BUDGET - gridCost(existing.grid) }, writes: {} };
        }
        if (pool.length >= 500) throw new ApiError(409, "Today's fortress pool is full.");
        const fortress: CommunityFortress = { id: `${today}:${author}`, author, ...(session.playerName ? { authorName: session.playerName } : {}), grid: request.grid, submittedAt: now.toISOString(), raids: 0, wins: 0 };
        return { value: { fortress, remainingBudget: DAILY_BUILD_BUDGET - gridCost(request.grid) }, writes: { [poolKey]: [...pool, fortress] } };
      });
    },

    async raid(input: unknown): Promise<RaidResultResponse> {
      const playerId = requirePlayer(), body = object(input); requireToday(body);
      if (typeof body.fortressId !== "string" || !Number.isInteger(body.wave) || Number(body.wave) < 0 || Number(body.wave) >= WAVES.length || !["win", "loss"].includes(String(body.result))) throw new ApiError(400, "Invalid raid result.");
      const request = body as unknown as RaidResultRequest;
      const progressKey = KEYS.progress(today, playerId, request.fortressId), streakKey = KEYS.streak(playerId), assignmentKey = KEYS.assignment(today, playerId);
      return store.atomic([poolKey, progressKey, streakKey, assignmentKey], values => {
        const pool = (values[poolKey] as CommunityFortress[] | undefined) ?? [];
        const fortress = pool.find(item => item.id === request.fortressId);
        if (!fortress || fortress.author === playerId || values[assignmentKey] !== fortress.id) throw new ApiError(403, "Play your assigned community fortress.");
        const result = simulateRaid(fortress.grid, WAVES[request.wave]).result;
        if (result !== request.result) throw new ApiError(400, "The submitted result does not match the raid simulation.");
        const progress: Progress = { ...((values[progressKey] as Progress | undefined) ?? {}) };
        const streak = activeStreak((values[streakKey] as PlayerStreak | undefined) ?? emptyStreak(playerId));
        if (progress[request.wave]) return { value: { result, defender: stats(fortress), streak, completedWaves: Object.keys(progress).map(Number) }, writes: {} };
        progress[request.wave] = result;
        fortress.raids++; if (result === "loss") fortress.wins++;
        // A daily streak means a successful raid on consecutive UTC dates.
        // Replays/later losses on the same day never reset or double-increment it.
        if (result === "win" && streak.lastDateSeed !== today) {
          streak.current = streak.lastDateSeed === yesterday ? streak.current + 1 : 1;
          streak.best = Math.max(streak.best, streak.current); streak.lastDateSeed = today;
        }
        return { value: { result, defender: stats(fortress), streak, completedWaves: Object.keys(progress).map(Number) }, writes: { [poolKey]: pool, [progressKey]: progress, [streakKey]: streak } };
      });
    },

    async leaderboard(): Promise<FortressRanking[]> {
      const pool = await store.read<CommunityFortress[]>(poolKey, []);
      return pool.filter(item => !item.id.endsWith(":training")).map(item => ({ ...stats(item), author: item.authorName ?? item.author }))
        .sort((a, b) => b.winRate - a.winRate || b.raids - a.raids || a.author.localeCompare(b.author)).slice(0, 20);
    },

    async share(): Promise<ShareResponse> {
      const playerId = requirePlayer();
      if (!session.postId || !session.comment) throw new ApiError(400, "Comments are available inside a Reddit post. Use Copy Summary in local preview.");
      const assignment = await store.read<string | null>(KEYS.assignment(today, playerId), null);
      const progress = assignment ? await store.read<Progress>(KEYS.progress(today, playerId, assignment), {}) : {};
      if (!Object.keys(progress).length) throw new ApiError(400, "Complete a community raid before sharing.");
      const shareKey = KEYS.share(session.postId, today, playerId);
      const receipt = await store.atomic([shareKey], values => {
        if (values[shareKey]) return { value: values[shareKey] as { commentId?: string }, writes: {} };
        return { value: null, writes: { [shareKey]: { pending: true } } };
      });
      if (receipt?.commentId) return { commentId: receipt.commentId };
      if (receipt) throw new ApiError(409, "Your comment is still being processed; it will not be posted twice.");
      const wins = Object.values(progress).filter(result => result === "win").length;
      const pool = await store.read<CommunityFortress[]>(poolKey, []);
      const defender = pool.find(item => item.id === assignment);
      const rate = defender?.raids ? `${Math.round(defender.wins / defender.raids * 100)}%` : "—";
      const commentId = await session.comment(`Bastion Daily #${dailyNumber(today)} (${today})\n\n⚔ ${wins}/${Object.keys(progress).length} raids won · 🛡 Opponent defense win rate: ${rate}\n\nCan you breach the bastion?`);
      await store.atomic([shareKey], () => ({ value: undefined, writes: { [shareKey]: { commentId } } }));
      return { commentId };
    }
  };
}
