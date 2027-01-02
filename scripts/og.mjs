#!/usr/bin/env node
// Generates Open Graph images (1200×630 PNG) into assets/og/:
// one per category, plus one for each of the 20 most popular tools
// (build.mjs uses a tool image when it exists, else its category image).
// Run after changing categories/popularity: `node scripts/og.mjs` (needs sharp).
import { mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { site, categories, tools, toolsByCategory, categoryById } from '../assets/js/registry.js';

const TOP_TOOL_OG_COUNT = 50; // link-check.mjs enforces top-20+ coverage
const rankedTools = [...tools]
  .sort((a, b) => b.popularity - a.popularity || a.id.localeCompare(b.id));

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const trimText = (s, max) => {
  const t = String(s).replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : t.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
};

mkdirSync(join(ROOT, 'assets/og'), { recursive: true });
// Preserve previously generated valid tool cards in addition to the current
// top set; every card linked by the page builder must carry the same domain.
const existingToolCards=new Set(readdirSync(join(ROOT,'assets/og')).filter(name=>/^tool-.+\.png$/.test(name)).map(name=>name.slice(5,-4)));
const topIds=new Set(rankedTools.slice(0,TOP_TOOL_OG_COUNT).map(t=>t.id));
const topToolsForOg=rankedTools.filter(t=>topIds.has(t.id)||existingToolCards.has(t.id));

function renderCard({ kicker, title, subtitle, meta }) {
  const titleSize = title.length > 28 ? 54 : title.length > 20 ? 66 : 78;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0b0d12"/>
      <stop offset="0.6" stop-color="#131726"/>
      <stop offset="1" stop-color="#1e1b4b"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#4f46e5"/>
      <stop offset="1" stop-color="#38bdf8"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect x="0" y="0" width="1200" height="8" fill="url(#accent)"/>
  <circle cx="1070" cy="90" r="240" fill="#4f46e5" opacity="0.14"/>
  <circle cx="1110" cy="560" r="190" fill="#38bdf8" opacity="0.09"/>
  <rect x="76" y="72" width="1048" height="486" rx="24" fill="#ffffff" fill-opacity="0.03" stroke="#ffffff" stroke-opacity="0.1"/>
  <g font-family="Arial, Helvetica, sans-serif">
    <text x="116" y="168" font-size="24" font-weight="bold" fill="#818cf8" letter-spacing="3.5">${esc(kicker)}</text>
    <text x="112" y="274" font-size="${titleSize}" font-weight="bold" fill="#f8fafc">${esc(title)}</text>
    <text x="116" y="346" font-size="31" fill="#cbd5e1">${esc(subtitle)}</text>
    <text x="116" y="408" font-size="24" fill="#94a3b8">${esc(meta)}</text>
    <line x1="116" y1="452" x2="1084" y2="452" stroke="#ffffff" stroke-opacity="0.1"/>
    <g transform="translate(116,476)">
      <rect width="50" height="50" rx="12" fill="#4f46e5"/>
      <rect x="13" y="20" width="8.5" height="19" fill="#ffffff"/>
      <circle cx="17.25" cy="12" r="4.8" fill="#ffffff"/>
      <path d="M27.5 24l5.2 5.2 9.8-10.6" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="66" y="35" font-size="32" font-weight="bold" fill="#f8fafc">iHaveTools</text>
      <text x="772" y="34" font-size="22" fill="#94a3b8">${esc(new URL(site.url).hostname)}</text>
    </g>
  </g>
</svg>`;
}

// Refresh homepage default OG image
await sharp(Buffer.from(renderCard({
  kicker: 'FREE BROWSER UTILITIES',
  title: `${tools.length} Free Online Tools`,
  subtitle: 'PDF, Image, Calculators, Text, Converters & Dev Helpers',
  meta: 'Most processing is local · No sign-up required',
}))).png({ palette: true, quality: 92, compressionLevel: 9 }).toFile(join(ROOT, 'assets/icons/og-image.png'));
console.log('✓ assets/icons/og-image.png');

for (const c of categories) {
  const count = toolsByCategory(c.id).length;
  const svg = renderCard({
    kicker: 'FREE ONLINE TOOLS · CATEGORY',
    title: `${c.name} Tools`,
    subtitle: trimText(c.description, 60),
    meta: `${count} free tools · Browser-based · No sign-up`,
  });
  const out = join(ROOT, `assets/og/category-${c.id}.png`);
  await sharp(Buffer.from(svg)).png({ palette: true, quality: 92, compressionLevel: 9 }).toFile(out);
  console.log(`✓ assets/og/category-${c.id}.png`);
}

for (const t of topToolsForOg) {
  const cat = categoryById.get(t.categories[0])?.name || '';
  const svg = renderCard({
    kicker: `FREE ONLINE TOOL${cat ? ` · ${cat.toUpperCase()}` : ''}`,
    title: t.name,
    subtitle: trimText(t.blurb, 62),
    meta: 'Free · Runs in your browser · No sign-up',
  });
  const out = join(ROOT, `assets/og/tool-${t.id}.png`);
  await sharp(Buffer.from(svg)).png({ palette: true, quality: 92, compressionLevel: 9 }).toFile(out);
  console.log(`✓ assets/og/tool-${t.id}.png`);
}
console.log(`\nOG images done (1 home + ${categories.length} categories + ${topToolsForOg.length} tools).`);
