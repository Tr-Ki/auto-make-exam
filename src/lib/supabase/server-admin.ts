import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { FailClosedConfigError } from "@/config/env";

/**
 * SERVER-ONLY module.
 * Tuyệt đối không import từ bất kỳ file `"use client"` nào.
 */
export function createSupabaseServerAdminClient(
  env: Record<string, string | undefined> = process.env
): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new FailClosedConfigError(
      "SECURITY_VIOLATION: Supabase service_role client cannot run in browser."
    );
  }

  const url = (env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const serviceRoleKey = (env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

  if (!url || !serviceRoleKey) {
    throw new FailClosedConfigError(
      "Thiếu NEXT_PUBLIC_SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY phía server."
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
