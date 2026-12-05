import { useState } from 'react';

export default function CodeBlock({ code, language = 'code', variant = 'source' }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');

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

  return (
    <div className={`code-block ${variant === 'output' ? 'code-block-output' : ''}`}>
      <div className="code-block-toolbar">
        <span>{language}</span>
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
      <pre className="code-block-content">
        <code>{code}</code>
      </pre>
      {copyError && <p className="code-copy-error" role="status">{copyError}</p>}
    </div>
  );
}
