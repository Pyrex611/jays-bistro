import AddControl from "../ui/AddControl.jsx";
import FoodImage from "../ui/FoodImage.jsx";
import { formatPrice } from "../../lib/format.js";

/** Grid card: soft sage tile with the dish "floating" on it, name + price underneath. */
export default function ProductCard({ item, icon, quantity, onOpen, onAdd, onDecrement, groupStart = false }) {
  const soldOut = item.isAvailable === false;
  return (
    <div
      className="flex scroll-mt-[calc(7.25rem+env(safe-area-inset-top))] flex-col"
      {...(groupStart ? { "data-group-start": item.category } : {})}
    >
      {/* Screen readers still get the category structure even though sighted users see a continuous menu. */}
      {groupStart && <h2 className="sr-only">{item.category}</h2>}
      <div className="relative">
        <button
          type="button"
          onClick={() => onOpen(item.id)}
          aria-label={`View ${item.name}${soldOut ? " (sold out)" : ""}`}
          className="surface-sage-tile relative block aspect-[4/3] w-full overflow-hidden rounded-2xl shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-card-hover"
        >
          <FoodImage src={item.image} alt={item.name} variant={item.imageStyle} icon={icon} className={`h-full w-full ${item.imageStyle === "cutout" ? "p-3" : ""} ${soldOut ? "opacity-40 grayscale" : ""}`} />
        </button>
        {soldOut ? (
          <span className="absolute inset-x-0 bottom-2 mx-auto w-fit rounded-full bg-cream-50 px-2.5 py-0.5 text-[11px] font-bold text-ink-700">Sold out today</span>
        ) : (
          <div className="absolute bottom-2 right-2">
            <AddControl item={item} quantity={quantity} onAdd={onAdd} onDecrement={onDecrement} />
          </div>
        )}
      </div>

      <div className="mt-2 px-0.5">
        <h3 className="break-words text-[13px] font-bold leading-tight text-ink-900">
          <button type="button" onClick={() => onOpen(item.id)} className="text-left">{item.name}</button>
        </h3>
        <p className="mt-0.5 text-xs font-semibold text-leaf-700">{formatPrice(item.price)}</p>
      </div>
    </div>
  );
}
