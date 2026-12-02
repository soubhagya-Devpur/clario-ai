import { useState } from 'react';

/**
 * InputBox - Home view for entering a question.
 * @param {function} onGenerate - Called with (question, mode, depth) when submitted.
 * @param {boolean} loading - Whether a request is in progress.
 * @param {string|null} error - Error message to display.
 */
export default function InputBox({
  onGenerate,
  loading,
  error,
  mode,
  onModeChange,
  depth,
  onDepthChange,
}) {
  const [question, setQuestion] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!question.trim()) return;
    onGenerate(question.trim(), mode, depth);
  };

  const examples = [
    'Solve 2x + 5 = 17 step-by-step',
    'Write a React login form component',
    "Explain Newton's laws with examples",
    'Generate Python code to sort an array',
    'What is a binary search tree?',
  ];

  return (
    <div className="relative z-10 flex min-h-screen flex-col items-center justify-center px-4 pb-12 pt-28">
      <div className="mb-10 text-center animate-fade-in">
        <div className="glass-card-inner mb-6 inline-flex items-center gap-2 px-4 py-2">
          <span className="text-sm font-semibold uppercase tracking-widest text-zinc-500">
            Doubt Clarifier & Code Generator
          </span>
        </div>
        <h1 className="mb-4 text-5xl font-extrabold leading-tight text-zinc-900 md:text-6xl">
          Clario
        </h1>
        <p className="mx-auto max-w-md text-lg font-medium leading-relaxed text-zinc-600 md:text-xl">
          Ask Clario any doubt - math, science, or code - and get a clean AI-powered answer.
        </p>
      </div>

      <div className="glass-card w-full max-w-2xl animate-slide-up p-6 sm:p-8">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-zinc-500">
              Answer mode
            </p>
            <div className="workspace-segment-group" role="group" aria-label="Answer mode">
              <button
                type="button"
                onClick={() => onModeChange('explain')}
                aria-pressed={mode === 'explain'}
                className={`workspace-segment-button ${mode === 'explain' ? 'is-active' : ''}`}
              >
                Explain
              </button>
              <button
                type="button"
                onClick={() => onModeChange('code')}
                aria-pressed={mode === 'code'}
                className={`workspace-segment-button ${mode === 'code' ? 'is-active' : ''}`}
              >
                Code
              </button>
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-zinc-500">
              Depth
            </p>
            <div className="workspace-segment-group" role="group" aria-label="Explanation depth">
              {['beginner', 'intermediate', 'advanced'].map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => onDepthChange(option)}
                  aria-pressed={depth === option}
                  className={`workspace-segment-button ${depth === option ? 'is-active' : ''}`}
                >
                  {option.charAt(0).toUpperCase() + option.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold tracking-wide text-zinc-700" htmlFor="question-input">
              Your Question or Doubt
            </label>
            <textarea
              id="question-input"
              className="input-field min-h-[120px] w-full px-5 py-4 text-base"
              placeholder="e.g. Solve 3x + 7 = 25 step-by-step or generate a React login form..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={loading}
              maxLength={500}
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-zinc-500">
                Ask anything - science, math, programming, history...
              </span>
              <span className="shrink-0 text-xs text-zinc-500">{question.length}/500</span>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
              <span className="text-sm font-bold leading-5 text-red-700">!</span>
              <p className="text-sm font-medium text-red-700">{error}</p>
            </div>
          )}

          <button
            id="generate-btn"
            type="submit"
            disabled={loading || !question.trim()}
            className="btn-primary relative w-full py-4 text-base tracking-wide transition-all duration-200 hover:-translate-y-0.5"
          >
            <span className="relative z-10 flex items-center justify-center gap-2">
              {loading ? (
                <>
                  <svg className="h-5 w-5 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Generating...
                </>
              ) : (
                'Generate Answer'
              )}
            </span>
          </button>
        </form>

        <div className="mt-6">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-500">
            Try an example
          </p>
          <div className="flex flex-wrap gap-2">
            {examples.map((ex) => (
              <button
                key={ex}
                id={`example-${ex.replace(/\s+/g, '-').toLowerCase()}`}
                type="button"
                onClick={() => setQuestion(ex)}
                disabled={loading}
                className="example-chip rounded-lg px-3 py-1.5 text-xs transition-all duration-200 hover:-translate-y-0.5"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>
      </div>

      <p className="mt-8 text-xs text-zinc-500 animate-fade-in">
        Built with ♥ by Sou
      </p>
    </div>
  );
}
