import ProductCard from "./ProductCard.jsx";
import CategoryIcon from "../icons/CategoryIcon.jsx";

/**
 * The menu body: ONE continuous grid (no category headings repeating down the page). The sticky category bar follows the scroll
 * (see useScrollSpy); each group's first card carries `data-group-start` so the bar knows where we are and can jump there.
 * While searching, ranked results replace the grid.
 */
export default function MenuSections({ mode, query, items, groups, iconByCategory, quantities, favoriteIds, onToggleFavorite, onOpenProduct, onAdd, onDecrement, onClearSearch }) {
  const shared = { onOpen: onOpenProduct, onAdd, onDecrement };
  const cardProps = (item) => ({
    item,
    icon: iconByCategory[item.category],
    quantity: quantities[item.id] || 0,
    favorite: favoriteIds?.includes(item.id) ?? false,
    onToggleFavorite,
    ...shared,
  });

  if (mode === "search") {
    return (
      <div aria-live="polite">
        <p className="mb-3 text-xs font-semibold text-ink-600 dark:text-espresso-200">
          {items.length === 0 ? "No dishes match" : `${items.length} dish${items.length === 1 ? "" : "es"} for`} &ldquo;{query.trim()}&rdquo;
        </p>
        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-oat-400 bg-oat-100 p-6 text-center dark:border-espresso-600 dark:bg-espresso-800/70">
            <CategoryIcon name="all" size={36} className="mx-auto text-ember-700 dark:text-ember-400" />
            <p className="mt-2 text-sm font-bold text-leaf-950 dark:text-oat-50">Nothing like that on the menu yet</p>
            <p className="mt-1 text-xs text-ink-600 dark:text-espresso-200">Check the spelling, or try a word like &ldquo;soup&rdquo; or &ldquo;rice&rdquo;.</p>
            <button type="button" onClick={onClearSearch} className="mt-3 rounded-full bg-leaf-700 px-4 py-2 text-xs font-bold text-white">Back to the menu</button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-3 gap-y-4">
            {items.map((item) => <ProductCard key={item.id} {...cardProps(item)} />)}
          </div>
        )}
      </div>
    );
  }

  // Grouped order keeps each category contiguous; the first card of each group is the scroll anchor.
  const ordered = groups.flatMap((g) => items.filter((i) => i.category === g.name));
  const firstIds = new Set(groups.map((g) => items.find((i) => i.category === g.name)?.id).filter((id) => id != null));

  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-4">
      {ordered.map((item) => (
        <ProductCard key={item.id} {...cardProps(item)} groupStart={firstIds.has(item.id)} />
      ))}
    </div>
  );
}
