import { Product } from '../types';
import { hashToCleanPath } from './collectionRouting';

function setMetaTag(selector: string, attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export interface BreadcrumbItem {
  name: string;
  url: string;
}

function setJsonLd(id: string, payload: Record<string, unknown> | null) {
  const existing = document.getElementById(id);
  if (!payload) {
    if (existing) existing.remove();
    return;
  }
  let scriptEl = existing as HTMLScriptElement | null;
  if (!scriptEl) {
    scriptEl = document.createElement('script');
    scriptEl.id = id;
    scriptEl.type = 'application/ld+json';
    document.head.appendChild(scriptEl);
  }
  scriptEl.textContent = JSON.stringify(payload);
}

function toAbsoluteUrl(origin: string, maybeRelative: string): string {
  if (/^https?:\/\//i.test(maybeRelative)) return maybeRelative;
  return `${origin}${maybeRelative.startsWith('/') ? '' : '/'}${maybeRelative}`;
}

export function updateDocumentMeta(options: {
  title: string;
  description: string;
  product?: Product | null;
  noIndex?: boolean;
  image?: string;
  breadcrumbs?: BreadcrumbItem[];
}) {
  if (typeof document === 'undefined') return;

  document.title = options.title;
  setMetaTag('meta[name="description"]', 'name', 'description', options.description);
  setMetaTag(
    'meta[name="robots"]',
    'name',
    'robots',
    options.noIndex ? 'noindex, nofollow' : 'index, follow'
  );
  setMetaTag('meta[property="og:title"]', 'property', 'og:title', options.title);
  setMetaTag('meta[property="og:description"]', 'property', 'og:description', options.description);
  setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', options.title);
  setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', options.description);

  const origin = window.location.origin;
  const canonicalUrl = `${origin}${window.location.pathname}`;
  let canonicalEl = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonicalEl) {
    canonicalEl = document.createElement('link');
    canonicalEl.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalEl);
  }
  canonicalEl.setAttribute('href', canonicalUrl);
  setMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);

  const resolvedImage = options.product?.primaryImage ?? options.image;
  if (resolvedImage) {
    const absImage = toAbsoluteUrl(origin, resolvedImage);
    setMetaTag('meta[property="og:image"]', 'property', 'og:image', absImage);
    setMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', absImage);
  }

  if (options.breadcrumbs && options.breadcrumbs.length > 0) {
    setJsonLd('vanta-breadcrumb-ld', {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: options.breadcrumbs.map((b, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: b.name,
        item: b.url.startsWith('http')
          ? b.url
          : `${origin}${b.url.startsWith('#') ? hashToCleanPath(b.url) : b.url.startsWith('/') ? b.url : `/${b.url}`}`,
      })),
    });
  } else {
    setJsonLd('vanta-breadcrumb-ld', null);
  }

  if (!options.product) {
    setJsonLd('vanta-product-ld', null);
    return;
  }

  const totalVariantStock = options.product.variantStock
    ? Object.values(options.product.variantStock).reduce((sum, v) => sum + (Number(v) || 0), 0)
    : null;
  const inStock =
    totalVariantStock !== null
      ? totalVariantStock > 0
      : typeof options.product.inventoryTotal === 'number'
        ? options.product.inventoryTotal > 0
        : true;

  setJsonLd('vanta-product-ld', {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: options.product.name,
    sku: options.product.sku,
    description: options.product.description,
    brand: {
      '@type': 'Brand',
      name: 'VANTA',
    },
    image: toAbsoluteUrl(origin, options.product.primaryImage),
    offers: {
      '@type': 'Offer',
      priceCurrency: 'INR',
      price: String(options.product.priceInr),
      availability: inStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      url: `${origin}/product/${encodeURIComponent(options.product.id)}`,
    },
  });
}
