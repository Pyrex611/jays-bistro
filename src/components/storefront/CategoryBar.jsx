import { useEffect, useRef } from "react";
import { ArrowLeft, Search, X } from "lucide-react";
import CategoryIcon from "../icons/CategoryIcon.jsx";

/**
 * Sticky bar under the header. Two layers in the same 56 px strip:
 *   • pills (line-art icons) that follow the scroll and slide the active pill into view, with a magnifier pinned at the end
 *   • the search field, which replaces the pills when the magnifier is tapped (saves a whole row on the first screen)
 */
export default function CategoryBar({ groups, active, onSelect, searchOpen, query, onQueryChange, onOpenSearch, onCloseSearch }) {
  const scroller = useRef(null);
  const input = useRef(null);

  // Keep the active pill centred in the area left of the pinned magnifier (horizontal only, never moves the page).
  useEffect(() => {
    const row = scroller.current;
    const pill = row?.querySelector(`[data-pill="${CSS.escape(active ?? "")}"]`);
    if (!row || !pill) return;
    const visibleWidth = row.clientWidth - 56;
    const left = pill.offsetLeft - (visibleWidth - pill.offsetWidth) / 2;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    row.scrollTo({ left, behavior: reduce ? "auto" : "smooth" });
  }, [active]);

  useEffect(() => {
    if (searchOpen) input.current?.focus();
  }, [searchOpen]);

  return (
    <div data-category-bar className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-30 -mx-4 bg-coffee-900/95 backdrop-blur">
      {/* overflow-hidden clips the off-screen search/pill layers so their translate never widens the page */}
      <div className="relative h-14 overflow-hidden">
        <nav
          ref={scroller}
          aria-label="Menu categories"
          aria-hidden={searchOpen}
          className={`scrollbar-hide absolute inset-0 flex items-center gap-2 overflow-x-auto pl-4 pr-[5.5rem] transition duration-200 ${searchOpen ? "pointer-events-none -translate-x-3 opacity-0" : "opacity-100"}`}
        >
          {groups.map((g) => {
            const on = g.name === active;
            return (
              <button
                key={g.name}
                type="button"
                data-pill={g.name}
                aria-current={on ? "true" : undefined}
                tabIndex={searchOpen ? -1 : 0}
                onClick={() => onSelect(g.name)}
                className={`inline-flex min-h-9 flex-shrink-0 items-center gap-1.5 rounded-full py-2 pl-3 pr-3.5 text-xs font-bold tracking-wide ring-1 transition-colors duration-300 ${on ? "bg-leaf-700 text-white ring-leaf-700" : "bg-coffee-800 text-cream-100 ring-coffee-600 hover:bg-coffee-700"}`}
              >
                <CategoryIcon name={g.icon} size={18} className={on ? "text-sun-300" : "text-sun-300/80"} />
                <span>{g.name}</span>
              </button>
            );
          })}
        </nav>

        {/* soft fade + the magnifier pinned at the end of the row */}
        <div className={`pointer-events-none absolute inset-y-0 right-0 w-20 bg-gradient-to-l from-coffee-900 via-coffee-900/90 to-transparent transition-opacity ${searchOpen ? "opacity-0" : "opacity-100"}`} />
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search the menu"
          tabIndex={searchOpen ? -1 : 0}
          className={`absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-coffee-800 text-sun-300 shadow-sm ring-1 ring-coffee-600 transition hover:bg-coffee-700 active:scale-95 ${searchOpen ? "pointer-events-none opacity-0" : "opacity-100"}`}
        >
          <Search size={18} />
        </button>

        <div className={`absolute inset-0 flex items-center gap-2 px-3 transition duration-200 ${searchOpen ? "opacity-100" : "pointer-events-none translate-x-3 opacity-0"}`} aria-hidden={!searchOpen}>
          <button type="button" onClick={onCloseSearch} tabIndex={searchOpen ? 0 : -1} aria-label="Close search" className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full text-cream-100 hover:bg-coffee-800">
            <ArrowLeft size={18} />
          </button>
          <div className="relative flex-1">
            <input
              ref={input}
              type="search"
              inputMode="search"
              enterKeyHint="search"
              value={query}
              tabIndex={searchOpen ? 0 : -1}
              onChange={(e) => onQueryChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") onCloseSearch();
                if (e.key === "Enter") e.currentTarget.blur();
              }}
              placeholder="Search jollof, shawarma, tea…"
              aria-label="Search the menu"
              autoComplete="off"
              // 16px text prevents iOS Safari from zooming the page on focus
              className="h-11 w-full rounded-full border border-coffee-600 bg-coffee-800 pl-4 pr-10 text-base text-cream-50 outline-none placeholder:text-coffee-300 focus:border-sun-400 focus:ring-2 focus:ring-sun-500/30 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button type="button" onClick={() => { onQueryChange(""); input.current?.focus(); }} aria-label="Clear search" className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-coffee-200 hover:bg-coffee-700">
                <X size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
