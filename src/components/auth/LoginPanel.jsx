import { useEffect, useState } from "react";
import { LogIn, Mail, ShieldCheck } from "lucide-react";
import { SITE, assetUrl } from "../../config/site.js";
import { useAuth } from "../../context/AuthContext.js";
import { runtime } from "../../services/runtime.js";
import { ROLES, ROLE_LABELS, ROLE_SUMMARIES, isInternalRole } from "../../lib/rbac.js";
import { sendEmailOtp, signInWithGoogle, verifyEmailOtp } from "../../services/supabaseAuth.js";
import { Field } from "../ui/FormField.jsx";
import { inputClass } from "../ui/formStyles.js";
import { Card, btnPrimary, btnGhost } from "../merchant/ui.jsx";
import MerchantLogin from "../merchant/MerchantLogin.jsx";
import OriginPill from "../layout/OriginPill.jsx";
import NewsletterOptIn from "../ui/NewsletterOptIn.jsx";
import { subscribeNewsletter } from "../../lib/newsletter.js";
import { api } from "../../services/api.js";

/**
 * Sign-in for both the storefront (/login) and the console.
 *   • Demo mode (nothing connected): pick one of the five demo roles to try every permission level.
 *   • Live: Google for team members, email one-time code for customers, plus the owner password break-glass.
 */
export default function LoginPanel({ redirect = "/merchant", onSignedIn }) {
  const { auth, refresh, demoSignIn, supabaseReady } = useAuth();
  const demo = runtime.isDemo() || Boolean(auth?.demo);
  const supabase = Boolean(auth?.supabase);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [newsletter, setNewsletter] = useState(false);
  const [setup, setSetup] = useState(null);

  useEffect(() => {
    if (demo || redirect !== "/merchant") return undefined;
    let cancelled = false;
    api.auth
      .setup()
      .then((d) => { if (!cancelled) setSetup(d?.setup ?? null); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [demo, redirect]);

  const run = async (key, fn) => {
    setBusy(key);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e?.message || "Something went wrong. Please try again.");
    } finally {
      setBusy("");
    }
  };

  const pickRole = (role) => run(`role-${role}`, async () => {
    const user = await demoSignIn(role);
    if (!isInternalRole(user.role) && redirect === "/merchant") {
      window.location.assign("/");
      return;
    }
    onSignedIn?.(user);
  });

  const google = () => run("google", async () => {
    try {
      const session = await signInWithGoogle();
      if (!session) return; // popup blocked: the page is redirecting
      let me = await refresh();
      if (redirect === "/merchant" && me?.user?.role === "client") {
        const claim = await api.auth.claimOwner().catch(() => null);
        if (claim?.claimed) me = await refresh();
      }
      if (newsletter && me?.user?.email) await subscribeNewsletter({ email: me.user.email, name: me.user.name || "", source: "signup_google" });
      onSignedIn?.(me?.user ?? { role: "client" });
    } catch (e) {
      if (e?.cancelled) return; // user closed the popup
      throw e;
    }
  });

  const sendCode = () => run("send", async () => {
    await sendEmailOtp(email.trim());
    setCodeSent(true);
  });

  const verify = () => run("verify", async () => {
    await verifyEmailOtp(email.trim(), code.trim());
    let me = await refresh();
    if (redirect === "/merchant" && me?.user?.role === "client") {
      const claim = await api.auth.claimOwner().catch(() => null);
      if (claim?.claimed) me = await refresh();
    }
    if (newsletter) await subscribeNewsletter({ email: email.trim(), source: "signup_email" });
    setCodeSent(false);
    onSignedIn?.(me?.user ?? { role: "client" });
  });

  if (showPassword) {
    return (
      <div className="space-y-3">
        <MerchantLogin demo={demo} onUnlocked={async () => { await refresh(); onSignedIn?.({ role: "jay" }); }} />
        <button type="button" onClick={() => setShowPassword(false)} className="mx-auto inline-flex min-h-11 items-center text-xs font-bold text-leaf-700 underline">Back to sign-in options</button>
      </div>
    );
  }

  return (
    <div className="flex min-h-svh flex-col bg-oat-300 bg-[radial-gradient(120%_80%_at_20%_0%,rgba(255,255,255,0.55),transparent_60%)] px-4 pt-8">
      <div className="flex flex-1 items-center justify-center pb-8">
        <Card className="w-full max-w-sm !rounded-3xl !p-6 shadow-card">
          <img src={assetUrl(SITE.logoPath)} alt="" className="mx-auto h-16 w-16 rounded-full border border-oat-300 object-cover" />
          <h1 className="mt-3 text-center font-display text-xl font-bold text-leaf-800">Sign in to Jay&apos;s Bistro</h1>
          <p className="mt-1 text-center text-xs text-ink-500">{redirect === "/merchant" ? "Kitchen console · team accounts" : "Order history, receipts and loyalty"}</p>

          {setup?.bootstrap && (
            <p className="mt-4 rounded-xl border border-ember-300 bg-ember-100 px-3 py-2 text-xs font-semibold text-ember-900">
              First-time setup: no supervisor exists yet. Sign in with Google or an email code to claim the owner console — the first account becomes Jay (Superadmin).
            </p>
          )}

          {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>}

          {demo && (
            <div className="mt-5">
              <p className="rounded-xl bg-ember-200 px-3 py-2 text-xs font-semibold text-ember-900">Demo mode: pick an account to preview its permissions. Nothing is connected yet.</p>
              <ul className="mt-3 space-y-2">
                {ROLES.map((role) => (
                  <li key={role}>
                    <button type="button" disabled={Boolean(busy)} onClick={() => pickRole(role)} className="flex w-full items-center gap-3 rounded-2xl border border-oat-300 bg-oat-100 p-3 text-left transition hover:bg-oat-200 disabled:opacity-50">
                      <span className="surface-oat flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl text-leaf-800"><ShieldCheck size={17} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-ink-900">{ROLE_LABELS[role]}</span>
                        <span className="block text-xs text-ink-500">{ROLE_SUMMARIES[role]}</span>
                      </span>
                      <span className="text-xs font-bold text-leaf-700">{busy === `role-${role}` ? "…" : "Use"}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => setShowPassword(true)} className="mt-3 inline-flex min-h-11 w-full items-center justify-center text-xs font-bold text-ink-500 underline">Owner password sign-in</button>
            </div>
          )}

          {!demo && supabase && supabaseReady && (
            <div className="mt-5 space-y-4">
              <button type="button" disabled={Boolean(busy)} onClick={google} className={`${btnPrimary} w-full`}><LogIn size={16} /> {busy === "google" ? "Opening Google…" : "Continue with Google"}</button>
              <p className="text-center text-xs text-ink-500">Team members use Google. Customers can use an email code below.</p>
              <div className="border-t border-dashed border-oat-400 pt-4">
                {!codeSent ? (
                  <div className="space-y-2">
                    <Field id="login-email" label="Email for a one-time code">
                      <input id="login-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={inputClass(false)} />
                    </Field>
                    <button type="button" disabled={Boolean(busy) || !email.trim()} onClick={sendCode} className={`${btnGhost} w-full`}><Mail size={16} /> {busy === "send" ? "Sending…" : "Email me a code"}</button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-ink-600">We sent a code to <b>{email}</b>.</p>
                    <Field id="login-code" label="6-digit code">
                      <input id="login-code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))} className={inputClass(false)} />
                    </Field>
                    <button type="button" disabled={Boolean(busy) || code.trim().length < 4} onClick={verify} className={`${btnPrimary} w-full`}>{busy === "verify" ? "Checking…" : "Verify and sign in"}</button>
                    <button type="button" onClick={() => setCodeSent(false)} className="mx-auto inline-flex min-h-11 items-center text-xs font-bold text-leaf-700 underline">Use a different email</button>
                  </div>
                )}
              </div>
              {redirect !== "/merchant" && (
                <NewsletterOptIn id="nl-signup" checked={newsletter} onChange={setNewsletter} />
              )}
              {setup?.password !== false && (
                <button type="button" onClick={() => setShowPassword(true)} className="mx-auto inline-flex min-h-11 items-center text-xs font-bold text-ink-500 underline">Owner password sign-in</button>
              )}
            </div>
          )}

          {!demo && !(supabase && supabaseReady) && (
            <div className="mt-5 space-y-3">
              <p className="rounded-xl bg-ember-200 px-3 py-2 text-xs font-semibold text-ember-900">Google/Supabase sign-in isn&apos;t connected on this deployment yet. Use the owner password to open the console.</p>
              <button type="button" onClick={() => setShowPassword(true)} className={`${btnPrimary} w-full`}>Owner password sign-in</button>
            </div>
          )}

          <p className="mt-5 text-center text-xs text-ink-500">{redirect === "/merchant" ? "This page is private and isn't listed on the website." : "Guest checkout still works without an account."}</p>
        </Card>
      </div>
      <OriginPill />
    </div>
  );
}
