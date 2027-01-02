/** Conversion-optimized newsletter opt-in checkbox; unchecked by default for explicit consent. */
export default function NewsletterOptIn({ id, checked, onChange }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-ember-300 bg-ember-50 p-3 text-left">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-5 w-5 flex-shrink-0 accent-leaf-700" />
      <span className="min-w-0">
        <span className="block text-sm font-bold text-leaf-800">Get first dibs on new dishes &amp; member-only deals</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-ink-600">Fresh menu drops, chef specials and offers that stretch your naira — straight to your inbox. Unsubscribe anytime.</span>
      </span>
    </label>
  );
}
