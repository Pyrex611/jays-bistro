const VARIANTS = {
  surface: "bg-oat-50 text-leaf-700 ring-1 ring-oat-300 hover:bg-oat-200",
  primary: "bg-leaf-700 text-white shadow-sm hover:bg-leaf-800",
  soft: "bg-oat-200 text-ink-700 hover:bg-oat-300",
  ghost: "text-ink-600 hover:bg-oat-200",
  overlay: "bg-oat-50/90 text-leaf-800 shadow-sm hover:bg-oat-50",
  overlayMuted: "bg-oat-50/90 text-ink-700 shadow-sm hover:bg-oat-50",
  danger: "text-red-600 hover:bg-red-50",
};

const SIZES = { sm: "h-11 w-11", md: "h-11 w-11", lg: "h-12 w-12", xl: "h-14 w-14" };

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
