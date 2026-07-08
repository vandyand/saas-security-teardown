"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { createClient } from "@/lib/supabase/client";

type Doc = { id: string; name: string; kind: string; storage_path: string };

const SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL!;

export default function DocumentsPage() {
  return <AppShell>{() => <Body />}</AppShell>;
}

function Body() {
  const [rows, setRows] = useState<Doc[] | null>(null);

  useEffect(() => {
    const supa = createClient();
    (async () => {
      const { data } = await supa
        .from("documents")
        .select("id, name, kind, storage_path")
        .order("created_at", { ascending: true });
      setRows((data as Doc[]) ?? []);
    })();
  }, []);

  const label: Record<string, string> = {
    kyc: "KYC packet",
    patient_intake: "Patient intake (PHI)",
    file: "File",
  };

  return (
    <>
      <h1 className="page-title">Documents</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>Secure client files for your firm.</p>
      <div className="card" style={{ marginTop: "1.2rem", padding: 0, overflow: "hidden" }}>
        <table className="tbl">
          <thead>
            <tr>
              <th>Document</th>
              <th>Type</th>
              <th style={{ textAlign: "right" }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {(rows ?? []).map((d) => (
              <tr key={d.id}>
                <td style={{ fontWeight: 600 }}>{d.name}</td>
                <td>
                  <span className="badge med">{label[d.kind] ?? d.kind}</span>
                </td>
                <td style={{ textAlign: "right" }}>
                  {/* the app hands out a public bucket URL — that's finding #7 */}
                  <a
                    className="btn secondary"
                    href={`${SUPA}/storage/v1/object/public/documents/${d.storage_path}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Download
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
