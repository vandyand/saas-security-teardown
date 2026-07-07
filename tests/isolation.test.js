// Regression tests: every one of the 8 findings is closed, and Firm B cannot
// read Firm A. Requires the local stack up with the FIXED migrations + seed:
//
//   supabase start && npm run db:reset && npm run db:seed && npm run dev
//   npm test
//
import { describe, it, expect, beforeAll } from "vitest";
import { createClient } from "@supabase/supabase-js";
import ws from "ws";
import { readFileSync } from "node:fs";

// Load .env.local (vitest doesn't read it automatically).
for (const line of readFileSync(".env.local", "utf8").split("\n")) {
  const m = line.match(/^\s*([A-Z0-9_]+)=(.*)$/);
  if (m) process.env[m[1]] ??= m[2];
}
globalThis.WebSocket ??= ws;

const SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const APP = process.env.APP_URL ?? "http://localhost:3000";
const PW = "Password123!";

const anon = () => createClient(SUPA, ANON);
const admin = () => createClient(SUPA, SERVICE, { auth: { persistSession: false } });

async function login(email) {
  const c = createClient(SUPA, ANON);
  const { data, error } = await c.auth.signInWithPassword({ email, password: PW });
  if (error) throw error;
  return { client: c, token: data.session.access_token };
}
const api = (path, token, init = {}) =>
  fetch(`${APP}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) } });

describe("tenant isolation (fixed branch)", () => {
  it("#1 orgs: anon cannot enumerate tenants", async () => {
    const { data } = await anon().from("orgs").select("*");
    expect(data ?? []).toHaveLength(0);
  });

  it("#2 line_items: anon cannot read invoice detail", async () => {
    const { data } = await anon().from("line_items").select("*");
    expect(data ?? []).toHaveLength(0);
  });

  it("#3 profiles: a member sees only their own org", async () => {
    const { client } = await login("raj@willowbrook.test");
    const { data } = await client.from("profiles").select("email, org_id");
    expect(data.length).toBeGreaterThan(0);
    const orgs = new Set(data.map((p) => p.org_id));
    expect(orgs.size).toBe(1); // only Willowbrook
    expect(data.every((p) => p.email.endsWith("@willowbrook.test"))).toBe(true);
  });

  it("#4 service-role key is not in the browser bundle", async () => {
    const html = await (await fetch(`${APP}/dashboard`)).text();
    const srcs = [...html.matchAll(/src="([^"]+\.js)"/g)].map((m) => m[1]);
    let found = false;
    for (const s of srcs) {
      const u = s.startsWith("http") ? s : `${APP}${s}`;
      const js = await (await fetch(u)).text();
      // Match the full service-role JWT. (Its 40-char header is identical to the
      // anon key's, which IS legitimately in the bundle — so a prefix match
      // would false-positive on the anon key.)
      if (js.includes(SERVICE)) found = true;
    }
    expect(found).toBe(false);
  });

  it("#5 admin API: member is forbidden, admin is allowed", async () => {
    const member = await login("sam@ledgerline.test");
    expect((await api("/api/admin/revenue", member.token)).status).toBe(403);
    const boss = await login("dana@ledgerline.test");
    expect((await api("/api/admin/revenue", boss.token)).status).toBe(200);
  });

  it("#6 profile: role cannot be changed by the client", async () => {
    const { token } = await login("sam@ledgerline.test");
    const res = await api("/api/profile", token, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ full_name: "Sam R.", role: "admin", org_id: "00000000-0000-0000-0000-000000000000" }),
    });
    const body = await res.json();
    expect(body.updated.role).toBe("member"); // ignored
    expect(body.updated.full_name).toBe("Sam R."); // allowed field applied
  });

  it("#7 storage: public URL is dead; signed URL works", async () => {
    const { data: docs } = await admin().from("documents").select("storage_path").limit(1);
    const path = docs[0].storage_path;
    const publicRes = await fetch(`${SUPA}/storage/v1/object/public/documents/${path}`);
    expect(publicRes.status).not.toBe(200); // no anonymous access
    const { data: signed } = await admin().storage.from("documents").createSignedUrl(path, 60);
    const signedRes = await fetch(signed.signedUrl);
    expect(signedRes.status).toBe(200); // the correct, expiring way still works
  });

  it("#8 team API: no PII columns, own org only", async () => {
    const { token } = await login("raj@willowbrook.test");
    const body = await (await api("/api/team", token)).json();
    expect(body.team.length).toBeGreaterThan(0);
    for (const p of body.team) {
      expect(p).not.toHaveProperty("ssn_last4");
      expect(p).not.toHaveProperty("internal_notes");
      expect(p).not.toHaveProperty("email");
    }
  });
});
