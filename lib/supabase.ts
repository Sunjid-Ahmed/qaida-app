import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Optional. Without env vars the app runs fully in guest mode (localStorage).
// No keys are ever hardcoded — set them in .env.local / Vercel (see
// .env.example and README.md). Only the anon (public) key belongs here;
// never put the service_role key in a NEXT_PUBLIC_ variable.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

export const supabaseConfigured = Boolean(url && anonKey);
// Alias matching the phase3 naming, for convenience.
export const isSupabaseConfigured = supabaseConfigured;

let client: SupabaseClient | null = null;

/** Shared browser client, or null in guest mode (env vars missing). */
export function getSupabase(): SupabaseClient | null {
  if (!url || !anonKey) return null;
  if (!client) {
    client = createClient(url, anonKey, {
      auth: {
        // Magic-link flow: persist the session and pick the tokens up
        // from the redirect URL when the user returns from their email.
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}
