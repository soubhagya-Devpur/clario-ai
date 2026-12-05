import { useEffect, useRef, useState } from 'react';

/**
 * InputBox - Prompt studio for asking a question.
 * @param {function} onGenerate - Called with (question, mode, depth, model) when submitted.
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
  model,
  onModelChange,
}) {
  const [question, setQuestion] = useState('');
  const textareaRef = useRef(null);

  const examples = [
    'How does consensus work?',
    'Explain binary search with an example',
    'What happens during a React render?',
    'Write a Python binary search',
  ];

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 220)}px`;
  }, [question]);

  const handleSubmit = (event) => {
    event?.preventDefault();
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion || loading) return;
    onGenerate(trimmedQuestion, mode, depth, model);
  };

  const handleKeyDown = (event) => {
    if (
      event.key === 'Enter'
      && !event.shiftKey
      && !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      handleSubmit();
    }
  };

  return (
    <section className="command-studio" aria-labelledby="command-studio-heading">
      <div className="command-studio-content">
        <header className="command-studio-heading">
          <h1 id="command-studio-heading">What would you like to understand?</h1>
          <p>Structured explanations and runnable code, built for clarity.</p>
        </header>

        <form className="command-bar" onSubmit={handleSubmit}>
          <label className="sr-only" htmlFor="question-input">Your question</label>
          <textarea
            ref={textareaRef}
            id="question-input"
            className="command-textarea"
            placeholder="Ask a question, paste code, or explore a concept..."
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={handleKeyDown}
            disabled={loading}
            maxLength={500}
            rows={1}
          />

          <div className="command-toolbar">
            <div className="command-control-groups">
              <div className="command-selector-group" role="group" aria-label="Answer mode">
                <button
                  type="button"
                  onClick={() => onModeChange('explain')}
                  aria-pressed={mode === 'explain'}
                  className={`command-selector ${mode === 'explain' ? 'is-active' : ''}`}
                  disabled={loading}
                >
                  Explain
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange('code')}
                  aria-pressed={mode === 'code'}
                  className={`command-selector ${mode === 'code' ? 'is-active' : ''}`}
                  disabled={loading}
                >
                  Code
                </button>
              </div>

              <div className="command-selector-group" role="group" aria-label="Explanation depth">
                {['beginner', 'intermediate', 'advanced'].map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => onDepthChange(option)}
                    aria-pressed={depth === option}
                    className={`command-selector ${depth === option ? 'is-active' : ''}`}
                    disabled={loading}
                  >
                    {option.charAt(0).toUpperCase() + option.slice(1)}
                  </button>
                ))}
              </div>

              <label className="sr-only" htmlFor="model-selector">Answer model</label>
              <select
                id="model-selector"
                className="command-model-selector"
                value={model}
                onChange={(event) => onModelChange(event.target.value)}
                disabled={loading}
              >
                <option value="groq-fast">⚡ Fast (GPT-OSS 20B)</option>
                <option value="groq-reasoning">🧠 Reasoning (Llama 3.3 70B)</option>
                <option value="gemini-flash">✨ Gemini 2.5 Flash</option>
              </select>
            </div>

            <div className="command-actions">
              <span className="command-character-count" aria-live="polite">
                {question.length}/500
              </span>
              <button
                id="generate-btn"
                type="submit"
                className="command-submit"
                disabled={loading || !question.trim()}
                aria-label={loading ? 'Generating answer' : 'Generate answer'}
              >
                {loading ? (
                  <span className="command-submit-spinner" aria-hidden="true" />
                ) : (
                  <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
                    <path d="M10 15V5m0 0L6 9m4-4 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            </div>
          </div>
        </form>

        {error && (
          <div className="command-error" role="alert">
            <span aria-hidden="true">!</span>
            <p>{error}</p>
          </div>
        )}

        <div className="command-starters" aria-label="Starter prompts">
          {examples.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => setQuestion(example)}
              disabled={loading}
              className="command-starter"
            >
              {example}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
