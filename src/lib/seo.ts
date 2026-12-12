import type { Product, StoreSettings } from '../types/store.ts';

function setMetaTag(nameOrProp: string, content: string, isProp = false) {
  const selector = isProp ? `meta[property="${nameOrProp}"]` : `meta[name="${nameOrProp}"]`;
  let el = document.head.querySelector(selector) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    if (isProp) el.setAttribute('property', nameOrProp);
    else el.setAttribute('name', nameOrProp);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(url: string) {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

function setStructuredData(id: string, data: unknown) {
  let script = document.getElementById(id) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

export function updateSeoMetadata(params: {
  title: string;
  description: string;
  path: string;
  store?: StoreSettings;
  product?: Product;
  gscVerification?: string;
}) {
  document.title = params.title;
  setMetaTag('description', params.description);
  setMetaTag('og:title', params.title, true);
  setMetaTag('og:description', params.description, true);

  if (params.gscVerification) {
    setMetaTag('google-site-verification', params.gscVerification);
  }

  const origin = window.location.origin;
  setCanonical(`${origin}${params.path}`);

  // Organization Schema
  setStructuredData('schema-org', {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: !params.store?.brandName || params.store.brandName === 'Glow Hera' ? 'HERA GLOW' : params.store.brandName,
    url: origin,
    email: params.store?.supportEmail || 'hello@glowhera.lk',
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Colombo',
      addressCountry: 'LK',
    },
  });

  if (params.product) {
    const defaultVariant = params.product.variants.find((v) => v.isDefault) ?? params.product.variants[0];
    const inStock = params.product.variants.some((v) => v.stockQty > 0);
    const productSchema: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: params.product.name,
      description: params.product.seoDescription || params.product.shortDescription,
      sku: defaultVariant?.sku,
      brand: { '@type': 'Brand', name: 'HERA GLOW' },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'LKR',
        price: defaultVariant?.priceLkr ?? 0,
        availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        url: `${origin}/product/${params.product.slug}`,
      },
    };
    if (params.product.reviewCount > 0 && params.product.averageRating !== null) {
      productSchema['aggregateRating'] = {
        '@type': 'AggregateRating',
        ratingValue: params.product.averageRating,
        reviewCount: params.product.reviewCount,
      };
    }
    setStructuredData('schema-product', productSchema);

    setStructuredData('schema-breadcrumb', {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: origin },
        { '@type': 'ListItem', position: 2, name: params.product.category?.name || 'Shop', item: `${origin}/shop` },
        { '@type': 'ListItem', position: 3, name: params.product.name, item: `${origin}/product/${params.product.slug}` },
      ],
    });
  } else {
    document.getElementById('schema-product')?.remove();
    document.getElementById('schema-breadcrumb')?.remove();
  }
}
