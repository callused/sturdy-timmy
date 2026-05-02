const CATEGORIES = {
  work: ['github.com', 'notion.so', 'linear.app', 'figma.com', 'slack.com', 'zoom.us'],
  school: ['canvas.instructure.com', 'blackboard.com', 'coursera.org'],
  entertainment: ['youtube.com', 'netflix.com', 'twitch.tv', 'reddit.com'],
  shopping: ['amazon.com', 'ebay.com', 'etsy.com', 'aliexpress.com'],
  gambling: ['bet365.com', 'draftkings.com', 'fanduel.com'],
  social: ['twitter.com', 'instagram.com', 'facebook.com', 'tiktok.com']
};

function classifyUrl(url) {
  try {
    const host = new URL(url).hostname.replace('www.', '');
    for (const [cat, domains] of Object.entries(CATEGORIES)) {
      if (domains.some((d) => host.includes(d))) return cat;
    }
  } catch {}
  return 'unknown';
}

let latestData = { tabCount: 0, categoryBreakdown: {} };

async function updateTabData() {
  const tabs = await chrome.tabs.query({}).catch(() => []);
  latestData = {
    tabCount: tabs.length,
    categoryBreakdown: tabs.reduce((acc, t) => {
      const cat = classifyUrl(t.url || '');
      acc[cat] = (acc[cat] || 0) + 1;
      return acc;
    }, {})
  };
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === 'GET_TAB_DATA') {
    updateTabData().then(() => sendResponse(latestData));
    return true;
  }
});

setInterval(updateTabData, 4000);
updateTabData();
