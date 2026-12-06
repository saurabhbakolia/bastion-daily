import { useState, type FormEvent } from "react";
import { api } from "./api";

export function StandaloneSupport() {
  const [category, setCategory] = useState("bug");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setStatus("");
    try {
      const receipt = await api<{id:string}>("report", {category,message});
      setMessage(""); setStatus(`Request saved for developer review. Reference: ${receipt.id}`);
    } catch (error) { setStatus(error instanceof Error ? error.message : "Could not save your request."); }
    finally { setBusy(false); }
  };
  return <div className="help-content account-content">
    <h3>Get help or ask about your data</h3>
    <p>Sign in through Account, then send a bug report, safety concern, or data access/deletion request below. Requests go privately to the app operator for review; sending a data request does not automatically delete records. Include useful details, but never passwords or sensitive personal information. You can send one request of each type per UTC day.</p>
    <form onSubmit={event => void submit(event)}>
      <label>Request type<select value={category} disabled={busy} onChange={event => setCategory(event.target.value)}><option value="bug">Bug or accessibility issue</option><option value="safety">Safety concern</option><option value="data">Data access or deletion request</option></select></label>
      <label>Details<textarea required minLength={10} maxLength={3000} rows={5} value={message} disabled={busy} onChange={event => setMessage(event.target.value)} /></label>
      <button disabled={busy} type="submit">{busy ? "Saving…" : "Send request"}</button>
    </form>
    {status && <p role="status">{status}</p>}
    <h3>Your standalone game data</h3>
    <p><b>Accounts:</b> Supabase Auth handles your email, password authentication, session, confirmation, and password recovery. Your email is private and is not displayed in fortresses or rankings. This browser stores your session so you can stay signed in. Sign out to end this browser's session.</p>
    <p><b>Gameplay:</b> The app stores your account ID, published layout and time, assigned opponent, verified wave results, defense statistics, and current/best streak. Published layouts, their author IDs and generated Builder names, and defense statistics are visible to other players. Your personal progress and streak are returned to your account. Standalone and Reddit progress are separate.</p>
    <p><b>Storage and retention:</b> Supabase hosts account and game records. Vercel hosts the game gateway, and Supabase Edge Functions run gameplay verification. Both providers may process technical request logs. Daily game records expire from gameplay 14 days after their last update and are removed by a daily cleanup job. Streaks and accounts remain until handled through a data request. Drafts remain in browser storage until cleared. Reports retain your account ID, request type, text, date, and status for developer review until resolved and removed by the operator.</p>
    <p><b>Your choices:</b> You can practice as a guest. Publishing shares a fixed defense; Copy Summary copies text without posting it anywhere. Clearing browser storage removes local drafts and the saved session, but does not remove your server records. Use the data request form for access or deletion. The app has no advertising or third-party analytics integrations.</p>
  </div>;
}
