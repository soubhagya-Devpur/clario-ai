require('dotenv').config();
const Groq = require('groq-sdk');

async function test() {
  try {
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
    const response = await groq.models.list();
    console.log(response.data.map(model => model.id));
  } catch (err) {
    console.error("ERROR:", err.message);
  }
}

test();
