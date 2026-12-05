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

function startsWithCodingIntent(question) {
  return /^(?:please\s+)?(?:write|implement|code|create|program|build|generate)\b|\b(?:code|program|snippet|script|function)\s+(?:for|to|in)\b/i.test(question.trim());
}

function isGeneralNonCodeQuery(question, mode) {
  if (mode === 'code' || startsWithCodingIntent(question)) return false;
  return /\b(ideas?|brainstorm|tips|roadmap|career|resume|project\s+ideas?|list\s+of|pros\s+and\s+cons|best\s+practices|compare|difference\s+between|why\s+use|when\s+to\s+use)\b/i.test(question.trim());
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
  const isCodeResponse = mode === 'code' || startsWithCodingIntent(normalizedQuestion);
  const isGeneralResponse = isGeneralNonCodeQuery(normalizedQuestion, mode);

  const responseDepthGuidance = isCodeResponse
    ? 'Prioritize technical correctness and clean, production-style code while staying concise.'
    : isGeneralResponse
      ? 'Give practical, concrete, well-structured insights with bold lead-ins and actionable details.'
      : depthGuidance.guidance;

  const modeInstructions = isCodeResponse
    ? 'Give the user a direct, concise implementation. Keep the code clean, production-style, runnable, and easy to copy.'
    : isGeneralResponse
      ? 'The user asked an open-ended, brainstorming, or non-coding question. Answer directly with structured, practical bullet sections—do NOT force code blocks or Big-O complexity sections.'
      : 'The user requested a technical/CS conceptual explanation. Answer clearly and directly in structured slide form.';

    const responseInstructions = isCodeResponse
    ? `Return one section by default, with no more than two sections. The first section must begin with one crisp summary sentence immediately followed by a fenced code block containing the complete solution. Use short, useful inline comments (for example, "# Target found" and "# Discard left half") and put a clean example-usage block at the bottom of the code, marked with the language's comment syntax (for example, "# Example usage" or "// Example usage"). When writing Python, use ONLY the Python standard library so it runs cleanly in browser Pyodide without third-party packages. Keep the code copy-pasteable and runnable with the Run button. Do not include verbose tracing, per-iteration print/log calls, or test-output noise; print or log only the final example result when useful. Add an optional second section titled "Complexity & Notes" only when useful, with at most three brief bullets. Set "followUps" to an empty array.`
    : isGeneralResponse
      ? `Return a SINGLE item in the "slides" array (do NOT split into multiple slides) with "title": "" (empty string) and "content" formatted like a crisp, helpful AI assistant answer:
- Start with ONE direct, natural opening sentence (e.g., "Here are 5 practical AI project ideas ranging from beginner ML to modern RAG and agent systems:").
- Follow with a clean numbered list (1. **Bold Title:** concise 1-2 sentence explanation) or scannable bullet points.
- End with ONE short, helpful closing tip or next-step suggestion.
- Do NOT include code blocks, step-by-step traces, or Big-O complexity sections unless explicitly requested. Set "followUps" to an empty array.`
      : `Return exactly four sections with these titles and purposes:
1. "Core Concept" — one crisp takeaway sentence followed by 3 to 4 concise, bold-led bullets such as "• **Invariant:** ...".
2. "Clean Code + Example" — complete, readable, runnable code using ONLY the Python standard library (no third-party packages like torch, numpy, or transformers) with brief comments and a clean example-usage block at the bottom. Keep the code free of verbose tracing or per-iteration print/log calls; show the walkthrough separately in the next section.
3. "Step-by-Step Trace" — show a concrete example and state transitions in a clear, compact fenced text block.
4. "Complexity & Trade-offs" — concise time/space complexity and practical trade-off bullets.
Keep all sections technically deep but easy to scan; never write dense walls of text. Set "followUps" to an empty array.`;

  const followUpsExample = '[]';

  const prompt = `${modeInstructions}

User question: ${normalizedQuestion}

Return only a valid JSON object with exactly these top-level keys and this shape:
{
  "slides": [
    { "title": "...", "content": "..." }
  ],
  "followUps": ${followUpsExample}
}

${responseInstructions}

Depth: ${normalizedDepth}`;

  const systemInstruction = `You are Clario, a friendly AI tutor. ${responseDepthGuidance} ${responseInstructions} Return only valid JSON with exactly these top-level keys: "slides" and "followUps". Every slide must contain exactly "title" and "content". Wrap all code in fenced Markdown blocks with an explicit language tag when code is included, and do not add prose outside the JSON. Never use raw LaTeX math delimiters.`;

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

    return { ...parseExplanationResponse(rawContent, question), usedModel: presetKey };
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

function getFollowUpTopic(question) {
  const topic = String(question || '')
    .trim()
    .replace(/[?!.\s]+$/g, '')
    .replace(/^(?:please\s+)?(?:can you|could you|would you)\s+/i, '')
    .replace(/^(?:please\s+)?(?:explain|describe|define|write|implement|create|code|program\s+for|build|generate|what\s+is|what\s+are|how\s+does|how\s+do|why\s+does|why\s+do|tell\s+me\s+about)\s+/i, '')
    .replace(/\s+work$/i, '')
    .trim();

  return (topic || 'this topic').slice(0, 80).trim();
}

function createFallbackFollowUps(question) {
  const topic = getFollowUpTopic(question).slice(0, 60).trim();
  return [
    `Can you give an example of ${topic}?`,
    `What edge cases matter for ${topic}?`,
    `Where is ${topic} useful?`,
  ];
}

function normalizeExplanationResponse(value, question) {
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

  const normalizedFollowUps = normalizeFollowUps(followUps);
  return {
    slides: slides.length > 0 ? slides.map(normalizeSlide) : [normalizeSlide({})],
    followUps: normalizedFollowUps.length > 0
      ? normalizedFollowUps
      : createFallbackFollowUps(question),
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

function parseExplanationResponse(rawContent, question) {
  const cleanedContent = stripMarkdownCodeFences(rawContent);

  try {
    const parsedResponse = normalizeExplanationResponse(JSON.parse(sanitizeJson(cleanedContent)), question);
    if (parsedResponse) return parsedResponse;
  } catch {
    // Extract the JSON payload below when the model includes surrounding text or truncates output.
  }

  const jsonObject = extractJsonObject(cleanedContent);

  if (jsonObject) {
    try {
      const parsedResponse = normalizeExplanationResponse(JSON.parse(sanitizeJson(jsonObject)), question);
      if (parsedResponse) return parsedResponse;
    } catch {
      // Try recovering complete slides from malformed JSON below.
    }
  }

  const jsonArray = extractJsonArray(cleanedContent);

  if (jsonArray) {
    try {
      const parsedResponse = normalizeExplanationResponse(JSON.parse(sanitizeJson(jsonArray)), question);
      if (parsedResponse) return parsedResponse;
    } catch {
      // Try recovering individual slides from malformed JSON below.
    }
  }

  const recoveredSlides = recoverCompleteSlides(cleanedContent);
  if (recoveredSlides.length > 0) {
    return {
      slides: recoveredSlides.map(normalizeSlide),
      followUps: createFallbackFollowUps(question),
    };
  }

  if (jsonObject || jsonArray || /^\s*[\[{]/.test(cleanedContent) || /"slides"\s*:/.test(cleanedContent)) {
    throw new SyntaxError('Unable to recover a valid explanation from the AI response.');
  }

  return {
    slides: [{ title: 'Answer', content: cleanedContent || EMPTY_SLIDE_FALLBACK }],
    followUps: createFallbackFollowUps(question),
  };
}

module.exports = { getExplanationSlides };
