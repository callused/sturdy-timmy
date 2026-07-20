// services/claude.js
// Minimal Anthropic Messages API client using global fetch (Node 18+).
// Deliberately NOT using @anthropic-ai/sdk — it was require()d in routes/timmy.js
// without being in package.json, which crashed the server at boot on every deploy
// and kept Render pinned to an old build.

const API_URL = 'https://api.anthropic.com/v1/messages';
const MODEL = 'claude-3-5-haiku-20241022';

function getApiKey() {
  return process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY || null;
}

function isConfigured() {
  return !!getApiKey();
}

/**
 * Call Claude. Returns the text of the first content block.
 * @param {object} opts { system, userMessage, maxTokens }
 */
async function complete({ system, userMessage, maxTokens = 200 }) {
  const key = getApiKey();
  if (!key) throw new Error('ANTHROPIC_API_KEY not set');

  const resp = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content: userMessage }]
    })
  });

  if (!resp.ok) {
    const errBody = await resp.text().catch(() => '');
    throw new Error(`Anthropic API ${resp.status}: ${errBody.slice(0, 300)}`);
  }

  const data = await resp.json();
  return (data.content && data.content[0] && data.content[0].text || '').trim();
}

module.exports = { complete, isConfigured, MODEL };
