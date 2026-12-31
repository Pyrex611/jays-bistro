import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Camera, Check, Loader2, Pencil, Plus, Star } from "lucide-react";
import { Badge } from "./fields.jsx";
import { Sheet, btnDanger, btnGhost, btnPrimary } from "./ui.jsx";
import { Field } from "../ui/FormField.jsx";
import { inputClass } from "../ui/formStyles.js";
import { StaffAvatar } from "./StaffProfilePanel.jsx";
import { api } from "../../services/api.js";
import { prepareImage } from "../../services/imageCompress.js";
import { formatPrice } from "../../lib/format.js";
import { formatLagosDateTime } from "../../lib/receipt.js";
import { ROLE_LABELS } from "../../lib/rbac.js";
import { OUTSTATIONS, STAFF_ROLES, validateStaffCreate, validateStaffPatch, validateFine, salarySummary } from "../../lib/staff.js";

const BLANK = { name: "", email: "", phone: "", role: "staff", salary: "", duties: "", outstation: OUTSTATIONS[0], supervisorId: "", photo: "" };

function StaffSheet({ staff, staffRows, onClose, onSaved }) {
  const isNew = !staff;
  const [form, setForm] = useState(() => (staff ? { ...BLANK, ...staff, salary: String(staff.salary ?? "") } : BLANK));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef(null);
  const supervisors = staffRows.filter((s) => s.role === "supervisor" && s.active !== false && s.id !== staff?.id);
  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setErrors((e) => ({ ...e, ...Object.fromEntries(Object.keys(patch).map((k) => [k, undefined])) })); setError(""); };

  const pick = async (file) => {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const { url } = await api.merchant.uploadImage(await prepareImage(file));
      set({ photo: url });
    } catch (e) {
      setError(e.message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const save = async () => {
    const payload = { ...form, salary: Number(String(form.salary || "0").replace(/\D/g, "") || "0") };
    const v = isNew ? validateStaffCreate(payload) : validateStaffPatch(payload);
    if (!v.ok) {
      setErrors(v.errors);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = isNew ? await api.staff.create(payload) : await api.staff.update({ ...v.patch, staffId: staff.id });
      onSaved(res.staff);
    } catch (e) {
      if (e.data?.fields) setErrors(e.data.fields);
      else setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open
      title={isNew ? "Add staff account" : `Edit ${staff.name}`}
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          <button type="button" className={`${btnGhost} flex-1`} onClick={onClose}>Cancel</button>
          <button type="button" className={`${btnPrimary} flex-1`} onClick={save} disabled={saving}>{saving ? "Saving…" : isNew ? "Create account" : "Save changes"}</button>
        </div>
      }
    >
      <div className="space-y-3.5">
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>}
        <div className="flex items-center gap-3">
          <StaffAvatar staff={{ photo: form.photo, name: form.name }} size="h-16 w-16" text="text-xl" />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className={`${btnGhost} !min-h-11 !px-4 !py-2 text-xs`}>
              {uploading ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Camera size={14} aria-hidden="true" />}
              {uploading ? "Uploading…" : form.photo ? "Change picture" : "Add picture"}
            </button>
            {form.photo && <button type="button" onClick={() => set({ photo: "" })} className={`${btnGhost} !min-h-11 !px-4 !py-2 text-xs`}>Remove</button>}
            <input ref={fileRef} type="file" accept="image/*" className="hidden" aria-label="Upload staff picture" onChange={(e) => pick(e.target.files?.[0])} />
          </div>
        </div>
        <Field id="st-name" label="Full name" error={errors.name}>
          <input id="st-name" className={inputClass(Boolean(errors.name))} value={form.name} onChange={(e) => set({ name: e.target.value })} autoComplete="off" placeholder="e.g. Bala Musa" maxLength={80} />
        </Field>
        <Field id="st-email" label="Work email" hint="They sign in with this email; their account links automatically." error={errors.email}>
          <input id="st-email" type="email" inputMode="email" className={inputClass(Boolean(errors.email))} value={form.email} onChange={(e) => set({ email: e.target.value })} autoComplete="off" placeholder="name@example.com" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id="st-phone" label="Phone (optional)" error={errors.phone}>
            <input id="st-phone" type="tel" inputMode="tel" className={inputClass(Boolean(errors.phone))} value={form.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="0806 000 0000" />
          </Field>
          <Field id="st-salary" label="Monthly salary (₦)" error={errors.salary}>
            <input id="st-salary" inputMode="numeric" className={inputClass(Boolean(errors.salary))} value={form.salary} onChange={(e) => set({ salary: e.target.value.replace(/\D/g, "") })} placeholder="90000" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field id="st-role" label="Role" error={errors.role}>
            <select id="st-role" className={inputClass(Boolean(errors.role))} value={form.role} onChange={(e) => set({ role: e.target.value })}>
              {STAFF_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r] ?? r}</option>)}
            </select>
          </Field>
          <Field id="st-outstation" label="Deployment" error={errors.outstation}>
            <select id="st-outstation" className={inputClass(Boolean(errors.outstation))} value={form.outstation} onChange={(e) => set({ outstation: e.target.value })}>
              {OUTSTATIONS.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </Field>
        </div>
        {form.role === "staff" && (
          <Field id="st-supervisor" label="Supervisor" hint="Customer ratings and complaints for this person go to their supervisor." error={errors.supervisorId}>
            <select id="st-supervisor" className={inputClass(Boolean(errors.supervisorId))} value={form.supervisorId || ""} onChange={(e) => set({ supervisorId: e.target.value || null })}>
              <option value="">Unassigned (all supervisors)</option>
              {supervisors.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.outstation}</option>)}
            </select>
          </Field>
        )}
        <Field id="st-duties" label="Duties" error={errors.duties}>
          <textarea id="st-duties" rows={3} className={`${inputClass(Boolean(errors.duties))} h-auto py-3`} value={form.duties} onChange={(e) => set({ duties: e.target.value })} placeholder="Kitchen prep, grill, packaging" maxLength={500} />
        </Field>
      </div>
    </Sheet>
  );
}

function FineSheet({ staff, fines, onClose, onSaved }) {
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ amount: "", reason: "", date: today });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const summary = salarySummary(staff, fines);
  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setErrors((e) => ({ ...e, [Object.keys(patch)[0]]: undefined })); setError(""); };

  const save = async () => {
    const v = validateFine({ ...form, amount: Number(String(form.amount || "").replace(/\D/g, "") || "0") });
    if (!v.ok) return setErrors(v.errors);
    setSaving(true);
    setError("");
    try {
      await api.staff.fine({ staffId: staff.id, amount: v.value.amount, reason: v.value.reason, date: v.value.date });
      onSaved();
    } catch (e) {
      if (e.data?.fields) setErrors(e.data.fields);
      else setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open
      title={`Fine ${staff.name}`}
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          <button type="button" className={`${btnGhost} flex-1`} onClick={onClose}>Cancel</button>
          <button type="button" className={`${btnPrimary} flex-1`} onClick={save} disabled={saving}>{saving ? "Saving…" : "Record fine"}</button>
        </div>
      }
    >
      <div className="space-y-3.5">
        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-oat-100 p-3 text-center text-xs">
          <div><p className="font-bold uppercase tracking-widest text-ink-500">Salary</p><p className="mt-1 font-display text-sm font-extrabold tabular-nums">{formatPrice(summary.salary)}</p></div>
          <div><p className="font-bold uppercase tracking-widest text-ink-500">Fined</p><p className="mt-1 font-display text-sm font-extrabold tabular-nums text-red-700">{formatPrice(summary.fines)}</p></div>
          <div><p className="font-bold uppercase tracking-widest text-ink-500">Net pay</p><p className="mt-1 font-display text-sm font-extrabold tabular-nums text-leaf-800">{formatPrice(summary.net)}</p></div>
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>}
        <Field id="fn-amount" label="Fine amount (₦)" hint="Deducted from their monthly salary." error={errors.amount}>
          <input id="fn-amount" inputMode="numeric" className={inputClass(Boolean(errors.amount))} value={form.amount} onChange={(e) => set({ amount: e.target.value.replace(/\D/g, "") })} placeholder="2000" />
        </Field>
        <Field id="fn-reason" label="Reason" error={errors.reason}>
          <input id="fn-reason" className={inputClass(Boolean(errors.reason))} value={form.reason} onChange={(e) => set({ reason: e.target.value })} placeholder="e.g. Late resumption" maxLength={200} />
        </Field>
        <Field id="fn-date" label="Date" error={errors.date}>
          <input id="fn-date" type="date" className={inputClass(Boolean(errors.date))} value={form.date} onChange={(e) => set({ date: e.target.value })} />
        </Field>
      </div>
    </Sheet>
  );
}

function CloseSheet({ staff, onClose, onConfirm }) {
  return (
    <Sheet
      open
      title={`Close ${staff.name}'s account`}
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          <button type="button" className={`${btnGhost} flex-1`} onClick={onClose}>Keep open</button>
          <button type="button" className={`${btnDanger} flex-1`} onClick={onConfirm}>Close account</button>
        </div>
      }
    >
      <p className="text-sm text-ink-700">They will lose access to the console and their feedback QR will stop accepting new ratings. Salary and fine history stay on record.</p>
    </Sheet>
  );
}

/** Team roster, fines and supervisor feedback inbox (supervisor+, manager and Jay). */
export default function StaffPanel({ demo }) {
  const [data, setData] = useState({ loading: true, staff: [], fines: [], feedback: [] });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState(null); // null | "new" | staff row
  const [fining, setFining] = useState(null);
  const [closing, setClosing] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    api.staff
      .team()
      .then((d) => setData({ loading: false, staff: d.staff ?? [], fines: d.fines ?? [], feedback: d.feedback ?? [], outstations: d.outstations ?? OUTSTATIONS }))
      .catch((e) => setData((s) => ({ ...s, loading: false, error: e.message })));
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(t);
  }, [notice]);

  const staffRows = data.staff;
  const byId = useMemo(() => Object.fromEntries(staffRows.map((s) => [s.id, s])), [staffRows]);
  const activeStaff = staffRows.filter((s) => s.active !== false);
  const totals = useMemo(() => {
    const monthly = activeStaff.reduce((sum, s) => sum + salarySummary(s, data.fines).salary, 0);
    const fines = activeStaff.reduce((sum, s) => sum + salarySummary(s, data.fines).fines, 0);
    return { monthly, fines, net: Math.max(0, monthly - fines) };
  }, [activeStaff, data.fines]);
  const newFeedback = data.feedback.filter((f) => f.status !== "reviewed").length;

  const toggle = async (staff, reopen) => {
    setBusyId(staff.id);
    try {
      const res = reopen ? await api.staff.reopen(staff.id) : await api.staff.close(staff.id);
      setData((d) => ({ ...d, staff: d.staff.map((s) => (s.id === staff.id ? res.staff : s)) }));
      setNotice(reopen ? `${staff.name} can sign in again.` : `${staff.name}'s account is closed.`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
      setClosing(null);
    }
  };

  const review = async (item) => {
    setBusyId(item.id);
    try {
      const res = await api.staff.review(item.id);
      setData((d) => ({ ...d, feedback: d.feedback.map((f) => (f.id === item.id ? res.feedback : f)) }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  };

  const onSaved = (updated) => {
    setData((d) => ({
      ...d,
      staff: d.staff.some((s) => s.id === updated.id) ? d.staff.map((s) => (s.id === updated.id ? { ...s, ...updated } : s)) : [...d.staff, updated],
    }));
    setNotice(editing === "new" ? `${updated.name} added to the team.` : "Staff details saved.");
    setEditing(null);
    load();
  };

  if (data.loading) {
    return (
      <div className="space-y-4 px-4 pb-28 pt-4" role="status" aria-label="Loading team">
        <div className="skeleton h-20 rounded-2xl" />
        <div className="skeleton h-32 rounded-2xl" />
        <div className="skeleton h-32 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-4 px-4 pb-28 pt-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-ember-700">Supervisor desk</p>
          <h1 className="font-display text-2xl font-bold text-leaf-800">Team</h1>
          <p className="mt-1 text-xs text-ink-500">Staff accounts, salaries, duties, deployments, fines and customer feedback.</p>
        </div>
        <button type="button" onClick={() => setEditing("new")} className={`${btnPrimary} !min-h-11 flex-shrink-0 !px-4 !py-2 text-xs`}><Plus size={15} aria-hidden="true" /> Add staff</button>
      </div>

      {demo && <p className="rounded-2xl bg-ember-200 px-3 py-2 text-xs font-semibold text-ember-900">Demo: staff records, fines and feedback are saved in this browser only.</p>}
      {(error || data.error) && <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">{error || data.error}</p>}
      {notice && <p role="status" className="rounded-2xl bg-leaf-700 px-3 py-2 text-xs font-bold text-white">{notice}</p>}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="surface-oat rounded-2xl p-3 text-leaf-950"><p className="text-xs font-bold uppercase tracking-widest text-leaf-800">Active staff</p><p className="mt-1 font-display text-lg font-extrabold tabular-nums">{activeStaff.length}</p></div>
        <div className="surface-oat rounded-2xl p-3 text-leaf-950"><p className="text-xs font-bold uppercase tracking-widest text-leaf-800">Monthly salary</p><p className="mt-1 font-display text-base font-extrabold tabular-nums">{formatPrice(totals.monthly)}</p></div>
        <div className="rounded-2xl bg-ember-200 p-3 text-ember-900"><p className="text-xs font-bold uppercase tracking-widest">Fines</p><p className="mt-1 font-display text-base font-extrabold tabular-nums">{formatPrice(totals.fines)}</p></div>
        <div className="rounded-2xl bg-leaf-700 p-3 text-white"><p className="text-xs font-bold uppercase tracking-widest text-oat-100">Net payroll</p><p className="mt-1 font-display text-base font-extrabold tabular-nums">{formatPrice(totals.net)}</p></div>
      </div>

      <section aria-labelledby="roster-heading">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 id="roster-heading" className="text-xs font-bold uppercase tracking-widest text-ink-500">Staff roster</h2>
          <span className="text-xs text-ink-500">{staffRows.length} on record</span>
        </div>
        {staffRows.length === 0 ? (
          <div className="rounded-2xl border border-oat-300 bg-oat-50 p-6 text-center">
            <p className="font-bold text-ink-800">No staff yet</p>
            <p className="mt-1 text-xs text-ink-500">Add your first staff account to give them a profile and feedback QR.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {[...staffRows].sort((a, b) => Number(Boolean(b.active === false)) - Number(Boolean(a.active === false)) || a.name.localeCompare(b.name)).map((s) => {
              const sum = salarySummary(s, data.fines);
              const sup = s.supervisorId ? byId[s.supervisorId] : null;
              return (
                <li key={s.id} className="rounded-2xl border border-oat-300 bg-oat-50 p-4">
                  <div className="flex items-start gap-3">
                    <StaffAvatar staff={s} size="h-12 w-12" text="text-base" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-display text-base font-bold text-leaf-800">{s.name}</p>
                        <Badge tone={s.role === "supervisor" ? "warn" : "good"}>{ROLE_LABELS[s.role] ?? s.role}</Badge>
                        {s.active === false ? <Badge tone="bad">Closed</Badge> : <Badge tone="neutral">Active</Badge>}
                      </div>
                      <p className="mt-0.5 text-xs text-ink-500">{s.outstation} · {s.email}{s.phone ? ` · ${s.phone}` : ""}</p>
                      {s.role === "staff" && <p className="mt-0.5 text-xs text-ink-500">Supervisor: {sup ? sup.name : "all supervisors"}</p>}
                    </div>
                  </div>
                  {s.duties && <p className="mt-2 text-xs leading-relaxed text-ink-700">{s.duties}</p>}
                  <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-oat-100 p-2 text-center text-xs">
                    <div><p className="font-bold uppercase tracking-wider text-ink-500">Salary</p><p className="mt-0.5 font-display text-sm font-extrabold tabular-nums">{formatPrice(sum.salary)}</p></div>
                    <div><p className="font-bold uppercase tracking-wider text-ink-500">Fines</p><p className="mt-0.5 font-display text-sm font-extrabold tabular-nums text-red-700">{formatPrice(sum.fines)}</p></div>
                    <div><p className="font-bold uppercase tracking-wider text-ink-500">Net pay</p><p className="mt-0.5 font-display text-sm font-extrabold tabular-nums text-leaf-800">{formatPrice(sum.net)}</p></div>
                  </div>
                  {s.active === false && s.closedAt && <p className="mt-2 text-xs text-ink-500">Closed {formatLagosDateTime(s.closedAt).date}</p>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => setEditing(s)} className={`${btnGhost} !min-h-11 !px-3.5 !py-2 text-xs`} aria-label={`Edit ${s.name}`}><Pencil size={13} aria-hidden="true" /> Edit</button>
                    <button type="button" onClick={() => setFining(s)} className={`${btnGhost} !min-h-11 !px-3.5 !py-2 text-xs`} aria-label={`Fine ${s.name}`}><AlertTriangle size={13} aria-hidden="true" /> Fine</button>
                    {s.active === false ? (
                      <button type="button" disabled={busyId === s.id} onClick={() => toggle(s, true)} className={`${btnGhost} !min-h-11 !px-3.5 !py-2 text-xs`} aria-label={`Reopen ${s.name} account`}>{busyId === s.id ? "Reopening…" : "Reopen account"}</button>
                    ) : (
                      <button type="button" disabled={busyId === s.id} onClick={() => setClosing(s)} className={`${btnGhost} !min-h-11 !px-3.5 !py-2 text-xs`} aria-label={`Close ${s.name} account`}>Close account</button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="feedback-heading">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 id="feedback-heading" className="text-xs font-bold uppercase tracking-widest text-ink-500">Customer feedback</h2>
          <span className="text-xs text-ink-500">{newFeedback ? `${newFeedback} new` : "All reviewed"}</span>
        </div>
        {data.feedback.length === 0 ? (
          <div className="rounded-2xl border border-oat-300 bg-oat-50 p-6 text-center">
            <p className="font-bold text-ink-800">No feedback yet</p>
            <p className="mt-1 text-xs text-ink-500">Ratings and complaints from staff QR codes land here.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {data.feedback.map((f) => {
              const s = byId[f.staffId];
              return (
                <li key={f.id} className={`rounded-2xl border p-4 ${f.status === "reviewed" ? "border-oat-300 bg-oat-50" : "border-ember-400 bg-ember-200/60"}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={f.kind === "complaint" ? "bad" : "good"}>{f.kind === "complaint" ? "Complaint" : "Rating"}</Badge>
                      <span className="text-sm font-bold text-ink-900">{s ? s.name : "Former staff"}</span>
                    </div>
                    <Badge tone={f.status === "reviewed" ? "neutral" : "warn"}>{f.status === "reviewed" ? "Reviewed" : "New"}</Badge>
                  </div>
                  {f.rating > 0 && (
                    <p className="mt-1 flex items-center gap-0.5" aria-label={`${f.rating} out of 5 stars`}>
                      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={14} aria-hidden="true" className={n <= f.rating ? "fill-ember-500 text-ember-500" : "text-oat-400"} />)}
                      <span className="ml-1 text-xs font-bold text-ink-600">{f.rating}/5</span>
                    </p>
                  )}
                  {f.message && <p className="mt-2 text-sm leading-relaxed text-ink-700">{f.message}</p>}
                  <p className="mt-2 text-xs text-ink-500">{f.customerName || "Anonymous customer"}{f.customerContact ? ` · ${f.customerContact}` : ""} · {formatLagosDateTime(f.createdAt).full}</p>
                  {f.status !== "reviewed" && (
                    <button type="button" disabled={busyId === f.id} onClick={() => review(f)} className={`${btnPrimary} mt-3 !min-h-11 !px-4 !py-2 text-xs`}>
                      <Check size={14} aria-hidden="true" /> {busyId === f.id ? "Saving…" : "Mark reviewed"}
                    </button>
                  )}
                  {f.status === "reviewed" && f.reviewedAt && <p className="mt-1 text-xs text-ink-500">Reviewed {formatLagosDateTime(f.reviewedAt).date}</p>}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {editing && <StaffSheet staff={editing === "new" ? null : editing} staffRows={staffRows} onClose={() => setEditing(null)} onSaved={onSaved} />}
      {fining && <FineSheet staff={fining} fines={data.fines} onClose={() => setFining(null)} onSaved={() => { setFining(null); setNotice(`Fine recorded for ${fining.name}. Net pay updated.`); load(); }} />}
      {closing && <CloseSheet staff={closing} onClose={() => setClosing(null)} onConfirm={() => toggle(closing, false)} />}
    </div>
  );
}