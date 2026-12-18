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
  buildAdminNotifyLinks,
  buildShareUrl,
  changeTeacherPassword,
  deletePublishedProject,
  fetchAllPublishedProjects,
  fetchAllUsersForAdmin,
  fetchPublishedProject,
  isCloudConfigured,
  publishProjectToCloud,
  refreshCurrentUserProfile,
  registerTeacher,
  saveProjectToCloudDraft,
  saveUserFavorites,
  setUserApprovalStatus,
  signInTeacher,
  signOutTeacher,
  subscribeAuthState,
  transferImagesBetweenUsers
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

const HELP_TEXTS = {
  showNavList: {
    title: 'Visa punktlista',
    body: 'Visar listan med alla punkter bredvid bilden när eleverna tittar på den. Avmarkera rutan om du vill att eleverna själva ska leta upp punkterna i bilden utan ledtrådar.'
  },
  showLabels: {
    title: 'Visa etiketter',
    body: 'Visar varje punkts rubrik synligt direkt intill markören på bilden. Praktiskt på översiktsbilder, men lämna rutan av om du vill hålla bilden ren eller låta eleverna gissa först.'
  },
  background: {
    title: 'Bakgrundsbild',
    body: 'Här väljer eller byter du huvudbilden som punkterna sitter på. Om du byter bild ligger alla dina färdiga punkter och texter kvar så att inget arbete går förlorat.'
  },
  sizeMeter: {
    title: 'Storlek & molngräns',
    body: 'Visar hur mycket utrymme bilden och dess närbilder tar tillsammans, eftersom varje projekt i molnet får vara högst 950 KB. Blir det fullt kan du istället klistra in bildlänkar som inte tar något utrymme alls.'
  },
  tags: {
    title: 'Taggar',
    body: 'Nyckelord som gör det lättare för dig och dina kollegor att söka och filtrera fram bilden i biblioteket. Skriv till exempel ämne, tema eller årskurs och tryck Enter efter varje tagg.'
  },
  description: {
    title: 'Kort instruktion till eleverna',
    body: 'En kort text som visas högst upp ovanför bilden i elevläget. Perfekt för en snabb uppmaning, till exempel vad eleverna ska fokusera på eller göra med bilden.'
  },
  pointOrder: {
    title: 'Ordning & ta bort punkt',
    body: 'Pilarna flyttar punkten uppåt eller nedåt i punktlistan och uppdaterar samtidigt numreringen på bilden. Papperskorgen (eller Delete-tangenten) tar bort punkten, alltid med en säkerhetsfråga först.'
  },
  hsTitle: {
    title: 'Rubrik',
    body: 'Namnet på punkten som visas i vänsterlistan och högst upp i faktarutan när någon klickar på den. Håll gärna rubriken kort så att den är lätt att läsa och skumma igenom.'
  },
  hsBody: {
    title: 'Informationstext',
    body: 'Här skriver du själva förklaringen, faktan eller uppgiften som visas bredvid bilden när man klickar på punkten. Du kan göra vanliga radbrytningar för att dela upp texten i stycken.'
  },
  hsImage: {
    title: 'Bild i inforutan',
    body: 'Lägger till en extra bild inne i faktarutan, till exempel en närbild, ett foto eller en detaljritning. Eleverna kan klicka på bilden i faktarutan för att förstora den över hela skärmen.'
  },
  hsShape: {
    title: 'Form på markören',
    body: 'Välj hur punkten ser ut på bilden: fylld cirkel, genomskinlig ring som inte täcker text under, klickbar ruta för ett helt område eller en textskylt. Du kan när som helst byta form utan att förlora din text.'
  },
  hsMarkerType: {
    title: 'Innehåll i cirkeln',
    body: 'Bestämmer vad som visas inuti en fylld cirkel: löpande siffra, en symbol eller ett enkelt plustecken. Siffror passar bra när du vill att eleverna ska gå igenom punkterna i en bestämd ordning.'
  },
  hsIcon: {
    title: 'Välj ikon',
    body: 'Välj en enkel symbol som passar punktens innehåll, till exempel ett frågetecken för en uppgift eller en varningstriangel. Symbolen visas både på bilden och i listan till vänster.'
  },
  hsSize: {
    title: 'Storlek',
    body: 'Ändrar hur stor markören är på bilden mellan liten, normal och stor. Använd liten om många punkter ligger tätt ihop, eller stor om du vill lyfta fram något extra viktigt.'
  },
  hsColor: {
    title: 'Färg på punkten',
    body: 'Byter färg på markören och dess eventuella pekpilar så att den syns tydligt mot bakgrunden. Du kan också färgkoda olika typer av information, till exempel blått för fakta och rött för viktiga varningar.'
  },
  hsPulse: {
    title: 'Mjuk pulserande ring',
    body: 'Gör att punkten pulserar mjukt så att eleverna direkt ser att det går att klicka på den. Avmarkera rutan om du vill att just den här punkten ska ligga helt stilla och diskret.'
  },
  hsArrows: {
    title: 'Pekpilar (träd från punkten)',
    body: 'Lägger till en eller flera pilar som går ut från punkten och kan dras i valfri riktning på bilden. Perfekt när du vill sätta punkten lite vid sidan av så att den inte täcker viktiga detaljer.'
  },
  hsYoutube: {
    title: 'YouTube-länk',
    body: 'Klistra in en vanlig webbadress till en YouTube-film så bäddas videon in direkt i faktarutan. Eleverna kan spela upp filmen på plats utan att behöva lämna bilden.'
  },
  hsLinkUrl: {
    title: 'Klickbar länk',
    body: 'Lägger till en knapp längst ner i faktarutan som öppnar en valfri webbsida i en ny flik. Passar bra när du vill länka vidare till en artikel, ett formulär eller en fördjupningssida.'
  },
  hsLinkLabel: {
    title: 'Text på länken',
    body: 'Bestämmer vad det ska stå på länkknappen i faktarutan, till exempel "Läs artikeln" eller "Öppna övningen". Lämnar du fältet tomt visas standardtexten "Öppna länk".'
  }
};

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
  hoveredHotspotId: null,
  navSidebarCollapsed: false,
  inspectorTab: 'point', // 'bg' | 'point'
  visitedIds: new Set(),
  modalIndex: -1,
  saveTimer: null,
  zoom: 1,
  panX: 0,
  panY: 0,
  suppressNextStageClick: false,
  hasUnsavedCloudChanges: false,
  user: null, // { uid, email, username, label, status, isAdmin, favorites } | null
  libraryTab: 'mine', // 'mine' | 'colleagues'
  cloudProjects: [],
  adminUsers: [],
  adminTab: 'users', // 'users' | 'images' | 'transfer'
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
  homePending: $('homePending'),
  pendingIcon: $('pendingIcon'),
  pendingTitle: $('pendingTitle'),
  pendingMessage: $('pendingMessage'),
  pendingNotifyActions: $('pendingNotifyActions'),
  btnNotifyAdminGmail: $('btnNotifyAdminGmail'),
  btnCopyNotifyMsg: $('btnCopyNotifyMsg'),
  btnCheckApproval: $('btnCheckApproval'),
  btnPendingLogout: $('btnPendingLogout'),
  homeDashboard: $('homeDashboard'),
  tabHomeLogin: $('tabHomeLogin'),
  tabHomeRegister: $('tabHomeRegister'),
  homeLoginPane: $('homeLoginPane'),
  homeRegisterPane: $('homeRegisterPane'),
  homeLoginForm: $('homeLoginForm'),
  homeLoginUser: $('homeLoginUser'),
  homeLoginPass: $('homeLoginPass'),
  homeLoginError: $('homeLoginError'),
  btnHomeLoginSubmit: $('btnHomeLoginSubmit'),
  homeRegisterForm: $('homeRegisterForm'),
  homeRegUser: $('homeRegUser'),
  homeRegPass: $('homeRegPass'),
  homeRegPass2: $('homeRegPass2'),
  homeRegError: $('homeRegError'),
  btnHomeRegSubmit: $('btnHomeRegSubmit'),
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
  btnAdmin: $('btnAdmin'),
  adminPendingBadge: $('adminPendingBadge'),
  btnAuth: $('btnAuth'),
  authDot: $('authDot'),
  authBtnLabel: $('authBtnLabel'),
  btnExportMenu: $('btnExportMenu'),
  exportDropdown: $('exportDropdown'),
  btnDownloadHtml: $('btnDownloadHtml'),
  btnDownloadJson: $('btnDownloadJson'),
  btnImportJson: $('btnImportJson'),
  btnSaveLibrary: $('btnSaveLibrary'),
  btnPublish: $('btnPublish'),
  unsavedBanner: $('unsavedBanner'),
  btnBannerSave: $('btnBannerSave'),

  stageToolbar: $('stageToolbar'),
  navSidebar: $('navSidebar'),
  btnToggleNavSidebar: $('btnToggleNavSidebar'),
  chkShowNavList: $('chkShowNavList'),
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
  arrowsLayer: $('arrowsLayer'),
  hotspotsLayer: $('hotspotsLayer'),

  hotspotCount: $('hotspotCount'),
  btnAddCenterHotspot: $('btnAddCenterHotspot'),
  hotspotList: $('hotspotList'),
  hotspotListEmpty: $('hotspotListEmpty'),
  tabInspectorBg: $('tabInspectorBg'),
  tabInspectorPoint: $('tabInspectorPoint'),
  inspectorBgPane: $('inspectorBgPane'),
  inspectorPointPane: $('inspectorPointPane'),
  hotspotEditorEmpty: $('hotspotEditorEmpty'),
  hotspotEditor: $('hotspotEditor'),
  btnMoveUp: $('btnMoveUp'),
  btnMoveDown: $('btnMoveDown'),
  btnDeleteHotspot: $('btnDeleteHotspot'),
  hsTitle: $('hsTitle'),
  hsBody: $('hsBody'),
  hsShape: $('hsShape'),
  hsMarkerTypeField: $('hsMarkerTypeField'),
  hsMarkerType: $('hsMarkerType'),
  hsIconField: $('hsIconField'),
  hsSizeField: $('hsSizeField'),
  hsSizeGroup: $('hsSizeGroup'),
  iconPicker: $('iconPicker'),
  colorPicker: $('colorPicker'),
  hsPulse: $('hsPulse'),
  btnAddArrow: $('btnAddArrow'),
  hsArrowsList: $('hsArrowsList'),
  hsArrowsHint: $('hsArrowsHint'),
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

  factPanel: $('factPanel'),
  factPanelBadge: $('factPanelBadge'),
  factPanelTitle: $('factPanelTitle'),
  factPanelImage: $('factPanelImage'),
  factPanelVideo: $('factPanelVideo'),
  factPanelText: $('factPanelText'),
  factPanelLink: $('factPanelLink'),
  factPanelStep: $('factPanelStep'),
  btnCloseFactPanel: $('btnCloseFactPanel'),
  btnFactPrev: $('btnFactPrev'),
  btnFactNext: $('btnFactNext'),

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

  adminModalBackdrop: $('adminModalBackdrop'),
  btnCloseAdmin: $('btnCloseAdmin'),
  adminTabUsers: $('adminTabUsers'),
  adminTabImages: $('adminTabImages'),
  adminTabTransfer: $('adminTabTransfer'),
  adminModalBody: $('adminModalBody'),

  authModalBackdrop: $('authModalBackdrop'),
  btnCloseAuth: $('btnCloseAuth'),
  authModalBody: $('authModalBody'),

  saveModalBackdrop: $('saveModalBackdrop'),
  btnCloseSaveModal: $('btnCloseSaveModal'),
  saveModalBody: $('saveModalBody'),

  publishModalBackdrop: $('publishModalBackdrop'),
  btnClosePublish: $('btnClosePublish'),
  publishModalBody: $('publishModalBody'),

  fileBgInput: $('fileBgInput'),
  fileHsImageInput: $('fileHsImageInput'),
  fileJsonInput: $('fileJsonInput'),
  helpPopover: $('helpPopover'),
  helpPopoverTitle: $('helpPopoverTitle'),
  helpPopoverBody: $('helpPopoverBody'),
  btnCloseHelpPopover: $('btnCloseHelpPopover'),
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

      if (!user || user.status !== 'approved') {
        // Utloggad eller ej godkänd ännu: rensa molnlistan och visa inloggning/vänteskärm
        state.cloudProjects = [];
        state.adminUsers = [];
        els.projectsModalBackdrop.classList.add('hidden');
        els.publishModalBackdrop.classList.add('hidden');
        els.adminModalBackdrop.classList.add('hidden');
        setView('home');
        return;
      }

      if (user.isAdmin) {
        refreshAdminUsers().catch(() => {});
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

function isApprovedUser() {
  return Boolean(state.user && (state.user.isAdmin || state.user.status === 'approved'));
}

function setView(view) {
  // Tillåt aldrig redigerarvyn för utloggade eller icke-godkända (utom via delad ?id=-länk)
  if (view === 'editor' && !state.isSharedView && !isApprovedUser()) {
    view = 'home';
  }
  state.view = view;
  const isHome = view === 'home';
  els.app.classList.toggle('view-home', isHome);
  els.app.classList.toggle('view-editor', !isHome);
  setUnsavedChanges(state.hasUnsavedCloudChanges);
  if (isHome) {
    closeInfoModal();
    closeFactPanel();
    closeHelpPopover();
    renderHomeView();
  }
}

async function renderHomeView() {
  if (state.view !== 'home') return;

  const loggedIn = Boolean(state.user);
  const approved = isApprovedUser();

  els.homeGuest.classList.toggle('hidden', loggedIn);
  els.homePending.classList.toggle('hidden', !loggedIn || approved);
  els.homeDashboard.classList.toggle('hidden', !approved);
  els.btnAuth.classList.toggle('hidden', !loggedIn);
  els.btnAdmin.classList.toggle('hidden', !(state.user && state.user.isAdmin));

  if (!loggedIn) return;

  if (!approved) {
    const isDisabled = state.user.status === 'disabled';
    els.pendingIcon.textContent = isDisabled ? '🚫' : '⏳';
    els.pendingTitle.textContent = isDisabled
      ? 'Kontot är inaktiverat'
      : 'Ditt konto väntar på godkännande';
    els.pendingMessage.textContent = isDisabled
      ? `Kontot "${state.user.label}" är för närvarande spärrat. Hör av dig till Viktor om du tror det blivit fel.`
      : `Välkommen ${state.user.label}! Ditt konto är skapat men behöver godkännas av Viktor innan du kommer in i biblioteket. Klicka på knappen nedan för att skicka ett snabbt meddelande till honom.`;

    els.pendingNotifyActions.classList.toggle('hidden', isDisabled);
    if (!isDisabled) {
      const links = buildAdminNotifyLinks(state.user.label);
      els.btnNotifyAdminGmail.href = links.gmailUrl;
      els.btnCopyNotifyMsg.dataset.msg = links.body;
    }
    return;
  }

  els.dashboardTitle.textContent = `Välkommen, ${state.user.label}!`;
  els.dashboardSubtitle.textContent =
    'Här hittar du dina egna interaktiva bilder, stjärnmarkerade favoriter och kollegornas delade material.';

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
    localOwnerUid: state.user?.uid || '',
    title: 'Ny interaktiv bild',
    subject: '',
    tags: [],
    description: '',
    backgroundImage: '',
    showLabels: false,
    showNavList: true,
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
    showNavList: project.showNavList !== false,
    tags,
    subject: tags[0] || '',
    hotspots: Array.isArray(project.hotspots) ? project.hotspots : []
  };
  state.selectedHotspotId = state.project.hotspots[0]?.id || null;
  state.hoveredHotspotId = null;
  state.visitedIds.clear();
  state.modalIndex = -1;

  els.projectTitleInput.value = state.project.title || '';
  els.projectTagInput.value = '';
  els.projectDescInput.value = state.project.description || '';
  els.chkShowLabels.checked = Boolean(state.project.showLabels);
  if (els.chkShowNavList) {
    els.chkShowNavList.checked = state.project.showNavList !== false;
  }

  closeFactPanel({ silent: true });
  setInspectorTab(state.project.backgroundImage ? 'point' : 'bg');
  setUnsavedChanges(false);
  renderProjectTagChips();
  refreshKnownTagSuggestions();
  resetZoom();
  setMode(state.isSharedView ? 'present' : state.mode);
  renderAll();
}

function setUnsavedChanges(dirty) {
  state.hasUnsavedCloudChanges = Boolean(dirty);
  if (!els.unsavedBanner) return;
  const shouldShow =
    state.hasUnsavedCloudChanges &&
    state.view === 'editor' &&
    !state.isSharedView &&
    isApprovedUser();
  els.unsavedBanner.classList.toggle('hidden', !shouldShow);
}

function updateAuthUi() {
  if (!els.authDot || !els.authBtnLabel) return;
  if (state.user) {
    els.authDot.classList.toggle('online', isApprovedUser());
    els.authBtnLabel.textContent = state.user.label;
    els.btnAuth.title = `Inloggad som ${state.user.label} – klicka för att byta konto eller logga ut`;
    els.btnAdmin.classList.toggle('hidden', !state.user.isAdmin);
  } else {
    els.authDot.classList.remove('online');
    els.authBtnLabel.textContent = 'Logga in';
    els.btnAuth.title = 'Logga in med ditt anonyma lärarkonto';
    els.btnAdmin.classList.add('hidden');
  }
}

function isFavoriteProject(publishedId) {
  if (!publishedId || !state.user || !Array.isArray(state.user.favorites)) return false;
  return state.user.favorites.includes(publishedId);
}

async function toggleFavoriteProject(publishedId, title = '') {
  if (!publishedId || !state.user) return;
  const current = Array.isArray(state.user.favorites) ? [...state.user.favorites] : [];
  const exists = current.includes(publishedId);
  const next = exists ? current.filter((id) => id !== publishedId) : [...current, publishedId];

  // Optimistisk uppdatering för blixtsnabb känsla
  state.user.favorites = next;
  if (state.view === 'home') await renderHomeView();
  if (!els.projectsModalBackdrop.classList.contains('hidden')) await renderLibrary();

  try {
    state.user.favorites = await saveUserFavorites(next);
    showToast(
      exists
        ? `Tog bort "${title || 'bilden'}" från dina favoriter`
        : `★ Sparade "${title || 'bilden'}" i Mitt material!`
    );
  } catch (err) {
    state.user.favorites = current;
    showToast('Kunde inte spara favoriten just nu.');
    console.error(err);
    if (state.view === 'home') await renderHomeView();
    if (!els.projectsModalBackdrop.classList.contains('hidden')) await renderLibrary();
  }
}

/* ---------- Saving ---------- */

function scheduleSave() {
  if (state.isSharedView || !state.project) return;
  if (state.user?.uid && !state.project.localOwnerUid) {
    state.project.localOwnerUid = state.user.uid;
  }
  setUnsavedChanges(true);
  els.saveIndicator.textContent = 'Sparar lokalt...';
  clearTimeout(state.saveTimer);
  state.saveTimer = setTimeout(async () => {
    try {
      await saveProjectLocal(state.project);
      els.saveIndicator.textContent = 'Osparad i molnet';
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

  closeInfoModal();
  closeFactPanel({ silent: true });
  closeHelpPopover();
  updateNavSidebarVisibility();
  renderAll();
  setTimeout(() => renderArrows(), 240);
}

function setInspectorTab(tab) {
  closeHelpPopover();
  state.inspectorTab = tab === 'bg' ? 'bg' : 'point';
  const isBg = state.inspectorTab === 'bg';
  if (els.tabInspectorBg && els.tabInspectorPoint) {
    els.tabInspectorBg.classList.toggle('active', isBg);
    els.tabInspectorBg.setAttribute('aria-selected', String(isBg));
    els.tabInspectorPoint.classList.toggle('active', !isBg);
    els.tabInspectorPoint.setAttribute('aria-selected', String(!isBg));
  }
  if (els.inspectorBgPane && els.inspectorPointPane) {
    els.inspectorBgPane.classList.toggle('hidden', !isBg);
    els.inspectorPointPane.classList.toggle('hidden', isBg);
  }
}

function updateNavSidebarVisibility() {
  if (!els.navSidebar) return;
  const isEdit = state.mode === 'edit';
  const hasBg = Boolean(state.project?.backgroundImage);
  const count = state.project?.hotspots?.length || 0;
  const showInPresent = hasBg && count > 0 && state.project?.showNavList !== false;
  const shouldShow = isEdit || showInPresent;

  els.navSidebar.classList.toggle('hidden', !shouldShow);
  els.navSidebar.classList.toggle('collapsed', state.navSidebarCollapsed);
  if (els.btnToggleNavSidebar) {
    els.btnToggleNavSidebar.textContent = state.navSidebarCollapsed ? '»' : '«';
    els.btnToggleNavSidebar.title = state.navSidebarCollapsed ? 'Visa punktlista' : 'Fäll ihop punktlista';
    els.btnToggleNavSidebar.setAttribute(
      'aria-label',
      state.navSidebarCollapsed ? 'Visa punktlista' : 'Fäll ihop punktlista'
    );
    els.btnToggleNavSidebar.setAttribute('aria-expanded', String(!state.navSidebarCollapsed));
  }
}

/* ---------- Tvåvägs hover-synk (Lista ↔ Bild) ---------- */

function applyHoverClasses() {
  const hid = state.hoveredHotspotId;
  els.hotspotsLayer.querySelectorAll('.hotspot-pin').forEach((el) => {
    el.classList.toggle('is-hovered', Boolean(hid && el.dataset.id === hid));
  });
  if (els.arrowsLayer) {
    els.arrowsLayer.querySelectorAll('g[data-hotspot-id]').forEach((g) => {
      g.classList.toggle('is-hovered', Boolean(hid && g.getAttribute('data-hotspot-id') === hid));
    });
  }
  els.hotspotList.querySelectorAll('.hotspot-list-item').forEach((li) => {
    li.classList.toggle('is-hovered', Boolean(hid && li.dataset.hotspotId === hid));
  });
}

function setHoveredHotspot(id, source = 'list') {
  if (state.hoveredHotspotId === id) return;
  state.hoveredHotspotId = id;
  applyHoverClasses();
  if (source === 'stage' && id && !state.navSidebarCollapsed) {
    const li = els.hotspotList.querySelector(
      `.hotspot-list-item[data-hotspot-id="${CSS.escape(id)}"]`
    );
    if (li) {
      li.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }
}

function clearHoveredHotspot(id) {
  if (id && state.hoveredHotspotId !== id) return;
  if (!state.hoveredHotspotId) return;
  state.hoveredHotspotId = null;
  applyHoverClasses();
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
  renderArrows();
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

function renderArrows() {
  if (!els.arrowsLayer || !state.project?.backgroundImage) return;
  const w = els.stageImage.clientWidth;
  const h = els.stageImage.clientHeight;
  els.arrowsLayer.innerHTML = '';
  if (!w || !h) return;

  els.arrowsLayer.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const pinScale = round3(1 / Math.pow(state.zoom, 0.72));
  const svgNS = 'http://www.w3.org/2000/svg';

  const activePresentId =
    state.mode === 'present' && state.modalIndex >= 0
      ? state.project.hotspots[state.modalIndex]?.id || null
      : null;

  els.imageFrame.classList.toggle('has-open-fact', Boolean(activePresentId));

  state.project.hotspots.forEach((hs, idx) => {
    const arrows = Array.isArray(hs.arrows) ? hs.arrows : [];
    if (!arrows.length) return;

    const color = hs.color || '#2563eb';
    const x1 = (hs.x / 100) * w;
    const y1 = (hs.y / 100) * h;

    arrows.forEach((arrow) => {
      const x2 = (arrow.x / 100) * w;
      const y2 = (arrow.y / 100) * h;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.hypot(dx, dy);
      if (dist < 4) return;

      const angle = Math.atan2(dy, dx);
      const headLen = 14 * pinScale;
      const headHalfW = 6.5 * pinScale;
      const strokeW = 3.5 * pinScale;
      const haloW = 7.5 * pinScale;

      const lineEndX = x2 - Math.cos(angle) * (headLen * 0.72);
      const lineEndY = y2 - Math.sin(angle) * (headLen * 0.72);

      const leftX = x2 - headLen * Math.cos(angle) + headHalfW * Math.sin(angle);
      const leftY = y2 - headLen * Math.sin(angle) - headHalfW * Math.cos(angle);
      const rightX = x2 - headLen * Math.cos(angle) - headHalfW * Math.sin(angle);
      const rightY = y2 - headLen * Math.sin(angle) + headHalfW * Math.cos(angle);
      const pts = `${x2.toFixed(1)},${y2.toFixed(1)} ${leftX.toFixed(1)},${leftY.toFixed(1)} ${rightX.toFixed(1)},${rightY.toFixed(1)}`;

      const g = document.createElementNS(svgNS, 'g');
      g.setAttribute('data-hotspot-id', hs.id);
      if (state.hoveredHotspotId === hs.id) g.classList.add('is-hovered');
      if (activePresentId === hs.id) g.classList.add('active-fact');

      // Bred osynlig klickyta längs hela pilen så var man än trycker på pilen funkar det!
      const hitLine = document.createElementNS(svgNS, 'line');
      hitLine.setAttribute('x1', x1.toFixed(1));
      hitLine.setAttribute('y1', y1.toFixed(1));
      hitLine.setAttribute('x2', x2.toFixed(1));
      hitLine.setAttribute('y2', y2.toFixed(1));
      hitLine.setAttribute('class', 'arrow-hit-path');

      const haloLine = document.createElementNS(svgNS, 'line');
      haloLine.setAttribute('x1', x1.toFixed(1));
      haloLine.setAttribute('y1', y1.toFixed(1));
      haloLine.setAttribute('x2', lineEndX.toFixed(1));
      haloLine.setAttribute('y2', lineEndY.toFixed(1));
      haloLine.setAttribute('stroke-width', haloW.toFixed(1));
      haloLine.setAttribute('class', 'arrow-halo-path');

      const mainLine = document.createElementNS(svgNS, 'line');
      mainLine.setAttribute('x1', x1.toFixed(1));
      mainLine.setAttribute('y1', y1.toFixed(1));
      mainLine.setAttribute('x2', lineEndX.toFixed(1));
      mainLine.setAttribute('y2', lineEndY.toFixed(1));
      mainLine.setAttribute('stroke', color);
      mainLine.setAttribute('stroke-width', strokeW.toFixed(1));
      mainLine.setAttribute('class', 'arrow-main-path');

      const headHalo = document.createElementNS(svgNS, 'polygon');
      headHalo.setAttribute('points', pts);
      headHalo.setAttribute('class', 'arrow-head-halo');

      const headFill = document.createElementNS(svgNS, 'polygon');
      headFill.setAttribute('points', pts);
      headFill.setAttribute('fill', color);
      headFill.setAttribute('class', 'arrow-head-fill');

      const onArrowClick = (e) => {
        e.stopPropagation();
        if (state.mode === 'present') {
          openInfoModal(idx);
        } else {
          state.selectedHotspotId = hs.id;
          setInspectorTab('point');
          renderAll();
        }
      };

      const onArrowEnter = () => setHoveredHotspot(hs.id, 'stage');
      const onArrowLeave = () => clearHoveredHotspot(hs.id);

      hitLine.addEventListener('click', onArrowClick);
      headFill.addEventListener('click', onArrowClick);
      hitLine.addEventListener('pointerenter', onArrowEnter);
      hitLine.addEventListener('pointerleave', onArrowLeave);
      headFill.addEventListener('pointerenter', onArrowEnter);
      headFill.addEventListener('pointerleave', onArrowLeave);

      g.append(hitLine, haloLine, headHalo, mainLine, headFill);
      els.arrowsLayer.appendChild(g);
    });
  });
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

  if (!hasBg) {
    if (els.arrowsLayer) els.arrowsLayer.innerHTML = '';
    return;
  }

  applyZoomTransform();

  if (els.stageImage.getAttribute('src') !== state.project.backgroundImage) {
    els.stageImage.src = state.project.backgroundImage;
  }

  els.hotspotsLayer.innerHTML = '';

  const activePresentId =
    state.mode === 'present' && state.modalIndex >= 0
      ? state.project.hotspots[state.modalIndex]?.id || null
      : null;

  els.imageFrame.classList.toggle('has-open-fact', Boolean(activePresentId));

  state.project.hotspots.forEach((hs, idx) => {
    const shape = hs.shape || 'circle';
    const size = hs.size || 'md';
    const numText = String(idx + 1);

    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = `hotspot-pin shape-${shape} size-${size}`;
    if (hs.pulse !== false) pin.classList.add('pulse');
    if (state.mode === 'edit' && hs.id === state.selectedHotspotId) {
      pin.classList.add('selected');
    }
    if (state.mode === 'present' && hs.id === activePresentId) {
      pin.classList.add('active-fact');
    }
    if (state.mode === 'present' && state.visitedIds.has(hs.id)) {
      pin.classList.add('visited');
    }
    if (state.hoveredHotspotId === hs.id) {
      pin.classList.add('is-hovered');
    }

    pin.style.left = `${hs.x}%`;
    pin.style.top = `${hs.y}%`;
    pin.style.setProperty('--pin-color', hs.color || '#2563eb');
    pin.dataset.id = hs.id;
    pin.title = hs.title || `Punkt ${idx + 1}`;
    pin.setAttribute('aria-label', hs.title || `Punkt ${idx + 1}`);

    if (shape === 'ring') {
      const badge = document.createElement('span');
      badge.className = 'pin-corner-badge';
      badge.textContent = numText;
      pin.appendChild(badge);
    } else if (shape === 'box') {
      pin.style.width = `${hs.width || 12}%`;
      pin.style.height = `${hs.height || 10}%`;
      const badge = document.createElement('span');
      badge.className = 'pin-corner-badge';
      badge.textContent = numText;
      pin.appendChild(badge);

      if (state.mode === 'edit') {
        const resizer = document.createElement('span');
        resizer.className = 'box-resize-handle';
        resizer.title = 'Dra för att ändra rutans storlek';
        setupBoxResize(resizer, pin, hs);
        pin.appendChild(resizer);
      }
    } else if (shape === 'label') {
      const numSpan = document.createElement('span');
      numSpan.className = 'label-pill-num';
      numSpan.textContent = numText;
      const textSpan = document.createElement('span');
      textSpan.className = 'label-pill-text';
      textSpan.textContent = hs.title || `Punkt ${numText}`;
      pin.append(numSpan, textSpan);
    } else {
      pin.textContent = getPinContent(hs, idx);
    }

    if (hs.title && shape !== 'label') {
      const tag = document.createElement('span');
      tag.className = state.project.showLabels
        ? 'hotspot-label-tag'
        : 'hotspot-label-tag hotspot-hover-tip';
      tag.textContent = hs.title;
      pin.appendChild(tag);
    }

    setupPinInteraction(pin, hs, idx);
    els.hotspotsLayer.appendChild(pin);

    // Dragbara spets-handtag för alla pekpilar i Redigeringsläge (360° fri placering!)
    if (state.mode === 'edit' && Array.isArray(hs.arrows)) {
      hs.arrows.forEach((arrow, aIdx) => {
        const handle = document.createElement('button');
        handle.type = 'button';
        handle.className = 'arrow-tip-handle';
        handle.style.left = `${arrow.x}%`;
        handle.style.top = `${arrow.y}%`;
        handle.style.setProperty('--pin-color', hs.color || '#2563eb');
        handle.title = `Dra pilspets ${aIdx + 1} för "${hs.title || `Punkt ${numText}`}"`;
        handle.setAttribute('aria-label', `Flytta pilspets ${aIdx + 1}`);
        setupArrowTipDrag(handle, hs, arrow);
        els.hotspotsLayer.appendChild(handle);
      });
    }
  });

  renderArrows();
}

function setupBoxResize(handle, pin, hs) {
  handle.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    handle.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const startY = e.clientY;
    const origW = hs.width || 12;
    const origH = hs.height || 10;

    const onMove = (ev) => {
      const rect = els.stageImage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dwPct = ((ev.clientX - startX) / rect.width) * 100 * 2;
      const dhPct = ((ev.clientY - startY) / rect.height) * 100 * 2;
      hs.width = round1(clamp(origW + dwPct, 4, 80));
      hs.height = round1(clamp(origH + dhPct, 4, 80));
      pin.style.width = `${hs.width}%`;
      pin.style.height = `${hs.height}%`;
    };

    const onUp = (ev) => {
      handle.releasePointerCapture(ev.pointerId);
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onUp);
      handle.removeEventListener('pointercancel', onUp);
      state.selectedHotspotId = hs.id;
      setInspectorTab('point');
      scheduleSave();
      renderAll();
    };

    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
    handle.addEventListener('pointercancel', onUp);
  });
}

function setupArrowTipDrag(handle, hs, arrow) {
  handle.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    handle.setPointerCapture(e.pointerId);
    handle.classList.add('dragging');
    state.selectedHotspotId = hs.id;
    setInspectorTab('point');

    const onMove = (ev) => {
      const rect = els.stageImage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      arrow.x = round1(clamp(((ev.clientX - rect.left) / rect.width) * 100, 1, 99));
      arrow.y = round1(clamp(((ev.clientY - rect.top) / rect.height) * 100, 1, 99));
      handle.style.left = `${arrow.x}%`;
      handle.style.top = `${arrow.y}%`;
      renderArrows();
    };

    const onUp = (ev) => {
      handle.releasePointerCapture(ev.pointerId);
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onUp);
      handle.removeEventListener('pointercancel', onUp);
      handle.classList.remove('dragging');
      scheduleSave();
      renderAll();
    };

    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
    handle.addEventListener('pointercancel', onUp);
  });
}

function setupPinInteraction(pin, hs, idx) {
  pin.addEventListener('pointerenter', () => setHoveredHotspot(hs.id, 'stage'));
  pin.addEventListener('pointerleave', () => clearHoveredHotspot(hs.id));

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
      renderArrows();
    };

    const onUp = (ev) => {
      pin.releasePointerCapture(ev.pointerId);
      pin.removeEventListener('pointermove', onMove);
      pin.removeEventListener('pointerup', onUp);
      pin.removeEventListener('pointercancel', onUp);
      pin.classList.remove('dragging');

      state.selectedHotspotId = hs.id;
      setInspectorTab('point');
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
  updateNavSidebarVisibility();

  const isEdit = state.mode === 'edit';
  const activePresentId =
    !isEdit && state.modalIndex >= 0 ? list[state.modalIndex]?.id || null : null;

  list.forEach((hs, idx) => {
    const li = document.createElement('li');
    li.className = 'hotspot-list-item';
    li.dataset.hotspotId = hs.id;
    li.style.setProperty('--item-color', hs.color || '#2563eb');

    const isActive = isEdit ? hs.id === state.selectedHotspotId : hs.id === activePresentId;
    if (isActive) li.classList.add('active');
    if (hs.id === state.hoveredHotspotId) li.classList.add('is-hovered');

    const dot = document.createElement('span');
    dot.className = 'list-dot';
    dot.style.background = hs.color || '#2563eb';
    dot.textContent = getPinContent(hs, idx);

    const main = document.createElement('div');
    main.className = 'list-item-main';

    const title = document.createElement('span');
    title.className = 'list-title';
    title.textContent = hs.title || `Punkt ${idx + 1}`;
    main.appendChild(title);

    if (isEdit) {
      const hasBody = Boolean(hs.body && hs.body.trim());
      const hasImg = Boolean(hs.image);
      const hasYt = Boolean(extractYoutubeId(hs.youtubeUrl || ''));
      const hasLink = Boolean(sanitizeHttpUrl(hs.linkUrl || ''));
      const hasArrows = Array.isArray(hs.arrows) && hs.arrows.length > 0;
      const isEmpty = !hasBody && !hasImg && !hasYt && !hasLink;

      const meta = document.createElement('div');
      meta.className = 'list-meta-row';
      if (isEmpty) {
        const emptyBadge = document.createElement('span');
        emptyBadge.className = 'list-empty-badge';
        emptyBadge.textContent = 'Saknar text';
        meta.appendChild(emptyBadge);
      } else {
        if (hasBody) {
          const c = document.createElement('span');
          c.className = 'list-media-chip';
          c.title = 'Har text';
          c.textContent = '📝';
          meta.appendChild(c);
        }
        if (hasImg) {
          const c = document.createElement('span');
          c.className = 'list-media-chip';
          c.title = 'Har bild';
          c.textContent = '📷';
          meta.appendChild(c);
        }
        if (hasYt) {
          const c = document.createElement('span');
          c.className = 'list-media-chip';
          c.title = 'Har YouTube-video';
          c.textContent = '▶';
          meta.appendChild(c);
        }
        if (hasLink) {
          const c = document.createElement('span');
          c.className = 'list-media-chip';
          c.title = 'Har länk';
          c.textContent = '🔗';
          meta.appendChild(c);
        }
      }
      if (hasArrows) {
        const c = document.createElement('span');
        c.className = 'list-media-chip';
        c.title = 'Har pekpil';
        c.textContent = '↗';
        meta.appendChild(c);
      }
      main.appendChild(meta);
    }

    li.append(dot, main);

    if (!isEdit && state.visitedIds.has(hs.id)) {
      const check = document.createElement('span');
      check.className = 'list-visited-check';
      check.title = 'Utforskad';
      check.setAttribute('aria-label', 'Utforskad');
      check.textContent = '✓';
      li.appendChild(check);
    }

    li.addEventListener('pointerenter', () => setHoveredHotspot(hs.id, 'list'));
    li.addEventListener('pointerleave', () => clearHoveredHotspot(hs.id));
    li.addEventListener('click', () => {
      if (state.mode === 'present') {
        openInfoModal(idx);
      } else {
        state.selectedHotspotId = hs.id;
        setInspectorTab('point');
        renderAll();
      }
    });

    els.hotspotList.appendChild(li);
  });
}

function renderInspectorEditor() {
  const hs = getSelectedHotspot();
  els.hotspotEditor.classList.toggle('hidden', !hs);
  if (els.hotspotEditorEmpty) {
    els.hotspotEditorEmpty.classList.toggle('hidden', Boolean(hs));
  }
  if (!hs) return;

  const idx = state.project.hotspots.findIndex((item) => item.id === hs.id);
  els.btnMoveUp.disabled = idx <= 0;
  els.btnMoveDown.disabled = idx >= state.project.hotspots.length - 1;

  if (document.activeElement !== els.hsTitle) els.hsTitle.value = hs.title || '';
  if (document.activeElement !== els.hsBody) els.hsBody.value = hs.body || '';

  const shape = hs.shape || 'circle';
  const size = hs.size || 'md';
  els.hsShape.value = shape;
  els.hsMarkerType.value = hs.markerType || 'number';
  els.hsMarkerTypeField.classList.toggle('hidden', shape !== 'circle');
  els.hsIconField.classList.toggle('hidden', shape !== 'circle' || hs.markerType !== 'icon');
  els.hsSizeField.classList.toggle('hidden', shape === 'box');
  els.hsSizeGroup.querySelectorAll('.size-toggle-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.size === size);
  });
  els.hsPulse.checked = hs.pulse !== false;

  // Pekpilar / Träd-chips
  const arrows = Array.isArray(hs.arrows) ? hs.arrows : [];
  els.hsArrowsList.innerHTML = '';
  arrows.forEach((arrow, aIdx) => {
    const chip = document.createElement('span');
    chip.className = 'tag-chip';
    const label = document.createElement('span');
    label.textContent = `↗ Pil ${aIdx + 1}`;
    const rmBtn = document.createElement('button');
    rmBtn.type = 'button';
    rmBtn.className = 'tag-chip-remove';
    rmBtn.title = `Ta bort pil ${aIdx + 1}`;
    rmBtn.textContent = '×';
    rmBtn.addEventListener('click', () => {
      hs.arrows = hs.arrows.filter((a) => a.id !== arrow.id);
      scheduleSave();
      renderAll();
    });
    chip.append(label, rmBtn);
    els.hsArrowsList.appendChild(chip);
  });
  els.hsArrowsHint.textContent = arrows.length
    ? 'Dra de små cirklarna i pilspetsarna på bilden (i valfri vinkel!). Klicka "+ Lägg till pil" för fler grenar.'
    : 'Lägg till 1 eller flera pilar och dra pilspetsen dit du vill – perfekt för att peka utan att täcka detaljer!';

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

/* ---------- Faktapanel (Elevläge) & Info-modal (Förhandsvisning i redigerare) ---------- */

function populateInfoSurface(targets, hs, idx, total) {
  targets.badge.style.background = hs.color || '#2563eb';
  targets.badge.textContent = getPinContent(hs, idx);
  targets.title.textContent = hs.title || `Punkt ${idx + 1}`;
  targets.text.textContent = hs.body || 'Ingen text inlagd ännu.';

  if (hs.image) {
    targets.image.src = hs.image;
    targets.image.alt = hs.title || '';
    targets.image.classList.remove('hidden');
  } else {
    targets.image.classList.add('hidden');
  }

  const ytId = extractYoutubeId(hs.youtubeUrl || '');
  if (ytId) {
    targets.video.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${ytId}" title="YouTube-video" allowfullscreen></iframe>`;
    targets.video.classList.remove('hidden');
  } else {
    targets.video.innerHTML = '';
    targets.video.classList.add('hidden');
  }

  const cleanLink = sanitizeHttpUrl(hs.linkUrl || '');
  if (cleanLink) {
    targets.link.href = cleanLink;
    targets.link.textContent = `${hs.linkLabel || 'Öppna länk'} ↗`;
    targets.link.classList.remove('hidden');
  } else {
    targets.link.classList.add('hidden');
  }

  targets.step.textContent = `${idx + 1} / ${total}`;
  targets.prevBtn.style.visibility = total > 1 ? 'visible' : 'hidden';
  targets.nextBtn.style.visibility = total > 1 ? 'visible' : 'hidden';
}

function openInfoModal(index) {
  const list = state.project?.hotspots || [];
  if (!list.length) return;

  state.modalIndex = (index + list.length) % list.length;
  const hs = list[state.modalIndex];

  if (state.mode === 'present') {
    state.visitedIds.add(hs.id);

    populateInfoSurface(
      {
        badge: els.factPanelBadge,
        title: els.factPanelTitle,
        image: els.factPanelImage,
        video: els.factPanelVideo,
        text: els.factPanelText,
        link: els.factPanelLink,
        step: els.factPanelStep,
        prevBtn: els.btnFactPrev,
        nextBtn: els.btnFactNext
      },
      hs,
      state.modalIndex,
      list.length
    );

    els.presentCounter.textContent = `Punkt ${state.modalIndex + 1} av ${list.length}: ${hs.title || ''}`;
    const wasOpen = els.factPanel.classList.contains('open');
    els.factPanel.classList.add('open');
    els.factPanel.setAttribute('aria-hidden', 'false');

    renderStage();
    renderHotspotList();
    renderPresentMeta();

    // Rita om pilarna efter att bilden skalats dynamiskt bredvid faktapanelen
    if (!wasOpen) {
      setTimeout(() => renderArrows(), 260);
    }
    if (window.innerWidth <= 960) {
      els.factPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    return;
  }

  // Dubbelklick i redigeringsläget öppnar förhandsvisnings-modalen
  populateInfoSurface(
    {
      badge: els.infoModalBadge,
      title: els.infoModalTitle,
      image: els.infoModalImage,
      video: els.infoModalVideo,
      text: els.infoModalText,
      link: els.infoModalLink,
      step: els.infoModalStep,
      prevBtn: els.btnModalPrev,
      nextBtn: els.btnModalNext
    },
    hs,
    state.modalIndex,
    list.length
  );

  els.infoModalBackdrop.classList.remove('hidden');
}

function closeFactPanel({ silent = false } = {}) {
  if (!els.factPanel) return;
  const wasOpen = els.factPanel.classList.contains('open');
  els.factPanel.classList.remove('open');
  els.factPanel.setAttribute('aria-hidden', 'true');
  els.factPanelVideo.innerHTML = '';
  if (els.imageFrame) {
    els.imageFrame.classList.remove('has-open-fact');
  }
  if (state.mode === 'present') {
    state.modalIndex = -1;
    if (els.presentCounter) {
      els.presentCounter.textContent = 'Klicka på en punkt i bilden';
    }
  }
  if (wasOpen && !silent) {
    renderStage();
    renderHotspotList();
    setTimeout(() => renderArrows(), 260);
  }
}

function closeInfoModal() {
  els.infoModalBackdrop.classList.add('hidden');
  els.infoModalVideo.innerHTML = '';
}

/* ---------- Hjälpruta för inställningar (klickbart i-märke) ---------- */

let activeHelpBtn = null;

function closeHelpPopover() {
  if (activeHelpBtn) {
    activeHelpBtn.classList.remove('active');
    activeHelpBtn = null;
  }
  if (els.helpPopover) {
    els.helpPopover.classList.add('hidden');
  }
}

function toggleHelpPopover(btn) {
  const key = btn?.dataset?.helpKey;
  const info = key ? HELP_TEXTS[key] : null;
  if (!info || !els.helpPopover) return;

  if (activeHelpBtn === btn && !els.helpPopover.classList.contains('hidden')) {
    closeHelpPopover();
    return;
  }

  closeHelpPopover();
  activeHelpBtn = btn;
  btn.classList.add('active');

  els.helpPopoverTitle.textContent = info.title;
  els.helpPopoverBody.textContent = info.body;
  els.helpPopover.classList.remove('hidden');

  // Positionera smart bredvid/under (i)-knappen men alltid säkert innanför skärmkanten
  const rect = btn.getBoundingClientRect();
  const popRect = els.helpPopover.getBoundingClientRect();
  const margin = 12;

  let left = rect.left + rect.width / 2 - popRect.width / 2;
  left = clamp(left, margin, window.innerWidth - popRect.width - margin);

  let top = rect.bottom + 8;
  if (top + popRect.height > window.innerHeight - margin) {
    top = Math.max(margin, rect.top - popRect.height - 8);
  }

  els.helpPopover.style.left = `${Math.round(left)}px`;
  els.helpPopover.style.top = `${Math.round(top)}px`;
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
  const prevShape = state.project.hotspots[state.project.hotspots.length - 1]?.shape || 'circle';
  const prevSize = state.project.hotspots[state.project.hotspots.length - 1]?.size || 'md';

  const hs = {
    id: generateId('hs'),
    x: round1(clamp(xPct, 1, 99)),
    y: round1(clamp(yPct, 1, 99)),
    title: `Punkt ${nextNum}`,
    body: '',
    color: prevColor,
    shape: prevShape,
    size: prevSize,
    width: 12,
    height: 10,
    markerType: prevType,
    icon: 'i',
    pulse: true,
    arrows: [],
    image: '',
    youtubeUrl: '',
    linkUrl: '',
    linkLabel: ''
  };

  state.project.hotspots.push(hs);
  state.selectedHotspotId = hs.id;
  setInspectorTab('point');
  scheduleSave();
  renderAll();

  els.hsTitle.focus();
  els.hsTitle.select();
}

function deleteSelectedHotspot({ alwaysConfirm = false } = {}) {
  const hs = getSelectedHotspot();
  if (!hs) return;
  const hasContent = Boolean(
    (hs.body && hs.body.trim()) ||
      hs.image ||
      (hs.youtubeUrl && hs.youtubeUrl.trim()) ||
      (hs.linkUrl && hs.linkUrl.trim())
  );
  if (alwaysConfirm || hasContent) {
    const label = hs.title || 'denna punkt';
    const msg = hasContent
      ? `Vill du radera punkten "${label}"? Text och media i punkten går inte att ångra.`
      : `Vill du radera punkten "${label}"?`;
    if (!confirm(msg)) {
      return;
    }
  }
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
  const allLocalProjects = await getAllProjects();

  // Tyst lånedatorskydd: visa bara lokala utkast som tillhör inloggad användare (eller äldre utan ägare)
  const localProjects = state.user
    ? allLocalProjects.filter((p) => !p.localOwnerUid || p.localOwnerUid === state.user.uid)
    : allLocalProjects;

  // Slå ihop: (1) lokala utkast/bilder, (2) egna publicerade molnbilder, (3) stjärnmarkerade kollegabilder (favoriter ★)
  const merged = [...localProjects];
  if (state.user) {
    els.myMaterialAuthHint.textContent = `Inloggad som ${state.user.label}`;
    const localPubIds = new Set(localProjects.map((p) => p.publishedId).filter(Boolean));
    const favIds = new Set(state.user.favorites || []);

    // Egna molnbilder skapade på annan dator
    state.cloudProjects
      .filter((p) => p.ownerUid === state.user.uid && !localPubIds.has(p.publishedId))
      .forEach((cloudProj) => merged.push({ ...cloudProj, _cloudOnly: true }));

    // Lånade favoriter (★) från kollegor (endast färdigpublicerade bilder)
    state.cloudProjects
      .filter(
        (p) =>
          p.isDraft !== true &&
          p.ownerUid !== state.user.uid &&
          p.sharedWithColleagues !== false &&
          favIds.has(p.publishedId)
      )
      .forEach((favProj) => merged.push({ ...favProj, _isFavorite: true }));
  } else {
    els.myMaterialAuthHint.textContent = 'Logga in för att synka dina bilder mellan datorer';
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
      : '<p class="muted-note">Inga sparade bilder ännu. Klicka <strong>+ Skapa ny bild</strong> eller stjärnmarkera (★) en kollegas bild!</p>';
    return;
  }

  filtered.forEach((proj) => {
    const card = document.createElement('div');
    card.className = 'project-card';
    if (
      state.view === 'editor' &&
      state.project &&
      (proj.id === state.project.id || (proj.publishedId && proj.publishedId === state.project.publishedId))
    ) {
      card.classList.add('current');
    }

    // Lånad favoritbild från kollega
    if (proj._isFavorite) {
      const openForLesson = () => {
        loadProjectIntoState({ ...proj, _isFavorite: undefined });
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

      const starBtn = document.createElement('button');
      starBtn.type = 'button';
      starBtn.className = 'fav-star-btn active';
      starBtn.title = 'Ta bort från dina favoriter i Mitt material';
      starBtn.textContent = '★';
      starBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFavoriteProject(proj.publishedId, proj.title);
      });
      thumb.appendChild(starBtn);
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
      metaDiv.textContent = `Från ${proj.ownerLabel || 'Kollega'} · ${(proj.hotspots || []).length} punkter`;

      const badges = document.createElement('div');
      badges.className = 'project-card-badges';
      const favBadge = document.createElement('span');
      favBadge.className = 'card-badge favorite';
      favBadge.textContent = '★ Lånad';
      badges.appendChild(favBadge);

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

      const btnShow = document.createElement('button');
      btnShow.type = 'button';
      btnShow.className = 'btn btn-primary btn-xs';
      btnShow.textContent = '👁️ Visa';
      btnShow.addEventListener('click', openForLesson);

      const btnLink = document.createElement('button');
      btnLink.type = 'button';
      btnLink.className = 'btn btn-secondary btn-xs';
      btnLink.textContent = '🔗 Elevlänk';
      btnLink.addEventListener('click', async () => {
        await navigator.clipboard.writeText(buildShareUrl(proj.publishedId));
        showToast('Elevlänken kopierades!');
      });

      const btnCopy = document.createElement('button');
      btnCopy.type = 'button';
      btnCopy.className = 'btn btn-ghost btn-xs';
      btnCopy.textContent = '📋 Kopiera';
      btnCopy.title = 'Skapa en egen redigerbar variant';
      btnCopy.addEventListener('click', async () => {
        const copy = {
          ...proj,
          _isFavorite: undefined,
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
        showToast('Kopierad till dina utkast – nu kan du redigera din egen variant!');
      });

      actions.append(btnShow, btnLink, btnCopy);
      card.append(thumb, body, actions);
      container.appendChild(card);
      return;
    }

    // Egen bild (lokalt utkast eller egen publicerad bild)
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

    const isPublishedLive = Boolean(proj.publishedId && proj.isDraft !== true);
    const isCloudDraft = Boolean(proj.publishedId && proj.isDraft === true);

    const badges = document.createElement('div');
    badges.className = 'project-card-badges';
    const statusBadge = document.createElement('span');
    statusBadge.className = isPublishedLive ? 'card-badge published' : 'card-badge';
    if (isPublishedLive) {
      statusBadge.textContent =
        proj.sharedWithColleagues === false ? '🔒 Endast via länk' : '🌐 Publicerad';
    } else if (isCloudDraft) {
      statusBadge.textContent = '📝 Sparat utkast';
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
    body.appendChild(info);

    // KLANTSKYDD: Opublicerade utkast (lokala eller molnsparade) får lärare rensa själva;
    // färdigpublicerade bilder i biblioteket/molnet får BARA Admin radera!
    const canDelete = !isPublishedLive || Boolean(state.user?.isAdmin);
    if (canDelete) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn danger';
      delBtn.title = isPublishedLive ? 'Radera publicerad bild (Admin)' : 'Ta bort opublicerat utkast';
      delBtn.textContent = '🗑';
      delBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const msg = isPublishedLive
          ? `Admin: Vill du radera den publicerade bilden "${proj.title || 'bilden'}" permanent från molnet?`
          : `Vill du ta bort utkastet "${proj.title || 'projektet'}"?`;
        if (!confirm(msg)) return;

        if (proj.publishedId && (isCloudDraft || state.user?.isAdmin)) {
          try {
            await deletePublishedProject(proj.publishedId, { isDraft: isCloudDraft });
            state.cloudProjects = state.cloudProjects.filter((c) => c.publishedId !== proj.publishedId);
          } catch (err) {
            showToast(err.message);
            return;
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
        showToast(isPublishedLive ? 'Publicerad bild raderad.' : 'Utkastet togs bort.');
      });
      body.appendChild(delBtn);
    }

    const actions = document.createElement('div');
    actions.className = 'project-card-actions';

    const btnOpen = document.createElement('button');
    btnOpen.type = 'button';
    btnOpen.className = 'btn btn-secondary btn-xs';
    btnOpen.textContent = 'Redigera';
    btnOpen.addEventListener('click', openProject);
    actions.appendChild(btnOpen);

    if (isPublishedLive) {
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
  // Visa enbart kollegors färdigpublicerade bilder (aldrig utkast!) som markerats för kollegadelning
  const colleagueProjects = state.cloudProjects.filter((p) => {
    if (p.isDraft === true) return false;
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

    // Favoritstjärna (★) för att låna kollegans bild till sitt eget "Mitt material"
    const isFav = isFavoriteProject(proj.publishedId);
    const starBtn = document.createElement('button');
    starBtn.type = 'button';
    starBtn.className = isFav ? 'fav-star-btn active' : 'fav-star-btn';
    starBtn.title = isFav
      ? 'Sparad i Mitt material – klicka för att ta bort'
      : 'Stjärnmarkera för att låna till Mitt material';
    starBtn.textContent = isFav ? '★' : '☆';
    starBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFavoriteProject(proj.publishedId, proj.title);
    });
    thumb.appendChild(starBtn);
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

/* ---------- Admin-panel (endast Viktor) ---------- */

async function refreshAdminUsers() {
  if (!state.user?.isAdmin) return;
  try {
    state.adminUsers = await fetchAllUsersForAdmin();
    updateAdminBadge();
  } catch (err) {
    console.warn('Kunde inte hämta användarlista för Admin:', err);
  }
}

function updateAdminBadge() {
  if (!els.adminPendingBadge) return;
  const pendingCount = state.adminUsers.filter((u) => u.status === 'pending').length;
  els.adminPendingBadge.textContent = String(pendingCount);
  els.adminPendingBadge.classList.toggle('hidden', pendingCount === 0);
}

async function openAdminModal(defaultTab = 'users') {
  if (!state.user?.isAdmin) return;
  state.adminTab = defaultTab;
  els.adminModalBackdrop.classList.remove('hidden');
  els.adminModalBody.innerHTML = '<p class="muted-note">Laddar admin-data...</p>';
  updateAdminTabsUi();

  await Promise.all([refreshAdminUsers(), refreshCloudProjects()]);
  renderAdminModal();
}

function updateAdminTabsUi() {
  const map = {
    users: els.adminTabUsers,
    images: els.adminTabImages,
    transfer: els.adminTabTransfer
  };
  Object.entries(map).forEach(([key, btn]) => {
    const active = state.adminTab === key;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
}

function renderAdminModal() {
  if (!state.user?.isAdmin) return;
  updateAdminTabsUi();
  els.adminModalBody.innerHTML = '';

  if (state.adminTab === 'users') {
    renderAdminUsersTab();
  } else if (state.adminTab === 'images') {
    renderAdminImagesTab();
  } else {
    renderAdminTransferTab();
  }
}

function renderAdminUsersTab() {
  const imageCounts = new Map();
  state.cloudProjects.forEach((p) => {
    if (!p.ownerUid) return;
    imageCounts.set(p.ownerUid, (imageCounts.get(p.ownerUid) || 0) + 1);
  });

  const pending = state.adminUsers.filter((u) => u.status === 'pending');
  const active = state.adminUsers.filter((u) => u.status === 'approved');
  const disabled = state.adminUsers.filter((u) => u.status === 'disabled');

  const buildUserList = (title, list, emptyText) => {
    const h = document.createElement('h3');
    h.className = 'admin-section-title';
    h.textContent = `${title} (${list.length})`;
    els.adminModalBody.appendChild(h);

    if (!list.length) {
      const p = document.createElement('p');
      p.className = 'muted-note';
      p.style.marginBottom = '18px';
      p.textContent = emptyText;
      els.adminModalBody.appendChild(p);
      return;
    }

    const wrap = document.createElement('div');
    wrap.className = 'admin-list';

    list.forEach((u) => {
      const row = document.createElement('div');
      row.className = u.status === 'pending' ? 'admin-row pending-row' : 'admin-row';

      const info = document.createElement('div');
      info.className = 'admin-row-info';

      const count = imageCounts.get(u.uid) || 0;
      const pillClass = u.isAdmin ? 'admin' : u.status;
      const pillText = u.isAdmin
        ? 'Admin'
        : u.status === 'approved'
          ? 'Godkänd'
          : u.status === 'pending'
            ? 'Väntar'
            : 'Spärrad';

      const textBox = document.createElement('div');
      textBox.innerHTML = `
        <div class="admin-row-title">${escapeHtml(u.label)} <span class="status-pill ${pillClass}">${pillText}</span></div>
        <div class="admin-row-meta">Användarnamn: <code>${escapeHtml(u.username)}</code> · ${count} publicerade bilder</div>
      `;
      info.appendChild(textBox);

      const actions = document.createElement('div');
      actions.className = 'admin-row-actions';

      if (!u.isAdmin) {
        if (u.status === 'pending') {
          const btnApprove = document.createElement('button');
          btnApprove.type = 'button';
          btnApprove.className = 'btn btn-primary btn-xs';
          btnApprove.textContent = '✓ Godkänn';
          btnApprove.addEventListener('click', async () => {
            await setUserApprovalStatus(u.uid, 'approved');
            await refreshAdminUsers();
            renderAdminModal();
            showToast(`${u.label} är nu godkänd!`);
          });

          const btnDeny = document.createElement('button');
          btnDeny.type = 'button';
          btnDeny.className = 'btn btn-ghost btn-xs';
          btnDeny.style.color = '#dc2626';
          btnDeny.textContent = '✕ Neka';
          btnDeny.addEventListener('click', async () => {
            await setUserApprovalStatus(u.uid, 'disabled');
            await refreshAdminUsers();
            renderAdminModal();
            showToast(`${u.label} nekades.`);
          });
          actions.append(btnApprove, btnDeny);
        } else if (u.status === 'approved') {
          const btnDisable = document.createElement('button');
          btnDisable.type = 'button';
          btnDisable.className = 'btn btn-secondary btn-xs';
          btnDisable.textContent = 'Spärra';
          btnDisable.addEventListener('click', async () => {
            if (!confirm(`Vill du spärra kontot "${u.label}"? (Deras publicerade bilder ligger kvar.)`)) return;
            await setUserApprovalStatus(u.uid, 'disabled');
            await refreshAdminUsers();
            renderAdminModal();
            showToast(`${u.label} spärrades.`);
          });
          actions.appendChild(btnDisable);
        } else {
          const btnEnable = document.createElement('button');
          btnEnable.type = 'button';
          btnEnable.className = 'btn btn-secondary btn-xs';
          btnEnable.textContent = 'Återaktivera';
          btnEnable.addEventListener('click', async () => {
            await setUserApprovalStatus(u.uid, 'approved');
            await refreshAdminUsers();
            renderAdminModal();
            showToast(`${u.label} är nu aktiv igen!`);
          });
          actions.appendChild(btnEnable);
        }
      }

      row.append(info, actions);
      wrap.appendChild(row);
    });

    els.adminModalBody.appendChild(wrap);
  };

  buildUserList('Väntar på godkännande', pending, 'Inga nya ansökningar just nu.');
  buildUserList('Godkända konton', active, 'Inga godkända användare ännu.');
  if (disabled.length) {
    buildUserList('Spärrade / nekade konton', disabled, '');
  }
}

function renderAdminImagesTab() {
  const h = document.createElement('h3');
  h.className = 'admin-section-title';
  h.textContent = `Alla publicerade bilder i molnet (${state.cloudProjects.length})`;
  els.adminModalBody.appendChild(h);

  if (!state.cloudProjects.length) {
    els.adminModalBody.innerHTML += '<p class="muted-note">Det finns inga publicerade bilder i molnet ännu.</p>';
    return;
  }

  const wrap = document.createElement('div');
  wrap.className = 'admin-list';

  state.cloudProjects.forEach((proj) => {
    const row = document.createElement('div');
    row.className = 'admin-row';

    const info = document.createElement('div');
    info.className = 'admin-row-info';

    if (proj.backgroundImage) {
      const img = document.createElement('img');
      img.className = 'admin-row-thumb';
      img.src = proj.backgroundImage;
      img.alt = '';
      info.appendChild(img);
    }

    const kb = estimateProjectSizeKB(proj);
    const tags = getProjectTags(proj).join(', ');
    const vis =
      proj.isDraft === true
        ? '📝 Privat utkast'
        : proj.sharedWithColleagues === false
          ? '🔒 Endast länk'
          : '🌐 Kollegabibliotek';

    const textBox = document.createElement('div');
    textBox.innerHTML = `
      <div class="admin-row-title">${escapeHtml(proj.title || 'Namnlös bild')}</div>
      <div class="admin-row-meta">
        Skapad av <strong>${escapeHtml(proj.ownerLabel || 'Okänd')}</strong> · ${vis} · ${(proj.hotspots || []).length} punkter · ~${kb} KB
        ${tags ? ` · Taggar: ${escapeHtml(tags)}` : ''}
      </div>
    `;
    info.appendChild(textBox);

    const actions = document.createElement('div');
    actions.className = 'admin-row-actions';

    const btnOpen = document.createElement('button');
    btnOpen.type = 'button';
    btnOpen.className = 'btn btn-secondary btn-xs';
    btnOpen.textContent = '👁️ Visa';
    btnOpen.addEventListener('click', () => {
      loadProjectIntoState({ ...proj });
      setView('editor');
      setMode('present');
      els.adminModalBackdrop.classList.add('hidden');
    });

    const btnDel = document.createElement('button');
    btnDel.type = 'button';
    btnDel.className = 'btn btn-ghost btn-xs';
    btnDel.style.color = '#dc2626';
    btnDel.textContent = '🗑 Radera';
    btnDel.addEventListener('click', async () => {
      if (!confirm(`Vill du permanent radera "${proj.title || 'bilden'}" (skapad av ${proj.ownerLabel || 'okänd'}) från molnet?`)) {
        return;
      }
      try {
        await deletePublishedProject(proj.publishedId);
        state.cloudProjects = state.cloudProjects.filter((c) => c.publishedId !== proj.publishedId);
        renderAdminModal();
        if (state.view === 'home') await renderHomeView();
        showToast('Bilden raderades permanent från molnet.');
      } catch (err) {
        showToast(err.message);
      }
    });

    actions.append(btnOpen, btnDel);
    row.append(info, actions);
    wrap.appendChild(row);
  });

  els.adminModalBody.appendChild(wrap);
}

function renderAdminTransferTab() {
  // Samla alla konton som äger minst en bild (även äldre konton som ännu inte skapat profil i users/)
  const ownersMap = new Map();
  state.adminUsers.forEach((u) => {
    ownersMap.set(u.uid, { uid: u.uid, label: u.label, count: 0 });
  });
  state.cloudProjects.forEach((p) => {
    if (!p.ownerUid) return;
    if (!ownersMap.has(p.ownerUid)) {
      ownersMap.set(p.ownerUid, {
        uid: p.ownerUid,
        label: p.ownerLabel || `Konto (${p.ownerUid.slice(0, 6)})`,
        count: 0
      });
    }
    ownersMap.get(p.ownerUid).count++;
  });

  const fromOptions = Array.from(ownersMap.values())
    .filter((o) => o.count > 0)
    .sort((a, b) => a.label.localeCompare(b.label, 'sv'));

  const toOptions = state.adminUsers
    .filter((u) => u.status === 'approved')
    .sort((a, b) => a.label.localeCompare(b.label, 'sv'));

  const card = document.createElement('div');
  card.className = 'transfer-card';
  card.innerHTML = `
    <div>
      <h3 style="margin:0 0 6px;font-size:15px;">🔄 Flytta bilder mellan konton</h3>
      <p class="muted-note">
        Perfekt om en kollega glömt sitt lösenord och skapat ett nytt konto (t.ex. från <code>anna</code> → <code>anna2</code>), eller om du vill flytta gamla testbilder till ditt <code>Viktor</code>-konto.
      </p>
    </div>
    <div class="field" style="margin:0;">
      <label class="field-label" for="transferFromSelect">Flytta alla publicerade bilder FRÅN:</label>
      <select id="transferFromSelect" class="select"></select>
    </div>
    <div class="field" style="margin:0;">
      <label class="field-label" for="transferToSelect">TILL nytt konto:</label>
      <select id="transferToSelect" class="select"></select>
    </div>
    <div>
      <button type="button" id="btnRunTransfer" class="btn btn-primary">Flytta bilder →</button>
    </div>
  `;

  const fromSel = card.querySelector('#transferFromSelect');
  const toSel = card.querySelector('#transferToSelect');
  const runBtn = card.querySelector('#btnRunTransfer');

  if (!fromOptions.length) {
    fromSel.innerHTML = '<option value="">Inga publicerade bilder att flytta</option>';
    runBtn.disabled = true;
  } else {
    fromOptions.forEach((o) => {
      const opt = document.createElement('option');
      opt.value = o.uid;
      opt.textContent = `${o.label} (${o.count} publicerade bilder)`;
      fromSel.appendChild(opt);
    });
  }

  if (!toOptions.length) {
    toSel.innerHTML = '<option value="">Inga godkända konton hittades</option>';
    runBtn.disabled = true;
  } else {
    toOptions.forEach((u) => {
      const opt = document.createElement('option');
      opt.value = u.uid;
      opt.dataset.label = u.label;
      opt.textContent = `${u.label} (${u.username})`;
      toSel.appendChild(opt);
    });
  }

  runBtn.addEventListener('click', async () => {
    const fromUid = fromSel.value;
    const toUid = toSel.value;
    const toLabel = toSel.selectedOptions[0]?.dataset.label || 'Lärare';
    if (!fromUid || !toUid) return;
    if (fromUid === toUid) {
      showToast('Välj två olika konton!');
      return;
    }

    const fromName = fromSel.selectedOptions[0]?.textContent || 'gamla kontot';
    if (!confirm(`Flytta alla bilder från "${fromName}" till "${toLabel}"?`)) return;

    runBtn.disabled = true;
    runBtn.textContent = 'Flyttar...';
    try {
      const moved = await transferImagesBetweenUsers(fromUid, toUid, toLabel);
      await refreshCloudProjects();
      renderAdminModal();
      showToast(`Flyttade ${moved} bilder till ${toLabel}!`);
    } catch (err) {
      showToast(err.message);
      runBtn.disabled = false;
      runBtn.textContent = 'Flytta bilder →';
    }
  });

  els.adminModalBody.appendChild(card);
}

/* ---------- Lärarinloggning ---------- */

function openAuthModal(afterAction = null) {
  state.afterLoginAction = afterAction;
  els.authModalBody.innerHTML = '';

  if (state.user) {
    const safeLabel = escapeHtml(state.user.label);
    els.authModalBody.innerHTML = `
      <div class="publish-card" style="margin-bottom:0;">
        <h3>Inloggad som ${safeLabel}</h3>
        <p>
          Dina bilder kopplas till <strong>${safeLabel}</strong>. Elever som öppnar en delad länk ser aldrig ditt användarnamn.
        </p>

        <details class="password-details" id="changePassDetails">
          <summary>🔑 Byt lösenord</summary>
          <form id="changePasswordForm" class="auth-form">
            <div>
              <label class="field-label" for="cpCurrent">Nuvarande lösenord</label>
              <input type="password" id="cpCurrent" class="input" autocomplete="current-password" required />
            </div>
            <div>
              <label class="field-label" for="cpNew">Nytt lösenord (minst 6 tecken)</label>
              <input type="password" id="cpNew" class="input" autocomplete="new-password" minlength="6" required />
            </div>
            <div>
              <label class="field-label" for="cpConfirm">Bekräfta nytt lösenord</label>
              <input type="password" id="cpConfirm" class="input" autocomplete="new-password" minlength="6" required />
            </div>
            <div id="cpErrorBox" class="auth-error hidden"></div>
            <button type="submit" id="btnSubmitChangePass" class="btn btn-primary btn-sm">
              Spara nytt lösenord
            </button>
          </form>
        </details>

        <div class="publish-actions-row">
          <button type="button" id="btnSignOutNow" class="btn btn-secondary">Logga ut / byt konto</button>
        </div>
      </div>
    `;

    const cpForm = els.authModalBody.querySelector('#changePasswordForm');
    const cpCurr = els.authModalBody.querySelector('#cpCurrent');
    const cpNew = els.authModalBody.querySelector('#cpNew');
    const cpConfirm = els.authModalBody.querySelector('#cpConfirm');
    const cpErr = els.authModalBody.querySelector('#cpErrorBox');
    const cpBtn = els.authModalBody.querySelector('#btnSubmitChangePass');

    cpForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      cpErr.classList.add('hidden');
      if (cpNew.value !== cpConfirm.value) {
        cpErr.textContent = 'De nya lösenorden matchar inte.';
        cpErr.classList.remove('hidden');
        return;
      }
      cpBtn.disabled = true;
      cpBtn.textContent = 'Sparar...';
      try {
        await changeTeacherPassword(cpCurr.value, cpNew.value);
        cpForm.reset();
        els.authModalBody.querySelector('#changePassDetails').open = false;
        showToast('Ditt lösenord har bytts! ✓');
      } catch (err) {
        cpErr.textContent = err.message;
        cpErr.classList.remove('hidden');
      } finally {
        cpBtn.disabled = false;
        cpBtn.textContent = 'Spara nytt lösenord';
      }
    });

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

/* ---------- Spara till Mitt material (trygg Spara-knapp) ---------- */

async function handleSaveToLibrary() {
  if (!state.project) return;

  const btn = els.btnSaveLibrary;
  const origHtml = btn.innerHTML;
  btn.disabled = true;
  btn.textContent = 'Sparar...';

  try {
    await saveProjectLocal(state.project);

    let savedInCloud = false;
    let isDraft = true;

    if (isCloudConfigured() && isApprovedUser()) {
      const res = await saveProjectToCloudDraft(state.project, state.user);
      state.project.publishedId = res.shareId;
      state.project.isDraft = res.isDraft;
      state.project.ownerUid = res.ownerUid;
      state.project.ownerLabel = res.ownerLabel;
      state.project.localOwnerUid = state.user.uid;
      await saveProjectLocal(state.project);
      savedInCloud = true;
      isDraft = res.isDraft;
    }

    setUnsavedChanges(false);
    els.saveIndicator.textContent = savedInCloud ? 'Sparat i biblioteket ✓' : 'Sparat lokalt ✓';

    if (savedInCloud && !isDraft) {
      els.saveModalBody.innerHTML = `
        <div class="publish-card" style="margin-bottom:0;">
          <h3>Ändringarna är sparade! ✓</h3>
          <p>
            Den här bilden är redan publicerad, så dina nya ändringar syns nu direkt på länken du redan har delat.
          </p>
          <div class="publish-actions-row">
            <button type="button" id="btnSaveModalOk" class="btn btn-primary">Fortsätt redigera</button>
            <button type="button" id="btnSaveModalOpenPub" class="btn btn-secondary">Visa delningslänk</button>
          </div>
        </div>
      `;
    } else {
      els.saveModalBody.innerHTML = `
        <div class="publish-card" style="margin-bottom:0;">
          <h3>Sparad i ditt bibliotek (Mitt material)! ✓</h3>
          <p>
            Din bild är nu sparad som ett <strong>privat utkast</strong> – ingen elev eller kollega ser den ännu, och du kan lugnt fortsätta arbeta senare (även från en annan dator).
          </p>
          <p>
            När du känner dig färdig klickar du på den blå <strong>Publicera</strong>-knappen för att göra bilden synlig och få en delbar länk!
          </p>
          <div class="publish-actions-row">
            <button type="button" id="btnSaveModalOk" class="btn btn-primary">Fortsätt redigera</button>
            <button type="button" id="btnSaveModalOpenPub" class="btn btn-secondary">Publicera nu →</button>
          </div>
        </div>
      `;
    }

    els.saveModalBody.querySelector('#btnSaveModalOk').addEventListener('click', () => {
      els.saveModalBackdrop.classList.add('hidden');
    });
    els.saveModalBody.querySelector('#btnSaveModalOpenPub').addEventListener('click', () => {
      els.saveModalBackdrop.classList.add('hidden');
      openPublishModal();
    });

    els.saveModalBackdrop.classList.remove('hidden');
  } catch (err) {
    showToast(err.message || 'Kunde inte spara just nu.');
  } finally {
    btn.disabled = false;
    btn.innerHTML = origHtml;
  }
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
    state.project.publishedId &&
      state.project.ownerUid === state.user.uid &&
      state.project.isDraft !== true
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
      <div class="gdpr-publish-box">
        Publicerade bilder kan öppnas av alla som har länken. Kontrollera att bilden inte innehåller personuppgifter eller upphovsrättsskyddat material.
      </div>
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
          isOwnerOfPublished && state.user?.isAdmin
            ? '<button type="button" id="btnUnpublishCloud" class="btn btn-ghost" style="color:#dc2626;">Avpublicera (Admin)</button>'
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
      const { shareId, shareUrl, ownerUid, ownerLabel } = await publishProjectToCloud(
        state.project,
        state.user
      );
      state.project.publishedId = shareId;
      state.project.isDraft = false;
      state.project.ownerUid = ownerUid;
      state.project.ownerLabel = ownerLabel;
      state.project.localOwnerUid = ownerUid;
      await saveProjectLocal(state.project);
      setUnsavedChanges(false);
      els.saveIndicator.textContent = 'Publicerad ✓';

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

  els.chkShowNavList.addEventListener('change', () => {
    state.project.showNavList = els.chkShowNavList.checked;
    scheduleSave();
  });

  els.btnToggleNavSidebar.addEventListener('click', () => {
    state.navSidebarCollapsed = !state.navSidebarCollapsed;
    updateNavSidebarVisibility();
    setTimeout(() => renderArrows(), 240);
  });

  els.tabInspectorBg.addEventListener('click', () => setInspectorTab('bg'));
  els.tabInspectorPoint.addEventListener('click', () => setInspectorTab('point'));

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

  // Tvåfingers-pinch på mobil & iPad – synkad direkt med setZoom() och procentknappen!
  let pinchStartDist = 0;
  let pinchStartZoom = 1;
  els.canvasWrapper.addEventListener(
    'touchstart',
    (e) => {
      if (!state.project?.backgroundImage || e.touches.length !== 2) return;
      const [t1, t2] = e.touches;
      pinchStartDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      pinchStartZoom = state.zoom;
    },
    { passive: true }
  );
  els.canvasWrapper.addEventListener(
    'touchmove',
    (e) => {
      if (!state.project?.backgroundImage || e.touches.length !== 2 || pinchStartDist <= 0) return;
      e.preventDefault();
      const [t1, t2] = e.touches;
      const currDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      setZoom(pinchStartZoom * (currDist / pinchStartDist));
    },
    { passive: false }
  );
  els.canvasWrapper.addEventListener(
    'touchend',
    (e) => {
      if (e.touches.length < 2) {
        pinchStartDist = 0;
      }
    },
    { passive: true }
  );

  // Panorera (dra runt) bilden när man är inzoomad
  els.canvasWrapper.addEventListener('pointerdown', (e) => {
    if (!state.project?.backgroundImage || state.zoom <= 1) return;
    if (
      e.target.closest('.hotspot-pin') ||
      e.target.closest('.arrow-tip-handle') ||
      e.target.closest('.box-resize-handle') ||
      e.target.closest('.zoom-controls')
    ) {
      return;
    }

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
    renderHotspotList();
  });

  // Rita om pilarna automatiskt när bilden laddas klart eller fönstret ändrar storlek
  els.stageImage.addEventListener('load', () => renderArrows());
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => renderArrows());
    ro.observe(els.stageImage);
  }

  els.hsShape.addEventListener('change', () => {
    const hs = getSelectedHotspot();
    if (!hs) return;
    hs.shape = els.hsShape.value;
    if (hs.shape === 'box') {
      hs.width = hs.width || 12;
      hs.height = hs.height || 10;
    }
    scheduleSave();
    renderAll();
  });

  els.hsSizeGroup.querySelectorAll('.size-toggle-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const hs = getSelectedHotspot();
      if (!hs) return;
      hs.size = btn.dataset.size || 'md';
      scheduleSave();
      renderAll();
    });
  });

  els.btnAddArrow.addEventListener('click', () => {
    const hs = getSelectedHotspot();
    if (!hs) return;
    if (!Array.isArray(hs.arrows)) hs.arrows = [];

    // Sprid nya pilar i snygga vinklar (träd) mot bildens mitt så de aldrig läggs ovanpå varandra
    const count = hs.arrows.length;
    const baseAngle = Math.atan2(50 - hs.y, 50 - hs.x);
    const spread = count === 0 ? 0 : (count % 2 === 1 ? 1 : -1) * Math.ceil(count / 2) * 0.42;
    const angle = baseAngle + spread;
    const distPct = 13;

    const targetX = round1(clamp(hs.x + Math.cos(angle) * distPct, 3, 97));
    const targetY = round1(clamp(hs.y + Math.sin(angle) * distPct, 3, 97));

    hs.arrows.push({
      id: generateId('arr'),
      x: targetX,
      y: targetY
    });
    scheduleSave();
    renderAll();
    showToast('Pil tillagd! Dra den lilla pricken i pilspetsen dit du vill peka.');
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
  els.btnDeleteHotspot.addEventListener('click', () => deleteSelectedHotspot({ alwaysConfirm: true }));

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
    renderHotspotList();
    updateSizeMeter();
    showToast('Bildlänk tillagd i punkten (0 KB)!');
  });

  els.btnRemoveHsImage.addEventListener('click', () => {
    const hs = getSelectedHotspot();
    if (!hs) return;
    hs.image = '';
    scheduleSave();
    renderInspectorEditor();
    renderHotspotList();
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
    renderHotspotList();
  });

  els.hsLinkUrl.addEventListener('input', () => {
    const hs = getSelectedHotspot();
    if (!hs) return;
    hs.linkUrl = els.hsLinkUrl.value;
    scheduleSave();
    renderHotspotList();
  });

  els.hsLinkLabel.addEventListener('input', () => {
    const hs = getSelectedHotspot();
    if (!hs) return;
    hs.linkLabel = els.hsLinkLabel.value;
    scheduleSave();
  });

  // Elevläge-navigering, faktapanel, modal & helskärms-lightbox för närbild
  els.btnCloseInfoModal.addEventListener('click', closeInfoModal);
  els.infoModalBackdrop.addEventListener('click', (e) => {
    if (e.target === els.infoModalBackdrop) closeInfoModal();
  });
  els.btnCloseFactPanel.addEventListener('click', () => closeFactPanel());
  els.btnFactPrev.addEventListener('click', () => openInfoModal(state.modalIndex - 1));
  els.btnFactNext.addEventListener('click', () => openInfoModal(state.modalIndex + 1));

  const openLightboxFor = (imgEl) => {
    if (!imgEl?.src) return;
    els.lightboxImage.src = imgEl.src;
    els.lightboxImage.alt = imgEl.alt || '';
    els.lightboxBackdrop.classList.remove('hidden');
  };
  els.infoModalImage.addEventListener('click', () => openLightboxFor(els.infoModalImage));
  els.factPanelImage.addEventListener('click', () => openLightboxFor(els.factPanelImage));
  els.btnCloseLightbox.addEventListener('click', () => els.lightboxBackdrop.classList.add('hidden'));
  els.lightboxBackdrop.addEventListener('click', (e) => {
    if (e.target === els.lightboxBackdrop) els.lightboxBackdrop.classList.add('hidden');
  });

  els.btnModalPrev.addEventListener('click', () => openInfoModal(state.modalIndex - 1));
  els.btnModalNext.addEventListener('click', () => openInfoModal(state.modalIndex + 1));
  els.btnPrevHotspot.addEventListener('click', () => openInfoModal(state.modalIndex < 0 ? 0 : state.modalIndex - 1));
  els.btnNextHotspot.addEventListener('click', () => openInfoModal(state.modalIndex < 0 ? 0 : state.modalIndex + 1));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && els.helpPopover && !els.helpPopover.classList.contains('hidden')) {
      closeHelpPopover();
      return;
    }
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
    if (els.factPanel.classList.contains('open')) {
      const activeTag = document.activeElement?.tagName;
      if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA' && activeTag !== 'SELECT') {
        if (e.key === 'Escape') {
          closeFactPanel();
          return;
        }
        if (e.key === 'ArrowLeft') {
          openInfoModal(state.modalIndex - 1);
          return;
        }
        if (e.key === 'ArrowRight') {
          openInfoModal(state.modalIndex + 1);
          return;
        }
      }
    }
    // Kortkommandon när inget textfält har fokus
    const activeEl = document.activeElement;
    const tag = activeEl?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || activeEl?.isContentEditable) return;
    if (state.view !== 'editor') return;

    const anyDialogOpen =
      !els.projectsModalBackdrop.classList.contains('hidden') ||
      !els.adminModalBackdrop.classList.contains('hidden') ||
      !els.authModalBackdrop.classList.contains('hidden') ||
      !els.saveModalBackdrop.classList.contains('hidden') ||
      !els.publishModalBackdrop.classList.contains('hidden');
    if (anyDialogOpen) return;

    if (state.mode === 'edit' && e.key === 'Delete' && state.selectedHotspotId) {
      e.preventDefault();
      deleteSelectedHotspot({ alwaysConfirm: true });
      return;
    }

    if (!state.project?.backgroundImage) return;
    if (e.key === '+' || e.key === '=') setZoom(state.zoom + 0.35);
    if (e.key === '-') setZoom(state.zoom - 0.35);
    if (e.key === '0') resetZoom();
  });

  // Export-dropdown & (i)-hjälprutor
  els.btnExportMenu.addEventListener('click', (e) => {
    e.stopPropagation();
    const isHidden = els.exportDropdown.classList.toggle('hidden');
    els.btnExportMenu.setAttribute('aria-expanded', String(!isHidden));
  });

  els.btnCloseHelpPopover.addEventListener('click', (e) => {
    e.stopPropagation();
    closeHelpPopover();
  });

  els.helpPopover.addEventListener('click', (e) => {
    e.stopPropagation();
  });

  document.addEventListener('click', (e) => {
    const helpBtn = e.target.closest('.info-help-btn');
    if (helpBtn) {
      e.preventDefault();
      e.stopPropagation();
      toggleHelpPopover(helpBtn);
      return;
    }
    if (!e.target.closest('#helpPopover')) {
      closeHelpPopover();
    }
    els.exportDropdown.classList.add('hidden');
    els.btnExportMenu.setAttribute('aria-expanded', 'false');
  });

  [els.inspectorBgPane, els.inspectorPointPane].forEach((pane) => {
    pane?.addEventListener('scroll', closeHelpPopover, { passive: true });
  });
  window.addEventListener('resize', closeHelpPopover);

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

  // Växla mellan Logga in och Skapa konto på startsidan
  const setAuthTab = (mode) => {
    const isLogin = mode === 'login';
    els.tabHomeLogin.classList.toggle('active', isLogin);
    els.tabHomeLogin.setAttribute('aria-selected', String(isLogin));
    els.tabHomeRegister.classList.toggle('active', !isLogin);
    els.tabHomeRegister.setAttribute('aria-selected', String(!isLogin));
    els.homeLoginPane.classList.toggle('hidden', !isLogin);
    els.homeRegisterPane.classList.toggle('hidden', isLogin);
    els.homeLoginError.classList.add('hidden');
    els.homeRegError.classList.add('hidden');
  };

  els.tabHomeLogin.addEventListener('click', () => setAuthTab('login'));
  els.tabHomeRegister.addEventListener('click', () => setAuthTab('register'));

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
      if (user.isAdmin) {
        await refreshAdminUsers();
      }
      if (isApprovedUser()) {
        showToast(`Välkommen, ${user.label}!`);
        await refreshCloudProjects();
      }
      await renderHomeView();
    } catch (err) {
      els.homeLoginError.textContent = err.message;
      els.homeLoginError.classList.remove('hidden');
    } finally {
      els.btnHomeLoginSubmit.disabled = false;
      els.btnHomeLoginSubmit.textContent = 'Logga in';
    }
  });

  els.homeRegisterForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.homeRegError.classList.add('hidden');

    if (els.homeRegPass.value !== els.homeRegPass2.value) {
      els.homeRegError.textContent = 'Lösenorden matchar inte – kontrollera stavningen.';
      els.homeRegError.classList.remove('hidden');
      return;
    }

    els.btnHomeRegSubmit.disabled = true;
    els.btnHomeRegSubmit.textContent = 'Skapar konto...';

    try {
      const user = await registerTeacher(els.homeRegUser.value, els.homeRegPass.value);
      state.user = user;
      els.homeRegPass.value = '';
      els.homeRegPass2.value = '';
      updateAuthUi();
      await renderHomeView();
      showToast('Kontot är skapat! Meddela Viktor så godkänner han dig.');
    } catch (err) {
      els.homeRegError.textContent = err.message;
      els.homeRegError.classList.remove('hidden');
    } finally {
      els.btnHomeRegSubmit.disabled = false;
      els.btnHomeRegSubmit.textContent = 'Skapa konto & ansök';
    }
  });

  // Väntar-på-godkännande-knappar
  els.btnCopyNotifyMsg.addEventListener('click', async () => {
    const msg = els.btnCopyNotifyMsg.dataset.msg || '';
    if (!msg) return;
    await navigator.clipboard.writeText(msg);
    showToast('Meddelandet kopierades – klistra in i chatt eller mejl till Viktor!');
  });

  els.btnCheckApproval.addEventListener('click', async () => {
    els.btnCheckApproval.disabled = true;
    try {
      const fresh = await refreshCurrentUserProfile();
      if (fresh) {
        state.user = fresh;
        updateAuthUi();
        if (isApprovedUser()) {
          await refreshCloudProjects();
          showToast(`Välkommen in, ${fresh.label}! Ditt konto är godkänt.`);
        } else {
          showToast('Väntar fortfarande på godkännande av Viktor.');
        }
        await renderHomeView();
      }
    } finally {
      els.btnCheckApproval.disabled = false;
    }
  });

  els.btnPendingLogout.addEventListener('click', async () => {
    await signOutTeacher();
    showToast('Du har loggat ut.');
  });

  // Admin-panel
  els.btnAdmin.addEventListener('click', () => openAdminModal('users'));
  els.btnCloseAdmin.addEventListener('click', () => els.adminModalBackdrop.classList.add('hidden'));
  els.adminModalBackdrop.addEventListener('click', (e) => {
    if (e.target === els.adminModalBackdrop) els.adminModalBackdrop.classList.add('hidden');
  });
  els.adminTabUsers.addEventListener('click', () => {
    state.adminTab = 'users';
    renderAdminModal();
  });
  els.adminTabImages.addEventListener('click', () => {
    state.adminTab = 'images';
    renderAdminModal();
  });
  els.adminTabTransfer.addEventListener('click', () => {
    state.adminTab = 'transfer';
    renderAdminModal();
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

  // Spara-knapp, gul banderoll & bekräftelse-modal
  els.btnSaveLibrary.addEventListener('click', handleSaveToLibrary);
  els.btnBannerSave.addEventListener('click', handleSaveToLibrary);
  els.btnCloseSaveModal.addEventListener('click', () => els.saveModalBackdrop.classList.add('hidden'));
  els.saveModalBackdrop.addEventListener('click', (e) => {
    if (e.target === els.saveModalBackdrop) els.saveModalBackdrop.classList.add('hidden');
  });

  // Vänlig webbläsarvarning om man råkar stänga fliken med osparade ändringar
  window.addEventListener('beforeunload', (e) => {
    if (state.view === 'editor' && state.hasUnsavedCloudChanges && !state.isSharedView) {
      e.preventDefault();
      e.returnValue = '';
    }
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
    renderHotspotList();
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
