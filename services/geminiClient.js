const { GoogleGenerativeAI } = require('@google/generative-ai');

let genAI = null;

function getGenAI() {
  if (genAI) return genAI;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  genAI = new GoogleGenerativeAI(apiKey);
  return genAI;
}

async function generateJson(modelName, systemPrompt, userPrompt) {
  const client = getGenAI();
  if (!client) return null;

  const model = client.getGenerativeModel({ model: modelName || 'gemini-1.5-flash' });

  const prompt = [
    systemPrompt,
    '\n\nUser context:\n',
    userPrompt,
    '\n\nRespond ONLY with valid JSON. Do not include any explanation outside JSON.',
  ].join('');

  const result = await model.generateContent(prompt);
  const text = result.response.text();
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

module.exports = {
  generateJson,
};

