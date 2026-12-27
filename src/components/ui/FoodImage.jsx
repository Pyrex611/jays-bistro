import { useState } from "react";
import CategoryIcon from "../icons/CategoryIcon.jsx";
import { resolveImageSrcSet, resolveImageUrl } from "../../lib/image.js";

const isPlaceholder = (url) => /placeholder\.svg$/.test(url);

/**
 * Food image with an honest, on-brand fallback: if a dish has no photo (or the file is missing/offline) we show the category's
 * line icon on the tile, never a wrong photo. Every product image uses the same full-bleed 4:3 crop treatment.
 */
export default function FoodImage({ src, alt, icon = "meals", className = "", sizes, ...rest }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const url = resolveImageUrl(src);
  const srcSet = resolveImageSrcSet(src);

  if (!url || isPlaceholder(url) || failedSrc === url) {
    return (
      <div role="img" aria-label={alt} className={`flex items-center justify-center bg-sage-200 text-leaf-700 ${className}`}>
        <CategoryIcon name={icon} size={40} className="opacity-70" />
      </div>
    );
  }

  return (
    <img
      src={url}
      srcSet={srcSet}
      sizes={srcSet ? sizes || "(max-width: 448px) 46vw, 210px" : undefined}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailedSrc(url)}
      className={`object-cover ${className}`}
      {...rest}
    />
  );
}
