// =============================================================================
// iHaveTools — Isolated JavaScript Sandbox Web Worker (ES2024).
// Executes user JavaScript off the main UI thread with captured console output.
// =============================================================================

const MAX_OUTPUT_CHARS = 200000;
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

function formatValue(val, depth = 0, seen = new WeakSet()) {
  if (val === null) return 'null';
  if (val === undefined) return 'undefined';
  const t = typeof val;
  if (t === 'string') return depth === 0 ? val : JSON.stringify(val);
  if (t === 'number' || t === 'boolean' || t === 'symbol') return String(val);
  if (t === 'bigint') return `${val}n`;
  if (t === 'function') return `[Function${val.name ? `: ${val.name}` : ''}]`;
  if (val instanceof Error) return val.stack || `${val.name}: ${val.message}`;
  if (val instanceof Date) return Number.isNaN(val.getTime()) ? 'Invalid Date' : val.toISOString();
  if (val instanceof RegExp) return val.toString();
  if (depth >= 4) return Array.isArray(val) ? `[Array(${val.length})]` : '[Object]';

  if (typeof val === 'object') {
    if (seen.has(val)) return '[Circular]';
    seen.add(val);
    if (val instanceof Map) {
      const entries = [...val.entries()].slice(0, 50).map(([k, v]) => `${formatValue(k, depth + 1, seen)} => ${formatValue(v, depth + 1, seen)}`);
      return `Map(${val.size}) { ${entries.join(', ')}${val.size > 50 ? ', …' : ''} }`;
    }
    if (val instanceof Set) {
      const items = [...val.values()].slice(0, 50).map((v) => formatValue(v, depth + 1, seen));
      return `Set(${val.size}) { ${items.join(', ')}${val.size > 50 ? ', …' : ''} }`;
    }
    if (Array.isArray(val)) {
      const items = val.slice(0, 100).map((v) => formatValue(v, depth + 1, seen));
      return `[${items.join(', ')}${val.length > 100 ? `, … (+${val.length - 100} more)` : ''}]`;
    }
    const keys = Object.keys(val);
    const pairs = keys.slice(0, 50).map((k) => `${k}: ${formatValue(val[k], depth + 1, seen)}`);
    return `{ ${pairs.join(', ')}${keys.length > 50 ? `, … (+${keys.length - 50} more)` : ''} }`;
  }
  return String(val);
}

self.onmessage = async (event) => {
  const { type, runId, code } = event.data || {};
  if (type !== 'run') return;

  const logs = [];
  let charCount = 0;
  let truncated = false;

  const pushLog = (level, args) => {
    if (charCount >= MAX_OUTPUT_CHARS) {
      truncated = true;
      return;
    }
    const text = args.map((a) => formatValue(a, 0)).join(' ');
    const remaining = MAX_OUTPUT_CHARS - charCount;
    const clipped = text.length > remaining ? (truncated = true, text.slice(0, remaining)) : text;
    charCount += clipped.length;
    logs.push({ level, text: clipped });
  };

  const sandboxConsole = {
    log: (...args) => pushLog('log', args),
    info: (...args) => pushLog('info', args),
    warn: (...args) => pushLog('warn', args),
    error: (...args) => pushLog('error', args),
    table: (data) => pushLog('log', [formatValue(data, 0)]),
    clear: () => { logs.length = 0; charCount = 0; truncated = false; },
  };

  const t0 = performance.now();
  try {
    const fn = new AsyncFunction('console', 'importScripts', `"use strict";\n${String(code || '')}`);
    const ret = await fn(sandboxConsole, () => { throw new Error('importScripts is disabled in this sandbox.'); });
    const elapsedMs = Math.max(0, performance.now() - t0);
    self.postMessage({
      type: 'done',
      runId,
      ok: true,
      logs,
      returnValue: ret === undefined ? null : formatValue(ret, 0),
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
      error: err && err.stack ? err.stack : String(err),
      truncated,
      elapsedMs,
    });
  }
};
