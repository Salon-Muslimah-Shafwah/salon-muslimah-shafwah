import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const pages = JSON.parse(readFileSync(new URL("../src/seo-pages.json", import.meta.url), "utf8"));
const salon = JSON.parse(readFileSync(new URL("../src/salon.json", import.meta.url), "utf8"));
const dist = new URL("../dist/", import.meta.url);
const template = readFileSync(new URL("index.html", dist), "utf8");
const configured = process.env.SEO_SITE_URL?.trim();
let origin = "";
if (configured) {
  const url = new URL(configured);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    !url.hostname.includes(".") ||
    url.hostname.endsWith(".trycloudflare.com") ||
    url.hostname.endsWith(".localhost")
  ) {
    throw new Error("SEO_SITE_URL harus berupa origin HTTPS domain resmi, tanpa path atau query.");
  }
  origin = url.origin;
}

for (const [path, page] of Object.entries(pages)) {
  const url = origin ? `${origin}${path}` : "";
  const structured = {
    "@context": "https://schema.org",
    "@type": "BeautySalon",
    name: salon.name,
    description: pages["/"].description,
    address: {
      "@type": "PostalAddress",
      streetAddress: salon.street,
      addressLocality: salon.locality,
      addressRegion: salon.region,
      postalCode: salon.postalCode,
      addressCountry: "ID",
    },
    telephone: salon.phone,
    hasMap: salon.mapsUrl,
    openingHoursSpecification: salon.openingHours.map((row) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: row.days,
      opens: row.opens,
      closes: row.closes,
    })),
    ...(origin && { url: `${origin}/`, image: `${origin}/images/shafwah-logo.png` }),
  };
  const metadata = [
    `<title>${page.title}</title>`,
    `<meta name="description" content="${page.description}">`,
    `<meta name="robots" content="${origin ? "index, follow" : "noindex, follow"}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:locale" content="id_ID">`,
    `<meta property="og:site_name" content="Salon Muslimah Shafwah">`,
    `<meta property="og:title" content="${page.title}">`,
    `<meta property="og:description" content="${page.description}">`,
    ...(origin
      ? [
          `<link rel="canonical" href="${url}">`,
          `<meta property="og:url" content="${url}">`,
          `<meta property="og:image" content="${origin}/images/shafwah-logo.png">`,
          `<meta name="shafwah-seo-origin" content="${origin}">`,
        ]
      : []),
    ...(path === "/"
      ? [`<script type="application/ld+json">${JSON.stringify(structured)}</script>`]
      : []),
  ].join("\n    ");
  // shortcut: static public summaries, use server rendering if the live catalog must be indexed without JavaScript.
  const content = `<main><h1>${page.heading}</h1><p>${page.summary}</p><nav aria-label="Navigasi"><a href="/">Beranda</a> · <a href="/layanan">Layanan dan harga</a> · <a href="/janji-temu">Buat janji temu</a></nav></main>`;
  // Replace the original head metadata explicitly, avoiding a duplicate description.
  const output = template
    .replace(
      /<title>.*?<\/title>\s*<meta\s+name="description"\s+content="[^"]*"\s*\/?\s*>/s,
      metadata,
    )
    .replace('<div id="root" inert></div>', `<div id="root" inert>${content}</div>`);
  assert.equal((output.match(/name="description"/g) ?? []).length, 1);
  assert.ok(output.includes(`<title>${page.title}</title>`));
  assert.ok(output.includes(`<h1>${page.heading}</h1>`));
  const directory = new URL(`.${path === "/" ? "/" : `${path}/`}`, dist);
  mkdirSync(directory, { recursive: true });
  writeFileSync(new URL("index.html", directory), output);
}
writeFileSync(
  new URL("robots.txt", dist),
  `User-agent: *\nAllow: /\n${origin ? `Sitemap: ${origin}/sitemap.xml\n` : ""}`,
);
if (origin)
  writeFileSync(
    new URL("sitemap.xml", dist),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Object.keys(
      pages,
    )
      .map((path) => `<url><loc>${origin}${path}</loc></url>`)
      .join("")}</urlset>\n`,
  );
