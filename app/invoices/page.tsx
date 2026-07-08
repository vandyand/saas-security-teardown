"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { createClient } from "@/lib/supabase/client";

type Inv = {
  id: string;
  client_name: string;
  amount_cents: number;
  status: string;
  line_items: { description: string; amount_cents: number }[];
};

export default function InvoicesPage() {
  return <AppShell>{() => <Body />}</AppShell>;
}

function Body() {
  const [rows, setRows] = useState<Inv[] | null>(null);

  useEffect(() => {
    const supa = createClient();
    (async () => {
      // invoices are org-scoped by RLS; pull their line items via the FK join
      const { data } = await supa
        .from("invoices")
        .select("id, client_name, amount_cents, status, line_items(description, amount_cents)")
        .order("created_at", { ascending: true });
      setRows((data as Inv[]) ?? []);
    })();
  }, []);

  const money = (c: number) => "$" + (c / 100).toLocaleString(undefined, { minimumFractionDigits: 2 });

  return (
    <>
      <h1 className="page-title">Invoices</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>Your firm&apos;s billing.</p>
      <div className="card" style={{ marginTop: "1.2rem", padding: 0, overflow: "hidden" }}>
        <table className="tbl">
          <thead>
            <tr>
              <th>Client</th>
              <th>Line items</th>
              <th>Status</th>
              <th style={{ textAlign: "right" }}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {(rows ?? []).map((r) => (
              <tr key={r.id}>
                <td style={{ fontWeight: 600 }}>{r.client_name}</td>
                <td style={{ color: "var(--muted)" }}>
                  {(r.line_items ?? []).map((li, i) => (
                    <div key={i}>
                      {li.description} · {money(li.amount_cents)}
                    </div>
                  ))}
                </td>
                <td>
                  <span className="badge member">{r.status}</span>
                </td>
                <td className="mono" style={{ textAlign: "right" }}>{money(r.amount_cents)}</td>
              </tr>
            ))}
            {rows && rows.length === 0 && (
              <tr>
                <td colSpan={4} style={{ color: "var(--muted)" }}>No invoices.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
