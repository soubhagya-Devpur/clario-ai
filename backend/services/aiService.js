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

/**
 * Calls the selected model and returns structured explanation data for the given topic.
 * @param {string} question - The user's question/doubt.
 * @returns {Promise<{slides: Array<{title: string, content: string}>, followUps: string[], usedModel: string}>}
 */
async function getExplanationSlides(
  question,
  mode = 'explain',
  depth = 'intermediate',
  model = 'groq-fast',
  language = 'python',
  verificationFeedback = '',
) {
  const normalizedQuestion = capitalizeQuestion(question);
  const normalizedDepth = Object.prototype.hasOwnProperty.call(DEPTH_GUIDANCE, depth) ? depth : 'intermediate';
  const supportedLanguages = new Set(['python', 'javascript', 'typescript', 'java', 'cpp', 'go']);
  const normalizedLanguage = supportedLanguages.has(language) ? language : 'python';
  const selectedModel = Object.prototype.hasOwnProperty.call(MODEL_PRESETS, model) ? model : 'groq-fast';
  const depthGuidance = DEPTH_GUIDANCE[normalizedDepth];
  const isCodeResponse = mode === 'code' || startsWithCodingIntent(normalizedQuestion);
  const responseDepthGuidance = `${depthGuidance.guidance} ${isCodeResponse
    ? `Use clean, runnable ${normalizedLanguage} code.`
    : ''}`;
  const modeInstructions = isCodeResponse
    ? `Prioritize a direct, concise implementation in ${normalizedLanguage}.`
    : "Answer the user's question directly in a structured learning format.";

  const responseInstructions = `Return exactly seven sections, in this order, with these exact titles:
1. "Core Concept" — explain key terms on first use; tune vocabulary, depth and examples to ${normalizedDepth}.
2. "Code + Example" — provide a complete runnable ${normalizedLanguage} example when suited to the topic. Add deterministic usage and exact expected output in a language comment. For non-code topics, explain why code is not applicable.
3. "Step-by-Step Trace" — for algorithms, show a state table with columns low, high, mid, value, decision and mark low/mid/high on the example array. State transitions and the final output must agree with the code.
4. "Edge Cases" — explicitly cover empty input, a single element, duplicates, out-of-range values, and relevant language pitfalls. Explain overflow-safe midpoint calculation where relevant (for example, low + (high - low) / 2 in Java/C++).
5. "Common Mistakes" — cover off-by-one errors, infinite loops, and incorrect assumptions relevant to the topic.
6. "Complexity & Trade-offs" — concise time/space complexity and practical trade-offs. Label material beyond ${normalizedDepth} level as "Advanced".
7. "References" — include 2-3 real, trusted references for conceptual topics only; use canonical URLs you know to be valid. If no directly relevant reliable source is known, say no references were selected rather than inventing links.
Define every technical term on first use. Never invent links. Set followUps to three natural, grammatical questions about the extracted topic; do not repeat the raw question or phrases such as "give an example of".`;

  const followUpsExample = '["What happens when the input contains duplicates?", "Which boundary cases should be checked?", "When is this approach a good fit?"]';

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

Depth: ${normalizedDepth}
Language: ${normalizedLanguage}
${verificationFeedback ? `The previous sample failed sandbox verification: ${verificationFeedback}. Correct the implementation, expected output, and trace; do not claim verification.` : ''}`;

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

function getFollowUpTopic(question) {
  const topic = String(question || '')
    .trim()
    .replace(/[?!.,\s]+$/g, '')
    .replace(/^(?:please\s+)?(?:can|could|would)\s+you\s+/i, '')
    .replace(/^(?:please\s+)?(?:give me|show me)\s+(?:a|an)?\s*(?:simple\s+)?(?:example|overview|explanation)\s+(?:of\s+)?/i, '')
    .replace(/^(?:please\s+)?(?:explain|describe|define|write|implement|create|code|program|build|generate|tell\s+me\s+about)\s+/i, '')
    .replace(/^(?:what\s+(?:(?:is|are|happens\s+to|happens\s+when)|does|do)|how\s+(?:does|do|is|are|can|to)|why\s+(?:does|do|is|are)|when\s+(?:should|does|do|is|are)|where\s+(?:is|are|does|do))\s+/i, '')
    .replace(/\b(?:work|works|working)\s*$/i, '')
    .replace(/\s+(?:with|using)\s+(?:an?\s+)?(?:simple\s+)?example$/i, '')
    .replace(/\s+(?:in\s+simple\s+terms|for\s+beginners)$/i, '')
    .replace(/[,;]?\s*please$/i, '')
    .replace(/[?!.,\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return (topic || 'this topic').slice(0, 60).trim();
}

function createFallbackFollowUps(question) {
  const topic = getFollowUpTopic(question);
  return [
    `How does ${topic} behave when values repeat?`,
    `Which boundary cases should you check for ${topic}?`,
    `When is ${topic} a good fit?`,
  ];
}

function getVettedReferences(question) {
  const topic = String(question || '').toLowerCase();
  if (/\b(binary search|search in a sorted|bisect)\b/.test(topic)) {
    return [
      '[Python bisect documentation](https://docs.python.org/3/library/bisect.html)',
      '[CP-Algorithms: Binary Search](https://cp-algorithms.com/num_methods/binary_search.html)',
    ];
  }
  if (/\b(consensus|raft|paxos)\b/.test(topic)) {
    return [
      '[In Search of an Understandable Consensus Algorithm (Raft)](https://raft.github.io/raft.pdf)',
      '[The Part-Time Parliament (Paxos)](https://lamport.azurewebsites.net/pubs/lamport-paxos.pdf)',
    ];
  }
  if (/\b(cache|caching|cache-control)\b/.test(topic)) {
    return [
      '[MDN: HTTP caching](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching)',
      '[RFC 9111: HTTP Caching](https://www.rfc-editor.org/rfc/rfc9111)',
    ];
  }
  if (/\breact\b/.test(topic)) {
    return [
      '[React: Learn](https://react.dev/learn)',
      '[React: Reference](https://react.dev/reference/react)',
    ];
  }
  return [];
}

const ANSWER_SECTIONS = [
  'Core Concept',
  'Code + Example',
  'Step-by-Step Trace',
  'Edge Cases',
  'Common Mistakes',
  'Complexity & Trade-offs',
  'References',
];

const EMPTY_SECTION_CONTENT = {
  'Core Concept': 'A focused explanation of this concept belongs here.',
  'Code + Example': 'A code sample is not applicable to this question, or no runnable example was provided.',
  'Step-by-Step Trace': 'A step-by-step trace is not applicable to this question, or no trace was provided.',
  'Edge Cases': 'Check empty input, a single element, duplicates, out-of-range values, and language-specific pitfalls. In Java and C++, compute a midpoint with low + (high - low) / 2 to avoid overflow.',
  'Common Mistakes': 'Avoid off-by-one errors, loops that do not make progress, and assumptions that the input always satisfies preconditions.',
  'Complexity & Trade-offs': 'Complexity and practical trade-offs depend on the specific implementation. Advanced: verify the assumptions before applying asymptotic bounds.',
  References: 'No vetted reference links were selected for this topic.',
};

function identifySection(slide) {
  const title = slide.title.toLowerCase();
  if (/core concept/.test(title)) return 'Core Concept';
  if (/code.*example|clean code|implementation/.test(title)) return 'Code + Example';
  if (/step.*trace|trace|walkthrough/.test(title)) return 'Step-by-Step Trace';
  if (/edge case/.test(title)) return 'Edge Cases';
  if (/common mistake/.test(title)) return 'Common Mistakes';
  if (/complexity|trade.?off/.test(title)) return 'Complexity & Trade-offs';
  if (/reference/.test(title)) return 'References';
  if (/```/.test(slide.content)) return 'Code + Example';
  return null;
}

function normalizeStructuredSlides(slides) {
  const sections = new Map();
  const normalizedSlides = slides.map(normalizeSlide);
  normalizedSlides.forEach((slide) => {
    let section = identifySection(slide);
    if (!section || sections.has(section)) {
      section = ANSWER_SECTIONS.find((candidate) => !sections.has(candidate));
    }
    if (section) sections.set(section, slide.content);
  });

  return ANSWER_SECTIONS.map((title) => ({
    title,
    content: sections.get(title) || EMPTY_SECTION_CONTENT[title],
  }));
}

function normalizeExplanationResponse(value, question) {
  let slides;

  if (Array.isArray(value)) {
    slides = value;
  } else if (value && typeof value === 'object' && Array.isArray(value.slides)) {
    slides = value.slides;
  } else {
    return null;
  }

  if (!isSlideArray(slides)) return null;

  const normalizedSlides = normalizeStructuredSlides(slides.length > 0 ? slides : [{}]);
  const referencesSlide = normalizedSlides.find((slide) => slide.title.toLowerCase() === 'references');
  if (referencesSlide) {
    const references = getVettedReferences(question);
    referencesSlide.content = references.length
      ? references.join('\n\n')
      : 'No vetted reference links were selected for this topic.';
  }
  return {
    slides: normalizedSlides,
    followUps: createFallbackFollowUps(question),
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

module.exports = { getExplanationSlides, createFallbackFollowUps, getFollowUpTopic };
