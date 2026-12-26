import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, QrCode } from "lucide-react";
import { Badge, Section, SwitchRow } from "./fields.jsx";
import { btnGhost, btnPrimary } from "./ui.jsx";
import { SITE, assetUrl } from "../../config/site.js";

const MENU_URL = `${SITE.url}/menu?welcome=1`;

const COLOR_OPTIONS = [
  { key: "leaf", label: "Bistro green", value: "#286334", corner: "#E4830E" },
  { key: "sun", label: "Sunny orange", value: "#E4830E", corner: "#286334" },
];

const DOT_OPTIONS = [
  { key: "rounded", label: "Rounded" },
  { key: "extra-rounded", label: "Soft" },
  { key: "square", label: "Square" },
];

const MARGIN_OPTIONS = [
  { value: 8, label: "Compact" },
  { value: 16, label: "Balanced" },
  { value: 24, label: "Roomy" },
];

/** Merchant-side generator for a branded menu QR (logo centre, rounded dots, brand colours). Lazy-loads the QR library. */
export default function QrPanel() {
  const containerRef = useRef(null);
  const qrRef = useRef(null);
  const [colorKey, setColorKey] = useState("leaf");
  const [dotType, setDotType] = useState("rounded");
  const [margin, setMargin] = useState(16);
  const [withLogo, setWithLogo] = useState(true);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let cancelled = false;

    import("qr-code-styling").then(({ default: QRCodeStyling }) => {
      if (cancelled) return;
      const color = COLOR_OPTIONS.find((c) => c.key === colorKey) ?? COLOR_OPTIONS[0];
      const logoUrl = typeof window !== "undefined" ? new URL(assetUrl(SITE.logoPath), window.location.origin).href : "";
      const qr = new QRCodeStyling({
        width: 216,
        height: 216,
        type: "svg",
        data: MENU_URL,
        margin,
        image: withLogo ? logoUrl : undefined,
        qrOptions: { errorCorrectionLevel: withLogo ? "H" : "M" },
        dotsOptions: { color: color.value, type: dotType },
        backgroundOptions: { color: "#FBF8EE" },
        cornersSquareOptions: { color: color.value, type: dotType === "square" ? "square" : "extra-rounded" },
        cornersDotOptions: { color: color.corner, type: dotType === "square" ? "square" : "dot" },
        imageOptions: { crossOrigin: "anonymous", margin: 4, imageSize: 0.38, hideBackgroundDots: true },
      });
      container.replaceChildren();
      qr.append(container);
      qrRef.current = qr;
    });

    return () => {
      cancelled = true;
      qrRef.current = null;
      container.replaceChildren();
    };
  }, [colorKey, dotType, margin, withLogo]);

  const download = (extension) => {
    qrRef.current?.download({ name: "jays-bistro-menu-qr", extension });
  };

  return (
    <Section
      id="qr"
      icon={QrCode}
      title="Menu QR code"
      subtitle="Print a branded QR that opens the full menu with the welcome intro."
      badge={<Badge tone="good">Client-side</Badge>}
    >
      <div className="space-y-4">
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-cream-300 bg-cream-100 p-4">
          <div ref={containerRef} aria-label="Menu QR code preview" className="flex min-h-[216px] min-w-[216px] items-center justify-center overflow-hidden rounded-2xl bg-cream-50 shadow-sm" />
          <p className="text-center text-[11px] text-ink-500">Scanning opens the menu with the logo intro, then the full dishes list.</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="mb-1.5 text-xs font-bold text-leaf-900">Dots</p>
            <div className="flex gap-1.5" role="group" aria-label="QR dot style">
              {DOT_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setDotType(opt.key)}
                  aria-pressed={dotType === opt.key}
                  className={`min-h-9 flex-1 rounded-full px-2.5 py-1.5 text-xs font-bold transition ${dotType === opt.key ? "bg-leaf-700 text-white" : "bg-cream-100 text-ink-700 ring-1 ring-cream-300 hover:bg-cream-200"}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-bold text-leaf-900">Quiet zone</p>
            <div className="flex gap-1.5" role="group" aria-label="QR margin">
              {MARGIN_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setMargin(opt.value)}
                  aria-pressed={margin === opt.value}
                  className={`min-h-9 flex-1 rounded-full px-2.5 py-1.5 text-xs font-bold transition ${margin === opt.value ? "bg-leaf-700 text-white" : "bg-cream-100 text-ink-700 ring-1 ring-cream-300 hover:bg-cream-200"}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-bold text-leaf-900">Colour</p>
          <div className="flex gap-2" role="group" aria-label="QR colour">
            {COLOR_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setColorKey(opt.key)}
                aria-pressed={colorKey === opt.key}
                className={`flex min-h-11 flex-1 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition ${colorKey === opt.key ? "border-leaf-500 bg-leaf-50 text-leaf-900 ring-2 ring-leaf-200" : "border-cream-300 bg-cream-50 text-ink-700 hover:bg-cream-100"}`}
              >
                <span className="h-5 w-5 flex-shrink-0 rounded-full" style={{ backgroundColor: opt.value }} aria-hidden="true" />
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-cream-300 bg-cream-100 px-4">
          <SwitchRow title="Logo in the centre" hint="Keeps the Jay's Bistro mark in the middle (high error correction)." checked={withLogo} onChange={setWithLogo} />
        </div>

        <div className="rounded-2xl border border-cream-300 bg-cream-100 px-3.5 py-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-sun-700">Destination</p>
          <a href={MENU_URL} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 break-all font-mono text-[11px] text-leaf-700 underline underline-offset-2">
            {MENU_URL} <ExternalLink size={12} className="flex-shrink-0" />
          </a>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => download("png")} className={`${btnPrimary} flex-1`}>
            <Download size={16} /> PNG
          </button>
          <button type="button" onClick={() => download("svg")} className={`${btnGhost} flex-1`}>
            <Download size={16} /> SVG
          </button>
        </div>
      </div>
    </Section>
  );
}
