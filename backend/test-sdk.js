require('dotenv').config();
const Groq = require('groq-sdk');

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

async function test() {
  try {
    const response = await groq.chat.completions.create({
      model: 'openai/gpt-oss-20b',
      messages: [{ role: 'user', content: 'Say "API key works!" in 5 words max.' }],
    });
    console.log("SUCCESS:", response.choices[0]?.message?.content);
  } catch (err) {
    console.error("ERROR:", err.message);
  }
}

test();
