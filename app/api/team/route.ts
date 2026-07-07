import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getUser } from "@/lib/auth";

// GET /api/team — the "Team" page every member can see. Renders each teammate's
// name and role.
//
// VULN #8 — PII over-exposure. The UI only shows name + role, but the query is
// `select("*")` and the handler returns the raw rows. The JSON therefore leaks
// `ssn_last4`, `internal_notes`, and everyone's `email` — fields the client
// never renders but that are one devtools tab away. Return only what the caller
// needs; never `select("*")` a table with sensitive columns and hand it to the
// browser.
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

  // select("*") -> ships ssn_last4 and internal_notes to the client.
  const { data: team } = await supabase.from("profiles").select("*");
  return NextResponse.json({ team });
}
