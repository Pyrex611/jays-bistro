import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Send, X } from "lucide-react";
import { Badge } from "./fields.jsx";
import { Card, btnGhost, btnPrimary } from "./ui.jsx";
import { Field } from "../ui/FormField.jsx";
import { inputClass } from "../ui/formStyles.js";
import { api } from "../../services/api.js";
import { formatPrice } from "../../lib/format.js";
import { DEFAULT_ACCOUNTS } from "../../lib/books.js";
import { UNITS, PRIORITIES, groupShoppingItems, isMissingPrice } from "../../lib/shopping.js";

const STATUS_TONE = { requested: "warn", approved: "demo", ordered: "demo", purchased: "good", cancelled: "neutral" };
const EMPTY_FORM = { name: "", quantity: "1", unit: "pcs", note: "", priority: "normal" };

/**
 * Shopping list: every team member requests stock, managers approve/prioritise, purchasers tick items off
 * with an optional price that becomes a draft expense in Books.
 */
export default function ShoppingPanel({ user, can }) {
  const [state, setState] = useState({ loading: true, items: [], error: "" });
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [priceDrafts, setPriceDrafts] = useState({});
  const [fields, setFields] = useState({});

  const load = useCallback(() => {
    api.shopping.list().then((data) => setState({ loading: false, items: data.items ?? [], error: "" })).catch((e) => setState({ loading: false, items: [], error: e.message }));
  }, []);
  useEffect(load, [load]);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const { groups, missingPrice } = useMemo(() => groupShoppingItems(state.items), [state.items]);
  const moderate = can("shopping.moderate");
  const purchase = can("shopping.purchase");

  const submit = async (e) => {
    e.preventDefault();
    setBusy("create");
    setFields({});
    try {
      const data = await api.shopping.create(form);
      setState((s) => ({ ...s, items: [data.item, ...s.items] }));
      setForm(EMPTY_FORM);
      setNotice("Request sent. Managers and Jay are notified.");
      window.dispatchEvent(new Event("jb:notifications-refresh"));
    } catch (err) {
      setFields(err.data?.fields ?? {});
      setNotice(err.message);
    } finally {
      setBusy("");
    }
  };

  const act = async (item, action, extra = {}) => {
    setBusy(`${item.id}:${action}`);
    try {
      const data = await api.shopping.update({ id: item.id, action, ...extra });
      setState((s) => ({ ...s, items: s.items.map((i) => (i.id === item.id ? data.item : i)) }));
      if (data.expense) setNotice(`Added ${formatPrice(data.expense.amount)} to Books as a draft expense.`);
      else if (action === "purchase") setNotice("Marked purchased. It's in the accountant's missing-price queue.");
      window.dispatchEvent(new Event("jb:notifications-refresh"));
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy("");
    }
  };

  const draftFor = (id) => priceDrafts[id] ?? { amount: "", account: "cash" };
  const setDraft = (id, patch) => setPriceDrafts((d) => ({ ...d, [id]: { ...draftFor(id), ...patch } }));

  return (
    <div className="space-y-4 pb-28">
      {notice && <div role="status" className="rounded-xl bg-leaf-100 px-3 py-2 text-xs font-bold text-leaf-900">{notice}</div>}

      <Card>
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-leaf-800"><Plus size={16} /> Request an item</h2>
        <form onSubmit={submit} className="mt-3 space-y-3" noValidate>
          <Field id="shop-name" label="Item" error={fields.name}>
            <input id="shop-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Fresh tomatoes" className={inputClass(fields.name)} />
          </Field>
          <div className="grid grid-cols-3 gap-2">
            <Field id="shop-qty" label="Quantity" error={fields.quantity}>
              <input id="shop-qty" inputMode="decimal" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value.replace(/[^\d.]/g, "") })} className={inputClass(fields.quantity)} />
            </Field>
            <Field id="shop-unit" label="Unit">
              <select id="shop-unit" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className={inputClass(false)}>
                {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </Field>
            <Field id="shop-priority" label="Priority">
              <select id="shop-priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className={inputClass(false)}>
                {PRIORITIES.map((p) => <option key={p} value={p}>{p === "urgent" ? "Urgent" : "Normal"}</option>)}
              </select>
            </Field>
          </div>
          <Field id="shop-note" label="Note (optional)">
            <input id="shop-note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Brand, market, quality…" className={inputClass(false)} />
          </Field>
          <button type="submit" disabled={busy === "create" || !form.name.trim()} className={`${btnPrimary} w-full`}><Send size={15} /> {busy === "create" ? "Sending…" : "Send request"}</button>
        </form>
      </Card>

      {missingPrice.length > 0 && (
        <p className="rounded-2xl bg-ember-200 px-3 py-2 text-xs font-semibold text-ember-900">
          {missingPrice.length} purchased item{missingPrice.length === 1 ? "" : "s"} still need a price — accountants can add it in Books.
        </p>
      )}

      {state.loading && <div className="skeleton h-24 rounded-2xl" role="status" aria-label="Loading shopping list" />}
      {state.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{state.error}</p>}

      {groups.map((group) => (
        <Card key={group.status} className="!p-3">
          <h3 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-ink-500">
            {group.label} <span className="rounded-full bg-oat-200 px-2 py-0.5 text-ink-600">{group.items.length}</span>
          </h3>
          {group.items.length === 0 ? (
            <p className="py-2 text-xs text-ink-500">Nothing here.</p>
          ) : (
            <ul className="space-y-2">
              {group.items.map((item) => {
                const mine = item.requestedBy === user?.id;
                const priceBusy = busy.startsWith(`${item.id}:`);
                const canCancel = (moderate || mine) && !["purchased", "ordered", "cancelled"].includes(item.status);
                return (
                  <li key={item.id} className="rounded-xl border border-oat-300 bg-oat-100 p-3">
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold">
                          {item.name} <span className="font-semibold text-ink-600">× {item.quantity} {item.unit}</span>
                        </p>
                        <p className="text-xs text-ink-500">
                          Asked by {item.requestedByName || "team"}
                          {item.priority === "urgent" && <span className="ml-1 font-bold text-ember-900">· urgent</span>}
                          {isMissingPrice(item) && <span className="ml-1 font-bold text-ember-900">· price needed</span>}
                        </p>
                        {item.note && <p className="mt-0.5 text-xs text-ink-600">{item.note}</p>}
                        {item.totalPrice != null && <p className="mt-1 text-xs font-bold text-leaf-700">Bought for {formatPrice(item.totalPrice)}{item.expenseAccount ? ` · ${item.expenseAccount}` : ""}{item.expenseEntryId ? " · in Books" : ""}</p>}
                      </div>
                      <Badge tone={STATUS_TONE[item.status]}>{item.priority === "urgent" && item.status === "requested" ? "Urgent" : item.status}</Badge>
                    </div>

                    {(item.status === "requested" || item.status === "approved") && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {item.status === "requested" && moderate && (
                          <button type="button" disabled={priceBusy} onClick={() => act(item, "approve")} className={`${btnPrimary} !min-h-11 !px-3.5 !py-2 text-xs`}>Approve</button>
                        )}
                        {moderate && item.status === "approved" && item.priority !== "urgent" && (
                          <button type="button" disabled={priceBusy} onClick={() => act(item, "prioritise", { priority: "urgent" })} className={`${btnGhost} !min-h-11 !px-3.5 !py-2 text-xs`}>Mark urgent</button>
                        )}
                        {purchase && item.status === "approved" && (
                          <button type="button" disabled={priceBusy} onClick={() => act(item, "order")} className={`${btnGhost} !min-h-11 !px-3.5 !py-2 text-xs`}>Mark ordered</button>
                        )}
                        {canCancel && (
                          <button type="button" disabled={priceBusy} onClick={() => act(item, "cancel")} className="inline-flex items-center gap-1 rounded-full border border-oat-400 min-h-11 px-3.5 py-2 text-xs font-bold text-ink-600"><X size={12} /> Cancel</button>
                        )}
                      </div>
                    )}

                    {item.status === "ordered" && purchase && (
                      <div className="mt-2 flex flex-wrap items-end gap-2">
                        <Field id={`price-${item.id}`} label="Price paid (optional)">
                          <input id={`price-${item.id}`} inputMode="numeric" value={draftFor(item.id).amount} onChange={(e) => setDraft(item.id, { amount: e.target.value.replace(/\D/g, "") })} placeholder="₦" className={`${inputClass(false)} !h-11 !w-28`} />
                        </Field>
                        <Field id={`acct-${item.id}`} label="Paid from">
                          <select id={`acct-${item.id}`} value={draftFor(item.id).account} onChange={(e) => setDraft(item.id, { account: e.target.value })} className={`${inputClass(false)} !h-11 !w-28`}>
                            {DEFAULT_ACCOUNTS.map((a) => <option key={a} value={a}>{a}</option>)}
                          </select>
                        </Field>
                        <button type="button" disabled={priceBusy} onClick={() => act(item, "purchase", draftFor(item.id))} className={`${btnPrimary} !min-h-11 !px-3.5 !py-2 text-xs`}>{priceBusy ? "Saving…" : "Mark purchased"}</button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      ))}

      {!state.loading && !state.error && state.items.length === 0 && (
        <Card className="py-8 text-center"><p className="font-bold">No requests yet</p><p className="mt-1 text-xs text-ink-500">Add the first item above.</p></Card>
      )}
    </div>
  );
}
