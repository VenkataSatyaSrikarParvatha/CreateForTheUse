const OpenAI = require('openai');

let client = null;

function getClient() {
  if (client) return client;
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  client = new OpenAI({ apiKey });
  return client;
}

/**
 * Call OpenAI chat and parse response as JSON.
 * @param {string} [modelName] - e.g. 'gpt-4o-mini' (default)
 * @param {string} systemPrompt
 * @param {string} userPrompt
 * @returns {Promise<object|null>}
 */
async function generateJson(modelName, systemPrompt, userPrompt) {
  const openai = getClient();
  if (!openai) return null;

  const model = modelName || 'gpt-4o-mini';
  const userContent = [
    userPrompt,
    '\n\nRespond ONLY with valid JSON. Do not include any explanation outside JSON.',
  ].join('');

  try {
    const completion = await openai.chat.completions.create({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent },
      ],
      response_format: { type: 'json_object' },
    });
    const text = completion.choices[0]?.message?.content;
    if (!text) return null;
    return JSON.parse(text);
  } catch (err) {
    console.error('OpenAI generateJson error:', err.message);
    return null;
  }
}

module.exports = {
  generateJson,
};
