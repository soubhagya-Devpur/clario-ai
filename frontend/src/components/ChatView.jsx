import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import CodeBlock from './CodeBlock';
import AnswerActions from './AnswerActions';
import TracePlayback from './TracePlayback';
import PracticePanel from './PracticePanel';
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

function renderTextParagraph(text, key, omitTables) {
  const outputMatch = text.match(/^(?:###?\s*)?output[:\s-]*\n?([\s\S]*)$/i);

  if (outputMatch) {
    return (
      <div key={key} className="mb-4">
        {renderTerminalOutput(outputMatch[1].trim())}
      </div>
    );
  }

  return (
    <ReactMarkdown
      key={key}
      components={omitTables ? { ...markdownComponents, table: () => null } : markdownComponents}
      remarkPlugins={[remarkGfm]}
    >
      {normalizeBulletMarkers(text)}
    </ReactMarkdown>
  );
}

function renderChatContent(content, omitTables = false) {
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
      .map((paragraph, paragraphIndex) => renderTextParagraph(paragraph, `${idx}-${paragraphIndex}`, omitTables));
  });
}

export default function ChatView({
  question,
  slides,
  followUps = [],
  onSelectFollowUp,
  onRestart,
  readOnly = false,
}) {
  return (
    <div className="relative z-10 flex min-h-screen flex-col items-center px-4 pb-12 pt-28">
      <div className="glass-card w-full max-w-3xl animate-slide-up space-y-4 p-4 sm:p-6">
        <div className="flex items-start justify-between gap-4 rounded-xl bg-zinc-50 p-4">
          <div className="min-w-0 flex-1">
            <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-zinc-500">Your question</p>
            <p className="break-words text-sm leading-relaxed text-zinc-900 sm:text-base">{question}</p>
          </div>
          {!readOnly && (
            <button
              onClick={onRestart}
              className="btn-nav shrink-0 px-4 py-2 text-sm"
            >
              Ask Another
            </button>
          )}
        </div>

        {!readOnly && <AnswerActions question={question} slides={slides} />}
        {!readOnly && <PracticePanel slides={slides} />}

        <div className="answer-sections space-y-4">
          <p className="clario-badge">Clario</p>
          <div className="space-y-4">
            {slides.map((slide, index) => (
              <section key={`${slide?.title || 'Answer'}-${index}`} className="answer-section">
                <h2 className="mb-3 text-xl font-semibold text-zinc-900">
                  {typeof slide?.title === 'string' && slide.title.trim() ? slide.title : 'Answer'}
                </h2>
                <div>
                  {renderChatContent(slide?.content, slide?.title?.toLowerCase() === 'step-by-step trace')}
                  {slide?.title?.toLowerCase() === 'step-by-step trace' && (
                    <TracePlayback key={slide.content} content={slide.content} />
                  )}
                </div>
              </section>
            ))}
          </div>
        </div>

        {followUps.length > 0 && (
          <div
            className="mt-4 flex flex-wrap gap-2 border-t border-neutral-100 pt-3"
            aria-label="Suggested follow-up questions"
          >
            {followUps.map((followUp, index) => (
              <button
                key={`${followUp}-${index}`}
                type="button"
                onClick={() => onSelectFollowUp(followUp)}
                className="max-w-full break-words rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-left text-xs font-medium text-neutral-700 transition hover:bg-neutral-100"
              >
                {followUp}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
