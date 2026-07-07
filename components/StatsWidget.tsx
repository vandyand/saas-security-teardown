"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Dashboard KPI card. FIX (#4): uses the ordinary anon browser client, so the
// count is subject to RLS and scoped to the signed-in user's org. No
// service-role key touches the browser. If there is no session, RLS correctly
// returns nothing.
export function StatsWidget() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    createClient()
      .from("invoices")
      .select("*", { count: "exact", head: true })
      .then(({ count }) => setCount(count ?? 0));
  }, []);

  return (
    <div className="card">
      <div className="kicker">Your firm</div>
      <p style={{ fontSize: "1.6rem", margin: "0.3rem 0 0" }}>
        {count === null ? "…" : count} invoices
      </p>
    </div>
  );
}
