import { useCallback, useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { Sheet } from "./ui.jsx";
import { api } from "../../services/api.js";

/** In-app notification bell for the console header (polls every 30s and on shopping actions). */
export default function NotificationsBell() {
  const [data, setData] = useState({ notifications: [], unread: 0 });
  const [open, setOpen] = useState(false);

  const load = useCallback(() => {
    api.merchant.notifications.list().then((d) => setData(d ?? { notifications: [], unread: 0 })).catch(() => {});
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 30_000);
    window.addEventListener("jb:notifications-refresh", load);
    return () => {
      clearInterval(timer);
      window.removeEventListener("jb:notifications-refresh", load);
    };
  }, [load]);

  const markAll = () => api.merchant.notifications.markRead().then((d) => d && setData(d)).catch(() => {});
  const markOne = (id) => api.merchant.notifications.markRead(id).then((d) => d && setData(d)).catch(() => {});

  return (
    <>
      <button
        type="button"
        onClick={() => { setOpen(true); load(); }}
        aria-label={`Notifications (${data.unread} unread)`}
        className="relative flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-white/10 text-oat-100 ring-1 ring-white/10 transition hover:bg-white/15"
      >
        <Bell size={17} />
        {data.unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-ember-500 px-1 text-xs font-black text-ember-950">{data.unread > 9 ? "9+" : data.unread}</span>
        )}
      </button>
      <Sheet open={open} title="Notifications" onClose={() => setOpen(false)}
        footer={data.unread > 0 ? <button type="button" onClick={markAll} className="w-full rounded-full border border-oat-400 bg-oat-50 px-5 py-3 text-sm font-bold text-ink-700">Mark all read</button> : null}
      >
        {data.notifications.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink-500">You&apos;re all caught up.</p>
        ) : (
          <ul className="space-y-2">
            {data.notifications.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => !n.read && markOne(n.id)} className={`w-full rounded-xl border p-3 text-left transition ${n.read ? "border-oat-300 bg-oat-50" : "border-ember-400 bg-ember-200/70"}`}>
                  <p className="flex items-center gap-2 text-sm font-bold text-ink-900">
                    {!n.read && <span className="h-2 w-2 flex-shrink-0 rounded-full bg-ember-500" aria-hidden="true" />}
                    {n.title}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-600">{n.body}</p>
                  <p className="mt-1 text-xs text-ink-400">{String(n.createdAt ?? "").slice(0, 16).replace("T", " ")}</p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Sheet>
    </>
  );
}
