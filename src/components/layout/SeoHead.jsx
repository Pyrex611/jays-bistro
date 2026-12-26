import { Helmet } from "react-helmet";
import { SITE, assetUrl } from "../../config/site.js";
import { buildSeo } from "../../lib/seo.js";

/** Per-route meta tags, Open Graph and schema.org JSON-LD generated from the shared SEO helper. */
export default function SeoHead({ title, description, path, isMenu = false, settings, item = null, items = [] }) {
  const seo = buildSeo({ title, description, path, isMenu, settings, item, items });

  return (
    <Helmet>
      <title>{seo.title}</title>
      <meta name="description" content={seo.description} />
      <link rel="canonical" href={seo.canonical} />
      <meta property="og:type" content={seo.ogType} />
      <meta property="og:site_name" content={SITE.name} />
      <meta property="og:title" content={seo.ogTitle} />
      <meta property="og:description" content={seo.ogDescription} />
      <meta property="og:url" content={seo.canonical} />
      <meta property="og:image" content={seo.ogImage} />
      <meta property="og:image:alt" content={seo.ogImageAlt} />
      {seo.ogImageWidth && <meta property="og:image:width" content={String(seo.ogImageWidth)} />}
      {seo.ogImageHeight && <meta property="og:image:height" content={String(seo.ogImageHeight)} />}
      {seo.priceAmount && <meta property="product:price:amount" content={seo.priceAmount} />}
      {seo.priceCurrency && <meta property="product:price:currency" content={seo.priceCurrency} />}
      <meta name="twitter:card" content={seo.twitterCard} />
      <meta name="twitter:title" content={seo.ogTitle} />
      <meta name="twitter:description" content={seo.ogDescription} />
      <meta name="twitter:image" content={seo.ogImage} />
      <script type="application/ld+json">{JSON.stringify(seo.jsonLd)}</script>
      <link rel="icon" type="image/png" href={assetUrl(SITE.faviconPath)} />
    </Helmet>
  );
}
