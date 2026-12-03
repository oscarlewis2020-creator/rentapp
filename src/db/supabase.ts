import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { universalStorage } from "../store/storage";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    "Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY in environment variables.",
  );
}

const globalForSupabase = globalThis as typeof globalThis & {
  __rentHubSupabaseClient?: SupabaseClient;
};

function createSupabaseSingleton(): SupabaseClient {
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      storage: universalStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
}

export const supabase: SupabaseClient =
  globalForSupabase.__rentHubSupabaseClient ?? createSupabaseSingleton();

if (!globalForSupabase.__rentHubSupabaseClient) {
  globalForSupabase.__rentHubSupabaseClient = supabase;
}
