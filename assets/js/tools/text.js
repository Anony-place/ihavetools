// =============================================================================
// iHaveTools — Text tools engine + UIs
// word-counter, character-counter, line-counter, case-converter,
// remove-duplicate-lines, text-sorter, text-diff, slug-generator,
// lorem-ipsum-generator
// =============================================================================
import { h, field, input, textarea, select, switchChip, segControl, btn, actionsRow, resultPanel, statusLine, statsGrid, table, toast, copyText, privacyNote, mountTool, dropzone, readFile, downloadBlob } from '../ui.js';

/* ═══════════════════════════ Text statistics ═══════════════════════════ */
export function textStats(text) {
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/u).length : 0;
  const chars = [...text].length;
  const charsNoSpaces = [...text.replace(/\s/gu, '')].length;
  const sentences = text.split(/[.!?…]+[\s"')\]]*|$|$/u).map((s) => s.trim()).filter(Boolean).length;
  const lineParts = text ? text.split(/\r\n|\r|\n/) : [];
  // A paragraph is a run of nonblank lines, independent of line-ending style.
  let paragraphs = 0, inParagraph = false;
  for (const line of lineParts) {
    if (!line.trim()) inParagraph = false;
    else if (!inParagraph) { paragraphs++; inParagraph = true; }
  }
  const lines = lineParts.length;
  const nonEmptyLines = lineParts.filter((l) => l.trim()).length;
  const readingSeconds = Math.ceil((words / 200) * 60 / 5) * 5;
  const readingTime = words === 0 ? '0 sec' : readingSeconds < 60 ? `${readingSeconds} sec` : `${Math.floor(readingSeconds / 60)} min${readingSeconds % 60 ? ` ${readingSeconds % 60} sec` : ''}`;
  const longestLine = lineParts.reduce((m, l) => Math.max(m, [...l].length), 0);
  const letters = (text.match(/\p{L}/gu) || []).length;
  const digits = (text.match(/\p{N}/gu) || []).length;
  return { words, chars, charsNoSpaces, sentences, paragraphs, lines, nonEmptyLines, blankLines: lines - nonEmptyLines, longestLine, letters, digits, readingTime };
}

/** Time estimate rounded up to five seconds, based on an assumed pace. */
export function wordTime(words, wpm) {
  if (!Number.isSafeInteger(words) || words < 0 || !Number.isInteger(wpm) || wpm < 40 || wpm > 1000) throw new Error('Pace must be a whole number from 40 to 1,000 words per minute.');
  const seconds = Math.ceil(words * 60 / wpm / 5) * 5;
  return seconds < 60 ? `${seconds} sec` : `${Math.floor(seconds / 60)} min${seconds % 60 ? ` ${seconds % 60} sec` : ''}`;
}
export function wordGoal(words, min, max) {
  if (!Number.isSafeInteger(words) || words < 0 || ![min,max].every(n => n === null || (Number.isSafeInteger(n) && n >= 0 && n <= 1000000))) throw new Error('Goals must be whole numbers from 0 to 1,000,000.');
  if (min !== null && max !== null && min > max) throw new Error('Minimum goal cannot exceed maximum goal.');
  if (min !== null && words < min) return `${min - words} more ${min - words === 1 ? 'word' : 'words'} to minimum.`;
  if (max !== null && words > max) return `${words - max} ${words - max === 1 ? 'word' : 'words'} over maximum.`;
  if (min !== null || max !== null) return max !== null ? `Within goal. ${max - words} ${max - words === 1 ? 'word' : 'words'} until maximum.` : 'Minimum goal reached.';
  return '';
}

/* ═══════════════════════════ Case conversion ═══════════════════════════ */
function wordsOf(text) {
  return text
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_\-./\\]+/g, ' ')
    .split(/[^\p{L}\p{M}\p{N}']+/u)
    .filter(Boolean);
}
const cap = (w) => { const [first = '', ...rest] = w; return first.toUpperCase() + rest.join(''); };

export function convertCase(text, mode) {
  if (!text) return '';
  switch (mode) {
    case 'upper': return text.toUpperCase();
    case 'lower': return text.toLowerCase();
    case 'title': return text.toLowerCase().replace(/\p{L}[\p{L}\p{M}'’]*/gu, (w, off, s) => {
      const small = new Set(['a','an','and','as','at','but','by','for','if','in','nor','of','on','or','so','the','to','up','yet']);
      let i = off - 1;
      while (i >= 0 && /\s/u.test(s[i])) i--;
      const prev = i >= 0 ? s[i] : '';
      if (prev && small.has(w) && prev !== '.' && prev !== '!' && prev !== '?' && prev !== '…') return w;
      return cap(w);
    });
    case 'sentence': return text.toLowerCase().replace(/(^\s*|[.!?…]\s+|\n\s*)(\p{L})/gu, (m, p, c) => p + c.toUpperCase());
    case 'camel': return wordsOf(text).map((w, i) => i === 0 ? w.toLowerCase() : cap(w.toLowerCase())).join('');
    case 'pascal': return wordsOf(text).map((w) => cap(w.toLowerCase())).join('');
    case 'snake': return wordsOf(text).map((w) => w.toLowerCase()).join('_');
    case 'kebab': return wordsOf(text).map((w) => w.toLowerCase()).join('-');
    case 'constant': return wordsOf(text).map((w) => w.toUpperCase()).join('_');
    case 'alternating': return [...text].map((c, i) => i % 2 ? c.toUpperCase() : c.toLowerCase()).join('');
    case 'inverse': return [...text].map((c) => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join('');
    default: return text;
  }
}
export const CASE_MODES = [
  { v: 'upper', t: 'UPPER CASE' }, { v: 'lower', t: 'lower case' }, { v: 'title', t: 'Title Case' },
  { v: 'sentence', t: 'Sentence case' }, { v: 'camel', t: 'camelCase' }, { v: 'pascal', t: 'PascalCase' },
  { v: 'snake', t: 'snake_case' }, { v: 'kebab', t: 'kebab-case' }, { v: 'constant', t: 'CONSTANT_CASE' },
  { v: 'alternating', t: 'aLtErNaTiNg' }, { v: 'inverse', t: 'iNVERSE cASE' },
];

/* ═══════════════════════════ Line operations ═══════════════════════════ */
export function dedupeLines(text, { caseInsensitive = false, trim = false, normalize = false, keepEmpty = true, keep = 'first' } = {}) {
  if (!['first', 'last'].includes(keep)) throw new Error('Choose first or last occurrence.');
  const lines = text.split(/\r\n|\r|\n/);
  const seen = new Set();
  const out = [];
  if (keep === 'last') lines.reverse();
  for (const line of lines) {
    const key = trim ? line.trim() : line;
    const lowered = caseInsensitive ? key.toLowerCase() : key;
    const cmp = normalize ? lowered.normalize('NFC') : lowered;
    if (!key.trim()) { if (keepEmpty) out.push(line); continue; }
    if (seen.has(cmp)) continue;
    seen.add(cmp);
    out.push(line);
  }
  return keep === 'last' ? out.reverse() : out;
}

export function sortItems(items, { mode = 'alpha', direction = 'asc', caseInsensitive = true, unique = false, normalize = false, random = Math.random } = {}) {
  let lines = [...items];
  if (unique) {
    const seen = new Set();
    lines = lines.filter(line => {
      if (!line.trim()) return true;
      const lowered = caseInsensitive ? line.toLowerCase() : line;
      const key = normalize ? lowered.normalize('NFC') : lowered;
      if (seen.has(key)) return false;
      seen.add(key); return true;
    });
  }
  if (mode === 'shuffle') {
    for (let i = lines.length - 1; i > 0; i--) {
      const draw = random();
      if (!Number.isFinite(draw) || draw < 0 || draw >= 1) throw new Error('Random value must be in the range [0, 1).');
      const j = Math.floor(draw * (i + 1));
      [lines[i], lines[j]] = [lines[j], lines[i]];
    }
    return lines;
  }
  const coll = new Intl.Collator(undefined, { sensitivity: caseInsensitive ? 'accent' : 'variant', numeric: mode === 'natural' });
  // Cache keys once; JavaScript numbers are binary floating point, not exact decimals.
  const numericKeys = mode === 'numeric' ? new Map(lines.map(line => {
    const token = line.match(/[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/);
    const number = token ? Number(token[0]) : NaN;
    return [line, Number.isFinite(number) ? number : NaN];
  })) : null;
  const cmp = (a, b) => {
    let r = 0;
    if (mode === 'alpha') r = coll.compare(a, b);
    else if (mode === 'natural') r = coll.compare(a, b);
    else if (mode === 'numeric') {
      const na = numericKeys.get(a), nb = numericKeys.get(b);
      const va = Number.isFinite(na), vb = Number.isFinite(nb);
      r = va !== vb ? (va ? -1 : 1) : va ? (na < nb ? -1 : na > nb ? 1 : coll.compare(a, b)) : coll.compare(a, b);
    } else if (mode === 'length') r = [...a].length - [...b].length || coll.compare(a, b);
    return direction === 'desc' && mode !== 'shuffle' ? -r : r;
  };
  lines.sort(cmp);
  return lines;
}
export function sortLines(text, options = {}) {
  return sortItems(text.split(/\r\n|\r|\n/), options).join('\n');
}
export function sortDelimited(text, { inputSeparator = 'line', outputSeparator = 'line', trimItems = false, ...options } = {}) {
  const separators = { line: '\n', comma: ',', semicolon: ';' };
  if (!Object.hasOwn(separators, inputSeparator) || !Object.hasOwn(separators, outputSeparator)) throw new Error('Choose a supported separator.');
  validateListText(text);
  let items = inputSeparator === 'line' ? text.split(/\r\n|\r|\n/) : text.split(separators[inputSeparator]);
  if (items.length > 50000) throw new Error('Text exceeds 50,000 items.');
  if (trimItems) items = items.map(item => item.trim());
  const sorted = sortItems(items, options);
  return { text: sorted.join(separators[outputSeparator]), count: sorted.length };
}

// Keep synchronous list processing bounded on lower-powered devices.
function validateListText(text) {
  if (text.length > 1000000) throw new Error('Text exceeds 1,000,000 UTF-16 code units.');
  if (text.split(/\r\n|\r|\n/).length > 50000) throw new Error('Text exceeds 50,000 lines.');
}
function listFileImport(inp, status, invalidate, loadedMessage = 'File loaded locally. Run the tool to update results.') {
  const file = input({type:'file', accept:'.txt,.md,text/plain,text/markdown'});
  let revision = 0;
  inp.addEventListener('input', () => { revision++; });
  window.addEventListener('pagehide', () => { revision++; }, {once:true});
  file.addEventListener('input', e => e.stopPropagation());
  file.addEventListener('change', async e => {
    e.stopPropagation();
    const chosen = file.files?.[0]; file.value = ''; if (!chosen) return;
    const token = ++revision; invalidate();
    try {
      if (!/\.(txt|md)$/i.test(chosen.name) || chosen.size > 4000000) throw new Error('Choose a UTF-8 .txt or .md file up to 4,000,000 bytes.');
      status.set('Reading file locally…', 'info');
      const bytes = await readFile(chosen, 'buffer'); if (token !== revision) return;
      let text; try { text = new TextDecoder('utf-8', {fatal:true}).decode(bytes); } catch { throw new Error('File is not valid UTF-8.'); }
      validateListText(text); inp.value = text; invalidate(); status.set(loadedMessage, 'success');
    } catch (err) { if (token === revision) status.set(`${err.message || 'Could not read file.'} Existing text was kept.`, 'error'); }
  });
  return {file, cancel: () => { revision++; file.value = ''; }};
}

/* ═══════════════════════════ Diff (LCS) ═══════════════════════════ */
export function diffLines(aText, bText, { trim = false, caseInsensitive = false } = {}) {
  if (aText.length + bText.length > 500000) throw new Error('Texts exceed the combined 500,000-character diff limit.');
  const a = aText ? aText.split(/\r\n|\r|\n/) : [];
  const b = bText ? bText.split(/\r\n|\r|\n/) : [];
  const n = a.length, m = b.length;
  // Comparison keys are separate from the original lines shown in the report.
  const key = line => { const value = trim ? line.trim() : line; return caseInsensitive ? value.toLowerCase() : value; };
  const ak = a.map(key), bk = b.map(key);
  // Bound both dimensions and total cells, including the allocated border.
  if (n > 4000 || m > 4000 || (n + 1) * (m + 1) > 4e6) throw new Error('Diff limit: at most 4,000 lines per side and 4 million table cells. Split the texts into smaller pieces.');
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = ak[i] === bk[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ops = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (ak[i] === bk[j]) { ops.push({ type: 'same', line: a[i], ...(a[i] !== b[j] ? { matchedLine: b[j] } : {}), a: i + 1, b: j + 1 }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { ops.push({ type: 'del', line: a[i], a: i + 1 }); i++; }
    else { ops.push({ type: 'add', line: b[j], b: j + 1 }); j++; }
  }
  while (i < n) { ops.push({ type: 'del', line: a[i], a: ++i }); }
  while (j < m) { ops.push({ type: 'add', line: b[j], b: ++j }); }
  return ops;
}
export function diffSummary(ops) {
  const add = ops.filter((o) => o.type === 'add').length;
  const del = ops.filter((o) => o.type === 'del').length;
  const same = ops.filter((o) => o.type === 'same').length;
  return { add, del, same, unchanged: add === 0 && del === 0 };
}

/* ═══════════════════════════ Slug ═══════════════════════════ */
export function slugify(text, { separator = '-', lowercase = true, stripStopWords = false } = {}) {
  const STOP = new Set(['a','an','and','are','as','at','be','but','by','for','if','in','into','is','it','of','on','or','the','to','was','were','with']);
  // Strip marks only from Latin bases; marks are essential in many other scripts.
  let s = text.normalize('NFKD').replace(/(\p{Script=Latin})\p{M}+/gu, '$1');
  s = s.replace(/[ÆæØøÐðÞþß]/g, c => ({Æ:'AE',æ:'ae',Ø:'O',ø:'o',Ð:'D',ð:'d',Þ:'TH',þ:'th',ß:'ss'})[c]);
  let words = s.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
  if (stripStopWords) {
    words = words.filter((w, i) => !(STOP.has(w.toLowerCase()) && words.length > 2 && i > 0 && i < words.length - 1));
  }
  s = words.join(separator).normalize('NFC');
  return lowercase ? s.toLowerCase().normalize('NFC') : s;
}

/** Exact-string uniqueness within this batch only; reserve natural slugs before suffixing. */
export function batchSlugs(text, { separator = '-', lowercase = true, stripStopWords = false, unique = false } = {}) {
  if (!['-', '_'].includes(separator)) throw new Error('Invalid separator.');
  validateListText(text);
  const titles = text.split(/\r\n|\r|\n/).map((line, i) => ({line, number:i + 1})).filter(item => item.line.trim());
  if (!titles.length) throw new Error('Type a title first.');
  const base = titles.map(({line}) => slugify(line, {separator, lowercase, stripStopWords}));
  const invalid = base.findIndex(slug => !/[\p{L}\p{N}]/u.test(slug));
  if (invalid !== -1) throw new Error(`Title on line ${titles[invalid].number} has no letters or numbers. Edit it before generating.`);
  const reserved = new Set(base), used = new Set(), next = new Map(); let duplicates = 0;
  const slugs = base.map(slug => {
    if (!used.has(slug)) { used.add(slug); return slug; }
    duplicates++;
    if (!unique) return slug;
    let n = next.get(slug) || 2, candidate;
    do { candidate = `${slug}${separator}${n++}`; } while (reserved.has(candidate) || used.has(candidate));
    next.set(slug,n); used.add(candidate); return candidate;
  });
  return {slugs, duplicates};
}

/* ═══════════════════════════ Lorem ipsum ═══════════════════════════ */
const LOREM = ['lorem','ipsum','dolor','sit','amet','consectetur','adipiscing','elit','sed','do','eiusmod','tempor','incididunt','ut','labore','et','dolore','magna','aliqua','enim','ad','minim','veniam','quis','nostrud','exercitation','ullamco','laboris','nisi','aliquip','ex','ea','commodo','consequat','duis','aute','irure','in','reprehenderit','voluptate','velit','esse','cillum','eu','fugiat','nulla','pariatur','excepteur','sint','occaecat','cupidatat','non','proident','sunt','culpa','qui','officia','deserunt','mollit','anim','id','est','laborum'];
export function lorem({ unit = 'paragraphs', count = 3, classic = true } = {}) {
  const rand = (n) => Math.floor(Math.random() * n);
  const pick = (arr) => arr[rand(arr.length)];
  const sentence = (startClassic) => {
    const len = 8 + rand(10);
    const words = [];
    for (let k = 0; k < len; k++) words.push(pick(LOREM));
    let s = words.join(' ');
    if (startClassic && classic) s = 'Lorem ipsum dolor sit amet, ' + s;
    s = s.charAt(0).toUpperCase() + s.slice(1);
    s = s.replace(/,/g, (m, off) => (off > 20 && off < s.length - 12 && Math.random() < 0.18 ? ', ' : m));
    return s.replace(/\s+,/g, ',') + '.';
  };
  const paragraph = (first) => {
    const count = 3 + rand(3);
    return Array.from({ length: count }, (_, k) => sentence(first && k === 0)).join(' ');
  };
  if (unit === 'words') {
    const words = Array.from({ length: count }, () => pick(LOREM));
    return (classic ? ['Lorem', 'ipsum', 'dolor', 'sit', 'amet'].slice(0, count).concat(words.slice(5)) : words).join(' ');
  }
  if (unit === 'sentences') return Array.from({ length: count }, (_, k) => sentence(k === 0)).join(' ');
  return Array.from({ length: count }, (_, k) => paragraph(k === 0)).join('\n\n');
}

/* ═══════════════════════════ Morse code (ITU) ═══════════════════════════ */
const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....',
  '6': '-....', '7': '--...', '8': '---..', '9': '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.',
  '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-...-',
  '+': '.-.-.', '-': '-....-', '_': '..--.-', '"': '.-..-.', '$': '...-..-', '@': '.--.-.',
};
const MORSE_REV = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));
export function textToMorse(text) {
  const words = String(text).toUpperCase().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  return words.map((w) => [...w].map((ch) => {
    const code = MORSE[ch];
    if (!code) throw new Error(`No Morse code exists for “${ch}” — letters A–Z, digits and common punctuation are supported.`);
    return code;
  }).join(' ')).join(' / ');
}
export function morseToText(code) {
  const s = String(code).trim().replace(/_/g, '-');
  if (!s) return '';
  // Words split on “/” or a gap of 3+ spaces; letters on single spaces.
  return s.split(/\s*\/\s*|\s{3,}/).map((word) => word.split(/\s+/).filter(Boolean).map((tok) => {
    const ch = MORSE_REV[tok];
    if (!ch) throw new Error(`“${tok}” is not a Morse code group — check the dots, dashes and spacing.`);
    return ch;
  }).join('')).join(' ');
}

/* ═══════════════════════════ UI definitions ═══════════════════════════ */
const NEW_TEXT_LIMIT = 1000000;
function boundedText(value) { const s=String(value); if(s.length>NEW_TEXT_LIMIT) throw new Error('Input exceeds 1,000,000 UTF-16 code units.'); return s; }
/** Exact UTF-16 substring replacement; preflight output before allocating. */
export function replaceLiteral(raw, find, replacement) {
  const source=boundedText(raw), term=boundedText(find), value=boundedText(replacement);
  if(!term) throw new Error('Enter non-empty text to find.');
  let count=0, pos=0, match;
  while((match=source.indexOf(term,pos))!==-1) { count++; pos=match+term.length; }
  if(source.length+count*(value.length-term.length)>2000000) throw new Error('Result would exceed 2,000,000 UTF-16 code units.');
  return {text:source.split(term).join(value),count};
}
export function cleanText(raw, mode) {
  const s=boundedText(raw).replace(/\r\n?/g,'\n');
  switch(mode) {
    case 'trim': return s.split('\n').map(line=>line.trim()).join('\n');
    case 'spaces': return s.split('\n').map(line=>line.replace(/[ \t]+/g,' ').trim()).join('\n');
    case 'blank': return s.split('\n').filter(line=>line.trim()).join('\n');
    case 'join': return s.split('\n').map(line=>line.trim()).filter(Boolean).join(' ');
    default: throw new Error('Choose a cleaning operation.');
  }
}
export function filterTextLines(raw, needle, mode, insensitive=false) {
  const s=boundedText(raw), term=boundedText(needle);
  if(!term || /[\r\n]/.test(term)) throw new Error('Enter a non-empty search term without line breaks.');
  if(!['include','exclude'].includes(mode)) throw new Error('Choose include or exclude.');
  const find=insensitive?term.toLowerCase():term;
  const lines=s ? s.replace(/\r\n?/g,'\n').split('\n') : [];
  const kept=lines.filter(line=>(insensitive?line.toLowerCase():line).includes(find)===(mode==='include'));
  return {text:kept.join('\n'), kept:kept.length, total:lines.length};
}
export function affixTextLines(raw, prefix, suffix, includeBlank=false) {
  const s=boundedText(raw), p=boundedText(prefix), q=boundedText(suffix);
  if(/[\r\n]/.test(p+q)) throw new Error('Prefix and suffix cannot contain line breaks.');
  const lines=s ? s.replace(/\r\n?/g,'\n').split('\n') : [];
  // Check projected output before allocation to avoid amplification.
  const selected=includeBlank?lines.length:lines.filter(l=>l.trim()).length;
  if(s.length+selected*(p.length+q.length)>2000000) throw new Error('Result would exceed 2,000,000 characters.');
  return lines.map(line=>includeBlank||line.trim()?p+line+q:line).join('\n');
}
export function compareTextLists(a, b, mode, insensitive=false) {
  const read=raw=>{const rows=boundedText(raw).replace(/\r\n?/g,'\n').split('\n').filter(x=>x.trim());const set=new Map(); for(const line of rows){const k=insensitive?line.toLowerCase():line;if(!set.has(k))set.set(k,line);}return set;};
  const x=read(a),y=read(b); if(!['both','a-only','b-only'].includes(mode)) throw new Error('Choose a comparison.');
  const [first, second]=mode==='b-only'?[y,x]:[x,y];
  const output=[...first].filter(([k])=>mode==='both'?second.has(k):!second.has(k)).map(([,v])=>v);
  return {text:output.join('\n'), count:output.length, uniqueA:x.size,uniqueB:y.size};
}
/** Number selected lines using bounded safe integers and bounded output. */
export function numberTextLines(raw,start,step,separator,includeBlank=false) {
  const source=boundedText(raw).replace(/\r\n?/g,'\n');
  if(!Number.isSafeInteger(start)||start<0||start>1000000)throw new Error('Start must be a whole number from 0 to 1,000,000.');
  if(!Number.isSafeInteger(step)||step<1||step>1000000)throw new Error('Step must be a whole number from 1 to 1,000,000.');
  if(!['. ',': ',' - ','\t'].includes(separator))throw new Error('Choose a valid separator.');
  if(!source)return {text:'',count:0};
  const lines=source.split('\n');if(lines.length>100000)throw new Error('Input exceeds 100,000 lines.');
  let count=0,length=source.length;
  for(const line of lines)if(includeBlank||line.trim()) {const number=start+count*step;length+=String(number).length+separator.length;count++;}
  if(length>2000000)throw new Error('Result would exceed 2,000,000 UTF-16 code units.');
  let index=0;return {text:lines.map(line=>includeBlank||line.trim()?`${start+(index++)*step}${separator}${line}`:line).join('\n'),count};
}
/** Extract likely HTTP(S) URLs from text, not a parser for HTML or Markdown. */
export function extractHttpUrls(raw,deduplicate=true) {
  const source=boundedText(raw), found=[],seen=new Set();let candidates=0;
  for(const match of source.matchAll(/(?<![a-zA-Z0-9+./@_-])https?:\/\/[^\x00-\x20\x7f\s<>"'`]+/gi)) {
    if(++candidates>10000)throw new Error('Input contains more than 10,000 URL candidates.');
    let value=match[0];const balance={')':0,']':0,'}':0},opens={'(':')','[':']','{':'}'};
    for(const ch of value){if(opens[ch])balance[opens[ch]]++;else if(Object.hasOwn(balance,ch))balance[ch]--;}
    while(value) {
      const ch=value.at(-1);
      if(/[.,;:!?]/.test(ch))value=value.slice(0,-1);
      else if(Object.hasOwn(balance,ch)&&balance[ch]<0){balance[ch]++;value=value.slice(0,-1);}
      else break;
    }
    try{const url=new URL(value);if(!['http:','https:'].includes(url.protocol)||!url.hostname)continue;}catch{continue;}
    if(!deduplicate||!seen.has(value)){seen.add(value);found.push(value);}
  }
  return {text:found.join('\n'),count:found.length,candidates};
}
function textToolShell(root,{label,makeControls,run}) {
  const primary=textarea({rows:10,placeholder:'Paste your text here…'}), out=resultPanel({label:'Result',download:true,downloadName:'result.txt'}), status=statusLine('');
  const controls=makeControls();
  const invalidate=()=>{out.placeholder();status.set('Input changed. Run again.');};
  for(const el of [primary,...controls.elements]) el.addEventListener(el.tagName==='SELECT'||el.type==='checkbox'?'change':'input',invalidate);
  const execute=()=>{try{const r=run(primary.value,controls);out.set(r.text);status.set(r.status || 'Done. Copy or download the result.','success');}catch(e){out.placeholder();status.set(e.message,'error');}};
  root.append(field({label,control:primary,hint:'Maximum 1,000,000 UTF-16 code units; line endings are normalized to LF.'}),...controls.fields,actionsRow(btn({label:'Run tool',onClick:execute}),btn({label:'Clear',variant:'ghost',onClick:()=>{primary.value='';for(const el of controls.elements) if(el.tagName==='TEXTAREA' || (el.tagName==='INPUT' && el.type==='text')) el.value='';out.placeholder();status.set('Cleared.');}})),status,out.panel);
}

const defs = {
  'line-numbering'(root) {textToolShell(root,{label:'Lines to number',makeControls:()=>{const start=input({type:'number',value:'1',min:'0',max:'1000000',step:'1'}),step=input({type:'number',value:'1',min:'1',max:'1000000',step:'1'}),separator=select({value:'. ',options:[{v:'. ',t:'Period and space'},{v:': ',t:'Colon and space'},{v:' - ',t:'Space, dash and space'},{v:'\t',t:'Tab'}]}),blank=select({value:'skip',options:[{v:'skip',t:'Skip blank lines'},{v:'include',t:'Number blank lines'}]});return {start,step,separator,blank,elements:[start,step,separator,blank],fields:[field({label:'Starting number',control:start,hint:'Whole number 0–1,000,000.'}),field({label:'Increment',control:step,hint:'Whole number 1–1,000,000.'}),field({label:'Separator',control:separator}),field({label:'Blank lines',control:blank})]};},run:(source,c)=>{const parse=el=>el.value.trim()===''?NaN:Number(el.value);const r=numberTextLines(source,parse(c.start),parse(c.step),c.separator.value,c.blank.value==='include');return {text:r.text,status:`Numbered ${r.count} lines locally.`};}});},
  'url-extractor'(root) {textToolShell(root,{label:'Source text',makeControls:()=>{const mode=select({value:'unique',options:[{v:'unique',t:'Remove exact duplicates'},{v:'all',t:'Keep all occurrences'}]});return {mode,elements:[mode],fields:[field({label:'Duplicates',control:mode})]};},run:(source,c)=>{const r=extractHttpUrls(source,c.mode.value==='unique');return {text:r.text,status:`Found ${r.count} URL${r.count===1?'':'s'} from ${r.candidates} candidates. Review the output before use.`};}});},
  'text-find-replace'(root) {
    const source=textarea({rows:10,placeholder:'Paste your text here…'}),find=textarea({rows:3,placeholder:'Text to find…'}),replacement=textarea({rows:3,placeholder:'Replacement (leave empty to remove matches)…'}),out=resultPanel({label:'Replaced text',download:true,downloadName:'replaced-text.txt'}),status=statusLine('');
    const invalidate=()=>{out.placeholder();status.set('Input changed. Replace again.');};
    for(const el of [source,find,replacement]) el.addEventListener('input',invalidate);
    const run=()=>{try{const r=replaceLiteral(source.value,find.value,replacement.value);out.set(r.text);status.set(`${r.count} non-overlapping ${r.count===1?'match':'matches'} replaced.`, 'success');}catch(e){out.placeholder();status.set(e.message,'error');}};
    root.append(field({label:'Source text',control:source,hint:'Up to 1,000,000 UTF-16 code units per field. Textarea line endings use LF.'}),field({label:'Find literal text',control:find}),field({label:'Replace with',control:replacement}),actionsRow(btn({label:'Replace text',onClick:run}),btn({label:'Clear',variant:'ghost',onClick:()=>{source.value='';find.value='';replacement.value='';out.placeholder();status.set('Cleared.');}})),status,out.panel,privacyNote('Text is processed locally in your browser.'));
  },
  'text-cleaner'(root) { textToolShell(root,{label:'Text',makeControls:()=>{const mode=select({value:'spaces',options:[{v:'spaces',t:'Trim lines and collapse spaces/tabs'},{v:'trim',t:'Trim each line'},{v:'blank',t:'Remove blank lines'},{v:'join',t:'Join nonblank lines with spaces'}]});return {mode,elements:[mode],fields:[field({label:'Cleaning operation',control:mode})]};},run:(s,c)=>({text:cleanText(s,c.mode.value)})}); },
  'line-filter'(root) { textToolShell(root,{label:'Lines',makeControls:()=>{const term=input({type:'text',placeholder:'Literal text'}),mode=select({value:'include',options:[{v:'include',t:'Keep matching lines'},{v:'exclude',t:'Remove matching lines'}]}),fold=select({value:'no',options:[{v:'no',t:'Case sensitive'},{v:'yes',t:'Ignore case'}]});return {term,mode,fold,elements:[term,mode,fold],fields:[field({label:'Find literal text',control:term}),field({label:'Action',control:mode}),field({label:'Case matching',control:fold})]};},run:(s,c)=>{const r=filterTextLines(s,c.term.value,c.mode.value,c.fold.value==='yes');return {text:r.text,status:`Kept ${r.kept} of ${r.total} lines.`};}}); },
  'line-prefix-suffix'(root) { textToolShell(root,{label:'Lines',makeControls:()=>{const prefix=input({type:'text',placeholder:'Optional prefix'}),suffix=input({type:'text',placeholder:'Optional suffix'}),blank=select({value:'no',options:[{v:'no',t:'Leave blank lines unchanged'},{v:'yes',t:'Include blank lines'}]});return {prefix,suffix,blank,elements:[prefix,suffix,blank],fields:[field({label:'Prefix',control:prefix}),field({label:'Suffix',control:suffix}),field({label:'Blank lines',control:blank})]};},run:(s,c)=>({text:affixTextLines(s,c.prefix.value,c.suffix.value,c.blank.value==='yes')})}); },
  'list-comparison'(root) { textToolShell(root,{label:'List A — one item per line',makeControls:()=>{const other=textarea({rows:8,placeholder:'Paste list B…'}),mode=select({value:'both',options:[{v:'both',t:'Items in both lists'},{v:'a-only',t:'Only in list A'},{v:'b-only',t:'Only in list B'}]}),fold=select({value:'no',options:[{v:'no',t:'Case sensitive'},{v:'yes',t:'Ignore case'}]});return {other,mode,fold,elements:[other,mode,fold],fields:[field({label:'List B — one item per line',control:other,hint:'Maximum 1,000,000 UTF-16 code units.'}),field({label:'Show',control:mode}),field({label:'Case matching',control:fold})]};},run:(s,c)=>{const r=compareTextLists(s,c.other.value,c.mode.value,c.fold.value==='yes');return {text:r.text,status:`${r.count} unique items; A has ${r.uniqueA}, B has ${r.uniqueB}.`};}}); },

  'word-counter'(root) {
    const inp = textarea({ rows: 12, mono: false, placeholder: 'Type or paste your text here — statistics update live…' });
    const file = input({type:'file', accept:'.txt,.md,text/plain,text/markdown'});
    const reading = input({type:'number',min:40,max:1000,step:1,value:'200'});
    const speaking = input({type:'number',min:40,max:1000,step:1,value:'130'});
    const minGoal = input({type:'number',min:0,max:1000000,step:1,placeholder:'Optional'});
    const maxGoal = input({type:'number',min:0,max:1000000,step:1,placeholder:'Optional'});
    const grid = statsGrid(), extra = h('div', {}), status = statusLine('');
    let revision = 0, summary = '';
    const parseOptional = el => el.value === '' ? null : Number(el.value);
    const render = () => {
      summary = ''; grid.replaceChildren(); extra.replaceChildren();
      if (inp.value.length > 1000000) { status.set('Text exceeds 1,000,000 characters. Shorten it to calculate.', 'error'); return; }
      let readTime, speakTime, goal;
      const stats = textStats(inp.value);
      try {
        readTime = wordTime(stats.words, reading.value === '' ? NaN : Number(reading.value));
        speakTime = wordTime(stats.words, speaking.value === '' ? NaN : Number(speaking.value));
        goal = wordGoal(stats.words, parseOptional(minGoal), parseOptional(maxGoal));
      } catch (e) { status.set(e.message, 'error'); return; }
      grid.set([
        {label:'Words',value:stats.words.toLocaleString()}, {label:'Characters',value:stats.chars.toLocaleString()},
        {label:'Chars (no spaces)',value:stats.charsNoSpaces.toLocaleString()}, {label:'Sentences',value:stats.sentences.toLocaleString()},
        {label:'Paragraphs',value:stats.paragraphs.toLocaleString()}, {label:'Lines',value:stats.lines.toLocaleString()},
        {label:'Reading time',value:readTime}, {label:'Speaking time',value:speakTime},
      ]);
      if (inp.value) extra.append(h('p',{class:'hint',text:`Longest line: ${stats.longestLine.toLocaleString()} characters · Letters: ${stats.letters.toLocaleString()} · Numbers: ${stats.digits.toLocaleString()} · Non-space characters per word: ${(stats.words ? stats.charsNoSpaces / stats.words : 0).toFixed(1)}`}));
      if (goal) extra.append(h('p',{class:'hint',text:`Word goal: ${goal}`}));
      summary = `Words: ${stats.words}\nCharacters: ${stats.chars}\nCharacters (no spaces): ${stats.charsNoSpaces}\nSentences: ${stats.sentences}\nParagraphs: ${stats.paragraphs}\nLines: ${stats.lines}\nReading time (${reading.value} wpm): ${readTime}\nSpeaking time (${speaking.value} wpm): ${speakTime}${goal ? `\nWord goal: ${goal}` : ''}`;
      status.set('', 'info');
    };
    inp.addEventListener('input', () => {revision++; render();});
    [reading,speaking,minGoal,maxGoal].forEach(el=>el.addEventListener('input',render));
    file.addEventListener('change', async () => {
      const selected = file.files?.[0]; file.value=''; if (!selected) return;
      const token=++revision;
      try {
        if (!/\.(txt|md)$/i.test(selected.name) || selected.size > 4000000) throw new Error('Choose a UTF-8 .txt or .md file up to 4,000,000 bytes.');
        status.set('Reading file locally…','info');
        const bytes=await readFile(selected,'buffer'); if (token!==revision) return;
        let text; try {text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);} catch {throw new Error('File is not valid UTF-8.');}
        if (text.length > 1000000) throw new Error('File exceeds 1,000,000 characters.');
        inp.value=text; render(); if (summary) status.set('File loaded locally.','success');
      } catch (e) {if(token===revision) status.set(`${e.message || 'Could not read file.'} Existing text was kept.`, 'error');}
    });
    window.addEventListener('pagehide',()=>{revision++;},{once:true});
    render();
    root.append(
      h('div',{class:'field'},h('div',{class:'field-row',style:'display:block'},grid),extra),
      field({label:'Your text',control:inp,hint:'Up to 1,000,000 UTF-16 characters. Words are whitespace-separated; results can differ from other editors.'}),
      field({label:'Load text file (optional)',control:file,hint:'UTF-8 .txt or .md, up to 4,000,000 bytes and 1,000,000 characters. Replaces the text; Markdown is not rendered.'}),
      h('div',{class:'field-row'},field({label:'Reading pace (words/min)',control:reading}),field({label:'Speaking pace (words/min)',control:speaking}),field({label:'Minimum word goal (optional)',control:minGoal}),field({label:'Maximum word goal (optional)',control:maxGoal})),
      h('p',{class:'hint',text:'Time estimates use the chosen pace and round up to 5 seconds. Actual times vary; characters count Unicode code points, not grapheme clusters.'}),
      actionsRow(btn({label:'Copy statistics',variant:'secondary',icon:'copy',onClick:async()=>{if(!summary){status.set('Fix the input or settings before copying.','warning');return;} const ok=await copyText(summary);toast(ok?'Statistics copied':'Copy failed',ok?'success':'error');}}),
        btn({label:'Clear',variant:'ghost',icon:'x',onClick:()=>{revision++; inp.value='';file.value='';render();status.set('Text cleared.','info');inp.focus();}})),
      status, privacyNote('Your text is counted locally in your browser and never uploaded.'));
  },

  'character-counter'(root) {
    const inp = textarea({ rows: 9, mono: false, placeholder: 'Type or paste text…' });
    const grid = statsGrid();
    const custom = input({type:'number',min:1,max:4000000,step:1,placeholder:'Optional'});
    const customUnit = select({options:[{v:'codepoints',t:'Unicode code points'}, {v:'utf16',t:'UTF-16 code units'}, {v:'utf8',t:'UTF-8 bytes'}],value:'codepoints'});
    const customStatus = statusLine('');
    const status = statusLine('');
    let summary = '';
    const imported = listFileImport(inp, status, () => render(), 'File loaded locally.');
    const meters = h('div', { style: 'margin-top:14px' });
    const LIMITS = [
      { name: 'X (Twitter) post', limit: 280 },
      { name: 'SMS message', limit: 160 },
      { name: 'Meta description (reference)', limit: 160 },
      { name: 'Meta title (reference)', limit: 60 },
      { name: 'Instagram caption', limit: 2200 },
    ];
    const render = () => {
      summary = ''; grid.replaceChildren(); meters.replaceChildren(); customStatus.set('', 'info');
      try { validateListText(inp.value); } catch (e) { status.set(e.message, 'error'); return; }
      status.set('', 'info');
      const s = textStats(inp.value);
      const units = { codepoints: s.chars, utf16: inp.value.length, utf8: new TextEncoder().encode(inp.value).length };
      const unitLabels = { codepoints:'code-point', utf16:'UTF-16', utf8:'UTF-8 byte' };
      grid.set([
        { label: 'Characters', value: s.chars.toLocaleString() },
        { label: 'No spaces', value: s.charsNoSpaces.toLocaleString() },
        { label: 'UTF-16 units', value: units.utf16.toLocaleString() },
        { label: 'UTF-8 bytes', value: units.utf8.toLocaleString() },
        { label: 'Letters', value: s.letters.toLocaleString() },
        { label: 'Digits', value: s.digits.toLocaleString() },
        { label: 'Words', value: s.words.toLocaleString() },
      ]);
      const customLimit = custom.value === '' ? null : Number(custom.value);
      const valid = customLimit === null || (Number.isSafeInteger(customLimit) && customLimit >= 1 && customLimit <= 4000000);
      customStatus.set(valid ? '' : 'Custom limit must be a whole number from 1 to 4,000,000.', valid ? 'info' : 'error');
      summary = `Characters (code points): ${s.chars}\nCharacters without whitespace: ${s.charsNoSpaces}\nUTF-16 code units: ${units.utf16}\nUTF-8 bytes: ${units.utf8}\nLetters: ${s.letters}\nNumbers: ${s.digits}\nWords: ${s.words}${valid && customLimit !== null ? `\nCustom ${unitLabels[customUnit.value]} limit: ${units[customUnit.value]} / ${customLimit}` : ''}`;
      const limits = valid && customLimit !== null ? [{name:`Custom ${unitLabels[customUnit.value]} limit`,limit:customLimit,count:units[customUnit.value]}, ...LIMITS] : LIMITS;
      meters.replaceChildren(...limits.map((l) => {
        const count = l.count ?? s.chars;
        const pct = Math.min(100, (count / l.limit) * 100);
        const over = count > l.limit;
        return h('div', { class: 'field', style: 'margin-bottom:10px' },
          h('label', { text: `${l.name} — ${count.toLocaleString()} / ${l.limit.toLocaleString()}${over ? ' (over limit)' : ''}`, style: `font-weight:600;color:${over ? 'var(--danger)' : 'var(--text-2)'}` }),
          h('div', { class: 'strength-meter' }, h('div', { style: `width:${pct}%;background:${over ? 'var(--danger)' : pct > 85 ? 'var(--warning)' : 'var(--success)'}` })));
      }));
    };
    inp.addEventListener('input', render);
    custom.addEventListener('input',render);
    customUnit.addEventListener('change',render);
    render();
    root.append(h('div', { class: 'field-row', style: 'display:block' }, grid),
      field({ label: 'Your text', control: inp, hint: 'Maximum 1,000,000 UTF-16 code units and 50,000 lines.' }),
      field({ label: 'Load text file (optional)', control: imported.file, hint: 'Local UTF-8 .txt or .md, up to 4,000,000 bytes; replaces the text.' }), h('div', { class: 'field-row' }, field({label:'Custom limit (optional)',control:custom,hint:'Whole number from 1 to 4,000,000.'}), field({label:'Custom limit unit',control:customUnit})), customStatus, h('p', { class: 'hint', text: 'Counts include whitespace. Code points are not grapheme clusters; UTF-8 encoding replaces unpaired surrogates. Platform meters use code points as rough references only: SMS encoding, X weighted characters and search-result pixel widths differ. Meta meters are not Google limits.' }), meters,
      actionsRow(btn({label:'Copy statistics',variant:'secondary',icon:'copy',onClick:async()=>{if(!summary){status.set('Fix the text before copying.','warning');return;} const ok=await copyText(summary); toast(ok?'Statistics copied':'Copy failed',ok?'success':'error');}}),
        btn({ label: 'Clear', variant: 'ghost', icon: 'x', onClick: () => { imported.cancel(); inp.value = ''; render(); } })), status, privacyNote('Text and files are processed locally in your browser.'));
  },

  'line-counter'(root) {
    const inp = textarea({ rows: 12, placeholder: 'Paste text to count lines…' });
    const grid = statsGrid(), status = statusLine('');
    let summary = '';
    const imported = listFileImport(inp, status, () => render(), 'File loaded locally.');
    const render = () => {
      summary = ''; grid.replaceChildren();
      try { validateListText(inp.value); } catch (e) { status.set(e.message, 'error'); return; }
      status.set('', 'info');
      const s = textStats(inp.value);
      grid.set([
        { label: 'Total lines', value: s.lines.toLocaleString() },
        { label: 'Non-empty', value: s.nonEmptyLines.toLocaleString() },
        { label: 'Empty', value: s.blankLines.toLocaleString() },
        { label: 'Longest line', value: s.longestLine.toLocaleString() },
        { label: 'Characters', value: s.chars.toLocaleString() },
        { label: 'Words', value: s.words.toLocaleString() },
      ]);
      summary = `Total lines: ${s.lines}\nNon-empty lines: ${s.nonEmptyLines}\nEmpty lines: ${s.blankLines}\nLongest line (code points): ${s.longestLine}\nCharacters (code points): ${s.chars}\nWords: ${s.words}`;
    };
    inp.addEventListener('input', render);
    render();
    root.append(h('div', { class: 'field-row', style: 'display:block' }, grid),
      field({ label: 'Text', control: inp, hint: 'Maximum 1,000,000 UTF-16 code units and 50,000 lines.' }),
      field({ label: 'Load text file (optional)', control: imported.file, hint: 'Local UTF-8 .txt or .md, up to 4,000,000 bytes; replaces the text.' }),
      h('p', {class:'hint', text:'Empty input has zero lines. A final line break adds an empty line; whitespace-only lines are empty. Longest line and character counts use Unicode code points, not grapheme clusters.'}),
      actionsRow(btn({label:'Copy statistics',variant:'secondary',icon:'copy',onClick:async()=>{if(!summary){status.set('Fix the text before copying.','warning');return;} const ok=await copyText(summary); toast(ok?'Statistics copied':'Copy failed',ok?'success':'error');}}),
        btn({ label: 'Clear', variant: 'ghost', icon: 'x', onClick: () => { imported.cancel(); inp.value = ''; render(); } })),
      status, privacyNote('Text and files are processed locally in your browser.'));
  },

  'case-converter'(root) {
    const inp = textarea({ rows: 8, mono: false, value: 'The quick brown fox jumps over the lazy dog', placeholder: 'Paste your text…' });
    const status = statusLine('');
    const out = resultPanel({ label: 'Converted text', download:true, downloadName:'converted-text.txt' });
    const invalidate = () => { out.placeholder(); status.set('Input or settings changed. Run again.', 'info'); };
    const imported = listFileImport(inp, status, invalidate);
    root.addEventListener('input', invalidate);
    root.addEventListener('change', invalidate);
    const apply = (mode) => {
      imported.cancel();
      try { validateListText(inp.value); } catch(e) { out.placeholder(); status.set(e.message, 'error'); return; }
      if (!inp.value.trim()) { status.set('Paste some text first.', 'warning'); out.placeholder(); return; }
      out.set(convertCase(inp.value, mode));
      status.set(`Converted to ${CASE_MODES.find((m) => m.v === mode)?.t}.`, 'success');
    };
    const pad = h('div', { class: 'switch-row', style: 'margin-bottom:14px' },
      CASE_MODES.map((m) => h('button', { type: 'button', class: 'switch', text: m.t, onclick: () => apply(m.v) })));
    root.append(field({ label: 'Input text', control: inp }), field({label:'Load text file (optional)',control:imported.file,hint:'Local UTF-8 .txt or .md; maximum 4,000,000 bytes, 1,000,000 UTF-16 code units and 50,000 lines.'}), pad,
      actionsRow(btn({ label: 'Clear', variant: 'ghost', icon: 'x', onClick: () => { imported.cancel(); inp.value = ''; out.placeholder(); status.set('Cleared.'); } })),
      status, h('br'), out.panel, privacyNote('Text and files are processed locally in your browser.'));
  },

  'remove-duplicate-lines'(root) {
    const inp = textarea({ rows: 10, value: '', placeholder: 'One entry per line…' });
    const ci = switchChip({ label: 'Case-insensitive' });
    const normalize = switchChip({ label: 'Match Unicode equivalents (NFC)' });
    const trim = switchChip({ label: 'Trim whitespace before comparing', checked: true });
    const keepEmpty = switchChip({ label: 'Keep empty lines', checked: true });
    const keep = segControl({ options: [{v:'first',t:'Keep first'}, {v:'last',t:'Keep last'}], value:'first', ariaLabel:'Occurrence to keep' });
    const sort = switchChip({label:'Sort retained lines alphabetically'});
    const status = statusLine('Ready.');
    const out = resultPanel({ label: 'Unique lines', download:true, downloadName:'unique-lines.txt' });
    const invalidate = () => { out.placeholder(); status.set('Input or settings changed. Run again.', 'info'); };
    const imported = listFileImport(inp, status, invalidate);
    keep.addEventListener('click', invalidate);
    root.addEventListener('input', invalidate);
    root.addEventListener('change', invalidate);
    const run = () => {
      imported.cancel();
      if (!inp.value.trim()) { status.set('Paste some lines first.', 'warning'); return; }
      try { validateListText(inp.value); } catch(e) { out.placeholder(); status.set(e.message, 'error'); return; }
      const before = inp.value.split(/\r\n|\r|\n/).filter((l) => l.trim()).length;
      const result = dedupeLines(inp.value, {
        caseInsensitive: ci.querySelector('input').checked,
        trim: trim.querySelector('input').checked, normalize: normalize.querySelector('input').checked,
        keepEmpty: keepEmpty.querySelector('input').checked, keep: keep.getValue(),
      });
      const after = result.filter((l) => l.trim()).length;
      out.set(sort.querySelector('input').checked ? sortLines(result.join('\n'), {caseInsensitive:ci.querySelector('input').checked}) : result.join('\n'));
      status.set(`Removed ${Math.max(0, before - after)} duplicate line${before - after === 1 ? '' : 's'}.`, 'success');
    };
    root.append(field({ label: 'Input lines', control: inp }), field({label:'Load text file (optional)',control:imported.file,hint:'Local UTF-8 .txt or .md; up to 4,000,000 bytes.'}),
      field({label:'Occurrence to keep',control:keep}),
      h('div', { class: 'switch-row', style: 'margin-bottom:6px' }, ci, trim, normalize, keepEmpty, sort),
      h('p',{class:'hint',text:'Maximum 1,000,000 UTF-16 code units and 50,000 lines. Comparison can use trim, Unicode lowercasing and NFC normalization; retained lines keep their original content. NFC matches canonical equivalents, not every visually similar character. Blank lines are preserved individually or all removed; output uses LF. Sorting uses your browser locale.'}),
      actionsRow(btn({ label: 'Remove duplicates', icon: 'copy-x', onClick: run }),
        btn({ label: 'Clear', variant: 'ghost', icon: 'x', onClick: () => { imported.cancel(); inp.value = ''; out.placeholder(); status.set('Cleared.'); } })),
      status, h('br'), out.panel, privacyNote('Text and files are processed locally in your browser.'));
  },

  'text-sorter'(root) {
    const inp = textarea({ rows: 10, placeholder: 'One line per item…' });
    const mode = segControl({ options: [{ v: 'alpha', t: 'A→Z' }, { v: 'natural', t: 'Natural' }, { v: 'numeric', t: 'Numeric' }, { v: 'length', t: 'Length' }], value: 'alpha', ariaLabel: 'Sort mode' });
    const dir = segControl({ options: [{ v: 'asc', t: 'Ascending' }, { v: 'desc', t: 'Descending' }], value: 'asc', ariaLabel: 'Direction' });
    const ci = switchChip({ label: 'Case-insensitive', checked: true });
    const uniq = switchChip({ label: 'Remove duplicates' });
    const normalize = switchChip({ label: 'Match Unicode equivalents (NFC)' });
    const trimItems = switchChip({ label: 'Trim each item' });
    const separator = () => h('select', {class:'input'},
      h('option',{value:'line',text:'Line break'}), h('option',{value:'comma',text:'Comma'}), h('option',{value:'semicolon',text:'Semicolon'}));
    const inputSep = separator(), outputSep = separator();
    const status = statusLine('Ready.');
    const out = resultPanel({ label: 'Sorted lines', download:true, downloadName:'sorted-lines.txt' });
    [mode, dir].forEach(control => control.addEventListener('click', () => { out.placeholder(); status.set('Settings changed. Run again.', 'info'); }));
    const invalidate = () => { out.placeholder(); status.set('Input or settings changed. Run again.', 'info'); };
    const imported = listFileImport(inp, status, invalidate);
    root.addEventListener('input', invalidate);
    root.addEventListener('change', invalidate);
    const run = () => {
      imported.cancel();
      if (!inp.value.trim()) { status.set('Paste some lines first.', 'warning'); return; }
      try { validateListText(inp.value); } catch(e) { out.placeholder(); status.set(e.message, 'error'); return; }
      try {
        const result = sortDelimited(inp.value, {
          mode: mode.getValue(), direction: dir.getValue(), inputSeparator: inputSep.value, outputSeparator: outputSep.value,
          trimItems: trimItems.querySelector('input').checked, caseInsensitive: ci.querySelector('input').checked,
          unique: uniq.querySelector('input').checked, normalize: normalize.querySelector('input').checked,
        });
        out.set(result.text);
        status.set(`Sorted ${result.count.toLocaleString()} items (${mode.getValue()}, ${dir.getValue()}).`, 'success');
      } catch (e) { out.placeholder(); status.set(e.message, 'error'); }
    };
    root.append(field({ label: 'Lines to sort', control: inp }), field({label:'Load text file (optional)',control:imported.file,hint:'Local UTF-8 .txt or .md; up to 4,000,000 bytes, 1,000,000 UTF-16 code units and 50,000 lines.'}),
      h('div', { class: 'field-row', style: 'align-items:end' },
        field({ label: 'Mode', control: mode }),
        field({ label: 'Direction', control: dir })),
      h('div', {class:'field-row'}, field({label:'Input separator',control:inputSep}), field({label:'Output separator',control:outputSep})),
      h('div', { class: 'switch-row', style: 'margin-bottom:6px' }, ci, uniq, trimItems, normalize),
      h('p', { class: 'hint', text: 'Alphabetical order depends on your browser locale. Numeric mode uses the first signed ASCII decimal or scientific number; binary floating-point can round or underflow. Non-finite or missing numbers sort after finite numbers in ascending order; ties use locale order. Blank items are retained; optional trimming removes surrounding whitespace. NFC matching only affects duplicate comparison and preserves retained text. Separators are literal, not CSV: quotes are not parsed and output can be ambiguous if items contain the chosen separator. Line-break output uses LF; maximum 50,000 items.' }),
      actionsRow(btn({ label: 'Sort', icon: 'sort', onClick: run }),
        btn({ label: 'Clear', variant: 'ghost', icon: 'x', onClick: () => { imported.cancel(); inp.value = ''; out.placeholder(); status.set('Cleared.'); } })),
      status, h('br'), out.panel, privacyNote('Text and files are processed locally in your browser.'));
  },

  'text-diff'(root) {
    const a = textarea({ rows: 10, placeholder: 'Original text…' });
    const b = textarea({ rows: 10, placeholder: 'Changed text…' });
    const status = statusLine('Ready.');
    const out = resultPanel({ label: 'Differences', copy: false });
    const onlyChanges = switchChip({ label: 'Show changed lines only', checked: false });
    const trimDiff = switchChip({ label: 'Ignore surrounding whitespace' });
    const caseDiff = switchChip({ label: 'Ignore letter case' });
    const versions = [0, 0]; let report = '';
    window.addEventListener('pagehide', () => { versions[0]++; versions[1]++; }, { once:true });
    const clearReport = () => { report = ''; out.placeholder(); copy.disabled = true; download.disabled = true; };
    const copy = btn({ label:'Copy report', variant:'secondary', onClick: async () => {
      const text = report; if (!text) return;
      const ok = await copyText(text); if (report === text) status.set(ok ? 'Report copied.' : 'Copy failed; select the displayed result and copy manually.', ok ? 'success' : 'error');
    } });
    const download = btn({ label:'Download report', variant:'secondary', icon:'download', onClick: () => {
      if (!report) return; const ok = downloadBlob(new Blob([report], {type:'text/plain;charset=utf-8'}), 'text-diff-report.txt');
      status.set(ok ? 'Report download requested. Check your browser downloads.' : 'Could not start the download.', ok ? 'success' : 'error');
    } });
    copy.disabled = download.disabled = true;
    const invalidate = side => { if (side !== null) versions[side]++; clearReport(); status.set('Input or settings changed. Compare again.', 'info'); };
    a.addEventListener('input', () => invalidate(0)); b.addEventListener('input', () => invalidate(1));
    [onlyChanges, trimDiff, caseDiff].forEach(option => option.addEventListener('change', () => invalidate(null)));
    const makeImport = (side, control, title) => {
      const zone = dropzone({ accept: '.txt,.md,.csv,.json,.log,text/plain,application/json,text/csv', title, sub: 'UTF-8 text, up to 2 MiB and 500,000 characters; read locally.',
        onReject: () => { versions[side]++; zone.clear(); clearReport(); status.set('File rejected. Existing text was kept; choose a file up to 2 MiB.', 'error'); },
        onFiles: async files => {
          zone.clear(); const token = ++versions[side]; clearReport();
          try {
            const file = files[0]; if (!file || file.size > 2 * 1024 * 1024) throw new Error('File exceeds 2 MiB.');
            status.set(`Reading ${side ? 'changed' : 'original'} file locally…`, 'info');
            const bytes = await readFile(file, 'buffer'); if (token !== versions[side]) return;
            let text; try { text = new TextDecoder('utf-8', {fatal:true}).decode(bytes); } catch { throw new Error('File is not valid UTF-8 text.'); }
            if (text.length > 500000) throw new Error('File exceeds 500,000 characters.');
            control.value = text; clearReport(); status.set(`${side ? 'Changed' : 'Original'} file loaded. Compare when ready.`, 'success');
          } catch (e) { if (token === versions[side]) { clearReport(); status.set(`${e.message} Existing text was kept.`, 'error'); } }
        } });
      return zone;
    };
    const zoneA = makeImport(0, a, 'Choose original text file');
    const zoneB = makeImport(1, b, 'Choose changed text file');
    const run = () => {
      versions[0]++; versions[1]++; clearReport();
      if (!a.value && !b.value) { status.set('Enter text in at least one box.', 'warning'); return; }
      try {
        const trim = trimDiff.querySelector('input').checked, caseInsensitive = caseDiff.querySelector('input').checked;
        const ops = diffLines(a.value, b.value, { trim, caseInsensitive }), sum = diffSummary(ops);
        const ignored = ops.filter(o => Object.hasOwn(o, 'matchedLine')).length;
        const shown = onlyChanges.querySelector('input').checked ? ops.filter(o => o.type !== 'same') : ops;
        const lines = shown.map(o => `A:${o.a ?? '–'} B:${o.b ?? '–'} ${o.type === 'add' ? '+' : o.type === 'del' ? '-' : ' '} ${o.line}${Object.hasOwn(o, 'matchedLine') ? `\n  Matched B (ignored difference): ${o.matchedLine}` : ''}`);
        report = ['Text comparison report (line endings normalized; not a patch)', `Added: ${sum.add}, removed: ${sum.del}, ${trim || caseInsensitive ? 'matched' : 'unchanged'}: ${sum.same}`, `Matching: ${trim ? 'trim surrounding whitespace' : 'exact whitespace'}; ${caseInsensitive ? 'ignore case' : 'case-sensitive'}. Matched pairs with ignored differences: ${ignored}.`, onlyChanges.querySelector('input').checked ? 'Showing changed lines only' : 'Showing all lines', '', ...(lines.length ? lines : ['No changed lines.'])].join('\n');
        const view = h('div', { class: 'diff-view' }, shown.map((o, i) => h('span', { class: o.type === 'add' ? 'd-add' : o.type === 'del' ? 'd-del' : 'd-same', text: lines[i] })));
        if (shown.length) out.set(view); else out.set('No changed lines in this view.');
        copy.disabled = download.disabled = false;
        status.set(sum.unchanged ? (ignored ? `No differences under selected rules; ${ignored} matched line pair${ignored === 1 ? '' : 's'} differ in ignored details.` : 'No differences found — the texts match.') : `${sum.add} line${sum.add === 1 ? '' : 's'} added, ${sum.del} removed, ${sum.same} matched; ${ignored} matched pair${ignored === 1 ? '' : 's'} differ in ignored details.`, sum.unchanged ? 'success' : 'info');
      } catch (e) { clearReport(); status.set(e.message, 'error'); }
    };
    root.append(
      h('div', { class: 'field-row' }, h('div', {}, field({ label: 'Original', control: a }), zoneA), h('div', {}, field({ label: 'Changed', control: b }), zoneB)),
      h('div', { class: 'switch-row' }, onlyChanges, trimDiff, caseDiff),
      h('p', { class: 'hint', text: 'A = original line, B = changed line. A dash means no line on that side. Comparison is exact by default; optional trim ignores surrounding whitespace only, and case uses Unicode lowercasing (not locale-aware case folding). Matched lines with ignored differences show both versions unless changed-only view hides them. Line endings are normalized; a final newline adds a blank line. Limits: 4,000 lines per side, 4 million table cells and 500,000 combined characters. The report is not a patch.' }),
      actionsRow(btn({ label: 'Compare', icon: 'diff', onClick: run }),
        btn({ label: 'Swap sides', variant: 'secondary', onClick: () => { versions[0]++; versions[1]++; [a.value, b.value] = [b.value, a.value]; clearReport(); status.set('Inputs swapped. Compare again.', 'info'); } }),
        btn({ label: 'Clear', variant: 'ghost', icon: 'x', onClick: () => { versions[0]++; versions[1]++; a.value = ''; b.value = ''; zoneA.clear(); zoneB.clear(); clearReport(); status.set('Cleared.'); } }), copy, download),
      status, h('br'), out.panel);
  },

  'slug-generator'(root) {
    const inp = textarea({ rows: 6, mono: false, value: '10 Great Coffee Shops in São Paulo — 2026 Edition!', placeholder: 'One title per line…' });
    const sep = segControl({ options: [{ v: '-', t: 'Hyphen (-)' }, { v: '_', t: 'Underscore (_)' }], value: '-', ariaLabel: 'Separator' });
    const stop = switchChip({ label: 'Remove stop words (a, the, of…)' });
    const keepCase = switchChip({ label: 'Keep original letter case' });
    const unique = switchChip({label:'Make slugs unique within this batch'});
    const status = statusLine('Ready.');
    const out = resultPanel({ label: 'Slugs', download:true, downloadName:'slugs.txt' });
    [sep].forEach(control => control.addEventListener('click', () => { out.placeholder(); status.set('Settings changed. Run again.', 'info'); }));
    const invalidate = () => { out.placeholder(); status.set('Input or settings changed. Run again.', 'info'); };
    const imported = listFileImport(inp, status, invalidate);
    root.addEventListener('input', invalidate);
    root.addEventListener('change', invalidate);
    const run = () => {
      imported.cancel();
      try {
        const result = batchSlugs(inp.value, {separator:sep.getValue(), lowercase:!keepCase.querySelector('input').checked, stripStopWords:stop.querySelector('input').checked, unique:unique.querySelector('input').checked});
        out.set(result.slugs.join('\n'));
        const note = result.duplicates ? ` ${result.duplicates} duplicate base slug${result.duplicates === 1 ? '' : 's'} ${unique.querySelector('input').checked ? 'suffixed within this batch' : 'remain; enable batch uniqueness if needed'}.` : '';
        status.set(`${result.slugs.length} slug${result.slugs.length === 1 ? '' : 's'} generated.${note}`, result.duplicates && !unique.querySelector('input').checked ? 'warning' : 'success');
      } catch(e) { out.placeholder(); status.set(e.message, 'error'); }
    };
    root.append(field({ label: 'Titles (one per line for batch mode)', control: inp }), field({label:'Load text file (optional)',control:imported.file,hint:'Local UTF-8 .txt or .md; up to 4,000,000 bytes, 1,000,000 UTF-16 code units and 50,000 lines.'}),
      h('div', { class: 'field-row', style: 'align-items:end' },
        field({ label: 'Separator', control: sep }),
        field({ label: 'Options', control: h('div', { class: 'switch-row' }, stop, keepCase, unique) })),
      h('p',{class:'hint',text:'Blank title lines are skipped; titles without letters or numbers are rejected. Batch uniqueness compares exact slugs only, not existing URLs on your site. Non-ASCII slugs may require percent encoding. Check your CMS routing and redirects before changing live URLs.'}),
      actionsRow(btn({ label: 'Generate slugs', icon: 'anchor', onClick: run }),
        btn({ label: 'Clear', variant: 'ghost', icon: 'x', onClick: () => { imported.cancel(); inp.value = ''; out.placeholder(); status.set('Cleared.'); } })),
      status, h('br'), out.panel, privacyNote('Text and files are processed locally in your browser.'));
  },

  'lorem-ipsum-generator'(root) {
    const unit = segControl({ options: [{ v: 'paragraphs', t: 'Paragraphs' }, { v: 'sentences', t: 'Sentences' }, { v: 'words', t: 'Words' }], value: 'paragraphs', ariaLabel: 'Unit' });
    const count = input({ type: 'number', min: 1, max: 100, value: '3' });
    const status = statusLine('Ready.');
    const out = resultPanel({ label: 'Placeholder text' });
    const gen = () => {
      const n = Math.max(1, Math.min(100, Math.floor(Number(count.value) || 1)));
      count.value = String(n);
      const text = lorem({ unit: unit.getValue(), count: n });
      out.set(text);
      status.set(`Generated ${n} ${unit.getValue().replace(/s$/, '')}${n === 1 ? '' : 's'} of Lorem Ipsum.`, 'success');
    };
    root.append(
      h('div', { class: 'field-row', style: 'align-items:end' },
        field({ label: 'Generate', control: unit }),
        field({ label: 'How many (1–100)', control: count })),
      actionsRow(btn({ label: 'Generate', icon: 'quote', onClick: gen }),
        btn({ label: 'Regenerate', variant: 'secondary', icon: 'refresh', onClick: gen })),
      status, h('br'), out.panel);
    gen();
  },

  'morse-code-translator'(root) {
    const mode = segControl({ options: [{ v: 'encode', t: 'Text → Morse' }, { v: 'decode', t: 'Morse → Text' }], value: 'encode', ariaLabel: 'Direction' });
    const inp = textarea({ rows: 5, mono: false, placeholder: 'Type text, e.g. SOS', value: 'SOS' });
    const status = statusLine('Letters are separated by spaces, words by “ / ”. Press Play to hear it.');
    const out = resultPanel({ label: 'Translation' });
    let lastMorse = '';
    const run = () => {
      try {
        if (mode.getValue() === 'encode') {
          lastMorse = textToMorse(inp.value);
          out.set(lastMorse || '—');
          if (inp.value.trim()) status.set('Encoded ✓', 'success');
        } else {
          lastMorse = inp.value.trim();
          out.set(morseToText(inp.value) || '—');
          if (inp.value.trim()) status.set('Decoded ✓', 'success');
        }
      } catch (e) { lastMorse = ''; out.placeholder(); status.set(e.message, 'error'); }
    };
    let audioCtx = null;
    let playing = false;
    const play = () => {
      if (!lastMorse) { status.set('Nothing to play yet — enter text or code first.', 'warning'); return; }
      if (playing) return;
      try {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AC) { status.set('Audio playback is not available in this browser.', 'warning'); return; }
        audioCtx = audioCtx || new AC();
        audioCtx.resume();
        playing = true;
        const unit = 0.07; // seconds per dot
        let t = audioCtx.currentTime + 0.05;
        const beep = (dur) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.frequency.value = 650;
          osc.connect(gain); gain.connect(audioCtx.destination);
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.exponentialRampToValueAtTime(0.35, t + 0.008);
          osc.start(t);
          gain.gain.setValueAtTime(0.35, t + dur - 0.008);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          osc.stop(t + dur);
          t += dur + unit;
        };
        for (const ch of lastMorse) {
          if (ch === '.') beep(unit);
          else if (ch === '-') beep(unit * 3);
          else if (ch === ' ') t += unit * 2; // +1 trailing gap = 3-unit letter gap
          else if (ch === '/') t += unit * 4; // word gap
        }
        status.set('Playing…', 'info');
        setTimeout(() => { playing = false; status.set('Played ✓', 'success'); }, Math.max(50, (t - audioCtx.currentTime) * 1000));
      } catch { playing = false; status.set('Could not play audio here.', 'warning'); }
    };
    inp.addEventListener('input', run);
    mode.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => setTimeout(() => {
      inp.placeholder = mode.getValue() === 'encode' ? 'Type text, e.g. SOS' : 'Type Morse, e.g. ... --- ...';
      run();
    }, 0)));
    root.append(field({ label: 'Direction', control: mode }),
      field({ label: 'Input', control: inp }),
      actionsRow(
        btn({ label: 'Translate', icon: 'morse', onClick: run }),
        btn({ label: 'Play sound', variant: 'secondary', icon: 'volume', onClick: play }),
        btn({ label: 'Clear', variant: 'ghost', icon: 'x', onClick: () => { inp.value = ''; lastMorse = ''; out.placeholder(); status.set('Cleared.'); } })),
      status, h('br'), out.panel,
      privacyNote('Translation and sound playback happen locally in your browser.'));
    run();
  },
};

export function mount(id) {
  import('../ui.js').then(({ mountTool }) => mountTool(id, defs));
}

export const __test = { textStats, convertCase, dedupeLines, sortLines, sortItems, sortDelimited, diffLines, diffSummary, slugify, lorem, textToMorse, morseToText };
