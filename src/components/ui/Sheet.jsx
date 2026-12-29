import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock.js";
import { useEscapeKey } from "../../hooks/useEscapeKey.js";
import { useFocusTrap } from "../../hooks/useFocusTrap.js";
import IconButton from "./IconButton.jsx";

const EXIT_MS = 160;

/** Bottom sheet (full-width on phones, centred card on larger screens). Used by the storefront info sheet and the console. */
export default function Sheet({ open, title, onClose, children, footer }) {
  const ref = useRef(null);
  const [prevOpen, setPrevOpen] = useState(open);
  const [closing, setClosing] = useState(false);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setClosing(false);
    else setClosing(true);
  }
  useEffect(() => {
    if (!closing) return undefined;
    const timer = setTimeout(() => setClosing(false), EXIT_MS);
    return () => clearTimeout(timer);
  }, [closing]);
  useBodyScrollLock(open);
  useEscapeKey(open, onClose);
  useFocusTrap(open, ref);
  if (!open && !closing) return null;

  return (
    <div
      className={`fixed inset-0 z-[60] flex items-end justify-center bg-leaf-950/50 backdrop-blur-sm sm:items-center sm:p-4 ${open ? "animate-fade-in" : "animate-fade-out"}`}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={ref}
        className={`flex max-h-[92svh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-cream-50 shadow-2xl outline-none sm:rounded-3xl ${open ? "animate-slide-up" : "animate-slide-down"}`}
      >
        <div className="flex items-center justify-between border-b border-cream-300 px-5 py-3">
          <h2 className="font-display text-lg font-extrabold text-leaf-800">{title}</h2>
          <IconButton variant="ghost" onClick={onClose} aria-label="Close">
            <X size={18} />
          </IconButton>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t border-cream-300 bg-cream-50 px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>
  );
}
