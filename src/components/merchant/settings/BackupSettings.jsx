import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { Section } from "../fields.jsx";
import { btnGhost, btnPrimary } from "../ui.jsx";
import { api } from "../../../services/api.js";
import { buildMenuBackup, menuBackupFilename, parseMenuBackup } from "../../../lib/menuBackup.js";

/** Export/restore the published menu JSON so the menu survives switching storage or going live. */
export default function BackupSettings({ onRestored }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const [errors, setErrors] = useState([]);

  const download = async () => {
    setBusy("export");
    setErrors([]);
    setStatus("");
    try {
      const doc = await api.merchant.getMenu();
      const name = menuBackupFilename();
      const url = URL.createObjectURL(new Blob([buildMenuBackup(doc)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setStatus(`Saved ${name} · ${doc.items?.length ?? 0} dishes · version ${doc.version ?? 0}.`);
    } catch (e) {
      setErrors([e.message || "Couldn't export the menu."]);
    } finally {
      setBusy("");
    }
  };

  const restore = async (file) => {
    if (!file) return;
    setBusy("import");
    setErrors([]);
    setStatus("");
    try {
      const parsed = parseMenuBackup(await file.text());
      if (!parsed.ok) {
        setErrors(parsed.errors);
        return;
      }
      const latest = await api.merchant.getMenu();
      const saved = await api.merchant.saveMenu(parsed.doc, latest.version);
      setStatus(`Restored and published version ${saved.version} · ${saved.items?.length ?? 0} dishes.`);
      onRestored?.(saved);
    } catch (e) {
      setErrors([e.status === 409 ? "The menu changed while restoring. Reload and try again." : e.message || "Couldn't restore the menu."]);
    } finally {
      setBusy("");
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <Section id="backup" icon={Download} title="Menu backup" subtitle="Keep the menu when switching storage or going live.">
      <p className="text-xs leading-relaxed text-ink-600">
        Download the published menu (dishes, layout, settings) as a JSON file, then restore it in the production console after
        switching storage. Bundled photos in <code className="rounded bg-oat-200 px-1">public/menu/</code> ship with the app;
        uploaded photos under <code className="rounded bg-oat-200 px-1">images/</code> must be copied to the new bucket.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={download} disabled={busy !== ""} className={`${btnPrimary} min-h-11 !px-4 !py-2.5 text-xs`}>
          <Download size={15} aria-hidden="true" /> {busy === "export" ? "Preparing…" : "Download menu backup"}
        </button>
        <button type="button" onClick={() => inputRef.current?.click()} disabled={busy !== ""} className={`${btnGhost} min-h-11 !px-4 !py-2.5 text-xs`}>
          <Upload size={15} aria-hidden="true" /> {busy === "import" ? "Restoring…" : "Restore from backup"}
        </button>
        <input ref={inputRef} type="file" accept="application/json,.json" className="sr-only" aria-label="Restore menu from backup file" onChange={(e) => restore(e.target.files?.[0])} />
      </div>
      {status && <p role="status" className="mt-3 rounded-xl bg-oat-200 px-3 py-2 text-xs font-bold text-leaf-900">{status}</p>}
      {errors.length > 0 && (
        <ul role="alert" className="mt-3 list-disc space-y-1 rounded-xl bg-red-50 px-3 py-2 pl-7 text-xs font-semibold text-red-700">
          {errors.map((err) => <li key={err}>{err}</li>)}
        </ul>
      )}
    </Section>
  );
}
