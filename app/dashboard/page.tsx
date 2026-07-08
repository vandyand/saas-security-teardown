"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { createClient } from "@/lib/supabase/client";
import { StatsWidget } from "@/components/StatsWidget";
import type { Me } from "@/lib/useAuth";

export default function DashboardPage() {
  return <AppShell>{(me) => <Body me={me} />}</AppShell>;
}

function Body({ me }: { me: Me }) {
  const [k, setK] = useState<{ inv: number; rev: number; team: number; docs: number } | null>(null);

  useEffect(() => {
    const supa = createClient();
    (async () => {
      const [inv, team, docs] = await Promise.all([
        supa.from("invoices").select("amount_cents"), // RLS: own org
        supa.from("profiles").select("id").eq("org_id", me.org_id),
        supa.from("documents").select("id"), // RLS: own org
      ]);
      const rev = (inv.data ?? []).reduce((s, r) => s + r.amount_cents, 0);
      setK({
        inv: inv.data?.length ?? 0,
        rev,
        team: team.data?.length ?? 0,
        docs: docs.data?.length ?? 0,
      });
    })();
  }, [me.org_id]);

  const kpi = (label: string, value: string) => (
    <div className="card kpi">
      <div className="kicker">{label}</div>
      <div className="n">{value}</div>
    </div>
  );

  return (
    <>
      <h1 className="page-title">Dashboard</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>
        {me.org?.name} — your firm at a glance.
      </p>
      <div className="grid-kpi" style={{ marginTop: "1.2rem" }}>
        {kpi("Open invoices", k ? String(k.inv) : "…")}
        {kpi("Revenue", k ? "$" + (k.rev / 100).toLocaleString() : "…")}
        {kpi("Team members", k ? String(k.team) : "…")}
        {kpi("Documents", k ? String(k.docs) : "…")}
        <StatsWidget />
      </div>
      <div className="card" style={{ marginTop: "1.4rem" }}>
        <div className="kicker">Getting started</div>
        <p style={{ marginBottom: 0, color: "var(--muted)" }}>
          Everything your practice needs in one place — invoices, your team, and secure client
          documents. This is a deliberately-insecure demo: head to the{" "}
          <a href="/security">Security X-ray</a> to see exactly how this &ldquo;finished&rdquo; app
          leaks every other firm&apos;s data.
        </p>
      </div>
    </>
  );
}
