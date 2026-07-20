// Owns: SVG string generation for shareable achievement cards.
// Does NOT own: HTTP routing, file serving, or frontend rendering.
const CARDS = {
  'first-session': {
    label: 'First Focus Block',
    sublabel: 'Session complete',
    accent: '#7c3aed',
    stars: 1,
    badge: 'STARTER'
  },
  'three-sessions': {
    label: 'Triple Focus',
    sublabel: '3 sessions crushed',
    accent: '#6366f1',
    stars: 2,
    badge: 'MOMENTUM'
  },
  'streak-7': {
    label: '7-Day Streak',
    sublabel: 'One week of discipline',
    accent: '#22c55e',
    stars: 3,
    badge: 'UNSTOPPABLE'
  },
  'streak-30': {
    label: '30-Day Streak',
    sublabel: 'A full month of focus',
    accent: '#f59e0b',
    stars: 4,
    badge: 'LEGENDARY'
  }
};

function starSVG(count) {
  const color = '#f5c842';
  const totalW = count * 28;
  const startX = (400 - totalW) / 2;
  let s = '';
  for (let i = 0; i < count; i++) {
    s += `<polygon transform="translate(${startX + i * 28},0)" points="14 1 17.09 7.26 24 8.27 19 13.14 20.18 19.02 14 15.77 7.82 19.02 9 13.14 4 8.27 10.91 7.26 14 1" fill="${color}"/>`;
  }
  return s;
}

function glowFilter(id, stdDev) {
  return `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%">
    <feGaussianBlur stdDeviation="${stdDev}" result="blur"/>
    <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>`;
}

function cardSVG(milestone, stats) {
  const card = CARDS[milestone] || CARDS['first-session'];
  const accent = card.accent;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500" viewBox="0 0 400 500">
  <defs>
    ${glowFilter('accentGlow', 6)}
    ${glowFilter('starGlow', 3)}
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#0f0f1a"/>
      <stop offset="100%" stop-color="#0a0a0f"/>
    </linearGradient>
    <linearGradient id="headlineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#a78bfa"/>
      <stop offset="50%" stop-color="#818cf8"/>
      <stop offset="100%" stop-color="#6366f1"/>
    </linearGradient>
    <linearGradient id="accentGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${accent}"/>
      <stop offset="100%" stop-color="#6366f1"/>
    </linearGradient>
    <radialGradient id="heroGlow" cx="50%" cy="22%" r="55%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="avatarGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.25"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="avatarClip">
      <circle cx="200" cy="185" r="72"/>
    </clipPath>
  </defs>

  <!-- Background -->
  <rect width="400" height="500" fill="url(#bgGrad)"/>
  <rect width="400" height="500" fill="url(#heroGlow)"/>

  <!-- Top accent bar -->
  <rect x="0" y="0" width="400" height="3" fill="url(#accentGrad)"/>

  <!-- Sturdy logotype -->
  <text x="200" y="32" font-family="system-ui, sans-serif" font-size="11" font-weight="700" letter-spacing="4" text-anchor="middle" fill="${accent}" opacity="0.7">STURDY</text>

  <!-- Badge pill -->
  <rect x="140" y="46" width="120" height="22" rx="11" fill="${accent}" opacity="0.15"/>
  <rect x="140" y="46" width="120" height="22" rx="11" fill="none" stroke="${accent}" stroke-width="1" opacity="0.6"/>
  <text x="200" y="61" font-family="system-ui, sans-serif" font-size="10" font-weight="700" letter-spacing="2.5" text-anchor="middle" fill="${accent}">${card.badge}</text>

  <!-- Card label headline -->
  <text x="200" y="105" font-family="system-ui, sans-serif" font-size="34" font-weight="800" text-anchor="middle" fill="#ffffff" filter="url(#accentGlow)">${card.label}</text>

  <!-- Sublabel -->
  <text x="200" y="126" font-family="system-ui, sans-serif" font-size="12" text-anchor="middle" fill="#64748b">${card.sublabel}</text>

  <!-- Avatar glow ring -->
  <circle cx="200" cy="195" r="90" fill="url(#avatarGlow)"/>
  <!-- Avatar circle — Timmy proud -->
  <circle cx="200" cy="195" r="78" fill="#1c1832" opacity="0.5"/>
  <circle cx="200" cy="195" r="74" fill="#13111f"/>
  <!-- Use timmy-proud.png image (with fallback inline circle face) -->
  <image href="/images/timmy-proud.png" x="126" y="121" width="148" height="148" clip-path="url(#avatarClip)" preserveAspectRatio="xMidYMid meet"/>
  <!-- Fallback: simple face if image fails -->
  <circle cx="200" cy="195" r="74" fill="none" stroke="${accent}" stroke-width="1.5" opacity="0"/>
  <!-- Inline fallback face: eyes -->
  <circle cx="180" cy="185" r="10" fill="#c4b5fd" filter="url(#accentGlow)" opacity="0.9"/>
  <circle cx="220" cy="185" r="10" fill="#c4b5fd" filter="url(#accentGlow)" opacity="0.9"/>
  <circle cx="177" cy="181" r="3.5" fill="#e0d9ff" opacity="0.5"/>
  <circle cx="217" cy="181" r="3.5" fill="#e0d9ff" opacity="0.5"/>
  <!-- Mouth (happy) -->
  <path d="M183 212 Q200 226 217 212" stroke="#2a2040" stroke-width="3" fill="none" stroke-linecap="round"/>

  <!-- Stars -->
  <svg x="0" y="280" width="400" height="28" viewBox="0 0 400 28">
    <g filter="url(#starGlow)">
      ${starSVG(card.stars)}
    </g>
  </svg>

  <!-- Divider -->
  <rect x="60" y="320" width="280" height="1" rx="0.5" fill="${accent}" opacity="0.3"/>

  <!-- Stats row -->
  <g transform="translate(0, 336)">
    <!-- Points -->
    <text x="133" y="28" font-family="system-ui, monospace" font-size="30" font-weight="500" text-anchor="middle" fill="#f1f5f9">${stats.points || 0}</text>
    <text x="133" y="48" font-family="system-ui, sans-serif" font-size="10" text-anchor="middle" fill="#64748b" letter-spacing="1.5">POINTS</text>

    <!-- Separator -->
    <line x1="200" y1="0" x2="200" y2="60" stroke="#ffffff" stroke-opacity="0.06" stroke-width="1"/>

    <!-- Streak -->
    <text x="200" y="28" font-family="system-ui, monospace" font-size="30" font-weight="500" text-anchor="middle" fill="#f1f5f9">${stats.streak || 0}</text>
    <text x="200" y="48" font-family="system-ui, sans-serif" font-size="10" text-anchor="middle" fill="#64748b" letter-spacing="1.5">STREAK</text>

    <!-- Separator -->
    <line x1="267" y1="0" x2="267" y2="60" stroke="#ffffff" stroke-opacity="0.06" stroke-width="1"/>

    <!-- Proofs -->
    <text x="267" y="28" font-family="system-ui, monospace" font-size="30" font-weight="500" text-anchor="middle" fill="#f1f5f9">${stats.proofs || 0}</text>
    <text x="267" y="48" font-family="system-ui, sans-serif" font-size="10" text-anchor="middle" fill="#64748b" letter-spacing="1.5">PROOFS</text>
  </g>

  <!-- Brand footer pill -->
  <rect x="120" y="448" width="160" height="30" rx="15" fill="${accent}" opacity="0.1"/>
  <text x="200" y="467" font-family="system-ui, sans-serif" font-size="10" font-weight="600" letter-spacing="2" text-anchor="middle" fill="${accent}" opacity="0.7">BUILT WITH STURDY</text>

  <!-- Bottom accent line -->
  <rect x="100" y="492" width="200" height="1.5" rx="0.75" fill="url(#accentGrad)" opacity="0.5"/>
</svg>`;
}

module.exports = { cardSVG, CARDS };