import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronRight, LayoutDashboard, LogOut, ReceiptText, Sparkles } from "lucide-react";
import Button from "../ui/Button.jsx";
import Sheet from "../ui/Sheet.jsx";
import { Field } from "../ui/FormField.jsx";
import { inputClass } from "../ui/formStyles.js";
import { loadCustomer, saveCustomer } from "../../lib/cartStorage.js";
import { TIERS, tierProgress } from "../../lib/tiers.js";
import { formatPrice } from "../../lib/format.js";
import { useAuthOptional } from "../../context/AuthContext.js";
import { api } from "../../services/api.js";
import { ROLE_LABELS, isInternalRole } from "../../lib/rbac.js";
import OriginPill from "../layout/OriginPill.jsx";
import ThemeToggle from "../layout/ThemeToggle.jsx";

/**
 * Profile: account (when signed in) with synced details, transaction-history shortcut, level modal and server-side loyalty;
 * guests keep the device-local details and loyalty they had before. Guest checkout stays unchanged.
 */
export default function ProfileView({ spend = 0 }) {
  const auth = useAuthOptional();
  const signedIn = Boolean(auth?.user);
  const [form, setForm] = useState(() => {
    const saved = { name: "", phone: "", email: "", address: "", ...loadCustomer() };
    const profile = auth?.profile;
    return {
      name: profile?.fullName || saved.name,
      phone: profile?.phone || saved.phone,
      email: saved.email || auth?.user?.email || profile?.email || "",
      address: profile?.address || saved.address,
    };
  });
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [orders, setOrders] = useState(null);
  const [serverSpend, setServerSpend] = useState(null);
  const [levelsOpen, setLevelsOpen] = useState(false);
  const appliedUser = useRef(null);

  // Merge synced account details into the form once the profile loads (or after signing in on this page).
  useEffect(() => {
    if (!auth?.user?.id || !auth.profile || appliedUser.current === auth.user.id) return undefined;
    appliedUser.current = auth.user.id;
    const profile = auth.profile;
    const timer = setTimeout(() => {
      setForm((f) => ({
        name: profile.fullName || f.name,
        phone: profile.phone || f.phone,
        email: auth.user.email || f.email,
        address: profile.address || f.address,
      }));
    }, 0);
    return () => clearTimeout(timer);
  }, [auth?.user, auth?.profile]);

  useEffect(() => {
    if (!auth?.user?.id) return undefined;
    let cancelled = false;
    api.account
      .orders()
      .then((data) => {
        if (cancelled) return;
        setOrders(data.orders ?? []);
        setServerSpend(Number(data.spend) || 0);
      })
      .catch(() => {
        if (!cancelled) setOrders([]);
      });
    return () => {
      cancelled = true;
    };
  }, [auth?.user?.id]);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setSaved(false);
    setError("");
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const clean = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      address: form.address.trim(),
    };
    saveCustomer(clean);
    setForm(clean);
    if (!signedIn) {
      setSaved(true);
      return;
    }
    setSaving(true);
    try {
      await auth.updateProfile({ fullName: clean.name, phone: clean.phone, address: clean.address });
      setSaved(true);
    } catch (err) {
      setError(err.message || "Couldn't save to your account.");
    } finally {
      setSaving(false);
    }
  };

  const effectiveSpend = signedIn && serverSpend != null ? serverSpend : spend;
  const { tier, next, remaining, percent } = tierProgress(effectiveSpend);

  return (
    <div className="space-y-5 px-4 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-4">
      <section>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-ember-700 dark:text-ember-400">Your account</p>
        <h1 className="font-display text-2xl font-bold text-leaf-950 dark:text-oat-50">Profile</h1>
        <p className="mt-1 text-xs text-ink-600 dark:text-espresso-200">
          {signedIn ? "Your details, favourites, orders and points are synced to your account." : "Your details are remembered on this device and filled in automatically at checkout."}
        </p>
      </section>

      <section aria-label={signedIn ? "Signed in" : "Sign in"} className="rounded-3xl border border-oat-300 bg-oat-50 p-4">
        {signedIn ? (
          <>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-ember-700">Signed in</p>
              <h2 className="font-display text-lg font-bold text-leaf-800">{auth.user.name}</h2>
              <p className="truncate text-xs text-ink-500">{auth.user.email || auth.profile?.email || "Member"}</p>
            </div>
            <p className="mt-2 text-xs text-ink-500">Favourites, saved details, receipts and level progress follow you across devices.</p>
          </>
        ) : (
          <>
            <h2 className="font-display text-lg font-bold text-leaf-800">Sign in to save your details</h2>
            <p className="mt-0.5 text-xs text-ink-500">Sync favourites, receipts and loyalty points across devices with Google or an email code. Guest checkout always works.</p>
            <a href="/login" className="mt-3 inline-flex items-center justify-center rounded-full bg-leaf-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-leaf-800">
              Sign in or create an account
            </a>
          </>
        )}
      </section>

      {signedIn && isInternalRole(auth.user.role) && (
        <a href="/merchant" className="flex items-center justify-between gap-3 rounded-3xl border border-oat-300 bg-oat-50 p-4 text-leaf-950 transition hover:bg-oat-100 dark:border-espresso-700 dark:bg-espresso-900 dark:text-oat-50 dark:hover:bg-espresso-800">
          <span className="flex min-w-0 items-center gap-3">
            <span className="surface-ember flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl text-ember-900">
              <LayoutDashboard size={18} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block font-display text-base font-bold">Merchant dashboard</span>
              <span className="block text-xs text-ink-600 dark:text-espresso-200">Open the {ROLE_LABELS[auth.user.role] ?? "team"} console for your role</span>
            </span>
          </span>
          <ChevronRight size={18} className="flex-shrink-0 text-ember-700 dark:text-ember-400" aria-hidden="true" />
        </a>
      )}

      <section aria-labelledby="tier-heading" className="surface-oat rounded-3xl p-5 text-leaf-950 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-leaf-900">Member level</p>
          <span className="flex-shrink-0 rounded-full bg-oat-50/80 px-3 py-1 text-xs font-black tabular-nums text-leaf-800">{effectiveSpend === 0 ? "New member" : `${formatPrice(effectiveSpend)} spent`}</span>
        </div>
        <button
          type="button"
          onClick={() => setLevelsOpen(true)}
          aria-label="View all member levels"
          aria-haspopup="dialog"
          className="press mt-1 inline-flex min-h-11 w-full items-center justify-between gap-2 rounded-xl text-left"
        >
          <h2 id="tier-heading" className="font-display text-2xl font-bold text-leaf-950">
            Level {tier.level} · {tier.name}
          </h2>
          <ChevronRight size={20} className="flex-shrink-0 text-leaf-800" aria-hidden="true" />
        </button>

        {next ? (
          <div className="mt-4">
            <div className="flex justify-between gap-2 text-xs font-semibold text-leaf-900">
              <span>Next: Level {next.level} · {next.name}</span>
              <span>{formatPrice(remaining)} to go</span>
            </div>
            <div
              className="mt-1.5 h-2 overflow-hidden rounded-full bg-leaf-950/15"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              aria-label={`Progress to level ${next.level}`}
            >
              <div className="h-full rounded-full bg-ember-500 transition-[width] duration-500" style={{ width: `${percent}%` }} />
            </div>
          </div>
        ) : (
          <p className="mt-3 text-xs font-semibold text-leaf-900">Top level reached — thank you for being a regular.</p>
        )}
        <p className="mt-3 text-xs leading-relaxed text-leaf-900/80">
          {signedIn
            ? "Paid orders on your account count toward levels 1–10. Orders placed before signing in stay unclaimed."
            : "Paid orders count toward levels 1–10. Without an account, this device remembers your details, favourites and paid orders."}
        </p>
      </section>

      <a href="/transactions" className="flex items-center justify-between gap-3 rounded-3xl border border-oat-300 bg-oat-50 p-4 transition hover:bg-oat-100">
        <span className="flex min-w-0 items-center gap-3">
          <span className="surface-ember flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl text-ember-900">
            <ReceiptText size={18} aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block font-display text-base font-bold text-leaf-800">Transaction history</span>
            <span className="block text-xs text-ink-500">
              {signedIn ? (orders === null ? "Loading receipts…" : orders.length ? `${orders.length} receipt${orders.length === 1 ? "" : "s"} · open one for its receipt` : "No receipts yet") : "Sign in to see your receipts"}
            </span>
          </span>
        </span>
        <ChevronRight size={18} className="flex-shrink-0 text-leaf-700" aria-hidden="true" />
      </a>

      <details className="group rounded-3xl border border-oat-300 bg-oat-50">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
          <span>
            <span className="block font-display text-lg font-bold text-leaf-800">Your details</span>
            <span className="block text-xs text-ink-500">{signedIn ? "Saved to your account and used to prefill checkout on every device." : "Prefilled from your last checkout — edit and save to update both."}</span>
          </span>
          <ChevronDown size={18} className="flex-shrink-0 text-leaf-700 transition group-open:rotate-180" aria-hidden="true" />
        </summary>
        <form onSubmit={submit} className="space-y-3.5 px-4 pb-4" noValidate>
          <Field id="pf-name" label="Name">
            <input id="pf-name" className={inputClass()} value={form.name} onChange={set("name")} autoComplete="name" placeholder="e.g. Ada Obi" />
          </Field>
          <Field id="pf-phone" label="Phone number">
            <input id="pf-phone" type="tel" inputMode="tel" className={inputClass()} value={form.phone} onChange={set("phone")} autoComplete="tel" placeholder="0806 000 0000" />
          </Field>
          <Field id="pf-email" label="Email" hint={signedIn ? "Sign-in email is managed by your account." : undefined}>
            <input id="pf-email" type="email" inputMode="email" className={inputClass()} value={form.email} onChange={set("email")} autoComplete="email" placeholder="you@example.com" />
          </Field>
          <Field id="pf-address" label="Delivery address">
            <textarea id="pf-address" rows={2} className={`${inputClass()} h-auto py-3`} value={form.address} onChange={set("address")} autoComplete="street-address" placeholder="12 High Level, near the roundabout" />
          </Field>
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? "Saving…" : "Save details"}
            </Button>
            {saved && (
              <span role="status" className="inline-flex items-center gap-1 text-xs font-bold text-leaf-700">
                <Check size={14} aria-hidden="true" /> Saved — checkout will prefill this.
              </span>
            )}
          </div>
        </form>
      </details>

      <Sheet open={levelsOpen} title="Levels & perks" onClose={() => setLevelsOpen(false)}>
        <LevelsLadder spend={effectiveSpend} />
      </Sheet>
      <section aria-labelledby="appearance-heading" className="flex items-center justify-between gap-3 rounded-3xl border border-oat-300 bg-oat-50 p-4">
        <div className="min-w-0">
          <h2 id="appearance-heading" className="font-display text-base font-bold text-leaf-800">Appearance</h2>
          <p className="text-xs text-ink-500">Light is the default; Dark keeps the coffee-brown canvas.</p>
        </div>
        <ThemeToggle />
      </section>

      {signedIn && (
        <button type="button" onClick={() => auth.signOut()} className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border border-oat-400 bg-oat-50 px-4 text-sm font-bold text-ink-700 transition hover:bg-oat-100">
          <LogOut size={15} aria-hidden="true" /> Sign out
        </button>
      )}

      <OriginPill />
    </div>
  );
}

/** Full 1–10 ladder; shown only in the levels modal from the profile card. */
export function LevelsLadder({ spend = 0 }) {
  const { tier } = tierProgress(spend);
  return (
    <div>
      <p className="text-xs text-ink-500">Levels rise with lifetime spend. {formatPrice(250_000)} spent is Level 3.</p>
      <ol className="mt-3 space-y-2">
        {TIERS.map((t) => {
          const current = t.level === tier.level;
          const reached = spend >= t.threshold;
          return (
            <li
              key={t.level}
              className={`rounded-2xl border p-3 ${
                current ? "border-leaf-700 bg-oat-100" : reached ? "border-oat-300 bg-oat-100" : "border-oat-300/70 bg-oat-50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-extrabold text-leaf-900">Level {t.level} · {t.name}</p>
                <span className="flex-shrink-0 text-xs font-bold tabular-nums text-ink-600">{t.threshold === 0 ? "Free" : formatPrice(t.threshold)}</span>
              </div>
              <ul className="mt-1 space-y-0.5 text-xs text-ink-600">
                {t.perks.map((perk) => (
                  <li key={perk} className="flex gap-1.5">
                    <Sparkles size={12} className="mt-0.5 flex-shrink-0 text-ember-600" aria-hidden="true" />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
