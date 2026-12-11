const PYODIDE_BASE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/';
const JAVASCRIPT_TIMEOUT_MS = 10000;
const PYTHON_TIMEOUT_MS = 30000;

const javascriptWorkerSource = `
self.onmessage = async (event) => {
  const output = [];
  const formatValue = (value) => {
    if (typeof value === 'string') return value;
    if (value instanceof Error) return value.stack || value.message;
    try {
      const serialized = JSON.stringify(value);
      return serialized === undefined ? String(value) : serialized;
    } catch {
      return String(value);
    }
  };
  const log = (...values) => output.push(values.map(formatValue).join(' '));
  const capturedConsole = { log, info: log, warn: log, error: log, debug: log };

  try {
    self.fetch = undefined;
    self.WebSocket = undefined;
    self.XMLHttpRequest = undefined;
    self.importScripts = undefined;
    const execute = new Function(
      'console',
      '"use strict"; return (async () => {\\n' + event.data + '\\n})();',
    );
    await execute(capturedConsole);
    self.postMessage({ output: output.join('\\n'), error: null });
  } catch (error) {
    self.postMessage({
      output: output.join('\\n'),
      error: error?.stack || error?.message || String(error),
    });
  }
};`;

const pythonWorkerSource = `
self.onmessage = async (event) => {
  const output = [];
  const errors = [];
  try {
    importScripts(event.data.baseUrl + 'pyodide.js');
    const pyodide = await loadPyodide({ indexURL: event.data.baseUrl });
    pyodide.setStdout({ batched: (text) => output.push(text) });
    pyodide.setStderr({ batched: (text) => errors.push(text) });
    self.fetch = undefined;
    self.WebSocket = undefined;
    self.XMLHttpRequest = undefined;
    self.importScripts = undefined;
    self.indexedDB = undefined;
    self.caches = undefined;
    const result = await pyodide.runPythonAsync(event.data.code);
    if (result && typeof result.destroy === 'function') result.destroy();
    self.postMessage({
      output: output.join('\\n'),
      error: errors.length ? errors.join('\\n') : null,
    });
  } catch (error) {
    self.postMessage({
      output: output.join('\\\\n'),
      error: error?.stack || error?.message || String(error),
    });
  }
};`;

function getNow() {
  return globalThis.performance?.now?.() ?? Date.now();
}

async function runPython(code, onStatus) {
  onStatus('loading-python');
  onStatus('running');
  return runInWorker(
    pythonWorkerSource,
    { code, baseUrl: PYODIDE_BASE_URL },
    PYTHON_TIMEOUT_MS,
    'Python execution timed out.',
  );
}

function runInWorker(source, payload, timeoutMs, timeoutMessage) {
  const startedAt = getNow();

  return new Promise((resolve) => {
    let worker;
    let objectUrl;
    let timeoutId;
    let finished = false;

    const finish = ({ output = '', error = null }) => {
      if (finished) return;
      finished = true;
      if (timeoutId) globalThis.clearTimeout(timeoutId);
      if (worker) worker.terminate();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      resolve({
        output,
        error,
        durationMs: Math.round(getNow() - startedAt),
      });
    };

    try {
      objectUrl = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
      worker = new Worker(objectUrl);
      worker.onmessage = (event) => finish(event.data);
      worker.onerror = (event) => {
        event.preventDefault();
        finish({ error: event.message || 'The code runner failed.' });
      };
      timeoutId = globalThis.setTimeout(
        () => finish({ error: timeoutMessage || `Execution timed out after ${timeoutMs / 1000} seconds.` }),
        timeoutMs,
      );
      worker.postMessage(payload);
    } catch (error) {
      finish({ error: error?.message || String(error) });
    }
  });
}

function runJavaScript(code) {
  return runInWorker(javascriptWorkerSource, code, JAVASCRIPT_TIMEOUT_MS);
}

export function supportsRun(language) {
  return ['python', 'py', 'javascript', 'js'].includes(String(language).toLowerCase());
}

export async function runCode(code, language, onStatus = () => {}) {
  const normalizedLanguage = String(language).toLowerCase();
  if (normalizedLanguage === 'python' || normalizedLanguage === 'py') {
    return runPython(code, onStatus);
  }
  if (normalizedLanguage === 'javascript' || normalizedLanguage === 'js') {
    onStatus('running');
    return runJavaScript(code);
  }
  throw new Error(`Running ${language} code is not supported.`);
}
