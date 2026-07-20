// ─────────────────────────────────────────────────────────────────────────────
// Tab Classifier — Chrome Extension version (plain JS, no TypeScript)
//
// Mirror of desktop/src/sensors/TabClassifier.ts for use in the extension's
// service worker. Keep in sync with the TypeScript version.
//
// Categories: work | school | entertainment | shopping | gambling | adult |
//             social | unknown
// ─────────────────────────────────────────────────────────────────────────────

/** @type {Record<string, string>} */
const DOMAIN_MAP = {
  // ── Work ──────────────────────────────────────────────────────────────────
  'airtable.com':              'work',
  'asana.com':                 'work',
  'basecamp.com':              'work',
  'clickup.com':               'work',
  'codeium.com':               'work',
  'codepen.io':                'work',
  'confluence.atlassian.com':  'work',
  'codesandbox.io':            'work',
  'datadog.com':               'work',
  'dev.to':                    'work',
  'docs.google.com':           'work',
  'drive.google.com':          'work',
  'figma.com':                 'work',
  'github.com':                'work',
  'gitlab.com':                'work',
  'jira.atlassian.com':        'work',
  'linear.app':                'work',
  'localhost':                 'work',
  'mail.google.com':           'work',
  'miro.com':                  'work',
  'monday.com':                'work',
  'notion.so':                 'work',
  'npmjs.com':                 'work',
  'obsidian.md':               'work',
  'outlook.com':               'work',
  'postman.com':               'work',
  'railway.app':               'work',
  'render.com':                'work',
  'replit.com':                'work',
  'sentry.io':                 'work',
  'sheets.google.com':         'work',
  'shortcut.com':              'work',
  'slack.com':                 'work',
  'slides.google.com':         'work',
  'stackoverflow.com':         'work',
  'stackblitz.com':            'work',
  'supabase.com':              'work',
  'teams.microsoft.com':       'work',
  'trello.com':                'work',
  'vercel.com':                'work',
  'webflow.com':               'work',
  'zapier.com':                'work',
  'zoom.us':                   'work',

  // ── School ────────────────────────────────────────────────────────────────
  'canvas.instructure.com':    'school',
  'chegg.com':                 'school',
  'classdojo.com':             'school',
  'collegeboard.org':          'school',
  'coursera.org':              'school',
  'duolingo.com':              'school',
  'edx.org':                   'school',
  'khanacademy.org':           'school',
  'moodle.org':                'school',
  'quizlet.com':               'school',
  'scholar.google.com':        'school',
  'schoology.com':             'school',
  'udacity.com':               'school',
  'udemy.com':                 'school',
  'wikipedia.org':             'school',

  // ── Entertainment ─────────────────────────────────────────────────────────
  'chess.com':                 'entertainment',
  'crunchyroll.com':           'entertainment',
  'disneyplus.com':            'entertainment',
  'espn.com':                  'entertainment',
  'hbomax.com':                'entertainment',
  'hulu.com':                  'entertainment',
  'imdb.com':                  'entertainment',
  'instagram.com':             'entertainment',
  'max.com':                   'entertainment',
  'netflix.com':               'entertainment',
  'nytimes.com':               'entertainment',
  'paramount.com':             'entertainment',
  'peacocktv.com':             'entertainment',
  'primevideo.com':            'entertainment',
  'soundcloud.com':            'entertainment',
  'spotify.com':               'entertainment',
  'tiktok.com':                'entertainment',
  'twitch.tv':                 'entertainment',
  'youtube.com':               'entertainment',

  // ── Shopping ──────────────────────────────────────────────────────────────
  'amazon.com':                'shopping',
  'bestbuy.com':               'shopping',
  'ebay.com':                  'shopping',
  'etsy.com':                  'shopping',
  'homedepot.com':             'shopping',
  'newegg.com':                'shopping',
  'target.com':                'shopping',
  'wayfair.com':               'shopping',
  'walmart.com':               'shopping',
  'zappos.com':                'shopping',

  // ── Gambling ──────────────────────────────────────────────────────────────
  'bet365.com':                'gambling',
  'betmgm.com':                'gambling',
  'bovada.lv':                 'gambling',
  'caesars.com':               'gambling',
  'draftkings.com':            'gambling',
  'fanduel.com':               'gambling',
  'foxbet.com':                'gambling',
  'pointsbet.com':             'gambling',
  'pokerstars.com':            'gambling',
  'wynnbet.com':               'gambling',

  // ── Adult ─────────────────────────────────────────────────────────────────
  'chaturbate.com':            'adult',
  'onlyfans.com':              'adult',
  'pornhub.com':               'adult',
  'redtube.com':               'adult',
  'xnxx.com':                  'adult',
  'xvideos.com':               'adult',
  'youporn.com':               'adult',

  // ── Social ────────────────────────────────────────────────────────────────
  'discord.com':               'social',
  'facebook.com':              'social',
  'linkedin.com':              'social',
  'mastodon.social':           'social',
  'messenger.com':             'social',
  'pinterest.com':             'social',
  'reddit.com':                'social',
  'snapchat.com':              'social',
  'telegram.org':              'social',
  'tumblr.com':                'social',
  'twitter.com':               'social',
  'whatsapp.com':              'social',
  'x.com':                     'social',
}

/** @type {Array<{keywords: string[], category: string}>} */
const TITLE_RULES = [
  {
    keywords: ['github', 'pull request', 'commit', 'jira', 'linear', 'figma', 'notion', 'confluence',
      'slack', 'zoom', 'meeting', 'sprint', 'deploy', 'build', 'pipeline', 'terminal', 'console',
      'localhost', 'webpack', 'vite', 'typescript', 'javascript', 'python', 'api docs'],
    category: 'work',
  },
  {
    keywords: ['lecture', 'course', 'assignment', 'homework', 'quiz', 'exam', 'study',
      'learn', 'lesson', 'tutorial', 'syllabus', 'university', 'school', 'college', 'khan academy'],
    category: 'school',
  },
  {
    keywords: ['bet', 'odds', 'sportsbook', 'parlay', 'wager', 'casino', 'poker', 'slots',
      'blackjack', 'roulette', 'draft kings', 'fanduel'],
    category: 'gambling',
  },
  {
    keywords: ['xxx', 'porn', 'adult', 'nsfw', 'onlyfans', 'sex', 'nude', 'erotic'],
    category: 'adult',
  },
  {
    keywords: ['reddit', 'twitter', 'x.com', 'instagram', 'facebook', 'linkedin', 'discord', 'tiktok',
      'feed', 'timeline', 'messenger', 'direct message'],
    category: 'social',
  },
  {
    keywords: ['youtube', 'netflix', 'twitch', 'hulu', 'disney', 'spotify', 'soundcloud',
      'watch', 'stream', 'episode', 'season', 'playlist', 'now playing', 'lo-fi', 'music'],
    category: 'entertainment',
  },
  {
    keywords: ['amazon', 'buy', 'cart', 'checkout', 'shop', 'sale', 'deal', 'order', 'shipping',
      'ebay', 'etsy', 'walmart', 'bestbuy'],
    category: 'shopping',
  },
]

/**
 * Classify a browser tab into a category.
 *
 * @param {string} domain - Tab hostname (e.g. "github.com")
 * @param {string} title  - Page title
 * @returns {string} TabCategory
 */
export function classifyTab(domain, title) {
  const d = (domain || '').toLowerCase().replace(/^www\./, '')
  const t = (title  || '').toLowerCase()

  // 1. User overrides (stored in chrome.storage.sync)
  //    The extension reads these asynchronously; synchronous fallback is fine here.
  //    Full override support is handled in background.js async path.

  // 2. Exact domain match
  if (DOMAIN_MAP[d]) return DOMAIN_MAP[d]

  // 3. Subdomain suffix match (e.g. "mail.google.com" matches "google.com")
  for (const [mappedDomain, category] of Object.entries(DOMAIN_MAP)) {
    if (d.endsWith(`.${mappedDomain}`)) return category
  }

  // 4. Title keyword heuristics
  for (const rule of TITLE_RULES) {
    for (const keyword of rule.keywords) {
      if (t.includes(keyword) || d.includes(keyword)) return rule.category
    }
  }

  return 'unknown'
}
