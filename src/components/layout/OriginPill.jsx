/** "Origin by Pyrexx" credit pill shown at the very bottom of every page. */
export default function OriginPill() {
  return (
    <div className="no-print flex justify-center py-4">
      <a
        href="https://pyrexx.vercel.app"
        target="_blank"
        rel="noopener noreferrer"
        className="press inline-flex min-h-10 items-center rounded-full bg-espresso-800 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-oat-100 ring-1 ring-oat-100/20 transition hover:bg-espresso-700"
      >
        Origin by Pyrexx
      </a>
    </div>
  );
}
