import { useState } from 'react';

export default function CodeBlock({ code, language = 'code', variant = 'source' }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopyError('');
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch (error) {
      console.error('Failed to copy code:', error);
      setCopyError('Could not copy code. Check clipboard permissions.');
    }
  };

  return (
    <div className={`code-block ${variant === 'output' ? 'code-block-output' : ''}`}>
      <div className="code-block-toolbar">
        <span>{language}</span>
        <button type="button" onClick={handleCopy} className="code-copy-button">
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      <pre className="code-block-content">
        <code>{code}</code>
      </pre>
      {copyError && <p className="code-copy-error" role="status">{copyError}</p>}
    </div>
  );
}
