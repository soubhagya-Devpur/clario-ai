function extractCodeBlock(block) {
  const languageMatch = block.match(/^```([a-zA-Z0-9_-]*)\n?/);
  const language = languageMatch?.[1] || 'code';
  const code = block.replace(/^```[a-zA-Z0-9_-]*\n?/, '').replace(/```$/, '').trim();
  return { language, code };
}

function splitOutputFromCode(code) {
  const outputMatch = code.match(
    /(?:\n|^)\s*(?:#|\/\/|--|%|;)\s*(?:Output|Expected output|Result)\s*[:-]\s*([\s\S]*)$/i,
  );

  if (!outputMatch) {
    return { code, output: null };
  }

  return {
    code: code.slice(0, outputMatch.index).trim(),
    output: outputMatch[1].trim(),
  };
}

function renderTerminalOutput(outputText) {
  if (!outputText) return null;

  return (
    <div className="overflow-hidden rounded-2xl border border-purple-500/20 bg-slate-950/90 shadow-xl shadow-purple-950/20">
      <div className="flex items-center gap-2 border-b border-purple-500/10 bg-slate-950 px-4 py-3">
        <span className="h-3.5 w-3.5 rounded-full bg-red-500" />
        <span className="h-3.5 w-3.5 rounded-full bg-yellow-400" />
        <span className="h-3.5 w-3.5 rounded-full bg-green-500" />
        <p className="ml-2 text-xs font-semibold uppercase tracking-[0.2em] text-purple-300">
          Output Preview
        </p>
      </div>
      <div className="p-4">
        <pre className="whitespace-pre-wrap font-mono text-sm leading-relaxed text-purple-100">{outputText}</pre>
      </div>
    </div>
  );
}

function renderTextParagraph(text, key) {
  const outputMatch = text.match(/^(?:###?\s*)?output[:\s-]*\n?(.*)$/i);

  if (outputMatch) {
    return (
      <div key={key} className="mb-4">
        {renderTerminalOutput(outputMatch[1].trim())}
      </div>
    );
  }

  return (
    <p key={key} className="mb-4 whitespace-pre-wrap text-base leading-relaxed text-purple-100">
      {text}
    </p>
  );
}

function renderChatContent(content) {
  const parts = content.split(/(```[\s\S]*?```)/g);

  return parts.map((part, idx) => {
    if (!part) return null;

    if (part.startsWith('```')) {
      const { language, code: rawCode } = extractCodeBlock(part);
      const { code, output } = splitOutputFromCode(rawCode);

      return (
        <div key={idx} className="mb-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-[0.2em] text-purple-300">
            <span>{language}</span>
          </div>
          <pre className="overflow-x-auto rounded-2xl bg-slate-950/90 p-4 font-mono text-sm leading-relaxed text-slate-100">
            <code>{code}</code>
          </pre>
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

export default function ChatView({ question, slides, onRestart }) {
  return (
    <div className="relative z-10 flex min-h-screen flex-col items-center px-4 py-12">
      <div className="glass-card w-full max-w-3xl animate-slide-up p-5 sm:p-8">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-purple-300">
              Code Chat
            </p>
            <h1 className="text-2xl font-bold leading-tight text-white sm:text-3xl">
              Chat-style answer
            </h1>
          </div>
          <button
            onClick={onRestart}
            className="btn-nav shrink-0 px-4 py-2 text-sm text-purple-200 hover:text-white"
          >
            Ask Another
          </button>
        </div>

        <div className="space-y-4 rounded-2xl border border-white/10 bg-slate-950/80 p-4 sm:p-5">
          <div className="rounded-2xl border border-white/10 bg-white/10 p-5 text-purple-100">
            <p className="mb-3 text-sm uppercase tracking-[0.2em] text-purple-300">You</p>
            <p className="text-base leading-relaxed">{question}</p>
          </div>

          {slides.map((slide, index) => (
            <div
              key={`${slide.title}-${index}`}
              className="rounded-2xl border border-purple-500/10 bg-slate-900/90 p-5"
            >
              <div className="mb-4">
                <p className="text-sm uppercase tracking-[0.2em] text-purple-300">Clario</p>
                <h2 className="mt-1 text-xl font-semibold text-white">{slide.title}</h2>
              </div>
              <div>{renderChatContent(slide.content)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
