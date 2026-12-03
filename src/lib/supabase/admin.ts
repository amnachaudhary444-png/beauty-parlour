import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

let cached: SupabaseClient | null = null;

/**
 * Service-role client. Bypasses RLS — use ONLY on the server, and only after the
 * caller has been authorised (admin session check, signed chat token, or a
 * verified Twilio signature). Always filter by salon_id explicitly.
 */
export function createAdminClient(): SupabaseClient {
  if (cached) return cached;
  const { NEXT_PUBLIC_SUPABASE_URL } = env.supabase();
  cached = createClient(NEXT_PUBLIC_SUPABASE_URL, env.supabaseServiceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}
