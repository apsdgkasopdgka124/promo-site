(async function () {
  try {
    const res = await fetch('/api/content', { cache: 'no-store' });
    if (!res.ok) throw new Error('bad status');
    const data = await res.json();

    document.title = data.title || 'Сайт';
    document.getElementById('title').textContent    = data.title    || '';
    document.getElementById('subtitle').textContent = data.subtitle || '';
    document.getElementById('text').textContent     = data.text     || '';

    if (data.media) {
      const box = document.getElementById('mediaContainer');
      box.innerHTML = '';
      const img = document.createElement('img');
      img.src = data.media;
      img.className = 'media';
      img.alt = 'Акция';
      box.appendChild(img);
    }
  } catch (e) {
    console.error('Не удалось загрузить контент', e);
  }
})();