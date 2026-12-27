import { assetUrl } from "../config/site.js";
import { demoStorage } from "../demo/storage.js";

/** Menu images are either absolute URLs (S3, Unsplash) or paths under /public such as "menu/jollof.png". */
export const resolveImageUrl = (src) => {
  if (!src) return "";
  // Demo mode keeps merchant uploads in this browser (see demo/demoApi.js → uploadImage).
  if (src.startsWith("uploads/demo-")) return demoStorage.get(`jb:demo:img:${src.slice("uploads/".length)}`) ?? "";
  return /^(https?:)?\/\//.test(src) || src.startsWith("data:") ? src : assetUrl(src.replace(/^\//, ""));
};

/**
 * Local seed photos ship a 400w variant (menu/foo.jpg + menu/foo-400.jpg); Unsplash URLs can request w=400.
 * S3 uploads, demo uploads and placeholders stay single-source.
 */
export const resolveImageSrcSet = (src) => {
  const raw = String(src ?? "");
  if (/^https:\/\/images\.unsplash\.com\//i.test(raw) && /[?&]w=800\b/.test(raw)) {
    return `${raw.replace(/([?&])w=800\b/, (_, sep) => `${sep}w=400`)} 400w, ${raw} 800w`;
  }
  const clean = raw.replace(/^\//, "");
  if (!/^menu\/[a-z0-9._-]+\.jpe?g$/i.test(clean)) return undefined;
  const small = resolveImageUrl(clean.replace(/(\.jpe?g)$/i, "-400$1"));
  return `${small} 400w, ${resolveImageUrl(clean)} 800w`;
};
