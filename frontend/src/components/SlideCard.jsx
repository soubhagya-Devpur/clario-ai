/**
 * SlideCard - Displays a single explanation slide.
 * @param {object} slide - { title: string, content: string }
 * @param {number} index - 0-based slide index
 * @param {number} total - Total number of slides
 * @param {string} direction - 'right' | 'left' for entry animation
 */
export default function SlideCard({ slide, index, total, direction = 'right' }) {
  // Icon pool for slide headers
  const icons = ['🔍', '💡', '📖', '🧠', '🚀', '🔬', '⚙️', '🎯'];
  const icon = icons[index % icons.length];

  return (
    <div className={direction === 'right' ? 'slide-enter' : 'slide-enter-left'}>
      <div className="glass-card w-full max-w-2xl mx-auto overflow-hidden">
        {/* Top accent bar */}
        <div
          className="h-1.5 w-full"
          style={{
            background: `linear-gradient(90deg, 
              hsl(${(index * 47 + 260) % 360}, 80%, 65%), 
              hsl(${(index * 47 + 300) % 360}, 80%, 70%))`,
          }}
        />

        <div className="p-8 md:p-10">
          {/* Slide badge */}
          <div className="flex items-center justify-between mb-6">
            <span className="slide-badge">
              SLIDE {index + 1} / {total}
            </span>
            <span className="text-3xl" role="img" aria-label="slide icon">
              {icon}
            </span>
          </div>

          {/* Title */}
          <h2 className="text-2xl md:text-3xl font-extrabold text-white mb-5 leading-tight">
            {slide.title}
          </h2>

          {/* Divider */}
          <div
            className="h-px w-16 mb-6 rounded-full"
            style={{
              background: `linear-gradient(90deg, 
                hsl(${(index * 47 + 260) % 360}, 80%, 65%), 
                transparent)`,
            }}
          />

          {/* Content */}
          <p className="text-purple-100 text-lg leading-relaxed font-light">
            {slide.content}
          </p>

          {/* Visual decoration dots */}
          <div className="flex gap-1.5 mt-8">
            {Array.from({ length: total }).map((_, i) => (
              <div
                key={i}
                className={`progress-dot ${i === index ? 'active' : ''}`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
