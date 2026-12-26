import { useState } from "react";
import { Check, Copy, Link2, Share2 } from "lucide-react";
import Sheet from "../ui/Sheet.jsx";
import WhatsAppIcon from "../icons/WhatsAppIcon.jsx";

const XGlyph = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zM17.083 19.77h1.833L7.084 4.126H5.117z" />
  </svg>
);

const FacebookGlyph = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
    <path d="M13.5 21v-7.5h2.52l.38-2.93H13.5V8.7c0-.85.24-1.43 1.46-1.43h1.56V4.65a20.7 20.7 0 0 0-2.28-.12c-2.26 0-3.8 1.38-3.8 3.9v2.14H7.92v2.93h2.52V21h3.06z" />
  </svg>
);

const TelegramGlyph = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
    <path d="M21.6 4.3 2.9 11.5c-1.2.5-1.2 1.2-.2 1.5l4.7 1.5 1.8 5.5c.2.6.1.8.7.8.5 0 .7-.2 1-.5l2.4-2.3 4.8 3.5c.9.5 1.5.2 1.8-.8l3.2-15.1c.3-1.4-.6-2-1.5-1.3zM9.6 14.2l9.1-5.7c.4-.3.8-.1.5.2l-7.7 7-.3 3.2-1.6-4.7z" />
  </svg>
);

const APPS = [
  { key: "whatsapp", label: "WhatsApp", bg: "bg-[#25D366]", icon: <WhatsAppIcon size={22} /> },
  { key: "x", label: "X", bg: "bg-ink-900", icon: <XGlyph /> },
  { key: "facebook", label: "Facebook", bg: "bg-[#1877F2]", icon: <FacebookGlyph /> },
  { key: "telegram", label: "Telegram", bg: "bg-[#229ED9]", icon: <TelegramGlyph /> },
];

function appHref(key, url, text) {
  const encodedUrl = encodeURIComponent(url);
  const encodedText = encodeURIComponent(text);
  if (key === "whatsapp") return `https://wa.me/?text=${encodedText}%20${encodedUrl}`;
  if (key === "x") return `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`;
  if (key === "facebook") return `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;
  return `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`;
}

async function copyToClipboard(text) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
}

/** Standard share sheet: app shortcuts, native share when available, and a copy-link fallback. */
export default function ShareSheet({ open, onClose, title, text, url }) {
  const [copiedUrl, setCopiedUrl] = useState(null);
  const copied = copiedUrl === url;
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const handleNativeShare = async () => {
    try {
      await navigator.share({ title, text, url });
      onClose?.();
    } catch {
      /* user dismissed the native share sheet */
    }
  };

  const handleCopy = async () => {
    try {
      await copyToClipboard(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl((current) => (current === url ? null : current)), 2200);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <Sheet open={open} title="Share dish" onClose={onClose}>
      <div className="space-y-4">
        <div className="rounded-2xl border border-cream-300 bg-cream-100 px-3.5 py-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-sun-700">Share this dish</p>
          <p className="mt-1 truncate font-display text-base font-extrabold text-leaf-800">{title}</p>
          <p className="mt-0.5 truncate font-mono text-[11px] text-ink-500">{url}</p>
        </div>

        {canNativeShare && (
          <button
            type="button"
            onClick={handleNativeShare}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-leaf-700 text-sm font-bold text-white transition hover:bg-leaf-800 active:scale-[0.99]"
          >
            <Share2 size={16} /> Share via apps…
          </button>
        )}

        <div className="grid grid-cols-4 gap-2" role="group" aria-label="Share options">
          {APPS.map((app) => (
            <a
              key={app.key}
              href={appHref(app.key, url, text)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onClose?.()}
              aria-label={`Share on ${app.label}`}
              className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl px-1 py-2 transition hover:bg-cream-100 active:scale-95"
            >
              <span className={`flex h-11 w-11 items-center justify-center rounded-full text-white ${app.bg}`}>{app.icon}</span>
              <span className="text-[11px] font-semibold text-ink-700">{app.label}</span>
            </a>
          ))}
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl border border-cream-300 bg-cream-50 px-4 py-2 text-left transition hover:bg-cream-100 active:scale-[0.99]"
        >
          <span className="flex min-w-0 items-center gap-2">
            {copied ? <Check size={16} className="flex-shrink-0 text-leaf-700" /> : <Link2 size={16} className="flex-shrink-0 text-leaf-700" />}
            <span className="truncate text-xs font-bold text-ink-800">{copied ? "Link copied!" : "Copy link"}</span>
          </span>
          <Copy size={15} className="flex-shrink-0 text-ink-400" />
        </button>
      </div>
    </Sheet>
  );
}
