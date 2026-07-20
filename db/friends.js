// Owns: all SQL queries against the friendships table.
const pool = require('./index');

async function requestFriendship(requesterId, addresseeId) {
  const result = await pool.query(
    `INSERT INTO friendships (requester_id, addressee_id, status)
     VALUES ($1, $2, 'pending')
     ON CONFLICT (requester_id, addressee_id) DO UPDATE SET updated_at = NOW()
     RETURNING *`,
    [requesterId, addresseeId]
  );
  return result.rows[0];
}

async function acceptFriendship(requesterId, addresseeId) {
  const result = await pool.query(
    `UPDATE friendships
     SET status = 'accepted', updated_at = NOW()
     WHERE requester_id = $1 AND addressee_id = $2 AND status = 'pending'
     RETURNING *`,
    [requesterId, addresseeId]
  );
  return result.rows[0];
}

async function declineFriendship(requesterId, addresseeId) {
  const result = await pool.query(
    `UPDATE friendships
     SET status = 'declined', updated_at = NOW()
     WHERE requester_id = $1 AND addressee_id = $2 AND status = 'pending'
     RETURNING *`,
    [requesterId, addresseeId]
  );
  return result.rows[0];
}

async function getFriends(userId) {
  const result = await pool.query(
    `SELECT f.id, f.status, f.created_at,
            u.id as friend_id, u.full_name as friend_name, u.avatar_url as friend_avatar,
            u.country as friend_country, u.show_country as friend_show_country
     FROM friendships f
     JOIN users u ON (
       (f.requester_id = $1 AND u.id = f.addressee_id) OR
       (f.addressee_id = $1 AND u.id = f.requester_id)
     )
     WHERE (f.requester_id = $1 OR f.addressee_id = $1)
       AND f.status = 'accepted'
     ORDER BY f.updated_at DESC`,
    [userId]
  );
  return result.rows;
}

async function getIncomingRequests(userId) {
  const result = await pool.query(
    `SELECT f.id, f.requester_id, f.created_at,
            u.full_name as requester_name, u.avatar_url as requester_avatar,
            u.country as requester_country, u.show_country as requester_show_country
     FROM friendships f
     JOIN users u ON u.id = f.requester_id
     WHERE f.addressee_id = $1 AND f.status = 'pending'
     ORDER BY f.created_at ASC`,
    [userId]
  );
  return result.rows;
}

async function getSentRequests(userId) {
  const result = await pool.query(
    `SELECT f.id, f.addressee_id, f.created_at,
            u.full_name as addressee_name, u.avatar_url as addressee_avatar,
            u.country as addressee_country, u.show_country as addressee_show_country
     FROM friendships f
     JOIN users u ON u.id = f.addressee_id
     WHERE f.requester_id = $1 AND f.status = 'pending'
     ORDER BY f.created_at ASC`,
    [userId]
  );
  return result.rows;
}

async function removeFriendship(userId, otherUserId) {
  const result = await pool.query(
    `DELETE FROM friendships
     WHERE (requester_id = $1 AND addressee_id = $2)
        OR (requester_id = $2 AND addressee_id = $1)
     RETURNING id`,
    [userId, otherUserId]
  );
  return result.rows[0];
}

module.exports = { requestFriendship, acceptFriendship, declineFriendship, getFriends, getIncomingRequests, getSentRequests, removeFriendship };