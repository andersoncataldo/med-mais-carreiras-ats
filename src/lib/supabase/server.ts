import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getSupabaseAdminConfig, getSupabasePublicConfig } from "./config";

export async function createClient() {
  const cookieStore = await cookies();
  const { url, key } = getSupabasePublicConfig();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Chamado dentro de Server Component: o proxy.ts renova a sessão.
        }
      },
    },
  });
}

/**
 * Cliente administrativo server-only (bypassa RLS).
 * NUNCA importe ou exponha em Client Components.
 */
export function createAdminClient() {
  const { url, secretKey } = getSupabaseAdminConfig();
  return createSupabaseJsClient(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
