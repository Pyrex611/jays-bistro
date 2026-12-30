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

export const OAUTH_MESSAGE_TYPE = "jb-oauth";
const POPUP_NAME = "jb-oauth";
const POPUP_FEATURES = "width=520,height=640,menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes";

/** True for the postMessage the /auth/callback popup sends back to the opening app window. */
export const isOAuthMessage = (event, origin) => Boolean(event && event.origin === origin && event.data?.type === OAUTH_MESSAGE_TYPE);

/** Tell the window that opened the Google popup whether sign-in succeeded. */
export function notifyOAuthOpener(ok) {
  if (typeof window === "undefined") return false;
  try {
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage({ type: OAUTH_MESSAGE_TYPE, ok: Boolean(ok) }, window.location.origin);
      return true;
    }
  } catch {
    /* opener gone */
  }
  return false;
}

function waitForPopupSession(c, popup, origin) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      settled = true;
      clearInterval(poll);
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
    };
    const finish = (session) => {
      if (settled) return;
      cleanup();
      resolve(session);
    };
    const fail = (err) => {
      if (settled) return;
      cleanup();
      reject(err);
    };
    const onMessage = (event) => {
      if (!isOAuthMessage(event, origin)) return;
      if (!event.data.ok) return fail(Object.assign(new Error("Google sign-in couldn't be completed."), { cancelled: true }));
      c.auth.getSession().then(({ data }) => finish(data.session ?? null), () => finish(null));
    };
    const poll = setInterval(async () => {
      if (popup.closed) {
        const { data } = await c.auth.getSession().catch(() => ({ data: { session: null } }));
        if (data.session) return finish(data.session);
        return fail(Object.assign(new Error("Sign-in was cancelled."), { cancelled: true }));
      }
      const { data } = await c.auth.getSession().catch(() => ({ data: { session: null } }));
      if (data.session) finish(data.session);
    }, 500);
    const timer = setTimeout(() => {
      try { popup.close(); } catch { /* ignore */ }
      fail(new Error("Sign-in timed out. Please try again."));
    }, 180_000);
    window.addEventListener("message", onMessage);
  });
}

/**
 * Google sign-in via a centred popup (like SaaS apps). Opens the popup synchronously inside the click so popup
 * blockers allow it, then waits for /auth/callback to exchange the PKCE code, postMessage back and close.
 * If popups are blocked, falls back to a normal full-page redirect.
 */
export async function signInWithGoogle() {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const popup = typeof window !== "undefined" ? window.open("about:blank", POPUP_NAME, POPUP_FEATURES) : null;
  let c;
  let url;
  try {
    c = await client();
    const { data, error } = await c.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${origin}/auth/callback`, skipBrowserRedirect: true },
    });
    if (error) throw error;
    url = data?.url;
    if (!url) throw new Error("Couldn't start Google sign-in.");
  } catch (e) {
    try { popup?.close(); } catch { /* ignore */ }
    throw e;
  }
  if (!popup) {
    window.location.assign(url);
    return null;
  }
  try {
    popup.location.href = url;
  } catch {
    popup.close();
    window.location.href = url;
    return null;
  }
  return waitForPopupSession(c, popup, origin);
}

/** Runs in /auth/callback: lets Supabase exchange the PKCE code in the URL and returns the session. */
export async function completeOAuthCallback() {
  const c = await client();
  const params = new URLSearchParams(window.location.search);
  const error = params.get("error_description") || params.get("error");
  if (error) throw new Error(error.replaceAll("+", " "));
  if (params.has("code")) {
    for (let i = 0; i < 30; i += 1) {
      const { data, error: sessionError } = await c.auth.getSession();
      if (sessionError) throw sessionError;
      if (data.session) {
        window.history.replaceState(null, "", window.location.pathname);
        return data.session;
      }
      await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error("Sign-in didn't complete. Please try again.");
  }
  const { data, error: sessionError } = await c.auth.getSession();
  if (sessionError) throw sessionError;
  return data.session ?? null;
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
