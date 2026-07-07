import { createClient } from "@supabase/supabase-js";

// Resolve the calling user from a Supabase access token passed as a Bearer
// header. Returns the auth user (id, email, ...) or null. This is a legitimate
// helper — the vulnerabilities are in what the *routes* do (or fail to do) with
// the result, not in this function.
export async function getUser(req: Request) {
  const header = req.headers.get("authorization") ?? "";
  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { global: { headers: { Authorization: `Bearer ${token}` } } },
  );
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user;
}
