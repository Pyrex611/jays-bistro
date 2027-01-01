import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { SITE, assetUrl } from "../config/site.js";
import { useAuthOptional } from "../context/AuthContext.js";
import { usePageHead } from "../hooks/usePageHead.js";
import { completeOAuthCallback, notifyOAuthOpener } from "../services/supabaseAuth.js";
import { btnPrimary } from "../components/merchant/ui.jsx";
import OriginPill from "../components/layout/OriginPill.jsx";

/** /auth/callback — finishes the Google popup sign-in, tells the opener window, then closes. */
export default function OAuthCallbackPage() {
  usePageHead({ title: `Signing in · ${SITE.name}`, robots: "noindex, nofollow" });
  const auth = useAuthOptional();
  const navigate = useNavigate();
  const started = useRef(false);
  const [state, setState] = useState({ status: "working", message: "Signing you in…" });

  useEffect(() => {
    if (started.current) return undefined;
    started.current = true;
    let cancelled = false;
    completeOAuthCallback()
      .then(async (session) => {
        if (cancelled) return;
        notifyOAuthOpener(true);
        const inPopup = typeof window !== "undefined" && window.opener && !window.opener.closed;
        if (inPopup) {
          window.close();
          setTimeout(() => {
            if (!cancelled) setState({ status: "done", message: "Signed in. You can close this window." });
          }, 500);
          return;
        }
        const me = session ? await auth?.refresh?.().catch(() => null) : null;
        setState({ status: "done", message: "Signed in. Redirecting…" });
        navigate(me?.user && me.user.role !== "client" ? "/merchant" : "/", { replace: true });
      })
      .catch((e) => {
        if (cancelled) return;
        notifyOAuthOpener(false);
        setState({ status: "error", message: e?.message || "Sign-in failed. Please try again." });
      });
    return () => {
      cancelled = true;
    };
  }, [auth, navigate]);

  return (
    <div className="flex min-h-svh flex-col bg-oat-300 bg-[radial-gradient(120%_80%_at_20%_0%,rgba(255,255,255,0.55),transparent_60%)] px-4 pt-8">
      <div className="flex flex-1 items-center justify-center pb-8">
      <div className="w-full max-w-sm rounded-3xl bg-oat-50 p-7 text-center shadow-card" role="status" aria-live="polite">
        <img src={assetUrl(SITE.logoPath)} alt="" className="mx-auto h-16 w-16 rounded-full border border-oat-300 object-cover" />
        <h1 className="mt-3 font-display text-lg font-bold text-leaf-800">Signing in to {SITE.name}</h1>
        {state.status === "working" ? (
          <p className="mt-3 inline-flex items-center gap-2 text-sm text-ink-600"><Loader2 size={16} className="animate-spin text-leaf-700" /> {state.message}</p>
        ) : (
          <>
            <p className="mt-2 text-sm text-ink-600">{state.message}</p>
            <div className="mt-5 flex flex-col gap-2">
              <Link to="/" className={btnPrimary}>Back to the menu</Link>
              {state.status === "error" && <Link to="/login" className="text-xs font-bold text-leaf-700 underline">Try signing in again</Link>}
            </div>
          </>
        )}
      </div>
      </div>
      <OriginPill />
    </div>
  );
}
