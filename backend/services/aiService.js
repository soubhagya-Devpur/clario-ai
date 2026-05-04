const Groq = require('groq-sdk');

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

/**
 * Calls Google Gemini REST API and returns structured slide data for the given topic.
 * @param {string} question - The user's question/doubt.
 * @returns {Promise<Array<{title: string, content: string}>>}
 */
async function getExplanationSlides(question) {
  const prompt = `You are an expert educator. Explain the following topic in simple terms.

Topic: ${question}

Break it into 5 slide sections with beginner-friendly content (2-3 sentences each).

Return ONLY a valid JSON array — no markdown, no code fences, no extra text:
[
  { "title": "...", "content": "2-3 sentences max" },
  { "title": "...", "content": "2-3 sentences max" }
]`;

  const completion = await groq.chat.completions.create({
    messages: [
      {
        role: 'user',
        content: prompt,
      },
    ],
    model: 'llama-3.1-8b-instant',
    temperature: 0.7,
    max_tokens: 1024,
  });

  const rawContent = completion.choices[0]?.message?.content?.trim();

  // Strip markdown code fences if model adds them
  const jsonString = rawContent
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/, '')
    .trim();

  const slides = JSON.parse(jsonString);

  if (!Array.isArray(slides)) {
    throw new Error('AI response is not a valid array');
  }

  return slides;
}

module.exports = { getExplanationSlides };
