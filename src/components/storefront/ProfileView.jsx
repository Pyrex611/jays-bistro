import { useEffect, useRef, useState } from "react";
import { Check, LogOut, ReceiptText, RotateCcw, Sparkles } from "lucide-react";
import Button from "../ui/Button.jsx";
import { Field } from "../ui/FormField.jsx";
import { inputClass } from "../ui/formStyles.js";
import { loadCustomer, saveCustomer } from "../../lib/cartStorage.js";
import { TIERS, tierProgress } from "../../lib/tiers.js";
import { formatPrice } from "../../lib/format.js";
import { formatLagosDateTime } from "../../lib/receipt.js";
import { useAuthOptional } from "../../context/AuthContext.js";
import { api } from "../../services/api.js";

/**
 * Profile: account (when signed in) with synced details, favourites, order history + reorder and server-side loyalty;
 * guests keep the device-local details and loyalty they had before. Guest checkout stays unchanged.
 */
export default function ProfileView({ spend = 0, onReorder }) {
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
    <div className="space-y-5 px-4 pb-[calc(9.5rem+env(safe-area-inset-bottom))] pt-4">
      <section>
        <p className="text-xs font-bold uppercase tracking-[0.28em] text-sun-300">Your account</p>
        <h1 className="font-display text-2xl font-extrabold text-cream-50">Profile</h1>
        <p className="mt-1 text-xs text-coffee-200">
          {signedIn ? "Your details, favourites, orders and points are synced to your account." : "Your details are remembered on this device and filled in automatically at checkout."}
        </p>
      </section>

      <section aria-label={signedIn ? "Signed in" : "Sign in"} className="rounded-3xl border border-cream-300 bg-cream-50 p-4">
        {signedIn ? (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.28em] text-sun-700">Signed in</p>
                <h2 className="font-display text-lg font-extrabold text-leaf-800">{auth.user.name}</h2>
                <p className="truncate text-xs text-ink-500">{auth.user.email || auth.profile?.email || "Member"}</p>
              </div>
              <button type="button" onClick={() => auth.signOut()} className="inline-flex flex-shrink-0 items-center gap-1 rounded-full border border-cream-400 bg-cream-50 px-3 py-1.5 text-xs font-bold text-ink-700">
                <LogOut size={13} aria-hidden="true" /> Sign out
              </button>
            </div>
            <p className="mt-2 text-xs text-ink-500">Favorites, saved details, receipts and level progress follow you across devices.</p>
          </>
        ) : (
          <>
            <h2 className="font-display text-lg font-extrabold text-leaf-800">Save your account</h2>
            <p className="mt-0.5 text-xs text-ink-500">Sign in with Google or an email code to sync favourites, keep receipts and collect points on every device. Guest checkout still works.</p>
            <a href="/login" className="mt-3 inline-flex items-center justify-center rounded-full bg-leaf-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-leaf-800">
              Sign in or create an account
            </a>
          </>
        )}
      </section>

      <section aria-labelledby="tier-heading" className="surface-sage rounded-3xl p-5 text-leaf-950 shadow-card">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.28em] text-leaf-900">Member level</p>
            <h2 id="tier-heading" className="mt-1 font-display text-2xl font-extrabold text-leaf-950">
              Level {tier.level} · {tier.name}
            </h2>
          </div>
          <span className="flex-shrink-0 rounded-full bg-cream-50/80 px-3 py-1 text-xs font-black tabular-nums text-leaf-800">{formatPrice(effectiveSpend)} spent</span>
        </div>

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
              <div className="h-full rounded-full bg-sun-500 transition-[width] duration-500" style={{ width: `${percent}%` }} />
            </div>
          </div>
        ) : (
          <p className="mt-3 text-xs font-semibold text-leaf-900">Top level reached — thank you for being a regular.</p>
        )}
        <p className="mt-3 text-xs leading-relaxed text-leaf-900/80">
          {signedIn
            ? "Paid orders on your account count toward your level 1–10. Orders placed before signing in on this device stay unclaimed and are not merged automatically."
            : "Paid orders count toward your level 1–10; without an account this device remembers your details, favorites and paid orders."}
        </p>
      </section>

      {signedIn && (
        <section aria-labelledby="orders-heading" className="rounded-3xl border border-cream-300 bg-cream-50 p-4">
          <h2 id="orders-heading" className="font-display text-lg font-extrabold text-leaf-800">Order history</h2>
          <p className="mt-0.5 text-xs text-ink-500">Orders paid while signed in — open a receipt or add the same dishes to your tray.</p>
          {orders === null ? (
            <p role="status" className="mt-3 text-xs text-ink-500">Loading your orders…</p>
          ) : orders.length === 0 ? (
            <p className="mt-3 text-xs text-ink-500">No paid orders on this account yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {orders.map((order) => {
                const when = formatLagosDateTime(order.paidAt);
                const count = order.items.reduce((n, it) => n + (Number(it.quantity) || 0), 0);
                return (
                  <li key={order.id} className="rounded-2xl border border-cream-300 bg-cream-100 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold">
                          {order.fulfilment === "delivery" ? order.zone?.name || "Delivery" : "Pickup"}{" "}
                          <span className="font-mono text-xs font-semibold text-ink-500">{order.code}</span>
                        </p>
                        <p className="text-xs text-ink-500">{when.date} · {when.time} · {count} item{count === 1 ? "" : "s"}</p>
                      </div>
                      <p className="flex-shrink-0 text-sm font-extrabold tabular-nums text-leaf-700">{formatPrice(order.total)}</p>
                    </div>
                    <p className="mt-1 truncate text-xs text-ink-600">{order.items.map((it) => `${it.quantity}× ${it.name}`).join(", ")}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <a href={`/invoice/${order.id}`} className="inline-flex items-center gap-1 rounded-full bg-cream-50 px-3 py-1.5 text-xs font-bold text-leaf-700 ring-1 ring-cream-300">
                        <ReceiptText size={13} aria-hidden="true" /> Receipt
                      </a>
                      {onReorder && (
                        <button type="button" onClick={() => onReorder(order.items)} className="inline-flex items-center gap-1 rounded-full bg-leaf-700 px-3 py-1.5 text-xs font-bold text-white">
                          <RotateCcw size={13} aria-hidden="true" /> Reorder
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <form onSubmit={submit} className="space-y-3.5 rounded-3xl border border-cream-300 bg-cream-50 p-4" noValidate>
        <div>
          <h2 className="font-display text-lg font-extrabold text-leaf-800">Your details</h2>
          <p className="text-xs text-ink-500">{signedIn ? "Saved to your account and used to prefill checkout on every device." : "Prefilled from your last checkout — edit and save to update both."}</p>
        </div>
        <Field id="pf-name" label="Name">
          <input id="pf-name" className={inputClass()} value={form.name} onChange={set("name")} autoComplete="name" placeholder="Ada Obi" />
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

      <section aria-labelledby="ladder-heading" className="rounded-3xl border border-cream-300 bg-cream-50 p-4">
        <h2 id="ladder-heading" className="font-display text-lg font-extrabold text-leaf-800">Levels &amp; perks</h2>
        <p className="mt-0.5 text-xs text-ink-500">Levels rise with lifetime spend. {formatPrice(250_000)} spent is Level 3.</p>
        <ol className="mt-3 space-y-2">
          {TIERS.map((t) => {
            const current = t.level === tier.level;
            const reached = effectiveSpend >= t.threshold;
            return (
              <li
                key={t.level}
                className={`rounded-2xl border p-3 ${
                  current ? "border-leaf-700 bg-sage-100" : reached ? "border-cream-300 bg-cream-100" : "border-cream-300/70 bg-cream-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-extrabold text-leaf-900">Level {t.level} · {t.name}</p>
                  <span className="flex-shrink-0 text-xs font-bold tabular-nums text-ink-600">{t.threshold === 0 ? "Free" : formatPrice(t.threshold)}</span>
                </div>
                <ul className="mt-1 space-y-0.5 text-xs text-ink-600">
                  {t.perks.map((perk) => (
                    <li key={perk} className="flex gap-1.5">
                      <Sparkles size={12} className="mt-0.5 flex-shrink-0 text-sun-600" aria-hidden="true" />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
