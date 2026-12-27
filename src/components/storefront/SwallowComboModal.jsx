import { useState } from "react";
import Sheet from "../ui/Sheet.jsx";
import { formatPrice } from "../../lib/format.js";
import { comboTotal } from "../../lib/swallow.js";

const rowClass = (selected) =>
  `flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-3 transition ${selected ? "border-leaf-600 bg-sage-100" : "border-cream-300 bg-cream-50 hover:bg-cream-100"}`;

/** Lets the customer pick the soup (required) and protein (optional) that go with a swallow before adding it to the tray. */
export default function SwallowComboModal({ item, soups = [], proteins = [], onClose, onConfirm }) {
  const [soupId, setSoupId] = useState(null);
  const [proteinId, setProteinId] = useState(null);

  if (!item) return null;

  const soup = soups.find((s) => s.id === soupId) ?? null;
  const protein = proteins.find((p) => p.id === proteinId) ?? null;
  const total = comboTotal(item, soup, protein);

  return (
    <Sheet
      open
      title={`${item.name} · soup & protein`}
      onClose={onClose}
      footer={
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-sm font-extrabold text-leaf-900">
            <span>{item.name}{soup ? " + soup" : ""}{protein ? " + protein" : ""}</span>
            <span className="tabular-nums">{formatPrice(total)}</span>
          </div>
          <button
            type="button"
            disabled={!soup}
            onClick={() => soup && onConfirm({ item, soup, protein })}
            className="w-full rounded-full bg-leaf-700 py-3.5 text-sm font-bold uppercase tracking-widest text-white transition hover:bg-leaf-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-cream-300 disabled:text-ink-500"
          >
            {soup ? `Add to tray · ${formatPrice(total)}` : "Choose a soup"}
          </button>
        </div>
      }
    >
      <p className="text-sm leading-relaxed text-ink-600">
        {item.name} is served with a soup. Pick your soup and, if you like, a protein — everything goes into your tray together.
      </p>

      <fieldset className="mt-4">
        <legend className="text-[10px] font-bold uppercase tracking-[0.25em] text-sun-700">Soup · choose one</legend>
        <div className="mt-2 space-y-2">
          {soups.length === 0 ? (
            <p className="rounded-xl bg-cream-200 p-3 text-sm text-ink-600">No soups are available right now.</p>
          ) : (
            soups.map((s) => (
              <label key={s.id} className={rowClass(soupId === s.id)}>
                <input type="radio" name="combo-soup" value={s.id} checked={soupId === s.id} onChange={() => setSoupId(s.id)} className="h-5 w-5 flex-shrink-0 accent-leaf-700" />
                <span className="min-w-0 flex-1 text-sm font-bold text-ink-900">{s.name}</span>
                <span className="flex-shrink-0 text-sm font-bold text-leaf-700">+{formatPrice(s.price)}</span>
              </label>
            ))
          )}
        </div>
      </fieldset>

      <fieldset className="mt-4">
        <legend className="text-[10px] font-bold uppercase tracking-[0.25em] text-sun-700">Protein · optional</legend>
        <div className="mt-2 space-y-2">
          <label className={rowClass(proteinId === null)}>
            <input type="radio" name="combo-protein" value="" checked={proteinId === null} onChange={() => setProteinId(null)} className="h-5 w-5 flex-shrink-0 accent-leaf-700" />
            <span className="min-w-0 flex-1 text-sm font-bold text-ink-900">No protein</span>
            <span className="flex-shrink-0 text-sm font-semibold text-ink-500">₦0</span>
          </label>
          {proteins.map((p) => (
            <label key={p.id} className={rowClass(proteinId === p.id)}>
              <input type="radio" name="combo-protein" value={p.id} checked={proteinId === p.id} onChange={() => setProteinId(p.id)} className="h-5 w-5 flex-shrink-0 accent-leaf-700" />
              <span className="min-w-0 flex-1 text-sm font-bold text-ink-900">{p.name}</span>
              <span className="flex-shrink-0 text-sm font-bold text-leaf-700">+{formatPrice(p.price)}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </Sheet>
  );
}
