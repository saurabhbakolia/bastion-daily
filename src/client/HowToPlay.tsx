import { useRef, useState } from "react";
import overviewImage from "./assets/how-to-play.png";
import buildImage from "./assets/how-to-build.png";
import { CELL_COST } from "../shared/rules";
import { FortressCell as Cell } from "../shared/types";

const pages = ["Start here", "Build & test", "Raid & share", "All controls"];

export function HowToPlay({ budget, onClose, practice, standalone }: { budget: number; onClose: () => void; practice?: boolean; standalone?: boolean }) {
  const [step, setStep] = useState(0);
  const content = useRef<HTMLElement>(null);
  const changeStep = (next: number) => {
    setStep(next);
    requestAnimationFrame(() => {
      content.current?.focus({ preventScroll: true });
      content.current?.closest("dialog")?.scrollTo({ top: 0 });
    });
  };

  return <div className="how-to-play">
    {practice && <p className="guide-tip">You are in browser practice. Build, test all three waves, and copy your results here. Publishing, community raids, rankings, and streaks are available in the Reddit game.</p>}
    <nav className="guide-nav" aria-label="How to Play sections">
      {pages.map((title, index) => <button key={title} aria-pressed={index === step} onClick={() => changeStep(index)}>{index + 1}. {title}</button>)}
    </nav>
    <section ref={content} tabIndex={-1} className="guide-page" aria-label={pages[step]}>
      {step === 0 && <>
        <h3>Your little castle needs you!</h3>
        <p>Build a clever obstacle course to stop an army from reaching your castle. Try ideas, watch the battle, and make your fortress stronger.</p>
        <figure><img src={overviewImage} width="944" height="688" alt="Bastion Daily game screen with six numbered markers for modes, the board, defenses, battle buttons, tools, and results." /><figcaption>Example desktop screen. On a phone, tools sit above the board and How to Play sits at the bottom.</figcaption></figure>
        <ol className="guide-map">
          <li><b>Pick a mode:</b> Build your fortress or Raid someone else's.</li>
          <li><b>The board:</b> Tap a tile to build. Spawn tiles mark enemy entrances; the tall castle is your Keep.</li>
          <li><b>Your defenses:</b> Choose a wall, trap, archer, or barricade.</li>
          <li><b>Try a battle:</b> Test all three waves, or simulate just one.</li>
          <li><b>Your tools:</b> Open help, restart, undo an edit, or check the leaderboard.</li>
          <li><b>Results & next steps:</b> See what happened, publish your fortress, or share a summary.</li>
        </ol>
        <p className="guide-tip">Your first mission: choose Archer, tap an empty tile, then press Test Defense!</p>
      </>}
      {step === 1 && <>
        <h3>Build, watch, improve</h3>
        <ol>
          <li>Choose <b>Build</b>. You have <b>{budget} gold in total</b>. The starting defenses already use some of it; the gold counter shows what is left.</li>
          <li>Choose a defense card, then tap a tile. Tap the same defense again to remove it and get its gold back. Replacing a different defense refunds the old one's cost.</li>
          <li>Keep a path open from every Spawn tile to the Keep. Spawn tiles and the Keep cannot move. The game tells you if an edit blocks a path or costs too much.</li>
          <li>Press <b>Test Defense</b> to try all three waves. Or choose a <b>Wave</b> and press <b>Simulate</b> to try just that one.</li>
          <li>If you see <b>Defense held</b>, your castle survived! If you see <b>Keep breached</b>, try a new layout. Practice as often as you like.</li>
        </ol>
        <figure><img src={buildImage} width="942" height="105" alt="Close-up of Wall, Spike Trap, Archer, and Barricade cards beside Test Defense and Simulate." /><figcaption>Pick a defense on the left. Start a test on the right.</figcaption></figure>
        <dl className="guide-controls">
          <dt>Wall · {CELL_COST[Cell.Wall]} gold</dt><dd>Blocks troops and arrows. Make enemies take a longer route!</dd>
          <dt>Spike Trap · {CELL_COST[Cell.SpikeTrap]} gold</dt><dd>Hurts enemies standing on its tile.</dd>
          <dt>Archer · {CELL_COST[Cell.Archer]} gold</dt><dd>Shoots along a row or column, up to three tiles away. Walls block its shots.</dd>
          <dt>Barricade · {CELL_COST[Cell.Barricade]} gold</dt><dd>Makes an enemy pause for one battle tick.</dd>
        </dl>
        <p className="guide-tip">Happy with your fortress? Press Publish Fortress so other players can face it. Choose carefully: you get one published layout per day!</p>
      </>}
      {step === 2 && <>
        <h3>Challenge the community</h3>
        <ol>
          <li>Press <b>Publish Fortress</b> to put your defense in today's community pool. Your published layout stays fixed for the day, but you can still change your draft for practice.</li>
          <li>Choose <b>Raid</b> to see your assigned opponent. If the community pool is quiet, you may face the training fortress.</li>
          <li>Choose a <b>Wave</b>, then press <b>Simulate</b>. The army attacks automatically; you watch rather than steer the troops. You cannot edit someone else's fortress.</li>
          <li><b>Raid victory</b> means you broke through their Keep. <b>Raid repelled</b> means their defense stopped you. Try all three waves!</li>
          <li>{standalone ? <>After a raid, choose <b>Copy Summary</b> to copy your result and share it wherever you like. Nothing is posted automatically.</> : <>After a saved raid, choose <b>Share to Comments</b> to post your verified summary as your Reddit account. Outside Reddit, <b>Copy Summary</b> lets you copy the result yourself.</>}</li>
        </ol>
        <h4>Come back tomorrow</h4>
        <p>Each new day lets you publish a new fortress and face a new daily assignment. A successful community raid earns a streak day. Win on consecutive days to keep it growing; repeated wins today do not add extra days.</p>
        <p>Days reset at midnight UTC (5:30 AM in India). The daily number identifies the day. The Waves counter shows completed practice waves in Build mode and saved raid waves in Raid mode.</p>
        <p className="guide-tip">{standalone ? "Open Account and sign in to publish fortresses, save raids, and keep your streak across devices. Use Copy Summary to share results yourself." : "Sign in to Reddit to publish, save raids, and share comments."} Practice does not change community scores. Replaying the same raid wave does not count twice.</p>
      </>}
      {step === 3 && <>
        <h3>Every button, explained</h3>
        <dl className="guide-controls">
          <dt>Build / Raid</dt><dd>Switch between editing your defense and watching an attack on your assigned opponent. Your draft stays safe when switching.</dd>
          <dt>Wave / Today's Challengers</dt><dd>Pick wave 1, 2, or 3. The challenger list shows the kinds of troops across the waves.</dd>
          <dt>Speed · 1× / 2× / 4×</dt><dd>Choose how fast the battle plays. Speed changes the animation, not who wins.</dd>
          <dt>Stop</dt><dd>End a replay early. An unfinished replay records no new result.</dd>
          <dt>Undo</dt><dd>Take back your last build edit.</dd>
          <dt>Restart</dt><dd>In Build, restore your published layout or the starter board. In Raid, reset the replay. Saved results stay saved.</dd>
          <dt>Leaderboard</dt><dd>See today's top community defenses. Their win rate is how often they stopped attackers. A dash means no raids yet. Training fortresses are left out.</dd>
          <dt>Defense Win Rate / Practice win rate</dt><dd>The ribbon shows the selected fortress's recorded defense rate, or your practice rate when there are no recorded raids. A raid victory is a loss for the defender!</dd>
          <dt>Publish Fortress / Published</dt><dd>Save one fixed layout each day. Published means today's layout is already saved.</dd>
          <dt>Share to Comments / Copy Summary</dt><dd>Share a saved raid publicly when you choose, or copy a result to paste yourself. If copying is unavailable, a selectable summary appears.</dd>
          <dt>Retry connection / Retry save</dt><dd>Try again after a connection or save problem. Save your pending raid before starting another one.</dd>
          <dt>Support & privacy</dt><dd>{standalone ? "Learn about saved data and send a private bug, safety, or data request to the app operator." : "Learn about saved data, report a problem, or ask about your data through the hosting community's moderators."}</dd>
          {standalone && <><dt>Account / Sign in</dt><dd>Create an email/password account, sign in, recover or change your password, or sign out. Guests can practice; saved community progress belongs to your account.</dd></>}
          <dt>Close · ×</dt><dd>Return to the game. You can also press Escape or tap outside the guide.</dd>
        </dl>
        <p className="guide-tip">A faded button is waiting for something: finish the replay, sign in, save a pending result, or fix an invalid layout. Read the message at the bottom for clues.</p>
      </>}
    </section>
    <div className="guide-pagination">
      <button disabled={step === 0} onClick={() => changeStep(step - 1)}>← Back</button>
      <span>{step + 1} / {pages.length}</span>
      {step < pages.length - 1 ? <button onClick={() => changeStep(step + 1)}>Next →</button> : <button onClick={onClose}>Let's play!</button>}
    </div>
  </div>;
}
