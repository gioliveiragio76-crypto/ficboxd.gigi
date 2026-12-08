import { loadLocalData, saveLocalData } from './db.js';

const defaultProfileTemplate = {
  id: 'default',
  name: '',
  handle: '',
  bio: 'Apaixonado(a) por fanfics, tropas marcantes e boas histórias.',
  wattpad: 'https://www.wattpad.com',
  spotify: 'https://open.spotify.com',
  avatar: '',
  banner: '',
  fics: [],
  lists: []
};

// Perfis de exemplo para a aba Comunidade / Explorar
const sampleCommunityProfiles = [
  {
    id: 'sample-1',
    isSample: true,
    name: 'Crônicas Noturnas',
    handle: '@cronicas_noturnas',
    bio: 'Leitora viciada em fantasia sombria, enemies to lovers e finais de tirar o fôlego.',
    wattpad: 'https://www.wattpad.com',
    spotify: 'https://open.spotify.com',
    avatar: '',
    banner: '',
    fics: [
      {
        id: 9001,
        title: 'O Preço da Coroa de Vidro',
        author: 'cronicas_noturnas',
        status: 'lida',
        rating: '5',
        tags: ['fantasia', 'enemies to lovers', 'slow burn'],
        review: 'Uma construção de mundo impecável e tensão do início ao último capítulo.',
        url: 'https://www.wattpad.com',
        cover: '',
        comments: [
          {
            authorName: 'Saturno Writes',
            authorHandle: '@saturnowrites',
            content: 'O capítulo 24 acabou comigo, melhor plot twist!',
            date: '21/11/2026'
          }
        ]
      }
    ],
    lists: []
  },
  {
    id: 'sample-2',
    isSample: true,
    name: 'Saturno Writes',
    handle: '@saturnowrites',
    bio: 'Histórias urbanas, café às 3 da manhã e romances que aquecem o coração.',
    wattpad: 'https://www.wattpad.com',
    spotify: 'https://open.spotify.com',
    avatar: '',
    banner: '',
    fics: [
      {
        id: 9002,
        title: 'Neon & Cafeína às 3 da Manhã',
        author: 'saturnowrites',
        status: 'lida',
        rating: '4.5',
        tags: ['coffee shop AU', 'found family', 'angst'],
        review: 'Diálogos super naturais e uma trilha sonora perfeita para ler de madrugada.',
        url: 'https://www.wattpad.com',
        cover: '',
        comments: []
      }
    ],
    lists: []
  }
];

let store = {
  activeProfileId: null,
  profiles: []
};

let viewingProfileId = null;
let activeCommentTarget = null;
let currentFilter = 'all';
let tempCoverBase64 = '';
let tempAvatarBase64 = '';
let tempBannerBase64 = '';
let tempOnboardingAvatarBase64 = '';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

function getActiveProfile() {
  return store.profiles.find((p) => p.id === store.activeProfileId) || store.profiles[0] || null;
}

function getViewedProfile() {
  if (viewingProfileId) {
    return (
      store.profiles.find((p) => p.id === viewingProfileId) ||
      sampleCommunityProfiles.find((p) => p.id === viewingProfileId) ||
      getActiveProfile()
    );
  }
  return getActiveProfile();
}

function isVisitorMode() {
  const active = getActiveProfile();
  const viewed = getViewedProfile();
  return Boolean(active && viewed && active.id !== viewed.id);
}

function showToast(msg = 'Salvo no dispositivo!') {
  const toast = document.getElementById('toast');
  document.getElementById('toast-msg').textContent = msg;
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), 2400);
}

function compressImage(file, maxWidth = 600, quality = 0.85) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, maxWidth / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function fetchImageAsBase64(imageUrl) {
  try {
    const proxyImg = `https://api.allorigins.win/raw?url=${encodeURIComponent(imageUrl)}`;
    const res = await fetch(proxyImg);
    const blob = await res.blob();
    return await compressImage(blob, 500, 0.85);
  } catch {
    return imageUrl;
  }
}

async function persist() {
  await saveLocalData(store);
  showToast('Salvo no dispositivo!');
}

function switchTab(tabName) {
  document.querySelectorAll('.tab-section').forEach((sec) => sec.classList.add('hidden'));
  document.getElementById(`tab-${tabName}`)?.classList.remove('hidden');
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.toggle('text-white', btn.dataset.tab === tabName);
  });
}

function openModal(id) {
  closeModals();
  document.getElementById(id)?.classList.remove('hidden');
}

function closeModals() {
  document.querySelectorAll('.modal').forEach((m) => {
    if (m.id === 'modal-onboarding' && !store.profiles.length) return;
    m.classList.add('hidden');
  });
}

// Navegação e Modais
document.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

document.querySelectorAll('[data-nav]').forEach((el) => {
  el.addEventListener('click', () => switchTab(el.dataset.nav));
});

document.querySelectorAll('[data-close-modal]').forEach((btn) => {
  btn.addEventListener('click', closeModals);
});

document.getElementById('btn-open-backup').addEventListener('click', () => openModal('modal-backup'));

// Criação de Perfil Local
function openProfileCreationModal(allowClose = false) {
  tempOnboardingAvatarBase64 = '';
  document.getElementById('form-onboarding').reset();
  document.getElementById('onboarding-avatar-preview').removeAttribute('src');
  document.getElementById('onboarding-avatar-initial').classList.remove('hidden');
  document.getElementById('onboarding-handle-error').classList.add('hidden');

  const closeBtn = document.getElementById('btn-close-onboarding');
  if (allowClose) closeBtn.classList.remove('hidden');
  else closeBtn.classList.add('hidden');

  document.getElementById('modal-onboarding').classList.remove('hidden');
}

document.getElementById('btn-create-new-profile').addEventListener('click', () => {
  openProfileCreationModal(true);
});

document.getElementById('onboarding-avatar-input').addEventListener('change', async (e) => {
  if (!e.target.files[0]) return;
  tempOnboardingAvatarBase64 = await compressImage(e.target.files[0], 300, 0.85);
  document.getElementById('onboarding-avatar-preview').src = tempOnboardingAvatarBase64;
  document.getElementById('onboarding-avatar-initial').classList.add('hidden');
});

document.getElementById('form-onboarding').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errEl = document.getElementById('onboarding-handle-error');

  const name = document.getElementById('onboarding-name').value.trim();
  const rawHandle = document.getElementById('onboarding-handle').value.trim();
  const cleanHandle = rawHandle.replace(/^@/, '').toLowerCase().replace(/[^a-z0-9._-]/g, '');

  if (!cleanHandle || cleanHandle.length < 3) {
    errEl.textContent = 'Escolha um @usuário com pelo menos 3 caracteres (letras, números ou ponto).';
    errEl.classList.remove('hidden');
    return;
  }

  const exists = store.profiles.some((p) => p.handle.toLowerCase() === `@${cleanHandle}`);
  if (exists) {
    errEl.textContent = `Você já criou um perfil com @${cleanHandle}. Escolha outro.`;
    errEl.classList.remove('hidden');
    return;
  }

  const newProfile = {
    id: `profile-${Date.now()}`,
    name,
    handle: `@${cleanHandle}`,
    bio: document.getElementById('onboarding-bio').value.trim() || defaultProfileTemplate.bio,
    wattpad: document.getElementById('onboarding-wattpad').value.trim() || 'https://www.wattpad.com',
    spotify: 'https://open.spotify.com',
    avatar: tempOnboardingAvatarBase64,
    banner: '',
    fics: [],
    lists: []
  };

  store.profiles.push(newProfile);
  store.activeProfileId = newProfile.id;
  viewingProfileId = null;

  await persist();
  updateVisitorBanner();
  renderAll();
  document.getElementById('modal-onboarding').classList.add('hidden');
  showToast(`Bem-vindo(a), ${name}!`);
});

// Alternar entre modo visitante e perfil próprio
function visitProfile(profileId) {
  viewingProfileId = profileId;
  updateVisitorBanner();
  renderAll();
  switchTab('perfil');
}

document.getElementById('btn-exit-visitor').addEventListener('click', () => {
  viewingProfileId = null;
  updateVisitorBanner();
  renderAll();
  switchTab('perfil');
});

function updateVisitorBanner() {
  const banner = document.getElementById('visitor-banner');
  const visitor = isVisitorMode();
  const viewed = getViewedProfile();

  const editOnlyIds = ['btn-open-fic', 'btn-open-list', 'btn-edit-profile', 'btn-create-new-profile'];

  if (visitor && viewed) {
    banner.classList.remove('hidden');
    document.getElementById('visitor-owner-name').textContent = `${viewed.name} (${viewed.handle})`;
    editOnlyIds.forEach((id) => document.getElementById(id)?.classList.add('hidden'));
  } else {
    banner.classList.add('hidden');
    editOnlyIds.forEach((id) => document.getElementById(id)?.classList.remove('hidden'));
  }
}

// Modal de Fanfic
document.getElementById('btn-open-fic').addEventListener('click', () => {
  document.getElementById('modal-fic-title').textContent = 'Registrar Fanfic';
  document.getElementById('form-fic').reset();
  document.getElementById('fic-id').value = '';
  document.getElementById('wattpad-fetch-status').classList.add('hidden');
  tempCoverBase64 = '';
  document.getElementById('fic-cover-preview').removeAttribute('src');
  document.getElementById('fic-cover-placeholder').classList.remove('hidden');
  openModal('modal-fic');
});

// Filtros e Busca
document.querySelectorAll('.filter-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    currentFilter = btn.dataset.filter;
    document.querySelectorAll('.filter-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.filter === currentFilter);
    });
    renderFics();
  });
});

document.getElementById('search-input').addEventListener('input', renderFics);
document.getElementById('sort-select').addEventListener('change', renderFics);
document.getElementById('public-rating-filter').addEventListener('change', renderCommunity);
document.getElementById('community-user-search').addEventListener('input', renderCommunity);

// Importar Wattpad
document.getElementById('btn-fetch-wattpad').addEventListener('click', async () => {
  const urlInput = document.getElementById('fic-url').value.trim();
  const statusEl = document.getElementById('wattpad-fetch-status');
  const btn = document.getElementById('btn-fetch-wattpad');

  if (!urlInput || !urlInput.includes('wattpad.com')) {
    statusEl.textContent = 'Cole um link válido do Wattpad (ex: https://www.wattpad.com/story/...).';
    statusEl.className = 'text-[11px] text-red-400 block';
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Buscando...';
  statusEl.textContent = 'Lendo metadados da história...';
  statusEl.className = 'text-[11px] text-zinc-400 block';

  try {
    const storyMatch = urlInput.match(/\/story\/(\d+)/);
    let title = '';
    let author = '';
    let coverUrl = '';
    let tags = [];

    if (storyMatch) {
      const storyId = storyMatch[1];
      const apiUrl = `https://www.wattpad.com/api/v3/stories/${storyId}?fields=title,user(name,username),cover,tags`;
      const res = await fetch(`https://api.allorigins.win/get?url=${encodeURIComponent(apiUrl)}`);
      const data = await res.json();
      const story = JSON.parse(data.contents);

      if (story && story.title) {
        title = story.title;
        author = story.user?.name || story.user?.username || '';
        coverUrl = story.cover || '';
        tags = Array.isArray(story.tags) ? story.tags.slice(0, 5) : [];
      }
    }

    if (!title) {
      const res = await fetch(`https://api.allorigins.win/get?url=${encodeURIComponent(urlInput)}`);
      const data = await res.json();
      const doc = new DOMParser().parseFromString(data.contents, 'text/html');

      const ogTitle = doc.querySelector('meta[property="og:title"]')?.content || '';
      coverUrl = doc.querySelector('meta[property="og:image"]')?.content || '';
      const parts = ogTitle.split(' - ');
      title = parts[0]?.trim() || ogTitle;
      author = parts[1]?.trim() || '';
    }

    if (!title) throw new Error('História privada ou não encontrada.');

    document.getElementById('fic-title').value = title;
    if (author) document.getElementById('fic-author').value = author;
    if (tags.length) document.getElementById('fic-tags').value = tags.join(', ');

    if (coverUrl) {
      statusEl.textContent = 'Baixando e otimizando capa...';
      tempCoverBase64 = await fetchImageAsBase64(coverUrl);
      const preview = document.getElementById('fic-cover-preview');
      preview.src = tempCoverBase64;
      document.getElementById('fic-cover-placeholder').classList.add('hidden');
    }

    statusEl.textContent = '✓ Dados importados! Revise e clique em Salvar Fanfic.';
    statusEl.className = 'text-[11px] text-emerald-400 block';
  } catch {
    statusEl.textContent = 'Não foi possível importar automaticamente. Preencha manualmente.';
    statusEl.className = 'text-[11px] text-amber-400 block';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Buscar';
  }
});

// Upload Manual de Capa
document.getElementById('fic-cover-input').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  tempCoverBase64 = await compressImage(file, 500, 0.85);
  const preview = document.getElementById('fic-cover-preview');
  preview.src = tempCoverBase64;
  document.getElementById('fic-cover-placeholder').classList.add('hidden');
});

// Salvar ou Editar Fanfic
document.getElementById('form-fic').addEventListener('submit', async (e) => {
  e.preventDefault();
  const profile = getActiveProfile();
  if (!profile) return;

  const fd = new FormData(e.target);
  const editId = Number(fd.get('id'));
  const tags = (fd.get('tags') || '').split(',').map((t) => t.trim()).filter(Boolean);
  const url = (fd.get('url') || '').trim();

  if (editId) {
    const idx = profile.fics.findIndex((f) => f.id === editId);
    if (idx !== -1) {
      profile.fics[idx] = {
        ...profile.fics[idx],
        url,
        title: fd.get('title'),
        author: fd.get('author'),
        status: fd.get('status'),
        rating: fd.get('rating'),
        tags,
        review: fd.get('review'),
        cover: tempCoverBase64 || profile.fics[idx].cover
      };
    }
  } else {
    profile.fics.unshift({
      id: Date.now(),
      url,
      title: fd.get('title'),
      author: fd.get('author'),
      status: fd.get('status'),
      rating: fd.get('rating'),
      tags,
      review: fd.get('review'),
      cover: tempCoverBase64,
      comments: []
    });
  }

  await persist();
  renderAll();
  closeModals();
});

function openEditFic(id) {
  const profile = getActiveProfile();
  const fic = profile?.fics.find((f) => f.id === id);
  if (!fic) return;

  document.getElementById('modal-fic-title').textContent = 'Editar Fanfic';
  document.getElementById('wattpad-fetch-status').classList.add('hidden');
  document.getElementById('fic-id').value = fic.id;
  document.getElementById('fic-url').value = fic.url || '';
  document.getElementById('fic-title').value = fic.title;
  document.getElementById('fic-author').value = fic.author;
  document.getElementById('fic-status').value = fic.status;
  document.getElementById('fic-rating').value = fic.rating || '';
  document.getElementById('fic-tags').value = (fic.tags || []).join(', ');
  document.getElementById('fic-review').value = fic.review || '';

  tempCoverBase64 = fic.cover || '';
  const preview = document.getElementById('fic-cover-preview');
  const placeholder = document.getElementById('fic-cover-placeholder');
  if (fic.cover) {
    preview.src = fic.cover;
    placeholder.classList.add('hidden');
  } else {
    preview.removeAttribute('src');
    placeholder.classList.remove('hidden');
  }

  openModal('modal-fic');
}

async function deleteFic(id) {
  const profile = getActiveProfile();
  if (!profile || !confirm('Remover esta fanfic da sua estante?')) return;

  profile.fics = profile.fics.filter((f) => f.id !== id);
  profile.lists.forEach((l) => {
    l.ficIds = l.ficIds.filter((fid) => fid !== id);
  });
  await persist();
  renderAll();
}

// Listas
document.getElementById('btn-open-list').addEventListener('click', () => {
  const profile = getActiveProfile();
  const container = document.getElementById('list-fics-selector');
  if (!profile?.fics.length) {
    container.innerHTML = '<p class="text-zinc-500">Registre fanfics na estante primeiro para adicioná-las a uma lista.</p>';
  } else {
    container.innerHTML = profile.fics
      .map(
        (f) => `
      <label class="flex items-center gap-2 cursor-pointer hover:bg-zinc-900 p-1 rounded">
        <input type="checkbox" name="ficIds" value="${f.id}" class="accent-emerald-500" />
        <span class="truncate text-zinc-200">${f.title}</span>
        <span class="text-zinc-500 ml-auto shrink-0">${f.author}</span>
      </label>`
      )
      .join('');
  }
  openModal('modal-lista');
});

document.getElementById('form-lista').addEventListener('submit', async (e) => {
  e.preventDefault();
  const profile = getActiveProfile();
  if (!profile) return;

  const fd = new FormData(e.target);
  profile.lists.unshift({
    id: Date.now(),
    name: fd.get('name'),
    description: fd.get('description'),
    ficIds: fd.getAll('ficIds').map(Number)
  });
  await persist();
  renderLists();
  e.target.reset();
  closeModals();
});

async function deleteList(id) {
  const profile = getActiveProfile();
  if (!profile || !confirm('Excluir esta lista?')) return;

  profile.lists = profile.lists.filter((l) => l.id !== id);
  await persist();
  renderLists();
}

// Editar Perfil
document.getElementById('btn-edit-profile').addEventListener('click', () => {
  const profile = getActiveProfile();
  if (!profile) return;

  tempAvatarBase64 = profile.avatar;
  tempBannerBase64 = profile.banner;
  document.getElementById('edit-profile-name').value = profile.name;
  document.getElementById('edit-profile-handle').value = profile.handle;
  document.getElementById('edit-profile-bio').value = profile.bio;
  document.getElementById('edit-profile-wattpad').value = profile.wattpad;
  document.getElementById('edit-profile-spotify').value = profile.spotify;
  openModal('modal-perfil');
});

document.getElementById('profile-avatar-input').addEventListener('change', async (e) => {
  if (e.target.files[0]) tempAvatarBase64 = await compressImage(e.target.files[0], 300, 0.85);
});

document.getElementById('profile-banner-input').addEventListener('change', async (e) => {
  if (e.target.files[0]) tempBannerBase64 = await compressImage(e.target.files[0], 1200, 0.8);
});

document.getElementById('form-perfil').addEventListener('submit', async (e) => {
  e.preventDefault();
  const profile = getActiveProfile();
  if (!profile) return;

  const fd = new FormData(e.target);
  const handle = fd.get('handle').trim();
  const cleanHandle = handle.replace(/^@/, '').toLowerCase().replace(/[^a-z0-9._-]/g, '');

  profile.name = fd.get('name').trim();
  profile.handle = `@${cleanHandle || 'leitor'}`;
  profile.bio = fd.get('bio').trim();
  profile.wattpad = fd.get('wattpad').trim() || 'https://www.wattpad.com';
  profile.spotify = fd.get('spotify').trim() || 'https://open.spotify.com';
  profile.avatar = tempAvatarBase64;
  profile.banner = tempBannerBase64;

  await persist();
  renderAll();
  closeModals();
});

// Comentários Locais nas Fanfics
function openCommentsModal(ownerProfile, fic) {
  activeCommentTarget = { profileId: ownerProfile.id, ficId: fic.id };
  const activeUser = getActiveProfile();

  document.getElementById('comment-fic-title').textContent = fic.title;
  document.getElementById('comment-fic-author').textContent = `por ${fic.author} • Estante de ${ownerProfile.handle}`;
  document.getElementById('comment-fic-rating').textContent = fic.rating ? `★ ${fic.rating}/5` : '';

  const coverEl = document.getElementById('comment-fic-cover');
  if (fic.cover) coverEl.src = fic.cover;
  else coverEl.removeAttribute('src');

  const reviewEl = document.getElementById('comment-fic-review');
  if (fic.review && fic.review.trim()) {
    reviewEl.textContent = `“${fic.review.trim()}”`;
    reviewEl.classList.remove('hidden');
  } else {
    reviewEl.classList.add('hidden');
  }

  document.getElementById('comment-visitor-name').value = activeUser?.name || '';
  document.getElementById('comment-visitor-handle').value = activeUser?.handle || '';

  renderCommentsList(fic.comments || []);
  openModal('modal-comments');
}

function renderCommentsList(comments) {
  const threadEl = document.getElementById('comments-thread');
  if (!comments.length) {
    threadEl.innerHTML = '<p class="text-xs text-zinc-500">Nenhuma nota ou comentário registrado nesta fanfic ainda.</p>';
    return;
  }

  threadEl.innerHTML = comments
    .map(
      (c) => `
    <div class="bg-zinc-950 border border-zinc-800/80 p-3 rounded-xl space-y-1">
      <div class="flex items-center justify-between text-[11px]">
        <span class="font-semibold text-zinc-200">${c.authorName} <span class="text-emerald-400 font-normal">${c.authorHandle}</span></span>
        <span class="text-zinc-500">${c.date || ''}</span>
      </div>
      <p class="text-xs text-zinc-300 leading-relaxed">${c.content}</p>
    </div>`
    )
    .join('');
}

document.getElementById('form-add-comment').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!activeCommentTarget) return;

  const owner =
    store.profiles.find((p) => p.id === activeCommentTarget.profileId) ||
    sampleCommunityProfiles.find((p) => p.id === activeCommentTarget.profileId);

  const fic = owner?.fics.find((f) => f.id === activeCommentTarget.ficId);
  if (!fic) return;

  if (!Array.isArray(fic.comments)) fic.comments = [];

  const rawHandle = document.getElementById('comment-visitor-handle').value.trim();
  fic.comments.push({
    authorName: document.getElementById('comment-visitor-name').value.trim(),
    authorHandle: rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`,
    content: document.getElementById('comment-content-input').value.trim(),
    date: new Date().toLocaleDateString('pt-BR')
  });

  document.getElementById('comment-content-input').value = '';
  renderCommentsList(fic.comments);

  if (!owner.isSample) {
    await persist();
  } else {
    showToast('Comentário adicionado!');
  }
});

// Comunidade (Perfis Locais + Perfis de Destaque)
function renderCommunity() {
  const profilesGrid = document.getElementById('public-profiles-grid');
  const reviewsList = document.getElementById('public-reviews-list');
  const minRating = Number(document.getElementById('public-rating-filter').value) || 0;
  const userQuery = (document.getElementById('community-user-search')?.value || '')
    .trim()
    .toLowerCase()
    .replace(/^@/, '');

  const combinedProfiles = [...store.profiles, ...sampleCommunityProfiles];

  const filteredProfiles = combinedProfiles.filter((p) => {
    if (!userQuery) return true;
    return (
      p.handle.toLowerCase().includes(userQuery) ||
      p.name.toLowerCase().includes(userQuery)
    );
  });

  profilesGrid.innerHTML = '';
  if (!filteredProfiles.length) {
    profilesGrid.innerHTML = `<p class="text-xs text-zinc-500 col-span-full">Nenhum leitor encontrado para "${userQuery}".</p>`;
  } else {
    filteredProfiles.forEach((p) => {
      const fics = p.fics || [];
      const isCurrentActive = p.id === store.activeProfileId;
      const previewCovers = fics.slice(0, 4);

      const card = document.createElement('div');
      card.className = 'bg-zinc-900 border border-zinc-800 p-4 rounded-xl flex flex-col justify-between gap-3';
      card.innerHTML = `
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-12 h-12 rounded-full bg-emerald-600 overflow-hidden flex items-center justify-center text-base font-bold text-white shrink-0">
              ${p.avatar ? `<img src="${p.avatar}" class="w-full h-full object-cover" />` : (p.name?.[0] || 'U').toUpperCase()}
            </div>
            <div class="min-w-0">
              <h4 class="font-bold text-sm text-white truncate">${p.name}</h4>
              <span class="text-xs text-emerald-400">${p.handle}</span>
            </div>
          </div>
          ${isCurrentActive ? '<span class="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full shrink-0">Ativo</span>' : ''}
        </div>
        <p class="text-xs text-zinc-400 line-clamp-2">${p.bio}</p>
        ${
          previewCovers.length
            ? `<div class="flex gap-1.5 overflow-hidden">
                ${previewCovers
                  .map(
                    (f) => `
                  <div class="w-10 h-14 rounded bg-zinc-800 overflow-hidden shrink-0 flex items-center justify-center text-[8px] text-center p-0.5 text-zinc-300" title="${f.title}">
                    ${f.cover ? `<img src="${f.cover}" class="w-full h-full object-cover" />` : f.title}
                  </div>`
                  )
                  .join('')}
              </div>`
            : ''
        }
        <div class="flex items-center justify-between pt-2 border-t border-zinc-800/80 gap-2">
          <span class="text-[11px] text-zinc-500">${fics.length} fanfic(s)</span>
          <div class="flex items-center gap-1.5">
            ${
              !p.isSample && !isCurrentActive
                ? `<button data-activate-profile class="text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1 rounded-lg transition">Usar Perfil</button>`
                : ''
            }
            <button data-visit-profile class="text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-white px-3 py-1 rounded-lg transition">
              Ver Estante →
            </button>
          </div>
        </div>
      `;

      card.querySelector('[data-visit-profile]').addEventListener('click', () => {
        if (isCurrentActive) {
          viewingProfileId = null;
          updateVisitorBanner();
          renderAll();
          switchTab('perfil');
        } else {
          visitProfile(p.id);
        }
      });

      card.querySelector('[data-activate-profile]')?.addEventListener('click', async () => {
        store.activeProfileId = p.id;
        viewingProfileId = null;
        await persist();
        updateVisitorBanner();
        renderAll();
        switchTab('perfil');
      });

      profilesGrid.appendChild(card);
    });
  }

  // Feed de fanfics & resenhas
  const allFics = [];
  filteredProfiles.forEach((owner) => {
    (owner.fics || []).forEach((fic) => {
      if ((Number(fic.rating) || 0) >= minRating) {
        allFics.push({ owner, fic });
      }
    });
  });

  reviewsList.innerHTML = '';
  if (!allFics.length) {
    reviewsList.innerHTML = '<p class="text-xs text-zinc-500">Nenhuma fanfic encontrada com esse filtro.</p>';
    return;
  }

  allFics.forEach(({ owner, fic }) => {
    const card = document.createElement('div');
    card.className = 'bg-zinc-900 border border-zinc-800 p-4 rounded-xl flex gap-4 justify-between items-start';
    card.innerHTML = `
      <div class="flex gap-3.5 min-w-0">
        ${fic.cover ? `<img src="${fic.cover}" alt="${fic.title}" class="w-14 h-20 object-cover rounded shrink-0" />` : ''}
        <div class="space-y-1 min-w-0">
          <div class="flex flex-wrap items-center gap-2 text-xs">
            <button data-author-link class="font-semibold text-emerald-400 hover:underline">${owner.handle}</button>
            <span class="text-zinc-500">registrou</span>
            <span class="font-bold text-white">${fic.title}</span>
            ${fic.rating ? `<span class="text-emerald-400 font-semibold">★ ${fic.rating}</span>` : ''}
          </div>
          <p class="text-[11px] text-zinc-400">Autor(a): ${fic.author}</p>
          ${fic.review ? `<p class="text-xs text-zinc-300 leading-relaxed pt-1">“${fic.review}”</p>` : ''}
          <div class="pt-2 flex flex-wrap items-center gap-2">
            <button data-comment-btn class="text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-200 px-3 py-1 rounded-lg transition">
              💬 Comentar (${(fic.comments || []).length})
            </button>
            ${
              fic.url
                ? `<a href="${fic.url}" target="_blank" rel="noopener noreferrer" class="text-xs text-orange-400 hover:underline">
                    Ler no Wattpad ↗
                  </a>`
                : ''
            }
          </div>
        </div>
      </div>
    `;
    card.querySelector('[data-author-link]').addEventListener('click', () => visitProfile(owner.id));
    card.querySelector('[data-comment-btn]').addEventListener('click', () => openCommentsModal(owner, fic));
    reviewsList.appendChild(card);
  });
}

// Geradores de Imagem (Stories 9:16)
function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 7) {
  const words = text.split(/\s+/);
  let line = '';
  let linesCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line + words[i] + ' ';
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && i > 0) {
      linesCount++;
      if (linesCount >= maxLines) {
        ctx.fillText(line.trim() + '...', x, y);
        return y + lineHeight;
      }
      ctx.fillText(line.trim(), x, y);
      line = words[i] + ' ';
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, y);
  return y + lineHeight;
}

function loadImageElement(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function openStoryModal(dataUrl, filename) {
  document.getElementById('share-preview-img').src = dataUrl;
  document.getElementById('btn-download-story').onclick = () => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.click();
  };

  const shareBtn = document.getElementById('btn-native-share');
  if (navigator.canShare) {
    shareBtn.classList.remove('hidden');
    shareBtn.onclick = async () => {
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], filename, { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Ficboxd' });
      }
    };
  }
  openModal('modal-share');
}

async function generateStoryCard(fic) {
  const profile = getViewedProfile();
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, 1080, 1920);

  const coverImg = await loadImageElement(fic.cover);

  if (coverImg) {
    ctx.save();
    ctx.filter = 'blur(65px) brightness(0.32)';
    ctx.drawImage(coverImg, -100, -100, 1280, 2120);
    ctx.restore();
  } else {
    const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
    grad.addColorStop(0, '#064e3b');
    grad.addColorStop(0.5, '#18181b');
    grad.addColorStop(1, '#0c4a6e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1920);
  }

  ctx.fillStyle = 'rgba(24, 24, 27, 0.78)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(90, 190, 900, 1520, 48);
  ctx.fill();
  ctx.stroke();

  const coverW = 380;
  const coverH = 570;
  const coverX = (1080 - coverW) / 2;
  const coverY = 260;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(coverX, coverY, coverW, coverH, 24);
  ctx.clip();

  if (coverImg) {
    ctx.drawImage(coverImg, coverX, coverY, coverW, coverH);
  } else {
    ctx.fillStyle = '#27272a';
    ctx.fillRect(coverX, coverY, coverW, coverH);
    ctx.fillStyle = '#a1a1aa';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    wrapCanvasText(ctx, fic.title, 540, coverY + 250, 320, 44, 4);
  }
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px sans-serif';
  let currentY = wrapCanvasText(ctx, fic.title, 540, 905, 780, 58, 2);

  ctx.fillStyle = '#a1a1aa';
  ctx.font = '500 32px sans-serif';
  ctx.fillText(`por ${fic.author}`, 540, currentY + 12);
  currentY += 85;

  const ratingNum = Number(fic.rating) || 0;
  const fullStars = Math.floor(ratingNum);
  const halfStar = ratingNum % 1 >= 0.5;
  const starsText = ratingNum > 0
    ? '★'.repeat(fullStars) + (halfStar ? '½' : '') + `  (${ratingNum.toFixed(1)}/5)`
    : 'Sem nota';

  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText(starsText, 540, currentY);
  currentY += 80;

  if (fic.review && fic.review.trim()) {
    ctx.fillStyle = '#e4e4e7';
    ctx.font = 'italic 34px sans-serif';
    wrapCanvasText(ctx, `“${fic.review.trim()}”`, 540, currentY, 760, 48, 6);
  }

  ctx.fillStyle = '#71717a';
  ctx.font = '600 28px sans-serif';
  ctx.fillText(`Resenha por ${profile?.handle || '@leitor'} • Ficboxd`, 540, 1645);

  const slug = fic.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  openStoryModal(canvas.toDataURL('image/png'), `ficboxd-story-${slug}.png`);
}

async function generateTop4Story() {
  const profile = getViewedProfile();
  if (!profile?.fics.length) {
    alert('Registre pelo menos 1 fanfic na estante para gerar o seu Top 4!');
    return;
  }

  const top4 = [...profile.fics]
    .sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0))
    .slice(0, 4);

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');

  const bgGrad = ctx.createLinearGradient(0, 0, 0, 1920);
  bgGrad.addColorStop(0, '#14181c');
  bgGrad.addColorStop(0.5, '#09090b');
  bgGrad.addColorStop(1, '#101418');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1080, 1920);

  const dotColors = ['#ff8000', '#00e054', '#40bcf4'];
  dotColors.forEach((color, idx) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(495 + idx * 45, 165, 16, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText('Ficboxd', 540, 250);

  ctx.fillStyle = '#34d399';
  ctx.font = '600 30px sans-serif';
  ctx.fillText(`TOP 4 FAVORITAS DE ${(profile.handle || '@LEITOR').toUpperCase()}`, 540, 315);

  const cardW = 390;
  const cardH = 585;
  const gapX = 50;
  const gapY = 55;
  const startX = (1080 - (cardW * 2 + gapX)) / 2;
  const startY = 385;

  for (let i = 0; i < 4; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = startX + col * (cardW + gapX);
    const y = startY + row * (cardH + gapY);
    const fic = top4[i];

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 22);
    ctx.clip();

    if (fic) {
      const coverImg = await loadImageElement(fic.cover);
      if (coverImg) {
        ctx.drawImage(coverImg, x, y, cardW, cardH);
      } else {
        ctx.fillStyle = '#27272a';
        ctx.fillRect(x, y, cardW, cardH);
        ctx.fillStyle = '#e4e4e7';
        ctx.font = 'bold 30px sans-serif';
        ctx.textAlign = 'center';
        wrapCanvasText(ctx, fic.title, x + cardW / 2, y + 250, cardW - 50, 40, 4);
      }

      const ratingVal = Number(fic.rating) || 0;
      if (ratingVal > 0) {
        ctx.fillStyle = 'rgba(9, 9, 11, 0.85)';
        ctx.beginPath();
        ctx.roundRect(x + 16, y + cardH - 64, 130, 48, 12);
        ctx.fill();

        ctx.fillStyle = '#34d399';
        ctx.font = 'bold 26px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`★ ${ratingVal.toFixed(1)}`, x + 81, y + cardH - 31);
      }
    } else {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(x, y, cardW, cardH);
      ctx.strokeStyle = '#3f3f46';
      ctx.lineWidth = 4;
      ctx.strokeRect(x, y, cardW, cardH);
    }
    ctx.restore();
  }

  const statsY = 1665;
  const lidasCount = profile.fics.filter((f) => f.status === 'lida').length;
  const ratedList = profile.fics.filter((f) => Number(f.rating) > 0);
  const avgScore = ratedList.length
    ? (ratedList.reduce((acc, f) => acc + Number(f.rating), 0) / ratedList.length).toFixed(1)
    : '0.0';
  const reviewsCount = profile.fics.filter((f) => f.review && f.review.trim()).length;

  ctx.fillStyle = 'rgba(39, 39, 42, 0.65)';
  ctx.beginPath();
  ctx.roundRect(125, statsY - 55, 830, 145, 28);
  ctx.fill();

  const metrics = [
    { label: 'LIDAS', value: String(lidasCount) },
    { label: 'NOTA MÉDIA', value: `${avgScore} ★` },
    { label: 'RESENHAS', value: String(reviewsCount) }
  ];

  metrics.forEach((m, idx) => {
    const centerX = 265 + idx * 275;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(m.value, centerX, statsY + 10);

    ctx.fillStyle = '#a1a1aa';
    ctx.font = '600 22px sans-serif';
    ctx.fillText(m.label, centerX, statsY + 52);
  });

  openStoryModal(canvas.toDataURL('image/png'), `ficboxd-top4-${new Date().toISOString().slice(0, 10)}.png`);
}

document.getElementById('btn-share-top4').addEventListener('click', generateTop4Story);

// Renderização dos Cards e Seções
function buildFicCardElement(fic) {
  const profile = getViewedProfile();
  const visitor = isVisitorMode();

  const card = document.createElement('div');
  card.className = 'group bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden flex flex-col justify-between relative';
  card.innerHTML = `
    <div>
      <div class="aspect-[2/3] bg-zinc-800 relative overflow-hidden flex items-center justify-center">
        ${
          fic.cover
            ? `<img src="${fic.cover}" alt="Capa de ${fic.title}" class="w-full h-full object-cover" />`
            : `<div class="p-4 text-center"><span class="text-xs font-bold text-zinc-400 line-clamp-3">${fic.title}</span></div>`
        }
        <span class="absolute top-2 right-2 text-xs font-bold bg-zinc-950/85 backdrop-blur px-2 py-0.5 rounded text-emerald-400">
          ★ ${fic.rating || '-'}
        </span>
        <div class="opacity-95 sm:opacity-0 sm:group-hover:opacity-100 transition absolute top-2 left-2 flex gap-1">
          <button data-share-id="${fic.id}" title="Gerar Card para Stories" class="bg-emerald-600/95 hover:bg-emerald-500 text-white text-[11px] px-2 py-0.5 rounded font-semibold">Story</button>
          ${
            !visitor
              ? `<button data-edit-id="${fic.id}" title="Editar" class="bg-zinc-900/90 hover:bg-zinc-700 text-white text-[11px] px-2 py-0.5 rounded">✎</button>
                 <button data-del-id="${fic.id}" title="Remover" class="bg-red-600/90 hover:bg-red-500 text-white text-[11px] px-2 py-0.5 rounded">✕</button>`
              : ''
          }
        </div>
      </div>
      <div class="p-3 space-y-1">
        <h4 class="font-bold text-sm text-white line-clamp-1" title="${fic.title}">${fic.title}</h4>
        <p class="text-xs text-zinc-400 truncate">por ${fic.author}</p>
      </div>
    </div>
    <div class="px-3 pb-3 pt-1 flex items-center justify-between gap-1.5 flex-wrap">
      <span class="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 shrink-0">${fic.status}</span>
      <div class="flex items-center gap-1.5">
        <button data-comment-fic="${fic.id}" title="Comentários" class="text-[11px] bg-zinc-800 hover:bg-zinc-700 text-zinc-200 px-2 py-0.5 rounded transition">
          💬 ${(fic.comments || []).length || ''}
        </button>
        ${
          fic.url
            ? `<a href="${fic.url}" target="_blank" rel="noopener noreferrer" class="text-[11px] font-semibold text-orange-400 hover:text-orange-300 bg-orange-500/10 hover:bg-orange-500/20 px-2 py-0.5 rounded transition">
                Ler ↗
              </a>`
            : ''
        }
      </div>
    </div>
  `;
  card.querySelector('[data-share-id]').addEventListener('click', () => generateStoryCard(fic));
  card.querySelector('[data-comment-fic]').addEventListener('click', () => openCommentsModal(profile, fic));
  card.querySelector('[data-edit-id]')?.addEventListener('click', () => openEditFic(fic.id));
  card.querySelector('[data-del-id]')?.addEventListener('click', () => deleteFic(fic.id));
  return card;
}

function renderFics() {
  const profile = getViewedProfile();
  const grid = document.getElementById('fics-grid');
  const empty = document.getElementById('empty-state');
  if (!profile) return;

  const query = document.getElementById('search-input').value.toLowerCase();
  const sortBy = document.getElementById('sort-select').value;

  let filtered = (profile.fics || []).filter((f) => {
    const matchesStatus = currentFilter === 'all' || f.status === currentFilter;
    const matchesText =
      f.title.toLowerCase().includes(query) ||
      f.author.toLowerCase().includes(query) ||
      (f.tags || []).some((t) => t.toLowerCase().includes(query));
    return matchesStatus && matchesText;
  });

  if (sortBy === 'rating-desc') {
    filtered.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
  } else if (sortBy === 'title') {
    filtered.sort((a, b) => a.title.localeCompare(b.title));
  }

  grid.innerHTML = '';
  if (!filtered.length) {
    empty.classList.remove('hidden');
    return;
  }

  empty.classList.add('hidden');
  filtered.forEach((fic) => grid.appendChild(buildFicCardElement(fic)));
}

function renderDiary() {
  const profile = getViewedProfile();
  const diary = document.getElementById('diary-list');
  const withReviews = (profile?.fics || []).filter((f) => f.review && f.review.trim());
  diary.innerHTML = '';

  if (!withReviews.length) {
    diary.innerHTML = '<p class="text-sm text-zinc-500">Nenhuma resenha escrita ainda.</p>';
    return;
  }

  withReviews.forEach((fic) => {
    const el = document.createElement('div');
    el.className = 'bg-zinc-900 border border-zinc-800 p-4 rounded-xl flex gap-4 justify-between items-start';
    el.innerHTML = `
      <div class="flex gap-4">
        ${fic.cover ? `<img src="${fic.cover}" alt="${fic.title}" class="w-14 h-20 object-cover rounded shrink-0" />` : ''}
        <div class="space-y-1">
          <div class="font-semibold text-sm text-white">
            ${fic.title} <span class="text-zinc-400 font-normal">por ${fic.author}</span>
            <span class="text-emerald-400 text-xs ml-2">★ ${fic.rating || '-'}</span>
          </div>
          <p class="text-sm text-zinc-300 leading-relaxed">${fic.review}</p>
          <div class="pt-1.5 flex items-center gap-3">
            <button data-diary-comment class="text-xs text-zinc-400 hover:text-emerald-400 transition">💬 Notas &amp; Comentários (${(fic.comments || []).length})</button>
            ${
              fic.url
                ? `<a href="${fic.url}" target="_blank" rel="noopener noreferrer" class="text-xs text-orange-400 hover:underline">Ler no Wattpad ↗</a>`
                : ''
            }
          </div>
        </div>
      </div>
    `;
    el.querySelector('[data-diary-comment]').addEventListener('click', () => openCommentsModal(profile, fic));
    diary.appendChild(el);
  });
}

function renderLists() {
  const profile = getViewedProfile();
  const visitor = isVisitorMode();
  const grid = document.getElementById('lists-grid');

  if (!profile?.lists.length) {
    grid.innerHTML = '<p class="text-sm text-zinc-500 col-span-full">Nenhuma lista criada ainda.</p>';
    return;
  }
  grid.innerHTML = '';
  profile.lists.forEach((list) => {
    const items = list.ficIds.map((id) => profile.fics.find((f) => f.id === id)).filter(Boolean);
    const el = document.createElement('div');
    el.className = 'bg-zinc-900 border border-zinc-800 p-5 rounded-xl space-y-3';
    el.innerHTML = `
      <div class="flex items-start justify-between gap-2">
        <div>
          <h3 class="font-bold text-base text-white">${list.name}</h3>
          <p class="text-xs text-zinc-400 mt-0.5">${list.description || 'Sem descrição'}</p>
        </div>
        ${!visitor ? `<button data-del-list="${list.id}" class="text-xs text-zinc-500 hover:text-red-400">Excluir</button>` : ''}
      </div>
      <div class="flex gap-2 overflow-x-auto pt-1">
        ${
          items.length
            ? items
                .map(
                  (f) => `
              <div class="w-12 h-16 rounded bg-zinc-800 overflow-hidden shrink-0 flex items-center justify-center text-[9px] text-center p-1 text-zinc-300" title="${f.title}">
                ${f.cover ? `<img src="${f.cover}" class="w-full h-full object-cover" />` : f.title}
              </div>`
                )
                .join('')
            : '<span class="text-xs text-zinc-500">Nenhuma fic nesta lista.</span>'
        }
      </div>
      <div class="text-[11px] text-zinc-500">${items.length} fanfic(s)</div>
    `;
    el.querySelector('[data-del-list]')?.addEventListener('click', () => deleteList(list.id));
    grid.appendChild(el);
  });
}

function renderStats() {
  const profile = getViewedProfile();
  const fics = profile?.fics || [];

  const lidas = fics.filter((f) => f.status === 'lida');
  const rated = fics.filter((f) => Number(f.rating) > 0);
  const avg = rated.length ? (rated.reduce((a, b) => a + Number(b.rating), 0) / rated.length).toFixed(1) : '0.0';

  document.getElementById('stat-total').textContent = lidas.length;
  document.getElementById('stat-avg').textContent = avg;
  document.getElementById('stat-fav-count').textContent = fics.filter((f) => Number(f.rating) >= 4.5).length;
  document.getElementById('stat-reviews').textContent = fics.filter((f) => f.review?.trim()).length;

  const tagCounts = {};
  fics.forEach((f) =>
    (f.tags || []).forEach((t) => {
      const key = t.toLowerCase();
      tagCounts[key] = (tagCounts[key] || 0) + 1;
    })
  );

  const sortedTags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]);
  document.getElementById('stat-tags').innerHTML = sortedTags.length
    ? sortedTags.map(([tag, count]) => `<span class="bg-zinc-800 text-zinc-200 px-3 py-1 rounded-full">#${tag} (${count})</span>`).join('')
    : '<span>Nenhuma tag registrada ainda.</span>';
}

function renderProfile() {
  const p = getViewedProfile();
  if (!p) return;

  document.getElementById('profile-name').textContent = p.name || 'Leitor Ficboxd';
  document.getElementById('profile-handle').textContent = p.handle || '@leitor';
  document.getElementById('profile-bio').textContent = p.bio;

  const wattpadLink = document.getElementById('profile-wattpad-link');
  wattpadLink.href = p.wattpad;
  document.getElementById('profile-wattpad-label').textContent = p.wattpad.replace(/^https?:\/\/(www\.)?/, '');
  document.getElementById('profile-spotify-link').href = p.spotify;

  const bannerImg = document.getElementById('profile-banner');
  if (p.banner) bannerImg.src = p.banner;
  else bannerImg.removeAttribute('src');

  const avatarImg = document.getElementById('profile-avatar-img');
  const avatarInitial = document.getElementById('profile-avatar-initial');
  if (p.avatar) {
    avatarImg.src = p.avatar;
    avatarInitial.classList.add('hidden');
  } else {
    avatarImg.removeAttribute('src');
    avatarInitial.textContent = ((p.name && p.name[0]) || 'F').toUpperCase();
    avatarInitial.classList.remove('hidden');
  }

  const profileShelf = document.getElementById('profile-shelf-grid');
  document.getElementById('profile-fics-count').textContent = (p.fics || []).length;
  profileShelf.innerHTML = '';

  if (!p.fics?.length) {
    profileShelf.innerHTML = '<p class="text-xs text-zinc-500 col-span-full">Nenhuma fanfic adicionada neste perfil ainda.</p>';
  } else {
    p.fics.forEach((fic) => profileShelf.appendChild(buildFicCardElement(fic)));
  }
}

function renderAll() {
  renderFics();
  renderDiary();
  renderLists();
  renderCommunity();
  renderStats();
  renderProfile();
}

// Backup JSON
document.getElementById('btn-export-json').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `ficboxd-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
});

document.getElementById('input-import-json').addEventListener('change', (event) => {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (Array.isArray(parsed.profiles) && parsed.profiles.length) {
        store = parsed;
      } else if (Array.isArray(parsed.fics)) {
        // Compatibilidade com backups antigos de perfil único
        const importedProfile = {
          ...defaultProfileTemplate,
          id: `profile-${Date.now()}`,
          ...(parsed.profile || {}),
          fics: parsed.fics,
          lists: Array.isArray(parsed.lists) ? parsed.lists : []
        };
        store = {
          activeProfileId: importedProfile.id,
          profiles: [importedProfile]
        };
      } else {
        alert('Arquivo JSON inválido para o Ficboxd.');
        return;
      }

      viewingProfileId = null;
      await persist();
      updateVisitorBanner();
      renderAll();
      closeModals();
    } catch {
      alert('Erro ao ler o arquivo JSON.');
    }
  };
  reader.readAsText(file);
});

// Inicialização
(async () => {
  store = await loadLocalData(store);

  if (!store.profiles.length) {
    openProfileCreationModal(false);
  } else {
    if (!store.activeProfileId) {
      store.activeProfileId = store.profiles[0].id;
    }
    updateVisitorBanner();
    renderAll();
  }
})();
