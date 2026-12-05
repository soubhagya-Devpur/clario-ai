const EMPTY_SLIDE_CONTENT = 'A detailed answer was not available for this section. Try rephrasing your question or asking for one specific detail.';

export function getSlideContentOrFallback(content) {
  const source = typeof content === 'string' && content.trim() ? content : EMPTY_SLIDE_CONTENT;
  return normalizeMarkdownContent(source);
}

export function normalizeMarkdownContent(content) {
  const normalizedLineBreaks = content.replace(/\\n/g, '\n').replace(/\r\n?/g, '\n');
  const parts = normalizedLineBreaks.split(/(```[\s\S]*?```)/g);

  return parts.map((part, index) => {
    if (index % 2 === 0) return part;

    const fence = part.match(/^```([^\n`]*)\n?([\s\S]*?)```$/);
    if (!fence) return part;

    const language = fence[1].trim();
    const code = fence[2].replace(/^\n|\n$/g, '');
    return `\n\`\`\`${language}\n${code}\n\`\`\`\n`;
  }).join('');
}

export function normalizeBulletMarkers(content) {
  return content.replace(/^([ \t]*)•(?=\s)/gm, '$1-');
}

export function extractCodeBlock(block) {
  const languageMatch = block.match(/^```([a-zA-Z0-9_-]*)\n?/);
  const language = languageMatch?.[1] || 'code';
  const code = block.replace(/^```[a-zA-Z0-9_-]*\n?/, '').replace(/```$/, '').trim();
  return { language, code };
}

export function splitOutputFromCode(code) {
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
