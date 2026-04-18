const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');

const IMAGES_DIR = path.join(__dirname, 'public', 'images');

// Ensure the images directory exists
if (!fs.existsSync(IMAGES_DIR)) {
  fs.mkdirSync(IMAGES_DIR, { recursive: true });
}

// Multer storage: save to public/images/ with a UUID-based filename
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, IMAGES_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uuidv4()}${ext}`);
  },
});

// Allow only common image MIME types (SVG excluded — it can contain embedded JS)
const imageFilter = (_req, file, cb) => {
  if (/^image\/(jpeg|png|gif|webp)$/.test(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only image files (JPEG, PNG, GIF, WebP) are allowed.'));
  }
};

const upload = multer({
  storage,
  fileFilter: imageFilter,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
});

const app = express();
const PORT = process.env.PORT || 3000;
const FEED_FILE = path.join(__dirname, 'feed.json');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// POST /api/upload — upload a header image; returns { url: "/images/<uuid>.<ext>" }
app.post('/api/upload', (req, res) => {
  upload.single('image')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ error: err.message });
    }
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided.' });
    }
    res.json({ url: `/images/${req.file.filename}` });
  });
});

// Helper: read feed — returns empty feed if the file is missing or unparseable
function readFeed() {
  try {
    const raw = fs.readFileSync(FEED_FILE, 'utf8');
    return JSON.parse(raw);
  } catch {
    return { posts: [] };
  }
}

// Helper: write feed
function writeFeed(data) {
  fs.writeFileSync(FEED_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// GET /api/posts — return all posts, newest first
app.get('/api/posts', (req, res) => {
  try {
    const feed = readFeed();
    const sorted = [...feed.posts].sort(
      (a, b) => new Date(b.timestamp) - new Date(a.timestamp)
    );
    res.json(sorted);
  } catch (err) {
    res.status(500).json({ error: 'Failed to read feed.' });
  }
});

// GET /api/posts/:id — return a single post
app.get('/api/posts/:id', (req, res) => {
  try {
    const feed = readFeed();
    const post = feed.posts.find((p) => p.id === req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    res.json(post);
  } catch (err) {
    res.status(500).json({ error: 'Failed to read feed.' });
  }
});

// Validate a headerImage value: allow empty, uploaded /images/ paths, or http/https URLs
function sanitizeHeaderImage(value) {
  if (!value) return '';
  const v = String(value).trim();
  if (v === '') return '';
  // Local uploads
  if (/^\/images\/[^/]+$/.test(v)) return v;
  // Absolute http/https URLs only — reject javascript:, data:, file:, protocol-relative, etc.
  try {
    const u = new URL(v);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    return u.href;
  } catch {
    return '';
  }
}

// POST /api/posts — create a new post
app.post('/api/posts', (req, res) => {
  try {
    const { headerImage, title, subtitle, category, articleText } = req.body;

    if (!title || !articleText) {
      return res.status(400).json({ error: 'title and articleText are required.' });
    }

    const post = {
      id: uuidv4(),
      headerImage: sanitizeHeaderImage(headerImage),
      title: String(title).trim(),
      subtitle: String(subtitle || '').trim(),
      category: String(category || 'General').trim(),
      timestamp: new Date().toISOString(),
      articleText: String(articleText).trim(),
      funkeyFriendCodes: [],
    };

    const feed = readFeed();
    feed.posts.push(post);
    writeFeed(feed);

    res.status(201).json(post);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create post.' });
  }
});

// PUT /api/posts/:id — update an existing post
app.put('/api/posts/:id', (req, res) => {
  try {
    const feed = readFeed();
    const index = feed.posts.findIndex((p) => p.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'Post not found.' });

    const existing = feed.posts[index];
    const { headerImage, title, subtitle, category, articleText } = req.body;

    if (title !== undefined && !String(title).trim()) {
      return res.status(400).json({ error: 'title cannot be empty.' });
    }
    if (articleText !== undefined && !String(articleText).trim()) {
      return res.status(400).json({ error: 'articleText cannot be empty.' });
    }

    feed.posts[index] = {
      ...existing,
      headerImage: headerImage !== undefined ? sanitizeHeaderImage(headerImage) : existing.headerImage,
      title: title !== undefined ? String(title).trim() : existing.title,
      subtitle: subtitle !== undefined ? String(subtitle).trim() : existing.subtitle,
      category: category !== undefined ? String(category).trim() : existing.category,
      articleText: articleText !== undefined ? String(articleText).trim() : existing.articleText,
    };

    writeFeed(feed);
    res.json(feed.posts[index]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update post.' });
  }
});

// DELETE /api/posts/:id — delete a post
app.delete('/api/posts/:id', (req, res) => {
  try {
    const feed = readFeed();
    const index = feed.posts.findIndex((p) => p.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'Post not found.' });

    feed.posts.splice(index, 1);
    writeFeed(feed);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete post.' });
  }
});

// POST /api/posts/:id/funkey — add a friend-code to funkeyFriendCodes
app.post('/api/posts/:id/funkey', (req, res) => {
  try {
    const { friendCode } = req.body;
    if (!friendCode || !String(friendCode).trim()) {
      return res.status(400).json({ error: 'friendCode is required.' });
    }

    const feed = readFeed();
    const post = feed.posts.find((p) => p.id === req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found.' });

    // Normalize to uppercase so codes are case-insensitively unique
    const code = String(friendCode).trim().toUpperCase();
    if (post.funkeyFriendCodes.includes(code)) {
      return res.status(409).json({ error: 'Friend code already Funkeyed this post.' });
    }

    post.funkeyFriendCodes.push(code);
    writeFeed(feed);
    res.json({ success: true, friendCode: code, funkeyCount: post.funkeyFriendCodes.length });
  } catch (err) {
    res.status(500).json({ error: 'Failed to add Funkey.' });
  }
});

// DELETE /api/posts/:id/funkey/:friendCode — remove a friend-code from funkeyFriendCodes
app.delete('/api/posts/:id/funkey/:friendCode', (req, res) => {
  try {
    const feed = readFeed();
    const post = feed.posts.find((p) => p.id === req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found.' });

    const code = String(req.params.friendCode).trim().toUpperCase();
    const idx = post.funkeyFriendCodes.indexOf(code);
    if (idx === -1) {
      return res.status(404).json({ error: 'Friend code not found on this post.' });
    }

    post.funkeyFriendCodes.splice(idx, 1);
    writeFeed(feed);
    res.json({ success: true, funkeyCount: post.funkeyFriendCodes.length });
  } catch (err) {
    res.status(500).json({ error: 'Failed to remove Funkey.' });
  }
});

app.listen(PORT, () => {
  console.log(`FunkeyLink Feed running at http://localhost:${PORT}`);
});
