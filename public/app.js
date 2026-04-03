/* ============================================================
   FunkeyLink Feed — shared frontend JS (index + admin pages)
   ============================================================ */

const API = '/api/posts';

// ── Utility helpers ─────────────────────────────────────────

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

let toastTimer = null;
function showToast(msg, type = 'success') {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.className = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; }, 3000);
}

// ── Detect which page we're on ───────────────────────────────

const isAdmin = window.location.pathname.endsWith('admin.html');
const isFeed  = !isAdmin;

// ============================================================
//  FEED PAGE  (index.html)
// ============================================================
if (isFeed) {
  let allPosts = [];
  let activeFunkeyPostId = null;

  async function loadFeed() {
    const grid = document.getElementById('post-grid');
    try {
      const res = await fetch(API);
      if (!res.ok) throw new Error('Network error');
      allPosts = await res.json();
      renderGrid(allPosts);
    } catch {
      grid.innerHTML = '<div class="empty-state"><span class="emoji">⚠️</span><p>Could not load posts. Is the server running?</p></div>';
    }
  }

  function renderGrid(posts) {
    const grid = document.getElementById('post-grid');
    if (!posts.length) {
      grid.innerHTML = '<div class="empty-state"><span class="emoji">📭</span><p>No posts yet. Be the first to publish!</p></div>';
      return;
    }
    grid.innerHTML = posts.map(postCard).join('');

    grid.querySelectorAll('.post-card').forEach((card) => {
      card.addEventListener('click', () => openModal(card.dataset.id));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openModal(card.dataset.id); }
      });
    });
    grid.querySelectorAll('.funkey-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        activeFunkeyPostId = btn.dataset.id;
        openModal(btn.dataset.id, true);
      });
    });
  }

  function postCard(p) {
    const imgHtml = p.headerImage
      ? `<img class="post-card-img" src="${escapeHtml(p.headerImage)}" alt="${escapeHtml(p.title)}" loading="lazy" />`
      : `<div class="post-card-img placeholder">🎵</div>`;

    return `
      <article class="post-card" data-id="${escapeHtml(p.id)}" tabindex="0" role="button" aria-label="Read ${escapeHtml(p.title)}">
        ${imgHtml}
        <div class="post-card-body">
          <div class="post-meta">
            <span class="badge">${escapeHtml(p.category || 'General')}</span>
            <span class="post-ts">${formatDate(p.timestamp)}</span>
          </div>
          <h2 class="post-title">${escapeHtml(p.title)}</h2>
          ${p.subtitle ? `<p class="post-subtitle">${escapeHtml(p.subtitle)}</p>` : ''}
        </div>
        <div class="post-footer">
          <button class="funkey-btn" data-id="${escapeHtml(p.id)}">
            <span class="emoji">🎵</span> ${p.funkeyFriendCodes.length} Funkey
          </button>
          <span class="read-more">Read more →</span>
        </div>
      </article>`;
  }

  // ── Modal ──────────────────────────────────────────────────

  function openModal(id, focusFc = false) {
    const post = allPosts.find((p) => p.id === id);
    if (!post) return;

    const overlay = document.getElementById('modal-overlay');

    document.getElementById('modal-badge').textContent   = post.category || 'General';
    document.getElementById('modal-ts').textContent      = formatDate(post.timestamp);
    document.getElementById('modal-title').textContent   = post.title;
    document.getElementById('modal-subtitle').textContent = post.subtitle || '';
    document.getElementById('modal-article').textContent = post.articleText;

    const imgEl = document.getElementById('modal-img');
    if (post.headerImage) {
      imgEl.src = post.headerImage;
      imgEl.alt = post.title;
      imgEl.style.display = 'block';
    } else {
      imgEl.style.display = 'none';
    }

    renderModalFunkey(post);

    overlay.dataset.postId = id;
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';

    if (focusFc) {
      setTimeout(() => document.getElementById('fc-input').focus(), 200);
    }
  }

  function closeModal() {
    const overlay = document.getElementById('modal-overlay');
    overlay.classList.remove('open');
    overlay.dataset.postId = '';
    document.body.style.overflow = '';
    document.getElementById('fc-input').value = '';
  }

  function renderModalFunkey(post) {
    document.getElementById('modal-funkey-count').textContent = post.funkeyFriendCodes.length;
    const codesEl = document.getElementById('modal-funkey-codes');
    if (post.funkeyFriendCodes.length) {
      codesEl.textContent = post.funkeyFriendCodes.join('  •  ');
    } else {
      codesEl.textContent = 'No Funkeys yet — be the first!';
    }
  }

  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('modal-overlay').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });

  // Funkey submission from modal
  document.getElementById('fc-submit-btn').addEventListener('click', async () => {
    const overlay = document.getElementById('modal-overlay');
    const postId  = overlay.dataset.postId;
    const code    = document.getElementById('fc-input').value.trim();

    if (!code) { showToast('Enter your friend code first!', 'error'); return; }

    try {
      const res = await fetch(`${API}/${encodeURIComponent(postId)}/funkey`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ friendCode: code }),
      });
      const data = await res.json();
      if (!res.ok) { showToast(data.error || 'Error', 'error'); return; }

      // Use the server-normalized code from the response
      const idx = allPosts.findIndex((p) => p.id === postId);
      if (idx !== -1) {
        allPosts[idx].funkeyFriendCodes.push(data.friendCode);
        renderModalFunkey(allPosts[idx]);
        renderGrid(allPosts);
      }
      document.getElementById('fc-input').value = '';
      showToast('Funkeyed! 🎵');
    } catch {
      showToast('Network error.', 'error');
    }
  });

  loadFeed();
}

// ============================================================
//  ADMIN PAGE  (admin.html)
// ============================================================
if (isAdmin) {
  let adminPosts = [];

  async function loadAdminPosts() {
    const list = document.getElementById('admin-post-list');
    try {
      const res = await fetch(API);
      if (!res.ok) throw new Error();
      adminPosts = await res.json();
      renderAdminList(adminPosts);
    } catch {
      list.innerHTML = '<div class="empty-state"><span class="emoji">⚠️</span><p>Could not load posts.</p></div>';
    }
  }

  function renderAdminList(posts) {
    const list = document.getElementById('admin-post-list');
    if (!posts.length) {
      list.innerHTML = '<div class="empty-state"><span class="emoji">📭</span><p>No posts yet.</p></div>';
      return;
    }
    list.innerHTML = posts.map(adminPostItem).join('');

    list.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => populateEditForm(btn.dataset.edit));
    });
    list.querySelectorAll('[data-delete]').forEach((btn) => {
      btn.addEventListener('click', () => deletePost(btn.dataset.delete));
    });
  }

  function adminPostItem(p) {
    const thumb = p.headerImage
      ? `<img class="admin-post-thumb" src="${escapeHtml(p.headerImage)}" alt="" loading="lazy" />`
      : `<div class="admin-post-thumb ph">🎵</div>`;

    return `
      <div class="admin-post-item">
        ${thumb}
        <div class="admin-post-info">
          <div class="admin-post-title">${escapeHtml(p.title)}</div>
          <div class="admin-post-meta">${escapeHtml(p.category)} · ${formatDate(p.timestamp)} · 🎵 ${p.funkeyFriendCodes.length}</div>
        </div>
        <div class="admin-post-actions">
          <button class="btn btn-ghost" data-edit="${escapeHtml(p.id)}">Edit</button>
          <button class="btn btn-danger" data-delete="${escapeHtml(p.id)}">Del</button>
        </div>
      </div>`;
  }

  // ── Form helpers ──────────────────────────────────────────

  function clearForm() {
    document.getElementById('edit-id').value         = '';
    document.getElementById('f-title').value         = '';
    document.getElementById('f-subtitle').value      = '';
    document.getElementById('f-category').value      = '';
    document.getElementById('f-header-image').value  = '';
    document.getElementById('f-article').value       = '';
    document.getElementById('form-heading').textContent = '✏️ New Post';
    document.getElementById('submit-btn').textContent   = '🚀 Publish';
    clearImagePreview();
  }

  function clearImagePreview() {
    const fileInput  = document.getElementById('f-header-image-file');
    const previewWrap = document.getElementById('image-preview-wrap');
    const previewImg  = document.getElementById('image-preview');
    const uploadText  = document.getElementById('file-upload-text');
    fileInput.value  = '';
    previewImg.src   = '';
    previewWrap.style.display = 'none';
    uploadText.textContent    = 'Click to upload an image…';
  }

  function showImagePreview(src) {
    // Only preview server-hosted uploads (/images/<uuid>.<ext>).
    // External URLs typed into the URL field are never set as image src
    // to avoid any risk of javascript:/data: XSS via the DOM.
    if (!src.startsWith('/images/')) return;
    const previewWrap = document.getElementById('image-preview-wrap');
    const previewImg  = document.getElementById('image-preview');
    const uploadText  = document.getElementById('file-upload-text');
    previewImg.setAttribute('src', src);
    previewWrap.style.display = 'block';
    uploadText.textContent = 'Change image…';
  }

  // File input → upload immediately, fill URL field, show preview
  document.getElementById('f-header-image-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const uploadText = document.getElementById('file-upload-text');
    uploadText.textContent = 'Uploading…';

    const formData = new FormData();
    formData.append('image', file);

    try {
      const res  = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) { showToast(data.error || 'Upload failed.', 'error'); clearImagePreview(); return; }

      document.getElementById('f-header-image').value = data.url;
      showImagePreview(data.url);
      showToast('Image uploaded! ✅');
    } catch {
      showToast('Upload failed — network error.', 'error');
      clearImagePreview();
    }
  });

  // "Remove" button clears the uploaded image
  document.getElementById('remove-image-btn').addEventListener('click', () => {
    document.getElementById('f-header-image').value = '';
    clearImagePreview();
  });

  function populateEditForm(id) {
    const post = adminPosts.find((p) => p.id === id);
    if (!post) return;
    document.getElementById('edit-id').value         = post.id;
    document.getElementById('f-title').value         = post.title;
    document.getElementById('f-subtitle').value      = post.subtitle;
    document.getElementById('f-category').value      = post.category;
    document.getElementById('f-header-image').value  = post.headerImage;
    document.getElementById('f-article').value       = post.articleText;
    document.getElementById('form-heading').textContent = '✏️ Edit Post';
    document.getElementById('submit-btn').textContent   = '💾 Save Changes';
    if (post.headerImage) {
      showImagePreview(post.headerImage);
    } else {
      clearImagePreview();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ── Submit ─────────────────────────────────────────────────

  document.getElementById('submit-btn').addEventListener('click', async () => {
    const editId      = document.getElementById('edit-id').value.trim();
    const title       = document.getElementById('f-title').value.trim();
    const subtitle    = document.getElementById('f-subtitle').value.trim();
    const category    = document.getElementById('f-category').value.trim();
    const headerImage = document.getElementById('f-header-image').value.trim();
    const articleText = document.getElementById('f-article').value.trim();

    if (!title)       { showToast('Title is required.', 'error'); return; }
    if (!articleText) { showToast('Article text is required.', 'error'); return; }

    const payload = { title, subtitle, category: category || 'General', headerImage, articleText };
    const isEdit  = editId !== '';
    const url     = isEdit ? `${API}/${encodeURIComponent(editId)}` : API;
    const method  = isEdit ? 'PUT' : 'POST';

    try {
      const res  = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) { showToast(data.error || 'Error', 'error'); return; }

      showToast(isEdit ? 'Post updated! ✅' : 'Post published! 🚀');
      clearForm();
      loadAdminPosts();
    } catch {
      showToast('Network error.', 'error');
    }
  });

  document.getElementById('clear-btn').addEventListener('click', clearForm);

  // ── Delete ─────────────────────────────────────────────────

  async function deletePost(id) {
    if (!confirm('Delete this post? This cannot be undone.')) return;
    try {
      const res = await fetch(`${API}/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) { showToast('Delete failed.', 'error'); return; }
      showToast('Post deleted.');
      if (document.getElementById('edit-id').value === id) clearForm();
      loadAdminPosts();
    } catch {
      showToast('Network error.', 'error');
    }
  }

  loadAdminPosts();
}
