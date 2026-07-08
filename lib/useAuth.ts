"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export type Me = {
  id: string;
  email: string;
  full_name: string;
  role: string;
  org_id: string;
  org?: { name: string; vertical: string };
};

// Client-side session + profile loader. Redirects to /login when unauthenticated.
// (profiles/orgs are readable via the app's normal queries — the vulnerabilities
// grant *extra* access, they don't block the intended per-tenant views.)
export function useMe(): { me: Me | null; loading: boolean } {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const supa = createClient();
    let alive = true;
    (async () => {
      const {
        data: { user },
      } = await supa.auth.getUser();
      if (!user) {
        router.replace("/login");
        return;
      }
      const { data: p } = await supa
        .from("profiles")
        .select("id, email, full_name, role, org_id")
        .eq("id", user.id)
        .single();
      let org: Me["org"];
      if (p?.org_id) {
        const { data: o } = await supa
          .from("orgs")
          .select("name, vertical")
          .eq("id", p.org_id)
          .single();
        org = o ?? undefined;
      }
      if (!alive) return;
      setMe(p ? { ...(p as Me), email: p.email ?? user.email!, org } : null);
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [router]);

  return { me, loading };
}
