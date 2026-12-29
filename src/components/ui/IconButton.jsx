const VARIANTS = {
  surface: "bg-cream-50 text-leaf-700 ring-1 ring-cream-300 hover:bg-cream-200",
  primary: "bg-leaf-700 text-white shadow-sm hover:bg-leaf-800",
  soft: "bg-cream-200 text-ink-700 hover:bg-cream-300",
  ghost: "text-ink-600 hover:bg-cream-200",
  overlay: "bg-cream-50/90 text-leaf-800 shadow-sm hover:bg-cream-50",
  overlayMuted: "bg-cream-50/90 text-ink-700 shadow-sm hover:bg-cream-50",
  danger: "text-red-600 hover:bg-red-50",
};

const SIZES = { sm: "h-9 w-9", md: "h-10 w-10", lg: "h-11 w-11", xl: "h-12 w-12" };

/** Round icon-only control (36–48px). Always pass aria-label. */
export default function IconButton({ variant = "surface", size = "md", className = "", type = "button", children, ...rest }) {
  return (
    <button
      type={type}
      className={`press inline-flex flex-shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-50 disabled:shadow-none ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
