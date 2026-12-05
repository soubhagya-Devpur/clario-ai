const EMPTY_SLIDE_CONTENT = 'A detailed answer was not available for this section. Try rephrasing your question or asking for one specific detail.';

const CODE_START_PATTERNS = [
  /^\s*#include\b/,
  /^\s*(?:async\s+)?def\s+\w+\s*\(/,
  /^\s*(?:export\s+)?(?:async\s+)?function\b/,
  /^\s*(?:export\s+)?(?:const|let|var)\s+[\w$]+(?:\s*:\s*[^=]+)?\s*(?:=|;|$)/,
  /^\s*(?:export\s+)?class\s+\w+(?:\s+extends\s+\w+)?\s*[:{]/,
  /^\s*(?:public|private|protected)\s+(?:static\s+)?(?:class|interface|enum|[\w<>[\]]+\s+\w+\s*\()/,
  /^\s*(?:static\s+)?(?:int|void|bool|char|float|double|long|String)\s+\w+\s*(?:=|;|\()/,
  /^\s*(?:from\s+[\w.]+\s+import|import\s+(?:[\w.*]+|\{))/,
  /^\s*(?:console\.log|print)\s*\(/,
  /^\s*(?:if|for|while|switch)\s*\(.*\)\s*[{:]/
];

export function getSlideContentOrFallback(content) {
  const source = typeof content === 'string' && content.trim() ? content : EMPTY_SLIDE_CONTENT;
  return normalizeMarkdownContent(source);
}

export function normalizeMarkdownContent(content) {
  const normalizedQuotes = content
    .replace(/\\"/g, '"')
    .replace(/\r\n?/g, '\n');
  const parts = normalizedQuotes.split(/(```[\s\(\S\)]*?```)/g);

  return parts.map((part, index) => {
    if (index % 2 === 0) {
      return wrapUnfencedCodeBlocks(part.replace(/\\n/g, '\n'));
    }

    const fence = part.match(/^```([^\n`]*)(?:\\n|\n)?([\s\(\S\)]*?)```$/);
    if (!fence) return part;

    const language = fence[1].trim();
    // Only convert literal \n outside quoted string literals inside code blocks
    const rawCode = fence[2].replace(/^(?:\\n|\n)|(?:\\n|\n)$/g, '');
    const safeCode = rawCode.replace(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\\n/g, (match, quoted) =>
      quoted ? quoted : '\n'
    );
    return `\n\`\`\`${language}\n${safeCode}\n\`\`\`\n`;
  }).join('');
}


function isCodeStart(line) {
  return CODE_START_PATTERNS.some((pattern) => pattern.test(line));
}

function isCodeContinuation(line) {
  const trimmedLine = line.trim();
  return /^\s/.test(line)
    || isCodeStart(line)
    || /^(?:\}|\]|\)|\{|\(|\[|,|;|else\b|catch\b|finally\b|return\b|await\b|console\.|print\s*\(|assert\b|\/\/|#)/.test(trimmedLine)
    || /[;{}]\s*$/.test(trimmedLine);
}

function inferCodeLanguage(line) {
  const trimmedLine = line.trim();
  if (/^#include\b|^int\b|\bstd::/.test(trimmedLine)) return 'cpp';
  if (/^(?:async\s+)?def\b|^from\s+\S+\s+import\b|^import\s+[\w.]+$|^class\s+\w+.*:$|^print\s*\(/.test(trimmedLine)) return 'python';
  if (/^(?:public|private|protected)\b|^(?:static\s+)?(?:void|bool|char|float|double|long|String)\s+\w+/.test(trimmedLine)) return 'java';
  return 'javascript';
}

function wrapUnfencedCodeBlocks(text) {
  const lines = text.split('\n');
  const output = [];
  let index = 0;

  while (index < lines.length) {
    if (!isCodeStart(lines[index])) {
      output.push(lines[index]);
      index += 1;
      continue;
    }

    const start = index;
    let end = index + 1;
    while (end < lines.length) {
      if (!lines[end].trim()) {
        let nextCodeLine = end + 1;
        while (nextCodeLine < lines.length && !lines[nextCodeLine].trim()) nextCodeLine += 1;
        if (nextCodeLine >= lines.length || !isCodeContinuation(lines[nextCodeLine])) break;
        end = nextCodeLine;
      } else if (isCodeContinuation(lines[end])) {
        end += 1;
      } else {
        break;
      }
    }

    const codeLines = lines.slice(start, end);
    while (codeLines.length && !codeLines[codeLines.length - 1].trim()) codeLines.pop();
    if (output.length && output[output.length - 1].trim()) output.push('');
    output.push(`\`\`\`${inferCodeLanguage(lines[start])}`, ...codeLines, '```');
    if (end < lines.length && lines[end].trim()) output.push('');
    index = end;
  }

  return output.join('\n');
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
