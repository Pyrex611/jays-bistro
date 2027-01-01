import { Link } from "react-router-dom";
import { ArrowLeft, Heart, MessageCircle, SearchX, User, UtensilsCrossed } from "lucide-react";
import { SITE, assetUrl } from "../config/site.js";
import { usePageHead } from "../hooks/usePageHead.js";
import { useMenu } from "../context/MenuContext.js";
import OriginPill from "../components/layout/OriginPill.jsx";

/** Branded 404: keeps people inside the storefront and points them back to food, favourites and profile. */
export default function NotFoundPage() {
  const { settings } = useMenu();
  const whatsapp = settings?.business?.whatsapp ?? SITE.whatsappNumber;
  usePageHead({ title: `Page not found · ${SITE.name}`, robots: "noindex, nofollow" });

  return (
    <div className="min-h-svh bg-oat-200">
      <div className="mx-auto flex min-h-svh max-w-md flex-col border-x border-oat-300 bg-oat-100 shadow-frame">
        <header className="px-4 pt-[calc(1rem+env(safe-area-inset-top))]">
          <Link to="/" className="inline-flex items-center gap-2.5" aria-label={`${SITE.name} home`}>
            <img src={assetUrl(SITE.logoPath)} alt="" className="h-10 w-10 rounded-full border border-oat-300 object-cover" />
            <span className="leading-tight">
              <span className="block font-display text-base font-bold text-leaf-800">{SITE.name}</span>
              <span className="block text-xs font-bold uppercase tracking-[0.18em] text-ink-500">{SITE.locationLabel}</span>
            </span>
          </Link>
        </header>

        <main className="flex flex-1 flex-col justify-center px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-6">
          <section className="surface-oat overflow-hidden rounded-3xl px-6 py-8 text-center text-leaf-950 shadow-card">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-oat-50/80 text-leaf-800">
              <SearchX size={28} strokeWidth={1.7} aria-hidden="true" />
            </span>
            <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-leaf-900">404 · Off the menu</p>
            <h1 className="mt-1 font-display text-3xl font-bold text-leaf-950">This dish isn&apos;t on the menu</h1>
            <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-leaf-900/80">
              The page you&apos;re looking for moved, expired, or never existed. Let&apos;s get you back to something delicious.
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <Link to="/" className="inline-flex items-center justify-center gap-2 rounded-full bg-leaf-700 py-3.5 text-sm font-bold uppercase tracking-widest text-white transition hover:bg-leaf-800 active:scale-[0.99]">
                <ArrowLeft size={16} aria-hidden="true" /> Back to the menu
              </Link>
              <Link to="/menu" className="inline-flex items-center justify-center gap-2 rounded-full bg-oat-50/80 py-3 text-sm font-bold text-leaf-800 ring-1 ring-leaf-900/10 transition hover:bg-oat-50">
                <UtensilsCrossed size={16} aria-hidden="true" /> Browse all dishes
              </Link>
            </div>
          </section>

          <nav aria-label="Helpful links" className="mt-4 grid grid-cols-3 gap-2 text-center text-xs font-bold">
            <Link to="/favorites" className="flex flex-col items-center gap-1 rounded-2xl border border-oat-300 bg-oat-50 px-2 py-3 text-ink-700 transition hover:bg-oat-200">
              <Heart size={17} className="text-leaf-700" aria-hidden="true" /> Favourites
            </Link>
            <Link to="/profile" className="flex flex-col items-center gap-1 rounded-2xl border border-oat-300 bg-oat-50 px-2 py-3 text-ink-700 transition hover:bg-oat-200">
              <User size={17} className="text-leaf-700" aria-hidden="true" /> Profile
            </Link>
            <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-1 rounded-2xl border border-oat-300 bg-oat-50 px-2 py-3 text-ink-700 transition hover:bg-oat-200">
              <MessageCircle size={17} className="text-leaf-700" aria-hidden="true" /> WhatsApp
            </a>
          </nav>
          <OriginPill />
        </main>
      </div>
    </div>
  );
}
