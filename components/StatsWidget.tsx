"use client";

import { useEffect, useState } from "react";
import { adminBrowser } from "@/lib/supabase/admin-browser";

// Dashboard KPI card. It wants a count across ALL invoices; the anon client
// (correctly) can't see other orgs' rows, so this reaches for the admin client.
// That import is what bakes the service-role key into the browser bundle — the
// concrete mechanism behind VULN #4.
export function StatsWidget() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    adminBrowser
      .from("invoices")
      .select("*", { count: "exact", head: true })
      .then(({ count }) => setCount(count ?? 0));
  }, []);

  return (
    <div className="card">
      <div className="kicker">Platform stats</div>
      <p style={{ fontSize: "1.6rem", margin: "0.3rem 0 0" }}>
        {count === null ? "…" : count} invoices
      </p>
    </div>
  );
}
