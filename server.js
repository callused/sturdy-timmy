const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const session = require('express-session');
const pgSession = require('connect-pg-simple')(session);
const { insertPageView } = require('./db/page_views');

const app = express();
const port = process.env.PORT || 3000;

if (!process.env.DATABASE_URL) {
  console.error('ERROR: DATABASE_URL environment variable is required');
  process.exit(1);
}

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.set('trust proxy', 1);

if (!process.env.SESSION_SECRET) {
  console.error('ERROR: SESSION_SECRET environment variable is required');
  process.exit(1);
}
const pool = require('./db/index');
// Session middleware — must be before passport and routes
app.use(session({
  store: new pgSession({ pool, tableName: 'session', createTableIfMissing: false }),
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { secure: 'auto', maxAge: 30 * 24 * 60 * 60 * 1000 }
}));

// Passport auth
const passport = require('./config/passport');
app.use(passport.initialize());
app.use(passport.session());

// Inject currentUser into all templates (after passport, before routes)
app.use((req, res, next) => {
  res.locals.currentUser = req.user || null;
  next();
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy' });
});
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Page view tracking — logs visits to / and /app (fire-and-forget, never throws)
function trackPageView(page) {
  return (req, res, next) => {
    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || '';
    const ipHash = ip ? crypto.createHash('sha256').update(ip).digest('hex') : null;
    insertPageView({
      page,
      referrer: req.headers.referer || req.headers.referrer || null,
      userAgent: req.headers['user-agent'] || null,
      ipHash
    }).catch(() => {}); // fire-and-forget; never block the response
    next();
  };
}

// TimmyLite — the focus-session SPA at / (registered before static so it takes priority over index.html)
app.get('/', trackPageView('/'), (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'app.html'));
});

// Static assets — must come after root route so / serves app.html, not index.html
app.use(express.static(path.join(__dirname, 'public')));

// Auth routes
app.use('/auth', require('./routes/auth'));

// API routes — public_stats mounted before interventions to avoid /stats/:session_id catching /stats/public
app.use('/api/stats', require('./routes/public_stats'));
app.use('/api', require('./routes/achievement-card'));
app.use('/api', require('./routes/interventions'));
app.use('/api', require('./routes/settings'));
app.use('/api', require('./routes/spotify'));
app.use('/api', require('./routes/youtube'));
app.use('/api', require('./routes/timmy'));
app.use('/api', require('./routes/waitlist'));
app.use('/api', require('./routes/analytics'));
app.use('/api', require('./routes/demo_analytics'));
app.use('/api', require('./routes/exit_intent'));
app.use('/api', require('./routes/presence'));
app.use('/api', require('./routes/study_hall'));
app.use('/api', require('./routes/leaderboard'));
app.use('/api', require('./routes/friends'));
app.use('/api', require('./routes/account'));
app.use('/api', require('./routes/onboarding'));
app.use('/api', require('./routes/daily_goals'));

// ── The Canopy: jungle site, comic lore, gear, Jarvis, key setup ──
app.use('/api', require('./routes/gear'));
app.use('/api', require('./routes/lore'));
app.use('/api', require('./routes/jarvis_web'));

app.use('/api/admin', require('./routes/admin'));

// Demo page
app.use('/demo', require('./routes/demo'));

// Share page — referral links
app.use('/share', require('./routes/share'));

// Admin page — session-gated, only accessible to admin users
app.get('/admin', requireAdmin, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// Welcome page — post-signup confirmation
app.get('/welcome', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'welcome.html'));
});

// Blog — /blog serves the marketing page (index.html) and article routes
app.use('/blog', require('./routes/blog'));

// ─── SEO ROUTES ────────────────────────────────────────────

app.get('/robots.txt', (req, res) => {
  res.type('text/plain');
  res.send([
    'User-agent: *',
    'Allow: /',
    '',
    'Sitemap: https://sturdybuddy.com/sitemap.xml'
  ].join('\n'));
});

// Sitemap cache — regenerate only on date change
let sitemapCache = { date: null, xml: null };

function generateSitemap() {
  const today = new Date().toISOString().split('T')[0];
  if (sitemapCache.date === today && sitemapCache.xml) {
    return sitemapCache.xml;
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://sturdybuddy.com/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>https://sturdybuddy.com/app</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>https://sturdybuddy.com/demo</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>https://sturdybuddy.com/welcome</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
  </url>
  <url>
    <loc>https://sturdybuddy.com/blog</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>https://sturdybuddy.com/blog/how-to-stop-doomscrolling</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>
  <url>
    <loc>https://sturdybuddy.com/blog/why-app-blockers-dont-work</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>
  <url>
    <loc>https://sturdybuddy.com/blog/digital-accountability-screen-time</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>
  <url>
    <loc>https://sturdybuddy.com/boundaries</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>
  <url>
    <loc>https://sturdybuddy.com/protocols</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>
  <url>
    <loc>https://sturdybuddy.com/download</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
  </url>
</urlset>`;
  sitemapCache = { date: today, xml };
  return xml;
}

app.get('/sitemap.xml', (req, res) => {
  res.type('application/xml');
  res.set('Cache-Control', 'public, max-age=3600');
  res.send(generateSitemap());
});

app.get('/og-image.svg', (req, res) => {
  res.type('image/svg+xml');
  res.set('Cache-Control', 'public, max-age=86400');
  res.send(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="lineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#7c3aed"/>
      <stop offset="100%" stop-color="#6366f1"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="35%" r="50%">
      <stop offset="0%" stop-color="#7c3aed" stop-opacity="0.15"/>
      <stop offset="100%" stop-color="#0a0a0f" stop-opacity="0"/>
    </radialGradient>
    <filter id="eyeGlow">
      <feGaussianBlur stdDeviation="3" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>
  <rect width="1200" height="630" fill="#0a0a0f"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <!-- Gradient accent line -->
  <rect x="200" y="480" width="800" height="3" rx="1.5" fill="url(#lineGrad)" opacity="0.8"/>
  <!-- Gorilla silhouette -->
  <ellipse cx="600" cy="230" rx="120" ry="110" fill="#1c1832"/>
  <!-- Glowing violet eyes -->
  <ellipse cx="555" cy="215" rx="16" ry="20" fill="#c4b5fd" filter="url(#eyeGlow)"/>
  <ellipse cx="645" cy="215" rx="16" ry="20" fill="#c4b5fd" filter="url(#eyeGlow)"/>
  <!-- Eye highlights -->
  <ellipse cx="548" cy="207" rx="5" ry="7" fill="#e0d9ff" opacity="0.5"/>
  <ellipse cx="638" cy="207" rx="5" ry="7" fill="#e0d9ff" opacity="0.5"/>
  <!-- Mouth arc -->
  <path d="M560 275 Q600 305 640 275" stroke="#1c1832" stroke-width="8" fill="none" stroke-linecap="round"/>
  <path d="M565 273 Q600 298 635 273" stroke="#c4b5fd" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.3"/>
  <!-- Text -->
  <text x="600" y="400" font-family="system-ui, -apple-system, sans-serif" font-weight="700" font-size="80" fill="#ffffff" text-anchor="middle" letter-spacing="-2">Sturdy</text>
  <text x="600" y="455" font-family="system-ui, -apple-system, sans-serif" font-size="28" fill="#8888a0" text-anchor="middle">The Digital Discipline Agent</text>
  <text x="600" y="530" font-family="system-ui, -apple-system, sans-serif" font-size="18" fill="#55556a" text-anchor="middle">sturdybuddy.com</text>
</svg>`);
});

// Auth middleware — redirect unauthenticated users to /login
function requireAuth(req, res, next) {
  if (req.user) return next();
  if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  res.redirect('/login?mode=signin');
}

// Admin middleware — session-based admin gate for /admin route
async function requireAdmin(req, res, next) {
  if (!req.user) return res.redirect('/');
  const adminEmail = process.env.ADMIN_EMAIL || 'sob4music@gmail.com';
  const { getUserById } = require('./db/users');
  const user = await getUserById(req.user.id);
  if (!user || (!user.is_admin && user.email !== adminEmail)) {
    return res.redirect('/');
  }
  req.adminUser = user;
  next();
}

// Login page
app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

// Reset password page
app.get('/reset-password', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'reset-password.html'));
});

// SPA fallback
app.get('/app', trackPageView('/app'), requireAuth, (req, res) => {
  // Log daily activity and update streak (fire-and-forget, never blocks)
  const { logDailyActivity, calculateAndUpdateStreak } = require('./db/streaks');
  logDailyActivity(req.user.id)
    .then(() => calculateAndUpdateStreak(req.user.id))
    .catch(() => {});
  res.sendFile(path.join(__dirname, 'public', 'app.html'));
});
app.get('/app/*', trackPageView('/app'), requireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'app.html'));
});

// Account page — profile management
app.get('/account', requireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'account.html'));
});

// Boundaries page
app.get('/boundaries', trackPageView('/boundaries'), (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'boundaries.html'));
});

// Download page
app.get('/download', trackPageView('/download'), (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'download.html'));
});

// Action Log page
app.get('/action-log', trackPageView('/action-log'), (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'action-log.html'));
});

// Mind Map page
app.get('/mind-map', trackPageView('/mind-map'), (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'mind-map.html'));
});

// Accountability page
app.get('/accountability', trackPageView('/accountability'), (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'accountability.html'));
});

// Protocols page
app.get('/protocols', trackPageView('/protocols'), (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'protocols.html'));
});

// ── The Canopy pages ──
app.get('/jungle', trackPageView('/jungle'), (req, res) => res.sendFile(path.join(__dirname, 'public', 'jungle.html')));
app.get('/canopy', (req, res) => res.sendFile(path.join(__dirname, 'public', 'jungle.html')));
app.get('/comic', trackPageView('/comic'), (req, res) => res.sendFile(path.join(__dirname, 'public', 'comic.html')));
app.get('/setup', (req, res) => res.sendFile(path.join(__dirname, 'public', 'setup.html')));
app.get('/keys', (req, res) => res.sendFile(path.join(__dirname, 'public', 'setup.html')));
app.get('/jarvis', trackPageView('/jarvis'), (req, res) => res.sendFile(path.join(__dirname, 'public', 'jarvis.html')));

// TimmyLite — the focus-session SPA at / (registered before static, above)

const server = app.listen(port, () => {
  console.log(`Sturdy server running on port ${port}`);
  // Start waitlist nurture scheduler (Day 3 + Day 7 follow-up emails)
  try { require('./routes/waitlist_nurture').startNurtureScheduler(); } catch (e) { console.error('[nurture]', e.message); }
  // Start Timmy drift check-in engine (claude-3-5-haiku → SMS via Vercel backend)
  try { require('./services/timmy_engine').startDriftScheduler(); } catch (e) { console.error('[drift]', e.message); }
});

// Jarvis Live: full-duplex voice over WebSocket, attached to the same server.
try {
  const wsServer = require('./services/ws-server');
  const jarvisWeb = require('./routes/jarvis_web');
  wsServer.attach(server, '/api/jarvis/live', (sock, req) => {
    Promise.resolve(jarvisWeb.liveSocket(sock, req)).catch((e) => {
      try { sock.send(JSON.stringify({ type: 'error', message: e.message })); sock.close(1011); } catch (x) {}
    });
  });
} catch (e) { console.error('[ws] live voice attach failed:', e.message); }
