document.addEventListener('DOMContentLoaded', () => {
  const grid = document.getElementById('shortcuts-grid');
  const btnApps = document.getElementById('btn-apps');
  const popupApps = document.getElementById('apps-popup');
  
  const modal = document.getElementById('add-modal');
  const form = document.getElementById('add-form');
  const btnCancel = document.getElementById('btn-cancel');
  const inputName = document.getElementById('shortcut-name');
  const inputUrl = document.getElementById('shortcut-url');

  let draggedIndex = null;

  const initialShortcuts = [];

  function getShortcuts() {
    const saved = localStorage.getItem('custom_shortcuts_v2');
    if (!saved) {
      localStorage.setItem('custom_shortcuts_v2', JSON.stringify(initialShortcuts));
      return initialShortcuts;
    }
    return JSON.parse(saved);
  }

  function saveShortcuts(shortcuts) {
    localStorage.setItem('custom_shortcuts_v2', JSON.stringify(shortcuts));
    renderShortcuts();
  }

  function getIconUrl(url) {
    try {
      const hostname = new URL(url).hostname;
      return `https://www.google.com/s2/favicons?domain=${hostname}&sz=128`;
    } catch (e) {
      return '';
    }
  }

  function renderShortcuts() {
    grid.innerHTML = '';
    const shortcuts = getShortcuts();

    shortcuts.forEach((item, index) => {
      const card = document.createElement('div');
      card.className = 'shortcut-card';
      card.draggable = true;
      card.dataset.index = index;

      card.addEventListener('dragstart', handleDragStart);
      card.addEventListener('dragover', handleDragOver);
      card.addEventListener('drop', handleDrop);
      card.addEventListener('dragend', handleDragEnd);

      const iconUrl = getIconUrl(item.url);
      const initial = item.name.charAt(0).toUpperCase();

      card.innerHTML = `
        <button class="btn-remove" data-index="${index}" title="Remover">&times;</button>
        <a href="${item.url}" class="shortcut-link">
          <div class="icon-wrapper">
            <img src="${iconUrl}" alt="${item.name}" class="shortcut-img">
            <span class="fallback-icon" style="display:none; font-weight: 500; font-size: 20px;">${initial}</span>
          </div>
          <span class="shortcut-title">${item.name}</span>
        </a>
      `;

      grid.appendChild(card);

      // Validação Universal
      const img = card.querySelector('.shortcut-img');
      const fallback = card.querySelector('.fallback-icon');

      const switchToFallback = () => {
        img.style.display = 'none';
        fallback.style.display = 'flex';
      };

      img.onerror = switchToFallback;

      // Se o Google retornar o globo cinza genérico (16px) ou falhar, alterna para a letra inicial
      img.onload = () => {
        if (img.naturalWidth <= 16) {
          switchToFallback();
        }
      };
    });

    // Botão Adicionar
    const addBtn = document.createElement('div');
    addBtn.className = 'shortcut-card add-card';
    addBtn.innerHTML = `
      <div class="icon-wrapper add-icon">+</div>
      <span class="shortcut-title">Adicionar atalho</span>
    `;
    addBtn.addEventListener('click', () => modal.showModal());
    grid.appendChild(addBtn);

    // Remoção
    document.querySelectorAll('.btn-remove').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = e.target.dataset.index;
        const list = getShortcuts();
        list.splice(idx, 1);
        saveShortcuts(list);
      });
    });
  }

  // --- Drag and Drop ---
  function handleDragStart(e) {
    draggedIndex = Number(this.dataset.index);
    this.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
  }

  function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }

  function handleDrop(e) {
    e.preventDefault();
    const targetIndex = Number(this.dataset.index);

    if (draggedIndex !== null && draggedIndex !== targetIndex) {
      const shortcuts = getShortcuts();
      const temp = shortcuts[draggedIndex];
      shortcuts[draggedIndex] = shortcuts[targetIndex];
      shortcuts[targetIndex] = temp;

      saveShortcuts(shortcuts);
    }
  }

  function handleDragEnd() {
    this.classList.remove('dragging');
    draggedIndex = null;
  }

  // --- Popup Google Apps ---
  btnApps.addEventListener('click', (e) => {
    e.stopPropagation();
    popupApps.classList.toggle('hidden');
  });

  document.addEventListener('click', (e) => {
    if (!popupApps.contains(e.target) && e.target !== btnApps) {
      popupApps.classList.add('hidden');
    }
  });

  btnCancel.addEventListener('click', () => modal.close());

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let url = inputUrl.value.trim();
    if (!/^https?:\/\//i.test(url)) {
      url = 'https://' + url;
    }

    const shortcuts = getShortcuts();
    shortcuts.push({ name: inputName.value.trim(), url });
    saveShortcuts(shortcuts);

    form.reset();
    modal.close();
  });

  // --- LÓGICA DO TEMA CLARO / ESCURO ---
  const sunIcon = `<svg viewBox="0 0 24 24" style="width:20px;height:20px;fill:#e8eaed;"><path d="M12 7c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5zM2 13h2c.55 0 1-.45 1-1s-.45-1-1-1H2c-.55 0-1 .45-1 1s.45 1 1 1zm18 0h2c.55 0 1-.45 1-1s-.45-1-1-1h-2c-.55 0-1 .45-1 1s.45 1 1 1zM11 2v2c0 .55.45 1 1 1s1-.45 1-1V2c0-.55-.45-1-1-1s-1 .45-1 1zm0 18v2c0 .55.45 1 1 1s1-.45 1-1v-2c0-.55-.45-1-1-1s-1 .45-1 1zM5.99 4.58c-.39-.39-1.03-.39-1.41 0s-.39 1.03 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41L5.99 4.58zm12.37 12.37c-.39-.39-1.03-.39-1.41 0s-.39 1.03 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41l-1.06-1.06zm1.06-10.96c.39-.39.39-1.03 0-1.41s-1.03-.39-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06zM7.05 18.36c.39-.39.39-1.03 0-1.41s-1.03-.39-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06z"/></svg>`;

  const moonIcon = `<svg viewBox="0 0 24 24" style="width:20px;height:20px;fill:#202124;"><path d="M12.3 2c-.43 0-.65.52-.34.8 2.5 2.26 3.1 6.1 1.34 9.1-1.76 3-5.2 4.58-8.52 3.84-.42-.09-.78.35-.58.74 2.22 4.2 7.22 6.03 11.66 4.3 4.44-1.73 6.94-6.68 5.8-11.33C20.7 5.16 16.8 2 12.3 2z"/></svg>`;

  const themeToggleBtn = document.getElementById('theme-toggle');

  if (themeToggleBtn) {
    const savedTheme = localStorage.getItem('theme') || 'dark';

    if (savedTheme === 'light') {
      document.body.classList.add('light-mode');
      themeToggleBtn.innerHTML = moonIcon;
    } else {
      document.body.classList.remove('light-mode');
      themeToggleBtn.innerHTML = sunIcon;
    }

    themeToggleBtn.onclick = () => {
      const isLight = document.body.classList.toggle('light-mode');
      const newTheme = isLight ? 'light' : 'dark';

      themeToggleBtn.innerHTML = isLight ? moonIcon : sunIcon;
      localStorage.setItem('theme', newTheme);
    };
  }

  renderShortcuts();
});