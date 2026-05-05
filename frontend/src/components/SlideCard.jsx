/**
 * SlideCard - Displays a single explanation slide.
 * @param {object} slide - { title: string, content: string }
 * @param {number} index - 0-based slide index
 * @param {number} total - Total number of slides
 * @param {string} direction - 'right' | 'left' for entry animation
 */
export default function SlideCard({ slide, index, total, direction = 'right' }) {
  const badgeNumber = String(index + 1).padStart(2, '0');

  const renderSlideContent = (content) => {
    const parts = content.split(/(```[\s\S]*?```)/g);

    return parts.map((part, idx) => {
      if (!part) return null;

      if (part.startsWith('```')) {
        const code = part.replace(/^```[a-zA-Z0-9_-]*\n?/, '').replace(/```$/, '').trim();

        return (
          <pre
            key={idx}
            className="mb-4 overflow-x-auto rounded-2xl bg-slate-950/90 p-4 font-mono text-sm leading-relaxed text-slate-100"
          >
            <code>{code}</code>
          </pre>
        );
      }

      return part
        .split(/\n\n+/)
        .map((paragraph) => paragraph.trim())
        .filter(Boolean)
        .map((paragraph, paragraphIndex) => (
          <p
            key={`${idx}-${paragraphIndex}`}
            className="mb-4 whitespace-pre-wrap text-base leading-relaxed text-purple-100 md:text-lg"
          >
            {paragraph}
          </p>
        ));
    });
  };

  return (
    <div className={direction === 'right' ? 'slide-enter' : 'slide-enter-left'}>
      <div className="glass-card mx-auto w-full max-w-2xl overflow-hidden">
        <div
          className="h-1.5 w-full"
          style={{
            background: `linear-gradient(90deg,
              hsl(${(index * 47 + 260) % 360}, 80%, 65%),
              hsl(${(index * 47 + 300) % 360}, 80%, 70%))`,
          }}
        />

        <div className="p-6 md:p-10">
          <div className="mb-6 flex items-center justify-between">
            <span className="slide-badge">
              SLIDE {index + 1} / {total}
            </span>
            <span className="rounded-full border border-purple-400/30 bg-purple-500/15 px-3 py-1 font-mono text-sm font-bold text-purple-100">
              {badgeNumber}
            </span>
          </div>

          <h2 className="mb-5 text-2xl font-extrabold leading-tight text-white md:text-3xl">
            {slide.title}
          </h2>

          <div
            className="mb-6 h-px w-16 rounded-full"
            style={{
              background: `linear-gradient(90deg,
                hsl(${(index * 47 + 260) % 360}, 80%, 65%),
                transparent)`,
            }}
          />

          <div>{renderSlideContent(slide.content)}</div>

          <div className="mt-8 flex gap-1.5">
            {Array.from({ length: total }).map((_, i) => (
              <div key={i} className={`progress-dot ${i === index ? 'active' : ''}`} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
