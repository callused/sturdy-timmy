const pool = require('./index');

async function getProfile(userId) {
  const result = await pool.query(
    `SELECT id, full_name, email, created_at,
            bio, country, country_code, show_country, avatar_url, links,
            show_avatar_in_chat, show_avatar, username,
            phone_number, sms_opt_in,
            link1_label, link1_url,
            link2_label, link2_url,
            link3_label, link3_url,
            link4_label, link4_url,
            link5_label, link5_url
     FROM users WHERE id = $1`,
    [userId]
  );
  const row = result.rows[0] || null;
  if (!row) return null;
  const links = [];
  for (let i = 1; i <= 5; i++) {
    const label = row[`link${i}_label`];
    const url = row[`link${i}_url`];
    if (label || url) links.push({ label, url });
  }
  return { ...row, links };
}

async function updateProfile(userId, { bio, country, country_code, show_country, avatar_url, links, show_avatar_in_chat, show_avatar, username,
    phone_number, sms_opt_in,
    link1_label, link1_url, link2_label, link2_url,
    link3_label, link3_url, link4_label, link4_url,
    link5_label, link5_url }) {
  const result = await pool.query(
    `UPDATE users
     SET bio                 = COALESCE($2, bio),
         country             = $3,
         country_code        = $4,
         show_country        = COALESCE($5, show_country),
         avatar_url          = COALESCE($6, avatar_url),
         links               = COALESCE($7, links),
         show_avatar_in_chat = COALESCE($8, show_avatar_in_chat),
         show_avatar         = COALESCE($9, show_avatar),
         username            = COALESCE($10, username),
         link1_label         = $11, link1_url  = $12,
         link2_label         = $13, link2_url  = $14,
         link3_label         = $15, link3_url  = $16,
         link4_label         = $17, link4_url  = $18,
         link5_label         = $19, link5_url  = $20,
         phone_number        = CASE WHEN $21::boolean THEN $22 ELSE phone_number END,
         sms_opt_in          = COALESCE($23, sms_opt_in),
         updated_at          = NOW()
     WHERE id = $1
     RETURNING id, full_name, email, created_at,
               bio, country, country_code, show_country, avatar_url, links,
               show_avatar_in_chat, show_avatar, username,
               phone_number, sms_opt_in,
               link1_label, link1_url,
               link2_label, link2_url,
               link3_label, link3_url,
               link4_label, link4_url,
               link5_label, link5_url`,
    [
      userId,
      bio ?? null,
      country ?? null,
      country_code ?? null,
      show_country ?? null,
      avatar_url ?? null,
      links ? JSON.stringify(links) : null,
      show_avatar_in_chat ?? null,
      show_avatar ?? null,
      username ?? null,
      link1_label ?? null, link1_url ?? null,
      link2_label ?? null, link2_url ?? null,
      link3_label ?? null, link3_url ?? null,
      link4_label ?? null, link4_url ?? null,
      link5_label ?? null, link5_url ?? null,
      phone_number !== undefined,        // $21 — was phone_number provided at all?
      phone_number ?? null,              // $22 — new value (null clears it)
      typeof sms_opt_in === 'boolean' ? sms_opt_in : null  // $23
    ]
  );
  const row = result.rows[0] || null;
  if (!row) return null;
  const links_out = [];
  for (let i = 1; i <= 5; i++) {
    const label = row[`link${i}_label`];
    const url = row[`link${i}_url`];
    if (label || url) links_out.push({ label, url });
  }
  return { ...row, links: links_out };
}

module.exports = { getProfile, updateProfile };
