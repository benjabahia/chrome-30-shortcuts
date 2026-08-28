document.addEventListener('DOMContentLoaded', () => {
  const grid = document.getElementById('shortcuts-grid');
  const btnApps = document.getElementById('btn-apps');
  const popupApps = document.getElementById('apps-popup');
  const toast = document.getElementById('toast');
  
  const modal = document.getElementById('add-modal');
  const form = document.getElementById('add-form');
  const btnCancel = document.getElementById('btn-cancel');
  const inputName = document.getElementById('shortcut-name');
  const inputUrl = document.getElementById('shortcut-url');
  const editIndexInput = document.getElementById('edit-index');
  const modalTitle = document.getElementById('modal-title');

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

  function openModalForAdd() {
    modalTitle.textContent = 'Adicionar atalho';
    editIndexInput.value = '-1';
    form.reset();
    modal.showModal();
  }

  function openModalForEdit(index) {
    const shortcuts = getShortcuts();
    const item = shortcuts[index];
    if (!item) return;

    modalTitle.textContent = 'Editar atalho';
    editIndexInput.value = index;
    inputName.value = item.name;
    inputUrl.value = item.url;
    modal.showModal();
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
        <button class="btn-edit" data-index="${index}" title="Editar">
          <svg viewBox="0 0 24 24"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
        </button>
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

      const img = card.querySelector('.shortcut-img');
      const fallback = card.querySelector('.fallback-icon');

      const switchToFallback = () => {
        img.style.display = 'none';
        fallback.style.display = 'flex';
      };

      img.onerror = switchToFallback;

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
    addBtn.addEventListener('click', openModalForAdd);
    grid.appendChild(addBtn);

    // Eventos de Edição
    document.querySelectorAll('.btn-edit').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const idx = e.currentTarget.dataset.index;
        openModalForEdit(idx);
      });
    });

    // Eventos de Remoção
    document.querySelectorAll('.btn-remove').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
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

  // Submit Único (Criação e Edição) com Validação Toast
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let url = inputUrl.value.trim();

    if (!/^https?:\/\//i.test(url)) {
      url = 'https://' + url;
    }

    // Validação estrita de URL válida
    try {
      const parsedUrl = new URL(url);
      if (!parsedUrl.hostname.includes('.')) {
        throw new Error('Domínio inválido');
      }
    } catch (err) {
      showToast('Por favor, insira uma URL válida (ex: google.com)');
      return; // Mantém o modal aberto para correção
    }

    const shortcuts = getShortcuts();
    const editIndex = parseInt(editIndexInput.value, 10);

    if (editIndex >= 0) {
      // Edição
      shortcuts[editIndex] = { name: inputName.value.trim(), url };
    } else {
      // Novo atalho
      shortcuts.push({ name: inputName.value.trim(), url });
    }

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

let toastTimeout = null;

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.remove('hidden');

    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      toast.classList.add('hidden');
    }, 3000);
  }
