// Hand-authored 24×24 stroke icon set (lucide-inspired geometry, drawn from
// simple primitives). Decorative only — always rendered aria-hidden.
const S = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';

export const icons = {
  'file-text': `<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/>`,
  file: `<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>`,
  image: `<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.7"/><path d="m5 19 5.5-5.5a1.4 1.4 0 0 1 2 0L20 20"/>`,
  type: `<path d="M5 6V4h14v2"/><path d="M12 4v16"/><path d="M9 20h6"/>`,
  calculator: `<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h6"/><path d="M9 11.5h.01M12 11.5h.01M15 11.5h.01M9 15h.01M12 15h.01M15 15h.01M9 18.5h.01M12 18.5h.01M15 18.5h.01"/>`,
  repeat: `<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>`,
  code: `<path d="m8 7-5 5 5 5"/><path d="m16 7 5 5-5 5"/>`,
  shield: `<path d="M12 3 5 6v5.2c0 4.4 2.9 8 7 9.8 4.1-1.8 7-5.4 7-9.8V6z"/>`,
  'shield-check': `<path d="M12 3 5 6v5.2c0 4.4 2.9 8 7 9.8 4.1-1.8 7-5.4 7-9.8V6z"/><path d="m9 11.8 2.2 2.2 4-4.4"/>`,
  globe: `<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.8 3.4 2.8 14.6 0 18M12 3c-2.8 3.4-2.8 14.6 0 18"/>`,
  droplet: `<path d="M12 3s6.5 7 6.5 11.2a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z"/>`,
  database: `<ellipse cx="12" cy="5.5" rx="8" ry="2.8"/><path d="M4 5.5v13c0 1.6 3.6 2.9 8 2.9s8-1.3 8-2.9v-13"/><path d="M4 12c0 1.6 3.6 2.9 8 2.9s8-1.3 8-2.9"/>`,
  sigma: `<path d="M17 5V4H7l6 8-6 8h10v-1"/>`,
  calendar: `<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16"/><path d="M8 3v4M16 3v4"/>`,
  'calendar-plus': `<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16"/><path d="M8 3v4M16 3v4"/><path d="M12 13v5M9.5 15.5h5"/>`,
  graduation: `<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.6 2.7 3 6 3s6-1.4 6-3v-4.5"/><path d="M22 9v5"/>`,
  grid: `<rect x="4" y="4" width="7" height="7" rx="1.2"/><rect x="13" y="4" width="7" height="7" rx="1.2"/><rect x="4" y="13" width="7" height="7" rx="1.2"/><rect x="13" y="13" width="7" height="7" rx="1.2"/>`,
  braces: `<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1"/><path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1"/>`,
  'check-circle': `<circle cx="12" cy="12" r="9"/><path d="m8.4 12.3 2.4 2.4 4.8-5.2"/>`,
  minimize: `<path d="M4 14h6v6"/><path d="M20 10h-6V4"/><path d="m14 10 7-7"/><path d="m3 21 7-7"/>`,
  binary: `<rect x="4" y="5" width="6.5" height="13" rx="3.2"/><path d="m14.5 6 3-1.5V19"/>`,
  link: `<path d="M10.2 13.8a4 4 0 0 0 5.6 0l3-3a4 4 0 0 0-5.6-5.6l-1.4 1.4"/><path d="M13.8 10.2a4 4 0 0 0-5.6 0l-3 3a4 4 0 0 0 5.6 5.6l1.4-1.4"/>`,
  fingerprint: `<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="11" r="1.8"/><path d="M5.8 16c.6-1.4 1.6-2.1 2.7-2.1s2.1.7 2.7 2.1"/><path d="M14 9.5h5M14 13h5M14 16.5h3"/>`,
  clock: `<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>`,
  hash: `<path d="M4.5 9h15M4.5 15h15M10 3.5 8 20.5M16 3.5l-2 17"/>`,
  'search-code': `<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.3-4.3"/><path d="m8.5 8.5-2 2 2 2M12.5 8.5l2 2-2 2"/>`,
  key: `<circle cx="7.5" cy="15.5" r="4"/><path d="m10.5 12.5 9-9"/><path d="m15.5 7.5 2.5 2.5M18 5l2 2"/>`,
  list: `<path d="M8.5 6h12M8.5 12h12M8.5 18h12"/><path d="M3.8 6h.01M3.8 12h.01M3.8 18h.01"/>`,
  case: `<path d="M3 17 7.3 6l4.3 11"/><path d="M4.7 13.4h5.2"/><path d="M20.6 11.3a3.1 3.1 0 0 0-6.1.7c0 2.1 1.2 3.2 3.1 3.2 1.3 0 2.4-.6 3-1.5V17"/>`,
  'copy-x': `<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 4H6a2 2 0 0 0-2 2v10"/><path d="m11.5 11.5 6 6M17.5 11.5l-6 6"/>`,
  sort: `<path d="m3 8 4-4 4 4"/><path d="M7 4v16"/><path d="M13 8h8M13 13h6M13 18h4"/>`,
  diff: `<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M12 11v6M9 14h6"/>`,
  anchor: `<circle cx="12" cy="5" r="2.5"/><path d="M12 7.5V21"/><path d="M5 12H2a10 10 0 0 0 20 0h-3"/>`,
  quote: `<path d="M11 7H7.5v4H11c0 3-1 4.5-3.5 5.5"/><path d="M19 7h-3.5v4H19c0 3-1 4.5-3.5 5.5"/>`,
  percent: `<path d="m19 5-14 14"/><circle cx="6.8" cy="6.8" r="2.3"/><circle cx="17.2" cy="17.2" r="2.3"/>`,
  trending: `<path d="m3 17 6-6 4 4 8-8"/><path d="M14.5 7H21v6.5"/>`,
  tag: `<path d="M12.6 2.9 21 11.3a2 2 0 0 1 0 2.8l-6.9 6.9a2 2 0 0 1-2.8 0L2.9 12.6a2 2 0 0 1-.6-1.4V4.3a2 2 0 0 1 2-2h6.9a2 2 0 0 1 1.4.6z"/><circle cx="7.5" cy="7.5" r="1.4"/>`,
  cake: `<path d="M4 21h16"/><path d="M5 21v-6.5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2V21"/><path d="M12 6v2"/><path d="M12 6a1.6 1.6 0 0 1-1.6-1.6C10.4 3.2 12 2.5 12 2.5s1.6.7 1.6 1.9A1.6 1.6 0 0 1 12 6z"/><path d="M5 16.5c1.7 1.3 3.4 1.3 5 0s3.3-1.3 5 0 3.3 1.3 5 0"/>`,
  activity: `<path d="M3 12h4l3-8 4 16 3-8h4"/>`,
  receipt: `<path d="M5 3h14v18l-2.3-1.5L14.3 21l-2.3-1.5L9.7 21l-2.4-1.5L5 21z"/><path d="M9 8h6M9 12h6"/>`,
  bank: `<path d="m3 9.5 9-6.5 9 6.5"/><path d="M5 9.5V18M9.5 9.5V18M14.5 9.5V18M19 9.5V18"/><path d="M3 21h18M4 18.5h16"/>`,
  coins: `<circle cx="9" cy="9" r="5.5"/><path d="M17.5 8.6a5.5 5.5 0 1 1-8.9 8.9"/>`,
  ruler: `<path d="M3.8 15.4 15.4 3.8a1.9 1.9 0 0 1 2.7 0l2.1 2.1a1.9 1.9 0 0 1 0 2.7L8.6 20.2a1.9 1.9 0 0 1-2.7 0l-2.1-2.1a1.9 1.9 0 0 1 0-2.7z"/><path d="m7.2 10.8 1.8 1.8M10.3 7.7l1.8 1.8M13.4 4.6l1.8 1.8"/>`,
  scale: `<path d="M12 3.5V20M7.5 20h9"/><path d="M12 5.5 5.5 7M12 5.5 18.5 7"/><path d="m5.5 7-2.8 5.8a3.1 3.1 0 0 0 5.6 0z"/><path d="m18.5 7-2.8 5.8a3.1 3.1 0 0 0 5.6 0z"/>`,
  thermometer: `<path d="M14 14.9V4.5a2 2 0 0 0-4 0v10.4a4.2 4.2 0 1 0 4 0z"/><path d="M12 10v6.5"/>`,
  hourglass: `<path d="M6 3h12M6 21h12"/><path d="M7.5 3v2.8c0 2.6 4.5 3.6 4.5 6.2s-4.5 3.6-4.5 6.2V21"/><path d="M16.5 3v2.8c0 2.6-4.5 3.6-4.5 6.2s4.5 3.6 4.5 6.2V21"/>`,
  gauge: `<path d="M5.3 18.5a9 9 0 1 1 13.4 0"/><path d="m12 14 3.8-5.5"/><circle cx="12" cy="14" r="1.5"/>`,
  square: `<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 9.5h5.5V4M20 14.5h-5.5V20"/>`,
  beaker: `<path d="M6 3h12"/><path d="M7.5 3v5.2L4.6 16.6A2.8 2.8 0 0 0 7.2 20.5h9.6a2.8 2.8 0 0 0 2.6-3.9L16.5 8.2V3"/><path d="M6.4 13.5h11.2"/>`,
  lock: `<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/><circle cx="12" cy="16" r="1.3"/>`,
  shuffle: `<path d="M2.5 18h1.6c1.3 0 2.5-.6 3.3-1.7l5.8-8.1c.8-1.1 2-1.7 3.3-1.7h4"/><path d="m17.5 2.5 3.5 4-3.5 4"/><path d="M2.5 6.5h1.6c1.5 0 2.9.7 3.8 1.9"/><path d="M17.5 15.5h-2.6c-1.3 0-2.5-.6-3.3-1.7l-.6-.9"/><path d="m17.5 15.5 3.5 3.5-3.5 3.5" transform="translate(0,-1.5)"/>`,
  crop: `<path d="M6.5 2v13.5a2 2 0 0 0 2 2H22"/><path d="M18 22V8.5a2 2 0 0 0-2-2H2"/>`,
  swap: `<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>`,
  info: `<circle cx="12" cy="12" r="9"/><path d="M12 8h.01"/><path d="M12 11.5V16"/>`,
  contrast: `<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"/>`,
  palette: `<path d="M12 3a9 9 0 0 0 0 18c1.4 0 2.1-.8 2.1-1.8 0-.9-.7-1.4-.7-2.2 0-1 .8-1.8 2-1.8h1.6a4.5 4.5 0 0 0 4.5-4.5C21.5 6.4 17.3 3 12 3z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7.3" r="1.2"/><circle cx="14.6" cy="7" r="1.2"/>`,
  robot: `<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M12 8V4.5M8.5 4.5h7"/><path d="M9 13h.01M15 13h.01"/><path d="M9.5 16.8h5"/>`,
  sitemap: `<rect x="9" y="2.5" width="6" height="5" rx="1"/><rect x="2.5" y="16.5" width="6" height="5" rx="1"/><rect x="15.5" y="16.5" width="6" height="5" rx="1"/><path d="M12 7.5v4.5"/><path d="M5.5 16.5V14a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v2.5"/><path d="M12 12v2"/>`,
  share: `<circle cx="6" cy="12" r="2.6"/><circle cx="17.5" cy="5.5" r="2.6"/><circle cx="17.5" cy="18.5" r="2.6"/><path d="m8.4 10.7 6.8-3.9M8.4 13.3l6.8 3.9"/>`,
  chart: `<path d="M3.5 21h17"/><rect x="5" y="11" width="3.6" height="7"/><rect x="10.2" y="5" width="3.6" height="13"/><rect x="15.4" y="14" width="3.6" height="4"/>`,
  divide: `<circle cx="12" cy="5.5" r="1.4"/><circle cx="12" cy="18.5" r="1.4"/><path d="M5 12h14"/>`,
  table: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9.5 4v16M15.5 4v16"/>`,
  brackets: `<path d="M9 4H6.5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2H9"/><path d="M15 4h2.5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H15"/><path d="M10.2 12h.01M13.8 12h.01"/>`,
  layers: `<path d="m12 2.5 9.5 5-9.5 5-9.5-5z"/><path d="m2.5 13 9.5 5 9.5-5"/><path d="m2.5 17.5 9.5 5 9.5-5"/>`,
  scissors: `<circle cx="6" cy="6" r="2.6"/><circle cx="6" cy="18" r="2.6"/><path d="M20 4 8.2 15.8M8.2 8.2 20 20"/>`,
  check: `<path d="m5 12.5 4.5 4.5L19 7.5"/>`,
  copy: `<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>`,
  download: `<path d="M12 3v11"/><path d="m7 9.5 5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>`,
  upload: `<path d="M12 14V3"/><path d="m7 8 5-5 5 5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>`,
  sun: `<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>`,
  moon: `<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/>`,
  menu: `<path d="M4 7h16M4 12h16M4 17h16"/>`,
  x: `<path d="m6 6 12 12M18 6 6 18"/>`,
  zap: `<path d="M13 2.5 4.5 13.5H10L9.5 21.5 18.5 10.5H13z"/>`,
  'arrow-right': `<path d="M4 12h16"/><path d="m13 5 7 7-7 7"/>`,
  'arrow-up': `<path d="M12 20V4"/><path d="m5 11 7-7 7 7"/>`,
  'arrow-left': `<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>`,
  'volume': `<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>`,
  'film': `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>`,
  'wave': `<path d="M2 12h2l2-7 3 14 3-14 3 14 2-7h4"/>`,
  'arrow-down': `<path d="M12 4v16"/><path d="m19 13-7 7-7-7"/>`,
  trash: `<path d="M4 7h16"/><path d="M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2"/><path d="M6.5 7 7.4 19a2 2 0 0 0 2 1.9h5.2a2 2 0 0 0 2-1.9L17.5 7"/><path d="M10 11v6M14 11v6"/>`,
  refresh: `<path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 5v6h-6"/>`,
  eye: `<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>`,
  search: `<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.6-4.6"/>`,
  plus: `<path d="M12 5v14M5 12h14"/>`,
  folder: `<path d="M3 7a2 2 0 0 1 2-2h4l2.3 2.5H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>`,
  settings: `<circle cx="12" cy="12" r="3.2"/><path d="M19 12a7 7 0 0 0-.15-1.4l2-1.55-2-3.46-2.35.95a7 7 0 0 0-2.4-1.4L13.7 2.5h-3.4l-.4 2.64a7 7 0 0 0-2.4 1.4l-2.35-.95-2 3.46 2 1.55A7 7 0 0 0 5 12"/>`,
  qr: `<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M6.5 6.5h.01M17.5 6.5h.01M6.5 17.5h.01"/><path d="M14 14h3v3h-3zM21 14v3M14 21h3M20 20h.01M17.5 17.5H21V21h-3.5z"/>`,
  star: `<path d="M12 2.5l3.04 6.15 6.79.99-4.91 4.79 1.16 6.76L12 18.02l-6.08 3.17 1.16-6.76L2.17 9.64l6.79-.99z"/>`,
  morse: `<path d="M3 8h.01M7.5 8h.01M12 8h.01M17 8h4M3 16h4M11 16h6M20.5 16h.01"/>`,
  terminal: `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3"/><path d="M13 15h4"/>`,
  play: `<polygon points="6 4 20 12 6 20 6 4"/>`,
  stop: `<rect x="6" y="6" width="12" height="12" rx="1.5"/>`,
};

/** Return a standalone <svg> string for an icon name (aria-hidden by default). */
export function icon(name, cls = '') {
  const body = icons[name] || icons.grid;
  const c = cls ? ` class="${cls}"` : '';
  return `<svg ${S} viewBox="0 0 24 24" width="20" height="20"${c} aria-hidden="true" focusable="false">${body}</svg>`;
}

/**
 * Sprite reference for build-time HTML. Emits a tiny <use> pointing at a
 * <symbol> in /assets/icons/sprite.svg (generated by scripts/build.mjs) —
 * instead of pasting the same path data into every card. The homepage
 * repeated icons ~125 times (37 KB of 65 KB HTML); now each path ships
 * once, in a file browsers cache across every page. Stroke styling lives
 * in CSS (.ic) and the <symbol> carries the viewBox, so each reference
 * is ~110 bytes instead of ~330.
 */
export function iconRef(name, cls = '') {
  const id = icons[name] ? name : 'grid';
  return `<svg class="ic${cls ? ` ${cls}` : ''}" width="20" height="20" aria-hidden="true"><use href="/assets/icons/sprite.svg#i-${id}"/></svg>`;
}

/** Brand mark — rounded square with an "i" glyph + tool tick. */
export function brandMark(cls = '') {
  const c = cls ? ` class="${cls}"` : '';
  return `<svg${c} viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" focusable="false"><rect width="32" height="32" rx="8" fill="var(--primary)"/><path d="M11 12.6h4.2V23H11z" fill="#fff"/><circle cx="13.1" cy="8.9" r="2.4" fill="#fff"/><path d="m19 14.5 2.4 2.4 4.4-4.8" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
