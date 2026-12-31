import { useEffect, useRef, useState } from "react";
import { Camera, Check, Copy, Download, Loader2, QrCode } from "lucide-react";
import { Badge } from "./fields.jsx";
import { btnGhost, btnPrimary } from "./ui.jsx";
import { api } from "../../services/api.js";
import { prepareImage } from "../../services/imageCompress.js";
import { resolveImageUrl } from "../../lib/image.js";
import { SITE, assetUrl } from "../../config/site.js";
import { ROLE_LABELS } from "../../lib/rbac.js";
import { salarySummary, feedbackUrl } from "../../lib/staff.js";
import { formatLagosDateTime } from "../../lib/receipt.js";
import { formatPrice } from "../../lib/format.js";

const QR_COLOR = "#286334";
const QR_CORNER = "#E4830E";
const QR_BG = "#FBF8EE";

function StaffQr({ url, staffId }) {
  const containerRef = useRef(null);
  const qrRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let cancelled = false;
    import("qr-code-styling").then(({ default: QRCodeStyling }) => {
      if (cancelled) return;
      const logoUrl = typeof window !== "undefined" ? new URL(assetUrl(SITE.logoPath), window.location.origin).href : "";
      const qr = new QRCodeStyling({
        width: 216,
        height: 216,
        type: "svg",
        data: url,
        margin: 12,
        image: logoUrl,
        qrOptions: { errorCorrectionLevel: "H" },
        dotsOptions: { color: QR_COLOR, type: "rounded" },
        backgroundOptions: { color: QR_BG },
        cornersSquareOptions: { color: QR_COLOR, type: "extra-rounded" },
        cornersDotOptions: { color: QR_CORNER, type: "dot" },
        imageOptions: { crossOrigin: "anonymous", margin: 4, imageSize: 0.34, hideBackgroundDots: true },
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
  }, [url]);

  const download = (extension) => qrRef.current?.download({ name: `jays-bistro-feedback-${staffId}`, extension });

  return (
    <div className="flex flex-col items-center">
      <div ref={containerRef} className="surface-oat-tile flex aspect-square w-full max-w-[15rem] items-center justify-center rounded-2xl p-3" role="img" aria-label="QR code for customer feedback" />
      <div className="mt-3 flex w-full max-w-[18rem] gap-2">
        <button type="button" onClick={() => download("png")} className={`${btnPrimary} flex-1 !min-h-11 !px-4 !py-2 text-xs`}><Download size={14} aria-hidden="true" /> PNG</button>
        <button type="button" onClick={() => download("svg")} className={`${btnGhost} flex-1 !min-h-11 !px-4 !py-2 text-xs`}><Download size={14} aria-hidden="true" /> SVG</button>
      </div>
    </div>
  );
}

export function StaffAvatar({ staff, name, size = "h-16 w-16", text = "text-xl" }) {
  const [broken, setBroken] = useState(false);
  const src = staff?.photo ? resolveImageUrl(staff.photo) : "";
  if (src && !broken) {
    return <img src={src} alt={`${name || staff?.name || "Staff"} profile picture`} onError={() => setBroken(true)} className={`${size} flex-shrink-0 rounded-full border border-oat-300 bg-oat-100 object-cover`} />;
  }
  return (
    <span className={`${size} flex flex-shrink-0 items-center justify-center rounded-full bg-ember-500 font-display ${text} font-extrabold text-espresso-950`} aria-hidden="true">
      {String(name || staff?.name || "?").trim().charAt(0).toUpperCase()}
    </span>
  );
}

async function copyText(text) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  document.execCommand("copy");
  document.body.removeChild(ta);
}

/** Staff self-service profile: picture, salary/fines summary and their personal customer-feedback QR. */
export default function StaffProfilePanel({ user }) {
  const [state, setState] = useState({ loading: true });
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [copied, setCopied] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    api.staff
      .myProfile()
      .then((data) => { if (!cancelled) setState({ loading: false, staff: data.staff, fines: data.fines ?? [] }); })
      .catch((e) => { if (!cancelled) setState({ loading: false, error: e.message, staff: null, fines: [] }); });
    return () => { cancelled = true; };
  }, []);

  const staff = state.staff;
  const fines = state.fines ?? [];
  const feedbackLink = staff ? feedbackUrl(staff.id, SITE.url) : "";

  const pick = async (file) => {
    if (!file) return;
    setUploading(true);
    setUploadError("");
    try {
      const { url } = await api.merchant.uploadImage(await prepareImage(file));
      const res = await api.staff.setSelfPhoto(url);
      setState((s) => ({ ...s, staff: res.staff ?? { ...s.staff, photo: url } }));
    } catch (e) {
      setUploadError(e.message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const copy = async () => {
    try {
      await copyText(feedbackLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      /* clipboard unavailable */
    }
  };

  if (state.loading) {
    return (
      <div className="space-y-4 px-4 pb-28 pt-4" role="status" aria-label="Loading your profile">
        <div className="skeleton h-24 rounded-2xl" />
        <div className="skeleton h-40 rounded-2xl" />
      </div>
    );
  }

  const summary = salarySummary(staff, fines);

  return (
    <div className="space-y-4 px-4 pb-28 pt-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-ember-700">My profile</p>
        <h1 className="font-display text-2xl font-bold text-leaf-800">{ROLE_LABELS[user?.role] ?? "Team"} profile</h1>
        <p className="mt-1 text-xs text-ink-500">Your picture, deployment and customer feedback QR.</p>
      </div>

      {state.error && <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">{state.error}</p>}

      {!staff && (
        <section className="rounded-2xl border border-oat-300 bg-oat-50 p-4">
          <div className="flex items-center gap-3">
            <StaffAvatar name={user?.name || user?.email} />
            <div className="min-w-0">
              <p className="font-display text-lg font-bold text-leaf-800">{user?.name || "Team member"}</p>
              <p className="truncate text-xs text-ink-500">{user?.email || "No email on file"}</p>
            </div>
          </div>
          <p className="mt-3 rounded-xl bg-ember-200 px-3 py-2 text-xs font-semibold text-ember-900">
            Your supervisor hasn&apos;t created your staff profile yet. Once they add you with your email, your picture and feedback QR will appear here.
          </p>
        </section>
      )}

      {staff && (
        <>
          <section className="rounded-2xl border border-oat-300 bg-oat-50 p-4">
            <div className="flex flex-wrap items-center gap-4">
              <StaffAvatar staff={staff} size="h-20 w-20" text="text-2xl" />
              <div className="min-w-0 flex-1">
                <p className="font-display text-xl font-bold text-leaf-800">{staff.name}</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <Badge tone="good">{ROLE_LABELS[staff.role] ?? staff.role}</Badge>
                  <Badge tone="demo">{staff.outstation}</Badge>
                  {staff.active === false ? <Badge tone="bad">Closed</Badge> : <Badge tone="neutral">Active</Badge>}
                </div>
                <p className="mt-1.5 break-words text-xs text-ink-500">{staff.email}{staff.phone ? ` · ${staff.phone}` : ""}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className={`${btnGhost} !min-h-11 !px-4 !py-2 text-xs`}>
                {uploading ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Camera size={14} aria-hidden="true" />}
                {uploading ? "Uploading…" : staff.photo ? "Change picture" : "Add picture"}
              </button>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" aria-label="Upload profile picture" onChange={(e) => pick(e.target.files?.[0])} />
              {uploadError && <p role="alert" className="text-xs font-semibold text-red-600">{uploadError}</p>}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-oat-300 pt-3 text-sm">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-ink-500">Duties</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-700">{staff.duties || "Not set yet."}</p>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-ink-500">Deployment</p>
                <p className="mt-1 text-sm font-bold text-ink-800">{staff.outstation}</p>
                <p className="mt-0.5 text-xs text-ink-500">Outstation</p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-oat-300 bg-oat-50 p-4">
            <h2 className="font-display text-base font-bold text-leaf-800">Pay & fines</h2>
            <div className="mt-3 grid grid-cols-1 gap-2 min-[360px]:grid-cols-3">
              <div className="surface-oat rounded-2xl p-3 text-leaf-950">
                <p className="text-xs font-bold uppercase tracking-widest text-leaf-800">Salary</p>
                <p className="mt-1 font-display text-base font-extrabold tabular-nums">{formatPrice(summary.salary)}</p>
              </div>
              <div className="rounded-2xl bg-ember-200 p-3 text-ember-900">
                <p className="text-xs font-bold uppercase tracking-widest">Fines</p>
                <p className="mt-1 font-display text-base font-extrabold tabular-nums">{formatPrice(summary.fines)}</p>
              </div>
              <div className="rounded-2xl bg-leaf-700 p-3 text-white">
                <p className="text-xs font-bold uppercase tracking-widest text-oat-100">Net pay</p>
                <p className="mt-1 font-display text-base font-extrabold tabular-nums">{formatPrice(summary.net)}</p>
              </div>
            </div>
            <p className="mt-2 text-xs text-ink-500">Fines are deducted from your monthly salary.</p>

            <h3 className="mt-4 text-xs font-bold uppercase tracking-widest text-ink-500">Fines on record</h3>
            {fines.length === 0 ? (
              <p className="mt-2 text-xs text-ink-500">No fines recorded. Keep it up.</p>
            ) : (
              <ul className="mt-2 divide-y divide-oat-300">
                {fines.map((f) => (
                  <li key={f.id} className="flex items-start justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-ink-800">{f.reason}</p>
                      <p className="text-xs text-ink-500">{f.date}{f.createdAt ? ` · recorded ${formatLagosDateTime(f.createdAt).date}` : ""}</p>
                    </div>
                    <span className="flex-shrink-0 font-display text-sm font-extrabold tabular-nums text-red-700">−{formatPrice(f.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-oat-300 bg-oat-50 p-4">
            <div className="flex items-start gap-2">
              <span className="surface-ember flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl text-ember-900"><QrCode size={20} aria-hidden="true" /></span>
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-leaf-800">Customer feedback QR</h2>
                <p className="text-xs text-ink-500">Customers scan this to leave a rating or complaint. It goes straight to your supervisor.</p>
              </div>
            </div>
            <div className="mt-4">
              <StaffQr url={feedbackLink} staffId={staff.id} />
            </div>
            <button type="button" onClick={copy} className="mt-3 flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-oat-300 bg-oat-100 px-3 py-2 text-left">
              <span className="truncate font-mono text-xs text-ink-600">{feedbackLink}</span>
              <span className="flex flex-shrink-0 items-center gap-1 text-xs font-bold text-leaf-700">{copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}{copied ? "Copied" : "Copy link"}</span>
            </button>
          </section>
        </>
      )}
    </div>
  );
}