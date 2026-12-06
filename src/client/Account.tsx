import { useEffect, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { getStandaloneClient } from "./standaloneAuth";

export function Account({ recovery, onPrivacy, onRecovered }: { recovery: boolean; onPrivacy: () => void; onRecovered: () => void }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"signin" | "signup" | "reset" | "password">(recovery ? "password" : "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let cancelled = false;
    getStandaloneClient().then(client => client.auth.getSession()).then(({data,error}) => {
      if (!cancelled) { if (error) setMessage(error.message); setSession(data.session); setLoading(false); }
    }).catch(error => { if (!cancelled) { setMessage(error.message); setLoading(false); } });
    return () => { cancelled = true; };
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const client = await getStandaloneClient();
      const redirectTo = window.location.origin + "/";
      if (mode === "reset") {
        const {error} = await client.auth.resetPasswordForEmail(email, {redirectTo});
        if (error) throw error;
        setMessage("If this account exists, a password reset link will arrive by email. Open it in this browser.");
      } else if (mode === "password") {
        const {error} = await client.auth.updateUser({password});
        if (error) throw error;
        onRecovered(); setPassword(""); setMode("signin"); setMessage("Password updated. Your account is ready.");
      } else {
        const {data,error} = mode === "signup" ? await client.auth.signUp({email,password,options:{emailRedirectTo:redirectTo}}) : await client.auth.signInWithPassword({email,password});
        if (error) throw error;
        setPassword(""); setSession(data.session);
        setMessage(data.session ? "Signed in. Close this panel to play." : "Check your email to confirm your account, then sign in here.");
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : "Account request failed. Please retry."); }
    finally { setBusy(false); }
  };
  const signOut = async () => {
    setBusy(true);
    try {
      const {error} = await (await getStandaloneClient()).auth.signOut();
      if (error) throw error;
      setSession(null); setMode("signin"); setMessage("Signed out. You can still practice.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not sign out."); }
    finally { setBusy(false); }
  };

  return <div className="account-content">
    <p>Save raids and streaks, publish a daily fortress, and play across devices with your account. Your email stays private; other players see a generated Builder name.</p>
    {loading ? <p>Loading account…</p> : <>
      {session && mode !== "password" ? <>
        <p>Signed in as <b>{session.user.email}</b></p>
        <p>Public name: <b>Builder-{session.user.id.slice(0,8)}</b></p>
        <div className="account-actions"><button disabled={busy} onClick={() => setMode("password")}>Change password</button><button disabled={busy} onClick={() => void signOut()}>Sign out</button></div>
      </> : <>
        {mode !== "password" && <nav className="account-actions" aria-label="Account options">{([ ["signin","Sign in"], ["signup","Create account"], ["reset","Forgot password"] ] as const).map(([value,label]) => <button key={value} aria-pressed={mode===value} disabled={busy} onClick={() => {setMode(value);setMessage("");setPassword("");}}>{label}</button>)}</nav>}
        <form onSubmit={event => void submit(event)}>
          {mode !== "password" && <label>Email<input type="email" autoComplete="email" required value={email} disabled={busy} onChange={event => setEmail(event.target.value)} /></label>}
          {mode !== "reset" && <label>{mode === "password" ? "New password" : "Password"}<input aria-label={mode === "password" ? "New password" : "Password"} aria-describedby={mode !== "signin" ? "password-hint" : undefined} type="password" minLength={mode === "signin" ? 1 : 10} autoComplete={mode === "signin" ? "current-password" : "new-password"} required value={password} disabled={busy} onChange={event => setPassword(event.target.value)} />{mode !== "signin" && <small id="password-hint">Use at least 10 characters.</small>}</label>}
          <button type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "reset" ? "Send reset link" : mode === "password" ? "Save password" : "Sign in"}</button>
        </form>
      </>}
    </>}
    {message && <p role="status">{message}</p>}
    <button className="privacy-link" onClick={onPrivacy}>How your account data is used</button>
  </div>;
}
