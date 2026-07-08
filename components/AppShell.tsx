"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useMe, type Me } from "@/lib/useAuth";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/invoices", label: "Invoices" },
  { href: "/team", label: "Team" },
  { href: "/documents", label: "Documents" },
  { href: "/security", label: "Security X-ray", accent: true },
];

export function AppShell({ children }: { children: (me: Me) => React.ReactNode }) {
  const { me, loading } = useMe();
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await createClient().auth.signOut();
    router.replace("/login");
  }

  if (loading || !me) {
    return (
      <div style={{ padding: "3rem", color: "var(--muted)" }}>Loading your workspace…</div>
    );
  }

  return (
    <div className="app">
      <aside className="side">
        <div className="brand">
          Practice<span>Portal</span>
        </div>
        <div className="firm">
          {me.org?.name ?? "—"}
          {me.org?.vertical ? ` · ${me.org.vertical}` : ""}
        </div>
        {NAV.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={`nav-link${pathname === n.href ? " active" : ""}`}
            style={n.accent ? { color: "var(--accent)" } : undefined}
          >
            {n.label}
          </Link>
        ))}
        <button className="nav-link danger" onClick={logout} style={{ background: "none", border: "none", textAlign: "left", cursor: "pointer" }}>
          Sign out
        </button>
      </aside>
      <div className="main">
        <div className="topbar">
          <div className="banner" style={{ padding: "0.4rem 0.8rem", fontSize: "0.8rem" }}>
            ⚠️ Intentionally-vulnerable demo — fake data.{" "}
            <a href="https://vandykeportfolio.com/projects/vibe-coded-saas-teardown">Read the teardown →</a>
          </div>
          <div className="who">
            {me.full_name} · <span className={`badge ${me.role}`}>{me.role}</span>
          </div>
        </div>
        <div className="content">{children(me)}</div>
      </div>
    </div>
  );
}
