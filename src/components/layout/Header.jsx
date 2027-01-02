import { Info, Moon, ShoppingBag, Sun } from "lucide-react";
import IconButton from "../ui/IconButton.jsx";
import { SITE, assetUrl } from "../../config/site.js";
import NewYearCountdown from "./NewYearCountdown.jsx";
import { useTheme } from "../../lib/theme.js";

export default function Header({ cartCount, cartBump, onOpenCart, onOpenInfo }) {
  const { theme, toggle } = useTheme();
  return (
    <header className="sticky top-0 z-40 bg-gradient-to-b from-oat-100/95 via-oat-100/70 to-transparent px-2 pt-[calc(0.5rem+env(safe-area-inset-top))] dark:from-espresso-950/95 dark:via-espresso-950/70">
      <div className="flex h-14 w-full items-center justify-between gap-2 rounded-full bg-oat-50/95 px-2 shadow-fab ring-1 ring-oat-300 backdrop-blur-xl dark:bg-espresso-900/95 dark:ring-white/10">
        <div className="flex min-w-0 items-center gap-2">
          <img
            src={assetUrl(SITE.logoPath)}
            alt={`${SITE.name} logo`}
            width="38"
            height="38"
            className="h-[38px] w-[38px] flex-shrink-0 rounded-full border border-oat-300 bg-oat-100 object-cover dark:border-espresso-600"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = "https://placehold.co/100x100/286334/FBF8EE?text=JB";
            }}
          />
          <div className="min-w-0 leading-tight">
            <p className="truncate font-display text-[15px] font-bold tracking-tight text-leaf-950 min-[430px]:text-base dark:text-oat-50">{SITE.name}</p>
            <p className="hidden truncate text-xs font-medium text-ember-700 min-[430px]:block dark:text-ember-400">Arabian Tea · {SITE.locationLabel}</p>
          </div>
        </div>

        <div className="flex flex-shrink-0 items-center gap-1.5">
          <IconButton variant="surface" onClick={toggle} aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}>
            {theme === "dark" ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </IconButton>
          <NewYearCountdown />
          <span className="hidden min-[360px]:contents">
            <IconButton variant="surface" onClick={onOpenInfo} aria-label="Opening hours, delivery and contact">
              <Info size={18} />
            </IconButton>
          </span>
          <IconButton
            variant="primary"
            onClick={onOpenCart}
            aria-label={cartCount > 0 ? `Open tray, ${cartCount} items` : "Open tray"}
            className="relative"
          >
            <ShoppingBag size={18} />
            {cartCount > 0 && (
              <span key={cartBump} className="absolute -right-1 -top-1 flex h-5 min-w-[1.25rem] animate-pop items-center justify-center rounded-full bg-ember-500 px-1 text-xs font-black text-leaf-950 ring-2 ring-oat-50">
                {cartCount}
              </span>
            )}
          </IconButton>
        </div>
      </div>
    </header>
  );
}
