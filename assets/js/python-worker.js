// =============================================================================
// iHaveTools — Isolated Python 3 Web Worker powered by Pyodide WebAssembly.
// Loaded on demand only when the user runs Python code in the playground.
// =============================================================================
/* global importScripts, loadPyodide */

const PYODIDE_VERSION = 'v0.26.4';
const PYODIDE_BASE = `https://cdn.jsdelivr.net/pyodide/${PYODIDE_VERSION}/full/`;
const MAX_OUTPUT_CHARS = 200000;

let pyodideReady = null;
let pyodideInstance = null;

async function ensurePyodide() {
  if (pyodideInstance) return pyodideInstance;
  if (!pyodideReady) {
    pyodideReady = (async () => {
      self.postMessage({
        type: 'status',
        phase: 'loading',
        message: 'Downloading Python 3 WebAssembly runtime from jsDelivr (cached by your browser after first load)…',
      });
      importScripts(`${PYODIDE_BASE}pyodide.js`);
      const py = await loadPyodide({ indexURL: PYODIDE_BASE });
      const version = py.runPython('import sys; f"{sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro}"');
      pyodideInstance = py;
      self.postMessage({ type: 'status', phase: 'ready', version });
      return py;
    })().catch((err) => {
      pyodideReady = null;
      throw err;
    });
  }
  return pyodideReady;
}

self.onmessage = async (event) => {
  const { type, runId, code } = event.data || {};
  if (type !== 'run') return;

  let stdout = '';
  let stderr = '';
  let truncated = false;

  const appendOut = (chunk, isErr) => {
    const text = String(chunk);
    if (stdout.length + stderr.length >= MAX_OUTPUT_CHARS) {
      truncated = true;
      return;
    }
    const remaining = MAX_OUTPUT_CHARS - (stdout.length + stderr.length);
    const slice = text.length > remaining ? (truncated = true, text.slice(0, remaining)) : text;
    if (isErr) stderr += slice;
    else stdout += slice;
  };

  try {
    const py = await ensurePyodide();
    self.postMessage({ type: 'status', phase: 'running', runId });

    py.setStdout({ batched: (line) => appendOut(`${line}\n`, false) });
    py.setStderr({ batched: (line) => appendOut(`${line}\n`, true) });

    const globals = py.globals.get('dict')();
    const t0 = performance.now();
    try {
      await py.runPythonAsync(String(code || ''), { globals });
      const elapsedMs = Math.max(0, performance.now() - t0);
      self.postMessage({
        type: 'done',
        runId,
        ok: true,
        stdout,
        stderr,
        truncated,
        elapsedMs,
      });
    } catch (err) {
      const elapsedMs = Math.max(0, performance.now() - t0);
      appendOut(`${err && err.message ? err.message : String(err)}\n`, true);
      self.postMessage({
        type: 'done',
        runId,
        ok: false,
        stdout,
        stderr,
        truncated,
        elapsedMs,
      });
    } finally {
      try { globals.destroy(); } catch { /* ignore */ }
    }
  } catch (err) {
    self.postMessage({
      type: 'done',
      runId,
      ok: false,
      stdout,
      stderr: `Could not initialize Python 3 runtime: ${err && err.message ? err.message : String(err)}\nCheck your internet connection and try again.`,
      truncated: false,
      elapsedMs: 0,
    });
  }
};
