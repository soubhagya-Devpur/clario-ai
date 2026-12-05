const assert = require('node:assert/strict');
const test = require('node:test');

let groqResponse = '';
let groqModel = '';
let groqRequests = [];
let groqErrors = {};
let geminiResponse = '';
let geminiError = null;
let geminiRequest = null;
const groqModulePath = require.resolve('groq-sdk', { paths: [__dirname] });
const geminiModulePath = require.resolve('@google/genai', { paths: [__dirname] });

require.cache[groqModulePath] = {
  id: groqModulePath,
  filename: groqModulePath,
  loaded: true,
  exports: class MockGroq {
    constructor() {
      this.chat = {
        completions: {
          create: async (request) => {
            groqModel = request.model;
            groqRequests.push(request);
            if (groqErrors[request.model]) throw groqErrors[request.model];
            return { choices: [{ message: { content: groqResponse } }] };
          },
        },
      };
    }
  },
};

require.cache[geminiModulePath] = {
  id: geminiModulePath,
  filename: geminiModulePath,
  loaded: true,
  exports: {
    GoogleGenAI: class MockGoogleGenAI {
      constructor() {
        this.models = {
          generateContent: async (request) => {
            geminiRequest = request;
            if (geminiError) throw geminiError;
            return { text: geminiResponse };
          },
        };
      }
    },
  },
};

process.env.GROQ_API_KEY = 'parser-regression-test-key';
process.env.GEMINI_API_KEY = 'parser-regression-test-key';
const { getExplanationSlides } = require('../services/aiService');

test('preserves slide content and follow-ups from a top-level Groq JSON object', async () => {
  groqRequests = [];
  const expectedContent = 'Binary search runs in O(log n).';
  groqResponse = JSON.stringify({
    slides: [
      { title: 'Overview', content: expectedContent },
      { title: 'Invariant', content: 'The search range always contains the target, if present.' },
      { title: 'Complexity', content: 'Each iteration halves the remaining search space.' },
      { title: 'Trade-offs', content: 'The input must be sorted before the search.' },
    ],
    followUps: ['How does binary search handle duplicates?'],
  });

  const parsed = await getExplanationSlides('binary search');

  assert.equal(groqModel, 'openai/gpt-oss-20b');
  assert.match(groqRequests[0].messages[1].content, /Depth: advanced/);
  assert.match(groqRequests[0].messages[0].content, /Never write dense walls of text/);
  assert.match(groqRequests[0].messages[0].content, /exactly four slides/);
  assert.match(groqRequests[0].messages[0].content, /Complete Implementation/);
  assert.match(groqRequests[0].messages[0].content, /multiple normal and edge-case tests/);
  assert.match(groqRequests[0].messages[0].content, /print a clear step-by-step state trace/);
  assert.match(groqRequests[0].messages[0].content, /fenced Markdown code blocks with an explicit language tag/);
  assert.match(groqRequests[0].messages[0].content, /Never output code lines outside a fenced block/);
  assert.match(groqRequests[0].messages[0].content, /fenced Markdown code blocks with an explicit language tag/);
  assert.match(groqRequests[0].messages[0].content, /Never output code lines outside a fenced block/);
  assert.match(groqRequests[0].messages[1].content, /• \*\*Invariant:\*\*/);
  assert.equal(groqRequests[0].max_tokens, 8192);
  assert.equal(parsed.usedModel, 'groq-fast');
  assert.equal(parsed.slides.length, 4);
  assert.ok(parsed.slides.every((slide) => slide.content !== 'A detailed answer was not available for this section.'));
  assert.equal(parsed.slides[0].content, expectedContent);
  assert.notEqual(parsed.slides[0].content, 'A detailed answer was not available for this section.');
  assert.deepEqual(parsed.followUps, ['How does binary search handle duplicates?']);
});

test('parses a top-level slide array', async () => {
  groqResponse = JSON.stringify([
    { title: 'Overview', content: 'A sorted list can be searched by repeatedly halving the range.' },
  ]);

  const parsed = await getExplanationSlides('binary search');

  assert.equal(parsed.slides[0].content, 'A sorted list can be searched by repeatedly halving the range.');
});

test('maps alternate slide text and uses fallback only when slide content is absent', async () => {
  groqResponse = JSON.stringify({
    slides: [{ title: 'Overview', content: '  ', answer: 'Recovered from the answer field.' }],
  });
  let parsed = await getExplanationSlides('binary search');
  assert.equal(parsed.slides[0].content, 'Recovered from the answer field.');

  groqResponse = JSON.stringify({ slides: [] });
  parsed = await getExplanationSlides('binary search');
  assert.equal(
    parsed.slides[0].content,
    'A detailed answer was not available for this section. Try rephrasing your question or asking for one specific detail.',
  );
});

test('recovers complete slides from a truncated object response', async () => {
  groqResponse = '{"slides":[{"title":"Overview","content":"Recovered complete slide."},{"title":"Unfinished","content":"cut off';

  const parsed = await getExplanationSlides('binary search');

  assert.deepEqual(parsed.slides.map((slide) => slide.content), ['Recovered complete slide.']);
});

test('uses the reasoning Groq preset and reports the model that answered', async () => {
  groqRequests = [];
  groqResponse = JSON.stringify({
    slides: [
      { title: 'Architecture', content: 'A careful answer.' },
      { title: 'Execution', content: 'The request follows a deterministic path.' },
      { title: 'Complexity', content: 'The work scales with the input size.' },
      { title: 'Trade-offs', content: 'The design favors reliability.' },
    ],
    followUps: ['What is the bottleneck?', 'How can it be optimized?', 'What are the alternatives?'],
  });

  const parsed = await getExplanationSlides('binary search', 'explain', 'intermediate', 'groq-reasoning');

  assert.equal(groqModel, 'llama-3.3-70b-versatile');
  assert.deepEqual(groqRequests[0].response_format, { type: 'json_object' });
  assert.match(groqRequests[0].messages[1].content, /JSON/);
  assert.match(groqRequests[0].messages[0].content, /JSON/);
  assert.match(groqRequests[0].messages[0].content, /"slides"/);
  assert.match(groqRequests[0].messages[0].content, /"followUps"/);
  assert.equal(groqRequests[0].temperature, 0.4);
  assert.equal(groqRequests[0].max_tokens, 8192);
  assert.equal(parsed.slides.length, 4);
  assert.ok(parsed.slides.every((slide) => slide.content !== 'A detailed answer was not available for this section.'));
  assert.equal(parsed.usedModel, 'groq-reasoning');
});

test('formats Gemini output as JSON and returns the shared structured response', async () => {
  geminiError = null;
  geminiResponse = `\`\`\`json\n${JSON.stringify({
    slides: [
      { title: 'Gemini', content: 'A structured answer.' },
      { title: 'Mechanism', content: 'The request uses the model response interface.' },
      { title: 'Complexity', content: 'The result is parsed once and normalized.' },
      { title: 'Trade-offs', content: 'Structured generation keeps rendering predictable.' },
    ],
    followUps: ['A follow-up?', 'Another follow-up?', 'One more follow-up?'],
  })}\n\`\`\``;

  const parsed = await getExplanationSlides('binary search', 'explain', 'intermediate', 'gemini-flash');

  assert.equal(geminiRequest.model, 'gemini-2.5-flash');
  assert.equal(geminiRequest.config.responseMimeType, 'application/json');
  assert.equal(geminiRequest.config.maxOutputTokens, 8192);
  assert.equal(parsed.slides[0].content, 'A structured answer.');
  assert.equal(parsed.slides.length, 4);
  assert.ok(parsed.slides.every((slide) => slide.content !== 'A detailed answer was not available for this section.'));
  assert.deepEqual(parsed.followUps, ['A follow-up?', 'Another follow-up?', 'One more follow-up?']);
  assert.equal(parsed.usedModel, 'gemini-flash');
});

test('falls back to fast Groq when Gemini fails', async () => {
  geminiError = new Error('Gemini unavailable');
  groqResponse = JSON.stringify({ slides: [{ title: 'Fallback', content: 'Groq answered.' }] });

  const parsed = await getExplanationSlides('binary search', 'explain', 'intermediate', 'gemini-flash');

  assert.equal(groqModel, 'openai/gpt-oss-20b');
  assert.equal(parsed.slides[0].content, 'Groq answered.');
  assert.equal(parsed.usedModel, 'groq-fast');
  geminiError = null;
});

test('falls back to fast Groq when the Gemini API key is missing', async () => {
  delete process.env.GEMINI_API_KEY;
  groqResponse = JSON.stringify({ slides: [{ title: 'Fallback', content: 'Groq answered.' }] });

  const parsed = await getExplanationSlides('binary search', 'explain', 'intermediate', 'gemini-flash');

  assert.equal(parsed.usedModel, 'groq-fast');
  assert.equal(parsed.slides[0].content, 'Groq answered.');
  process.env.GEMINI_API_KEY = 'parser-regression-test-key';
});

test('uses advanced depth even when a caller requests a lower depth', async () => {
  groqRequests = [];
  groqResponse = JSON.stringify({ slides: [{ title: 'Advanced', content: 'Detailed.' }] });

  await getExplanationSlides('binary search', 'explain', 'beginner');

  assert.match(groqRequests[0].messages[1].content, /Depth: advanced/);
});

test('falls back from Groq reasoning on non-401 errors and reports Fast', async () => {
  groqRequests = [];
  groqErrors = { 'llama-3.3-70b-versatile': Object.assign(new Error('Model unavailable'), { status: 503 }) };
  groqResponse = JSON.stringify({ slides: [{ title: 'Fallback', content: 'Fast answered.' }] });
  const originalWarn = console.warn;
  let warning = '';
  console.warn = (message) => { warning = message; };

  let parsed;
  try {
    parsed = await getExplanationSlides('binary search', 'explain', 'advanced', 'groq-reasoning');
  } finally {
    console.warn = originalWarn;
  }

  assert.deepEqual(groqRequests.map((request) => request.model), [
    'llama-3.3-70b-versatile',
    'openai/gpt-oss-20b',
  ]);
  assert.equal(warning, 'Groq reasoning model failed; falling back to groq-fast: Model unavailable');
  assert.equal(parsed.usedModel, 'groq-fast');
  groqErrors = {};
});

test('does not retry Groq reasoning for HTTP 401', async () => {
  groqRequests = [];
  const unauthorizedError = Object.assign(new Error('Unauthorized'), { status: 401 });
  groqErrors = { 'llama-3.3-70b-versatile': unauthorizedError };

  await assert.rejects(
    getExplanationSlides('binary search', 'explain', 'advanced', 'groq-reasoning'),
    unauthorizedError,
  );
  assert.deepEqual(groqRequests.map((request) => request.model), ['llama-3.3-70b-versatile']);
  groqErrors = {};
});

test('falls back to fast Groq when Gemini JSON parsing fails', async () => {
  geminiError = null;
  geminiResponse = '```json\n{"slides":[{"title":"unfinished"';
  groqResponse = JSON.stringify({ slides: [{ title: 'Fallback', content: 'Fast answered.' }] });

  const parsed = await getExplanationSlides('binary search', 'explain', 'advanced', 'gemini-flash');

  assert.equal(parsed.usedModel, 'groq-fast');
  assert.equal(parsed.slides[0].content, 'Fast answered.');
});
