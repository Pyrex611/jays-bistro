import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen, LayoutDashboard, LayoutTemplate, Loader2, Menu, ReceiptText, Settings, ShoppingBasket, User, Users, UtensilsCrossed,
} from "lucide-react";
import LoginPanel from "../components/auth/LoginPanel.jsx";
import OverviewPanel from "../components/merchant/OverviewPanel.jsx";
import MenuManager from "../components/merchant/MenuManager.jsx";
import LayoutManager from "../components/merchant/LayoutManager.jsx";
import OrdersPanel from "../components/merchant/OrdersPanel.jsx";
import SettingsPanel from "../components/merchant/SettingsPanel.jsx";
import OriginPill from "../components/layout/OriginPill.jsx";
import ShoppingPanel from "../components/merchant/ShoppingPanel.jsx";
import BooksPanel from "../components/merchant/BooksPanel.jsx";
import StaffMenuPanel from "../components/merchant/StaffMenuPanel.jsx";
import NotificationsBell from "../components/merchant/NotificationsBell.jsx";
import ConsoleSidebar from "../components/merchant/ConsoleSidebar.jsx";
import StaffPanel from "../components/merchant/StaffPanel.jsx";
import StaffProfilePanel from "../components/merchant/StaffProfilePanel.jsx";
import { Badge } from "../components/merchant/fields.jsx";
import { Sheet, Switch, btnGhost, btnPrimary } from "../components/merchant/ui.jsx";
import { SITE, assetUrl } from "../config/site.js";
import { useMenu } from "../context/MenuContext.js";
import { useAuth } from "../context/AuthContext.js";
import { api } from "../services/api.js";
import { runtime } from "../services/runtime.js";
import { usePageHead } from "../hooks/usePageHead.js";
import { ROLE_LABELS, tabsForRole } from "../lib/rbac.js";

const TAB_ICONS = {
  overview: LayoutDashboard,
  menu: UtensilsCrossed,
  home: LayoutTemplate,
  orders: ReceiptText,
  shopping: ShoppingBasket,
  books: BookOpen,
  team: Users,
  profile: User,
  settings: Settings,
};

/** What gets published (storage adds version/updatedAt itself). */
const content = (doc) => ({ categories: doc.categories, items: doc.items, layout: doc.layout, settings: doc.settings });
const signature = (doc) => JSON.stringify(content(doc));

function Console({ user, can, mustChangePassword, demo, capabilities, onSignedOut, onPasswordChanged }) {
  const tabs = useMemo(() => tabsForRole(user.role, user).map((tab) => ({ ...tab, icon: TAB_ICONS[tab.key] })), [user]);
  const defaultTab = mustChangePassword
    ? "settings"
    : can("overview.view") ? "overview" : user.role === "accountant" ? "books" : "orders";
  const [tab, setTab] = useState(() => {
    const wanted = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("tab") : null;
    return tabs.some((t) => t.key === wanted) ? wanted : defaultTab;
  });
  const [section, setSection] = useState(mustChangePassword ? "security" : null);
  const [saved, setSaved] = useState(null);
  const [draft, setDraft] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState("");
  const [problems, setProblems] = useState([]);
  const [conflict, setConflict] = useState(null);
  const [busyItem, setBusyItem] = useState(null);
  const [navOpen, setNavOpen] = useState(false);

  const canTrack = demo || Boolean(capabilities?.orderStatus);

  const guard = useCallback((e) => {
    if (e.status === 401) onSignedOut();
    return e;
  }, [onSignedOut]);

  useEffect(() => {
    api.merchant.getMenu().then((doc) => { setSaved(doc); setDraft(doc); }).catch((e) => setLoadError(guard(e).message));
  }, [guard]);

  const reloadMenu = useCallback(async () => {
    try {
      const doc = await api.merchant.getMenu();
      setSaved(doc);
      setDraft(doc);
    } catch (e) {
      guard(e);
    }
  }, [guard]);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const dirty = useMemo(() => Boolean(saved && draft && signature(saved) !== signature(draft)), [saved, draft]);

  // Warn before leaving with unpublished edits.
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const go = (nextTab, nextSection = null) => {
    setSection(nextSection);
    setTab(nextTab);
    window.scrollTo({ top: 0 });
  };

  const publish = async (docToPublish = draft, base = saved.version) => {
    setPublishing(true);
    setProblems([]);
    try {
      const next = await api.merchant.saveMenu(content(docToPublish), base);
      setSaved(next);
      setDraft(next);
      setConflict(null);
      setNotice(demo ? "Published to this browser: open the storefront to see it." : "Published. Customers will see it within a minute.");
    } catch (e) {
      guard(e);
      if (e.status === 409) setConflict(e.data.current);
      else if (e.status === 400 && e.data?.errors) setProblems(e.data.errors);
      else setNotice(e.message);
    } finally {
      setPublishing(false);
    }
  };

  /** Pause/resume orders instantly, without publishing other unfinished edits. */
  const toggleOrders = async (value) => {
    try {
      const next = await api.merchant.saveMenu(content({ ...saved, settings: { ...saved.settings, acceptingOrders: value } }), saved.version);
      setSaved(next);
      setDraft((d) => ({ ...d, settings: { ...d.settings, acceptingOrders: value } }));
      setNotice(value ? "Orders are back on." : "Orders paused. Customers can still browse.");
    } catch (e) {
      guard(e);
      setNotice(e.status === 409 ? "The menu changed elsewhere. Reload and try again." : e.message);
    }
  };

  /** Staff sold-out toggle (no menu publish needed). */
  const toggleSoldOut = async (id, isAvailable) => {
    setBusyItem(id);
    try {
      await api.merchant.setSoldOut(id, isAvailable);
      const patch = (doc) => ({ ...doc, items: doc.items.map((i) => (i.id === id ? { ...i, isAvailable } : i)) });
      setSaved(patch);
      setDraft(patch);
      setNotice(isAvailable ? "Back on the menu." : "Marked sold out.");
    } catch (e) {
      guard(e);
      setNotice(e.message);
    } finally {
      setBusyItem(null);
    }
  };

  if (loadError) return <div className="flex min-h-svh items-center justify-center bg-oat-100 p-6 text-center"><div><p className="font-bold">Couldn&apos;t load the menu.</p><p className="mt-1 text-sm text-ink-500">{loadError}</p></div></div>;
  if (!draft) return <div className="flex min-h-svh items-center justify-center bg-oat-100" role="status" aria-label="Loading"><Loader2 className="animate-spin text-leaf-700" /></div>;

  const settings = draft.settings;
  const showPublish = can("menu.edit") && dirty && !["orders", "shopping", "books", "team", "profile"].includes(tab);

  return (
    <div className="min-h-svh bg-oat-100 text-ink-900 lg:pl-64">
      <ConsoleSidebar open={navOpen} onClose={() => setNavOpen(false)} tabs={tabs} tab={tab} onSelect={go} user={user} onSignOut={onSignedOut} />

      <div className="mx-auto max-w-2xl">
        <header className="sticky top-0 z-30 bg-[linear-gradient(to_bottom,theme(colors.oat.100)_calc(100%-0.75rem),transparent)] px-2 pb-3 pt-[calc(0.5rem+env(safe-area-inset-top))]">
          {/* No backdrop-blur on the pill: backdrop-filter would trap the notifications sheet's fixed overlay inside the header. */}
          <div className="flex h-14 items-center justify-between gap-2 rounded-full bg-espresso-900/95 px-2 shadow-fab ring-1 ring-white/10">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setNavOpen(true)}
                aria-label="Open navigation"
                aria-expanded={navOpen}
                className="press flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-white/10 text-oat-100 ring-1 ring-white/10 lg:hidden"
              >
                <Menu size={18} />
              </button>
              <div className="min-w-0 leading-tight">
                <p className="truncate font-display text-sm font-bold text-oat-50">Kitchen Console</p>
                <p className="truncate text-xs text-espresso-200">{user.name} · {ROLE_LABELS[user.role]}</p>
              </div>
            </div>
            <div className="flex flex-shrink-0 items-center gap-1.5">
              <NotificationsBell />
              {can("settings.edit") && settings && (
                <label className="flex items-center gap-2 text-xs font-bold">
                  <span className={settings.acceptingOrders ? "hidden text-ember-400 min-[440px]:inline" : "hidden text-red-400 min-[440px]:inline"}>{settings.acceptingOrders ? "Taking orders" : "Paused"}</span>
                  <Switch checked={saved.settings?.acceptingOrders} onChange={toggleOrders} label="Taking orders" />
                </label>
              )}
            </div>
          </div>
        </header>

        <main className="px-4 pb-10 pt-4">
          {demo && tab === "overview" && (
            <div className="mb-4 flex items-start gap-2 rounded-2xl bg-ember-200 p-3 text-xs text-ember-900">
              <Badge tone="demo">Demo</Badge>
              <p>Everything here works: edit the menu, change settings, place orders on the storefront and watch them arrive. It&apos;s saved in this browser only until storage is connected.</p>
            </div>
          )}
          {demo && (tab === "shopping" || tab === "books") && (
            <div className="mb-4 flex items-start gap-2 rounded-2xl bg-ember-200 p-3 text-xs text-ember-900">
              <Badge tone="demo">Demo</Badge>
              <p>Saved in this browser only. Connect Supabase to share the list and books across devices.</p>
            </div>
          )}
          {tab === "overview" && can("overview.view") && <OverviewPanel draft={draft} saved={saved} capabilities={capabilities} demo={demo} canTrack={canTrack} onNavigate={go} onToggleOrders={toggleOrders} />}
          {tab === "menu" && (can("menu.edit")
            ? <MenuManager draft={draft} setDraft={setDraft} />
            : <StaffMenuPanel draft={draft} canToggle={can("menu.soldOut")} showPrices={can("menu.viewPrices")} onToggle={toggleSoldOut} busyId={busyItem} />)}
          {tab === "home" && can("menu.edit") && <LayoutManager draft={draft} setDraft={setDraft} />}
          {tab === "orders" && <OrdersPanel canTrack={can("orders.updateStatus") && canTrack} showMoney={can("orders.viewMoney")} />}
          {tab === "shopping" && <ShoppingPanel user={user} can={can} />}
          {tab === "books" && <BooksPanel can={can} />}
          {tab === "team" && can("users.manageStaff") && <StaffPanel demo={demo} />}
          {tab === "profile" && <StaffProfilePanel user={user} />}
          {tab === "settings" && <SettingsPanel draft={draft} setDraft={setDraft} capabilities={capabilities} demo={demo} section={section} forcePasswordChange={mustChangePassword} onPasswordChanged={onPasswordChanged} onLogout={onSignedOut} onMenuRestored={reloadMenu} can={can} />}
          <OriginPill />
        </main>
      </div>

      {notice && <div role="status" className="fixed left-1/2 top-[calc(4rem+env(safe-area-inset-top))] z-40 w-fit max-w-[90%] -translate-x-1/2 animate-slide-up rounded-full bg-leaf-900 px-4 py-2 text-xs font-bold text-oat-50 shadow-fab">{notice}</div>}

      {showPublish && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-oat-300 bg-oat-50/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:left-64">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 bg-ember-200 px-4 py-2.5">
            <p className="text-xs font-bold text-ember-900">Unpublished changes</p>
            <div className="flex gap-2">
              <button type="button" className={`${btnGhost} !px-4 !py-2 text-xs`} onClick={() => setDraft(saved)} disabled={publishing}>Discard</button>
              <button type="button" className={`${btnPrimary} !px-4 !py-2 text-xs`} onClick={() => publish()} disabled={publishing || mustChangePassword}>{publishing ? "Publishing…" : "Publish"}</button>
            </div>
          </div>
        </div>
      )}

      <Sheet open={problems.length > 0} title="Fix these first" onClose={() => setProblems([])}>
        <ul className="list-disc space-y-1 pl-5 text-sm text-red-700">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
      </Sheet>

      <Sheet open={Boolean(conflict)} title="The menu changed" onClose={() => setConflict(null)}
        footer={<div className="flex flex-col gap-2"><button type="button" className={btnPrimary} onClick={() => { setSaved(conflict); setDraft(conflict); setConflict(null); }}>Load the latest (discard my edits)</button><button type="button" className={btnGhost} onClick={() => publish(draft, conflict.version)}>Publish mine anyway</button></div>}>
        <p className="text-sm text-ink-700">Someone published a newer version (for example from another phone) while you were editing. Choose which version to keep.</p>
      </Sheet>
    </div>
  );
}

function NotAllowed({ user, onSignOut }) {
  return (
    <div className="flex min-h-svh flex-col bg-oat-300 px-4 pt-8">
      <div className="flex flex-1 items-center justify-center pb-8">
        <div className="w-full max-w-sm rounded-3xl bg-oat-50 p-7 text-center shadow-card">
          <img src={assetUrl(SITE.logoPath)} alt="" className="mx-auto h-16 w-16 rounded-full border border-oat-300 object-cover" />
          <h1 className="mt-3 font-display text-lg font-bold text-leaf-800">Hi {String(user.name).split(" ")[0]}</h1>
          <p className="mt-1 text-sm text-ink-600">The Kitchen Console is for Jay&apos;s Bistro team members. Your account is a client account.</p>
          <div className="mt-5 flex flex-col gap-2">
            <a href="/" className={btnPrimary}>Back to the menu</a>
            <button type="button" onClick={onSignOut} className={btnGhost}>Sign out</button>
          </div>
        </div>
      </div>
      <OriginPill />
    </div>
  );
}

/** /merchant: role-aware console for the team. Not linked from the site, not indexed. */
export default function MerchantPage() {
  const { status, user, can, refresh, signOut } = useAuth();
  const { capabilities: menuCaps } = useMenu();
  usePageHead({ title: `Kitchen Console · ${SITE.name}`, robots: "noindex, nofollow", themeColor: "#B7D0BE" });

  const demo = runtime.isDemo();
  const capabilities = menuCaps ?? runtime.capabilities;

  // A signed-in client who is the first visitor while no supervisor exists claims the owner console here.
  useEffect(() => {
    if (status !== "ready" || user?.role !== "client") return undefined;
    let cancelled = false;
    api.auth
      .claimOwner()
      .then((res) => { if (!cancelled && res?.claimed) refresh(); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [status, user, refresh]);

  return (
    <>
      {status === "loading" && <div className="flex min-h-svh items-center justify-center bg-oat-300" role="status" aria-label="Loading"><Loader2 className="animate-spin text-leaf-800" /></div>}
      {status === "ready" && !user && <LoginPanel redirect="/merchant" onSignedIn={() => refresh()} />}
      {status === "ready" && user && user.role === "client" && <NotAllowed user={user} onSignOut={signOut} />}
      {status === "ready" && user && user.role !== "client" && (
        <Console key={user.id || user.role} user={user} can={can} mustChangePassword={Boolean(user.mustChangePassword)} demo={demo} capabilities={capabilities} onSignedOut={signOut} onPasswordChanged={() => refresh()} />
      )}
    </>
  );
}
