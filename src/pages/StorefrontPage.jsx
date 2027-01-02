import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import Header from "../components/layout/Header.jsx";
import SeoHead from "../components/layout/SeoHead.jsx";
import StatusBanners from "../components/layout/StatusBanners.jsx";
import BottomNav from "../components/layout/BottomNav.jsx";
import HeroCarousel from "../components/storefront/HeroCarousel.jsx";
import SubHero from "../components/storefront/SubHero.jsx";
import CategoryBar from "../components/storefront/CategoryBar.jsx";
import MenuSections from "../components/storefront/MenuSections.jsx";
import MenuIntro from "../components/storefront/MenuIntro.jsx";
import StorefrontFooter from "../components/storefront/StorefrontFooter.jsx";
import ProductModal from "../components/storefront/ProductModal.jsx";
import FavoritesView from "../components/storefront/FavoritesView.jsx";
import ProfileView from "../components/storefront/ProfileView.jsx";
import TransactionsView from "../components/storefront/TransactionsView.jsx";
import CartBar from "../components/cart/CartBar.jsx";
import CartDrawer from "../components/cart/CartDrawer.jsx";
import { SITE } from "../config/site.js";
import { useMenu } from "../context/MenuContext.js";
import { useCart } from "../hooks/useCart.js";
import { useCheckout } from "../hooks/useCheckout.js";
import { useFavorites } from "../hooks/useFavorites.js";
import { useLastOrder, useLoyaltySpend } from "../hooks/useOrderMemory.js";
import { useScrollSpy } from "../hooks/useScrollSpy.js";
import { cartCount, cartTotal, resolveCartLines } from "../lib/cart.js";
import { searchItems } from "../lib/search.js";
import { comboOptions, isSwallow } from "../lib/swallow.js";
import { track } from "../lib/track.js";

// Overlays load on demand so the first menu paint stays small.
const InfoSheet = lazy(() => import("../components/layout/InfoSheet.jsx"));
const ChatWidget = lazy(() => import("../components/chat/ChatWidget.jsx"));
const SwallowComboModal = lazy(() => import("../components/storefront/SwallowComboModal.jsx"));

/** Resolve a direct dish link (?dish=..., ?item=..., /dish/:id, /item/:id) to a menu item id. */
const resolveDishId = (param, byId, activeItems) => {
  if (!param) return null;
  const numericId = Number(param);
  if (Number.isInteger(numericId) && byId[numericId]) return byId[numericId].id;
  const match = activeItems.find(
    (i) => String(i.id) === param || i.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") === param,
  );
  return match ? match.id : null;
};

/** Viewport Y a group's first card must rise above to become the current group: just under the sticky bars, plus ~30% of the screen. */
const spyLine = () => {
  const bar = document.querySelector("[data-category-bar]");
  return (bar ? bar.getBoundingClientRect().bottom : 112) + window.innerHeight * 0.3;
};

/** The storefront. One continuous menu; the sticky bar follows the scroll; search collapses into a magnifier. */
export default function StorefrontPage({ scrollToMenu = false, view = "home" }) {
  const { activeItems, byId, groups, iconByCategory, hero, subhero, settings } = useMenu();
  const cart = useCart(byId);
  const { ids: favoriteIds, toggle: toggleFavorite } = useFavorites();
  const { add: addToCart } = cart;
  const { id: routeDishId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const checkout = useCheckout({ lines: cart.lines, total: cart.subtotal, whatsapp: settings.business.whatsapp, navigate });
  const lastOrderSnapshot = useLastOrder();
  const loyaltySpend = useLoyaltySpend();

  // Parse direct dish link from query string (?dish=... or ?item=...) or route param (/dish/:id)
  const targetDishParam = routeDishId || searchParams.get("dish") || searchParams.get("item");
  const directLinkHandledRef = useRef(false);

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedProductId, setSelectedProductId] = useState(() => resolveDishId(targetDishParam, byId, activeItems));
  const [cartOpen, setCartOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMounted, setChatMounted] = useState(false);
  const [comboItem, setComboItem] = useState(null);
  const [showIntro, setShowIntro] = useState(
    () => view === "home" && scrollToMenu && searchParams.get("welcome") === "1" && !routeDishId,
  );

  const finishIntro = useCallback(() => {
    setShowIntro(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("welcome");
      window.history.replaceState(null, "", url.toString());
    }
  }, []);

  // A direct link opens its dish on first render; tracking and scrolling stay side effects.
  useEffect(() => {
    if (directLinkHandledRef.current || selectedProductId == null || !targetDishParam) return;
    directLinkHandledRef.current = true;
    track("product_view", { id: selectedProductId, source: "direct_link" });
    document.getElementById("menu")?.scrollIntoView({ behavior: "smooth" });
  }, [selectedProductId, targetDishParam]);

  const searching = searchOpen && query.trim().length > 0;
  const groupNames = useMemo(() => groups.map((g) => g.name), [groups]);
  const { active, jumpTo } = useScrollSpy(groupNames, { enabled: !searching, getLine: spyLine });

  useEffect(() => {
    if (view === "home" && scrollToMenu) document.getElementById("menu")?.scrollIntoView({ behavior: "smooth" });
  }, [view, scrollToMenu]);

  // Routes that don't scroll to the menu start at the top (BottomNav links would otherwise keep the old scroll offset).
  useEffect(() => {
    if (view !== "home" || (!scrollToMenu && !targetDishParam)) window.scrollTo(0, 0);
  }, [view, scrollToMenu, targetDishParam]);

  const results = useMemo(() => (searching ? searchItems(activeItems, query) : []), [activeItems, query, searching]);
  const comboChoices = useMemo(() => comboOptions(activeItems), [activeItems]);
  const favoriteItems = useMemo(() => activeItems.filter((i) => favoriteIds.includes(i.id)), [activeItems, favoriteIds]);
  const lastOrder = useMemo(() => {
    if (!lastOrderSnapshot) return null;
    const lines = resolveCartLines(lastOrderSnapshot.items, byId).filter((l) => l.item.isAvailable !== false);
    return lines.length ? { lines, count: cartCount(lines), total: cartTotal(lines) } : null;
  }, [lastOrderSnapshot, byId]);

  const selectedProduct = selectedProductId != null ? byId[selectedProductId] ?? null : null;

  const openProduct = useCallback((id) => {
    setSelectedProductId(id);
    track("product_view", { id });
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("dish", String(id));
      window.history.replaceState(null, "", url.toString());
    }
  }, []);

  const closeProduct = useCallback(() => {
    setSelectedProductId(null);
    if (routeDishId) {
      navigate("/menu", { replace: true });
    } else if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (url.searchParams.has("dish") || url.searchParams.has("item")) {
        url.searchParams.delete("dish");
        url.searchParams.delete("item");
        window.history.replaceState(null, "", url.pathname + (url.search ? url.search : ""));
      }
    }
  }, [routeDishId, navigate]);

  const closeCart = useCallback(() => setCartOpen(false), []);
  const closeInfo = useCallback(() => setInfoOpen(false), []);
  const addItem = useCallback(
    (item) => {
      if (isSwallow(item.id)) {
        closeProduct();
        setComboItem(item);
        return;
      }
      addToCart(item.id);
      track("add_to_cart", { id: item.id, price: item.price });
    },
    [addToCart, closeProduct],
  );
  const reorderLastOrder = useCallback(() => {
    if (!lastOrder) return;
    lastOrder.lines.forEach(({ item, quantity }) => addToCart(item.id, quantity));
    track("reorder", { count: lastOrder.count });
  }, [lastOrder, addToCart]);
  const confirmCombo = useCallback(
    ({ item, soup, protein }) => {
      [item, soup, protein].filter(Boolean).forEach((part) => {
        addToCart(part.id);
        track("add_to_cart", { id: part.id, price: part.price });
      });
      setComboItem(null);
    },
    [addToCart],
  );
  const closeCombo = useCallback(() => setComboItem(null), []);
  const openChat = useCallback(() => {
    setCartOpen(false);
    setInfoOpen(false);
    setChatMounted(true);
    setChatOpen(true);
    track("chat_open");
  }, []);
  const closeChat = useCallback(() => setChatOpen(false), []);
  const openCart = () => {
    setChatOpen(false);
    setCartOpen(true);
    track("cart_open", { count: cart.count });
  };
  const openSearch = useCallback(() => {
    setSearchOpen(true);
    const menu = document.getElementById("menu");
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    menu?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
  }, []);
  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    setQuery("");
  }, []);

  const isMenuPage = view === "home" && (scrollToMenu || Boolean(targetDishParam));
  const viewSeo =
    view === "favorites"
      ? { title: "Favourites · Jay's Bistro", description: "Your saved dishes at Jay's Bistro.", path: "/favorites" }
      : view === "profile"
        ? { title: "Profile · Jay's Bistro", description: "Your details and loyalty level at Jay's Bistro.", path: "/profile" }
        : view === "transactions"
          ? { title: "Transaction history · Jay's Bistro", description: "Your paid receipts at Jay's Bistro.", path: "/transactions" }
          : {};
  const reorder = (items) => {
    const valid = (items ?? [])
      .map((i) => ({ id: Number(i.id), quantity: Math.min(20, Math.max(1, Math.trunc(Number(i.quantity) || 1))) }))
      .filter((i) => byId[i.id] && byId[i.id].isAvailable !== false);
    if (!valid.length) {
      navigate("/");
      return;
    }
    cart.applyActions(valid.map((i) => ({ action: "add", id: i.id, quantity: i.quantity })));
    navigate("/");
    setCartOpen(true);
    track("reorder", { items: valid.length });
  };

  return (
    <div className="min-h-svh bg-[#FAF6EB] bg-[radial-gradient(110%_70%_at_50%_0%,rgba(44,105,59,0.08),transparent_60%)] dark:bg-espresso-950 dark:bg-[radial-gradient(110%_70%_at_50%_0%,rgba(148,112,74,0.22),transparent_60%)]">
      <SeoHead isMenu={isMenuPage} settings={settings} item={selectedProduct} items={activeItems} {...viewSeo} />

      <div className="mx-auto min-h-svh max-w-md border-x border-oat-300 bg-oat-50 shadow-frame dark:border-espresso-800 dark:bg-espresso-900">
        <Header cartCount={cart.count} cartBump={cart.bump} onOpenCart={openCart} onOpenInfo={() => setInfoOpen(true)} />

        <main>
          <StatusBanners settings={settings} />
          {view === "home" && (
            <>
              <HeroCarousel
                items={hero}
                iconByCategory={iconByCategory}
                onOpenProduct={openProduct}
                quantities={cart.quantities}
                onAdd={addItem}
                onDecrement={cart.decrement}
              />
              <SubHero items={subhero} iconByCategory={iconByCategory} onOpenProduct={openProduct} quantities={cart.quantities} onAdd={addItem} />

              <section id="menu" aria-label={`${SITE.name} menu`} className="px-4 pb-6 pt-2">
                <CategoryBar
                  groups={groups}
                  active={active}
                  onSelect={jumpTo}
                  searchOpen={searchOpen}
                  query={query}
                  onQueryChange={setQuery}
                  onOpenSearch={openSearch}
                  onCloseSearch={closeSearch}
                />
                <div className="mt-2">
                  <MenuSections
                    mode={searching ? "search" : "all"}
                    query={query}
                    items={searching ? results : activeItems}
                    groups={groups}
                    iconByCategory={iconByCategory}
                    quantities={cart.quantities}
                    favoriteIds={favoriteIds}
                    onToggleFavorite={toggleFavorite}
                    onOpenProduct={openProduct}
                    onAdd={addItem}
                    onDecrement={cart.decrement}
                    onClearSearch={closeSearch}
                  />
                </div>
              </section>
            </>
          )}
          {view === "favorites" && (
            <FavoritesView
              items={favoriteItems}
              iconByCategory={iconByCategory}
              quantities={cart.quantities}
              favoriteIds={favoriteIds}
              onToggleFavorite={toggleFavorite}
              onOpenProduct={openProduct}
              onAdd={addItem}
              onDecrement={cart.decrement}
            />
          )}
          {view === "profile" && <ProfileView spend={loyaltySpend} />}
          {view === "transactions" && <TransactionsView onReorder={reorder} />}
        </main>

        {view === "home" && <StorefrontFooter settings={settings} />}
      </div>

      {showIntro && <MenuIntro onFinish={finishIntro} />}

      <CartBar count={cart.count} total={cart.subtotal} onOpen={openCart} />
      {infoOpen && (
        <Suspense fallback={null}>
          <InfoSheet open onClose={closeInfo} settings={settings} />
        </Suspense>
      )}

      <ProductModal
        item={selectedProduct}
        icon={selectedProduct ? iconByCategory[selectedProduct.category] : undefined}
        quantity={selectedProduct ? cart.quantities[selectedProduct.id] || 0 : 0}
        onClose={closeProduct}
        onAdd={addItem}
        onDecrement={cart.decrement}
      />

      {comboItem && (
        <Suspense fallback={null}>
          <SwallowComboModal
            item={comboItem}
            soups={comboChoices.soups}
            proteins={comboChoices.proteins}
            onClose={closeCombo}
            onConfirm={confirmCombo}
          />
        </Suspense>
      )}

      <CartDrawer
        open={cartOpen}
        onClose={closeCart}
        lines={cart.lines}
        subtotal={cart.subtotal}
        settings={settings}
        unavailable={cart.unavailable}
        iconByCategory={iconByCategory}
        checkout={checkout}
        onIncrement={(id) => cart.add(id)}
        onDecrement={cart.decrement}
        onRemove={cart.removeLine}
        spend={loyaltySpend}
        lastOrder={lastOrder}
        onReorder={reorderLastOrder}
      />

      {chatMounted && (
        <Suspense fallback={null}>
          <ChatWidget open={chatOpen} onClose={closeChat} byId={byId} cartLines={cart.lines} onApplyActions={cart.applyActions} />
        </Suspense>
      )}
      <BottomNav onOpenChat={openChat} />
    </div>
  );
}