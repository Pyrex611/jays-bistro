import { useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { Field } from "../ui/FormField.jsx";
import { inputClass } from "../ui/formStyles.js";
import { loadCustomer, saveCustomer } from "../../lib/cartStorage.js";
import { TIERS, tierProgress } from "../../lib/tiers.js";
import { formatPrice } from "../../lib/format.js";

/** Profile: saved checkout details (prefilled from this device) + the planned 1–10 loyalty ladder. */
export default function ProfileView({ spend = 0 }) {
  const [form, setForm] = useState(() => ({ name: "", phone: "", email: "", address: "", ...loadCustomer() }));
  const [saved, setSaved] = useState(false);
  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setSaved(false);
  };
  const submit = (e) => {
    e.preventDefault();
    const clean = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      address: form.address.trim(),
    };
    saveCustomer(clean);
    setForm(clean);
    setSaved(true);
  };

  const { tier, next, remaining, percent } = tierProgress(spend);

  return (
    <div className="space-y-5 px-4 pb-[calc(9.5rem+env(safe-area-inset-bottom))] pt-4">
      <section>
        <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-sun-700">Your account</p>
        <h1 className="font-display text-2xl font-extrabold text-leaf-800">Profile</h1>
        <p className="mt-1 text-xs text-ink-500">Your details are remembered on this device and filled in automatically at checkout.</p>
      </section>

      <section aria-labelledby="tier-heading" className="surface-sage rounded-3xl p-5 text-leaf-950 shadow-card">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-leaf-900">Member level</p>
            <h2 id="tier-heading" className="mt-1 font-display text-2xl font-extrabold text-leaf-950">
              Level {tier.level} · {tier.name}
            </h2>
          </div>
          <span className="flex-shrink-0 rounded-full bg-cream-50/80 px-3 py-1 text-xs font-black tabular-nums text-leaf-800">{formatPrice(spend)} spent</span>
        </div>

        {next ? (
          <div className="mt-4">
            <div className="flex justify-between gap-2 text-[11px] font-semibold text-leaf-900">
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
        <p className="mt-3 text-[11px] leading-relaxed text-leaf-900/80">
          Paid orders count toward your level 1–10. Accounts are coming soon; until then this device remembers your details, favorites and paid orders.
        </p>
      </section>

      <form onSubmit={submit} className="space-y-3.5 rounded-3xl border border-cream-300 bg-cream-50 p-4" noValidate>
        <div>
          <h2 className="font-display text-lg font-extrabold text-leaf-800">Your details</h2>
          <p className="text-xs text-ink-500">Prefilled from your last checkout — edit and save to update both.</p>
        </div>
        <Field id="pf-name" label="Name">
          <input id="pf-name" className={inputClass()} value={form.name} onChange={set("name")} autoComplete="name" placeholder="Ada Obi" />
        </Field>
        <Field id="pf-phone" label="Phone number">
          <input id="pf-phone" type="tel" inputMode="tel" className={inputClass()} value={form.phone} onChange={set("phone")} autoComplete="tel" placeholder="0806 000 0000" />
        </Field>
        <Field id="pf-email" label="Email">
          <input id="pf-email" type="email" inputMode="email" className={inputClass()} value={form.email} onChange={set("email")} autoComplete="email" placeholder="you@example.com" />
        </Field>
        <Field id="pf-address" label="Delivery address">
          <textarea id="pf-address" rows={2} className={`${inputClass()} h-auto py-3`} value={form.address} onChange={set("address")} autoComplete="street-address" placeholder="12 High Level, near the roundabout" />
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="rounded-full bg-leaf-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-leaf-800 active:scale-[0.98]">
            Save details
          </button>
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
            const reached = spend >= t.threshold;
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
