import { useState } from 'react';
import { runCode, supportsRun } from '../utils/pyodideRunner';

const PYTHON_KEYWORDS = new Set([
  'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def',
  'del', 'elif', 'else', 'except', 'False', 'finally', 'for', 'from', 'global',
  'if', 'import', 'in', 'is', 'lambda', 'None', 'nonlocal', 'not', 'or', 'pass',
  'raise', 'return', 'True', 'try', 'while', 'with', 'yield',
]);
const JAVASCRIPT_KEYWORDS = new Set([
  'as', 'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue',
  'default', 'delete', 'else', 'export', 'extends', 'false', 'finally', 'for',
  'from', 'function', 'if', 'import', 'in', 'instanceof', 'let', 'new', 'null',
  'return', 'static', 'super', 'switch', 'this', 'throw', 'true', 'try', 'typeof',
  'undefined', 'var', 'void', 'while', 'yield', 'public', 'private', 'protected',
  'int', 'long', 'float', 'double', 'char', 'bool', 'boolean', 'String', 'include',
  'using', 'namespace', 'std',
]);
const PYTHON_TOKENS = /(#[^\n]*|"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:and|as|assert|async|await|break|class|continue|def|del|elif|else|except|False|finally|for|from|global|if|import|in|is|lambda|None|nonlocal|not|or|pass|raise|return|True|try|while|with|yield)\b|\b(?:0[xX][\da-fA-F_]+|0[bBoO][\da-fA-F_]+|\d[\d_]*(?:\.[\d_]*)?(?:[eE][+-]?[\d_]+)?)\b)/g;
const C_STYLE_TOKENS = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:as|async|await|break|case|catch|class|const|continue|default|delete|else|export|extends|false|finally|for|from|function|if|import|in|instanceof|let|new|null|return|static|super|switch|this|throw|true|try|typeof|undefined|var|void|while|yield|public|private|protected|int|long|float|double|char|bool|boolean|String|include|using|namespace|std)\b|\b(?:0[xX][\da-fA-F_]+|\d[\d_]*(?:\.[\d_]*)?(?:[eE][+-]?[\d_]+)?)\b)/g;

function highlightCode(code, language) {
  const source = String(code ?? '');
  const isPython = ['python', 'py'].includes(String(language).toLowerCase());
  const isCodeLanguage = isPython
    || ['javascript', 'js', 'java', 'cpp', 'c', 'typescript', 'ts'].includes(String(language).toLowerCase());

  if (!isCodeLanguage) return source;

  const tokens = source.split(isPython ? PYTHON_TOKENS : C_STYLE_TOKENS);
  const keywords = isPython ? PYTHON_KEYWORDS : JAVASCRIPT_KEYWORDS;

  return tokens.map((token, index) => {
    if (!token) return null;

    let tokenType = '';
    if ((isPython && token.startsWith('#'))
      || (!isPython && (token.startsWith('//') || token.startsWith('/*')))) {
      tokenType = 'comment';
    } else if (['"', "'", '`'].includes(token[0])) {
      tokenType = 'string';
    } else if (/^(?:\d|\.\d)/.test(token)) {
      tokenType = 'number';
    } else if (keywords.has(token)) {
      tokenType = 'keyword';
    }

    return tokenType
      ? <span className={`syntax-token-${tokenType}`} key={index}>{token}</span>
      : token;
  });
}

function getTraceType(line) {
  if (/^\s*step\b/i.test(line)) return 'step';
  if (/->/.test(line)) return 'transition';
  if (/✓|\bpassed\b/i.test(line)) return 'passed';
  return '';
}

export default function CodeBlock({ code, language = 'code', variant = 'source' }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const [runState, setRunState] = useState('idle');
  const [runResult, setRunResult] = useState(null);
  const isRunnable = variant !== 'output' && supportsRun(language);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopyError('');
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch (error) {
      console.error('Failed to copy code:', error);
      setCopyError('Could not copy code. Check clipboard permissions.');
    }
  };

  const handleRun = async () => {
    if (runState !== 'idle') return;

    setRunResult(null);
    setRunState('running');
    try {
      const result = await runCode(code, language, setRunState);
      setRunResult(result);
    } catch (error) {
      setRunResult({
        output: '',
        error: error?.message || String(error),
        durationMs: 0,
      });
    } finally {
      setRunState('idle');
    }
  };

  const outputLines = runResult?.output ? runResult.output.split(/\r?\n/) : [];

  return (
    <div className={`code-block ${variant === 'output' ? 'code-block-output' : ''}`}>
      <div className="code-block-toolbar">
        <span>{language}</span>
        <div className="code-block-toolbar-actions">
          {isRunnable && (
            <button
              type="button"
              onClick={handleRun}
              className="code-run-button"
              disabled={runState !== 'idle'}
              aria-label={runState === 'loading-python' ? 'Loading Python runtime' : 'Run code'}
            >
              {runState === 'loading-python'
                ? 'Loading Python...'
                : runState === 'running'
                  ? 'Running...'
                  : '▶ Run'}
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="code-copy-button"
            aria-label="Copy code"
            title="Copy code"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {copied ? (
                <path d="m4.5 10.5 3.2 3.2 7.8-7.8" />
              ) : (
                <>
                  <rect x="7" y="6" width="9" height="11" rx="1.5" />
                  <path d="M7 8H5.5A1.5 1.5 0 0 0 4 9.5v6A1.5 1.5 0 0 0 5.5 17H7" />
                  <path d="M10 6V4.5A1.5 1.5 0 0 1 11.5 3h2A1.5 1.5 0 0 1 15 4.5V6" />
                </>
              )}
            </svg>
          </button>
        </div>
      </div>
      <pre className="code-block-content">
        <code>{highlightCode(code, language)}</code>
      </pre>
      {runResult && (
        <section className="code-run-panel" aria-label="Code execution output" aria-live="polite">
          <div className="code-run-panel-header">
            <span>Output</span>
            <div className="code-run-panel-actions">
              <span className="code-run-duration">{runResult.durationMs} ms</span>
              <button
                type="button"
                className="code-run-clear"
                onClick={() => setRunResult(null)}
                aria-label="Clear output"
                title="Clear output"
              >
                ×
              </button>
            </div>
          </div>
          <div className={`code-run-output${runResult.error ? ' has-error' : ''}`}>
            {outputLines.length > 0 ? outputLines.map((line, index) => {
              const traceType = getTraceType(line);
              return (
                <div className={`code-run-line${traceType ? ` is-${traceType}` : ''}`} key={`${index}-${line}`}>
                  {traceType && (
                    <span className="code-run-line-badge">
                      {traceType === 'passed' ? 'PASS' : traceType === 'step' ? 'STEP' : 'TRACE'}
                    </span>
                  )}
                  <code>{line || ' '}</code>
                </div>
              );
            }) : !runResult.error && (
              <p className="code-run-empty">No output produced.</p>
            )}
            {runResult.error && <pre className="code-run-error">{runResult.error}</pre>}
          </div>
        </section>
      )}
      {copyError && <p className="code-copy-error" role="status">{copyError}</p>}
    </div>
  );
}
