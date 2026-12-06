const $ = (s) => document.querySelector(s);

async function api(url, opts = {}) {
  const res = await fetch(url, { credentials: 'same-origin', ...opts });
  let data = {};
  try { data = await res.json(); } catch {}
  if (res.status === 401 && url !== '/api/login') {
    showLogin(); throw new Error('Сессия истекла');
  }
  if (!res.ok) throw new Error(data.error || ('Ошибка ' + res.status));
  return data;
}

function showLogin() {
  $('#loginView').hidden = false;
  $('#panelView').hidden = true;
}
async function showPanel() {
  $('#loginView').hidden = true;
  $('#panelView').hidden = false;
  await loadContent();
  await loadMedia();
}

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#loginError').textContent = '';
  try {
    await api('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: $('#username').value, password: $('#password').value })
    });
    showPanel();
  } catch (err) { $('#loginError').textContent = err.message; }
});

$('#logoutBtn').addEventListener('click', async () => {
  try { await api('/api/logout', { method: 'POST' }); } catch {}
  showLogin();
});

async function loadContent() {
  const c = await api('/api/content');
  $('#fTitle').value    = c.title    || '';
  $('#fSubtitle').value = c.subtitle || '';
  $('#fText').value     = c.text     || '';
}

$('#contentForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/api/content', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: $('#fTitle').value, subtitle: $('#fSubtitle').value, text: $('#fText').value })
    });
    $('#contentSaved').hidden = false;
    setTimeout(() => { $('#contentSaved').hidden = true; }, 2000);
  } catch (err) { alert(err.message); }
});

async function loadMedia() {
  const c = await api('/api/content');
  const box = $('#currentMedia');
  if (c.media) {
    box.innerHTML = '';
    const img = document.createElement('img');
    img.src = c.media;
    img.style.maxWidth = '100%';
    img.style.borderRadius = '8px';
    box.appendChild(img);
    $('#deleteMediaBtn').hidden = false;
  } else {
    box.innerHTML = '<p class="muted">Гифка не добавлена</p>';
    $('#deleteMediaBtn').hidden = true;
  }
}

$('#mediaForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/api/media', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: $('#mediaInput').value })
    });
    $('#uploadStatus').style.display = 'inline';
    setTimeout(() => { $('#uploadStatus').style.display = 'none'; }, 2000);
    $('#mediaInput').value = '';
    loadMedia();
  } catch (err) { alert(err.message); }
});

$('#deleteMediaBtn').addEventListener('click', async () => {
  if (!confirm('Удалить гифку?')) return;
  try {
    await api('/api/media/delete', { method: 'POST' });
    loadMedia();
  } catch (err) { alert(err.message); }
});

(async function init() {
  try {
    const s = await api('/api/session');
    if (s.admin) showPanel(); else showLogin();
  } catch { showLogin(); }
})();