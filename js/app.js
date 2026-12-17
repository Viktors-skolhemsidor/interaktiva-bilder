import {
  CLOUD_LIMIT_KB,
  compressImageFile,
  escapeHtml,
  estimateProjectSizeKB,
  extractYoutubeId,
  generateId,
  sanitizeHttpUrl
} from './imageUtils.js';
import { createDemoProject, DEMO_EYE_IMAGE_URL } from './demoData.js';
import {
  deleteProjectLocal,
  downloadProjectJson,
  getActiveProjectId,
  getAllProjects,
  readProjectJsonFile,
  saveProjectLocal,
  setActiveProjectId
} from './storage.js';
import {
  buildShareUrl,
  deletePublishedProject,
  fetchAllPublishedProjects,
  fetchPublishedProject,
  isCloudConfigured,
  publishProjectToCloud,
  signInTeacher,
  signOutTeacher,
  subscribeAuthState
} from './firebase.js';
import { downloadStandaloneHtml } from './exporter.js';

const PRESET_COLORS = [
  '#2563eb', // Blå
  '#0284c7', // Himmel
  '#059669', // Grön
  '#d97706', // Bärnsten
  '#ea580c', // Orange
  '#dc2626', // Röd
  '#7c3aed', // Lila
  '#0f172a'  // Mörk skiffer
];

const PRESET_ICONS = ['i', '?', '★', '👁️', '🔬', '💡', '📍', '▶', '⚠️', '✨'];

const DEFAULT_TAG_SUGGESTIONS = [
  'Biologi',
  'Människokroppen',
  'Geografi',
  'Historia',
  'Fysik',
  'Kemi',
  'Matematik',
  'Svenska',
  'Engelska',
  'Samhällskunskap',
  'Bild',
  'Teknik',
  'Skolan',
  'Åk 7',
  'Åk 8',
  'Åk 9'
];

const state = {
  view: 'home', // 'home' | 'editor'
  project: null,
  mode: 'edit', // 'edit' | 'present'
  isSharedView: false,
  selectedHotspotId: null,
  visitedIds: new Set(),
  modalIndex: -1,
  saveTimer: null,
  zoom: 1,
  panX: 0,
  panY: 0,
  suppressNextStageClick: false,
  user: null, // { uid, email, label } | null
  libraryTab: 'mine', // 'mine' | 'colleagues'
  cloudProjects: [],
  afterLoginAction: null,
  selectedTagsByTab: {
    mine: new Set(),
    colleagues: new Set()
  },
  knownTags: [...DEFAULT_TAG_SUGGESTIONS]
};

// DOM-referenser
const $ = (id) => document.getElementById(id);

const els = {
  app: $('app'),
  btnGoHome: $('btnGoHome'),
  homeView: $('homeView'),
  homeGuest: $('homeGuest'),
  homeDashboard: $('homeDashboard'),
  homeLoginForm: $('homeLoginForm'),
  homeLoginUser: $('homeLoginUser'),
  homeLoginPass: $('homeLoginPass'),
  homeLoginError: $('homeLoginError'),
  btnHomeLoginSubmit: $('btnHomeLoginSubmit'),
  dashboardTitle: $('dashboardTitle'),
  dashboardSubtitle: $('dashboardSubtitle'),
  btnHomeNewProject: $('btnHomeNewProject'),
  btnHomeNewDemo: $('btnHomeNewDemo'),
  homeTabMine: $('homeTabMine'),
  homeTabColleagues: $('homeTabColleagues'),
  homeSearchInput: $('homeSearchInput'),
  homeSortSelect: $('homeSortSelect'),
  btnHomeRefresh: $('btnHomeRefresh'),
  homeTagFilterBar: $('homeTagFilterBar'),
  homeProjectsGrid: $('homeProjectsGrid'),

  projectTitleInput: $('projectTitleInput'),
  projectTagChips: $('projectTagChips'),
  projectTagInput: $('projectTagInput'),
  btnAddProjectTag: $('btnAddProjectTag'),
  tagSuggestions: $('tagSuggestions'),
  projectDescInput: $('projectDescInput'),
  saveIndicator: $('saveIndicator'),
  btnModeEdit: $('btnModeEdit'),
  btnModePresent: $('btnModePresent'),
  btnProjects: $('btnProjects'),
  btnAuth: $('btnAuth'),
  authDot: $('authDot'),
  authBtnLabel: $('authBtnLabel'),
  btnExportMenu: $('btnExportMenu'),
  exportDropdown: $('exportDropdown'),
  btnDownloadHtml: $('btnDownloadHtml'),
  btnDownloadJson: $('btnDownloadJson'),
  btnImportJson: $('btnImportJson'),
  btnPublish: $('btnPublish'),

  stageToolbar: $('stageToolbar'),
  chkShowLabels: $('chkShowLabels'),
  btnChangeBg: $('btnChangeBg'),
  btnSidebarUploadBg: $('btnSidebarUploadBg'),
  sidebarBgBtnLabel: $('sidebarBgBtnLabel'),
  btnClearBg: $('btnClearBg'),
  btnToggleSidebarUrl: $('btnToggleSidebarUrl'),
  sidebarBgUrlForm: $('sidebarBgUrlForm'),
  sidebarBgUrlInput: $('sidebarBgUrlInput'),
  sizeMeterText: $('sizeMeterText'),
  sizeMeterBadge: $('sizeMeterBadge'),
  sizeBarFill: $('sizeBarFill'),
  canvasWrapper: $('canvasWrapper'),
  zoomControls: $('zoomControls'),
  btnZoomOut: $('btnZoomOut'),
  btnZoomReset: $('btnZoomReset'),
  btnZoomIn: $('btnZoomIn'),
  presentHeader: $('presentHeader'),
  presentTitle: $('presentTitle'),
  presentDescription: $('presentDescription'),
  progressPill: $('progressPill'),
  progressText: $('progressText'),
  presentFooter: $('presentFooter'),
  presentCounter: $('presentCounter'),
  btnPrevHotspot: $('btnPrevHotspot'),
  btnNextHotspot: $('btnNextHotspot'),

  emptyStage: $('emptyStage'),
  dropzone: $('dropzone'),
  btnUploadBg: $('btnUploadBg'),
  btnLoadDemo: $('btnLoadDemo'),
  bgUrlForm: $('bgUrlForm'),
  bgUrlInput: $('bgUrlInput'),
  imageStage: $('imageStage'),
  imageFrame: $('imageFrame'),
  stageImage: $('stageImage'),
  hotspotsLayer: $('hotspotsLayer'),

  hotspotCount: $('hotspotCount'),
  btnAddCenterHotspot: $('btnAddCenterHotspot'),
  hotspotList: $('hotspotList'),
  hotspotListEmpty: $('hotspotListEmpty'),
  hotspotEditor: $('hotspotEditor'),
  btnMoveUp: $('btnMoveUp'),
  btnMoveDown: $('btnMoveDown'),
  btnDeleteHotspot: $('btnDeleteHotspot'),
  hsTitle: $('hsTitle'),
  hsBody: $('hsBody'),
  hsMarkerType: $('hsMarkerType'),
  hsIconField: $('hsIconField'),
  iconPicker: $('iconPicker'),
  colorPicker: $('colorPicker'),
  hsPulse: $('hsPulse'),
  extraMediaDetails: $('extraMediaDetails'),
  btnUploadHsImage: $('btnUploadHsImage'),
  btnRemoveHsImage: $('btnRemoveHsImage'),
  btnToggleHsImageUrl: $('btnToggleHsImageUrl'),
  hsImageUrlForm: $('hsImageUrlForm'),
  hsImageUrlInput: $('hsImageUrlInput'),
  hsImagePreviewWrap: $('hsImagePreviewWrap'),
  hsImagePreview: $('hsImagePreview'),
  hsImageKindTag: $('hsImageKindTag'),
  hsYoutube: $('hsYoutube'),
  hsLinkUrl: $('hsLinkUrl'),
  hsLinkLabel: $('hsLinkLabel'),

  lightboxBackdrop: $('lightboxBackdrop'),
  lightboxImage: $('lightboxImage'),
  btnCloseLightbox: $('btnCloseLightbox'),

  infoModalBackdrop: $('infoModalBackdrop'),
  infoModalBadge: $('infoModalBadge'),
  infoModalTitle: $('infoModalTitle'),
  infoModalImage: $('infoModalImage'),
  infoModalVideo: $('infoModalVideo'),
  infoModalText: $('infoModalText'),
  infoModalLink: $('infoModalLink'),
  infoModalStep: $('infoModalStep'),
  btnCloseInfoModal: $('btnCloseInfoModal'),
  btnModalPrev: $('btnModalPrev'),
  btnModalNext: $('btnModalNext'),

  projectsModalBackdrop: $('projectsModalBackdrop'),
  btnCloseProjects: $('btnCloseProjects'),
  tabMyMaterial: $('tabMyMaterial'),
  tabColleaguesMaterial: $('tabColleaguesMaterial'),
  myMaterialToolbar: $('myMaterialToolbar'),
  myMaterialAuthHint: $('myMaterialAuthHint'),
  colleagueSearchInput: $('colleagueSearchInput'),
  modalSortSelect: $('modalSortSelect'),
  btnRefreshColleagues: $('btnRefreshColleagues'),
  modalTagFilterBar: $('modalTagFilterBar'),
  btnNewProject: $('btnNewProject'),
  btnNewDemo: $('btnNewDemo'),
  projectsGrid: $('projectsGrid'),

  authModalBackdrop: $('authModalBackdrop'),
  btnCloseAuth: $('btnCloseAuth'),
  authModalBody: $('authModalBody'),

  publishModalBackdrop: $('publishModalBackdrop'),
  btnClosePublish: $('btnClosePublish'),
  publishModalBody: $('publishModalBody'),

  fileBgInput: $('fileBgInput'),
  fileHsImageInput: $('fileHsImageInput'),
  fileJsonInput: $('fileJsonInput'),
  toast: $('toast')
};

/* ---------- Init ---------- */

async function init() {
  buildColorAndIconPickers();
  bindEvents();

  // Kolla om användaren öppnade en publicerad elevlänk (?id=...)
  const sharedId = new URLSearchParams(window.location.search).get('id');
  if (sharedId) {
    state.isSharedView = true;
    setView('editor');
    await loadSharedStudentView(sharedId);
    return;
  }

  // Starta på den rena startsidan
  setView('home');

  // Auto-reparera eventuell gammal demo-SVG i bakgrunden
  const saved = await getAllProjects();
  for (const item of saved) {
    if (
      item.backgroundImage &&
      item.backgroundImage.startsWith('data:image/svg+xml') &&
      item.backgroundImage.includes('M%C3%A4nniskans') &&
      !item.backgroundImage.includes('width%3D%22960%22')
    ) {
      item.backgroundImage = DEMO_EYE_IMAGE_URL;
      await saveProjectLocal(item);
    }
  }

  if (isCloudConfigured()) {
    subscribeAuthState(async (user) => {
      state.user = user;
      updateAuthUi();
      if (state.isSharedView) return;

      if (!user) {
        // Utloggad: lås tillbaka till inloggningssidan och rensa molnlistan
        state.cloudProjects = [];
        els.projectsModalBackdrop.classList.add('hidden');
        els.publishModalBackdrop.classList.add('hidden');
        setView('home');
        return;
      }

      if (state.view === 'home') {
        await refreshCloudProjects();
        await renderHomeView();
      }
    }).catch((err) => {
      console.warn('Kunde inte starta Firebase Auth-lyssnare:', err);
    });
  }

  await renderHomeView();
}

function setView(view) {
  // Tillåt aldrig redigerarvyn för utloggade (utom via delad ?id=-länk)
  if (view === 'editor' && !state.isSharedView && !state.user) {
    view = 'home';
  }
  state.view = view;
  const isHome = view === 'home';
  els.app.classList.toggle('view-home', isHome);
  els.app.classList.toggle('view-editor', !isHome);
  if (isHome) {
    closeInfoModal();
    renderHomeView();
  }
}

async function renderHomeView() {
  if (state.view !== 'home') return;

  const isLoggedIn = Boolean(state.user);
  els.homeGuest.classList.toggle('hidden', isLoggedIn);
  els.homeDashboard.classList.toggle('hidden', !isLoggedIn);
  els.btnAuth.classList.toggle('hidden', !isLoggedIn);
  if (!isLoggedIn) return;

  els.dashboardTitle.textContent = `Välkommen, ${state.user.label}!`;
  els.dashboardSubtitle.textContent =
    'Här hittar du dina egna interaktiva bilder och material som dina kollegor valt att dela.';

  const isMine = state.libraryTab === 'mine';
  els.homeTabMine.classList.toggle('active', isMine);
  els.homeTabMine.setAttribute('aria-selected', String(isMine));
  els.homeTabColleagues.classList.toggle('active', !isMine);
  els.homeTabColleagues.setAttribute('aria-selected', String(!isMine));
  els.btnHomeRefresh.classList.toggle('hidden', isMine);

  if (isMine) {
    await renderMyMaterialInto({
      container: els.homeProjectsGrid,
      searchEl: els.homeSearchInput,
      sortEl: els.homeSortSelect,
      tagBarEl: els.homeTagFilterBar
    });
  } else {
    renderColleaguesMaterialInto({
      container: els.homeProjectsGrid,
      searchEl: els.homeSearchInput,
      sortEl: els.homeSortSelect,
      tagBarEl: els.homeTagFilterBar
    });
  }
}

async function loadSharedStudentView(shareId) {
  state.isSharedView = true;
  state.mode = 'present';
  els.app.classList.add('mode-present', 'shared-student-view');

  if (!isCloudConfigured()) {
    showToast('Molndelning (Firebase) är inte inkopplat i den här versionen ännu.');
    state.isSharedView = false;
    els.app.classList.remove('shared-student-view');
    setMode('edit');
    const demo = createDemoProject();
    loadProjectIntoState(demo);
    return;
  }

  try {
    const project = await fetchPublishedProject(shareId);
    if (!project) {
      els.emptyStage.innerHTML =
        '<div class="dropzone"><h2>Bilden hittades inte</h2><p>Länken kan vara felaktig eller så har läraren avpublicerat bilden.</p></div>';
      els.emptyStage.classList.remove('hidden');
      return;
    }
    loadProjectIntoState(project);
    setMode('present');
  } catch (err) {
    console.error(err);
    els.emptyStage.innerHTML =
      '<div class="dropzone"><h2>Kunde inte ladda bilden</h2><p>Kontrollera internetanslutningen och ladda om sidan.</p></div>';
    els.emptyStage.classList.remove('hidden');
  }
}

function createEmptyProject() {
  const now = new Date().toISOString();
  return {
    id: generateId('proj'),
    title: 'Ny interaktiv bild',
    subject: '',
    tags: [],
    description: '',
    backgroundImage: '',
    showLabels: false,
    sharedWithColleagues: true,
    hotspots: [],
    createdAt: now,
    updatedAt: now
  };
}

function getProjectTags(project) {
  if (!project) return [];
  if (Array.isArray(project.tags) && project.tags.length > 0) {
    return project.tags.map((t) => String(t).trim()).filter(Boolean);
  }
  if (project.subject && String(project.subject).trim()) {
    return [String(project.subject).trim()];
  }
  return [];
}

function normalizeTagLabel(raw) {
  const cleaned = String(raw || '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!cleaned) return '';

  // Återanvänd exakt stavning/versaler om taggen redan finns i biblioteket
  const lower = cleaned.toLowerCase();
  const existing = state.knownTags.find((t) => t.toLowerCase() === lower);
  if (existing) return existing;

  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

async function refreshKnownTagSuggestions() {
  const local = await getAllProjects();
  const map = new Map();

  DEFAULT_TAG_SUGGESTIONS.forEach((t) => map.set(t.toLowerCase(), t));
  [...local, ...state.cloudProjects].forEach((p) => {
    getProjectTags(p).forEach((t) => {
      const key = t.toLowerCase();
      if (!map.has(key)) map.set(key, t);
    });
  });

  state.knownTags = Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'sv'));

  if (els.tagSuggestions) {
    els.tagSuggestions.innerHTML = '';
    state.knownTags.forEach((tag) => {
      const opt = document.createElement('option');
      opt.value = tag;
      els.tagSuggestions.appendChild(opt);
    });
  }
}

function renderProjectTagChips() {
  if (!els.projectTagChips || !state.project) return;
  const tags = getProjectTags(state.project);
  els.projectTagChips.innerHTML = '';

  tags.forEach((tag) => {
    const chip = document.createElement('span');
    chip.className = 'tag-chip';

    const text = document.createElement('span');
    text.textContent = tag;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tag-chip-remove';
    btn.title = `Ta bort taggen ${tag}`;
    btn.setAttribute('aria-label', `Ta bort ${tag}`);
    btn.textContent = '×';
    btn.addEventListener('click', () => {
      const next = getProjectTags(state.project).filter(
        (t) => t.toLowerCase() !== tag.toLowerCase()
      );
      state.project.tags = next;
      state.project.subject = next[0] || '';
      scheduleSave();
      renderProjectTagChips();
    });

    chip.append(text, btn);
    els.projectTagChips.appendChild(chip);
  });
}

function addTagsFromInput(rawInput) {
  if (!state.project) return;
  const parts = String(rawInput || '')
    .split(',')
    .map((part) => normalizeTagLabel(part))
    .filter(Boolean);

  if (!parts.length) return;

  const current = getProjectTags(state.project);
  const existingKeys = new Set(current.map((t) => t.toLowerCase()));
  let changed = false;

  parts.forEach((tag) => {
    const key = tag.toLowerCase();
    if (!existingKeys.has(key)) {
      current.push(tag);
      existingKeys.add(key);
      changed = true;
    }
  });

  if (changed) {
    state.project.tags = current;
    state.project.subject = current[0] || '';
    scheduleSave();
    renderProjectTagChips();
    refreshKnownTagSuggestions();
  }
}

function loadProjectIntoState(project) {
  const tags = getProjectTags(project);
  state.project = {
    ...createEmptyProject(),
    ...project,
    tags,
    subject: tags[0] || '',
    hotspots: Array.isArray(project.hotspots) ? project.hotspots : []
  };
  state.selectedHotspotId = state.project.hotspots[0]?.id || null;
  state.visitedIds.clear();
  state.modalIndex = -1;

  els.projectTitleInput.value = state.project.title || '';
  els.projectTagInput.value = '';
  els.projectDescInput.value = state.project.description || '';
  els.chkShowLabels.checked = Boolean(state.project.showLabels);

  renderProjectTagChips();
  refreshKnownTagSuggestions();
  resetZoom();
  setMode(state.isSharedView ? 'present' : state.mode);
  renderAll();
}

function updateAuthUi() {
  if (!els.authDot || !els.authBtnLabel) return;
  if (state.user) {
    els.authDot.classList.add('online');
    els.authBtnLabel.textContent = state.user.label;
    els.btnAuth.title = `Inloggad som ${state.user.label} – klicka för att byta konto eller logga ut`;
  } else {
    els.authDot.classList.remove('online');
    els.authBtnLabel.textContent = 'Logga in';
    els.btnAuth.title = 'Logga in med ditt anonyma lärarkonto';
  }
}

/* ---------- Saving ---------- */

function scheduleSave() {
  if (state.isSharedView || !state.project) return;
  els.saveIndicator.textContent = 'Sparar...';
  clearTimeout(state.saveTimer);
  state.saveTimer = setTimeout(async () => {
    try {
      await saveProjectLocal(state.project);
      els.saveIndicator.textContent = 'Sparat lokalt';
    } catch (err) {
      console.error(err);
      els.saveIndicator.textContent = 'Kunde inte spara';
    }
  }, 300);
}

/* ---------- Mode ---------- */

function setMode(mode) {
  state.mode = mode;
  const isEdit = mode === 'edit';

  els.app.classList.toggle('mode-edit', isEdit);
  els.app.classList.toggle('mode-present', !isEdit);

  els.btnModeEdit.classList.toggle('active', isEdit);
  els.btnModeEdit.setAttribute('aria-selected', String(isEdit));
  els.btnModePresent.classList.toggle('active', !isEdit);
  els.btnModePresent.setAttribute('aria-selected', String(!isEdit));

  els.presentHeader.classList.toggle('hidden', isEdit || !state.project?.backgroundImage);
  els.presentFooter.classList.toggle(
    'hidden',
    isEdit || !state.project?.backgroundImage || !state.project?.hotspots.length
  );

  if (!isEdit) {
    closeInfoModal();
  }
  renderAll();
}

/* ---------- Rendering ---------- */

function renderAll() {
  renderStage();
  renderHotspotList();
  renderInspectorEditor();
  renderPresentMeta();
  updateSizeMeter();
}

function updateSizeMeter() {
  if (!state.project || !els.sizeMeterText) return;
  const kb = estimateProjectSizeKB(state.project);
  const pct = Math.min(100, Math.round((kb / CLOUD_LIMIT_KB) * 100));

  els.sizeMeterText.textContent = `Storlek: ${kb} KB / ${CLOUD_LIMIT_KB} KB`;
  els.sizeBarFill.style.width = `${pct}%`;

  els.sizeBarFill.classList.remove('warn', 'over');
  els.sizeMeterBadge.classList.remove('ok', 'warn', 'over');

  if (kb > CLOUD_LIMIT_KB) {
    els.sizeBarFill.classList.add('over');
    els.sizeMeterBadge.classList.add('over');
    els.sizeMeterBadge.textContent = 'Över molngräns';
  } else if (kb > 720) {
    els.sizeBarFill.classList.add('warn');
    els.sizeMeterBadge.classList.add('warn');
    els.sizeMeterBadge.textContent = 'Börjar bli fullt';
  } else {
    els.sizeMeterBadge.classList.add('ok');
    els.sizeMeterBadge.textContent = 'Redo för molnet';
  }
}

/* ---------- Zoom & Pan ---------- */

function applyZoomTransform() {
  const z = state.zoom;
  if (z <= 1.001) {
    state.zoom = 1;
    state.panX = 0;
    state.panY = 0;
  }

  // Håll punkterna lagom stora när man zoomar in (krymper mjukt relativt bilden)
  const pinScale = round3(1 / Math.pow(state.zoom, 0.72));

  els.imageFrame.style.setProperty('--zoom', String(state.zoom));
  els.imageFrame.style.setProperty('--pan-x', `${Math.round(state.panX)}px`);
  els.imageFrame.style.setProperty('--pan-y', `${Math.round(state.panY)}px`);
  els.imageFrame.style.setProperty('--pin-scale', String(pinScale));

  els.btnZoomReset.textContent = `${Math.round(state.zoom * 100)}%`;
  els.btnZoomOut.disabled = state.zoom <= 1;
  els.btnZoomIn.disabled = state.zoom >= 4;
  els.canvasWrapper.classList.toggle('can-pan', state.zoom > 1);
}

function setZoom(nextZoom) {
  const clamped = round3(clamp(nextZoom, 1, 4));
  if (clamped === 1) {
    state.zoom = 1;
    state.panX = 0;
    state.panY = 0;
  } else {
    const ratio = clamped / state.zoom;
    state.zoom = clamped;
    state.panX *= ratio;
    state.panY *= ratio;
  }
  applyZoomTransform();
}

function resetZoom() {
  state.zoom = 1;
  state.panX = 0;
  state.panY = 0;
  applyZoomTransform();
}

function getPinContent(hs, index) {
  if (hs.markerType === 'icon') return hs.icon || 'i';
  if (hs.markerType === 'plus') return '+';
  return String(index + 1);
}

function renderStage() {
  const hasBg = Boolean(state.project?.backgroundImage);
  els.emptyStage.classList.toggle('hidden', hasBg);
  els.imageStage.classList.toggle('hidden', !hasBg);
  els.zoomControls.classList.toggle('hidden', !hasBg);
  els.canvasWrapper.classList.toggle('empty-mode', !hasBg);
  els.btnChangeBg.classList.toggle('hidden', !hasBg);
  els.btnClearBg.classList.toggle('hidden', !hasBg);
  els.sidebarBgBtnLabel.textContent = hasBg ? 'Byt bakgrundsbild' : 'Välj bild från datorn';
  els.btnAddCenterHotspot.disabled = !hasBg;

  if (!hasBg) return;

  applyZoomTransform();

  if (els.stageImage.getAttribute('src') !== state.project.backgroundImage) {
    els.stageImage.src = state.project.backgroundImage;
  }

  els.hotspotsLayer.innerHTML = '';

  state.project.hotspots.forEach((hs, idx) => {
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'hotspot-pin';
    if (hs.pulse !== false) pin.classList.add('pulse');
    if (state.mode === 'edit' && hs.id === state.selectedHotspotId) {
      pin.classList.add('selected');
    }
    if (state.mode === 'present' && state.visitedIds.has(hs.id)) {
      pin.classList.add('visited');
    }

    pin.style.left = `${hs.x}%`;
    pin.style.top = `${hs.y}%`;
    pin.style.setProperty('--pin-color', hs.color || '#2563eb');
    pin.dataset.id = hs.id;
    pin.textContent = getPinContent(hs, idx);
    pin.title = hs.title || `Punkt ${idx + 1}`;
    pin.setAttribute('aria-label', hs.title || `Punkt ${idx + 1}`);

    if (state.project.showLabels && hs.title) {
      const tag = document.createElement('span');
      tag.className = 'hotspot-label-tag';
      tag.textContent = hs.title;
      pin.appendChild(tag);
    }

    setupPinInteraction(pin, hs, idx);
    els.hotspotsLayer.appendChild(pin);
  });
}

function setupPinInteraction(pin, hs, idx) {
  if (state.mode === 'present') {
    pin.addEventListener('click', (e) => {
      e.stopPropagation();
      openInfoModal(idx);
    });
    return;
  }

  // Redigeringsläge: klick väljer, dubbelklick förhandsvisar, dra flyttar!
  let startX = 0;
  let startY = 0;
  let moved = false;

  pin.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    pin.setPointerCapture(e.pointerId);
    startX = e.clientX;
    startY = e.clientY;
    moved = false;

    const onMove = (ev) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved && Math.hypot(dx, dy) > 4) {
        moved = true;
        pin.classList.add('dragging');
      }
      if (!moved) return;

      const rect = els.stageImage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const xPct = clamp(((ev.clientX - rect.left) / rect.width) * 100, 1, 99);
      const yPct = clamp(((ev.clientY - rect.top) / rect.height) * 100, 1, 99);

      hs.x = round1(xPct);
      hs.y = round1(yPct);
      pin.style.left = `${hs.x}%`;
      pin.style.top = `${hs.y}%`;
    };

    const onUp = (ev) => {
      pin.releasePointerCapture(ev.pointerId);
      pin.removeEventListener('pointermove', onMove);
      pin.removeEventListener('pointerup', onUp);
      pin.removeEventListener('pointercancel', onUp);
      pin.classList.remove('dragging');

      state.selectedHotspotId = hs.id;
      if (moved) {
        scheduleSave();
      }
      renderAll();
    };

    pin.addEventListener('pointermove', onMove);
    pin.addEventListener('pointerup', onUp);
    pin.addEventListener('pointercancel', onUp);
  });

  pin.addEventListener('dblclick', (e) => {
    e.stopPropagation();
    openInfoModal(idx);
  });
}

function renderHotspotList() {
  const list = state.project?.hotspots || [];
  els.hotspotCount.textContent = String(list.length);
  els.hotspotListEmpty.classList.toggle('hidden', list.length > 0);
  els.hotspotList.innerHTML = '';

  list.forEach((hs, idx) => {
    const li = document.createElement('li');
    li.className = 'hotspot-list-item';
    if (hs.id === state.selectedHotspotId) li.classList.add('active');

    const dot = document.createElement('span');
    dot.className = 'list-dot';
    dot.style.background = hs.color || '#2563eb';
    dot.textContent = getPinContent(hs, idx);

    const title = document.createElement('span');
    title.className = 'list-title';
    title.textContent = hs.title || `Punkt ${idx + 1}`;

    li.append(dot, title);
    li.addEventListener('click', () => {
      state.selectedHotspotId = hs.id;
      renderAll();
    });

    els.hotspotList.appendChild(li);
  });
}

function renderInspectorEditor() {
  const hs = getSelectedHotspot();
  els.hotspotEditor.classList.toggle('hidden', !hs);
  if (!hs) return;

  const idx = state.project.hotspots.findIndex((item) => item.id === hs.id);
  els.btnMoveUp.disabled = idx <= 0;
  els.btnMoveDown.disabled = idx >= state.project.hotspots.length - 1;

  if (document.activeElement !== els.hsTitle) els.hsTitle.value = hs.title || '';
  if (document.activeElement !== els.hsBody) els.hsBody.value = hs.body || '';
  els.hsMarkerType.value = hs.markerType || 'number';
  els.hsIconField.classList.toggle('hidden', hs.markerType !== 'icon');
  els.hsPulse.checked = hs.pulse !== false;

  // Uppdatera valda färger & ikoner
  els.colorPicker.querySelectorAll('.color-swatch').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.color === (hs.color || '#2563eb'));
  });
  const customInput = els.colorPicker.querySelector('.color-custom-input');
  if (customInput) customInput.value = hs.color || '#2563eb';

  els.iconPicker.querySelectorAll('.icon-choice').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.icon === (hs.icon || 'i'));
  });

  // Extra bild i punkten
  const hasImg = Boolean(hs.image);
  els.hsImagePreviewWrap.classList.toggle('hidden', !hasImg);
  els.btnRemoveHsImage.classList.toggle('hidden', !hasImg);
  if (hasImg) {
    els.hsImagePreview.src = hs.image;
    const isUrl = /^https?:\/\//i.test(hs.image);
    els.hsImageKindTag.textContent = isUrl ? 'Bildlänk (0 KB)' : 'Inbäddad bild';
  }

  if (document.activeElement !== els.hsYoutube) els.hsYoutube.value = hs.youtubeUrl || '';
  if (document.activeElement !== els.hsLinkUrl) els.hsLinkUrl.value = hs.linkUrl || '';
  if (document.activeElement !== els.hsLinkLabel) els.hsLinkLabel.value = hs.linkLabel || '';
}

function renderPresentMeta() {
  if (!state.project) return;
  const total = state.project.hotspots.length;
  const visited = state.visitedIds.size;

  els.presentTitle.textContent = state.project.title || 'Interaktiv bild';
  els.presentDescription.textContent = state.project.description || '';
  els.presentDescription.classList.toggle('hidden', !state.project.description);

  els.progressText.textContent = `${visited} av ${total} punkter utforskade`;
  els.progressPill.classList.toggle('done', total > 0 && visited >= total);
  els.progressPill.classList.toggle('hidden', total === 0);

  els.presentFooter.classList.toggle(
    'hidden',
    state.mode !== 'present' || !state.project.backgroundImage || total === 0
  );
}

/* ---------- Info Modal (Elevläge & förhandsvisning) ---------- */

function openInfoModal(index) {
  const list = state.project?.hotspots || [];
  if (!list.length) return;

  state.modalIndex = (index + list.length) % list.length;
  const hs = list[state.modalIndex];

  if (state.mode === 'present') {
    state.visitedIds.add(hs.id);
    renderStage();
    renderPresentMeta();
  }

  els.infoModalBadge.style.background = hs.color || '#2563eb';
  els.infoModalBadge.textContent = getPinContent(hs, state.modalIndex);
  els.infoModalTitle.textContent = hs.title || `Punkt ${state.modalIndex + 1}`;
  els.infoModalText.textContent = hs.body || 'Ingen text inlagd ännu.';

  if (hs.image) {
    els.infoModalImage.src = hs.image;
    els.infoModalImage.alt = hs.title || '';
    els.infoModalImage.classList.remove('hidden');
  } else {
    els.infoModalImage.classList.add('hidden');
  }

  const ytId = extractYoutubeId(hs.youtubeUrl || '');
  if (ytId) {
    els.infoModalVideo.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${ytId}" title="YouTube-video" allowfullscreen></iframe>`;
    els.infoModalVideo.classList.remove('hidden');
  } else {
    els.infoModalVideo.innerHTML = '';
    els.infoModalVideo.classList.add('hidden');
  }

  const cleanLink = sanitizeHttpUrl(hs.linkUrl || '');
  if (cleanLink) {
    els.infoModalLink.href = cleanLink;
    els.infoModalLink.textContent = `${hs.linkLabel || 'Öppna länk'} ↗`;
    els.infoModalLink.classList.remove('hidden');
  } else {
    els.infoModalLink.classList.add('hidden');
  }

  els.infoModalStep.textContent = `${state.modalIndex + 1} / ${list.length}`;
  els.presentCounter.textContent = `Punkt ${state.modalIndex + 1} av ${list.length}: ${hs.title || ''}`;
  els.btnModalPrev.style.visibility = list.length > 1 ? 'visible' : 'hidden';
  els.btnModalNext.style.visibility = list.length > 1 ? 'visible' : 'hidden';

  els.infoModalBackdrop.classList.remove('hidden');
}

function closeInfoModal() {
  els.infoModalBackdrop.classList.add('hidden');
  els.infoModalVideo.innerHTML = '';
}

/* ---------- Hotspot Actions ---------- */

function getSelectedHotspot() {
  if (!state.project || !state.selectedHotspotId) return null;
  return state.project.hotspots.find((h) => h.id === state.selectedHotspotId) || null;
}

function addHotspotAt(xPct, yPct) {
  if (!state.project?.backgroundImage) return;
  const nextNum = state.project.hotspots.length + 1;
  const prevColor = state.project.hotspots[state.project.hotspots.length - 1]?.color || '#2563eb';
  const prevType = state.project.hotspots[state.project.hotspots.length - 1]?.markerType || 'number';

  const hs = {
    id: generateId('hs'),
    x: round1(clamp(xPct, 1, 99)),
    y: round1(clamp(yPct, 1, 99)),
    title: `Punkt ${nextNum}`,
    body: '',
    color: prevColor,
    markerType: prevType,
    icon: 'i',
    pulse: true,
    image: '',
    youtubeUrl: '',
    linkUrl: '',
    linkLabel: ''
  };

  state.project.hotspots.push(hs);
  state.selectedHotspotId = hs.id;
  scheduleSave();
  renderAll();

  els.hsTitle.focus();
  els.hsTitle.select();
}

function deleteSelectedHotspot() {
  const hs = getSelectedHotspot();
  if (!hs) return;
  const idx = state.project.hotspots.findIndex((h) => h.id === hs.id);
  state.project.hotspots.splice(idx, 1);
  state.selectedHotspotId = state.project.hotspots[Math.max(0, idx - 1)]?.id || null;
  scheduleSave();
  renderAll();
  showToast('Punkten togs bort');
}

function moveSelectedHotspot(delta) {
  const idx = state.project.hotspots.findIndex((h) => h.id === state.selectedHotspotId);
  const nextIdx = idx + delta;
  if (idx < 0 || nextIdx < 0 || nextIdx >= state.project.hotspots.length) return;
  const [item] = state.project.hotspots.splice(idx, 1);
  state.project.hotspots.splice(nextIdx, 0, item);
  scheduleSave();
  renderAll();
}

/* ---------- Bibliotek (Mitt material & Kollegors material) ---------- */

async function openProjectsModal(defaultTab) {
  if (defaultTab) {
    state.libraryTab = defaultTab;
  }
  els.projectsModalBackdrop.classList.remove('hidden');
  updateLibraryTabsUi();

  // Ladda molnbilder i bakgrunden om Firebase är aktivt
  if (isCloudConfigured()) {
    await refreshCloudProjects();
  } else {
    await renderLibrary();
  }
}

function updateLibraryTabsUi() {
  const isMine = state.libraryTab === 'mine';
  els.tabMyMaterial.classList.toggle('active', isMine);
  els.tabMyMaterial.setAttribute('aria-selected', String(isMine));
  els.tabColleaguesMaterial.classList.toggle('active', !isMine);
  els.tabColleaguesMaterial.setAttribute('aria-selected', String(!isMine));

  els.myMaterialToolbar.classList.toggle('hidden', !isMine);
  els.btnRefreshColleagues.classList.toggle('hidden', isMine);
}

async function refreshCloudProjects() {
  if (!els.projectsModalBackdrop.classList.contains('hidden')) {
    els.projectsGrid.innerHTML = '<p class="muted-note">Hämtar delat material från molnet...</p>';
  }
  if (state.view === 'home' && !els.homeDashboard.classList.contains('hidden')) {
    els.homeProjectsGrid.innerHTML = '<p class="muted-note">Hämtar delat material från molnet...</p>';
  }
  try {
    state.cloudProjects = await fetchAllPublishedProjects();
    await refreshKnownTagSuggestions();
  } catch (err) {
    console.error(err);
    showToast('Kunde inte hämta molnbilder just nu.');
  }
  if (!els.projectsModalBackdrop.classList.contains('hidden')) {
    await renderLibrary();
  }
  if (state.view === 'home') {
    await renderHomeView();
  }
}

/**
 * Dynamisk AND-korsfiltrering, sortering och gråmarkering av okombinerbara taggar.
 * - Väljer man t.ex. "Biologi" visas bara bilder med Biologi.
 * - Andra taggar som finns på de bilderna (t.ex. "Människokroppen") förblir klickbara med live-antal.
 * - Taggar som ger 0 träffar i kombination (t.ex. "Flaggor") gråmarkeras och blir ej klickbara.
 */
function applyFiltersAndRenderTagBar({ projects, tabKey, searchEl, sortEl, tagBarEl, onChange }) {
  const selectedKeys = state.selectedTagsByTab[tabKey];
  const query = (searchEl?.value || '').trim().toLowerCase();
  const sortMode = sortEl?.value || 'updated';

  // Samla alla unika taggar som faktiskt finns på bilderna i den här fliken
  const tagMap = new Map();
  projects.forEach((p) => {
    getProjectTags(p).forEach((t) => {
      const key = t.toLowerCase();
      if (!tagMap.has(key)) tagMap.set(key, t);
    });
  });

  // Rensa bort eventuella valda taggar som inte längre finns i listan
  for (const key of Array.from(selectedKeys)) {
    if (!tagMap.has(key)) selectedKeys.delete(key);
  }

  // 1. Filtrera först på fritextsökning (titel, beskrivning, lärare, taggar)
  const searchMatched = query
    ? projects.filter((p) => {
        const tagStr = getProjectTags(p).join(' ');
        const hay = `${p.title || ''} ${p.description || ''} ${tagStr} ${p.ownerLabel || ''}`.toLowerCase();
        return hay.includes(query);
      })
    : [...projects];

  // 2. Filtrera med AND-logik på ALLA valda taggar
  const filtered = searchMatched.filter((p) => {
    if (selectedKeys.size === 0) return true;
    const pKeys = new Set(getProjectTags(p).map((t) => t.toLowerCase()));
    for (const reqKey of selectedKeys) {
      if (!pKeys.has(reqKey)) return false;
    }
    return true;
  });

  // 3. Sortera resultatet
  filtered.sort((a, b) => {
    if (sortMode === 'title') {
      return (a.title || '').localeCompare(b.title || '', 'sv');
    }
    if (sortMode === 'hotspots') {
      return (b.hotspots?.length || 0) - (a.hotspots?.length || 0);
    }
    return (b.updatedAt || '').localeCompare(a.updatedAt || '');
  });

  // 4. Rendera tagg-filterraden
  if (tagBarEl) {
    const allTagEntries = Array.from(tagMap.entries()).sort((a, b) =>
      a[1].localeCompare(b[1], 'sv')
    );

    if (allTagEntries.length === 0) {
      tagBarEl.classList.add('hidden');
      tagBarEl.innerHTML = '';
    } else {
      tagBarEl.classList.remove('hidden');
      tagBarEl.innerHTML = '';

      const labelEl = document.createElement('span');
      labelEl.className = 'tag-filter-label';
      labelEl.textContent = 'Taggar:';
      tagBarEl.appendChild(labelEl);

      allTagEntries.forEach(([key, displayLabel]) => {
        const isSelected = selectedKeys.has(key);

        // Räkna hur många av de nuvarande träffarna som OCKSÅ har den här taggen
        let count = 0;
        filtered.forEach((p) => {
          const pKeys = getProjectTags(p).map((t) => t.toLowerCase());
          if (pKeys.includes(key)) count++;
        });

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tag-filter-btn';

        if (isSelected) {
          btn.classList.add('active');
          btn.title = `Klicka för att ta bort filtret "${displayLabel}"`;
        } else if (count === 0) {
          btn.classList.add('unavailable');
          btn.disabled = true;
          btn.title = `Inga av de visade bilderna har taggen "${displayLabel}"`;
        } else {
          btn.title = `Filtrera på "${displayLabel}" (${count} träffar)`;
        }

        const nameSpan = document.createElement('span');
        nameSpan.textContent = isSelected ? `${displayLabel} ×` : displayLabel;

        const countSpan = document.createElement('span');
        countSpan.className = 'tag-count';
        countSpan.textContent = String(count);

        btn.append(nameSpan, countSpan);

        if (!btn.disabled) {
          btn.addEventListener('click', () => {
            if (isSelected) selectedKeys.delete(key);
            else selectedKeys.add(key);
            onChange();
          });
        }

        tagBarEl.appendChild(btn);
      });

      if (selectedKeys.size > 0 || query) {
        const clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.className = 'tag-filter-clear';
        clearBtn.textContent = 'Rensa filter';
        clearBtn.addEventListener('click', () => {
          selectedKeys.clear();
          if (searchEl) searchEl.value = '';
          onChange();
        });
        tagBarEl.appendChild(clearBtn);

        const summary = document.createElement('div');
        summary.className = 'tag-filter-summary';
        summary.textContent = `Visar ${filtered.length} av ${projects.length} bilder`;
        tagBarEl.appendChild(summary);
      }
    }
  }

  return {
    filtered,
    total: projects.length,
    hasFilter: selectedKeys.size > 0 || Boolean(query)
  };
}

async function renderLibrary() {
  updateLibraryTabsUi();
  if (state.libraryTab === 'mine') {
    await renderMyMaterialInto({
      container: els.projectsGrid,
      searchEl: els.colleagueSearchInput,
      sortEl: els.modalSortSelect,
      tagBarEl: els.modalTagFilterBar
    });
  } else {
    renderColleaguesMaterialInto({
      container: els.projectsGrid,
      searchEl: els.colleagueSearchInput,
      sortEl: els.modalSortSelect,
      tagBarEl: els.modalTagFilterBar
    });
  }
}

async function renderMyMaterialInto({ container, searchEl, sortEl, tagBarEl }) {
  const localProjects = await getAllProjects();

  // Lägg även till bilder som inloggad lärare publicerat från t.ex. en annan dator (jobbet/hemma!)
  const merged = [...localProjects];
  if (state.user) {
    els.myMaterialAuthHint.textContent = `Inloggad som ${state.user.label}`;
    const localPubIds = new Set(localProjects.map((p) => p.publishedId).filter(Boolean));
    state.cloudProjects
      .filter((p) => p.ownerUid === state.user.uid && !localPubIds.has(p.publishedId))
      .forEach((cloudProj) => merged.push({ ...cloudProj, _cloudOnly: true }));
  } else {
    els.myMaterialAuthHint.textContent = 'Logga in för att synka dina publicerade bilder mellan datorer';
  }

  const reRender = () => renderMyMaterialInto({ container, searchEl, sortEl, tagBarEl });
  const { filtered, hasFilter } = applyFiltersAndRenderTagBar({
    projects: merged,
    tabKey: 'mine',
    searchEl,
    sortEl,
    tagBarEl,
    onChange: reRender
  });

  container.innerHTML = '';

  if (!filtered.length) {
    container.innerHTML = hasFilter
      ? '<p class="muted-note">Inga av dina bilder matchade filtret. Klicka på <strong>Rensa filter</strong> för att se alla.</p>'
      : '<p class="muted-note">Inga sparade bilder ännu. Klicka <strong>+ Skapa ny bild</strong> för att börja!</p>';
    return;
  }

  filtered.forEach((proj) => {
    const card = document.createElement('div');
    card.className = 'project-card';
    if (state.view === 'editor' && state.project && (proj.id === state.project.id || (proj.publishedId && proj.publishedId === state.project.publishedId))) {
      card.classList.add('current');
    }

    const openProject = async () => {
      const toLoad = proj._cloudOnly ? { ...proj, _cloudOnly: undefined } : proj;
      if (proj._cloudOnly) {
        await saveProjectLocal(toLoad);
      } else {
        setActiveProjectId(toLoad.id);
      }
      loadProjectIntoState(toLoad);
      setView('editor');
      setMode('edit');
      els.projectsModalBackdrop.classList.add('hidden');
    };

    const thumb = document.createElement('div');
    thumb.className = 'project-card-thumb';
    if (proj.backgroundImage) {
      const img = document.createElement('img');
      img.src = proj.backgroundImage;
      img.alt = proj.title || '';
      thumb.appendChild(img);
    } else {
      thumb.innerHTML = '<span class="muted-small">Ingen bild ännu</span>';
    }
    thumb.addEventListener('click', openProject);

    const body = document.createElement('div');
    body.className = 'project-card-body';

    const info = document.createElement('div');
    info.className = 'project-card-info';
    const titleDiv = document.createElement('div');
    titleDiv.className = 'project-card-title';
    titleDiv.textContent = proj.title || 'Namnlös bild';

    const metaDiv = document.createElement('div');
    metaDiv.className = 'project-card-meta';
    metaDiv.textContent = `${(proj.hotspots || []).length} punkter`;

    const badges = document.createElement('div');
    badges.className = 'project-card-badges';
    const statusBadge = document.createElement('span');
    statusBadge.className = proj.publishedId ? 'card-badge published' : 'card-badge';
    if (proj.publishedId) {
      statusBadge.textContent =
        proj.sharedWithColleagues === false ? '🔒 Endast via länk' : '🌐 Publicerad';
    } else {
      statusBadge.textContent = 'Lokalt utkast';
    }
    badges.appendChild(statusBadge);

    getProjectTags(proj).forEach((tag) => {
      const tagBadge = document.createElement('span');
      tagBadge.className = 'card-badge subject';
      tagBadge.textContent = tag;
      badges.appendChild(tagBadge);
    });

    info.append(titleDiv, metaDiv, badges);
    info.addEventListener('click', openProject);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'icon-btn danger';
    delBtn.title = 'Ta bort bild';
    delBtn.textContent = '🗑';
    delBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const msg = proj.publishedId
        ? `Vill du ta bort "${proj.title || 'bilden'}"? (Den tas även bort från molnet om du äger den.)`
        : `Vill du ta bort "${proj.title || 'projektet'}" från den här datorn?`;
      if (!confirm(msg)) return;

      if (proj.publishedId && state.user && proj.ownerUid === state.user.uid) {
        try {
          await deletePublishedProject(proj.publishedId);
          state.cloudProjects = state.cloudProjects.filter((c) => c.publishedId !== proj.publishedId);
        } catch (err) {
          showToast(err.message);
        }
      }
      if (!proj._cloudOnly) {
        await deleteProjectLocal(proj.id);
      }
      if (state.project?.id === proj.id) {
        const rest = await getAllProjects();
        if (rest[0]) loadProjectIntoState(rest[0]);
        else state.project = null;
      }
      await refreshKnownTagSuggestions();
      if (!els.projectsModalBackdrop.classList.contains('hidden')) await renderLibrary();
      if (state.view === 'home') await renderHomeView();
      showToast('Bilden togs bort.');
    });

    body.append(info, delBtn);

    const actions = document.createElement('div');
    actions.className = 'project-card-actions';

    const btnOpen = document.createElement('button');
    btnOpen.type = 'button';
    btnOpen.className = 'btn btn-secondary btn-xs';
    btnOpen.textContent = 'Redigera';
    btnOpen.addEventListener('click', openProject);
    actions.appendChild(btnOpen);

    if (proj.publishedId) {
      const btnCopyLink = document.createElement('button');
      btnCopyLink.type = 'button';
      btnCopyLink.className = 'btn btn-ghost btn-xs';
      btnCopyLink.textContent = '🔗 Elevlänk';
      btnCopyLink.addEventListener('click', async () => {
        await navigator.clipboard.writeText(buildShareUrl(proj.publishedId));
        showToast('Elevlänken kopierades!');
      });
      actions.appendChild(btnCopyLink);
    }

    card.append(thumb, body, actions);
    container.appendChild(card);
  });
}

function renderColleaguesMaterialInto({ container, searchEl, sortEl, tagBarEl }) {
  // Visa enbart kollegors bilder som markerats för kollegadelning
  const colleagueProjects = state.cloudProjects.filter((p) => {
    if (p.sharedWithColleagues === false) return false;
    if (state.user && p.ownerUid === state.user.uid) return false;
    return true;
  });

  const onlyOwnInCloud = state.user && colleagueProjects.length === 0 && state.cloudProjects.length > 0;

  const reRender = () => renderColleaguesMaterialInto({ container, searchEl, sortEl, tagBarEl });
  const { filtered, hasFilter } = applyFiltersAndRenderTagBar({
    projects: colleagueProjects,
    tabKey: 'colleagues',
    searchEl,
    sortEl,
    tagBarEl,
    onChange: reRender
  });

  container.innerHTML = '';

  if (!filtered.length) {
    if (hasFilter) {
      container.innerHTML =
        '<p class="muted-note">Inga kollegabilder matchade filtret. Klicka på <strong>Rensa filter</strong> för att se alla.</p>';
    } else if (onlyOwnInCloud) {
      container.innerHTML =
        '<p class="muted-note">Inga andra kollegor har publicerat bilder ännu (dina egna publicerade bilder ser du under <strong>Mitt material</strong>). Prova gärna att logga in som <code>lärare2</code> och publicera en bild för att testa!</p>';
    } else {
      container.innerHTML =
        '<p class="muted-note">Det finns inga publicerade bilder i kollegornas bibliotek ännu. Klicka <strong>Publicera</strong> på en bild så dyker den upp här för dina kollegor!</p>';
    }
    return;
  }

  filtered.forEach((proj) => {
    const card = document.createElement('div');
    card.className = 'project-card';

    const openForLesson = () => {
      loadProjectIntoState({ ...proj });
      setView('editor');
      setMode('present');
      els.projectsModalBackdrop.classList.add('hidden');
      showToast(`Visar "${proj.title || 'bilden'}" i Elevläge`);
    };

    const thumb = document.createElement('div');
    thumb.className = 'project-card-thumb';
    if (proj.backgroundImage) {
      const img = document.createElement('img');
      img.src = proj.backgroundImage;
      img.alt = proj.title || '';
      thumb.appendChild(img);
    } else {
      thumb.innerHTML = '<span class="muted-small">Ingen förhandsvisning</span>';
    }
    thumb.addEventListener('click', openForLesson);

    const body = document.createElement('div');
    body.className = 'project-card-body';

    const info = document.createElement('div');
    info.className = 'project-card-info';
    const titleDiv = document.createElement('div');
    titleDiv.className = 'project-card-title';
    titleDiv.textContent = proj.title || 'Interaktiv bild';

    const metaDiv = document.createElement('div');
    metaDiv.className = 'project-card-meta';
    metaDiv.textContent = `${proj.ownerLabel || 'Kollega'} · ${(proj.hotspots || []).length} punkter`;

    const badges = document.createElement('div');
    badges.className = 'project-card-badges';
    getProjectTags(proj).forEach((tag) => {
      const tagBadge = document.createElement('span');
      tagBadge.className = 'card-badge subject';
      tagBadge.textContent = tag;
      badges.appendChild(tagBadge);
    });

    info.append(titleDiv, metaDiv, badges);
    info.addEventListener('click', openForLesson);
    body.appendChild(info);

    const actions = document.createElement('div');
    actions.className = 'project-card-actions';

    const btnPresent = document.createElement('button');
    btnPresent.type = 'button';
    btnPresent.className = 'btn btn-primary btn-xs';
    btnPresent.textContent = '👁️ Visa';
    btnPresent.title = 'Visa direkt i Elevläge på lektionen';
    btnPresent.addEventListener('click', openForLesson);

    const btnLink = document.createElement('button');
    btnLink.type = 'button';
    btnLink.className = 'btn btn-secondary btn-xs';
    btnLink.textContent = '🔗 Elevlänk';
    btnLink.addEventListener('click', async () => {
      await navigator.clipboard.writeText(buildShareUrl(proj.publishedId));
      showToast('Elevlänken kopierades – klar för Classroom!');
    });

    const btnCopy = document.createElement('button');
    btnCopy.type = 'button';
    btnCopy.className = 'btn btn-ghost btn-xs';
    btnCopy.textContent = '📋 Kopiera till mitt';
    btnCopy.title = 'Skapa en egen redigerbar kopia utan att ändra kollegans original';
    btnCopy.addEventListener('click', async () => {
      const copy = {
        ...proj,
        id: generateId('proj'),
        title: `${proj.title || 'Interaktiv bild'} (kopia)`,
        publishedId: '',
        ownerUid: '',
        ownerLabel: ''
      };
      await saveProjectLocal(copy);
      loadProjectIntoState(copy);
      setView('editor');
      setMode('edit');
      els.projectsModalBackdrop.classList.add('hidden');
      showToast('Kopierad till ditt material! Nu kan du redigera din egen variant.');
    });

    actions.append(btnPresent, btnLink, btnCopy);
    card.append(thumb, body, actions);
    container.appendChild(card);
  });
}

/* ---------- Lärarinloggning ---------- */

function openAuthModal(afterAction = null) {
  state.afterLoginAction = afterAction;
  els.authModalBody.innerHTML = '';

  if (state.user) {
    const safeLabel = escapeHtml(state.user.label);
    els.authModalBody.innerHTML = `
      <div class="publish-card">
        <h3>Inloggad som ${safeLabel}</h3>
        <p>
          Dina publicerade bilder kopplas anonymt till <strong>${safeLabel}</strong>.
          Bara du kan ändra eller ta bort dem, medan kollegor och elever kan visa dem direkt.
        </p>
        <div class="publish-actions-row">
          <button type="button" id="btnSignOutNow" class="btn btn-secondary">Logga ut / byt lärarkonto</button>
        </div>
      </div>
    `;
    els.authModalBody.querySelector('#btnSignOutNow').addEventListener('click', async () => {
      await signOutTeacher();
      els.authModalBackdrop.classList.add('hidden');
      showToast('Du har loggat ut.');
    });
    els.authModalBackdrop.classList.remove('hidden');
    return;
  }

  els.authModalBody.innerHTML = `
    <p class="muted-note" style="margin-bottom:14px;">
      Logga in med ditt anonyma lärarkonto (t.ex. <strong>lärare1</strong>) för att publicera bilder och se <em>Mitt material</em> över flera datorer. Elever behöver aldrig logga in.
    </p>
    <form id="teacherLoginForm" class="auth-form">
      <div>
        <label class="field-label" for="loginUsername">Lärarnamn</label>
        <input type="text" id="loginUsername" class="input" placeholder="t.ex. lärare1" autocomplete="username" required />
      </div>
      <div>
        <label class="field-label" for="loginPassword">Lösenord</label>
        <input type="password" id="loginPassword" class="input" placeholder="Lösenord" autocomplete="current-password" required />
      </div>
      <div id="loginErrorBox" class="auth-error hidden"></div>
      <button type="submit" id="btnSubmitLogin" class="btn btn-primary">Logga in</button>
    </form>
  `;

  const form = els.authModalBody.querySelector('#teacherLoginForm');
  const userInput = els.authModalBody.querySelector('#loginUsername');
  const passInput = els.authModalBody.querySelector('#loginPassword');
  const errBox = els.authModalBody.querySelector('#loginErrorBox');
  const submitBtn = els.authModalBody.querySelector('#btnSubmitLogin');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errBox.classList.add('hidden');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Loggar in...';

    try {
      const user = await signInTeacher(userInput.value, passInput.value);
      state.user = user;
      updateAuthUi();
      els.authModalBackdrop.classList.add('hidden');
      showToast(`Välkommen, ${user.label}!`);

      const next = state.afterLoginAction;
      state.afterLoginAction = null;
      if (next === 'publish') {
        openPublishModal();
      }
    } catch (err) {
      errBox.textContent = err.message;
      errBox.classList.remove('hidden');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Logga in';
    }
  });

  els.authModalBackdrop.classList.remove('hidden');
  setTimeout(() => userInput.focus(), 40);
}

/* ---------- Publish Dialog (Firebase Auth + Firestore) ---------- */

function openPublishModal() {
  const sizeKB = estimateProjectSizeKB(state.project);
  els.publishModalBody.innerHTML = '';

  if (!state.project?.backgroundImage) {
    els.publishModalBody.innerHTML = `
      <div class="publish-card">
        <h3>Lägg till en bakgrundsbild först</h3>
        <p>Välj en bakgrundsbild och placera minst en punkt innan du publicerar.</p>
      </div>
    `;
    els.publishModalBackdrop.classList.remove('hidden');
    return;
  }

  if (!state.user) {
    els.publishModalBody.innerHTML = `
      <div class="publish-card">
        <h3>Logga in för att publicera 🌐</h3>
        <p>
          Logga in med ditt anonyma lärarkonto (t.ex. <strong>lärare1</strong>) så att bilden kopplas till ditt material och skyddas mot att obehöriga ändrar den.
        </p>
        <p class="muted-small">Elever och kollegor behöver aldrig logga in för att titta på bilden.</p>
        <div class="publish-actions-row">
          <button type="button" id="btnLoginFromPublish" class="btn btn-primary">Logga in som lärare</button>
        </div>
      </div>
    `;
    els.publishModalBody.querySelector('#btnLoginFromPublish').addEventListener('click', () => {
      els.publishModalBackdrop.classList.add('hidden');
      openAuthModal('publish');
    });
    els.publishModalBackdrop.classList.remove('hidden');
    return;
  }

  const isOwnerOfPublished = Boolean(
    state.project.publishedId && state.project.ownerUid === state.user.uid
  );
  const existingUrl = isOwnerOfPublished ? buildShareUrl(state.project.publishedId) : '';
  const isLocalhost = ['localhost', '127.0.0.1'].includes(window.location.hostname);

  const safeOwner = escapeHtml(state.user.label);
  const shareWithColleaguesChecked = state.project.sharedWithColleagues !== false ? 'checked' : '';

  els.publishModalBody.innerHTML = `
    <div class="publish-card">
      <h3>Publicera & skapa egen unik länk</h3>
      <p>
        Publiceras som <strong>${safeOwner}</strong> (${sizeKB} KB / ${CLOUD_LIMIT_KB} KB).
        Bilden får en unik, ogissningsbar länk som <strong>bara</strong> öppnar just denna bild – utan inloggning.
      </p>
      <label class="checkbox-row" style="margin:10px 0 4px;">
        <input type="checkbox" id="chkShareWithColleagues" ${shareWithColleaguesChecked} />
        <span>Visa även bilden i <strong>Kollegors material</strong></span>
      </label>
      <p class="muted-small" style="margin-bottom:8px;">
        Avmarkera om bilden bara ska gå att öppna via din exakta länk (t.ex. en intern karta).
      </p>
      ${
        isLocalhost
          ? '<p class="muted-small">💡 Just nu testar du lokalt på din Mac (<code>127.0.0.1</code>). När vi lägger ut appen på GitHub Pages fungerar länken för alla i hela världen!</p>'
          : ''
      }
      <div class="publish-actions-row">
        <button type="button" id="btnRunCloudPublish" class="btn btn-primary">
          ${isOwnerOfPublished ? 'Uppdatera publicerad bild' : 'Publicera & skapa länk'}
        </button>
        ${
          isOwnerOfPublished
            ? '<button type="button" id="btnUnpublishCloud" class="btn btn-ghost" style="color:#dc2626;">Avpublicera</button>'
            : ''
        }
      </div>
      <div id="publishResultArea"></div>
    </div>
  `;

  const chkShare = els.publishModalBody.querySelector('#chkShareWithColleagues');
  chkShare.addEventListener('change', () => {
    state.project.sharedWithColleagues = chkShare.checked;
    scheduleSave();
  });

  const resultArea = els.publishModalBody.querySelector('#publishResultArea');

  const renderShareBox = (shareUrl) => {
    resultArea.innerHTML = `
      <div class="share-link-box">
        <input type="text" class="input" id="publishedShareUrl" readonly />
        <button type="button" class="btn btn-secondary" id="btnCopyShareUrl">Kopiera länk</button>
        <a class="btn btn-ghost" id="btnOpenStudentTab" target="_blank" rel="noopener noreferrer">Öppna ↗</a>
      </div>
    `;
    const input = resultArea.querySelector('#publishedShareUrl');
    input.value = shareUrl;
    resultArea.querySelector('#btnOpenStudentTab').href = shareUrl;
    resultArea.querySelector('#btnCopyShareUrl').addEventListener('click', async () => {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Elevlänken kopierades!');
    });
  };

  if (existingUrl) {
    renderShareBox(existingUrl);
  }

  els.publishModalBody.querySelector('#btnRunCloudPublish').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = 'Publicerar till Stockholm...';

    try {
      const { shareId, shareUrl, ownerUid, ownerLabel } = await publishProjectToCloud(state.project);
      state.project.publishedId = shareId;
      state.project.ownerUid = ownerUid;
      state.project.ownerLabel = ownerLabel;
      await saveProjectLocal(state.project);

      renderShareBox(shareUrl);
      btn.disabled = false;
      btn.textContent = 'Uppdatera publicerad bild';
      showToast('Publicerad i molnet! Elevlänken är klar.');
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Försök igen';
      resultArea.innerHTML = `<p class="auth-error" style="margin-top:10px;">${escapeHtml(err.message)}</p>`;
    }
  });

  const unpubBtn = els.publishModalBody.querySelector('#btnUnpublishCloud');
  if (unpubBtn) {
    unpubBtn.addEventListener('click', async () => {
      if (!confirm('Vill du ta bort bilden från molnet? Den finns fortfarande kvar lokalt på din dator.')) return;
      try {
        await deletePublishedProject(state.project.publishedId);
        state.project.publishedId = '';
        await saveProjectLocal(state.project);
        els.publishModalBackdrop.classList.add('hidden');
        showToast('Bilden togs bort från molnet.');
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  els.publishModalBackdrop.classList.remove('hidden');
}

/* ---------- Pickers & Events ---------- */

function buildColorAndIconPickers() {
  els.colorPicker.innerHTML = '';
  PRESET_COLORS.forEach((hex) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'color-swatch';
    btn.style.background = hex;
    btn.dataset.color = hex;
    btn.title = hex;
    btn.addEventListener('click', () => {
      const hs = getSelectedHotspot();
      if (!hs) return;
      hs.color = hex;
      scheduleSave();
      renderAll();
    });
    els.colorPicker.appendChild(btn);
  });

  const custom = document.createElement('input');
  custom.type = 'color';
  custom.className = 'color-custom-input';
  custom.title = 'Välj egen färg';
  custom.addEventListener('input', () => {
    const hs = getSelectedHotspot();
    if (!hs) return;
    hs.color = custom.value;
    scheduleSave();
    renderAll();
  });
  els.colorPicker.appendChild(custom);

  els.iconPicker.innerHTML = '';
  PRESET_ICONS.forEach((icon) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'icon-choice';
    btn.textContent = icon;
    btn.dataset.icon = icon;
    btn.addEventListener('click', () => {
      const hs = getSelectedHotspot();
      if (!hs) return;
      hs.icon = icon;
      hs.markerType = 'icon';
      scheduleSave();
      renderAll();
    });
    els.iconPicker.appendChild(btn);
  });
}

function bindEvents() {
  // Lägesväxling
  els.btnModeEdit.addEventListener('click', () => setMode('edit'));
  els.btnModePresent.addEventListener('click', () => setMode('present'));

  // Projekttitel, taggar & beskrivning
  els.projectTitleInput.addEventListener('input', () => {
    state.project.title = els.projectTitleInput.value;
    scheduleSave();
    renderPresentMeta();
  });

  const commitTagInput = () => {
    const raw = els.projectTagInput.value;
    if (!raw.trim()) return;
    addTagsFromInput(raw);
    els.projectTagInput.value = '';
  };

  els.btnAddProjectTag.addEventListener('click', () => {
    commitTagInput();
    els.projectTagInput.focus();
  });

  els.projectTagInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      commitTagInput();
    }
  });

  // Lägg även till taggen om användaren klickar ett förslag i datalistan och lämnar fältet
  els.projectTagInput.addEventListener('change', () => {
    if (state.knownTags.some((t) => t.toLowerCase() === els.projectTagInput.value.trim().toLowerCase())) {
      commitTagInput();
    }
  });

  els.projectDescInput.addEventListener('input', () => {
    state.project.description = els.projectDescInput.value;
    scheduleSave();
    renderPresentMeta();
  });

  els.chkShowLabels.addEventListener('change', () => {
    state.project.showLabels = els.chkShowLabels.checked;
    scheduleSave();
    renderStage();
  });

  // Bakgrundsbild: klick, dra-och-släpp (på hela bildytan!), URL och ta bort
  els.btnUploadBg.addEventListener('click', () => els.fileBgInput.click());
  els.btnChangeBg.addEventListener('click', () => els.fileBgInput.click());
  els.btnSidebarUploadBg.addEventListener('click', () => els.fileBgInput.click());
  els.btnClearBg.addEventListener('click', () => {
    if (!state.project?.backgroundImage) return;
    if (!confirm('Vill du ta bort bakgrundsbilden så du kan välja en ny? (Dina punkter finns kvar.)')) return;
    state.project.backgroundImage = '';
    scheduleSave();
    renderAll();
    showToast('Bakgrundsbilden togs bort – välj en ny bild!');
  });
  els.btnToggleSidebarUrl.addEventListener('click', () => {
    els.sidebarBgUrlForm.classList.toggle('hidden');
    if (!els.sidebarBgUrlForm.classList.contains('hidden')) {
      els.sidebarBgUrlInput.focus();
    }
  });
  els.sidebarBgUrlForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const url = sanitizeHttpUrl(els.sidebarBgUrlInput.value);
    if (!url) {
      showToast('Skriv in en giltig bildadress (börjar med https://)');
      return;
    }
    state.project.backgroundImage = url;
    els.sidebarBgUrlInput.value = '';
    els.sidebarBgUrlForm.classList.add('hidden');
    scheduleSave();
    renderAll();
    showToast('Bakgrundsbild uppdaterad!');
  });
  els.fileBgInput.addEventListener('change', async () => {
    const file = els.fileBgInput.files?.[0];
    els.fileBgInput.value = '';
    if (!file) return;
    await handleBgFile(file);
  });

  ['dragenter', 'dragover'].forEach((evt) => {
    els.canvasWrapper.addEventListener(evt, (e) => {
      if (state.mode !== 'edit') return;
      e.preventDefault();
      els.canvasWrapper.classList.add('drag-over');
      els.dropzone.classList.add('drag-over');
    });
  });
  ['dragleave', 'drop'].forEach((evt) => {
    els.canvasWrapper.addEventListener(evt, (e) => {
      e.preventDefault();
      els.canvasWrapper.classList.remove('drag-over');
      els.dropzone.classList.remove('drag-over');
    });
  });
  els.canvasWrapper.addEventListener('drop', async (e) => {
    if (state.mode !== 'edit') return;
    const file = e.dataTransfer?.files?.[0];
    if (file && file.type.startsWith('image/')) {
      await handleBgFile(file);
    }
  });

  els.bgUrlForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const url = sanitizeHttpUrl(els.bgUrlInput.value);
    if (!url) {
      showToast('Skriv in en giltig bildadress (börjar med https://)');
      return;
    }
    state.project.backgroundImage = url;
    els.bgUrlInput.value = '';
    scheduleSave();
    renderAll();
    showToast('Bakgrundsbild tillagd!');
  });

  els.btnLoadDemo.addEventListener('click', async () => {
    const demo = createDemoProject();
    demo.id = generateId('demo');
    await saveProjectLocal(demo);
    loadProjectIntoState(demo);
    showToast('Biologiexemplet laddat! Klicka runt eller växla till Elevläge.');
  });

  // Klick på bakgrundsbilden lägger till punkt i Redigeringsläge (ej efter panorering)
  els.stageImage.addEventListener('click', (e) => {
    if (state.suppressNextStageClick) {
      state.suppressNextStageClick = false;
      return;
    }
    if (state.mode !== 'edit') return;
    const rect = els.stageImage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    addHotspotAt(xPct, yPct);
  });

  // Zoom-kontroller
  els.btnZoomIn.addEventListener('click', () => setZoom(state.zoom + 0.35));
  els.btnZoomOut.addEventListener('click', () => setZoom(state.zoom - 0.35));
  els.btnZoomReset.addEventListener('click', resetZoom);

  // Scrollhjul & MacBook pinch-to-zoom på bildytan
  els.canvasWrapper.addEventListener(
    'wheel',
    (e) => {
      if (!state.project?.backgroundImage) return;
      e.preventDefault();
      const step = e.ctrlKey ? -e.deltaY * 0.012 : -e.deltaY * 0.0022;
      setZoom(state.zoom + step);
    },
    { passive: false }
  );

  // Panorera (dra runt) bilden när man är inzoomad
  els.canvasWrapper.addEventListener('pointerdown', (e) => {
    if (!state.project?.backgroundImage || state.zoom <= 1) return;
    if (e.target.closest('.hotspot-pin') || e.target.closest('.zoom-controls')) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const origPanX = state.panX;
    const origPanY = state.panY;
    let dragged = false;

    const onMove = (ev) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!dragged && Math.hypot(dx, dy) > 5) {
        dragged = true;
        els.canvasWrapper.classList.add('is-panning');
      }
      if (!dragged) return;
      state.panX = origPanX + dx;
      state.panY = origPanY + dy;
      applyZoomTransform();
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      els.canvasWrapper.classList.remove('is-panning');
      if (dragged) {
        state.suppressNextStageClick = true;
        setTimeout(() => {
          state.suppressNextStageClick = false;
        }, 60);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });

  els.btnAddCenterHotspot.addEventListener('click', () => addHotspotAt(50, 50));

  // Redigera vald punkt
  els.hsTitle.addEventListener('input', () => {
    const hs = getSelectedHotspot();
    if (!hs) return;
    hs.title = els.hsTitle.value;
    scheduleSave();
    renderStage();
    renderHotspotList();
  });

  els.hsBody.addEventListener('input', () => {
    const hs = getSelectedHotspot();
    if (!hs) return;
    hs.body = els.hsBody.value;
    scheduleSave();
  });

  els.hsMarkerType.addEventListener('change', () => {
    const hs = getSelectedHotspot();
    if (!hs) return;
    hs.markerType = els.hsMarkerType.value;
    scheduleSave();
    renderAll();
  });

  els.hsPulse.addEventListener('change', () => {
    const hs = getSelectedHotspot();
    if (!hs) return;
    hs.pulse = els.hsPulse.checked;
    scheduleSave();
    renderStage();
  });

  els.btnMoveUp.addEventListener('click', () => moveSelectedHotspot(-1));
  els.btnMoveDown.addEventListener('click', () => moveSelectedHotspot(1));
  els.btnDeleteHotspot.addEventListener('click', deleteSelectedHotspot);

  // Extra bild i punkt (fil, bildlänk eller ⌘V)
  els.btnUploadHsImage.addEventListener('click', () => els.fileHsImageInput.click());
  els.fileHsImageInput.addEventListener('change', async () => {
    const file = els.fileHsImageInput.files?.[0];
    els.fileHsImageInput.value = '';
    const hs = getSelectedHotspot();
    if (!file || !hs) return;
    await handleHotspotImageFile(hs, file);
  });

  els.btnToggleHsImageUrl.addEventListener('click', () => {
    els.hsImageUrlForm.classList.toggle('hidden');
    if (!els.hsImageUrlForm.classList.contains('hidden')) {
      els.hsImageUrlInput.focus();
    }
  });

  els.hsImageUrlForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const hs = getSelectedHotspot();
    if (!hs) return;
    const url = sanitizeHttpUrl(els.hsImageUrlInput.value);
    if (!url) {
      showToast('Skriv in en giltig bildadress (börjar med https://)');
      return;
    }
    hs.image = url;
    els.hsImageUrlInput.value = '';
    els.hsImageUrlForm.classList.add('hidden');
    scheduleSave();
    renderInspectorEditor();
    updateSizeMeter();
    showToast('Bildlänk tillagd i punkten (0 KB)!');
  });

  els.btnRemoveHsImage.addEventListener('click', () => {
    const hs = getSelectedHotspot();
    if (!hs) return;
    hs.image = '';
    scheduleSave();
    renderInspectorEditor();
    updateSizeMeter();
  });

  // Klistra in kopierad bild direkt med ⌘V / Ctrl+V
  document.addEventListener('paste', async (e) => {
    if (state.view !== 'editor' || state.mode !== 'edit' || !state.project) return;
    const items = e.clipboardData?.items;
    if (!items) return;
    const imgItem = Array.from(items).find((item) => item.type.startsWith('image/'));
    if (!imgItem) return;

    const file = imgItem.getAsFile();
    if (!file) return;
    e.preventDefault();

    const selected = getSelectedHotspot();
    if (state.project.backgroundImage && selected) {
      await handleHotspotImageFile(selected, file);
    } else {
      await handleBgFile(file);
    }
  });

  els.hsYoutube.addEventListener('input', () => {
    const hs = getSelectedHotspot();
    if (!hs) return;
    hs.youtubeUrl = els.hsYoutube.value;
    scheduleSave();
  });

  els.hsLinkUrl.addEventListener('input', () => {
    const hs = getSelectedHotspot();
    if (!hs) return;
    hs.linkUrl = els.hsLinkUrl.value;
    scheduleSave();
  });

  els.hsLinkLabel.addEventListener('input', () => {
    const hs = getSelectedHotspot();
    if (!hs) return;
    hs.linkLabel = els.hsLinkLabel.value;
    scheduleSave();
  });

  // Elevläge-navigering, modal & helskärms-lightbox för närbild
  els.btnCloseInfoModal.addEventListener('click', closeInfoModal);
  els.infoModalBackdrop.addEventListener('click', (e) => {
    if (e.target === els.infoModalBackdrop) closeInfoModal();
  });
  els.infoModalImage.addEventListener('click', () => {
    if (!els.infoModalImage.src) return;
    els.lightboxImage.src = els.infoModalImage.src;
    els.lightboxImage.alt = els.infoModalImage.alt || '';
    els.lightboxBackdrop.classList.remove('hidden');
  });
  els.btnCloseLightbox.addEventListener('click', () => els.lightboxBackdrop.classList.add('hidden'));
  els.lightboxBackdrop.addEventListener('click', (e) => {
    if (e.target === els.lightboxBackdrop) els.lightboxBackdrop.classList.add('hidden');
  });

  els.btnModalPrev.addEventListener('click', () => openInfoModal(state.modalIndex - 1));
  els.btnModalNext.addEventListener('click', () => openInfoModal(state.modalIndex + 1));
  els.btnPrevHotspot.addEventListener('click', () => openInfoModal(state.modalIndex < 0 ? 0 : state.modalIndex - 1));
  els.btnNextHotspot.addEventListener('click', () => openInfoModal(state.modalIndex < 0 ? 0 : state.modalIndex + 1));

  document.addEventListener('keydown', (e) => {
    if (!els.lightboxBackdrop.classList.contains('hidden')) {
      if (e.key === 'Escape') els.lightboxBackdrop.classList.add('hidden');
      return;
    }
    if (!els.infoModalBackdrop.classList.contains('hidden')) {
      if (e.key === 'Escape') closeInfoModal();
      if (e.key === 'ArrowLeft') openInfoModal(state.modalIndex - 1);
      if (e.key === 'ArrowRight') openInfoModal(state.modalIndex + 1);
      return;
    }
    // Zoom-kortkommandon när inget textfält har fokus
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (state.view !== 'editor' || !state.project?.backgroundImage) return;
    if (e.key === '+' || e.key === '=') setZoom(state.zoom + 0.35);
    if (e.key === '-') setZoom(state.zoom - 0.35);
    if (e.key === '0') resetZoom();
  });

  // Export-dropdown
  els.btnExportMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    const isHidden = els.exportDropdown.classList.toggle('hidden');
    els.btnExportMenu.setAttribute('aria-expanded', String(!isHidden));
  });

  document.addEventListener('click', () => {
    els.exportDropdown.classList.add('hidden');
    els.btnExportMenu.setAttribute('aria-expanded', 'false');
  });

  els.btnDownloadHtml.addEventListener('click', () => {
    if (!state.project?.backgroundImage) {
      showToast('Lägg till en bakgrundsbild innan du laddar ner.');
      return;
    }
    downloadStandaloneHtml(state.project);
    showToast('Färdig interaktiv webbsida (.html) nedladdad!');
  });

  els.btnDownloadJson.addEventListener('click', () => {
    downloadProjectJson(state.project);
    showToast('Projektfil (.json) sparad!');
  });

  els.btnImportJson.addEventListener('click', () => els.fileJsonInput.click());
  els.fileJsonInput.addEventListener('change', async () => {
    const file = els.fileJsonInput.files?.[0];
    els.fileJsonInput.value = '';
    if (!file) return;
    try {
      const imported = await readProjectJsonFile(file);
      imported.id = generateId('proj');
      await saveProjectLocal(imported);
      loadProjectIntoState(imported);
      showToast('Projektfilen lästes in!');
    } catch (err) {
      showToast(err.message);
    }
  });

  // Bibliotek-modal (Mitt material & Kollegors material)
  els.btnProjects.addEventListener('click', () => openProjectsModal());
  els.btnCloseProjects.addEventListener('click', () => els.projectsModalBackdrop.classList.add('hidden'));
  els.projectsModalBackdrop.addEventListener('click', (e) => {
    if (e.target === els.projectsModalBackdrop) els.projectsModalBackdrop.classList.add('hidden');
  });

  els.tabMyMaterial.addEventListener('click', () => {
    state.libraryTab = 'mine';
    renderLibrary();
  });
  els.tabColleaguesMaterial.addEventListener('click', () => {
    state.libraryTab = 'colleagues';
    renderLibrary();
  });
  els.colleagueSearchInput.addEventListener('input', () => renderLibrary());
  els.modalSortSelect.addEventListener('change', () => renderLibrary());
  els.btnRefreshColleagues.addEventListener('click', () => refreshCloudProjects());

  // Startsida-navigering & knappar
  els.btnGoHome.addEventListener('click', async () => {
    setView('home');
    if (isCloudConfigured() && state.user) {
      await refreshCloudProjects();
    }
  });

  els.homeLoginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.homeLoginError.classList.add('hidden');
    els.btnHomeLoginSubmit.disabled = true;
    els.btnHomeLoginSubmit.textContent = 'Loggar in...';

    try {
      const user = await signInTeacher(els.homeLoginUser.value, els.homeLoginPass.value);
      state.user = user;
      state.libraryTab = 'mine';
      els.homeLoginPass.value = '';
      updateAuthUi();
      showToast(`Välkommen, ${user.label}!`);
      await refreshCloudProjects();
      await renderHomeView();
    } catch (err) {
      els.homeLoginError.textContent = err.message;
      els.homeLoginError.classList.remove('hidden');
    } finally {
      els.btnHomeLoginSubmit.disabled = false;
      els.btnHomeLoginSubmit.textContent = 'Logga in';
    }
  });

  const openFreshProject = async () => {
    const proj = createEmptyProject();
    await saveProjectLocal(proj);
    loadProjectIntoState(proj);
    setView('editor');
    setMode('edit');
    els.projectsModalBackdrop.classList.add('hidden');
    showToast('Nytt tomt projekt skapat – välj din bakgrundsbild!');
  };

  const openDemoExample = async () => {
    const demo = createDemoProject();
    demo.id = generateId('demo');
    await saveProjectLocal(demo);
    loadProjectIntoState(demo);
    setView('editor');
    setMode('edit');
    els.projectsModalBackdrop.classList.add('hidden');
    showToast('Biologiexemplet (Ögat) öppnat!');
  };

  els.btnHomeNewProject.addEventListener('click', openFreshProject);
  els.btnHomeNewDemo.addEventListener('click', openDemoExample);

  els.homeTabMine.addEventListener('click', () => {
    state.libraryTab = 'mine';
    renderHomeView();
  });
  els.homeTabColleagues.addEventListener('click', () => {
    state.libraryTab = 'colleagues';
    renderHomeView();
  });
  els.homeSearchInput.addEventListener('input', () => renderHomeView());
  els.homeSortSelect.addEventListener('change', () => renderHomeView());
  els.btnHomeRefresh.addEventListener('click', () => refreshCloudProjects());

  // Lärarinloggning-modal
  els.btnAuth.addEventListener('click', () => openAuthModal());
  els.btnCloseAuth.addEventListener('click', () => els.authModalBackdrop.classList.add('hidden'));
  els.authModalBackdrop.addEventListener('click', (e) => {
    if (e.target === els.authModalBackdrop) els.authModalBackdrop.classList.add('hidden');
  });

  els.btnNewProject.addEventListener('click', async () => {
    const proj = createEmptyProject();
    await saveProjectLocal(proj);
    loadProjectIntoState(proj);
    setMode('edit');
    els.projectsModalBackdrop.classList.add('hidden');
    showToast('Nytt tomt projekt skapat!');
  });

  els.btnNewDemo.addEventListener('click', async () => {
    const demo = createDemoProject();
    demo.id = generateId('demo');
    await saveProjectLocal(demo);
    loadProjectIntoState(demo);
    els.projectsModalBackdrop.classList.add('hidden');
    showToast('Biologiexemplet skapat!');
  });

  // Publicera-modal
  els.btnPublish.addEventListener('click', openPublishModal);
  els.btnClosePublish.addEventListener('click', () => els.publishModalBackdrop.classList.add('hidden'));
  els.publishModalBackdrop.addEventListener('click', (e) => {
    if (e.target === els.publishModalBackdrop) els.publishModalBackdrop.classList.add('hidden');
  });
}

async function handleBgFile(file) {
  try {
    const dataUrl = await compressImageFile(file);
    state.project.backgroundImage = dataUrl;
    resetZoom();
    scheduleSave();
    renderAll();
    showToast('Bakgrundsbild inladdad! Klicka på bilden för att sätta ut punkter.');
  } catch (err) {
    showToast(err.message);
  }
}

async function handleHotspotImageFile(hs, file) {
  try {
    hs.image = await compressImageFile(file, {
      maxWidth: 850,
      maxHeight: 850,
      quality: 0.78,
      targetMaxBytes: 120_000
    });
    scheduleSave();
    renderInspectorEditor();
    updateSizeMeter();
    showToast('Bild tillagd i punkten!');
  } catch (err) {
    showToast(err.message);
  }
}

/* ---------- Utilities ---------- */

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function round1(v) {
  return Math.round(v * 10) / 10;
}

function round3(v) {
  return Math.round(v * 1000) / 1000;
}

let toastTimer = null;
function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.add('hidden');
  }, 3200);
}

init();
