import { createBrowserClient } from "@supabase/ssr";

// Ordinary browser client — uses the public anon key. Every query it makes is
// subject to Row-Level Security. This is the correct client for browser code.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
