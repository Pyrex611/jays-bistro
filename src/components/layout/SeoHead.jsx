import { useEffect } from "react";
import { buildSeo } from "../../lib/seo.js";
import { applySeo } from "../../lib/head.js";

/** Per-route meta tags, Open Graph and schema.org JSON-LD generated from the shared SEO helper. */
export default function SeoHead(props) {
  const seo = buildSeo(props);
  const key = JSON.stringify(seo);

  useEffect(() => {
    applySeo(JSON.parse(key));
  }, [key]);

  return null;
}
