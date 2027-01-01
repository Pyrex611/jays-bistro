import { useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { SITE, assetUrl } from "../../config/site.js";
import { api } from "../../services/api.js";
import { Field } from "../ui/FormField.jsx";
import { inputClass } from "../ui/formStyles.js";
import { btnPrimary } from "./ui.jsx";
import OriginPill from "../layout/OriginPill.jsx";

/** Password lock. The browser sends the password to the server over HTTPS; the server checks it against the hash in private storage. */
export default function MerchantLogin({ onUnlocked, demo = false }) {
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      onUnlocked(await api.merchant.login(password));
    } catch (err) {
      setError(err.status === 429 ? `Too many attempts. Try again in ${Math.ceil((err.data?.retryAfter ?? 600) / 60)} min.` : err.message);
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-svh flex-col bg-oat-300 bg-[radial-gradient(120%_80%_at_20%_0%,rgba(255,255,255,0.55),transparent_60%)] px-4 pt-8">
      <div className="flex flex-1 items-center justify-center pb-8">
      <form onSubmit={submit} className="w-full max-w-sm rounded-3xl bg-oat-50 p-7 shadow-card" noValidate>
        <img src={assetUrl(SITE.logoPath)} alt="" className="mx-auto h-20 w-20 rounded-full border border-oat-300 object-cover" />
        <h1 className="mt-4 text-center font-display text-xl font-bold text-leaf-800">Kitchen Console</h1>
        <p className="mt-1 text-center text-xs text-ink-500">Jay&apos;s Bistro · merchant portal</p>

        <div className="mt-6">
          <Field id="pw" label="Password" error={error}>
            <div className="relative">
              <input id="pw" type={show ? "text" : "password"} autoFocus autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputClass(error)} pr-12`} />
              <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-ink-500 hover:bg-oat-200">
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </Field>
        </div>
        {demo && (
          <p className="mt-3 rounded-xl bg-ember-200 px-3 py-2 text-xs font-semibold text-ember-900">
            Demo mode: nothing is connected yet. Use the setup password <code className="rounded bg-white/60 px-1.5 py-0.5 font-mono">jays-setup</code>.
          </p>
        )}
        <button type="submit" disabled={busy || !password} className={`${btnPrimary} mt-5 w-full`}><Lock size={16} /> {busy ? "Checking…" : "Unlock"}</button>
        <p className="mt-4 text-center text-xs text-ink-500">This page is private and isn&apos;t listed on the website.</p>
      </form>
      </div>
      <OriginPill />
    </div>
  );
}
