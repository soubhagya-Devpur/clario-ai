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
const {
  createFallbackFollowUps,
  getExplanationSlides,
  getFollowUpTopic,
} = require('../services/aiService');
const statsServicePath = require.resolve('../services/statsService');
require.cache[statsServicePath] = {
  id: statsServicePath,
  filename: statsServicePath,
  loaded: true,
  exports: { incrementStats: async () => {} },
};
const { generateExplanation } = require('../controllers/explainController');

test('extracts a short topic phrase and creates grammatical follow-ups without echoing the question', () => {
  const question = 'Give me a simple example of binary search, please!';
  assert.equal(getFollowUpTopic(question), 'binary search');

  const followUps = createFallbackFollowUps('How does binary search work?');
  assert.deepEqual(followUps, [
    'How does binary search behave when values repeat?',
    'Which boundary cases should you check for binary search?',
    'When is binary search a good fit?',
  ]);
  assert.ok(followUps.every((followUp) => !/give an example of/i.test(followUp)));
});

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

  const parsed = await getExplanationSlides('binary search', 'explain', 'advanced');

  assert.equal(groqModel, 'openai/gpt-oss-20b');
  assert.match(groqRequests[0].messages[1].content, /Depth: advanced/);
  assert.match(groqRequests[0].messages[0].content, /exactly seven sections/i);
  assert.match(groqRequests[0].messages[0].content, /Code \+ Example/);
  assert.match(groqRequests[0].messages[0].content, /Step-by-Step Trace/);
  assert.match(groqRequests[0].messages[0].content, /Edge Cases/);
  assert.match(groqRequests[0].messages[0].content, /References/);
  assert.equal(groqRequests[0].max_tokens, 8192);
  assert.equal(parsed.usedModel, 'groq-fast');
  assert.equal(parsed.slides.length, 7);
  assert.deepEqual(parsed.slides.map((slide) => slide.title), [
    'Core Concept',
    'Code + Example',
    'Step-by-Step Trace',
    'Edge Cases',
    'Common Mistakes',
    'Complexity & Trade-offs',
    'References',
  ]);
  assert.match(parsed.slides[3].content, /empty input/i);
  assert.ok(parsed.slides.every((slide) => slide.content !== 'A detailed answer was not available for this section.'));
  assert.equal(parsed.slides[0].content, expectedContent);
  assert.notEqual(parsed.slides[0].content, 'A detailed answer was not available for this section.');
  assert.match(parsed.slides[6].content, /docs\.python\.org\/3\/library\/bisect\.html/);
  assert.doesNotMatch(parsed.slides[6].content, /example\.com/);
  assert.deepEqual(parsed.followUps, [
    'How does binary search behave when values repeat?',
    'Which boundary cases should you check for binary search?',
    'When is binary search a good fit?',
  ]);
});

test('Code mode requests the same structured answer sections and selected language', async () => {
  groqRequests = [];
  groqResponse = JSON.stringify({
    slides: [{
      title: 'Implementation',
      content: 'Binary search finds a target in a sorted list.\n\n```python\ndef binary_search(values, target):\n    # Example usage\n    print(binary_search([1, 3, 5], 3))\n```',
    }],
    followUps: [],
  });

  const parsed = await getExplanationSlides('binary search', 'code');
  const systemPrompt = groqRequests[0].messages[0].content;

  assert.match(systemPrompt, /exactly seven sections/i);
  assert.match(systemPrompt, /complete runnable python example/i);
  assert.match(systemPrompt, /Step-by-Step Trace/);
  assert.match(systemPrompt, /Edge Cases/);
  assert.equal(parsed.slides.length, 7);
  assert.match(parsed.slides[1].content, /```python/);
  assert.deepEqual(parsed.followUps, [
    'How does binary search behave when values repeat?',
    'Which boundary cases should you check for binary search?',
    'When is binary search a good fit?',
  ]);
});

test('generates topic-relevant follow-ups when the model omits or returns an empty list', async () => {
  const expectedFollowUps = [
    'How does binary search behave when values repeat?',
    'Which boundary cases should you check for binary search?',
    'When is binary search a good fit?',
  ];

  for (const response of [
    { slides: [{ title: 'Answer', content: 'A concise answer.' }], followUps: [] },
    { slides: [{ title: 'Answer', content: 'A concise answer.' }] },
  ]) {
    groqResponse = JSON.stringify(response);
    const parsed = await getExplanationSlides('How does binary search work?');
    assert.deepEqual(parsed.followUps, expectedFollowUps);
  }
});

test('includes normalized follow-ups in the explanation API response', async () => {
  groqResponse = JSON.stringify({
    slides: [{ title: 'Answer', content: 'Binary search halves the search range.' }],
    followUps: [],
  });
  const response = {
    statusCode: 0,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  await generateExplanation({
    body: { question: 'binary search' },
    headers: {},
  }, response);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body.followUps, [
    'How does binary search behave when values repeat?',
    'Which boundary cases should you check for binary search?',
    'When is binary search a good fit?',
  ]);
  assert.equal(response.body.usedModel, 'groq-fast');
});

test('direct coding intent uses the selected language within the structured prompt', async () => {
  groqRequests = [];
  groqResponse = JSON.stringify({
    slides: [{ title: 'Implementation', content: 'A clean solution.' }],
    followUps: [],
  });

  await getExplanationSlides('Write a Python function that reverses a list');

  assert.match(groqRequests[0].messages[0].content, /exactly seven sections/i);
  assert.match(groqRequests[0].messages[0].content, /runnable python example/i);
  assert.match(groqRequests[0].messages[1].content, /direct, concise implementation/);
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

  assert.equal(parsed.slides[0].content, 'Recovered complete slide.');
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
  assert.equal(parsed.slides.length, 7);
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
  assert.equal(parsed.slides.length, 7);
  assert.ok(parsed.slides.every((slide) => slide.content !== 'A detailed answer was not available for this section.'));
  assert.deepEqual(parsed.followUps, [
    'How does binary search behave when values repeat?',
    'Which boundary cases should you check for binary search?',
    'When is binary search a good fit?',
  ]);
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

test('uses the requested depth and language in the prompt', async () => {
  groqRequests = [];
  groqResponse = JSON.stringify({ slides: [{ title: 'Advanced', content: 'Detailed.' }] });

  await getExplanationSlides('binary search', 'explain', 'beginner', 'groq-fast', 'go');

  assert.match(groqRequests[0].messages[1].content, /Depth: beginner/);
  assert.match(groqRequests[0].messages[1].content, /Language: go/);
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
