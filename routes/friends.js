// Owns: /api/friends/* — friendship request, accept, decline, and list endpoints.
const router = require('express').Router();
const { requestFriendship, acceptFriendship, declineFriendship, getFriends, getIncomingRequests, getSentRequests, removeFriendship } = require('../db/friends');

function requireAuth(req, res, next) {
  if (!req.user) {
    if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    return res.redirect('/login?mode=signin');
  }
  next();
}

router.post('/friends/request', requireAuth, async (req, res) => {
  const { addressee_id } = req.body;
  if (!addressee_id || typeof addressee_id !== 'number') {
    return res.status(400).json({ error: 'addressee_id required' });
  }
  if (addressee_id === req.user.id) {
    return res.status(400).json({ error: 'Cannot friend yourself' });
  }
  try {
    const row = await requestFriendship(req.user.id, addressee_id);
    res.json({ ok: true, friendship: row });
  } catch (err) {
    console.error('[friends] request failed:', err);
    res.status(500).json({ error: 'server error' });
  }
});

router.post('/friends/accept', requireAuth, async (req, res) => {
  const { requester_id } = req.body;
  if (!requester_id || typeof requester_id !== 'number') {
    return res.status(400).json({ error: 'requester_id required' });
  }
  try {
    const row = await acceptFriendship(requester_id, req.user.id);
    if (!row) return res.status(404).json({ error: 'Friendship request not found' });
    res.json({ ok: true });
  } catch (err) {
    console.error('[friends] accept failed:', err);
    res.status(500).json({ error: 'server error' });
  }
});

router.post('/friends/decline', requireAuth, async (req, res) => {
  const { requester_id } = req.body;
  if (!requester_id || typeof requester_id !== 'number') {
    return res.status(400).json({ error: 'requester_id required' });
  }
  try {
    const row = await declineFriendship(requester_id, req.user.id);
    if (!row) return res.status(404).json({ error: 'Friendship request not found' });
    res.json({ ok: true });
  } catch (err) {
    console.error('[friends] decline failed:', err);
    res.status(500).json({ error: 'server error' });
  }
});

router.get('/friends', requireAuth, async (req, res) => {
  try {
    const friends = await getFriends(req.user.id);
    res.json({ friends });
  } catch (err) {
    console.error('[friends] list failed:', err);
    res.status(500).json({ error: 'server error' });
  }
});

router.get('/friends/requests', requireAuth, async (req, res) => {
  try {
    const requests = await getIncomingRequests(req.user.id);
    res.json({ requests });
  } catch (err) {
    console.error('[friends] requests failed:', err);
    res.status(500).json({ error: 'server error' });
  }
});

router.get('/friends/sent', requireAuth, async (req, res) => {
  try {
    const sent = await getSentRequests(req.user.id);
    res.json({ sent });
  } catch (err) {
    console.error('[friends] sent failed:', err);
    res.status(500).json({ error: 'server error' });
  }
});

router.delete('/friends/remove', requireAuth, async (req, res) => {
  const { friend_id } = req.body;
  if (!friend_id || typeof friend_id !== 'number') {
    return res.status(400).json({ error: 'friend_id required' });
  }
  if (friend_id === req.user.id) {
    return res.status(400).json({ error: 'Invalid' });
  }
  try {
    await removeFriendship(req.user.id, friend_id);
    res.json({ ok: true });
  } catch (err) {
    console.error('[friends] remove failed:', err);
    res.status(500).json({ error: 'server error' });
  }
});

module.exports = router;