import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import CodeBlock from './CodeBlock';
import FollowUpChips from './FollowUpChips';
import {
  extractCodeBlock,
  getSlideContentOrFallback,
  normalizeBulletMarkers,
  splitOutputFromCode,
} from './markdownUtils';

const markdownComponents = {
  p: ({ children }) => (
    <p className="mb-4 whitespace-pre-wrap text-base leading-relaxed text-zinc-700">{children}</p>
  ),
  strong: ({ children }) => <strong className="font-semibold text-zinc-900">{children}</strong>,
  ul: ({ children }) => <ul className="markdown-list mb-4 ml-6 list-disc space-y-2.5 leading-relaxed text-zinc-700">{children}</ul>,
  ol: ({ children }) => <ol className="markdown-list mb-4 ml-6 list-decimal space-y-2.5 leading-relaxed text-zinc-700">{children}</ol>,
  li: ({ children }) => <li className="pl-1 leading-relaxed">{children}</li>,
  table: ({ children }) => (
    <div className="markdown-table-scroll">
      <table className="markdown-table">{children}</table>
    </div>
  ),
  code: ({ children }) => (
    <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-sm text-zinc-900">{children}</code>
  ),
};

function renderTerminalOutput(outputText) {
  if (!outputText) return null;

  return <CodeBlock code={outputText} language="EXPECTED OUTPUT" variant="output" />;
}

function renderTextParagraph(text, key) {
  const outputMatch = text.match(/^(?:###?\s*)?output[:\s-]*\n?([\s\S]*)$/i);

  if (outputMatch) {
    return (
      <div key={key} className="mb-4">
        {renderTerminalOutput(outputMatch[1].trim())}
      </div>
    );
  }

  return (
    <ReactMarkdown key={key} components={markdownComponents} remarkPlugins={[remarkGfm]}>
      {normalizeBulletMarkers(text)}
    </ReactMarkdown>
  );
}

function renderChatContent(content) {
  const parts = getSlideContentOrFallback(content).split(/(```[\s\S]*?```)/g);

  return parts.map((part, idx) => {
    if (!part) return null;

    if (part.startsWith('```')) {
      const { language, code: rawCode } = extractCodeBlock(part);
      const { code, output } = splitOutputFromCode(rawCode);

      return (
        <div key={idx} className="mb-4 space-y-3">
          <CodeBlock code={code} language={language} />
          {renderTerminalOutput(output)}
        </div>
      );
    }

    return part
      .split(/\n\n+/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean)
      .map((paragraph, paragraphIndex) => renderTextParagraph(paragraph, `${idx}-${paragraphIndex}`));
  });
}

function getModelLabel(model) {
  return {
    'groq-fast': 'Fast · GPT-OSS 20B',
    'groq-reasoning': 'Reasoning · Llama 3.3 70B',
    'gemini-flash': 'Gemini 2.5 Flash',
  }[model] || null;
}

export default function ChatView({
  question,
  slides,
  followUps,
  usedModel,
  responseTimeMs,
  onFollowUp,
  onRestart,
}) {
  return (
    <div className="relative z-10 flex min-h-screen flex-col items-center px-4 pb-12 pt-28">
      <div className="glass-card w-full max-w-3xl animate-slide-up p-5 sm:p-8">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-zinc-500">Your answer</p>
            <h1 className="text-2xl font-bold leading-tight text-zinc-900 sm:text-3xl">A clearer way forward</h1>
          </div>
          <button
            onClick={onRestart}
            className="btn-nav shrink-0 px-4 py-2 text-sm"
          >
            Ask Another
          </button>
        </div>

        <div className="mb-6 rounded-xl bg-zinc-50 p-4 text-zinc-900 sm:p-5">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-zinc-500">Your question</p>
          <p className="text-base leading-relaxed">{question}</p>
        </div>

        <div className="answer-sections">
          <div className="answer-meta">
            <p className="clario-badge">Clario</p>
            {getModelLabel(usedModel) && (
              <span className="answer-telemetry">Answered by {getModelLabel(usedModel)}</span>
            )}
            {Number.isFinite(responseTimeMs) && (
              <span className="answer-telemetry">{responseTimeMs} ms</span>
            )}
          </div>
          {slides.map((slide, index) => (
            <section key={`${slide?.title || 'Answer'}-${index}`} className="answer-section">
              <h2 className="mb-4 text-xl font-semibold text-zinc-900">
                {typeof slide?.title === 'string' && slide.title.trim() ? slide.title : 'Answer'}
              </h2>
              <div>{renderChatContent(slide?.content)}</div>
            </section>
          ))}
        </div>
        <FollowUpChips followUps={followUps} onSelect={onFollowUp} />
      </div>
    </div>
  );
}
