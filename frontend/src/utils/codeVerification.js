import {
  extractCodeBlock,
  getSlideContentOrFallback,
  splitOutputFromCode,
} from '../components/markdownUtils.js';
import { runCode, supportsRun } from './pyodideRunner.js';

export class CodeVerificationError extends Error {
  constructor(message, retryable = true) {
    super(message);
    this.name = 'CodeVerificationError';
    this.retryable = retryable;
  }
}

function normalizeOutput(output) {
  return String(output ?? '').replace(/\r\n/g, '\n').trim();
}

export async function verifyGeneratedCode(slides, execute = runCode) {
  const trace = slides.find((slide) => slide.title?.trim().toLowerCase() === 'step-by-step trace')?.content || '';
  const fencedBlocks = slides.flatMap((slide) => (
    getSlideContentOrFallback(slide.content).match(/```[^\n]*\n[\s\S]*?```/g) || []
  ));
  const nonExecutableLanguages = new Set(['text', 'txt', 'console', 'output', 'mermaid', 'plaintext', 'ascii']);
  const executableBlocks = fencedBlocks.filter((block) => {
    const { language } = extractCodeBlock(block);
    return !nonExecutableLanguages.has(language.toLowerCase());
  });
  let samples = 0;

  for (const block of executableBlocks) {
    const { language, code: rawCode } = extractCodeBlock(block);
    const { code, output: expectedOutput } = splitOutputFromCode(rawCode);
    if (!code.trim()) continue;
    if (!supportsRun(language)) {
      throw new CodeVerificationError(
        `Clario cannot verify ${language || 'this language'} examples yet. Choose Python or JavaScript before viewing generated code.`,
        false,
      );
    }
    if (!expectedOutput) {
      throw new CodeVerificationError('The code sample did not include a machine-checkable expected output.');
    }

    const result = await execute(code, language);
    if (result.error) {
      throw new CodeVerificationError(`The sample failed in the sandbox: ${result.error}`);
    }

    const expected = normalizeOutput(expectedOutput);
    const actual = normalizeOutput(result.output);
    if (actual !== expected) {
      throw new CodeVerificationError(
        `Sandbox output differed from the stated output (expected "${expected}", received "${actual}").`,
      );
    }
    if (!trace.includes(expected)) {
      throw new CodeVerificationError('The step-by-step trace does not state the verified output.');
    }
    samples += 1;
  }

  if (samples === 0 && executableBlocks.length > 0) {
    throw new CodeVerificationError('No runnable code sample could be extracted for verification.');
  }
  return { verified: true, samples };
}
