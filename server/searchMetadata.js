const publicPages = [
  "/", "/properties", "/buy", "/buy/houses", "/buy/apartments", "/rent", "/rent/houses",
  "/rent/apartments", "/submissions", "/services", "/about", "/contact", "/privacy"
];

const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeMarkup = (value) => String(value).replace(/[&<>"']/g, (character) => entities[character]);

export function sitemap(origin, properties) {
  const paths = [
    ...publicPages,
    ...properties.filter(({ state }) => state === "published").map(({ id }) => `/properties/${id}`)
  ];
  const entries = paths.map((pathname) => `  <url><loc>${escapeMarkup(new URL(pathname, origin).href)}</loc></url>`);
  return [ '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...entries, "</urlset>" ].join("\n");
}

export function robots(origin, local) {
  if (!origin || local) return "User-agent: *\nDisallow: /\n";
  return [
    "User-agent: *", "Disallow: /api/", "Disallow: /owner", "Disallow: /admin",
    "Disallow: /account", "Disallow: /settings", "Disallow: /request/", "Disallow: /forgot-password",
    "Disallow: /reset-password", "Disallow: /verify-email", `Sitemap: ${new URL("/sitemap.xml", origin).href}`, ""
  ].join("\n");
}

export function listingMetadata(html, listing, siteName, origin) {
  const title = escapeMarkup(`${listing.title} | ${siteName}`);
  const summary = String(listing.description || `${listing.title} in ${listing.location}. View property details and contact ${siteName}.`)
    .replace(/\s+/g, " ").trim();
  const description = escapeMarkup(summary.length > 160 ? summary.slice(0, 157) + "…" : summary);
  const tags = [
    '<meta property="og:type" content="website" />',
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta name="twitter:card" content="${listing.image ? "summary_large_image" : "summary"}" />`
  ];
  if (origin) {
    const canonical = escapeMarkup(new URL(`/properties/${listing.id}`, origin).href);
    tags.push(`<link rel="canonical" href="${canonical}" />`, `<meta property="og:url" content="${canonical}" />`);
    if (listing.image?.startsWith("/") && !listing.image.startsWith("//")) {
      tags.push(`<meta property="og:image" content="${escapeMarkup(new URL(listing.image, origin).href)}" />`);
    }
  }
  if (listing.state !== "published") tags.push('<meta name="robots" content="noindex" />');
  return html.replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`)
    .replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${description}" />`)
    .replace("</head>", () => `${tags.join("\n")}\n</head>`);
}
