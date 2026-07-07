import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getUser } from "@/lib/auth";

// PATCH /api/profile — let a user edit their own profile.
//
// FIX (#6): the server decides what may change — a strict allowlist of exactly
// one field. `role` and `org_id` are ignored no matter what the client sends.
// It also uses the caller's own token (not the service-role client), so the
// row-level UPDATE policy (`id = auth.uid()`) is a second line of defense.
const ALLOWED_FIELDS = ["full_name"] as const;

export async function PATCH(req: Request) {
  const user = await getUser(req);
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const patch: Record<string, unknown> = {};
  for (const key of ALLOWED_FIELDS) {
    if (key in body) patch[key] = body[key];
  }
  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "no editable fields" }, { status: 400 });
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

  const { data, error } = await supabase
    .from("profiles")
    .update(patch)
    .eq("id", user.id)
    .select("id, email, full_name, role, org_id")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ updated: data });
}
