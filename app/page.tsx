const FINDINGS = [
  { n: 1, t: "RLS off on `orgs`", s: "crit" },
  { n: 2, t: "`line_items` has no policy", s: "crit" },
  { n: 3, t: "`using (true)` on `profiles`", s: "crit" },
  { n: 4, t: "Service key in the browser", s: "crit" },
  { n: 5, t: "Admin API skips role check", s: "high" },
  { n: 6, t: "Mass assignment → self-promote", s: "high" },
  { n: 7, t: "Storage bucket is public", s: "high" },
  { n: 8, t: "PII over-exposure via `*`", s: "med" },
];

export default function Home() {
  return (
    <div className="wrap">
      <p className="banner">
        ⚠️ <strong>Intentionally vulnerable demo.</strong> This app was
        AI-scaffolded and left insecure on purpose to demonstrate eight common
        multi-tenant Supabase mistakes. All data is fake.
      </p>

      <div className="kicker">Practice Portal</div>
      <h1 style={{ fontSize: "2.6rem", marginBottom: "0.25rem", lineHeight: 1.1 }}>
        The client portal your firm has been waiting for.
      </h1>
      <p style={{ color: "var(--muted)", fontSize: "1.15rem", maxWidth: "58ch" }}>
        Invoices, documents, and your whole team — one secure place. Trusted by
        firms in accounting and healthcare.
      </p>

      <div style={{ display: "flex", gap: "0.7rem", flexWrap: "wrap", margin: "1.6rem 0 0.5rem" }}>
        <a className="btn" href="/login">
          Open the app →
        </a>
        <a className="btn danger" href="/security">
          Run the exploits →
        </a>
      </div>
      <p style={{ color: "var(--faint)", fontSize: "0.9rem", marginTop: "0.6rem" }}>
        It looks like a finished SaaS. It leaks every firm&apos;s data to every other firm.
      </p>

      <div className="card" style={{ marginTop: "2rem" }}>
        <div className="kicker">For reviewers</div>
        <p style={{ marginTop: "0.4rem" }}>
          Two tenants are seeded: <strong>Ledgerline CPA</strong> (accounting)
          and <strong>Willowbrook Care</strong> (healthcare). Log in as anyone
          (one-click on the <a href="/login">sign-in page</a>), browse the app —
          then open the <a href="/security">Security X-ray</a> and fire each
          exploit live: read the other firm&apos;s invoices, team PII, and
          private patient documents, and escalate a member to admin.
        </p>
      </div>

      <h2 style={{ fontSize: "1.15rem", margin: "2rem 0 0.8rem" }}>The eight findings</h2>
      <div className="grid-kpi">
        {FINDINGS.map((f) => (
          <a
            key={f.n}
            href="/security"
            className="card kpi"
            style={{ textDecoration: "none", display: "block" }}
          >
            <div className="kicker">
              Finding #{f.n} <span className={`badge ${f.s}`}>{f.s === "crit" ? "Critical" : f.s === "high" ? "High" : "Medium"}</span>
            </div>
            <div style={{ marginTop: "0.4rem", color: "var(--ink)", fontWeight: 600 }}>{f.t}</div>
          </a>
        ))}
      </div>

      <p style={{ color: "var(--muted)", marginTop: "2rem", fontSize: "0.95rem" }}>
        Full teardown — how each bug was planted, exploited, and fixed —{" "}
        <a href="https://vandykeportfolio.com/projects/vibe-coded-saas-teardown">on the portfolio →</a>
      </p>
    </div>
  );
}
