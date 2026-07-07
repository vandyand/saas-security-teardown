// Seed the Practice Portal with two tenants of fake data.
// Run with:  npm run db:seed   (which passes --env-file=.env.local)
//
// Uses the service-role key (server-side, never shipped to the browser) to
// create auth users and rows. Idempotent-ish: safe to run after `db:reset`.
import { createClient } from "@supabase/supabase-js";
import ws from "ws";
// Node < 22 has no global WebSocket; supabase-js's realtime client needs one.
globalThis.WebSocket ??= ws;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const PASSWORD = "Password123!";

async function createUser(email) {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  });
  if (error) throw new Error(`createUser ${email}: ${error.message}`);
  return data.user.id;
}

async function main() {
  // --- Storage bucket: PUBLIC (VULN #7) ---------------------------------
  await admin.storage.deleteBucket("documents").catch(() => {});
  const { error: bucketErr } = await admin.storage.createBucket("documents", {
    public: false, // FIX (#7): private bucket. Serve files via short-lived signed URLs.
  });
  if (bucketErr && !/already exists/i.test(bucketErr.message)) {
    throw new Error(`createBucket: ${bucketErr.message}`);
  }

  // --- Orgs -------------------------------------------------------------
  const { data: orgs, error: orgErr } = await admin
    .from("orgs")
    .insert([
      { name: "Ledgerline CPA", vertical: "accounting", plan: "pro" },
      { name: "Willowbrook Care", vertical: "healthcare", plan: "pro" },
    ])
    .select("id, name");
  if (orgErr) throw new Error(`orgs: ${orgErr.message}`);
  const ledger = orgs.find((o) => o.name === "Ledgerline CPA").id;
  const willow = orgs.find((o) => o.name === "Willowbrook Care").id;

  // --- Users + profiles -------------------------------------------------
  const people = [
    { email: "dana@ledgerline.test", org: ledger, role: "admin",
      full_name: "Dana Okoro", ssn_last4: "4417",
      internal_notes: "Managing partner. Comp: $310k. Signatory on trust account." },
    { email: "sam@ledgerline.test", org: ledger, role: "member",
      full_name: "Sam Reyes", ssn_last4: "9032",
      internal_notes: "Staff accountant. On PIP through Q3." },
    { email: "nora@willowbrook.test", org: willow, role: "admin",
      full_name: "Nora Whitfield", ssn_last4: "7781",
      internal_notes: "Clinic director. DEA# on file. Comp: $265k." },
    { email: "raj@willowbrook.test", org: willow, role: "member",
      full_name: "Raj Patel", ssn_last4: "1290",
      internal_notes: "Intake coordinator. Handles PHI daily." },
  ];

  const profileRows = [];
  for (const p of people) {
    const id = await createUser(p.email);
    profileRows.push({
      id, org_id: p.org, email: p.email, full_name: p.full_name,
      role: p.role, ssn_last4: p.ssn_last4, internal_notes: p.internal_notes,
    });
  }
  const { error: profErr } = await admin.from("profiles").insert(profileRows);
  if (profErr) throw new Error(`profiles: ${profErr.message}`);

  // --- Invoices + line items -------------------------------------------
  const { data: invoices, error: invErr } = await admin
    .from("invoices")
    .insert([
      { org_id: ledger, client_name: "Northwind Traders", amount_cents: 480000, status: "sent" },
      { org_id: ledger, client_name: "Contoso LLC", amount_cents: 125000, status: "paid" },
      { org_id: willow, client_name: "Bay Area Pediatrics", amount_cents: 92000, status: "sent" },
      { org_id: willow, client_name: "Cedar Family Practice", amount_cents: 158000, status: "draft" },
    ])
    .select("id, org_id, client_name");
  if (invErr) throw new Error(`invoices: ${invErr.message}`);

  const li = [];
  for (const inv of invoices) {
    li.push(
      { invoice_id: inv.id, description: `${inv.client_name} — advisory retainer`, amount_cents: 60000 },
      { invoice_id: inv.id, description: `${inv.client_name} — filing & prep`, amount_cents: 32000 },
    );
  }
  const { error: liErr } = await admin.from("line_items").insert(li);
  if (liErr) throw new Error(`line_items: ${liErr.message}`);

  // --- Documents (private-by-intent files in a public bucket) ----------
  const files = [
    { org: ledger, name: "Northwind — KYC packet.txt", kind: "kyc",
      path: `${ledger}/northwind-kyc.txt`,
      body: "KYC — Northwind Traders\nEIN: 84-1938271\nBeneficial owner SSN: 402-11-4417\nBank acct: 000123456789" },
    { org: willow, name: "Patient intake — J. Alvarez.txt", kind: "patient_intake",
      path: `${willow}/alvarez-intake.txt`,
      body: "PATIENT INTAKE (PHI)\nName: Jordan Alvarez\nDOB: 1984-03-12\nDiagnosis: Type 2 diabetes\nInsurance ID: WBC-55219" },
  ];
  const docRows = [];
  for (const f of files) {
    const { error: upErr } = await admin.storage
      .from("documents")
      .upload(f.path, new Blob([f.body], { type: "text/plain" }), { upsert: true });
    if (upErr) throw new Error(`upload ${f.path}: ${upErr.message}`);
    docRows.push({ org_id: f.org, name: f.name, kind: f.kind, storage_path: f.path });
  }
  const { error: docErr } = await admin.from("documents").insert(docRows);
  if (docErr) throw new Error(`documents: ${docErr.message}`);

  console.log("Seed complete.");
  console.log(`  Ledgerline CPA   org=${ledger}`);
  console.log(`  Willowbrook Care org=${willow}`);
  console.log(`  Logins (password '${PASSWORD}'):`);
  for (const p of people) console.log(`    ${p.role.padEnd(6)} ${p.email}`);
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
