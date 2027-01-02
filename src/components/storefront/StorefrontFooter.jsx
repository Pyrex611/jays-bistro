import { Link } from "react-router-dom";
import { Bike, Clock, MapPin, Phone } from "lucide-react";
import WhatsAppIcon from "../icons/WhatsAppIcon.jsx";
import OriginPill from "../layout/OriginPill.jsx";
import { SITE, assetUrl } from "../../config/site.js";
import { formatClock } from "../../lib/hours.js";
import { activeZones } from "../../lib/pricing.js";
import { formatPrice } from "../../lib/format.js";

const telHref = (phone) => `tel:${String(phone).replace(/[^\d+]/g, "")}`;

function deliveryFaq(settings) {
  if (!settings.deliveryEnabled) return "Delivery is switched off right now. Pickup is available during opening hours.";
  const zones = activeZones(settings);
  const parts = [
    zones.length > 0
      ? `We deliver to ${zones.map((z) => z.name).join(", ")}.`
      : settings.deliveryFee > 0
        ? `Delivery within Makurdi costs ${formatPrice(settings.deliveryFee)}.`
        : "We deliver within Makurdi; the delivery fee is paid to the rider.",
  ];
  if (settings.minOrder > 0) parts.push(`Minimum order ${formatPrice(settings.minOrder)}.`);
  if (settings.freeDeliveryAbove > 0) parts.push(`Free delivery on orders from ${formatPrice(settings.freeDeliveryAbove)}.`);
  if (settings.deliveryNote) parts.push(settings.deliveryNote);
  return parts.join(" ");
}

function pickupFaq(settings) {
  const parts = [`Pickup is at ${settings.business.address}.`];
  if (settings.business.pickupNote) parts.push(settings.business.pickupNote);
  if (settings.prepMins[1] > 0) parts.push(`Orders are usually ready in ${settings.prepMins[0]}–${settings.prepMins[1]} minutes.`);
  return parts.join(" ");
}

/** Storefront footer: visit details, hours, delivery/pickup basics and quick answers for customers and search engines. */
export default function StorefrontFooter({ settings }) {
  const b = settings.business;
  const zones = activeZones(settings);
  const faqs = [
    {
      q: "How do I place an order?",
      a: "Browse the menu, add dishes to your tray, then check out online or send the order on WhatsApp. Prices and availability are confirmed by the kitchen.",
    },
    { q: "Do you deliver?", a: deliveryFaq(settings) },
    { q: "Where can I pick up my order?", a: pickupFaq(settings) },
  ];

  return (
    <footer aria-labelledby="footer-heading" className="border-t border-oat-300 bg-oat-100/70 px-4 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-8 dark:border-espresso-700/70 dark:bg-espresso-950/50">
      <div className="surface-oat rounded-3xl p-5 text-leaf-950 shadow-card">
        <div className="flex items-center gap-3">
          <img src={assetUrl(SITE.logoPath)} alt="" width="40" height="40" className="h-10 w-10 rounded-full border border-white/40 bg-oat-50 object-cover" />
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-leaf-900">{SITE.locationLabel}</p>
            <h2 id="footer-heading" className="font-display text-xl font-bold tracking-tight text-leaf-950">Visit {SITE.name}</h2>
          </div>
        </div>
        <p className="mt-4 flex items-start gap-2 text-sm leading-relaxed text-leaf-950">
          <MapPin size={16} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
          <span>{b.address}</span>
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a
            href={`https://wa.me/${b.whatsapp}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-2.5 text-sm font-bold text-white"
          >
            <WhatsAppIcon size={17} /> WhatsApp us
          </a>
          {b.phone && (
            <a href={telHref(b.phone)} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-leaf-900/20 bg-oat-50/80 px-4 py-2.5 text-sm font-bold text-leaf-950">
              <Phone size={15} /> Call
            </a>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <section aria-labelledby="footer-hours" className="rounded-2xl border border-oat-300 bg-oat-50 p-4">
          <h3 id="footer-hours" className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-ink-500">
            <Clock size={14} aria-hidden="true" /> Opening hours
          </h3>
          <ul className="mt-2.5 space-y-1 text-xs text-ink-700">
            {settings.hours.map((h) => (
              <li key={h.day} className="flex justify-between gap-2">
                <span>{h.day}</span>
                <span className="font-semibold text-leaf-800">{h.closed ? "Closed" : `${formatClock(h.open)} – ${formatClock(h.close)}`}</span>
              </li>
            ))}
          </ul>
          {settings.closures.length > 0 && (
            <p className="mt-2 text-xs text-ink-500">Special closures: {settings.closures.map((c) => c.date).join(", ")}</p>
          )}
        </section>

        <section aria-labelledby="footer-delivery" className="rounded-2xl border border-oat-300 bg-oat-50 p-4">
          <h3 id="footer-delivery" className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-ink-500">
            <Bike size={14} aria-hidden="true" /> Delivery &amp; pickup
          </h3>
          <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-ink-700">
            <li><span className="font-semibold text-leaf-800">Pickup:</span> {settings.prepMins[1] > 0 ? `ready in ${settings.prepMins[0]}–${settings.prepMins[1]} min` : "at the kitchen"}. {b.pickupNote}</li>
            {settings.deliveryEnabled ? (
              <li>
                <span className="font-semibold text-leaf-800">Delivery:</span>{" "}
                {zones.length > 0
                  ? zones.map((z) => `${z.name} (${formatPrice(z.fee)})`).join(" · ")
                  : settings.deliveryFee > 0
                    ? `${formatPrice(settings.deliveryFee)} within Makurdi`
                    : "available within Makurdi"}
                {settings.freeDeliveryAbove > 0 ? `. Free from ${formatPrice(settings.freeDeliveryAbove)}` : ""}.
              </li>
            ) : (
              <li><span className="font-semibold text-leaf-800">Delivery:</span> unavailable right now.</li>
            )}
            {settings.minOrder > 0 && <li>Minimum order {formatPrice(settings.minOrder)}.</li>}
            {settings.deliveryNote && <li>{settings.deliveryNote}</li>}
          </ul>
        </section>
      </div>

      <section aria-labelledby="footer-faq" className="mt-4 rounded-2xl border border-oat-300 bg-oat-50 p-4">
        <h3 id="footer-faq" className="text-xs font-bold uppercase tracking-widest text-ink-500">Common questions</h3>
        <div className="mt-1 divide-y divide-oat-300">
          {faqs.map((faq) => (
            <details key={faq.q} className="group py-2.5 text-sm">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-bold text-leaf-800 marker:content-none">
                {faq.q}
                <span className="text-lg leading-none text-ember-700 transition group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-600">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-500 dark:text-espresso-200">
        <p>© {new Date().getFullYear()} {SITE.name} · {SITE.address.locality}, {SITE.address.region}</p>
        <Link to="/menu" className="inline-flex min-h-11 items-center font-bold text-leaf-700 underline underline-offset-2 dark:text-ember-400">Full menu</Link>
      </div>
      <OriginPill />
    </footer>
  );
}
