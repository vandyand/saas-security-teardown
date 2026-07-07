"use client";

import { createClient } from "@supabase/supabase-js";

// ---------------------------------------------------------------------------
// VULN #4 — service-role key shipped to the browser.
//
// This module is "use client" and reads NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY,
// so the service-role key gets bundled into the JavaScript that every visitor
// downloads. The service-role key bypasses ALL Row-Level Security. Anyone who
// opens devtools and reads it owns the entire database.
//
// It "seemed convenient" — the dashboard needed a count across all rows and the
// anon client (correctly) couldn't see them, so the quick fix was to reach for
// the admin client on the client side. The fixed branch deletes this file.
// ---------------------------------------------------------------------------
export const adminBrowser = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY!,
);
