// Blog routes — owns /blog index and /blog/:slug
// Does NOT own: blog content creation, analytics, or admin
const express = require('express');
const path = require('path');
const fs = require('fs');

const router = express.Router();

const BLOG_DIR = path.join(__dirname, '..', 'public', 'blog');

// GET /blog — index page
router.get('/', (req, res) => {
  const indexPath = path.join(BLOG_DIR, 'index.html');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(404).send('Blog not found');
  }
});

// GET /blog/:slug — individual post
router.get('/:slug', (req, res, next) => {
  const slug = req.params.slug.replace(/[^a-z0-9-]/g, '');
  const postPath = path.join(BLOG_DIR, `${slug}.html`);
  if (fs.existsSync(postPath)) {
    res.sendFile(postPath);
  } else {
    // Slug doesn't match a blog post — pass to next handler (e.g. /app or other routes)
    next('route');
  }
});

module.exports = router;
