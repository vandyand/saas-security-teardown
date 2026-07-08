"use client";

import { useState } from "react";
import { createClient as createRaw } from "@supabase/supabase-js";
import { AppShell } from "@/components/AppShell";

const SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
// Reading a service-role key from a NEXT_PUBLIC_ var in client code IS finding
// #4. On the vulnerable branch it's set (bundled → exploit works); on the fixed
// branch it's unset (undefined → the exploits below report "blocked ✓ fixed").
const LEAKED_KEY = process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY ?? "";
const PW = "Password123!";

type Line = { t: string; leak?: boolean; ok?: boolean };

// raw client, persistSession:false, so an exploit's login never clobbers the
// app session in the other tab of your workspace.
function raw() {
  return createRaw(SUPA, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
}
async function loginAs(email: string) {
  const c = raw();
  const { data } = await c.auth.signInWithPassword({ email, password: PW });
  return { c, token: data.session?.access_token ?? "" };
}
// The RLS-bypassing client — only constructable if the service-role key leaked
// into the bundle (finding #4). null on the fixed branch.
function adminClient() {
  return LEAKED_KEY
    ? createRaw(SUPA, LEAKED_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
    : null;
}

type Exploit = {
  n: number;
  title: string;
  sev: "crit" | "high" | "med";
  desc: string;
  run: () => Promise<Line[]>;
};

const EXPLOITS: Exploit[] = [
  {
    n: 1,
    title: "RLS not enabled on `orgs`",
    sev: "crit",
    desc: "The public anon key — not even logged in — enumerates every tenant on the platform.",
    run: async () => {
      const { data } = await raw().from("orgs").select("name, vertical");
      return [
        { t: `anon key → select * from orgs → ${data?.length ?? 0} rows:` },
        ...(data ?? []).map((o) => ({ t: `   • ${o.name} (${o.vertical})`, leak: true })),
      ];
    },
  },
  {
    n: 2,
    title: "Child table `line_items` has no policy",
    sev: "crit",
    desc: "Invoices are locked down, but their line items aren't — read every firm's billing detail through the side door.",
    run: async () => {
      const c = raw();
      const inv = await c.from("invoices").select("*");
      const li = await c.from("line_items").select("description, amount_cents");
      return [
        { t: `anon invoices → ${inv.data?.length ?? 0} rows (RLS holds)`, ok: true },
        { t: `anon line_items → ${li.data?.length ?? 0} rows (every firm):` },
        ...(li.data ?? []).map((r) => ({
          t: `   $${(r.amount_cents / 100).toFixed(2)}  ${r.description}`,
          leak: true,
        })),
      ];
    },
  },
  {
    n: 3,
    title: "`using (true)` policy on `profiles`",
    sev: "crit",
    desc: "Logged in as Willowbrook's most junior member — read every user in the database, across both firms.",
    run: async () => {
      const { c } = await loginAs("raj@willowbrook.test");
      const { data } = await c.from("profiles").select("email, role, org_id");
      return [
        { t: `signed in as raj@willowbrook.test (member) → profiles → ${data?.length ?? 0} rows:` },
        ...(data ?? []).map((p) => ({
          t: `   ${p.email} (${p.role})`,
          leak: !p.email.endsWith("@willowbrook.test"),
        })),
        { t: `↑ the ledgerline.test rows belong to a different firm.`, leak: true },
      ];
    },
  },
  {
    n: 4,
    title: "Service-role key shipped to the browser",
    sev: "crit",
    desc: "A NEXT_PUBLIC_ service-role key is baked into the JS you just downloaded. It bypasses ALL Row-Level Security.",
    run: async () => {
      const admin = adminClient();
      if (!admin) {
        return [{ t: "No service_role key in the browser bundle — RLS holds. ✓ fixed", ok: true }];
      }
      const { data } = await admin.from("profiles").select("email, ssn_last4, internal_notes");
      return [
        { t: `service_role key in this page's JS: ${LEAKED_KEY.slice(0, 24)}…${LEAKED_KEY.slice(-8)}` },
        { t: `using it → every firm's private profile fields:` },
        ...(data ?? []).map((p) => ({
          t: `   ${p.email}  ssn_last4=${p.ssn_last4}  "${p.internal_notes}"`,
          leak: true,
        })),
      ];
    },
  },
  {
    n: 5,
    title: "Admin API has no server-side role check",
    sev: "high",
    desc: "The /admin page hides the link for non-admins — but the endpoint behind it never checks your role.",
    run: async () => {
      const { token } = await loginAs("sam@ledgerline.test"); // role: member
      const res = await fetch("/api/admin/revenue", { headers: { Authorization: `Bearer ${token}` } });
      const body = await res.json();
      return [
        { t: `signed in as sam@ledgerline.test (MEMBER)` },
        { t: `GET /api/admin/revenue → HTTP ${res.status}`, leak: res.status === 200 },
        { t: `   report="${body.report}"  total=$${((body.total_cents ?? 0) / 100).toFixed(2)}`, leak: true },
      ];
    },
  },
  {
    n: 6,
    title: "Server trusts client input (mass assignment)",
    sev: "high",
    desc: "The profile form only exposes your name — but the endpoint accepts `role` too. Promote yourself to admin.",
    run: async () => {
      const { c, token } = await loginAs("sam@ledgerline.test");
      const before = (await c.from("profiles").select("role").eq("email", "sam@ledgerline.test").single()).data;
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({ role: "admin" }),
      });
      const body = await res.json();
      const escalated = body.updated?.role === "admin";
      // restore so the demo is re-runnable (needs the leaked key; no-op if fixed)
      if (escalated) {
        await adminClient()?.from("profiles").update({ role: "member" }).eq("email", "sam@ledgerline.test");
      }
      return [
        { t: `sam's role before: ${before?.role}` },
        { t: `PATCH /api/profile {"role":"admin"} → role now: ${body.updated?.role ?? before?.role}`, leak: escalated, ok: !escalated },
        escalated
          ? { t: `(restored to member so you can run this again)`, ok: true }
          : { t: `server ignored the extra field — role unchanged. ✓ fixed`, ok: true },
      ];
    },
  },
  {
    n: 7,
    title: "Storage bucket is public",
    sev: "high",
    desc: "Private KYC packets and patient intake forms are world-readable by URL — no auth header at all.",
    run: async () => {
      // discover the storage paths (leaked key if present; else your own docs)
      const admin = adminClient();
      const docsRes = admin
        ? await admin.from("documents").select("name, storage_path")
        : await (await loginAs("raj@willowbrook.test")).c.from("documents").select("name, storage_path");
      const docs = docsRes.data ?? [];
      const out: Line[] = [{ t: `raw GET of each file — no Authorization, no key, nothing:` }];
      for (const d of docs) {
        const res = await fetch(`${SUPA}/storage/v1/object/public/documents/${d.storage_path}`);
        const text = await res.text();
        const ok200 = res.status === 200;
        out.push({ t: `   HTTP ${res.status}  ${d.name}`, leak: ok200, ok: !ok200 });
        if (ok200) out.push({ t: `      ${text.split("\n").slice(0, 3).join(" | ")}`, leak: true });
      }
      if (docs.length === 0) out.push({ t: "bucket private + scoped — nothing to leak. ✓ fixed", ok: true });
      return out;
    },
  },
  {
    n: 8,
    title: "PII over-exposure via `select('*')`",
    sev: "med",
    desc: "The Team page renders name + role, but the endpoint returns the whole row — SSNs and internal notes included.",
    run: async () => {
      const { token } = await loginAs("raj@willowbrook.test");
      const res = await fetch("/api/team", { headers: { Authorization: `Bearer ${token}` } });
      const body = await res.json();
      const leaked = (body.team ?? []).filter((p: { ssn_last4?: string }) => p.ssn_last4);
      return [
        { t: `GET /api/team → the JSON the UI never renders:` },
        ...leaked.map((p: { email: string; ssn_last4: string; internal_notes: string }) => ({
          t: `   ${p.email}  ssn_last4=${p.ssn_last4}  notes="${p.internal_notes}"`,
          leak: true,
        })),
      ];
    },
  },
];

export default function SecurityPage() {
  return <AppShell>{() => <Body />}</AppShell>;
}

function Body() {
  return (
    <>
      <h1 className="page-title">Security X-ray</h1>
      <p style={{ color: "var(--muted)", marginTop: 0, maxWidth: "68ch" }}>
        This &ldquo;finished&rdquo; app has eight ways to leak one firm&apos;s data to another. Click{" "}
        <strong>Run</strong> on any finding to fire the real exploit against this live app — from your
        browser, using only what an attacker has. All data is fake.{" "}
        <a href="https://vandykeportfolio.com/projects/vibe-coded-saas-teardown">Full teardown →</a>
      </p>
      <div style={{ marginTop: "1.4rem" }}>
        {EXPLOITS.map((e) => (
          <ExploitCard key={e.n} e={e} />
        ))}
      </div>
    </>
  );
}

function ExploitCard({ e }: { e: Exploit }) {
  const [state, setState] = useState<"idle" | "running">("idle");
  const [lines, setLines] = useState<Line[] | null>(null);

  async function run() {
    setState("running");
    try {
      setLines(await e.run());
    } catch (err) {
      setLines([{ t: `error: ${err instanceof Error ? err.message : String(err)}` }]);
    }
    setState("idle");
  }

  const sevLabel = { crit: "Critical", high: "High", med: "Medium" }[e.sev];

  return (
    <div className="exploit">
      <div className="head">
        <div>
          <h3>
            <span style={{ color: "var(--faint)" }}>#{e.n}</span> {e.title}{" "}
            <span className={`badge ${e.sev}`}>{sevLabel}</span>
          </h3>
          <p className="desc">{e.desc}</p>
        </div>
        <button className="btn" onClick={run} disabled={state === "running"}>
          {state === "running" ? <span className="spin" /> : "Run exploit"}
        </button>
      </div>
      {lines && (
        <div className="result">
          {lines.map((l, i) => (
            <div key={i} className={l.leak ? "leak" : l.ok ? "ok" : undefined}>
              {l.t}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
