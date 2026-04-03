const express = require('express');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;
const FEED_FILE = path.join(__dirname, 'feed.json');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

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

// POST /api/posts — create a new post
app.post('/api/posts', (req, res) => {
  try {
    const { headerImage, title, subtitle, category, articleText } = req.body;

    if (!title || !articleText) {
      return res.status(400).json({ error: 'title and articleText are required.' });
    }

    const post = {
      id: uuidv4(),
      headerImage: headerImage || '',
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
      headerImage: headerImage !== undefined ? String(headerImage).trim() : existing.headerImage,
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
