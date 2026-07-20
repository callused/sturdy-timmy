const router = require('express').Router();
const { getUserById, upsertYouTubeTokens } = require('../db/users');

async function refreshYouTubeToken(user) {
  if (!user.yt_refresh_token) return null;
  const resp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      grant_type: 'refresh_token',
      refresh_token: user.yt_refresh_token
    })
  });
  if (!resp.ok) return null;
  const data = await resp.json();
  if (data.access_token) {
    await upsertYouTubeTokens(user.id, data.access_token, data.refresh_token || user.yt_refresh_token);
    return data.access_token;
  }
  return null;
}

// GET /api/youtube/me — return linked status
router.get('/me', async (req, res) => {
  if (!req.user) return res.json({ linked: false });
  const user = await getUserById(req.user.id);
  if (!user || !user.yt_access_token) {
    return res.json({ linked: false });
  }
  return res.json({
    linked: true,
    display_name: user.display_name || user.email,
    avatar_url: user.avatar_url || null
  });
});

// GET /api/youtube/playlists — fetch user's YouTube playlists
router.get('/playlists', async (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
  const user = await getUserById(req.user.id);
  if (!user || !user.yt_access_token) {
    return res.status(401).json({ error: 'youtube_not_linked' });
  }

  async function fetchPlaylists(token) {
    const resp = await fetch(
      'https://www.googleapis.com/youtube/v3/playlists?part=snippet&mine=true&maxResults=25',
      { headers: { 'Authorization': 'Bearer ' + token } }
    );
    return resp;
  }

  let resp = await fetchPlaylists(user.yt_access_token);
  if (resp.status === 401) {
    const newToken = await refreshYouTubeToken(user);
    if (!newToken) return res.status(401).json({ error: 'youtube_not_linked' });
    resp = await fetchPlaylists(newToken);
  }

  if (!resp.ok) {
    console.error('[YouTube] playlists fetch failed:', resp.status, await resp.text());
    return res.status(502).json({ error: 'YouTube API error' });
  }

  const data = await resp.json();
  const playlists = (data.items || []).map(p => ({
    id: p.id,
    title: p.snippet.title,
    thumbnail: p.snippet.thumbnails && p.snippet.thumbnails.default
      ? p.snippet.thumbnails.default.url
      : null,
    itemCount: p.contentDetails ? p.contentDetails.itemCount : 0
  }));

  return res.json({ playlists });
});

module.exports = router;