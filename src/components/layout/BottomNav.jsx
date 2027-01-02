import { Link, useLocation } from "react-router-dom";
import { Bot, Heart, Home, User } from "lucide-react";

const TABS = [
  { key: "home", to: "/", label: "Home", Icon: Home },
  { key: "favorites", to: "/favorites", label: "Favourites", Icon: Heart },
  { key: "profile", to: "/profile", label: "Profile", Icon: User },
];

const activeKeyFor = (pathname) => {
  if (pathname.startsWith("/favorites")) return "favorites";
  if (pathname.startsWith("/profile") || pathname.startsWith("/transactions")) return "profile";
  return "home";
};

/** Floating bottom "dynamic island" nav: Home, Favourites, Profile with a sliding active pill, plus the chat button on its right. */
export default function BottomNav({ onOpenChat }) {
  const { pathname } = useLocation();
  const activeKey = activeKeyFor(pathname);
  const activeIndex = Math.max(0, TABS.findIndex((t) => t.key === activeKey));

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-32 bg-gradient-to-t from-oat-100 via-oat-100/75 to-transparent dark:from-espresso-950 dark:via-espresso-950/75" />
      <nav aria-label="Primary" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
      <div className="pointer-events-auto flex items-center gap-2">
        <div className="relative rounded-full bg-oat-50/95 p-1.5 shadow-fab ring-1 ring-oat-300 backdrop-blur-xl dark:bg-leaf-950/95 dark:ring-white/10">
          <span
            aria-hidden="true"
            className="absolute left-1.5 top-1.5 h-14 w-16 rounded-full bg-leaf-700 shadow-sm transition-transform duration-slow ease-emphasized min-[380px]:w-20 dark:bg-oat-50"
            style={{ transform: `translateX(${activeIndex * 100}%)` }}
          />
          <ul className="relative flex items-center">
            {TABS.map(({ key, to, label, Icon }) => {
              const active = key === activeKey;
              return (
                <li key={key}>
                  <Link
                    to={to}
                    aria-label={label}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-14 w-16 items-center justify-center rounded-full transition-colors duration-200 min-[380px]:w-20 ${
                      active ? "text-white dark:text-leaf-800" : "text-ink-500 hover:text-leaf-800 dark:text-oat-100/70 dark:hover:text-oat-50"
                    }`}
                  >
                    <Icon
                      size={22}
                      strokeWidth={1.8}
                      aria-hidden="true"
                      className={`transition-transform duration-300 ${active ? "scale-110" : "scale-100"}`}
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        <button
          type="button"
          onClick={onOpenChat}
          aria-label="Open AI concierge"
          className="group rounded-full bg-oat-50/95 p-1.5 shadow-fab ring-1 ring-oat-300 backdrop-blur-xl transition active:scale-95 dark:bg-leaf-950/95 dark:ring-white/10"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-ember-500 text-leaf-950 shadow-sm transition group-hover:bg-ember-400">
            <Bot size={24} strokeWidth={1.9} aria-hidden="true" />
          </span>
        </button>
      </div>
    </nav>
    </>
  );
}
