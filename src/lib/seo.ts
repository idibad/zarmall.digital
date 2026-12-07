export const SITE_URL = 'https://zarmall.digital';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-preview.jpg`;
export const DEFAULT_SEO_TITLE =
  'ZARMALL — Imported Porcelain & Bone China Crockery | COD Pakistan';
export const DEFAULT_SEO_DESCRIPTION =
  'Buy Japanese imported porcelain & fine bone china tea cups, coffee mugs, dinner plates, quarter plates & saucers online in Pakistan. Cash on Delivery & safe protective packing.';

export interface PageSeoConfig {
  title: string;
  description: string;
  url: string;
  image?: string;
  type?: 'website' | 'product' | 'article';
  jsonLdId?: string;
  jsonLd?: Record<string, unknown>;
}

function setMetaContent(selector: string, content: string): void {
  const el = document.querySelector(selector);
  if (el) {
    el.setAttribute('content', content);
  }
}

export function applyPageSeo(config: PageSeoConfig): () => void {
  const image = config.image || DEFAULT_OG_IMAGE;
  const type = config.type || 'website';

  document.title = config.title;
  setMetaContent('meta[name="title"]', config.title);
  setMetaContent('meta[name="description"]', config.description);
  setMetaContent('meta[property="og:type"]', type);
  setMetaContent('meta[property="og:url"]', config.url);
  setMetaContent('meta[property="og:title"]', config.title);
  setMetaContent('meta[property="og:description"]', config.description);
  setMetaContent('meta[property="og:image"]', image);
  setMetaContent('meta[property="og:image:secure_url"]', image);
  setMetaContent('meta[name="twitter:url"]', config.url);
  setMetaContent('meta[name="twitter:title"]', config.title);
  setMetaContent('meta[name="twitter:description"]', config.description);
  setMetaContent('meta[name="twitter:image"]', image);

  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical) {
    canonical.setAttribute('href', config.url);
  }

  let scriptId: string | null = null;
  if (config.jsonLd) {
    scriptId = config.jsonLdId || 'zarmall-dynamic-jsonld';
    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(config.jsonLd);
  }

  return () => {
    document.title = DEFAULT_SEO_TITLE;
    setMetaContent('meta[name="title"]', DEFAULT_SEO_TITLE);
    setMetaContent('meta[name="description"]', DEFAULT_SEO_DESCRIPTION);
    setMetaContent('meta[property="og:type"]', 'website');
    setMetaContent('meta[property="og:url"]', `${SITE_URL}/`);
    setMetaContent('meta[property="og:title"]', DEFAULT_SEO_TITLE);
    setMetaContent('meta[property="og:description"]', DEFAULT_SEO_DESCRIPTION);
    setMetaContent('meta[property="og:image"]', DEFAULT_OG_IMAGE);
    setMetaContent('meta[property="og:image:secure_url"]', DEFAULT_OG_IMAGE);
    setMetaContent('meta[name="twitter:url"]', `${SITE_URL}/`);
    setMetaContent('meta[name="twitter:title"]', DEFAULT_SEO_TITLE);
    setMetaContent('meta[name="twitter:description"]', DEFAULT_SEO_DESCRIPTION);
    setMetaContent('meta[name="twitter:image"]', DEFAULT_OG_IMAGE);
    if (canonical) {
      canonical.setAttribute('href', `${SITE_URL}/`);
    }
    if (scriptId) {
      document.getElementById(scriptId)?.remove();
    }
  };
}
