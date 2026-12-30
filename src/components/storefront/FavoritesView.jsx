import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import ProductCard from "./ProductCard.jsx";

/** Favorites view: dishes hearted on this device. */
export default function FavoritesView({ items, iconByCategory, quantities, favoriteIds, onToggleFavorite, onOpenProduct, onAdd, onDecrement }) {
  return (
    <section aria-labelledby="favorites-heading" className="px-4 pb-[calc(9.5rem+env(safe-area-inset-bottom))] pt-4">
      <p className="text-xs font-bold uppercase tracking-[0.28em] text-sun-300">Saved for later</p>
      <h1 id="favorites-heading" className="font-display text-2xl font-extrabold text-cream-50">Favorites</h1>
      <p className="mt-1 text-xs text-coffee-200">Tap the heart on any dish to keep it here on this device.</p>

      {items.length === 0 ? (
        <div className="mt-5 rounded-3xl border border-dashed border-coffee-600 bg-coffee-800/70 p-8 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-coffee-700 text-sun-300">
            <Heart size={26} strokeWidth={1.7} aria-hidden="true" />
          </span>
          <p className="mt-3 text-sm font-bold text-cream-50">No favorites yet</p>
          <p className="mt-1 text-xs text-coffee-200">Find something you love on the menu and tap the heart.</p>
          <Link to="/menu" className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-leaf-700 px-5 text-sm font-bold text-white transition hover:bg-leaf-800">
            Browse the menu
          </Link>
        </div>
      ) : (
        <>
          <p className="mt-4 text-xs font-semibold text-coffee-200">{items.length} saved dish{items.length === 1 ? "" : "es"}</p>
          <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-4">
            {items.map((item) => (
              <ProductCard
                key={item.id}
                item={item}
                icon={iconByCategory[item.category]}
                quantity={quantities[item.id] || 0}
                favorite={favoriteIds.includes(item.id)}
                onToggleFavorite={onToggleFavorite}
                onOpen={onOpenProduct}
                onAdd={onAdd}
                onDecrement={onDecrement}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
