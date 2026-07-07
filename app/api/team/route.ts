import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getUser } from "@/lib/auth";

// GET /api/team — the "Team" page every member can see.
//
// FIX (#8): select ONLY the columns the UI renders. `ssn_last4` and
// `internal_notes` never leave the database. Combined with the #3 fix
// (profiles are now org-scoped), this returns just your own team's names/roles.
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

  const { data: team } = await supabase
    .from("profiles")
    .select("id, full_name, role");
  return NextResponse.json({ team });
}
