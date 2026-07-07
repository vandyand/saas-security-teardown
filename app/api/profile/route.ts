import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/auth";

// PATCH /api/profile — let a user edit their own profile (name, etc.).
//
// VULN #6 — no server-side input validation. The handler trusts whatever the
// client sends and writes it straight through with the service-role client.
// The UI form only exposes `full_name`, so "it works" in testing — but the
// endpoint happily accepts `role` and `org_id` too:
//
//   * send `{"role":"admin"}`  -> privilege escalation
//   * send `{"org_id":"<other firm>"}` -> move yourself into another tenant
//
// Classic mass-assignment: the server must decide what a user may change, never
// the client.
const CLIENT_EDITABLE = ["full_name", "role", "org_id", "email"] as const;

export async function PATCH(req: Request) {
  const user = await getUser(req);
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const patch: Record<string, unknown> = {};
  for (const key of CLIENT_EDITABLE) {
    if (key in body) patch[key] = body[key];
  }

  const admin = createAdminClient();
  const { data, error } = await admin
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
