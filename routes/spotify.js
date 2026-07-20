const router = require('express').Router();
const { getUserById, upsertSpotifyTokens } = require('../db/users');

async function refreshSpotifyToken(user) {
  if (!user.spotify_refresh_token) return null;
  const resp = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Authorization': 'Basic ' + Buffer.from(
        process.env.SPOTIFY_CLIENT_ID + ':' + process.env.SPOTIFY_CLIENT_SECRET
      ).toString('base64')
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: user.spotify_refresh_token
    })
  });
  if (!resp.ok) return null;
  const data = await resp.json();
  if (data.access_token) {
    await upsertSpotifyTokens(user.id, data.access_token, data.refresh_token || user.spotify_refresh_token);
    return data.access_token;
  }
  return null;
}

// GET /api/spotify/me — return linked status
router.get('/me', async (req, res) => {
  if (!req.user) return res.json({ linked: false });
  const user = await getUserById(req.user.id);
  if (!user || !user.spotify_access_token) {
    return res.json({ linked: false });
  }
  return res.json({
    linked: true,
    display_name: user.display_name || user.email,
    avatar_url: user.avatar_url || null
  });
});

// GET /api/spotify/playlists — fetch user's Spotify playlists
router.get('/playlists', async (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
  const user = await getUserById(req.user.id);
  if (!user || !user.spotify_access_token) {
    return res.status(401).json({ error: 'Spotify not linked' });
  }

  async function fetchPlaylists(token) {
    const resp = await fetch('https://api.spotify.com/v1/me/playlists?limit=25', {
      headers: { 'Authorization': 'Bearer ' + token }
    });
    return resp;
  }

  let resp = await fetchPlaylists(user.spotify_access_token);
  if (resp.status === 401) {
    const newToken = await refreshSpotifyToken(user);
    if (!newToken) return res.status(401).json({ error: 'Spotify token refresh failed' });
    resp = await fetchPlaylists(newToken);
  }

  if (!resp.ok) {
    console.error('[Spotify] playlists fetch failed:', resp.status, await resp.text());
    return res.status(502).json({ error: 'Spotify API error' });
  }

  const data = await resp.json();
  const playlists = (data.items || []).map(p => ({
    id: p.id,
    name: p.name,
    image: p.images && p.images[0] ? p.images[0].url : null,
    trackCount: p.tracks ? p.tracks.total : 0,
    isPublic: p.public !== false
  }));

  return res.json({ playlists });
});

module.exports = router;