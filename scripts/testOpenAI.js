require('dotenv').config();

const { generateJson } = require('../services/openaiClient');

async function main() {
  const result = await generateJson(
    'gpt-4o-mini',
    'Return ONLY JSON with key answer (string).',
    JSON.stringify({ question: 'Hello' })
  );
  console.log('Result:', result);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

