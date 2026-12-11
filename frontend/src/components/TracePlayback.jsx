import { useMemo, useState } from 'react';

function parseTraceTable(content) {
  const lines = String(content || '').split(/\r?\n/).map((line) => line.trim());
  const headerIndex = lines.findIndex((line) => (
    line.startsWith('|') && /low/i.test(line) && /high/i.test(line) && /mid/i.test(line)
  ));
  if (headerIndex < 0) return null;

  const headers = lines[headerIndex].split('|').map((cell) => cell.trim()).filter(Boolean);
  const rows = lines.slice(headerIndex + 1)
    .filter((line) => line.startsWith('|') && !/^\|[\s:|-]+\|?$/.test(line))
    .map((line) => line.split('|').map((cell) => cell.trim()).filter(Boolean))
    .filter((cells) => cells.length === headers.length);
  const arrayMatch = String(content || '').match(/\[\s*-?\d+(?:\s*,\s*-?\d+)*\s*\]/);
  const values = arrayMatch
    ? arrayMatch[0].slice(1, -1).split(',').map((value) => value.trim())
    : [];
  return rows.length ? { headers, rows, values } : null;
}

export default function TracePlayback({ content }) {
  const trace = useMemo(() => parseTraceTable(content), [content]);
  const [step, setStep] = useState(0);
  if (!trace) return null;

  const valuesByLabel = Object.fromEntries(
    trace.headers.map((header, index) => [header.toLowerCase(), trace.rows[step][index]]),
  );
  const markers = new Map([
    ['low', Number(valuesByLabel.low)],
    ['mid', Number(valuesByLabel.mid)],
    ['high', Number(valuesByLabel.high)],
  ]);
  const currentStep = trace.rows[step];

  return (
    <section className="trace-playback" aria-label="Interactive algorithm trace">
      {trace.values.length > 0 && (
        <div className="trace-array" aria-label={`Array at step ${step + 1}`}>
          {trace.values.map((value, index) => {
            const labels = ['low', 'mid', 'high'].filter((label) => markers.get(label) === index);
            return (
              <span className="trace-array-cell" key={`${index}-${value}`}>
                {labels.length > 0 && <span className="trace-array-markers">{labels.join('/')}</span>}
                <code>{value}</code>
              </span>
            );
          })}
        </div>
      )}
      <div className="markdown-table-scroll">
        <table className="markdown-table">
          <thead>
            <tr>{trace.headers.map((header) => <th key={header}>{header}</th>)}</tr>
          </thead>
          <tbody>
            {trace.rows.map((row, index) => (
              <tr key={`${index}-${row.join('-')}`} aria-current={index === step ? 'step' : undefined}>
                {row.map((cell, cellIndex) => <td key={`${cellIndex}-${cell}`}>{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="trace-playback-controls">
        <button type="button" onClick={() => setStep((current) => Math.max(0, current - 1))} disabled={step === 0}>
          Previous step
        </button>
        <span aria-live="polite">Step {step + 1} of {trace.rows.length}</span>
        <button
          type="button"
          onClick={() => setStep((current) => Math.min(trace.rows.length - 1, current + 1))}
          disabled={step === trace.rows.length - 1}
        >
          Next step
        </button>
      </div>
      <p className="sr-only" aria-live="polite">{currentStep.join(', ')}</p>
    </section>
  );
}
