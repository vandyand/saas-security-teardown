import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getUser } from "@/lib/auth";

// GET /api/admin/revenue — admin-only firm revenue dashboard.
//
// FIX (#5): the server now enforces the role. Hiding the nav link in React was
// never access control; authorization has to happen where the data does.
export async function GET(req: Request) {
  const user = await getUser(req);
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: {
        headers: { Authorization: req.headers.get("authorization") ?? "" },
      },
    },
  );

  // Enforce the role server-side.
  const { data: me } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (me?.role !== "admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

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
    total_cents: total,
    by_client: byClient,
    invoices,
  });
}
