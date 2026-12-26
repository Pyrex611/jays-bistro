import { Minus, Plus } from "lucide-react";
import { MAX_QTY_PER_ITEM } from "../../lib/cart.js";

/**
 * Add control that lives on the photo's corner (no layout shift): a round "+" that becomes "− 2 +" after the first add.
 * "−" at 1 removes the item and the control returns to "+".
 */
export default function AddControl({ item, quantity, onAdd, onDecrement }) {
  if (quantity === 0) {
    return (
      <button
        type="button"
        onClick={() => onAdd(item)}
        aria-label={`Add ${item.name} to tray`}
        className="flex h-10 w-10 animate-pop items-center justify-center rounded-full bg-sun-500 text-leaf-950 shadow-[0_4px_10px_-2px_rgba(160,83,9,0.55)] transition hover:bg-sun-400 active:scale-95"
      >
        <Plus size={18} strokeWidth={2.4} />
      </button>
    );
  }
  return (
    <div role="group" aria-label={`${item.name} quantity`} className="flex h-10 animate-pop items-center rounded-full bg-sun-500 text-leaf-950 shadow-[0_4px_10px_-2px_rgba(160,83,9,0.55)]">
      <button type="button" onClick={() => onDecrement(item.id)} aria-label={`Decrease ${item.name}`} className="flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-sun-400 active:scale-95">
        <Minus size={16} strokeWidth={2.6} />
      </button>
      <span className="min-w-[1.25rem] text-center text-sm font-black tabular-nums" aria-live="polite">{quantity}</span>
      <button type="button" onClick={() => onAdd(item)} disabled={quantity >= MAX_QTY_PER_ITEM} aria-label={`Increase ${item.name}`} className="flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-sun-400 active:scale-95 disabled:opacity-40">
        <Plus size={16} strokeWidth={2.6} />
      </button>
    </div>
  );
}
