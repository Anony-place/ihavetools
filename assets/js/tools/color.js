// =============================================================================
// iHaveTools — Color tools: color-picker, hex-rgb-converter,
// color-contrast-checker, palette-generator
// =============================================================================
import { h, field, input, select, segControl, btn, actionsRow, resultPanel, statusLine, statsGrid, table, toast, copyText, downloadBlob, mountTool } from '../ui.js';

/* ═══════════════════════════ Color engine ═══════════════════════════ */
export function clampByte(v) { return Math.max(0, Math.min(255, Math.round(v))); }

export function hexToRgb(hex) {
  let s = String(hex).trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(s)) s = [...s].map((c) => c + c).join('');
  else if (/^[0-9a-fA-F]{4}$/.test(s)) s = [...s].map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(s)) throw new Error(`“${hex}” is not a valid HEX color. Use 3, 4, 6 or 8 hex digits, like #4f46e5 or 46e.`);
  return { r: parseInt(s.slice(0, 2), 16), g: parseInt(s.slice(2, 4), 16), b: parseInt(s.slice(4, 6), 16), a: s.length === 8 ? parseInt(s.slice(6, 8), 16) / 255 : 1 };
}
export function rgbToHex({ r, g, b, a = 1 }) {
  const px = (v) => clampByte(v).toString(16).padStart(2, '0');
  return `#${px(r)}${px(g)}${px(b)}${a < 1 ? px(a * 255) : ''}`;
}
export function rgbToHsl({ r, g, b, a = 1 }) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let hue = 0, sat = 0;
  if (max !== min) {
    const d = max - min;
    sat = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) hue = ((g - b) / d + (g < b ? 6 : 0));
    else if (max === g) hue = (b - r) / d + 2;
    else hue = (r - g) / d + 4;
    hue *= 60;
  }
  return { h: Math.round(hue), s: Math.round(sat * 100), l: Math.round(l * 100), a };
}
export function hslToRgb({ h: hue, s, l, a = 1 }) {
  if (!(hue >= 0 && hue <= 360) || !(s >= 0 && s <= 100) || !(l >= 0 && l <= 100)) throw new Error('HSL values must be H: 0–360, S: 0–100%, L: 0–100%.');
  const sn = s / 100, ln = l / 100;
  const k = (n) => (n + hue / 30) % 12;
  const aa = sn * Math.min(ln, 1 - ln);
  const f = (n) => ln - aa * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return { r: clampByte(f(0) * 255), g: clampByte(f(8) * 255), b: clampByte(f(4) * 255), a };
}
export function parseColor(text) {
  let s = String(text).trim();
  if (!s) throw new Error('Enter a color first.');
  if (s.startsWith('#') || /^[0-9a-fA-F]{3,8}$/.test(s)) return hexToRgb(s);
  if (/^[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+$/.test(s)) s = `rgb(${s})`;
  const rgbM = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[,/]\s*([\d.%]+)\s*)?\)$/i.exec(s);
  if (rgbM) {
    const rgb = { r: Number(rgbM[1]), g: Number(rgbM[2]), b: Number(rgbM[3]), a: 1 };
    if (rgbM[4]) rgb.a = rgbM[4].endsWith('%') ? Number(rgbM[4].slice(0, -1)) / 100 : Number(rgbM[4]);
    if ([rgb.r, rgb.g, rgb.b].some((v) => !Number.isFinite(v) || v > 255 || v < 0)) throw new Error('RGB channels must be between 0 and 255.');
    if (rgb.a != null && (!Number.isFinite(rgb.a) || rgb.a < 0 || rgb.a > 1)) throw new Error('Alpha must be between 0 and 1.');
    rgb.r = clampByte(rgb.r); rgb.g = clampByte(rgb.g); rgb.b = clampByte(rgb.b);
    return rgb;
  }
  const hslM = /^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%\s*(?:[,/]\s*([\d.%]+)\s*)?\)$/i.exec(s);
  if (hslM) {
    const a = hslM[4] ? (hslM[4].endsWith('%') ? Number(hslM[4].slice(0, -1)) / 100 : Number(hslM[4])) : 1;
    if (!Number.isFinite(a) || a < 0 || a > 1) throw new Error('Alpha must be between 0 and 1.');
    return hslToRgb({ h: Number(hslM[1]), s: Number(hslM[2]), l: Number(hslM[3]), a });
  }
  throw new Error(`“${s}” is not a color format this tool understands. Try #4f46e5, rgb(79,70,229) or hsl(243,75%,59%).`);
}
export function luminance({ r, g, b }) {
  const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
export function contrastRatio(rgb1, rgb2) {
  if ((rgb1.a ?? 1) !== 1 || (rgb2.a ?? 1) !== 1) throw new Error('Contrast requires opaque colors. Composite transparent colors against their actual backgrounds first.');
  const l1 = luminance(rgb1), l2 = luminance(rgb2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
export function harmony(rgb, type) {
  const hsl = rgbToHsl(rgb);
  const rots = { complementary: [0, 180], analogous: [0, -30, 30], triadic: [0, 120, 240], split: [0, 150, 210], tetradic: [0, 90, 180, 270], mono: [0, 0, 0, 0, 0] };
  const shades = { mono: [-25, -12, 0, 12, 25] };
  return (rots[type] || [0]).map((rot, i) => {
    if ((type === 'mono' && i === 2) || (type !== 'mono' && i === 0)) return { ...rgb };
    const mod = { h: (hsl.h + rot + 360) % 360, s: hsl.s, l: Math.max(0, Math.min(100, hsl.l + ((shades[type] || [0])[i] || 0))) };
    return hslToRgb(mod);
  });
}

export function paletteCss(name, colors = []) {
  const slug = String(name || 'palette').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'palette';
  return [
    ':root {',
    ...colors.map((color, i) => `  --${slug}-${i + 1}: ${rgbToHex(color).slice(0, 7)};`),
    '}',
  ].join('\n');
}

export function buildGradientCss({ type = 'linear', angle = 135, radialPos = 'center', stops = [] } = {}) {
  if (!['linear', 'radial', 'conic'].includes(type)) throw new Error('Gradient type must be linear, radial, or conic.');
  if (!Array.isArray(stops) || stops.length < 2) throw new Error('Add at least two color stops.');
  if (!['center','top left','top right','bottom left','bottom right'].includes(radialPos)) throw new Error('Choose a supported gradient origin.');
  const deg = Number(angle);
  if (!Number.isFinite(deg) || deg < 0 || deg > 360) throw new Error('Angle must be between 0 and 360 degrees.');
  const normalized = stops.map((s) => {
    const rgb = hexToRgb(s.color);
    if ((rgb.a ?? 1) !== 1) throw new Error('Gradient stops must be opaque HEX colors.');
    const hex = rgbToHex(rgb).toLowerCase();
    const rawPos = Number(s.pos);
    if (s.pos === '' || !Number.isFinite(rawPos) || rawPos < 0 || rawPos > 100) throw new Error('Stop position must be between 0% and 100%.');
    const pos = Math.round(rawPos);
    return { hex, pos };
  }).sort((a, b) => a.pos - b.pos);
  const stopList = normalized.map((s) => `${s.hex} ${s.pos}%`).join(', ');
  let fn;
  if (type === 'linear') fn = `linear-gradient(${Math.round(deg)}deg, ${stopList})`;
  else if (type === 'radial') fn = `radial-gradient(circle at ${radialPos || 'center'}, ${stopList})`;
  else fn = `conic-gradient(from ${Math.round(deg)}deg at ${radialPos || 'center'}, ${stopList})`;
  return {
    value: fn,
    css: `background: ${normalized[0].hex};\nbackground: ${fn};`,
    stops: normalized,
  };
}

/* ═══════════════════════════ UI definitions ═══════════════════════════ */
function swatchButton(rgb, onPick) {
  const hex = rgbToHex(rgb).slice(0, 7);
  const hsl = rgbToHsl(rgb);
  return h('button', { type: 'button', class: 'swatch', onclick: () => onPick(hex), 'aria-label': `Copy ${hex}` },
    h('div', { class: 'sw-color', style: `background:${hex}` }),
    h('div', { class: 'sw-info' },
      h('span', { class: 'sw-hex', text: hex }),
      h('span', { class: 'sw-rgb', text: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})` }),
      h('span', { class: 'sw-rgb', text: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)` })));
}

const defs = {
  'color-picker'(root) {
    const color = input({ type: 'color', value: '#4f46e5' });
    const hexIn = input({ type: 'text', class: 'input mono', value: '#4f46e5', placeholder: '#4f46e5' });
    const grid = statsGrid();
    const status = statusLine('');
    const scales = h('div', {});
    let current = hexToRgb('#4f46e5');
    let revision = 0;
    window.addEventListener('pagehide', () => { revision++; });
    const eyedropperBtn = ('EyeDropper' in window)
      ? btn({ label: 'Pick from screen', variant: 'secondary', icon: 'eye', onClick: async () => {
          const token = ++revision;
          try {
            const ed = new window.EyeDropper();
            const res = await ed.open();
            if (token !== revision) return;
            setColor(res.sRGBHex);
            status.set('Color captured from screen ✓', 'success');
          } catch { if (token === revision) status.set('Screen picking was cancelled.', 'info'); }
        } })
      : null;
    const setColor = (rgbOrHex, syncText = true) => {
      try {
        const next = typeof rgbOrHex === 'string' ? hexToRgb(rgbOrHex) : rgbOrHex;
        if ((next.a ?? 1) !== 1) throw new Error('Color picker supports opaque colors only.');
        current = next;
        const hex = rgbToHex(current).slice(0, 7);
        const hsl = rgbToHsl(current);
        color.value = hex;
        if (syncText) hexIn.value = hex;
        grid.set([
          { label: 'HEX', value: hex.toUpperCase(), kind: 'good' },
          { label: 'RGB', value: `${current.r}, ${current.g}, ${current.b}` },
          { label: 'HSL', value: `${hsl.h}, ${hsl.s}%, ${hsl.l}%` },
          { label: 'CSS rgb()', value: `rgb(${current.r} ${current.g} ${current.b})` },
        ]);
        status.set('', 'info');
        scales.replaceChildren(
          h('h3', { text: 'Tints and shades', style: 'margin:20px 0 10px' }),
          h('div', { class: 'swatch-row' },
            [-60, -45, -30, -15, 0, 15, 30, 45, 60].map((d) => {
              const mod = hslToRgb({ h: hsl.h, s: hsl.s, l: Math.max(4, Math.min(96, hsl.l + d)) });
              return swatchButton(mod, async (hx) => { (await copyText(hx)) ? toast(`${hx} copied`, 'success') : toast('Copy failed', 'error'); });
            })));
      } catch (e) { grid.replaceChildren(); scales.replaceChildren(); status.set(e.message, 'error'); }
    };
    color.addEventListener('input', () => { revision++; setColor(color.value); status.set('', 'info'); });
    hexIn.addEventListener('input', () => { revision++; setColor(hexIn.value, false); });
    root.append(
      h('div', { class: 'field-row', style: 'align-items:end' },
        field({ label: 'Pick a color', control: color }),
        field({ label: '…or type HEX', control: hexIn }),
        eyedropperBtn ? field({ label: 'Screen', control: eyedropperBtn }) : h('div')),
      !eyedropperBtn ? h('p', { class: 'hint', text: 'Screen eyedropper needs Chrome/Edge 95+ or another browser supporting the EyeDropper API.' }) : h('div'),
      grid, scales, status);
    setColor('#4f46e5');
  },

  'hex-rgb-converter'(root) {
    const hex = input({ type: 'text', class: 'input mono', value: '#4f46e5' });
    const rgb = input({ type: 'text', class: 'input mono', value: 'rgb(79, 70, 229)' });
    const hsl = input({ type: 'text', class: 'input mono', value: 'hsl(243, 75%, 59%)' });
    const preview = h('div', { style: 'height:72px;border-radius:12px;border:1px solid var(--border);margin-bottom:14px', role: 'img', 'aria-label': 'Color preview' });
    const status = statusLine('Edit any field — the others update live.');
    let current = null;
    const rgbText = (c) => (c.a ?? 1) === 1 ? `rgb(${c.r}, ${c.g}, ${c.b})` : `rgb(${c.r} ${c.g} ${c.b} / ${c.a})`;
    const hslText = (c) => { const hh = rgbToHsl(c); return (c.a ?? 1) === 1 ? `hsl(${hh.h}, ${hh.s}%, ${hh.l}%)` : `hsl(${hh.h} ${hh.s}% ${hh.l}% / ${c.a})`; };
    const copyBtn = btn({ label: 'Copy all formats', variant: 'secondary', icon: 'copy', onClick: async () => {
      if (!current) return;
      (await copyText(`${rgbToHex(current)}\n${rgbText(current)}\n${hslText(current)}`)) ? toast('All formats copied', 'success') : toast('Copy failed', 'error');
    } });
    const update = (source) => {
      try {
        const c = parseColor({ hex: hex.value, rgb: rgb.value, hsl: hsl.value }[source]);
        current = c;
        if (source !== 'hex') hex.value = rgbToHex(c);
        if (source !== 'rgb') rgb.value = rgbText(c);
        if (source !== 'hsl') hsl.value = hslText(c);
        preview.style.background = `rgba(${c.r}, ${c.g}, ${c.b}, ${c.a ?? 1})`;
        copyBtn.disabled = false;
        status.set('Converted ✓ — RGB/HSL channels and HEX alpha are rounded; formats may not round-trip exactly.', 'success');
      } catch (e) {
        current = null;
        if (source !== 'hex') hex.value = '';
        if (source !== 'rgb') rgb.value = '';
        if (source !== 'hsl') hsl.value = '';
        preview.style.background = '';
        copyBtn.disabled = true;
        status.set(e.message, 'error');
      }
    };
    [[hex, 'hex'], [rgb, 'rgb'], [hsl, 'hsl']].forEach(([el, name]) => el.addEventListener('input', () => update(name)));
    root.append(preview,
      field({ label: 'HEX', control: hex }),
      field({ label: 'RGB', control: rgb, hint: 'Accepts rgb(79, 70, 229) or 79, 70, 229' }),
      field({ label: 'HSL', control: hsl, hint: 'HSL channels are rounded to whole numbers; HEX alpha uses 8-bit precision. Supports a subset of CSS color syntax.' }),
      actionsRow(copyBtn), status);
    update('hex');
  },

  'color-contrast-checker'(root) {
    const fg = input({ type: 'color', value: '#1f2937' });
    const bg = input({ type: 'color', value: '#ffffff' });
    const fgHex = input({ type: 'text', class: 'input mono', value: '#1f2937' });
    const bgHex = input({ type: 'text', class: 'input mono', value: '#ffffff' });
    const grid = statsGrid();
    const status = statusLine('');
    const sample = h('div', { style: 'padding:22px;border-radius:12px;border:1px solid var(--border);margin-bottom:14px' });
    const render = () => {
      try {
        const f = hexToRgb(fgHex.value); const b = hexToRgb(bgHex.value);
        const ratio = contrastRatio(f, b);
        fg.value = rgbToHex(f).slice(0, 7); bg.value = rgbToHex(b).slice(0, 7);
        const rows = [
          ['Normal text (AA)', ratio >= 4.5], ['Normal text (AAA)', ratio >= 7],
          ['Large text ≥24px (AA)', ratio >= 3], ['Large text (AAA)', ratio >= 4.5],
          ['UI components / graphics (AA)', ratio >= 3],
        ];
        grid.set([
          { label: 'Contrast ratio', value: `${ratio.toFixed(2)}:1`, kind: ratio >= 4.5 ? 'good' : ratio >= 3 ? 'warn' : 'bad' },
          { label: 'WCAG AA', value: ratio >= 4.5 ? 'Pass' : ratio >= 3 ? 'Large text only' : 'Fail', kind: ratio >= 4.5 ? 'good' : ratio >= 3 ? 'warn' : 'bad' },
          { label: 'WCAG AAA', value: ratio >= 7 ? 'Pass' : ratio >= 4.5 ? 'Large text only' : 'Fail', kind: ratio >= 7 ? 'good' : ratio >= 4.5 ? 'warn' : 'bad' },
        ]);
        sample.style.background = rgbToHex(b).slice(0, 7);
        sample.replaceChildren(
          h('p', { style: `color:${rgbToHex(f).slice(0, 7)};font-size:1.05rem;margin:0 0 8px`, text: 'Normal text sample — The quick brown fox jumps over the lazy dog.' }),
          h('p', { style: `color:${rgbToHex(f).slice(0, 7)};font-size:.75rem;margin:0 0 12px`, text: 'Small text sample at 12px, often used for captions.' }),
          h('p', { style: `color:${rgbToHex(f).slice(0, 7)};font-size:1.6rem;font-weight:700;margin:0`, text: 'Large bold text 25px' }));
        status.set(`Passes ${rows.filter(([, ok]) => ok).length} of ${rows.length} WCAG thresholds. Display ratio is rounded; pass/fail uses the unrounded ratio.`, ratio >= 4.5 ? 'success' : 'warning');
      } catch (e) { grid.replaceChildren(); sample.replaceChildren(); sample.style.background = ''; status.set(e.message, 'error'); }
    };
    [[fg, fgHex], [bg, bgHex]].forEach(([c, x]) => {
      c.addEventListener('input', () => { x.value = c.value; render(); });
      x.addEventListener('input', render);
    });
    root.append(
      sample,
      h('div', { class: 'field-row', style: 'align-items:end' },
        field({ label: 'Text color', control: fg }), field({ label: 'HEX', control: fgHex }),
        field({ label: 'Background', control: bg }), field({ label: 'HEX', control: bgHex }),
        field({ label: ' ', control: btn({ label: 'Swap', variant: 'secondary', onClick: () => { [fgHex.value, bgHex.value] = [bgHex.value, fgHex.value]; render(); } }) })),
      grid, status,
      h('p', { class: 'hint', text: 'WCAG 2.1 requires 4.5:1 for normal text and 3:1 for large text (≥24px or ≥19px bold) at level AA; 7:1 and 4.5:1 at level AAA.' }));
    render();
  },

  'palette-generator'(root) {
    const base = input({ type: 'color', value: '#4f46e5' });
    const status = statusLine('Harmonies regenerate as you change the base color.');
    const out = h('div', {});
    const copy = async (text, message) => { (await copyText(text)) ? toast(message, 'success') : toast('Copy failed', 'error'); };
    const render = () => {
      const rgb = hexToRgb(base.value);
      const TYPES = [
        ['complementary', 'Complementary'], ['analogous', 'Analogous'], ['triadic', 'Triadic'],
        ['split', 'Split-complementary'], ['tetradic', 'Tetradic'], ['mono', 'Monochromatic'],
      ];
      out.replaceChildren(...TYPES.map(([type, label]) => {
        const colors = harmony(rgb, type);
        return h('section', { style: 'margin-bottom:20px' },
          h('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:8px' },
            h('h3', { text: label, style: 'margin:0' }),
            h('span', { style: 'display:inline-flex;gap:8px;flex-wrap:wrap' },
              btn({ label: 'Copy HEX list', variant: 'ghost', icon: 'copy', onClick: () => copy(colors.map((c) => rgbToHex(c).slice(0, 7)).join(', '), `${label} HEX list copied`) }),
              btn({ label: 'Copy CSS variables', variant: 'ghost', icon: 'code', onClick: () => copy(paletteCss(label, colors), `${label} CSS variables copied`) }))),
          h('div', { class: 'swatch-row' },
            colors.map((c) => swatchButton(c, (hx) => copy(hx, `${hx} copied`)))));
      }));
    };
    const randomBase = () => {
      const color = hslToRgb({
        h: Math.floor(Math.random() * 360),
        s: Math.round(45 + Math.random() * 45),
        l: Math.round(35 + Math.random() * 30),
      });
      base.value = rgbToHex(color).slice(0, 7);
      render();
      status.set(`Random base color: ${base.value.toUpperCase()}`, 'success');
    };
    base.addEventListener('input', () => { render(); status.set('Harmonies regenerated for the selected base color.', 'info'); });
    root.append(
      h('div', { class: 'field-row', style: 'align-items:end' },
        field({ label: 'Base color', control: base }),
        field({ label: 'Inspiration', control: btn({ label: 'Random color', variant: 'secondary', icon: 'shuffle', onClick: randomBase }) })),
      out, status,
      h('p', { class: 'hint', text: 'Click any swatch to copy one color, or copy a whole harmony as a HEX list or CSS variables.' }));
    render();
  },

  'css-gradient-generator'(root) {
    const PRESETS = [
      { name: 'Indigo Sky', type: 'linear', angle: 135, stops: [{ color: '#4f46e5', pos: 0 }, { color: '#06b6d4', pos: 100 }] },
      { name: 'Sunset', type: 'linear', angle: 120, stops: [{ color: '#f97316', pos: 0 }, { color: '#ec4899', pos: 52 }, { color: '#8b5cf6', pos: 100 }] },
      { name: 'Emerald Mint', type: 'linear', angle: 135, stops: [{ color: '#059669', pos: 0 }, { color: '#34d399', pos: 55 }, { color: '#a7f3d0', pos: 100 }] },
      { name: 'Midnight', type: 'linear', angle: 145, stops: [{ color: '#0f172a', pos: 0 }, { color: '#1e1b4b', pos: 55 }, { color: '#4338ca', pos: 100 }] },
      { name: 'Warm Peach', type: 'linear', angle: 90, stops: [{ color: '#fb7185', pos: 0 }, { color: '#fdba74', pos: 100 }] },
      { name: 'Aurora Radial', type: 'radial', angle: 135, stops: [{ color: '#6366f1', pos: 0 }, { color: '#0ea5e9', pos: 50 }, { color: '#0f172a', pos: 100 }] },
      { name: 'Prism Conic', type: 'conic', angle: 45, stops: [{ color: '#4f46e5', pos: 0 }, { color: '#ec4899', pos: 33 }, { color: '#f59e0b', pos: 66 }, { color: '#4f46e5', pos: 100 }] },
    ];

    let state = {
      type: 'linear',
      angle: 135,
      radialPos: 'center',
      stops: [
        { color: '#4f46e5', pos: 0 },
        { color: '#06b6d4', pos: 100 },
      ],
    };

    let revision = 0;
    window.addEventListener('pagehide', () => { revision++; });
    const preview = h('div', { class: 'grad-preview', role: 'img', 'aria-label': 'Live CSS gradient preview' });
    const typeSeg = segControl({
      ariaLabel: 'Gradient type',
      options: [
        { v: 'linear', t: 'Linear' },
        { v: 'radial', t: 'Radial' },
        { v: 'conic', t: 'Conic' },
      ],
      value: 'linear',
      onChange: (v) => { state.type = v; syncControls(); render(); },
    });
    const angleRange = input({ type: 'range', min: '0', max: '360', step: '1', value: '135', 'aria-label': 'Gradient angle degrees' });
    const angleVal = h('span', { class: 'hint', text: '135°' });
    const angleWrap = field({ label: 'Angle', control: h('div', { style: 'display:flex;align-items:center;gap:10px' }, angleRange, angleVal) });
    const posSel = select({
      ariaLabel: 'Gradient focal position',
      options: [
        { v: 'center', t: 'Center' },
        { v: 'top left', t: 'Top left' },
        { v: 'top right', t: 'Top right' },
        { v: 'bottom left', t: 'Bottom left' },
        { v: 'bottom right', t: 'Bottom right' },
      ],
      value: 'center',
    });
    const posWrap = field({ label: 'Origin position', control: posSel });
    const exportSize = select({
      ariaLabel: 'PNG export resolution',
      options: [
        { v: '1920x1080', t: '1920 × 1080 (Full HD)' },
        { v: '1200x630', t: '1200 × 630 (Open Graph)' },
        { v: '1080x1080', t: '1080 × 1080 (Square)' },
        { v: '1080x1920', t: '1080 × 1920 (Story)' },
      ],
      value: '1920x1080',
    });
    const stopsWrap = h('div', { class: 'grad-stops' });
    const outPanel = resultPanel({
      label: 'Generated CSS',
      download: true,
      downloadName: 'gradient.css',
      downloadMime: 'text/css;charset=utf-8',
      placeholder: 'CSS gradient code will appear here.',
    });
    const status = statusLine('Adjust stops, angle or pick a preset — CSS updates live.');

    const syncControls = () => {
      angleWrap.hidden = state.type === 'radial';
      posWrap.hidden = state.type === 'linear';
    };

    const renderStops = () => {
      stopsWrap.replaceChildren(...state.stops.map((s, idx) => {
        const picker = input({ type: 'color', value: s.color, 'aria-label': `Stop ${idx + 1} color picker` });
        const hexBox = input({ type: 'text', class: 'input mono', value: s.color, 'aria-label': `Stop ${idx + 1} HEX color` });
        const posRange = input({ type: 'range', min: '0', max: '100', step: '1', value: String(s.pos), 'aria-label': `Stop ${idx + 1} position percent` });
        const posText = h('span', { class: 'hint mono', text: `${s.pos}%` });
        picker.addEventListener('input', () => { s.color = picker.value; hexBox.value = picker.value; render(); });
        hexBox.addEventListener('input', () => {
          s.color = hexBox.value;
          try { const rgb = hexToRgb(s.color); if (rgb.a === 1) picker.value = rgbToHex(rgb); } catch { /* render reports invalid input */ }
          render();
        });
        posRange.addEventListener('input', () => { s.pos = Number(posRange.value); posText.textContent = `${s.pos}%`; render(); });
        const rmBtn = btn({
          label: 'Remove',
          variant: 'ghost',
          icon: 'x',
          disabled: state.stops.length <= 2,
          onClick: () => {
            if (state.stops.length <= 2) return;
            state.stops.splice(idx, 1);
            renderStops();
            render();
          },
        });
        return h('div', { class: 'grad-stop-row' }, picker, hexBox, posRange, posText, rmBtn);
      }));
    };

    const render = () => {
      revision++;
      try {
        const built = buildGradientCss(state);
        preview.style.background = built.value;
        outPanel.set(built.css);
        status.set(`Live ${state.type} gradient with ${built.stops.length} color stops ✓`, 'success');
      } catch (e) {
        preview.style.background = '';
        outPanel.placeholder('Enter valid opaque HEX colors to generate CSS.');
        status.set(e.message, 'error');
      }
    };

    const exportPng = () => {
      const token = ++revision;
      try {
        const built = buildGradientCss(state);
        const [w, ht] = exportSize.value.split('x').map(Number);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = ht;
        const ctx = c.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D is unavailable in this browser.');
        let grad;
        if (state.type === 'linear') {
          const rad = ((state.angle - 90) * Math.PI) / 180;
          const halfDiag = Math.abs(w * Math.cos(rad)) / 2 + Math.abs(ht * Math.sin(rad)) / 2;
          const cx = w / 2, cy = ht / 2;
          grad = ctx.createLinearGradient(
            cx - Math.cos(rad) * halfDiag, cy - Math.sin(rad) * halfDiag,
            cx + Math.cos(rad) * halfDiag, cy + Math.sin(rad) * halfDiag
          );
        } else if (state.type === 'radial') {
          const cx = state.radialPos.includes('left') ? 0 : state.radialPos.includes('right') ? w : w / 2;
          const cy = state.radialPos.includes('top') ? 0 : state.radialPos.includes('bottom') ? ht : ht / 2;
          const r = Math.hypot(Math.max(cx, w - cx), Math.max(cy, ht - cy));
          grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        } else if (typeof ctx.createConicGradient === 'function') {
          const cx = state.radialPos.includes('left') ? 0 : state.radialPos.includes('right') ? w : w / 2;
          const cy = state.radialPos.includes('top') ? 0 : state.radialPos.includes('bottom') ? ht : ht / 2;
          grad = ctx.createConicGradient(((state.angle - 90) * Math.PI) / 180, cx, cy);
        } else {
          throw new Error('Conic PNG export is not supported by this browser. Copy the generated CSS instead.');
        }
        for (const s of built.stops) grad.addColorStop(s.pos / 100, s.hex);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, ht);
        c.toBlob((blob) => {
          if (token !== revision) return;
          if (!blob) { status.set('Could not export PNG.', 'error'); return; }
          const filename = `gradient-${w}x${ht}.png`;
          if (!downloadBlob(blob, filename)) { status.set('PNG download could not start.', 'error'); return; }
          status.set(`Download requested: ${filename}`, 'success');
        }, 'image/png');
      } catch (e) {
        status.set(e.message, 'error');
      }
    };

    const randomize = () => {
      const h1 = Math.floor(Math.random() * 360);
      const h2 = (h1 + 45 + Math.floor(Math.random() * 140)) % 360;
      const c1 = rgbToHex(hslToRgb({ h: h1, s: 75, l: 55 })).slice(0, 7);
      const c2 = rgbToHex(hslToRgb({ h: h2, s: 78, l: 52 })).slice(0, 7);
      state.angle = Math.floor(Math.random() * 360);
      angleRange.value = String(state.angle);
      angleVal.textContent = `${state.angle}°`;
      state.stops = [{ color: c1, pos: 0 }, { color: c2, pos: 100 }];
      renderStops();
      render();
    };

    angleRange.addEventListener('input', () => {
      state.angle = Number(angleRange.value);
      angleVal.textContent = `${state.angle}°`;
      render();
    });
    posSel.addEventListener('change', () => { state.radialPos = posSel.value; render(); });

    const presetsBar = h('div', { class: 'grad-presets', role: 'group', 'aria-label': 'Gradient presets' },
      ...PRESETS.map((p) => {
        const previewCss = buildGradientCss({ type: p.type, angle: p.angle, stops: p.stops }).value;
        return h('button', {
          type: 'button',
          class: 'grad-preset',
          onclick: () => {
            state = { type: p.type, angle: p.angle, radialPos: 'center', stops: p.stops.map((x) => ({ ...x })) };
            typeSeg.setValue(p.type);
            angleRange.value = String(p.angle);
            angleVal.textContent = `${p.angle}°`;
            posSel.value = 'center';
            syncControls();
            renderStops();
            render();
          },
        }, h('span', { class: 'grad-preset-dot', style: `background:${previewCss}`, 'aria-hidden': 'true' }), p.name);
      })
    );

    root.append(
      preview,
      field({ label: 'Presets', control: presetsBar }),
      h('div', { class: 'field-row', style: 'align-items:end' },
        field({ label: 'Type', control: typeSeg }),
        angleWrap,
        posWrap),
      field({ label: 'Color stops', control: stopsWrap }),
      actionsRow(
        btn({
          label: 'Add color stop',
          variant: 'secondary',
          onClick: () => {
            if (state.stops.length >= 6) { toast('Up to 6 stops supported.', 'info'); return; }
            state.stops.push({ color: '#ec4899', pos: 50 });
            renderStops();
            render();
          },
        }),
        btn({ label: 'Randomize', variant: 'secondary', icon: 'shuffle', onClick: randomize }),
        btn({ label: 'Download PNG', icon: 'download', onClick: exportPng })
      ),
      field({ label: 'PNG export size', control: exportSize }),
      outPanel.panel,
      status
    );
    syncControls();
    renderStops();
    render();
  },
};

export function mount(id) { mountTool(id, defs); }
export const __test = { hexToRgb, rgbToHex, rgbToHsl, hslToRgb, parseColor, luminance, contrastRatio, harmony, paletteCss, buildGradientCss };
