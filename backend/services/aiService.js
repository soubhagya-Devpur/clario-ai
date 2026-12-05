const Groq = require('groq-sdk');
const { GoogleGenAI } = require('@google/genai');

let groq;
let gemini;

const MODEL_PRESETS = {
  'groq-fast': { provider: 'groq', model: 'openai/gpt-oss-20b' },
  'groq-reasoning': { provider: 'groq', model: 'llama-3.3-70b-versatile' },
  'gemini-flash': { provider: 'gemini', model: 'gemini-2.5-flash' },
};

const DEPTH_GUIDANCE = {
  beginner: {
    slides: '3 to 4',
    words: '60 to 90',
    guidance: 'Use plain language, simple analogies, step-by-step intuition, minimal jargon, and beginner-friendly examples.',
  },
  intermediate: {
    slides: '4 to 5',
    words: '100 to 150',
    guidance: 'Use balanced technical depth and practical examples. Add ASCII architecture or data-structure diagrams where useful, and Markdown time/space complexity tables for algorithms or DSA.',
  },
  advanced: {
    slides: 'exactly 4',
    guidance: 'Be technically rigorous and comprehensive. Explain core mechanisms, invariants, edge cases, complete runnable implementations, execution traces, asymptotic complexity, memory and cache behavior, and production trade-offs. Keep prose concise and scannable without omitting implementation details.',
  },
};
const SLIDE_CONTENT_FIELDS = ['content', 'answer', 'text', 'code', 'explanation'];
const EMPTY_SLIDE_FALLBACK = 'A detailed answer was not available for this section. Try rephrasing your question or asking for one specific detail.';

function getGroqClient() {
  if (!process.env.GROQ_API_KEY) {
    throw new Error('Missing GROQ_API_KEY');
  }
  if (!groq) {
    groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  }
  return groq;
}

function getGeminiClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('Missing GEMINI_API_KEY');
  }
  if (!gemini) {
    gemini = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return gemini;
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
 * Calls the selected model and returns structured explanation data for the given topic.
 * @param {string} question - The user's question/doubt.
 * @returns {Promise<{slides: Array<{title: string, content: string}>, followUps: string[], usedModel: string}>}
 */
async function getExplanationSlides(question, mode = 'explain', _depth = 'advanced', model = 'groq-fast') {
  const normalizedQuestion = capitalizeQuestion(question);
  const normalizedDepth = 'advanced';
  const selectedModel = Object.prototype.hasOwnProperty.call(MODEL_PRESETS, model) ? model : 'groq-fast';
  const depthGuidance = DEPTH_GUIDANCE[normalizedDepth];
  const modeInstructions = mode === 'code'
    ? 'The user requested Code mode. For programming questions, provide focused working code, a clear explanation, and expected output. For general or non-programming questions, still answer the question clearly in structured prose; include a small illustrative code example only when genuinely relevant. Never return an empty code block or blank slide.'
    : 'The user requested a conceptual explanation. Answer clearly and directly in slide form.';
  const prompt = `${modeInstructions}

User question: ${normalizedQuestion}

Return only a valid JSON object with this shape:
{
  "slides": [
    { "title": "...", "content": "..." }
  ],
  "followUps": ["...", "...", "..."]
}

Create ${depthGuidance.slides} sections with exactly these titles and purposes:
1. "Core Concept & Intuition" — open with one crisp takeaway sentence, then give 4 to 5 detailed, concise bullets covering invariants, mechanics, and edge cases. Format every bullet with a bold lead-in, such as "• **Invariant:** ...".
2. "Complete Implementation" — provide full, clean, runnable code for the concept, including necessary helper functions, brief useful comments, and multiple test cases for normal and edge-case inputs with expected outputs. Runnable implementations must print a clear step-by-step state trace as they execute (for example, low, mid, and high on every search iteration), followed by final test results. Do not substitute pseudocode when a real implementation is possible. Wrap every code example and test in a fenced Markdown code block with an explicit language tag, and never output raw unfenced code lines.
3. "Step-by-Step Execution Trace" — show a concrete example and exact variable or state transitions as a clean ASCII walkthrough inside a fenced code block tagged "text".
4. "Complexity & Production Trade-offs" — explain time and space Big-O, memory/cache behavior, and practical engineering trade-offs with concise bold-led bullets.

Keep all four sections technically deep but easy to scan. Use one- or two-sentence paragraphs at most; never write dense walls of text or long multi-sentence paragraphs. For algorithms, data structures, and system architecture, make the execution trace show the changing state at each step. Prioritize a complete valid JSON object over extra prose. Include exactly three short, high-value follow-up questions tailored to this topic. When code runs tests, include their expected outputs.

Depth: ${normalizedDepth}`;

  const systemInstruction = `You are Clario, a friendly AI tutor. Follow this depth guidance: ${depthGuidance.guidance} In Code mode, answer the programming question directly; for other questions, use a small runnable example that illustrates the central mechanism. Never return empty code blocks or blank slide content. Never write dense walls of text or long multi-sentence paragraphs. Return exactly four slides titled "Core Concept & Intuition", "Complete Implementation", "Step-by-Step Execution Trace", and "Complexity & Production Trade-offs", in that order. The first slide must start with one crisp takeaway sentence and then contain 4 to 5 detailed, concise bullets about invariants, mechanics, and edge cases, each with a bold lead-in. The implementation slide must contain complete, clean, runnable code with helper functions, brief comments, multiple normal and edge-case tests, and their expected outputs; runnable implementations must print a clear step-by-step state trace as they execute (for example, low, mid, and high on every search iteration) as well as final test results. Do not replace real code with pseudocode when implementation is possible. Wrap ALL code examples, implementations, tests, and trace snippets in fenced Markdown code blocks with an explicit language tag such as python, javascript, java, cpp, or text. Never output code lines outside a fenced block. The trace slide must show a concrete example with exact variable or state transitions in a fenced text block. The final slide must cover time and space Big-O, memory/cache behavior, and production trade-offs in concise bold-led bullets. Keep all prose concise and scannable while preserving technical depth. Return only valid JSON with exactly these top-level keys: "slides" and "followUps". Each slide must contain exactly "title" and "content"; followUps must contain exactly three short strings. Do not add prose outside the JSON. Format math with clean Unicode notation (for example, C, Obj(C), ∈, and →) or inline backticks. Never use raw LaTeX math delimiters.`;

  async function generateWithPreset(presetKey) {
    const preset = MODEL_PRESETS[presetKey];
    let rawContent;

    if (preset.provider === 'gemini') {
      const response = await getGeminiClient().models.generateContent({
        model: preset.model,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          temperature: 0.45,
          maxOutputTokens: 8192,
        },
      });
      rawContent = response.text?.trim() || '';
      if (!rawContent) {
        throw new Error('Gemini returned an empty response.');
      }
    } else {
      const completion = await getGroqClient().chat.completions.create({
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: prompt },
        ],
        model: preset.model,
        temperature: presetKey === 'groq-reasoning' ? 0.4 : 0.45,
        max_tokens: 8192,
        ...(presetKey === 'groq-reasoning'
          ? { response_format: { type: 'json_object' } }
          : {}),
      });
      rawContent = completion.choices[0]?.message?.content?.trim() || '';
    }

    return { ...parseExplanationResponse(rawContent), usedModel: presetKey };
  }

  if (selectedModel === 'gemini-flash') {
    try {
      return await generateWithPreset(selectedModel);
    } catch (geminiError) {
      const reason = geminiError?.error?.error?.message || geminiError?.message || String(geminiError);
      console.warn(`Gemini model failed; falling back to groq-fast: ${reason}`);
      return generateWithPreset('groq-fast');
    }
  }

  if (selectedModel === 'groq-reasoning') {
    try {
      return await generateWithPreset(selectedModel);
    } catch (reasoningError) {
      if (reasoningError.status === 401) throw reasoningError;
      const reason = reasoningError?.error?.error?.message || reasoningError?.message || String(reasoningError);
      console.warn(`Groq reasoning model failed; falling back to groq-fast: ${reason}`);
      return generateWithPreset('groq-fast');
    }
  }

  return generateWithPreset(selectedModel);
}

function stripMarkdownCodeFences(rawContent) {
  const content = String(rawContent || '').trim();
  return content
    .replace(/^```(?:json)?[ \t]*(?:\r?\n)?/i, '')
    .replace(/(?:\r?\n)?[ \t]*```$/, '')
    .trim();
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

function extractJsonObject(rawContent) {
  const source = stripMarkdownCodeFences(rawContent);
  for (let startIndex = source.indexOf('{'); startIndex !== -1; startIndex = source.indexOf('{', startIndex + 1)) {
    const endIndex = findBalancedEnd(source, startIndex, '{', '}');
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
  return Array.isArray(value) && value.every(item => (
    item && typeof item === 'object' && !Array.isArray(item)
  ));
}

function isSlide(value) {
  return value && typeof value === 'object' && !Array.isArray(value)
    && (typeof value.title === 'string'
      || SLIDE_CONTENT_FIELDS.some((field) => typeof value[field] === 'string'));
}

function normalizeMathFormatting(content) {
  return content
    .replace(/\\\(([\s\S]*?)\\\)/g, '`$1`')
    .replace(/\\\[([\s\S]*?)\\\]/g, '`$1`');
}

function normalizeSlide(slide) {
  const content = SLIDE_CONTENT_FIELDS
    .map((field) => slide[field])
    .find((value) => typeof value === 'string' && value.trim().length > 0);

  return {
    title: typeof slide.title === 'string' && slide.title.trim() ? slide.title.trim() : 'Answer',
    content: normalizeMathFormatting(content || EMPTY_SLIDE_FALLBACK),
  };
}

function normalizeFollowUps(followUps) {
  return Array.isArray(followUps)
    ? followUps.filter((question) => typeof question === 'string').map((question) => question.trim()).filter(Boolean).slice(0, 3)
    : [];
}

function normalizeExplanationResponse(value) {
  let slides;
  let followUps;

  if (Array.isArray(value)) {
    slides = value;
    followUps = [];
  } else if (value && typeof value === 'object' && Array.isArray(value.slides)) {
    slides = value.slides;
    followUps = value.followUps;
  } else {
    return null;
  }

  if (!isSlideArray(slides)) return null;

  return {
    slides: slides.length > 0 ? slides.map(normalizeSlide) : [normalizeSlide({})],
    followUps: normalizeFollowUps(followUps),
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
  const content = SLIDE_CONTENT_FIELDS
    .map((field) => extractTolerantProperty(objectText, field))
    .find((value) => typeof value === 'string' && value.trim().length > 0);
  return title !== null || content !== undefined
    ? { title: title || 'Answer', content: content || '' }
    : null;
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

function parseExplanationResponse(rawContent) {
  const cleanedContent = stripMarkdownCodeFences(rawContent);

  try {
    const parsedResponse = normalizeExplanationResponse(JSON.parse(sanitizeJson(cleanedContent)));
    if (parsedResponse) return parsedResponse;
  } catch {
    // Extract the JSON payload below when the model includes surrounding text or truncates output.
  }

  const jsonObject = extractJsonObject(cleanedContent);

  if (jsonObject) {
    try {
      const parsedResponse = normalizeExplanationResponse(JSON.parse(sanitizeJson(jsonObject)));
      if (parsedResponse) return parsedResponse;
    } catch {
      // Try recovering complete slides from malformed JSON below.
    }
  }

  const jsonArray = extractJsonArray(cleanedContent);

  if (jsonArray) {
    try {
      const parsedResponse = normalizeExplanationResponse(JSON.parse(sanitizeJson(jsonArray)));
      if (parsedResponse) return parsedResponse;
    } catch {
      // Try recovering individual slides from malformed JSON below.
    }
  }

  const recoveredSlides = recoverCompleteSlides(cleanedContent);
  if (recoveredSlides.length > 0) {
    return {
      slides: recoveredSlides.map(normalizeSlide),
      followUps: [],
    };
  }

  if (jsonObject || jsonArray || /^\s*[\[{]/.test(cleanedContent) || /"slides"\s*:/.test(cleanedContent)) {
    throw new SyntaxError('Unable to recover a valid explanation from the AI response.');
  }

  return {
    slides: [{ title: 'Answer', content: cleanedContent || EMPTY_SLIDE_FALLBACK }],
    followUps: [],
  };
}

module.exports = { getExplanationSlides };
