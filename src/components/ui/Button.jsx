const VARIANTS = {
  primary: "bg-leaf-700 text-white shadow-sm hover:bg-leaf-800",
  secondary: "bg-cream-50 text-leaf-800 ring-1 ring-cream-300 hover:bg-cream-200",
  sun: "bg-sun-500 text-leaf-950 shadow-sm hover:bg-sun-400",
  whatsapp: "bg-[#25D366] text-white hover:brightness-95",
  danger: "border border-red-300 bg-red-50 text-red-700 hover:bg-red-100",
};

const SIZES = {
  sm: "min-h-9 px-3.5 text-xs",
  md: "h-12 px-5 text-sm",
  lg: "h-14 px-6 text-sm",
};

/** Pill button primitive. Primary = saturated leaf, secondary = cream ring, sun = orange action. */
export default function Button({ variant = "primary", size = "md", block = false, className = "", type = "button", children, ...rest }) {
  return (
    <button
      type={type}
      className={`press inline-flex items-center justify-center gap-2 rounded-full font-bold transition-colors disabled:opacity-50 disabled:shadow-none ${VARIANTS[variant]} ${SIZES[size]} ${block ? "w-full" : ""} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
