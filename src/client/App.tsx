import { useEffect, useRef, useState } from "react";
import { simulateRaid } from "../shared/engine";
import { CELL_COST, createStarterGrid, DAILY_BUILD_BUDGET, gridCost, validateFortress, WAVES } from "../shared/rules";
import { FortressCell as Cell, type DailyChallenge, type FortressGrid, type FortressRanking, type RaidResult, type RaidResultResponse, type ShareResponse, type SubmitFortressResponse } from "../shared/types";
import { api } from "./api";
import { GameRenderer } from "./GameRenderer";
import { BuildIcon } from "./Sprites";
import { useReplay } from "./useReplay";
import { SupportPrivacy } from "./SupportPrivacy";
import { HowToPlay } from "./HowToPlay";
import { Account } from "./Account";
import { getStandaloneClient, standaloneMode } from "./standaloneAuth";

type Mode = "build" | "raid";
const BUILD_ITEMS = [Cell.Wall, Cell.SpikeTrap, Cell.Archer, Cell.Barricade] as const;
const label = (cell: Cell) => cell === Cell.SpikeTrap ? "Spike Trap" : cell;
type Outcome = { result: RaidResult; mode: Mode; wave: number; saved: boolean };
type Panel = "help" | "leaderboard" | "summary" | "support" | "account" | null;

export function App() {
  const [daily, setDaily] = useState<DailyChallenge>();
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [mode, setMode] = useState<Mode>("build");
  const [draft, setDraft] = useState<FortressGrid>(createStarterGrid);
  const [history, setHistory] = useState<FortressGrid[]>([]);
  const [selected, setSelected] = useState<Cell>(Cell.Wall);
  const [wave, setWave] = useState(0);
  const [speed, setSpeed] = useState(1);
  const replay = useReplay(speed);
  const [outcome, setOutcome] = useState<Outcome>();
  const [tests, setTests] = useState<Record<number, RaidResult>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [panel, setPanel] = useState<Panel>(null);
  const [rankings, setRankings] = useState<FortressRanking[]>([]);
  const [rankingError, setRankingError] = useState("");
  const [rankingLoading, setRankingLoading] = useState(false);
  const [shared, setShared] = useState(false);
  const [unsavedRaid, setUnsavedRaid] = useState<Outcome>();
  const [accountRecovery, setAccountRecovery] = useState(false);
  const sessionPlayer = useRef<string | null | undefined>(undefined);
  const sessionEpoch = useRef(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const lock = replay.playing || busy;
  const budget = daily?.buildBudget ?? DAILY_BUILD_BUDGET;
  const grid = mode === "build" ? draft : daily?.fortress?.grid ?? draft;
  const spent = gridCost(grid);
  const validation = validateFortress(draft, budget);
  const testCount = Object.keys(tests).length;
  const completed = mode === "build" ? testCount : daily?.completedWaves.length ?? 0;
  const defense = mode === "build" ? daily?.ownFortress : daily?.fortress;
  const rate = defense?.raids ? `${Math.round(defense.wins / defense.raids * 100)}%` : mode === "build" && testCount ? `${Math.round(Object.values(tests).filter(result => result === "loss").length / testCount * 100)}%` : "—";
  const rateCaption = mode === "build" && !defense?.raids && testCount ? "Practice win rate" : "Defense Win Rate";

  useEffect(() => {
    if (!standaloneMode) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    getStandaloneClient().then(client => {
      if (cancelled) return;
      const {data} = client.auth.onAuthStateChange((event, session) => {
        if (event === "PASSWORD_RECOVERY") { setAccountRecovery(true); setPanel("account"); }
        const player = session?.user.id ?? null;
        if (sessionPlayer.current !== undefined && player !== sessionPlayer.current) {
          sessionEpoch.current++;
          replay.cancel(); setDaily(undefined); setDraft(createStarterGrid()); setHistory([]);
          setMode("build"); setWave(0); setTests({}); setOutcome(undefined);
          setUnsavedRaid(undefined); setShared(false); setBusy(false); setNotice("");
          setReload(value => value + 1);
        }
        sessionPlayer.current = player;
      });
      unsubscribe = () => data.subscription.unsubscribe();
    }).catch(() => { /* The daily loader and account panel expose retryable errors. */ });
    return () => { cancelled = true; unsubscribe?.(); };
  }, [reload, replay.cancel]);

  useEffect(() => {
    const controller = new AbortController();
    setLoadError("");
    api<DailyChallenge>("daily", undefined, controller.signal).then(data => {
      setDaily(data);
      let restored: unknown;
      try { restored = JSON.parse(localStorage.getItem(`bastion:draft:${data.dateSeed}:${data.playerId}`) ?? "null"); } catch { /* Private browsing may disable local storage. */ }
      setDraft(restored && !validateFortress(restored, data.buildBudget) ? restored as FortressGrid : data.ownFortress?.grid ?? createStarterGrid());
    }).catch(error => { if (!controller.signal.aborted) setLoadError(error.message); });
    return () => controller.abort();
  }, [reload]);

  useEffect(() => {
    if (!daily) return;
    try { localStorage.setItem(`bastion:draft:${daily.dateSeed}:${daily.playerId}`, JSON.stringify(draft)); } catch { /* Server submissions remain available without local storage. */ }
  }, [draft, daily]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (panel && dialog && !dialog.open) dialog.showModal();
    if (!panel && dialog?.open) dialog.close();
  }, [panel]);

  const clearReplay = () => { replay.cancel(); setOutcome(undefined); setShared(false); };
  const switchMode = (next: Mode) => {
    if (lock || unsavedRaid) return;
    clearReplay(); setMode(next); setWave(0); setNotice(next === "raid" ? "Raid the community fortress. Your draft is kept safe." : "Choose a defense, then click a tile. Click the same defense to remove it.");
  };
  const place = (x: number, y: number) => {
    if (lock || mode !== "build") return;
    const cell = draft[y][x];
    if (cell === Cell.Spawn || cell === Cell.Keep) return;
    const next = draft.map(row => [...row]); next[y][x] = cell === selected ? Cell.Empty : selected;
    const error = validateFortress(next, budget);
    if (error) { setNotice(error); return; }
    setHistory(previous => [...previous.slice(-49), draft]); setDraft(next); clearReplay(); setTests({}); setNotice(`${label(selected)} ${next[y][x] === Cell.Empty ? "removed" : "placed"}. ${budget - gridCost(next)} gold remaining.`);
  };
  const undo = () => {
    if (lock || mode !== "build" || !history.length) return;
    setDraft(history[history.length - 1]); setHistory(history.slice(0,-1)); setTests({}); clearReplay(); setNotice("Last build change undone.");
  };
  const restart = () => {
    if (busy || unsavedRaid) return;
    clearReplay(); setWave(0); setTests({});
    if (mode === "build") { setHistory(previous => [...previous, draft]); setDraft(daily?.ownFortress?.grid ?? createStarterGrid()); }
    setNotice(mode === "build" ? "Fortress restored. Undo is available." : "Replay reset. Saved daily progress is unchanged.");
  };

  const saveRaid = async (finished: Outcome) => {
    if (!daily?.fortress) return;
    const epoch = sessionEpoch.current;
    setBusy(true);
    try {
      const saved = await api<RaidResultResponse>("raid-result", { fortressId: daily.fortress.id, result: finished.result, wave: finished.wave, dateSeed: daily.dateSeed });
      if (epoch !== sessionEpoch.current) return;
      setDaily(current => current && ({ ...current, streak: saved.streak, completedWaves: saved.completedWaves, fortress: current.fortress && { ...current.fortress, raids: saved.defender.raids, wins: saved.defender.wins } }));
      setOutcome({ ...finished, saved: true }); setUnsavedRaid(undefined); setNotice("Raid verified and saved. Replays won't count twice.");
    } catch (error) { if (epoch !== sessionEpoch.current) return; setUnsavedRaid(finished); setNotice(`Result not saved: ${(error as Error).message}`); }
    finally { if (epoch === sessionEpoch.current) setBusy(false); }
  };

  const simulate = (testAll = false) => {
    if (lock || unsavedRaid) return;
    const runMode = testAll ? "build" : mode;
    const runGrid = runMode === "build" ? draft : daily?.fortress?.grid;
    if (!runGrid) { setNotice("No community fortress is available yet."); return; }
    if (runMode === "build" && validation) { setNotice(validation); return; }
    if (testAll) { setMode("build"); setTests({}); }
    setOutcome(undefined); setShared(false); setNotice(runMode === "build" ? "Practice run — community statistics are not affected." : "Raiding today's community fortress…");
    const runWave = (index: number) => {
      setWave(index);
      const simulation = simulateRaid(runGrid, WAVES[index]);
      replay.play(simulation, () => {
        if (runMode === "build") setTests(current => ({ ...current, [index]: simulation.result }));
        if (testAll && index < WAVES.length - 1) { runWave(index + 1); return; }
        const finished: Outcome = { result: simulation.result, mode: runMode, wave: index, saved: false };
        setOutcome(finished);
        if (runMode === "raid" && daily?.playerId) void saveRaid(finished);
        else setNotice(runMode === "build" ? (daily?.practice ? "Practice complete. Change your layout and try again!" : "Practice complete. Publish your fortress for community raids.") : "Practice complete. Sign in to save your raid.");
      });
    };
    runWave(testAll ? 0 : wave);
  };

  const publish = async () => {
    if (!daily || lock || validation) return;
    const epoch = sessionEpoch.current;
    setBusy(true);
    try {
      const data = await api<SubmitFortressResponse>("submit-fortress", { grid: draft, dateSeed: daily.dateSeed });
      if (epoch !== sessionEpoch.current) return;
      setDaily(current => current && ({ ...current, ownFortress: data.fortress }));
      setNotice("Fortress published! Other players can now be assigned your defense.");
    } catch (error) { if (epoch !== sessionEpoch.current) return; setNotice((error as Error).message); }
    finally { if (epoch === sessionEpoch.current) setBusy(false); }
  };

  const openLeaderboard = async () => {
    setPanel("leaderboard"); setRankingLoading(true); setRankingError("");
    try { setRankings(await api<FortressRanking[]>("leaderboard")); }
    catch (error) { setRankingError((error as Error).message); }
    finally { setRankingLoading(false); }
  };
  const summary = `Bastion Daily #${daily?.dailyNumber ?? "—"} · ${daily?.dateSeed ?? ""}\n${mode === "build" ? "Defense practice" : "Community raid"}: ${outcome ? outcome.result === "win" ? "Keep breached" : "Defense held" : "Not played"}\n${rateCaption}: ${rate} · Waves: ${completed}/3 · Streak: ${daily?.streak.current ?? 0}`;
  const share = async () => {
    if (!outcome || lock || shared || unsavedRaid) return;
    setBusy(true);
    try {
      if (daily?.canComment && outcome.mode === "raid" && outcome.saved) {
        await api<ShareResponse>("share", {}); setShared(true); setNotice("Your verified summary was posted to this Reddit post's comments.");
      } else {
        try { await navigator.clipboard.writeText(summary); setNotice("Summary copied. Paste it into a comment."); }
        catch { setPanel("summary"); setNotice("Clipboard unavailable. Select and copy your summary below."); }
      }
    } catch (error) { setNotice((error as Error).message); }
    finally { setBusy(false); }
  };
  const outcomeLabel = outcome ? outcome.mode === "raid" ? outcome.result === "win" ? "RAID VICTORY" : "RAID REPELLED" : outcome.result === "loss" ? "DEFENSE HELD" : "KEEP BREACHED" : "READY FOR BATTLE";

  return <main className="viewport h-screen w-screen overflow-hidden"><div className="game-panel">
    <header className="game-header">
      <div className="daily-cluster"><div className="small-crest" aria-hidden="true">⚔</div><div><div className="daily-pill">DAILY PUZZLE <b>#{daily?.dailyNumber ?? "—"}</b></div><p className="wave-count">Waves: <b>{completed}/3</b></p></div></div>
      <div className="title-lockup"><div className="title-crest" aria-hidden="true">⚔</div><h1><span>BASTION</span>DAILY</h1></div>
      <div className="win-ribbon"><span>{rateCaption}</span><strong>{rate}</strong><i aria-hidden="true">⌄</i></div>
    </header>

    <div className="game-body">
      <section className="battlefield" aria-label="Fortress editor and replay">
        <div className="board-toolbar"><div className="mode-switch" aria-label="Game mode">{(["build", "raid"] as Mode[]).map(value => <button title={value === "raid" && daily?.practice ? "Community raids are available in the Reddit game" : undefined} key={value} aria-pressed={mode === value} className={mode === value ? "active" : ""} disabled={lock || Boolean(unsavedRaid) || (value === "raid" && !daily?.fortress)} onClick={() => switchMode(value)}>{value === "build" ? "▦ Build" : "⚔ Raid"}</button>)}</div><div className="gold-budget">◉ <b>{budget-spent}</b><span> / {budget} gold</span></div><span className="streak">♨ {daily?.streak.current ?? 0} day streak</span>{standaloneMode && <button className="account-button" disabled={lock || Boolean(unsavedRaid)} onClick={() => setPanel("account")}>{daily?.playerId ? "Account" : "Sign in"}</button>}</div>
        <GameRenderer grid={grid} frame={replay.frame} editable={mode === "build" && !lock && Boolean(daily)} onCellClick={place} />
        <div className="replay-tools"><label>Wave <select aria-label="Select wave" value={wave} disabled={lock || Boolean(unsavedRaid)} onChange={event => { clearReplay(); setWave(Number(event.target.value)); }}><option value="0">1 · Orclings</option><option value="1">2 · Giant</option><option value="2">3 · Siege party</option></select></label><label>Speed <select aria-label="Replay speed" value={speed} onChange={event => setSpeed(Number(event.target.value))}><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option></select></label><span>{replay.frame ? `Keep ${replay.frame.keepHealth}% · Tick ${replay.frame.tick}` : mode === "raid" ? `Defender: ${daily?.fortress?.authorName ?? daily?.fortress?.author ?? "None"}` : "Click a tile to build or remove"}</span>{replay.playing && <button onClick={() => { clearReplay(); setNotice("Replay stopped. No result recorded."); }}>■ Stop</button>}</div>
      </section>
      <aside className="side-rail"><section className="challengers"><h2>Today's<br />Challengers</h2><p><span>⚔</span> Orclings <b>×12</b></p><p><span>◈</span> Giants <b>×2</b></p><p><span>♟</span> Troops <b>×2</b></p></section><section className="utility-controls"><button className="help-button" onClick={() => setPanel("help")}>How to Play <span>?</span></button><button className="metal-button restart" onClick={restart} disabled={busy || Boolean(unsavedRaid)}>↻ <span>Restart</span></button><div className="utility-pair"><button className="metal-button" onClick={undo} disabled={lock || mode !== "build" || !history.length}>↶ <small>Undo</small></button><button className="metal-button" onClick={() => void openLeaderboard()}>▥ <small>Leaderboard</small></button></div></section></aside>
    </div>

    <section className="build-bar" aria-label="Build and action bar"><div className="build-section"><div className="bar-heading"><span>Build Bar</span><small>{mode === "build" ? "SELECT A DEFENSE" : "COMMUNITY RAID"}</small></div><div className="build-items">{BUILD_ITEMS.map(item => <button className={`build-card ${selected === item && mode === "build" ? "selected" : ""}`} key={item} aria-pressed={selected === item && mode === "build"} disabled={lock || Boolean(unsavedRaid)} onClick={() => { if (mode !== "build") switchMode("build"); setSelected(item); }}><BuildIcon type={item} /><span>{label(item)}</span><small><i>◉</i> {CELL_COST[item]}</small></button>)}</div></div><div className="action-buttons"><button className="metal-button test-button" disabled={lock || !daily || Boolean(unsavedRaid)} onClick={() => simulate(true)}>TEST DEFENSE</button><button className="simulate-button" disabled={lock || !daily || Boolean(unsavedRaid) || (mode === "raid" && !daily.fortress)} onClick={() => simulate()}>{replay.playing ? "SIMULATING…" : "SIMULATE"}<span aria-hidden="true">✦</span></button></div></section>

    <footer className="game-footer"><div className="result-summary" aria-live="polite"><b>{outcomeLabel}</b><span>{rateCaption}: {rate} {daily?.practice ? "· Browser practice" : daily?.standalone ? daily.playerId ? `· ${daily.playerName}` : "· Guest" : daily?.local ? "· Local preview" : ""}</span></div><div className="footer-actions"><button title={daily?.practice ? "Publish fortresses in the Reddit game" : undefined} disabled={lock || !daily || (!daily.playerId && !standaloneMode) || Boolean(daily?.ownFortress) || Boolean(validation)} onClick={() => { if (standaloneMode && !daily?.playerId) setPanel("account"); else void publish(); }}>{daily?.ownFortress ? "✓ Published" : standaloneMode && !daily?.playerId ? "Sign in to publish" : "Publish Fortress"}</button><button disabled={!outcome || lock || shared || Boolean(unsavedRaid)} onClick={() => void share()}>{shared ? "✓ Shared" : daily?.canComment && outcome?.mode === "raid" && outcome.saved ? "Share to Comments" : "Copy Summary"}</button></div></footer>
    <div className="status-line"><div className="status-message" role="status">{loadError ? <><span>{loadError}</span><button onClick={() => setReload(value => value+1)}>Retry connection</button></> : !daily ? "Loading today's fortress…" : <><span>{notice || (daily.practice ? "Browser practice: build and test. Community play is on Reddit." : "Select a defense, then click a tile. Spawn and Keep are fixed.")}</span>{unsavedRaid && <button disabled={busy} onClick={() => void saveRaid(unsavedRaid)}>Retry save</button>}</>}</div><button className="mobile-help-button" onClick={() => setPanel("help")}>How to Play</button><button className="support-button" onClick={() => setPanel("support")}>Support &amp; privacy</button></div>

    <dialog ref={dialogRef} className={`game-dialog ${panel === "help" ? "guide-dialog" : ""}`} aria-labelledby="dialog-title" onCancel={() => setPanel(null)} onClose={() => setPanel(null)} onClick={event => { if (event.target === event.currentTarget) setPanel(null); }}><div className="dialog-heading"><h2 id="dialog-title">{panel === "account" ? "Your account" : panel === "support" ? "Support & privacy" : panel === "help" ? "How to Play" : panel === "leaderboard" ? "Daily Leaderboard" : "Your Summary"}</h2><button aria-label="Close dialog" onClick={() => setPanel(null)}>×</button></div>
      {panel === "help" && <HowToPlay standalone={standaloneMode} practice={daily?.practice} budget={budget} onClose={() => setPanel(null)} />}
      {panel === "leaderboard" && <div className="leaderboard-content">{rankingLoading ? <p>Loading defenses…</p> : rankingError ? <><p>{rankingError}</p><button className="metal-button" onClick={() => void openLeaderboard()}>Retry</button></> : !rankings.length ? <p>{daily?.practice ? "Community rankings are available in the Reddit game. Browser practice does not upload scores or fortresses." : "No community fortresses yet. Publish yours to start the leaderboard."}</p> : <ol>{rankings.map(entry => <li key={entry.fortressId}><span>{entry.author}</span><b>{entry.raids ? `${Math.round(entry.winRate*100)}%` : "—"}</b><small>{entry.wins}/{entry.raids} defenses</small></li>)}</ol>}</div>}
      {panel === "support" && <SupportPrivacy />}
      {panel === "account" && <Account recovery={accountRecovery} onRecovered={() => setAccountRecovery(false)} onPrivacy={() => setPanel("support")} />}
      {panel === "summary" && <textarea aria-label="Share summary" value={summary} readOnly onFocus={event => event.target.select()} rows={6} />}
    </dialog>
  </div></main>;
}
