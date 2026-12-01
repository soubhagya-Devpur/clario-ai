const Groq = require('groq-sdk');

let groq;

function getGroqClient() {
  if (!process.env.GROQ_API_KEY) {
    throw new Error('Missing GROQ_API_KEY');
  }
  if (!groq) {
    groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  }
  return groq;
}

function capitalizeQuestion(question) {
  const trimmedQuestion = typeof question === 'string' ? question.trim() : '';
  const characters = Array.from(trimmedQuestion);
  const firstLetterIndex = characters.findIndex((character) => /\p{L}/u.test(character));

  if (firstLetterIndex !== -1) {
    characters[firstLetterIndex] = characters[firstLetterIndex].toUpperCase();
  }

  return characters.join('');
}

/**
 * Calls Groq and returns structured slide data for the given topic.
 * @param {string} question - The user's question/doubt.
 * @returns {Promise<Array<{title: string, content: string}>>}
 */
async function getExplanationSlides(question, mode = 'explain') {
  const normalizedQuestion = capitalizeQuestion(question);
  const prompt = mode === 'code'
    ? `The user requested code or output. Answer directly with working code examples, clear explanations, and sample output for any code you generate.

User question: ${normalizedQuestion}

Format your response as a JSON array with 1 to 3 items. Each item must include a title and markdown-friendly content:
[
  { "title": "...", "content": "..." }
]

Keep code examples concise and prioritize completing a valid JSON array over extra detail. When including code, add a clear 'Output:' section after the code block showing the expected program output or command result. The content may include markdown code fences for code blocks. Always produce a final answer, do not ask the user to ask again. Return ONLY the JSON array and nothing else.`
    : `The user requested theoretical information. Answer clearly and directly in slide form.

User question: ${normalizedQuestion}

Format your response as a JSON array of 3 to 5 slides. Each slide object must include a title and content:
[
  { "title": "...", "content": "..." },
  { "title": "...", "content": "..." }
]

Keep any code examples concise and prioritize completing a valid JSON array over extra detail. The content may include markdown code fences when returning examples. Always produce a final answer, do not ask the user to ask again. Return ONLY the JSON array and nothing else.`;

  const completion = await getGroqClient().chat.completions.create({
    messages: [
      {
        role: 'system',
        content: 'You are Clario, a friendly AI tutor. Always return a valid JSON array of slide objects and no prose outside the JSON. Format math with clean Unicode notation (for example, C, Obj(C), ∈, and →) or inline backticks. Never use raw LaTeX math delimiters.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ],
    model: 'openai/gpt-oss-20b',
    temperature: 0.45,
    max_tokens: 4096,
  });

  const rawContent = completion.choices[0]?.message?.content?.trim() || '';
  return parseSlides(rawContent);
}

function stripMarkdownCodeFences(rawContent) {
  const content = String(rawContent || '').trim();
  const fencedContent = content.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return (fencedContent ? fencedContent[1] : content).trim();
}

function findQuotedStringEnd(source, startIndex) {
  let escaped = false;
  for (let index = startIndex + 1; index < source.length; index += 1) {
    const character = source[index];
    if (escaped) {
      escaped = false;
    } else if (character === '\\') {
      escaped = true;
    } else if (character === '"') {
      return index;
    }
  }
  return -1;
}

function findBalancedEnd(source, startIndex, openingCharacter, closingCharacter) {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = startIndex; index < source.length; index += 1) {
    const character = source[index];
    if (inString && escaped) {
      escaped = false;
      continue;
    }
    if (inString && character === '\\') {
      escaped = true;
      continue;
    }
    if (character === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (character === openingCharacter) depth += 1;
    if (character === closingCharacter) {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return -1;
}

function extractJsonArray(rawContent) {
  const source = stripMarkdownCodeFences(rawContent);
  for (let startIndex = source.indexOf('['); startIndex !== -1; startIndex = source.indexOf('[', startIndex + 1)) {
    const endIndex = findBalancedEnd(source, startIndex, '[', ']');
    if (endIndex !== -1) return source.slice(startIndex, endIndex + 1);
  }
  return null;
}

function sanitizeJson(source) {
  let sanitized = '';
  let inString = false;
  let escaped = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];

    if (inString) {
      if (escaped) {
        if (!'"\\/bfnrtu'.includes(character)) sanitized += '\\';
        sanitized += character;
        escaped = false;
      } else if (character === '\\') {
        sanitized += character;
        escaped = true;
      } else if (character === '"') {
        sanitized += character;
        inString = false;
      } else if (character.charCodeAt(0) < 0x20) {
        const code = character.charCodeAt(0);
        const replacements = { 8: '\\b', 9: '\\t', 10: '\\n', 12: '\\f', 13: '\\r' };
        sanitized += replacements[code] || `\\u${code.toString(16).padStart(4, '0')}`;
      } else {
        sanitized += character;
      }
      continue;
    }

    if (character === '"') {
      const stringEnd = findQuotedStringEnd(source, index);
      const previousCharacter = sanitized.trimEnd().slice(-1);
      if (stringEnd !== -1 && (previousCharacter === '{' || previousCharacter === ',')) {
        const quotedKey = source.slice(index, stringEnd + 1);
        let key;
        try {
          key = JSON.parse(quotedKey);
        } catch {
          key = null;
        }

        if (key === 'title' || key === 'content') {
          let separatorIndex = stringEnd + 1;
          while (/\s/.test(source[separatorIndex] || '')) separatorIndex += 1;
          if (source[separatorIndex] === ';') {
            sanitized += `${quotedKey}${source.slice(stringEnd + 1, separatorIndex)}:`;
            index = separatorIndex;
            continue;
          }
        }
      }

      sanitized += character;
      inString = true;
      continue;
    }

    if (character === ',') {
      let nextIndex = index + 1;
      while (/\s/.test(source[nextIndex] || '')) nextIndex += 1;
      if (source[nextIndex] === ']' || source[nextIndex] === '}') continue;
    }

    sanitized += character;
  }

  return sanitized;
}

function isSlideArray(value) {
  return Array.isArray(value) && value.length > 0 && value.every(item => {
    return item && typeof item === 'object' && typeof item.title === 'string' && typeof item.content === 'string';
  });
}

function isSlide(value) {
  return value && typeof value === 'object'
    && typeof value.title === 'string'
    && typeof value.content === 'string';
}

function normalizeMathFormatting(content) {
  return content
    .replace(/\\\(([\s\S]*?)\\\)/g, '`$1`')
    .replace(/\\\[([\s\S]*?)\\\]/g, '`$1`');
}

function normalizeSlide(slide) {
  return {
    title: slide.title.trim(),
    content: normalizeMathFormatting(slide.content),
  };
}

function decodeTolerantString(value) {
  try {
    return JSON.parse(sanitizeJson(`"${value}"`));
  } catch {
    return value
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t')
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, '\\');
  }
}

function extractTolerantProperty(objectText, propertyName) {
  const propertyPattern = new RegExp(
    `"${propertyName}"\\s*[:;]\\s*"((?:\\\\.|[^"\\\\])*)"`,
    'i',
  );
  const match = objectText.match(propertyPattern);
  return match ? decodeTolerantString(match[1]) : null;
}

function parseTolerantSlide(objectText) {
  const title = extractTolerantProperty(objectText, 'title');
  const content = extractTolerantProperty(objectText, 'content');
  return title !== null && content !== null ? { title, content } : null;
}

function recoverCompleteSlides(source) {
  const slides = [];
  for (let startIndex = source.indexOf('{'); startIndex !== -1; startIndex = source.indexOf('{', startIndex + 1)) {
    const endIndex = findBalancedEnd(source, startIndex, '{', '}');
    if (endIndex === -1) continue;

    const objectText = source.slice(startIndex, endIndex + 1);
    let slide = null;
    try {
      const parsed = JSON.parse(sanitizeJson(objectText));
      if (isSlide(parsed)) slide = parsed;
    } catch {
      slide = parseTolerantSlide(objectText);
    }

    if (slide) {
      slides.push(slide);
      startIndex = endIndex;
    }
  }
  return slides;
}

function parseSlides(rawContent) {
  const cleanedContent = stripMarkdownCodeFences(rawContent);
  const jsonArray = extractJsonArray(cleanedContent);

  if (jsonArray) {
    try {
      const parsed = JSON.parse(sanitizeJson(jsonArray));
      if (isSlideArray(parsed)) return parsed.map(normalizeSlide);
    } catch {
      // Try recovering individual slides from malformed JSON below.
    }
  }

  const recoveredSlides = recoverCompleteSlides(cleanedContent);
  if (recoveredSlides.length > 0) return recoveredSlides.map(normalizeSlide);

  if (jsonArray || /\[\s*\{/.test(cleanedContent)) {
    throw new SyntaxError('Unable to recover complete slides from the AI response.');
  }

  return [
    {
      title: 'Answer',
      content: cleanedContent,
    },
  ];
}

module.exports = { getExplanationSlides };
