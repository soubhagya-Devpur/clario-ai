import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import CodeBlock from './CodeBlock';
import AnswerActions from './AnswerActions';
import PracticePanel from './PracticePanel';
import {
  extractCodeBlock,
  getSlideContentOrFallback,
  normalizeBulletMarkers,
  splitOutputFromCode,
} from './markdownUtils';

const markdownComponents = {
  p: ({ children }) => (
    <p className="mb-4 whitespace-pre-wrap text-base leading-relaxed md:text-lg">{children}</p>
  ),
  strong: ({ children }) => <strong className="font-semibold text-zinc-900">{children}</strong>,
  ul: ({ children }) => <ul className="markdown-list mb-4 ml-6 list-disc space-y-2.5 leading-relaxed">{children}</ul>,
  ol: ({ children }) => <ol className="markdown-list mb-4 ml-6 list-decimal space-y-2.5 leading-relaxed">{children}</ol>,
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

/**
 * SlideCard - Displays a single explanation slide.
 * @param {object} slide - { title: string, content: string }
 * @param {number} index - 0-based slide index
 * @param {number} total - Total number of slides
 * @param {string} direction - 'right' | 'left' for entry animation
 */
export default function SlideCard({
  slide,
  index,
  total,
  direction = 'right',
  followUps = [],
  onSelectFollowUp,
  question,
  allSlides,
}) {
  const badgeNumber = String(index + 1).padStart(2, '0');
  const hasMultipleSlides = total > 1;

  const renderSlideContent = (content) => {
    const parts = getSlideContentOrFallback(content).split(/(```[\s\S]*?```)/g);

    return parts.map((part, idx) => {
      if (!part) return null;

      if (part.startsWith('```')) {
        const { language, code: rawCode } = extractCodeBlock(part);
        const { code, output } = splitOutputFromCode(rawCode);

        return (
          <div key={idx} className="code-block-group">
            {code && <CodeBlock code={code} language={language} />}
            {output && <CodeBlock code={output} language="EXPECTED OUTPUT" variant="output" />}
          </div>
        );
      }

      if (!part.trim()) return null;
      const outputMatch = part.trim().match(/^(?:###?\s*)?output[:\s-]*\n?([\s\S]*)$/i);
      if (outputMatch) {
        return <CodeBlock key={idx} code={outputMatch[1].trim()} language="EXPECTED OUTPUT" variant="output" />;
      }

      return (
        <ReactMarkdown key={idx} components={markdownComponents} remarkPlugins={[remarkGfm]}>
          {normalizeBulletMarkers(part)}
        </ReactMarkdown>
      );
    });
  };

  return (
    <div className={direction === 'right' ? 'slide-enter' : 'slide-enter-left'}>
      <div className="glass-card mx-auto w-full max-w-2xl overflow-hidden border border-zinc-200 bg-white">
        <div className="h-1.5 w-full bg-zinc-200" />

        <div className="space-y-4 p-4 sm:p-6">
          {hasMultipleSlides && (
            <div className="flex items-center justify-between">
              <span className="slide-badge">
                SLIDE {index + 1} / {total}
              </span>
              <span className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 font-mono text-sm font-bold text-zinc-600">
                {badgeNumber}
              </span>
            </div>
          )}

          <h2 className="text-2xl font-extrabold leading-tight text-zinc-900 md:text-3xl">
            {typeof slide?.title === 'string' && slide.title.trim() ? slide.title : 'Answer'}
          </h2>

          <div className="h-px w-16 rounded-full bg-zinc-200" />

          <div className="text-zinc-700">{renderSlideContent(slide?.content)}</div>
          <AnswerActions question={question} slides={allSlides || [slide]} />
          <PracticePanel slides={allSlides || [slide]} />

          {hasMultipleSlides && (
            <div className="flex gap-1.5">
              {Array.from({ length: total }).map((_, i) => (
                <div key={i} className={`progress-dot ${i === index ? 'active' : ''}`} />
              ))}
            </div>
          )}

          {followUps.length > 0 && (
            <div
              className="mt-4 flex flex-wrap gap-2 border-t border-neutral-100 pt-3"
              aria-label="Suggested follow-up questions"
            >
              {followUps.map((followUp, followUpIndex) => (
                <button
                  key={`${followUp}-${followUpIndex}`}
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
    </div>
  );
}
