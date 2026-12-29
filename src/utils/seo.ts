import { Product } from '../types';

function setMetaTag(selector: string, attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function updateDocumentMeta(options: {
  title: string;
  description: string;
  product?: Product | null;
}) {
  if (typeof document === 'undefined') return;

  document.title = options.title;
  setMetaTag('meta[name="description"]', 'name', 'description', options.description);
  setMetaTag('meta[property="og:title"]', 'property', 'og:title', options.title);
  setMetaTag('meta[property="og:description"]', 'property', 'og:description', options.description);
  setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', options.title);
  setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', options.description);

  const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
  let canonicalEl = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonicalEl) {
    canonicalEl = document.createElement('link');
    canonicalEl.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalEl);
  }
  canonicalEl.setAttribute('href', canonicalUrl);

  const existingLd = document.getElementById('vanta-product-ld');
  if (!options.product) {
    if (existingLd) existingLd.remove();
    return;
  }

  const productData = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: options.product.name,
    sku: options.product.sku,
    description: options.product.description,
    brand: {
      '@type': 'Brand',
      name: 'VANTA',
    },
    image: `${window.location.origin}${options.product.primaryImage}`,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'INR',
      price: String(options.product.priceInr),
      availability: 'https://schema.org/InStock',
      url: `${canonicalUrl}#product/${encodeURIComponent(options.product.id)}`,
    },
  };

  let scriptEl = existingLd as HTMLScriptElement | null;
  if (!scriptEl) {
    scriptEl = document.createElement('script');
    scriptEl.id = 'vanta-product-ld';
    scriptEl.type = 'application/ld+json';
    document.head.appendChild(scriptEl);
  }
  scriptEl.textContent = JSON.stringify(productData);
}
