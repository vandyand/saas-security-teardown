"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const USERS = [
  { email: "dana@ledgerline.test", name: "Dana Okoro", firm: "Ledgerline CPA", role: "admin" },
  { email: "sam@ledgerline.test", name: "Sam Reyes", firm: "Ledgerline CPA", role: "member" },
  { email: "nora@willowbrook.test", name: "Nora Whitfield", firm: "Willowbrook Care", role: "admin" },
  { email: "raj@willowbrook.test", name: "Raj Patel", firm: "Willowbrook Care", role: "member" },
];
const PW = "Password123!";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function signIn(e: string, p: string) {
    setBusy(true);
    setErr(null);
    const { error } = await createClient().auth.signInWithPassword({ email: e, password: p });
    setBusy(false);
    if (error) {
      setErr(error.message);
      return;
    }
    router.replace("/dashboard");
  }

  return (
    <div className="wrap" style={{ maxWidth: 480 }}>
      <div className="kicker">Practice Portal</div>
      <h1 style={{ fontSize: "1.9rem", margin: "0.35rem 0 1.2rem" }}>Sign in to your firm</h1>

      <div className="card">
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            signIn(email, pw);
          }}
        >
          <label className="kicker" style={{ display: "block", marginBottom: "0.3rem" }}>Email</label>
          <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@firm.test" autoComplete="username" />
          <label className="kicker" style={{ display: "block", margin: "0.9rem 0 0.3rem" }}>Password</label>
          <input className="input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
          <button className="btn" style={{ marginTop: "1rem", width: "100%", justifyContent: "center" }} disabled={busy}>
            {busy ? <span className="spin" /> : "Sign in"}
          </button>
        </form>
        {err && <p style={{ color: "var(--danger)", fontSize: "0.85rem", marginBottom: 0 }}>{err}</p>}
      </div>

      <div className="card" style={{ marginTop: "1rem" }}>
        <div className="kicker">Demo logins · one click</div>
        <p style={{ color: "var(--muted)", fontSize: "0.9rem", marginTop: "0.4rem" }}>
          Two firms share this app. Sign in as anyone (password <code>Password123!</code>), then open
          the <strong>Security X-ray</strong> to watch one firm read the other&apos;s data.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {USERS.map((u) => (
            <button
              key={u.email}
              className="btn secondary"
              style={{ justifyContent: "space-between", width: "100%" }}
              onClick={() => signIn(u.email, PW)}
              disabled={busy}
            >
              <span>
                {u.name} · <span style={{ color: "var(--muted)" }}>{u.firm}</span>
              </span>
              <span className={`badge ${u.role}`}>{u.role}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
