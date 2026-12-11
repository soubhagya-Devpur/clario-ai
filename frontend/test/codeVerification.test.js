import assert from 'node:assert/strict';
import test from 'node:test';
import { verifyGeneratedCode } from '../src/utils/codeVerification.js';

const codeSlides = (expected, trace = expected) => [
  {
    title: 'Code + Example',
    content: `\`\`\`javascript
console.log(2 + 3);
// Expected output: ${expected}
\`\`\``,
  },
  { title: 'Step-by-Step Trace', content: `The example prints ${trace}.` },
];

test('accepts code only when sandbox output matches the example and trace', async () => {
  const result = await verifyGeneratedCode(codeSlides('5'), async () => ({
    output: '5\n',
    error: null,
  }));
  assert.deepEqual(result, { verified: true, samples: 1 });
});

test('rejects generated code when the sandbox output differs from the stated output', async () => {
  await assert.rejects(
    verifyGeneratedCode(codeSlides('5'), async () => ({ output: '4', error: null })),
    /differed from the stated output/,
  );
});

test('rejects a trace that disagrees with the verified output', async () => {
  await assert.rejects(
    verifyGeneratedCode(codeSlides('5', '4'), async () => ({ output: '5', error: null })),
    /trace does not state the verified output/,
  );
});

test('does not expose code written in a language without an available sandbox', async () => {
  const slides = [{
    title: 'Code + Example',
    content: '```java\nSystem.out.println(5);\n// Expected output: 5\n```',
  }];
  await assert.rejects(verifyGeneratedCode(slides), /cannot verify java examples/i);
});
