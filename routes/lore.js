// routes/lore.js — production lore + comic endpoints (Express).
const express = require('express');
const fs = require('fs');
const path = require('path');
const lore = require('../services/lore');

const router = express.Router();
const COMIC_DIR = path.join(__dirname, '..', 'public', 'comic');

function isLocal(req) {
  const a = (req.socket && req.socket.remoteAddress) || '';
  return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
}
function artIndex() {
  const a = {};
  try { for (const p of lore.PAGES) if (fs.existsSync(path.join(COMIC_DIR, p.image))) a[p.image] = true; } catch (e) {}
  return a;
}

router.get(['/lore/pages', '/lore/chapters'], (req, res) => {
  const pages = lore.pages(artIndex());
  res.set('Cache-Control', 'public, max-age=3600');
  res.json({ canon: lore.CANON, family: lore.FAMILY, pages, chapters: pages, dev: isLocal(req) });
});

router.get(['/lore/page', '/lore/chapter'], (req, res) => {
  const c = lore.page(req.query.id);
  if (c) {
    res.set('Cache-Control', 'public, max-age=3600');
    return res.json(c);
  }
  return res.status(404).json({ error: 'no such page' });
});

// Local-only: on a hosted server this always 403s — in production you add comic
// art by committing PNGs to public/comic/, not by drag-drop from a browser.
router.post('/comic/save', (req, res) => {
  if (!isLocal(req)) return res.status(403).json({ ok: false, note: 'Comic save is local-only. On the live site, add art by committing files to public/comic/.' });
  const n = Math.max(1, Math.min(lore.PAGES.length, parseInt(req.body.page, 10) || 0));
  const m = /^data:image\/(png|jpe?g|webp);base64,([A-Za-z0-9+/=]+)$/.exec(req.body.dataUrl || '');
  if (!n || !m) return res.status(400).json({ ok: false, note: 'need {page, dataUrl}' });
  try {
    fs.mkdirSync(COMIC_DIR, { recursive: true });
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 12 * 1024 * 1024) return res.status(413).json({ ok: false, note: 'image over 12MB' });
    fs.writeFileSync(path.join(COMIC_DIR, `origin-${n}.png`), buf);
    return res.json({ ok: true, page: n, saved: `origin-${n}.png` });
  } catch (e) { return res.status(500).json({ ok: false, note: e.message }); }
});

module.exports = router;
