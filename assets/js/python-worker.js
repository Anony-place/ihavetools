// Real CPython 3 (Pyodide), served from the versioned, same-origin bundle.
// A worker keeps normal calculations off the UI thread; it is not a security
// sandbox for untrusted programs. The caller must terminate timed-out workers.
/* global importScripts, loadPyodide */
const PYODIDE_BASE = new URL('../vendor/pyodide-0.27.7/', self.location.href).href;
const MAX_OUTPUT_CHARS = 200000;
let pyodideReady = null;
let pyodideInstance = null;
let active = false;

async function ensurePyodide(runId) {
  if (pyodideInstance) return pyodideInstance;
  if (!pyodideReady) {
    pyodideReady = (async () => {
      self.postMessage({ type: 'status', runId, phase: 'loading', message: 'Loading the locally hosted Python 3 WebAssembly runtime (first run may take a few seconds)…' });
      importScripts(`${PYODIDE_BASE}pyodide.js`);
      const py = await loadPyodide({ indexURL: PYODIDE_BASE });
      const version = py.runPython('import sys; f"{sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro}"');
      pyodideInstance = py;
      self.postMessage({ type: 'status', runId, phase: 'ready', version });
      return py;
    })().catch(err => { pyodideReady = null; throw err; });
  }
  return pyodideReady;
}

self.onmessage = async event => {
  const { type, runId, code, stdin = '', inputBuffer = null } = event.data || {};
  if (type !== 'run' || active) return;
  active = true;
  let stdout = '', stderr = '', transcript = '', truncated = false, waitMs = 0;
  const appendOut = (chunk, isErr) => {
    const text = String(chunk), remaining = MAX_OUTPUT_CHARS - stdout.length - stderr.length;
    if (text.length > remaining) truncated = true;
    if (remaining > 0) {
      const part = text.slice(0, remaining);
      transcript += part;
      if (isErr) stderr += part;
      else stdout += part;
    }
  };
  // Write raw UTF-8 chunks instead of batched lines; preserve partial prompts
  // and print(..., end='') exactly, even with non-ASCII characters.
  const outDecoder = new TextDecoder(), errDecoder = new TextDecoder();
  const writeOutput = (bytes, isErr) => {
    appendOut((isErr ? errDecoder : outDecoder).decode(bytes, { stream: true }), isErr);
    return bytes.length;
  };
  const supplied = stdin === '' ? [] : stdin.replace(/\r\n?/g, '\n').split('\n');
  let suppliedIndex = 0, reachedEof = false;
  const shared = typeof SharedArrayBuffer !== 'undefined' && inputBuffer instanceof SharedArrayBuffer && inputBuffer.byteLength > 8;
  const signal = shared ? new Int32Array(inputBuffer, 0, 2) : null;
  const bytes = shared ? new Uint8Array(inputBuffer, 8) : null;
  const readLine = () => {
    if (reachedEof) return undefined;
    if (suppliedIndex < supplied.length) return supplied[suppliedIndex++];
    if (!signal) { reachedEof = true; return undefined; }
    Atomics.store(signal, 0, 0);
    Atomics.store(signal, 1, 0);
    self.postMessage({ type: 'stdin', runId, stdout, stderr, transcript, truncated });
    const started = performance.now();
    // Atomics.wait is safe in a worker. The UI owns the timeout and can
    // terminate this blocked worker immediately; it never blocks the UI.
    while (Atomics.load(signal, 0) === 0) Atomics.wait(signal, 0, 0);
    waitMs += performance.now() - started;
    if (Atomics.load(signal, 0) !== 1) { reachedEof = true; return undefined; }
    const length = Atomics.load(signal, 1);
    if (length < 0 || length > bytes.length) throw new Error('Invalid input length.');
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes.slice(0, length));
  };
  let started = null, globals;
  let ok = false;
  try {
    const py = await ensurePyodide(runId);
    self.postMessage({ type: 'status', phase: 'running', runId });
    py.setStdin({ stdin: readLine, isatty: true });
    py.setStdout({ write: bytes => writeOutput(bytes, false), isatty: true });
    py.setStderr({ write: bytes => writeOutput(bytes, true), isatty: true });
    globals = py.globals.get('dict')();
    started = performance.now();
    await py.runPythonAsync(String(code || ''), { globals });
    ok = true;
  } catch (err) {
    const message = err?.message || String(err);
    appendOut(started === null ? `Could not initialize Python runtime: ${message}\n` : `${message}\n`, true);
  } finally {
    appendOut(outDecoder.decode(), false);
    appendOut(errDecoder.decode(), true);
    try { globals?.destroy(); } catch { /* ignore cleanup errors */ }
    active = false;
    self.postMessage({ type: 'done', runId, ok, stdout, stderr, transcript, truncated,
      elapsedMs: started === null ? 0 : Math.max(0, performance.now() - started - waitMs) });
  }
};
