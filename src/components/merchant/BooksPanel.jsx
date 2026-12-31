import { useCallback, useEffect, useState } from "react";
import { Badge } from "./fields.jsx";
import { Card, btnPrimary } from "./ui.jsx";
import { Field } from "../ui/FormField.jsx";
import { inputClass } from "../ui/formStyles.js";
import { api } from "../../services/api.js";
import { formatPrice } from "../../lib/format.js";
import { DEFAULT_ACCOUNTS } from "../../lib/books.js";
import { isMissingPrice } from "../../lib/shopping.js";

/**
 * Books overview: draft expenditure entries created from shopping purchases, plus the missing-price queue
 * accountants can resolve (which posts the matching draft expense).
 */
export default function BooksPanel({ can }) {
  const [state, setState] = useState({ loading: true, entries: [], items: [], error: "" });
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const shopping = await api.shopping.list();
      setState({ loading: false, entries: shopping.entries ?? [], items: shopping.items ?? [], error: "" });
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: e.message }));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const missing = state.items.filter(isMissingPrice);
  const totalDraft = state.entries.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const canPrice = can("books.post") || can("shopping.purchase");
  const draftFor = (id) => drafts[id] ?? { amount: "", account: "cash" };

  const addPrice = async (item) => {
    const d = draftFor(item.id);
    setBusy(item.id);
    try {
      await api.shopping.update({ id: item.id, action: "price", amount: d.amount, account: d.account });
      setNotice(`${item.name} priced at ${formatPrice(Number(d.amount))} and added as a draft expense.`);
      await load();
    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="space-y-4 pb-28">
      {notice && <div role="status" className="rounded-xl bg-leaf-100 px-3 py-2 text-xs font-bold text-leaf-900">{notice}</div>}
      {state.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{state.error}</p>}
      {state.loading && <div className="skeleton h-24 rounded-2xl" role="status" aria-label="Loading books" />}

      {!state.loading && !state.error && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div className="surface-oat rounded-2xl p-3 text-leaf-950">
              <p className="text-xs font-bold uppercase tracking-widest text-leaf-800">Draft expenses</p>
              <p className="mt-1 font-display text-lg font-extrabold tabular-nums">{formatPrice(totalDraft)}</p>
            </div>
            <div className="surface-ember rounded-2xl p-3 text-ember-950">
              <p className="text-xs font-bold uppercase tracking-widest text-ember-900">Missing prices</p>
              <p className="mt-1 font-display text-lg font-extrabold tabular-nums">{missing.length}</p>
            </div>
          </div>

          {missing.length > 0 && (
            <Card>
              <h2 className="font-display text-base font-bold text-leaf-800">Needs a price</h2>
              <p className="mb-3 text-xs text-ink-500">Items marked purchased without a price. Adding one posts a draft expense.</p>
              <ul className="space-y-3">
                {missing.map((item) => (
                  <li key={item.id} className="rounded-xl border border-oat-300 bg-oat-100 p-3">
                    <p className="text-sm font-bold">{item.name} <span className="font-semibold text-ink-600">× {item.quantity} {item.unit}</span></p>
                    <p className="text-xs text-ink-500">Bought by {item.purchasedByName || "team"}{item.purchasedAt ? ` on ${String(item.purchasedAt).slice(0, 10)}` : ""}</p>
                    {canPrice ? (
                      <div className="mt-2 flex flex-wrap items-end gap-2">
                        <Field id={`book-price-${item.id}`} label="Price paid">
                          <input id={`book-price-${item.id}`} inputMode="numeric" value={draftFor(item.id).amount} onChange={(e) => setDrafts((d) => ({ ...d, [item.id]: { ...draftFor(item.id), amount: e.target.value.replace(/\D/g, "") } }))} placeholder="₦" className={`${inputClass(false)} !h-11 !w-28`} />
                        </Field>
                        <Field id={`book-acct-${item.id}`} label="Paid from">
                          <select id={`book-acct-${item.id}`} value={draftFor(item.id).account} onChange={(e) => setDrafts((d) => ({ ...d, [item.id]: { ...draftFor(item.id), account: e.target.value } }))} className={`${inputClass(false)} !h-11 !w-28`}>
                            {DEFAULT_ACCOUNTS.map((a) => <option key={a} value={a}>{a}</option>)}
                          </select>
                        </Field>
                        <button type="button" disabled={busy === item.id || !draftFor(item.id).amount} onClick={() => addPrice(item)} className={`${btnPrimary} !min-h-11 !px-3.5 !py-2 text-xs`}>{busy === item.id ? "Saving…" : "Add to books"}</button>
                      </div>
                    ) : <Badge tone="warn">Waiting for accountant</Badge>}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card>
            <h2 className="mb-3 font-display text-base font-bold text-leaf-800">Expenditure journal</h2>
            {state.entries.length === 0 ? (
              <p className="py-6 text-center text-sm text-ink-500">No expenses yet. Tick off a shopping item with its price to add one.</p>
            ) : (
              <ul className="space-y-2">
                {state.entries.map((entry) => (
                  <li key={entry.id} className="flex items-center gap-3 rounded-xl border border-oat-300 bg-oat-100 p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{entry.description}</p>
                      <p className="text-xs text-ink-500">{entry.date} · {entry.account}{entry.source === "shopping" ? " · shopping" : ""}</p>
                    </div>
                    <span className="text-sm font-extrabold tabular-nums text-leaf-700">{formatPrice(entry.amount)}</span>
                    <Badge tone="demo">{entry.status || "draft"}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
