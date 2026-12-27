import { createClient } from "@supabase/supabase-js";

// Service-role client: bypasses RLS, so every query must filter by user/gym itself.
// Needed inside unstable_cache, which can't read the request's auth cookies.
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}
