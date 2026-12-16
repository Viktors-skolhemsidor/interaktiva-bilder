import {
  CLOUD_LIMIT_KB,
  compressImageFile,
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
  fetchPublishedProject,
  isCloudConfigured,
  publishProjectToCloud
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

const state = {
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
  suppressNextStageClick: false
};

// DOM-referenser
const $ = (id) => document.getElementById(id);

const els = {
  app: $('app'),
  projectTitleInput: $('projectTitleInput'),
  projectDescInput: $('projectDescInput'),
  saveIndicator: $('saveIndicator'),
  btnModeEdit: $('btnModeEdit'),
  btnModePresent: $('btnModePresent'),
  btnProjects: $('btnProjects'),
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
  btnNewProject: $('btnNewProject'),
  btnNewDemo: $('btnNewDemo'),
  projectsGrid: $('projectsGrid'),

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
    await loadSharedStudentView(sharedId);
    return;
  }

  // Annars: ladda senast använda projekt, eller starta med biologiexemplet första gången
  const saved = await getAllProjects();
  const activeId = getActiveProjectId();
  let initial = saved.find((p) => p.id === activeId) || saved[0];

  if (!initial) {
    initial = createDemoProject();
    await saveProjectLocal(initial);
  } else if (
    initial.backgroundImage &&
    initial.backgroundImage.startsWith('data:image/svg+xml') &&
    initial.backgroundImage.includes('M%C3%A4nniskans') &&
    !initial.backgroundImage.includes('width%3D%22960%22')
  ) {
    // Auto-laga tidigare sparad demo-SVG som saknade width/height-attribut
    initial.backgroundImage = DEMO_EYE_IMAGE_URL;
    await saveProjectLocal(initial);
  }

  loadProjectIntoState(initial);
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
      showToast('Kunde inte hitta den delade bilden. Kontrollera länken!');
      return;
    }
    loadProjectIntoState(project);
    setMode('present');
  } catch (err) {
    console.error(err);
    showToast('Kunde inte hämta den delade bilden just nu.');
  }
}

function createEmptyProject() {
  const now = new Date().toISOString();
  return {
    id: generateId('proj'),
    title: 'Ny interaktiv bild',
    description: '',
    backgroundImage: '',
    showLabels: false,
    hotspots: [],
    createdAt: now,
    updatedAt: now
  };
}

function loadProjectIntoState(project) {
  state.project = {
    ...createEmptyProject(),
    ...project,
    hotspots: Array.isArray(project.hotspots) ? project.hotspots : []
  };
  state.selectedHotspotId = state.project.hotspots[0]?.id || null;
  state.visitedIds.clear();
  state.modalIndex = -1;

  els.projectTitleInput.value = state.project.title || '';
  els.projectDescInput.value = state.project.description || '';
  els.chkShowLabels.checked = Boolean(state.project.showLabels);

  resetZoom();
  setMode(state.isSharedView ? 'present' : state.mode);
  renderAll();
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

/* ---------- Projects Dialog ---------- */

async function openProjectsModal() {
  const projects = await getAllProjects();
  els.projectsGrid.innerHTML = '';

  if (!projects.length) {
    els.projectsGrid.innerHTML = '<p class="muted-note">Inga sparade bilder ännu.</p>';
  }

  projects.forEach((proj) => {
    const card = document.createElement('div');
    card.className = 'project-card';
    if (state.project && proj.id === state.project.id) card.classList.add('current');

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
    thumb.addEventListener('click', () => {
      setActiveProjectId(proj.id);
      loadProjectIntoState(proj);
      els.projectsModalBackdrop.classList.add('hidden');
    });

    const body = document.createElement('div');
    body.className = 'project-card-body';

    const info = document.createElement('div');
    info.className = 'project-card-info';
    info.innerHTML = `
      <div class="project-card-title"></div>
      <div class="project-card-meta">${(proj.hotspots || []).length} punkter</div>
    `;
    info.querySelector('.project-card-title').textContent = proj.title || 'Namnlös bild';
    info.addEventListener('click', () => {
      setActiveProjectId(proj.id);
      loadProjectIntoState(proj);
      els.projectsModalBackdrop.classList.add('hidden');
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'icon-btn danger';
    delBtn.title = 'Ta bort projekt';
    delBtn.textContent = '🗑';
    delBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!confirm(`Vill du ta bort "${proj.title || 'projektet'}" från den här datorn?`)) return;
      await deleteProjectLocal(proj.id);
      if (state.project?.id === proj.id) {
        const rest = await getAllProjects();
        loadProjectIntoState(rest[0] || createEmptyProject());
      }
      openProjectsModal();
    });

    body.append(info, delBtn);
    card.append(thumb, body);
    els.projectsGrid.appendChild(card);
  });

  els.projectsModalBackdrop.classList.remove('hidden');
}

/* ---------- Publish Dialog (Firebase-ready) ---------- */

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

  if (!isCloudConfigured()) {
    const existingUrl = state.project.publishedId ? buildShareUrl(state.project.publishedId) : '';
    els.publishModalBody.innerHTML = `
      <div class="publish-card">
        <h3>Redo för Firebase-publicering! 🌐</h3>
        <p>
          Appen är redan byggd för att publicera din bild (${sizeKB} KB) direkt till
          <strong>Firebase Cloud Firestore</strong> och skapa en färdig länk för Google Classroom.
        </p>
        <p>
          Det enda som återstår för att aktivera knappen är att klistra in dina nycklar från
          Firebase Console i filen <code>js/firebase.js</code> – så fungerar publicering på 1 sekund!
        </p>
        ${existingUrl ? `<p class="muted-small">Tidigare delningslänk: ${existingUrl}</p>` : ''}
      </div>
      <div class="publish-card">
        <h3>Vill du testa att dela redan nu utan Firebase?</h3>
        <p>
          Du kan ladda ner din bild som en färdig, fristående webbsida (<code>.html</code>).
          Lägger du upp den filen i ditt GitHub-repo med GitHub Pages får du direkt en fungerande webblänk!
        </p>
        <button type="button" id="btnPublishFallbackHtml" class="btn btn-primary">
          Ladda ner färdig webbsida (.html)
        </button>
      </div>
    `;
    els.publishModalBody.querySelector('#btnPublishFallbackHtml').addEventListener('click', () => {
      downloadStandaloneHtml(state.project);
      showToast('Laddade ner färdig HTML-fil!');
    });
    els.publishModalBackdrop.classList.remove('hidden');
    return;
  }

  // När Firebase är inkopplat:
  els.publishModalBody.innerHTML = `
    <div class="publish-card">
      <h3>Publicera till Google Classroom & webben</h3>
      <p>
        Din interaktiva bild (${sizeKB} KB) sparas i Firebase och får en kort webblänk som eleverna
        kan öppna direkt på Mac, PC, Chromebook eller mobil – helt utan inloggning.
      </p>
      <button type="button" id="btnRunCloudPublish" class="btn btn-primary">
        ${state.project.publishedId ? 'Uppdatera publicerad bild' : 'Publicera & skapa länk'}
      </button>
      <div id="publishResultArea"></div>
    </div>
  `;

  els.publishModalBody.querySelector('#btnRunCloudPublish').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = 'Publicerar...';
    const resultArea = els.publishModalBody.querySelector('#publishResultArea');

    try {
      const { shareId, shareUrl } = await publishProjectToCloud(state.project);
      state.project.publishedId = shareId;
      await saveProjectLocal(state.project);

      resultArea.innerHTML = `
        <div class="share-link-box">
          <input type="text" class="input" id="publishedShareUrl" readonly />
          <button type="button" class="btn btn-secondary" id="btnCopyShareUrl">Kopiera länk</button>
        </div>
      `;
      const input = resultArea.querySelector('#publishedShareUrl');
      input.value = shareUrl;
      resultArea.querySelector('#btnCopyShareUrl').addEventListener('click', async () => {
        await navigator.clipboard.writeText(shareUrl);
        showToast('Länken kopierades – redo för Classroom!');
      });

      btn.textContent = 'Uppdaterad ✓';
      showToast('Publicerad! Länken är klar.');
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Försök igen';
      resultArea.innerHTML = `<p style="color:#dc2626;margin-top:10px;font-size:13px;">${err.message}</p>`;
    }
  });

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

  // Projekttitel & beskrivning
  els.projectTitleInput.addEventListener('input', () => {
    state.project.title = els.projectTitleInput.value;
    scheduleSave();
    renderPresentMeta();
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
    if (state.mode !== 'edit' || !state.project) return;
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
    if (!state.project?.backgroundImage) return;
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

  // Projekt-modal
  els.btnProjects.addEventListener('click', openProjectsModal);
  els.btnCloseProjects.addEventListener('click', () => els.projectsModalBackdrop.classList.add('hidden'));
  els.projectsModalBackdrop.addEventListener('click', (e) => {
    if (e.target === els.projectsModalBackdrop) els.projectsModalBackdrop.classList.add('hidden');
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
