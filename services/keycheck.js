// services/keycheck.js
// Recognize an API key by shape and tell the user what it powers — WITHOUT
// gating on a single provider.
//
// Philippe's note: "the genre of api key shouldn't be gated to one language —
// just recognize the key as long as the user puts it in." So this file takes any
// key, figures out who issued it, and routes it to the right env var. The setup
// UI pairs this with a manual dropdown, so a user can always override the guess.
//
// It NEVER returns, logs, or transmits the key itself — only a verdict about it.

const PROVIDERS = {
  anthropic: {
    id: 'anthropic', label: 'Anthropic (Claude)', env: 'ANTHROPIC_API_KEY',
    powers: 'Timmy\'s text brain + all nine tools', mode: 'text', ready: true,
    where: 'console.anthropic.com', starts: 'sk-ant-'
  },
  gemini: {
    id: 'gemini', label: 'Google Gemini', env: 'GEMINI_API_KEY',
    powers: 'Live voice (full-duplex) + text', mode: 'live', ready: true,
    where: 'aistudio.google.com/apikey', starts: 'AIza'
  },
  openai: {
    id: 'openai', label: 'OpenAI', env: 'OPENAI_API_KEY',
    powers: 'not wired up yet — Anthropic or Gemini for now', mode: 'text', ready: false,
    where: 'platform.openai.com/api-keys', starts: 'sk-'
  }
};

/**
 * Detect the provider from a key's shape.
 * @returns { provider, label, env, mode, powers, ready, ok, note }
 *   ok=true  → a usable, wired-up key
 *   ok=false → recognized but not usable (unknown, temp token, or unsupported)
 */
function detect(raw) {
  const k = (raw || '').trim();
  if (!k) return { provider: null, ok: false, note: 'Paste a key to begin.' };

  // Anthropic — sk-ant-...
  if (/^sk-ant-[A-Za-z0-9_\-]{20,}$/.test(k)) return verdict('anthropic');

  // Gemini AI Studio — AIzaSy..., ~39 chars
  if (/^AIza[A-Za-z0-9_\-]{30,}$/.test(k)) return verdict('gemini');

  // Temporary Google tokens masquerading as keys — the trap worth naming
  if (/^ya29\.|^AQ\.|^auth_tokens\//.test(k)) {
    return { provider: 'gemini', ok: false,
      note: 'That looks like a temporary Google sign-in token, not an API key — it expires in about an hour. Get a permanent key at aistudio.google.com/apikey (it starts with AIzaSy).' };
  }

  // OpenAI — sk-proj-... or classic sk-...  (checked AFTER sk-ant- above)
  if (/^sk-(proj-)?[A-Za-z0-9_\-]{20,}$/.test(k)) {
    return { provider: 'openai', label: PROVIDERS.openai.label, env: PROVIDERS.openai.env,
      mode: 'text', powers: PROVIDERS.openai.powers, ready: false, ok: false,
      note: 'Recognized an OpenAI key — but OpenAI isn\'t wired into Timmy yet. Use an Anthropic or Gemini key for now.' };
  }

  return { provider: 'unknown', ok: false,
    note: 'Couldn\'t recognize that key\'s format. Double-check you copied the whole thing. Timmy currently supports Anthropic (sk-ant-…) and Gemini (AIzaSy…).' };
}

function verdict(id) {
  const p = PROVIDERS[id];
  return { provider: p.id, label: p.label, env: p.env, mode: p.mode,
    powers: p.powers, ready: p.ready, ok: true, note: null };
}

/**
 * Resolve which env var a key should be written under, honoring an explicit
 * provider override from the dropdown when the user sets one.
 */
function envFor(key, overrideProvider) {
  if (overrideProvider && PROVIDERS[overrideProvider]) return PROVIDERS[overrideProvider].env;
  const d = detect(key);
  return d.env || null;
}

/** A tiny redacted fingerprint for logs/UI — never the key itself. */
function mask(raw) {
  const k = (raw || '').trim();
  if (k.length < 10) return '••••';
  return k.slice(0, 4) + '…' + k.slice(-4);
}

module.exports = { PROVIDERS, detect, envFor, mask };
