// Owns: GET /share/:code — referral share page showing count + share buttons.
// Does NOT own: referral code generation (routes/waitlist.js) or referral DB queries (db/waitlist.js).
const router = require('express').Router();
const { getSignupByReferralCode, getReferralCount } = require('../db/waitlist');

router.get('/:code', async (req, res) => {
  const code = (req.params.code || '').toLowerCase();

  // Validate code format before DB hit
  if (!/^[a-f0-9]{8}$/.test(code)) {
    return res.status(404).send('Not found');
  }

  const signup = await getSignupByReferralCode(code).catch(() => null);
  if (!signup) {
    return res.status(404).send('Referral link not found');
  }

  const referralCount = await getReferralCount(code).catch(() => 0);
  const shareUrl = `https://sturdybuddy.com/?ref=${code}`;

  // Mask email for display: j***@example.com
  const emailParts = signup.email.split('@');
  const masked = emailParts[0].slice(0, 1) + '***@' + emailParts[1];

  const tweetText = encodeURIComponent(`I'm using Sturdy — a gorilla named Timmy that stops you from doomscrolling at 2 AM. Sign up: ${shareUrl}`);
  const mailtoSubject = encodeURIComponent('Timmy can stop your 2 AM spirals');
  const mailtoBody = encodeURIComponent(`Hey — I've been using Sturdy, a focus app where a gorilla named Timmy intervenes when you're about to doom scroll or impulse buy at 2 AM. It's actually useful.\n\nJoin the waitlist: ${shareUrl}`);

  const referralLine = referralCount === 0
    ? `You haven't referred anyone yet.`
    : referralCount === 1
      ? `You've referred <span style="color:#f5c842;font-weight:600;">1 person</span>.`
      : `You've referred <span style="color:#f5c842;font-weight:600;">${referralCount} people</span>.`;

  res.type('html').send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Share Sturdy — Timmy wants more friends</title>
<meta name="description" content="Share Sturdy with friends. A gorilla named Timmy will stop their 2 AM spirals.">
<meta property="og:title" content="Share Sturdy — Timmy wants more friends">
<meta property="og:description" content="Help Timmy stop more 2 AM doom scrolls.">
<meta property="og:image" content="https://sturdybuddy.com/og-image.svg">
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --bg: #0a0a0f;
    --surface: #12121a;
    --border: #1e1e2e;
    --amber: #f5c842;
    --text: #ccccdd;
    --muted: #8888a0;
    --dim: #55556a;
  }
  body {
    background: var(--bg);
    color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 40px 20px;
  }
  .card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 48px 40px 40px;
    max-width: 520px;
    width: 100%;
    text-align: center;
  }
  .timmy {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 80px;
    height: 80px;
    border-radius: 50%;
    background: #1a1a24;
    border: 1px solid #2a2a3a;
    font-size: 40px;
    margin-bottom: 28px;
  }
  h1 {
    font-size: 28px;
    font-weight: 700;
    color: var(--amber);
    letter-spacing: -0.5px;
    margin-bottom: 12px;
  }
  .subtitle {
    font-size: 15px;
    color: var(--muted);
    line-height: 1.5;
    margin-bottom: 32px;
  }
  .referral-count {
    font-size: 15px;
    color: var(--text);
    margin-bottom: 28px;
    padding: 16px;
    background: #0e0e18;
    border-radius: 8px;
    border: 1px solid var(--border);
  }
  .link-box {
    display: flex;
    align-items: center;
    gap: 8px;
    background: #0e0e18;
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 10px 12px;
    margin-bottom: 24px;
    cursor: pointer;
  }
  .link-text {
    flex: 1;
    font-size: 13px;
    color: var(--muted);
    text-overflow: ellipsis;
    overflow: hidden;
    white-space: nowrap;
    text-align: left;
  }
  .copy-btn {
    flex-shrink: 0;
    padding: 6px 14px;
    font-size: 12px;
    font-weight: 600;
    background: var(--amber);
    color: #0a0a0f;
    border: none;
    border-radius: 5px;
    cursor: pointer;
    transition: opacity 0.15s;
  }
  .copy-btn:hover { opacity: 0.85; }
  .share-btns {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 28px;
  }
  .share-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 14px 20px;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    text-decoration: none;
    transition: opacity 0.15s;
    letter-spacing: -0.2px;
  }
  .share-btn:hover { opacity: 0.85; }
  .btn-twitter {
    background: #000;
    color: #fff;
    border: 1px solid #333;
  }
  .btn-email {
    background: #1a1a24;
    color: var(--text);
    border: 1px solid var(--border);
  }
  .divider {
    border: none;
    border-top: 1px solid var(--border);
    margin: 24px 0;
  }
  .demo-cta {
    font-size: 13px;
    color: var(--dim);
    line-height: 1.5;
  }
  .demo-cta a {
    color: var(--amber);
    text-decoration: none;
  }
  .demo-cta a:hover { text-decoration: underline; }
  .wordmark {
    margin-top: 32px;
    font-size: 12px;
    color: var(--dim);
  }
  .wordmark a { color: var(--dim); text-decoration: none; }
  @media (max-width: 480px) {
    .card { padding: 32px 20px; }
    h1 { font-size: 24px; }
  }
</style>
</head>
<body>
  <div class="card">
    <div class="timmy">🦍</div>
    <h1>You're on the waitlist.</h1>
    <p class="subtitle">Share Sturdy with friends — Timmy could use more work to do.</p>

    <div class="referral-count">${referralLine}</div>

    <div class="link-box" onclick="copyLink(this)">
      <span class="link-text" id="share-url">${shareUrl}</span>
      <button class="copy-btn" id="copy-btn">Copy</button>
    </div>

    <div class="share-btns">
      <a class="share-btn btn-twitter"
         href="https://twitter.com/intent/tweet?text=${tweetText}"
         target="_blank" rel="noopener">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L1.254 2.25H8.08l4.26 5.632L18.244 2.25zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77z"/></svg>
        Post on X / Twitter
      </a>
      <a class="share-btn btn-email"
         href="mailto:?subject=${mailtoSubject}&body=${mailtoBody}">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 7L2 7"/></svg>
        Send via email
      </a>
    </div>

    <hr class="divider">

    <p class="demo-cta">
      Try the demo while you wait &rarr; <a href="/demo">See what Timmy does</a>
    </p>
  </div>

  <p class="wordmark"><a href="/">Sturdy</a></p>

  <script>
  function copyLink(container) {
    var url = document.getElementById('share-url').textContent.trim();
    var btn = document.getElementById('copy-btn');
    navigator.clipboard.writeText(url).then(function() {
      btn.textContent = 'Copied!';
      setTimeout(function() { btn.textContent = 'Copy'; }, 2000);
    }).catch(function() {
      // Fallback for older browsers
      var ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      btn.textContent = 'Copied!';
      setTimeout(function() { btn.textContent = 'Copy'; }, 2000);
    });
  }
  </script>
</body>
</html>`);
});

module.exports = router;
