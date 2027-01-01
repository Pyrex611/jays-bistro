import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Star } from "lucide-react";
import { SITE, assetUrl } from "../config/site.js";
import { api } from "../services/api.js";
import { resolveImageUrl } from "../lib/image.js";
import { validateFeedback } from "../lib/staff.js";
import { usePageHead } from "../hooks/usePageHead.js";
import OriginPill from "../components/layout/OriginPill.jsx";

function StaffBadge({ staff }) {
  const [broken, setBroken] = useState(false);
  const src = staff.photo ? resolveImageUrl(staff.photo) : "";
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-ember-200/70 p-3 text-ember-900">
      {src && !broken ? (
        <img src={src} alt="" onError={() => setBroken(true)} className="h-14 w-14 flex-shrink-0 rounded-full border border-ember-400 bg-oat-100 object-cover" />
      ) : (
        <span className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full bg-ember-500 font-display text-xl font-extrabold text-espresso-950" aria-hidden="true">
          {String(staff.name || "?").trim().charAt(0).toUpperCase()}
        </span>
      )}
      <div className="min-w-0">
        <p className="font-display text-lg font-bold text-espresso-900">{staff.name}</p>
        <p className="text-xs font-semibold">{staff.outstation}</p>
        <p className="text-xs opacity-80">Rate your experience or report a complaint — it goes straight to their supervisor.</p>
      </div>
    </div>
  );
}

/** Public customer feedback page opened by scanning a staff member's QR code. */
export default function FeedbackPage() {
  const [params] = useSearchParams();
  const staffId = params.get("staff") ?? "";
  const [state, setState] = useState({ loading: true, staff: null, error: "" });
  const [kind, setKind] = useState("rating");
  const [rating, setRating] = useState(0);
  const [form, setForm] = useState({ message: "", customerName: "", customerContact: "" });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [done, setDone] = useState(false);

  usePageHead({ title: `Share feedback · ${SITE.name}`, description: "Rate a Jay's Bistro staff member or report a complaint.", robots: "noindex, nofollow", themeColor: "#FBF8EE" });

  useEffect(() => {
    if (!staffId) {
      setState({ loading: false, staff: null, error: "This feedback link is incomplete. Please scan the staff member's QR code again." });
      return undefined;
    }
    let cancelled = false;
    api.staff
      .publicProfile(staffId)
      .then((d) => { if (!cancelled) setState({ loading: false, staff: d.staff, error: "" }); })
      .catch((e) => { if (!cancelled) setState({ loading: false, staff: null, error: e.message || "This feedback link is no longer active." }); });
    return () => { cancelled = true; };
  }, [staffId]);

  const submit = async (e) => {
    e.preventDefault();
    const v = validateFeedback({ staffId, kind, rating, ...form });
    if (!v.ok) {
      setErrors(v.errors);
      return;
    }
    setErrors({});
    setSubmitError("");
    setSubmitting(true);
    try {
      await api.staff.submitFeedback({ staffId, kind, rating, ...form });
      setDone(true);
    } catch (err) {
      if (err.data?.fields) setErrors(err.data.fields);
      else setSubmitError(err.message || "Couldn't send your feedback. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-svh bg-oat-100 px-4 py-6 text-ink-900">
      <div className="mx-auto max-w-md">
        <Link to="/" className="inline-flex min-h-11 items-center gap-2 text-ink-800">
          <img src={assetUrl(SITE.logoPath)} alt="" className="h-10 w-10 rounded-full border border-oat-300 bg-oat-50 object-cover" />
          <span className="font-display text-base font-bold text-leaf-800">{SITE.name}</span>
        </Link>

        <main className="mt-4">
          {state.loading && (
            <div className="rounded-3xl border border-oat-300 bg-oat-50 p-5" role="status" aria-label="Loading feedback form">
              <div className="skeleton h-20 rounded-2xl" />
              <div className="skeleton mt-4 h-36 rounded-2xl" />
            </div>
          )}

          {!state.loading && state.error && (
            <div className="rounded-3xl border border-oat-300 bg-oat-50 p-6 text-center shadow-card">
              <p className="font-display text-lg font-bold text-leaf-800">Feedback link unavailable</p>
              <p className="mt-1 text-sm text-ink-600">{state.error}</p>
              <Link to="/" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-leaf-700 px-5 py-3 text-sm font-bold text-white">Back to the menu</Link>
            </div>
          )}

          {!state.loading && state.staff && done && (
            <div className="rounded-3xl border border-oat-300 bg-oat-50 p-6 text-center shadow-card">
              <CheckCircle2 size={44} className="mx-auto text-leaf-700" aria-hidden="true" />
              <h1 className="mt-3 font-display text-2xl font-bold text-leaf-800">Thank you</h1>
              <p className="mt-1 text-sm text-ink-600">Your feedback goes straight to {state.staff.name}&apos;s supervisor at {SITE.name}.</p>
              <Link to="/" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-leaf-700 px-5 py-3 text-sm font-bold text-white">Back to the menu</Link>
            </div>
          )}

          {!state.loading && state.staff && !done && (
            <form onSubmit={submit} className="rounded-3xl border border-oat-300 bg-oat-50 p-5 shadow-card" noValidate>
              <h1 className="font-display text-2xl font-bold text-leaf-800">How was your experience?</h1>
              <p className="mt-0.5 text-xs text-ink-500">Takes under a minute. No account needed.</p>
              <div className="mt-4">
                <StaffBadge staff={state.staff} />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-1 rounded-full bg-oat-200 p-0.5" role="group" aria-label="Feedback type">
                {[
                  ["rating", "Rating"],
                  ["complaint", "Complaint"],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={kind === key}
                    onClick={() => { setKind(key); setErrors({}); }}
                    className={`min-h-11 rounded-full px-3 text-sm font-bold transition ${kind === key ? "bg-leaf-700 text-white" : "text-ink-600"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="mt-4">
                <p className="text-xs font-bold uppercase tracking-widest text-ink-500">{kind === "complaint" ? "Rating (optional)" : "Your rating"}</p>
                <div className="mt-1 flex gap-1" role="group" aria-label="Star rating">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => { setRating(n); setErrors((e) => ({ ...e, rating: undefined })); }}
                      aria-label={`${n} star${n === 1 ? "" : "s"}`}
                      aria-pressed={rating === n}
                      className="flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-oat-200"
                    >
                      <Star size={26} aria-hidden="true" className={n <= rating ? "fill-ember-500 text-ember-500" : "text-oat-500"} />
                    </button>
                  ))}
                </div>
                {errors.rating && <p role="alert" className="mt-0.5 text-xs font-semibold text-red-600">{errors.rating}</p>}
              </div>

              <div className="mt-3">
                <label htmlFor="fb-message" className="text-xs font-bold uppercase tracking-widest text-ink-500">
                  {kind === "complaint" ? "What happened?" : "Anything else? (optional)"}
                </label>
                <textarea
                  id="fb-message"
                  rows={4}
                  maxLength={1000}
                  value={form.message}
                  onChange={(e) => { setForm((f) => ({ ...f, message: e.target.value })); setErrors((er) => ({ ...er, message: undefined })); }}
                  placeholder={kind === "complaint" ? "Tell us what happened so the supervisor can follow up." : "What did they do well?"}
                  className="mt-1 min-h-[6rem] w-full rounded-xl border border-oat-300 bg-oat-50 px-3 py-2.5 text-base text-ink-900 outline-none focus:border-leaf-500 focus:ring-2 focus:ring-leaf-200"
                />
                {errors.message && <p role="alert" className="mt-0.5 text-xs font-semibold text-red-600">{errors.message}</p>}
              </div>

              <div className="mt-3 grid items-start gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="fb-name" className="text-xs font-bold uppercase tracking-widest text-ink-500">Your name (optional)</label>
                  <input id="fb-name" className="mt-1 h-11 w-full rounded-xl border border-oat-300 bg-oat-50 px-3 text-base outline-none focus:border-leaf-500 focus:ring-2 focus:ring-leaf-200" value={form.customerName} onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value }))} autoComplete="name" maxLength={60} placeholder="e.g. Ada Obi" />
                </div>
                <div>
                  <label htmlFor="fb-contact" className="text-xs font-bold uppercase tracking-widest text-ink-500">Contact (optional)</label>
                  <input id="fb-contact" className="mt-1 h-11 w-full rounded-xl border border-oat-300 bg-oat-50 px-3 text-base outline-none focus:border-leaf-500 focus:ring-2 focus:ring-leaf-200" value={form.customerContact} onChange={(e) => setForm((f) => ({ ...f, customerContact: e.target.value }))} maxLength={80} placeholder="Phone or email" />
                </div>
              </div>

              {submitError && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{submitError}</p>}
              <button type="submit" disabled={submitting} className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-leaf-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-leaf-800 disabled:opacity-50">
                {submitting ? "Sending…" : kind === "complaint" ? "Send complaint" : "Send rating"}
              </button>
              <p className="mt-2 text-center text-xs text-ink-500">Your feedback is private and goes only to {SITE.name} supervisors.</p>
            </form>
          )}
        </main>
        <OriginPill />
      </div>
    </div>
  );
}