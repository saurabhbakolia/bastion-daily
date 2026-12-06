# Bastion Daily

A single-screen isometric fortress game for Reddit, built with React, TypeScript, Tailwind CSS, and Devvit Web. All artwork is inline SVG/CSS; no external assets are needed.

Players can open **Support & privacy** at the bottom of the game at any time, including when loading fails. It explains saved data and opens Reddit's message composer for a private problem report or data request to the hosting community's moderators. Players review and send the message themselves.

## Support and player data

The in-game notice describes the Reddit account IDs, published fortresses and timestamps, assignments, raid results, defense statistics, streaks, and post/comment receipts used to operate the game. Published layouts, author IDs, and defense statistics are visible to community players. Comment summaries are public and are posted only after the player chooses **Share to Comments**. The app has no advertising or third-party analytics integrations.

On Reddit, daily records expire 14 days after their last write (reads of the daily challenge also rewrite the pool and assignment). Streaks have no automatic expiry. Browser drafts remain until app storage is cleared or its location changes. Local preview uses a player cookie and a file on the developer's computer; that file has no automatic expiry.

Before hosting the game, arrange for the community moderators to monitor modmail and have a way to contact the developer. **Report a problem** and **Ask about my data** use the current Reddit community, not a hard-coded inbox; the message includes the game post link. If navigation fails, players can use the community's **Message the mods** action. Local preview directs testers to the developer running it.

Moderators should review reports, reproduce bugs when possible, escalate safety concerns, coordinate fixes with the developer, and reply in the original private thread. For data requests, verify the requester through their Reddit account before accessing records. The developer should use that installation's data tools and the key map below to locate the account's records. For deletion, remove the account's fortress from shared daily pools and its assignments, raid ledgers, streak, and comment receipts; also remove associated assignments/raid ledgers that reference a deleted fortress. Requests require manual handling; the contact button does not automatically export or erase data. Explain any effect on rankings and duplicate-comment protection. Reddit comments and modmail are separate Reddit records: players manage their posted comments on Reddit. Do not request passwords or share player records publicly.

## Run locally

### Full standalone mode on Vercel

`npm run build:vercel` enables standalone accounts and the Vercel `/api/*` function. Supabase Auth handles email/password sign-in, confirmation, password changes, and recovery. Visitors can practice; signed-in players can publish one daily defense, raid other players, save progress and streaks across devices, and use the community leaderboard. Copy Summary is the standalone sharing action. Standalone and Reddit communities/data are separate. The standard `npm run build` remains the Reddit build, and a Reddit context always uses the Reddit API transport.

To connect the live backend:

1. Create/select a Supabase project. Apply [the migration](supabase/migrations/202612060001_standalone.sql) in its SQL Editor or through Supabase migrations.
2. Keep Email authentication enabled. Set the Auth Site URL to `https://bastion-daily-peach.vercel.app/` and add that exact URL to allowed redirect URLs for confirmation/recovery. Add any other deployed origins you actually use. Configure custom SMTP for public signup and recovery emails; Supabase’s default sender is limited to authorized organization addresses.
3. Deploy the shared game backend as Supabase Edge Function `bastion-game`. Run `node scripts/package-edge-function.mjs` to package the entrypoint and shared modules, then deploy the generated files through Supabase MCP. The function verifies player tokens itself and allows guest reads. Its service-role key comes from Supabase’s built-in environment and never leaves the function. Add the three Vercel settings from [.env.example](.env.example): `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_EDGE_URL` (the project URL followed by `/functions/v1/bastion-game`). The Vercel API acts as a same-origin gateway. `/api/config` returns only public settings. For optional direct Vercel hosting, omit the edge URL and configure the server-only service key instead.
4. Deploy the current source with `vercel.json`. Its build command is `npm run build:vercel`, its static output is `dist/client`, and `api/[...path].ts` hosts the API. Apply the second migration to schedule daily cleanup inside Supabase with pg_cron. The optional direct Vercel backend also supports a separately configured `/api/cleanup` route protected by `CRON_SECRET`.
5. Test with two real confirmed accounts: publish as one, raid as the other, reload, and inspect the leaderboard. Check password recovery through the actual email link. No fallback to fake scores or browser practice occurs when the standalone backend is unavailable.

The private `bastion_state` table uses row-level security without browser access. Only the server key can read/write it. PostgreSQL `bastion_commit` compares every read version and commits all updates under transaction locks, including initially absent keys. The shared combat engine verifies raid results on the server. Daily records expire after 14 days from their last write; streaks persist. Generated Builder aliases are public; account emails are not returned by gameplay APIs.

**Operator support:** Monitor `bastion_reports` in Supabase for bug, safety, and data requests. Reports are authenticated, private, and limited to one per account/category/UTC day. Review them, contact the account owner through an appropriate private channel using their verified Auth account when needed, and resolve/remove requests once handled. Access/deletion requests require manual operator handling, including both game records and Supabase Auth; the report form does not automatically erase records. Avoid deleting another player's records or shared pools. When deleting a player's fortress, remove its dependent assignments/raid ledgers too. No email is sent automatically by the report endpoint.

**Standalone verification:** `npm test` runs the PostgreSQL migration, access control, persistence, expiry, identity, support, and concurrent-raid checks using PGlite. For browser integration tests, build with `npm run build:vercel`, then run `npm run test:standalone:serve` in one terminal and `STANDALONE_TEST=true PLAYWRIGHT_BASE_URL=http://127.0.0.1:4180 npx playwright test tests/standalone.spec.ts` in another. This local harness uses real PostgreSQL and simulated Supabase Auth; it sends no emails and cannot replace the live Supabase email/auth checks.

### Optional browser-only practice

`npm run build:practice` produces the old backend-free practice mode. Serve `dist/client` with a static server, then use `PRACTICE_TEST=true PLAYWRIGHT_BASE_URL=http://127.0.0.1:4174 npx playwright test tests/practice.spec.ts` to verify it. Browser practice saves only drafts on the device and never calls the game API. Publishing, raids, rankings, and streaks require standalone or Reddit hosting.

### Local Reddit preview

Requires Node 22.18+ and npm.

```sh
npm install
npm run dev
```

Open <http://localhost:5173>. Vite serves both the UI and the API. Local players get an HttpOnly cookie identity; local data is persisted to the ignored `.bastion-local.json` file. Local mode is explicit and never used as a fallback for failed production Redis requests. Comment sharing becomes **Copy Summary** outside Reddit.

```sh
npm run check
npm test
npx playwright install chromium
npm run test:ui # requires npm run dev in another terminal
npm run build
```

The build produces `dist/client` and a CommonJS Devvit server at `dist/server/index.cjs`. `devvit.json` declares both entry points, Redis, and the user-comment permission. Use the Devvit CLI's playtest workflow with your Reddit app/subreddit to verify hosting and comments; nothing is published by the local build or tests.

## Controls

### Create a playable Reddit post

After building, uploading, and installing the app with Devvit playtest, open your test subreddit as a moderator. In the community's **…** menu, choose **Create Bastion Daily game post**. The app creates an Interactive Post using the default game entrypoint and opens it. Refresh the subreddit after installing an update if the action is missing. The server checks moderator membership before creating a post. The ordinary Reddit **Create Post** button creates a regular post, not this game experience.

Open **How to Play** for a four-part illustrated guide: a numbered tour of the real game screen, building and testing, community raids and sharing, and every navigation control. On phones, the labeled button sits at the bottom beside **Support & privacy**. The guide works even if the game connection fails. To refresh the screenshots after UI changes, start the local dev server and run `node scripts/capture-how-to-play.mjs`; the capture script uses fixed example data without reading or changing player records.

- **Build:** Select Wall (2 gold), Spike Trap (3), Archer (3), or Barricade (5), then click a tile. Click the same structure to remove it; replacing another structure refunds its cost. Keep/Spawn tiles are fixed. Over-budget edits and blocked spawn paths are rejected without changing the board.
- **Undo / Restart:** Restore the last edit or the starter/published layout. Restart cancels a playing replay. It never deletes published data or recorded raids.
- **Test Defense:** Play all three waves against the draft. **Simulate:** Play the selected wave. Practice outcomes do not update community statistics.
- **Raid:** Attack the day's assigned community fortress. Completion is verified on the server and saved once per player, fortress, wave, and UTC date. Replays do not inflate statistics. Failed saves retain a Retry Save action.
- **Publish Fortress:** Save one immutable defense to the daily community pool. Publishing the same layout again is idempotent; a different published layout must wait until tomorrow. Drafts remain editable for practice.
- **Leaderboard:** Read today's real defender win rates. New defenses show no win rate until raided.
- **Share to Comments:** After a verified community raid, post a server-generated summary as the signed-in Reddit user, in the current post. Repeated requests return the original receipt. No comments are sent automatically. Outside Reddit, Copy Summary uses the clipboard or a selectable text fallback.

Streaks count consecutive UTC dates with a successful community raid. Repeated wins/losses on the same date cannot double-count or erase that day's earned streak. The initial training fortress fills an otherwise empty pool and is excluded from community rankings. Daily numbers are derived from UTC dates, not hard-coded; the banner shows real statistics rather than the reference image's sample 78%.

## Layout and simulation

- [Client](src/client): fixed-height responsive screen, vector sprites, editable isometric SVG board, replay controller, and dialogs. The sidebar becomes a compact mobile strip. Playback supports 1×/2×/4×, stop, and reduced-motion preferences.
- [Shared](src/shared): public types, prices, three troop waves, runtime layout validation, deterministic BFS, and tick-based combat. Raiders/Tanks enter through alternating Spawn tiles. Walls block paths and archer line of sight; traps hurt; archers shoot along axes up to three cells; barricades delay movement for one tick. `win` means the attacker destroyed the Keep; `loss` means the defender held.
- [Server](src/server): trusted Devvit request identity, route/error handling, Redis transactions, and a separate local-only persistent adapter.

## API and Redis schema

All routes return `{ ok, data?, error? }` with appropriate HTTP errors. Request identity comes from Devvit context, never a client-supplied player ID.

| Endpoint | Payload / response |
| --- | --- |
| `GET /api/daily` | UTC `dateSeed`, `dailyNumber`, `buildBudget`, assigned `fortress`, `ownFortress`, player/streak/progress, comment capability |
| `POST /api/submit-fortress` | `{ dateSeed, grid }` → fortress and remaining budget |
| `POST /api/raid-result` | `{ dateSeed, fortressId, wave, result }` → verified result, defender stats, streak, completed waves |
| `GET /api/leaderboard` | Today's top 20 community defenses |
| `POST /api/share` | `{}` → comment receipt, generated from stored raid results |

Keys are centralized in [store.ts](src/server/store.ts):

| Key | Value |
| --- | --- |
| `bastion:v2:pool:DATE` | Daily fortress records, bounded to 500 submissions |
| `bastion:v2:assignment:DATE:PLAYER` | Stable per-player random community assignment, excluding their own fortress |
| `bastion:v2:raids:DATE:PLAYER:FORTRESS` | Verified result per wave; idempotency ledger |
| `bastion:v2:streak:PLAYER` | Current/best winning streak and last successful UTC date |
| `bastion:v2:share:POST:DATE:PLAYER` | Comment claim/receipt preventing repeated posts |

The Devvit adapter uses WATCH/MULTI/EXEC with bounded retries. Daily records expire after 14 days; streaks persist. A comment claim is held if Reddit returns an ambiguous failure, preventing a potentially duplicated external post. Legacy prototype pool keys are not migrated automatically.
