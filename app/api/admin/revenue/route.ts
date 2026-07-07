import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getUser } from "@/lib/auth";

// GET /api/admin/revenue
//
// The firm's revenue dashboard — an *admin-only* feature. The /admin page only
// renders the link to it when `profile.role === "admin"`.
//
// VULN #5 — authorization enforced only in the React component. This route
// confirms the caller is logged in, then hands back the full report. It never
// checks the caller's role. Hiding the nav link is not access control: any
// authenticated member can call this endpoint directly and get the CFO view.
export async function GET(req: Request) {
  const user = await getUser(req);
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // (Runs with the caller's own token, so RLS still scopes rows to their org.
  //  The finding is the missing *role* check on a privileged endpoint.)
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: {
        headers: { Authorization: req.headers.get("authorization") ?? "" },
      },
    },
  );

  const { data: invoices } = await supabase
    .from("invoices")
    .select("id, client_name, amount_cents, status");

  const total = (invoices ?? []).reduce((s, i) => s + i.amount_cents, 0);
  const byClient: Record<string, number> = {};
  for (const inv of invoices ?? []) {
    byClient[inv.client_name] = (byClient[inv.client_name] ?? 0) + inv.amount_cents;
  }

  return NextResponse.json({
    report: "firm-revenue",
    note: "CFO dashboard — admin only",
    total_cents: total,
    by_client: byClient,
    invoices,
  });
}
