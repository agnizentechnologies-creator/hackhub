import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface SupabaseEnvConfig {
  url: string;
  publishableKey: string;
}

/**
 * Validates required public Supabase environment variables for Vite.
 * Throws a descriptive error when configuration is missing or malformed.
 */
export function validateSupabaseEnv(
  url: string | undefined = import.meta.env.VITE_SUPABASE_URL,
  publishableKey: string | undefined = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
): SupabaseEnvConfig {
  const trimmedUrl = url?.trim();
  const trimmedKey = publishableKey?.trim();

  if (!trimmedUrl) {
    throw new Error(
      "Missing VITE_SUPABASE_URL. Define VITE_SUPABASE_URL in .env.local before initializing Supabase.",
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmedUrl);
  } catch {
    throw new Error(
      `Invalid VITE_SUPABASE_URL ("${trimmedUrl}"). Expected a valid https:// Supabase project URL.`,
    );
  }

  const isLocalhost =
    parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  if (parsed.protocol !== "https:" && !isLocalhost) {
    throw new Error(
      "Insecure VITE_SUPABASE_URL protocol. Supabase connections must use https:// outside localhost.",
    );
  }

  if (!trimmedKey) {
    throw new Error(
      "Missing VITE_SUPABASE_PUBLISHABLE_KEY. Define VITE_SUPABASE_PUBLISHABLE_KEY in .env.local before initializing Supabase.",
    );
  }

  return {
    url: trimmedUrl,
    publishableKey: trimmedKey,
  };
}

const envConfig = validateSupabaseEnv();

const isAdminPortalContext =
  typeof window !== "undefined" &&
  (window.location.pathname === "/admin" ||
    window.location.pathname.startsWith("/admin/") ||
    window.location.pathname === "/admin.html");

/**
 * Centralized, reusable Supabase client instance for HackHub Campus.
 * Uses separate storage keys for Student vs. Admin portals so sessions in one
 * tab never overwrite or refresh the other.
 */
export const supabase: SupabaseClient = createClient(
  envConfig.url,
  envConfig.publishableKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: isAdminPortalContext
        ? "hackhub-campus-admin-auth"
        : "hackhub-campus-auth",
    },
  },
);
