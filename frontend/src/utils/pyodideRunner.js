const PYODIDE_BASE_URL = 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/';
const PYODIDE_SCRIPT_URL = `${PYODIDE_BASE_URL}pyodide.js`;
const JAVASCRIPT_TIMEOUT_MS = 10000;

let pyodideInstance = null;
let pyodidePromise = null;
let pyodideScriptPromise = null;
let activeStdout = null;
let activeStderr = null;
let pyodideStreamsConfigured = false;
let pythonExecutionQueue = Promise.resolve();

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

function getNow() {
  return globalThis.performance?.now?.() ?? Date.now();
}

function getErrorMessage(error) {
  return error?.message || String(error);
}

function loadPyodideScript() {
  if (typeof window.loadPyodide === 'function') return Promise.resolve();
  if (pyodideScriptPromise) return pyodideScriptPromise;

  pyodideScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = PYODIDE_SCRIPT_URL;
    script.async = true;
    script.dataset.pyodideRunner = 'true';
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error('Could not load the Python runtime from the Pyodide CDN.'));
    };
    document.head.appendChild(script);
  }).catch((error) => {
    pyodideScriptPromise = null;
    throw error;
  });

  return pyodideScriptPromise;
}

function getPyodide() {
  if (pyodideInstance) return Promise.resolve(pyodideInstance);
  if (pyodidePromise) return pyodidePromise;

  pyodidePromise = loadPyodideScript()
    .then(() => {
      if (typeof window.loadPyodide !== 'function') {
        throw new Error('The Pyodide runtime did not initialize correctly.');
      }
      return window.loadPyodide({ indexURL: PYODIDE_BASE_URL });
    })
    .then((pyodide) => {
      pyodideInstance = pyodide;
      return pyodide;
    })
    .catch((error) => {
      pyodidePromise = null;
      throw error;
    });

  return pyodidePromise;
}

function configurePyodideStreams(pyodide) {
  if (pyodideStreamsConfigured) return;

  pyodide.setStdout({
    batched: (text) => {
      if (activeStdout) activeStdout.push(text);
    },
  });
  pyodide.setStderr({
    batched: (text) => {
      if (activeStderr) activeStderr.push(text);
    },
  });
  pyodideStreamsConfigured = true;
}

async function runPython(code, onStatus) {
  if (!pyodideInstance) onStatus('loading-python');
  const pyodide = await getPyodide();
  configurePyodideStreams(pyodide);
  onStatus('running');

  const execution = async () => {
    const stdout = [];
    const stderr = [];
    activeStdout = stdout;
    activeStderr = stderr;
    const startedAt = getNow();
    let error = null;

    try {
      const result = await pyodide.runPythonAsync(code);
      if (result && typeof result.destroy === 'function') result.destroy();
    } catch (runError) {
      error = getErrorMessage(runError);
    } finally {
      activeStdout = null;
      activeStderr = null;
    }

    return {
      output: stdout.join('\n'),
      error: error || (stderr.length ? stderr.join('\n') : null),
      durationMs: Math.round(getNow() - startedAt),
    };
  };

  const queuedExecution = pythonExecutionQueue.then(execution, execution);
  pythonExecutionQueue = queuedExecution.then(() => undefined, () => undefined);
  return queuedExecution;
}

function runJavaScript(code) {
  const startedAt = getNow();

  return new Promise((resolve) => {
    let worker;
    let objectUrl;
    let timeoutId;
    let finished = false;

    const finish = ({ output = '', error = null }) => {
      if (finished) return;
      finished = true;
      if (timeoutId) window.clearTimeout(timeoutId);
      if (worker) worker.terminate();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      resolve({
        output,
        error,
        durationMs: Math.round(getNow() - startedAt),
      });
    };

    try {
      objectUrl = URL.createObjectURL(new Blob([javascriptWorkerSource], { type: 'text/javascript' }));
      worker = new Worker(objectUrl);
      worker.onmessage = (event) => finish(event.data);
      worker.onerror = (event) => {
        event.preventDefault();
        finish({ error: event.message || 'The JavaScript runner failed.' });
      };
      timeoutId = window.setTimeout(
        () => finish({ error: `Execution timed out after ${JAVASCRIPT_TIMEOUT_MS / 1000} seconds.` }),
        JAVASCRIPT_TIMEOUT_MS,
      );
      worker.postMessage(code);
    } catch (error) {
      finish({ error: getErrorMessage(error) });
    }
  });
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
