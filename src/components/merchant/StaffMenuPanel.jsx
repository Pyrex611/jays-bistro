import { Badge } from "./fields.jsx";
import { Card, Switch } from "./ui.jsx";
import { formatPrice } from "../../lib/format.js";

/**
 * Compact menu view for roles that don't edit the menu:
 * staff toggle sold-out for today (no prices, no fees); accountants read prices and availability.
 */
export default function StaffMenuPanel({ draft, canToggle, showPrices, onToggle, busyId }) {
  const items = draft?.items ?? [];
  const categories = draft?.categories ?? [];
  const sorted = [...items].sort((a, b) => {
    const ci = categories.findIndex((c) => c.name === a.category) - categories.findIndex((c) => c.name === b.category);
    return ci || String(a.name).localeCompare(String(b.name));
  });

  return (
    <div className="space-y-4 pb-28">
      {canToggle && (
        <div className="rounded-2xl bg-apricot-200 px-3 py-2 text-xs font-semibold text-sun-900">
          Toggle a dish off when it sells out; customers see it greyed out immediately.
        </div>
      )}
      {sorted.map((item) => (
        <Card key={item.id} className="!p-3">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{item.name}</p>
              <p className="text-xs text-ink-500">
                {item.category}
                {showPrices && ` · ${formatPrice(item.price)}`}
              </p>
            </div>
            {item.isAvailable === false ? <Badge tone="warn">Sold out</Badge> : <Badge tone="good">Available</Badge>}
            {canToggle && (
              <Switch
                checked={item.isAvailable !== false}
                disabled={busyId === item.id}
                onChange={(next) => onToggle(item.id, next)}
                label={`${item.isAvailable === false ? "Bring back" : "Mark sold out"}: ${item.name}`}
              />
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}
