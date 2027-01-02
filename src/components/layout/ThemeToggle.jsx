import { Moon, Sun } from "lucide-react";
import { useTheme } from "../../lib/theme.js";

/** Light / dark theme switcher. Light (logo cream) is the default; dark keeps the espresso-brown canvas. */
export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  return (
    <div role="group" aria-label="Appearance" className="inline-flex flex-shrink-0 rounded-full border border-oat-300 bg-oat-100 p-1">
      {[
        ["light", "Light", Sun],
        ["dark", "Dark", Moon],
      ].map(([key, label, Icon]) => {
        const active = theme === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => setTheme(key)}
            aria-pressed={active}
            className={`press inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors ${active ? "bg-leaf-700 text-white" : "text-ink-600 hover:bg-oat-200"}`}
          >
            <Icon size={14} aria-hidden="true" /> {label}
          </button>
        );
      })}
    </div>
  );
}
