export default function Home() {
  return (
    <div className="wrap">
      <p className="banner">
        ⚠️ <strong>Intentionally vulnerable demo.</strong> This app was
        AI-scaffolded and left insecure on purpose to demonstrate eight common
        multi-tenant Supabase mistakes. All data is fake. Read the teardown for
        the exploits and fixes.
      </p>

      <div className="kicker">Practice Portal</div>
      <h1 style={{ fontSize: "2.4rem", marginBottom: "0.25rem" }}>
        The client portal your firm has been waiting for.
      </h1>
      <p style={{ color: "var(--muted)", fontSize: "1.1rem" }}>
        Invoices, documents, and your whole team — one secure place. Trusted by
        firms in accounting and healthcare.
      </p>

      <div className="card">
        <div className="kicker">For reviewers</div>
        <p>
          Two tenants are seeded: <strong>Ledgerline CPA</strong> (accounting)
          and <strong>Willowbrook Care</strong> (healthcare). The teardown shows
          how, logged in as one, you can read the other&apos;s invoices, team
          PII, and private documents — plus escalate yourself to admin.
        </p>
        <p style={{ color: "var(--muted)", margin: 0 }}>
          Endpoints: <code>/api/team</code>, <code>/api/admin/revenue</code>,{" "}
          <code>/api/profile</code>. Tables reachable with the public anon key:{" "}
          <code>orgs</code>, <code>line_items</code>, <code>profiles</code>.
        </p>
      </div>
    </div>
  );
}
