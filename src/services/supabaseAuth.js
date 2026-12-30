/**
 * Supabase browser auth (PKCE). The library is loaded only when Supabase env vars exist and only on
 * sign-in/console routes, so storefront visitors never download it.
 */
const url = () => import.meta.env?.VITE_SUPABASE_URL;
const anonKey = () => import.meta.env?.VITE_SUPABASE_ANON_KEY;

export const supabaseConfigured = () => Boolean(url() && anonKey());

let clientPromise = null;
async function client() {
  if (!supabaseConfigured()) throw new Error("Supabase isn't configured yet.");
  clientPromise ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(url(), anonKey(), {
      auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    }),
  );
  return clientPromise;
}

export async function getAccessToken() {
  if (!supabaseConfigured()) return null;
  try {
    const c = await client();
    const { data } = await c.auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

export async function signInWithGoogle(redirectPath = "/merchant") {
  const c = await client();
  const redirectTo = typeof window !== "undefined" ? `${window.location.origin}${redirectPath}` : undefined;
  const { error } = await c.auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
  if (error) throw error;
}

export async function sendEmailOtp(email) {
  const c = await client();
  const emailRedirectTo = typeof window !== "undefined" ? `${window.location.origin}/` : undefined;
  const { error } = await c.auth.signInWithOtp({ email, options: { emailRedirectTo } });
  if (error) throw error;
}

export async function verifyEmailOtp(email, token) {
  const c = await client();
  const { error } = await c.auth.verifyOtp({ email, token, type: "email" });
  if (error) throw error;
}

export async function signOutSupabase() {
  if (!supabaseConfigured()) return;
  const c = await client();
  await c.auth.signOut().catch(() => {});
}

export async function onSupabaseAuthChange(callback) {
  if (!supabaseConfigured()) return () => {};
  const c = await client();
  const { data } = c.auth.onAuthStateChange(() => callback());
  return () => data.subscription.unsubscribe();
}
