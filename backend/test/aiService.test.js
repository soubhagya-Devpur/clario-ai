const assert = require('node:assert/strict');
const test = require('node:test');

let groqResponse = '';
const groqModulePath = require.resolve('groq-sdk', { paths: [__dirname] });

require.cache[groqModulePath] = {
  id: groqModulePath,
  filename: groqModulePath,
  loaded: true,
  exports: class MockGroq {
    constructor() {
      this.chat = {
        completions: {
          create: async () => ({
            choices: [{ message: { content: groqResponse } }],
          }),
        },
      };
    }
  },
};

process.env.GROQ_API_KEY = 'parser-regression-test-key';
const { getExplanationSlides } = require('../services/aiService');

test('preserves slide content and follow-ups from a top-level Groq JSON object', async () => {
  const expectedContent = 'Binary search runs in O(log n).';
  groqResponse = JSON.stringify({
    slides: [{ title: 'Overview', content: expectedContent }],
    followUps: ['How does binary search handle duplicates?'],
  });

  const parsed = await getExplanationSlides('binary search');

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
