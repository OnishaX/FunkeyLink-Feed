# FunkeyLink Feed

A community news feed for FunkeyLink — publish posts, share updates, and let your community react with **Funkey** 🎵 reactions.

## Features

- 📰 **Posts** with a header image, title, subtitle, category, timestamp, and article text
- 🎵 **Funkey** reactions — community members add their friend code to show they loved a post
- ✏️ **Web UI** — a publish/admin page to create, edit, and delete posts
- 💾 **Persistent storage** — all posts are saved to `feed.json` and can be committed to version control

## Post structure

Each post in `feed.json` has the following fields:

| Field | Type | Description |
|---|---|---|
| `id` | string (UUID) | Auto-generated unique ID |
| `headerImage` | string (URL) | Link to the post's header image |
| `title` | string | Post title *(required)* |
| `subtitle` | string | Optional subtitle |
| `category` | string | Category label (defaults to `General`) |
| `timestamp` | ISO 8601 string | Auto-set on creation |
| `articleText` | string | Full article body *(required)* |
| `funkeyFriendCodes` | string[] | Friend codes of people who Funkeyed this post |

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) 18 or later

### Install & run

```bash
npm install
npm start
```

Open your browser and go to:

- **Feed viewer** → http://localhost:3000
- **Publish UI** → http://localhost:3000/admin.html

The server defaults to port `3000`. Override with the `PORT` environment variable:

```bash
PORT=8080 npm start
```

## REST API

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/posts` | List all posts (newest first) |
| `GET` | `/api/posts/:id` | Get a single post |
| `POST` | `/api/posts` | Create a new post |
| `PUT` | `/api/posts/:id` | Update a post |
| `DELETE` | `/api/posts/:id` | Delete a post |
| `POST` | `/api/posts/:id/funkey` | Add a friend code Funkey |
| `DELETE` | `/api/posts/:id/funkey/:friendCode` | Remove a friend code Funkey |

### Example — create a post

```bash
curl -X POST http://localhost:3000/api/posts \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Hello FunkeyLink!",
    "subtitle": "Our first post",
    "category": "Announcement",
    "headerImage": "https://example.com/image.jpg",
    "articleText": "Welcome to the FunkeyLink Feed!"
  }'
```

### Example — Funkey a post

```bash
curl -X POST http://localhost:3000/api/posts/<POST_ID>/funkey \
  -H "Content-Type: application/json" \
  -d '{"friendCode": "ABC-123"}'
```

## Committing posts to version control

Since all posts are stored in `feed.json`, you can commit your feed content directly:

```bash
git add feed.json
git commit -m "Add new post: <title>"
git push
```

