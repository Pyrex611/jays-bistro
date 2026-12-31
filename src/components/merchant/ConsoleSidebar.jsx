import { useRef } from "react";
import { LogOut, X } from "lucide-react";
import { SITE, assetUrl } from "../../config/site.js";
import { ROLE_LABELS } from "../../lib/rbac.js";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock.js";
import { useEscapeKey } from "../../hooks/useEscapeKey.js";
import { useFocusTrap } from "../../hooks/useFocusTrap.js";

/**
 * Console navigation: a collapsible left sidebar drawer on phones/tablets (hamburger in the header)
 * that becomes a fixed left rail on wide screens. Replaces the crowded bottom tab bar.
 */
export default function ConsoleSidebar({ open, onClose, tabs, tab, onSelect, user, onSignOut }) {
  const panelRef = useRef(null);
  useBodyScrollLock(open);
  useEscapeKey(open, onClose);
  useFocusTrap(open, panelRef);

  return (
    <>
      {open && <div aria-hidden="true" className="fixed inset-0 z-[55] animate-fade-in bg-espresso-950/60 backdrop-blur-sm lg:hidden" onClick={onClose} />}
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal={open ? "true" : undefined}
        aria-label="Console navigation"
        data-open={open ? "true" : "false"}
        tabIndex={-1}
        className="sidebar-drawer fixed inset-y-0 left-0 z-[56] flex w-[17.5rem] max-w-[84vw] flex-col bg-espresso-950 bg-[radial-gradient(140%_80%_at_0%_0%,rgba(228,131,14,0.16),transparent_55%)] text-oat-100 shadow-2xl outline-none lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:w-64 lg:max-w-none lg:shadow-none"
      >
        <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-[calc(1rem+env(safe-area-inset-top))]">
          <div className="flex min-w-0 items-center gap-2.5">
            <img src={assetUrl(SITE.logoPath)} alt="" className="h-11 w-11 flex-shrink-0 rounded-full border border-white/15 bg-oat-100 object-cover" />
            <div className="min-w-0 leading-tight">
              <p className="truncate font-display text-sm font-bold text-oat-50">Kitchen Console</p>
              <p className="truncate text-xs font-medium text-ember-400">{SITE.name}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close navigation" className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full text-oat-100/80 transition hover:bg-white/10 hover:text-oat-50 lg:hidden">
            <X size={18} />
          </button>
        </div>

        <div className="mx-4 mb-4 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
          <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-ember-500 font-display text-sm font-extrabold text-espresso-950" aria-hidden="true">
            {String(user.name || "?").trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-bold text-oat-50">{user.name}</p>
            <p className="truncate text-xs text-oat-100/70">{ROLE_LABELS[user.role]}</p>
          </div>
        </div>

        <nav aria-label="Console sections" className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3">
          {tabs.map(({ key, label, icon: Icon }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  onSelect(key);
                  onClose?.();
                }}
                className={`press flex w-full items-center gap-3 rounded-2xl min-h-11 px-3 py-2.5 text-left text-sm font-bold transition-colors ${
                  active ? "bg-oat-50 text-espresso-900 shadow-sm" : "text-oat-100/75 hover:bg-white/10 hover:text-oat-50"
                }`}
              >
                <Icon size={19} strokeWidth={active ? 2.2 : 1.7} className={active ? "text-espresso-800" : "text-ember-400/90"} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto border-t border-white/10 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <button type="button" onClick={onSignOut} className="press flex w-full items-center gap-3 rounded-2xl min-h-11 px-3 py-2.5 text-left text-sm font-bold text-oat-100/75 transition-colors hover:bg-white/10 hover:text-oat-50">
            <LogOut size={18} aria-hidden="true" /> Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
