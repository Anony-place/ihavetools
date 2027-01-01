// =============================================================================
// iHaveTools — Isolated JavaScript Sandbox Web Worker (ES2024).
// Executes user JavaScript off the main UI thread with captured console output.
// =============================================================================

const MAX_OUTPUT_CHARS = 200000;
const MAX_LOG_LINES = 1000;
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

// Bound formatting work and avoid materializing entire Map/Set collections.
function formatValue(value, limit = MAX_OUTPUT_CHARS) {
  let remaining = Math.max(0, limit), nodes = 0, clipped = false;
  const ancestors = new WeakSet();
  const take = value => {
    const text = String(value);
    if (text.length > remaining) clipped = true;
    const part = text.slice(0, remaining); remaining -= part.length; return part;
  };
  const render = (val, depth = 0) => {
    if (remaining <= 0 || ++nodes > 2000) { clipped = true; return ''; }
    if (val === null) return take('null');
    if (val === undefined) return take('undefined');
    const type = typeof val;
    if (type === 'string') {
      if (!depth) return take(val);
      // JSON quoting can expand text; pretruncate before allocating escapes.
      if (val.length > remaining) clipped = true;
      return take(JSON.stringify(val.slice(0, remaining)));
    }
    if (type === 'number' || type === 'boolean' || type === 'symbol') return take(String(val));
    if (type === 'bigint') return take(`${val}n`);
    if (type === 'function') return take(`[Function${val.name ? `: ${val.name}` : ''}]`);
    if (val instanceof Error) return take(val.stack || `${val.name}: ${val.message}`);
    if (val instanceof Date) return take(Number.isNaN(val.getTime()) ? 'Invalid Date' : val.toISOString());
    if (val instanceof RegExp) return take(val.toString());
    if (depth >= 4) { clipped = true; return take(Array.isArray(val) ? `[Array(${val.length})]` : '[Object]'); }
    if (ancestors.has(val)) return take('[Circular]');
    ancestors.add(val);
    let out = '', count = 0;
    const add = part => { out += take(part); };
    const more = () => { clipped = true; add('…'); };
    try {
      if (val instanceof Map) {
        add(`Map(${val.size}) { `);
        for (const [key, item] of val) { if (count >= 50 || remaining <= 0) { more(); break; } if (count++) add(', '); out += render(key, depth + 1); add(' => '); out += render(item, depth + 1); }
        add(' }');
      } else if (val instanceof Set) {
        add(`Set(${val.size}) { `);
        for (const item of val) { if (count >= 50 || remaining <= 0) { more(); break; } if (count++) add(', '); out += render(item, depth + 1); }
        add(' }');
      } else if (Array.isArray(val)) {
        add('[');
        for (const item of val) { if (count >= 100 || remaining <= 0) { more(); break; } if (count++) add(', '); out += render(item, depth + 1); }
        add(']');
      } else {
        add('{ ');
        for (const key in val) {
          if (!Object.hasOwn(val, key)) continue;
          if (count >= 50 || remaining <= 0) { more(); break; }
          if (count++) add(', ');
          add(key); add(': '); out += render(val[key], depth + 1);
        }
        add(' }');
      }
    } finally { ancestors.delete(val); }
    return out;
  };
  return { text: render(value), clipped };
}

self.onmessage = async (event) => {
  const { type, runId, code } = event.data || {};
  if (type !== 'run') return;

  const logs = [];
  let charCount = 0;
  let truncated = false;

  const pushLog = (level, args) => {
    if (charCount >= MAX_OUTPUT_CHARS || logs.length >= MAX_LOG_LINES) { truncated = true; return; }
    let text = '';
    for (let i = 0; i < args.length; i++) {
      if (i >= 100 || text.length >= MAX_OUTPUT_CHARS - charCount) { truncated = true; break; }
      if (i) text += ' ';
      const formatted = formatValue(args[i], MAX_OUTPUT_CHARS - charCount - text.length);
      text += formatted.text; if (formatted.clipped) truncated = true;
    }
    const remaining = MAX_OUTPUT_CHARS - charCount;
    if (text.length > remaining) truncated = true;
    text = text.slice(0, remaining);
    charCount += text.length + 1; // even an empty log consumes one line
    logs.push({ level, text });
  };

  const sandboxConsole = {
    log: (...args) => pushLog('log', args),
    info: (...args) => pushLog('info', args),
    warn: (...args) => pushLog('warn', args),
    error: (...args) => pushLog('error', args),
    table: (data) => pushLog('log', [data]),
    clear: () => { logs.length = 0; charCount = 0; truncated = false; },
  };

  const t0 = performance.now();
  try {
    const fn = new AsyncFunction('console', 'importScripts', `"use strict";\n${String(code || '')}`);
    const ret = await fn(sandboxConsole, () => { throw new Error('importScripts is disabled in this sandbox.'); });
    const elapsedMs = Math.max(0, performance.now() - t0);
    const result = ret === undefined ? null : formatValue(ret, Math.max(0, MAX_OUTPUT_CHARS - charCount));
    if (result?.clipped) truncated = true;
    self.postMessage({
      type: 'done',
      runId,
      ok: true,
      logs,
      returnValue: result === null ? null : result.text,
      error: null,
      truncated,
      elapsedMs,
    });
  } catch (err) {
    const elapsedMs = Math.max(0, performance.now() - t0);
    self.postMessage({
      type: 'done',
      runId,
      ok: false,
      logs,
      returnValue: null,
      error: (err && err.stack ? err.stack : String(err)).slice(0, Math.max(0, MAX_OUTPUT_CHARS - charCount)),
      truncated,
      elapsedMs,
    });
  }
};
