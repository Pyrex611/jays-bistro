import { useEffect, useState } from "react";
import { ChevronRight, ReceiptText, RotateCcw } from "lucide-react";
import { useAuthOptional } from "../../context/AuthContext.js";
import { api } from "../../services/api.js";
import { formatPrice } from "../../lib/format.js";
import { formatLagosDateTime } from "../../lib/receipt.js";
import OriginPill from "../layout/OriginPill.jsx";

/** Transaction history: every paid receipt on the signed-in account; each row opens its receipt. */
export default function TransactionsView({ onReorder }) {
  const auth = useAuthOptional();
  const signedIn = Boolean(auth?.user);
  const [state, setState] = useState({ loading: true, orders: [], error: "" });

  useEffect(() => {
    if (!signedIn) return undefined;
    let cancelled = false;
    api.account
      .orders()
      .then((data) => {
        if (!cancelled) setState({ loading: false, orders: data.orders ?? [], error: "" });
      })
      .catch((e) => {
        if (!cancelled) setState({ loading: false, orders: [], error: e.message || "Couldn't load transactions." });
      });
    return () => {
      cancelled = true;
    };
  }, [signedIn, auth?.user?.id]);

  return (
    <section className="px-4 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-4">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-ember-700 dark:text-ember-400">Your account</p>
      <h1 className="font-display text-2xl font-bold text-leaf-950 dark:text-oat-50">Transaction history</h1>
      <p className="mt-1 text-xs text-ink-600 dark:text-espresso-200">Every paid order on your account. Open a transaction to see its receipt.</p>

      {!signedIn ? (
        <div className="mt-5 rounded-3xl border border-oat-300 bg-oat-50 p-5 text-center">
          <span className="surface-ember mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-ember-900">
            <ReceiptText size={20} aria-hidden="true" />
          </span>
          <p className="mt-3 font-display text-lg font-bold text-leaf-800">Sign in to see your receipts</p>
          <p className="mt-1 text-xs text-ink-500">Receipts belong to your account, so sign in with Google or an email code to view them on any device.</p>
          <a href="/login" className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-leaf-700 px-5 text-sm font-bold text-white transition hover:bg-leaf-800">
            Sign in or create an account
          </a>
        </div>
      ) : state.loading ? (
        <div className="mt-5 space-y-3" role="status" aria-label="Loading transactions">
          <div className="skeleton h-24 rounded-2xl" />
          <div className="skeleton h-24 rounded-2xl" />
        </div>
      ) : state.error ? (
        <p role="alert" className="mt-5 rounded-2xl bg-red-50 p-4 text-sm font-semibold text-red-700">{state.error}</p>
      ) : state.orders.length === 0 ? (
        <div className="mt-5 rounded-3xl border border-dashed border-oat-400 bg-oat-100 p-6 text-center text-ink-600 dark:border-oat-500 dark:bg-espresso-800/70 dark:text-espresso-200">
          <p className="font-bold text-leaf-950 dark:text-oat-50">No transactions yet</p>
          <p className="mt-1 text-xs">Paid orders placed while signed in will appear here with their receipts.</p>
          <a href="/" className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-ember-500 px-5 text-sm font-bold text-leaf-950">Browse the menu</a>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {state.orders.map((order) => {
            const when = formatLagosDateTime(order.paidAt);
            const count = order.items.reduce((n, it) => n + (Number(it.quantity) || 0), 0);
            const isTest = order.mode && order.mode !== "live";
            return (
              <li key={order.id} className="rounded-3xl border border-oat-300 bg-oat-50 p-3.5">
                <a
                  href={`/invoice/${order.id}`}
                  aria-label={`Open receipt for ${order.code}, ${formatPrice(order.total)}`}
                  className="flex items-start justify-between gap-3 rounded-2xl focus-visible:outline-offset-4"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-leaf-800">
                      {order.fulfilment === "delivery" ? order.zone?.name || "Delivery" : "Pickup"}
                      <span className="font-mono text-xs font-semibold text-ink-500">{order.code}</span>
                      {isTest && <span className="rounded-full bg-oat-200 px-2 py-0.5 text-xs font-bold text-ink-600">{order.mode === "demo" ? "Demo" : "Test"}</span>}
                    </span>
                    <span className="mt-0.5 block text-xs text-ink-500">{when.date} · {when.time} · {count} item{count === 1 ? "" : "s"}</span>
                    <span className="mt-1 block truncate text-xs text-ink-600">{order.items.map((it) => `${it.quantity}× ${it.name}`).join(", ")}</span>
                  </span>
                  <span className="flex flex-shrink-0 items-center gap-1 pt-0.5">
                    <span className="text-sm font-extrabold tabular-nums text-leaf-700">{formatPrice(order.total)}</span>
                    <ChevronRight size={17} className="text-leaf-700" aria-hidden="true" />
                  </span>
                </a>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <a href={`/invoice/${order.id}`} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-oat-100 px-3.5 text-xs font-bold text-leaf-700 ring-1 ring-oat-300">
                    <ReceiptText size={13} aria-hidden="true" /> View receipt
                  </a>
                  {onReorder && (
                    <button type="button" onClick={() => onReorder(order.items)} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-leaf-700 px-3.5 text-xs font-bold text-white">
                      <RotateCcw size={13} aria-hidden="true" /> Reorder
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <OriginPill />
    </section>
  );
}
