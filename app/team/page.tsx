"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { createClient } from "@/lib/supabase/client";
import type { Me } from "@/lib/useAuth";

type Member = { id: string; full_name: string; role: string; email: string };

export default function TeamPage() {
  return <AppShell>{(me) => <Body me={me} />}</AppShell>;
}

function Body({ me }: { me: Me }) {
  const [rows, setRows] = useState<Member[] | null>(null);

  useEffect(() => {
    const supa = createClient();
    (async () => {
      // the app renders only your firm's teammates (name/role/email)
      const { data } = await supa
        .from("profiles")
        .select("id, full_name, role, email")
        .eq("org_id", me.org_id);
      setRows((data as Member[]) ?? []);
    })();
  }, [me.org_id]);

  return (
    <>
      <h1 className="page-title">Team</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>Everyone at {me.org?.name}.</p>
      <div className="card" style={{ marginTop: "1.2rem", padding: 0, overflow: "hidden" }}>
        <table className="tbl">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
            </tr>
          </thead>
          <tbody>
            {(rows ?? []).map((m) => (
              <tr key={m.id}>
                <td style={{ fontWeight: 600 }}>{m.full_name}</td>
                <td className="mono" style={{ color: "var(--muted)" }}>{m.email}</td>
                <td>
                  <span className={`badge ${m.role}`}>{m.role}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
