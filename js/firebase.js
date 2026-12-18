/**
 * Molnintegration mot Firebase (Authentication + Cloud Firestore i europe-north2 / Stockholm).
 *
 * - Elever/nyanställda med exakt länk (?id=...) kan alltid visa just den bilden utan inloggning.
 * - Kollegor kan logga in eller ansöka om konto ("Skapa konto") med anonymt smeknamn/förnamn.
 * - Admin (Viktor) godkänner/spärrar konton, raderar publicerade bilder (klantskydd) och kan flytta bilder mellan konton.
 * - Favoritstjärnor sparas per lärarprofil i Firestore så de synkas mellan alla enheter.
 */

const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyClH9mHmCcft7zJYo7XBekjmtnZ5Im8X7A',
  authDomain: 'interaktiva-bilder.firebaseapp.com',
  projectId: 'interaktiva-bilder',
  storageBucket: 'interaktiva-bilder.firebasestorage.app',
  messagingSenderId: '238866445060',
  appId: '1:238866445060:web:ad06a923b1c42da331d651'
};

export const ADMIN_UID = 'oWJBOqlVaNPnYVAElnWC8NT1yq23';
export const ADMIN_NOTIFY_EMAIL = 'vija1003@utb.helsingborg.se';

const IMAGES_COLLECTION = 'interactive_images';
const USERS_COLLECTION = 'users';
const EMAIL_DOMAIN = 'skola.local';

let clientsPromise = null;

export function isCloudConfigured() {
  return Boolean(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId);
}

export function isAdminUid(uid) {
  return Boolean(uid && uid === ADMIN_UID);
}

/**
 * Omvandlar t.ex. "lärare1", "Anna" eller "Viktor" till "larare1@skola.local" / "anna@skola.local".
 */
export function normalizeTeacherEmail(input = '') {
  const cleaned = String(input)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[åä]/g, 'a')
    .replace(/ö/g, 'o');

  if (!cleaned) return '';
  if (cleaned.includes('@')) return cleaned;
  return `${cleaned}@${EMAIL_DOMAIN}`;
}

export function extractUsername(email = '') {
  return String(email).split('@')[0] || 'larare';
}

/**
 * Gör "larare1@skola.local" → "Lärare 1" och "viktor@skola.local" → "Viktor".
 */
export function formatTeacherLabel(email = '', preferredLabel = '') {
  if (preferredLabel && String(preferredLabel).trim()) {
    return String(preferredLabel).trim();
  }
  const local = extractUsername(email);
  const match = local.match(/^larare(\d+)$/i);
  if (match) return `Lärare ${match[1]}`;
  return local.charAt(0).toUpperCase() + local.slice(1);
}

async function getFirebaseClients() {
  if (!isCloudConfigured()) {
    throw new Error('Firebase är inte konfigurerat.');
  }
  if (!clientsPromise) {
    clientsPromise = (async () => {
      const [{ initializeApp }, firestore, authMod] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js'),
        import('https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js')
      ]);
      const app = initializeApp(FIREBASE_CONFIG);
      const db = firestore.getFirestore(app);
      const auth = authMod.getAuth(app);
      return { db, firestore, auth, authMod };
    })();
  }
  return clientsPromise;
}

/* ---------- Användarprofil (status: approved / pending / disabled + favoriter) ---------- */

export async function ensureAndLoadUserProfile(firebaseUser, preferredLabel = '') {
  const { db, firestore } = await getFirebaseClients();
  const uid = firebaseUser.uid;
  const email = firebaseUser.email || '';
  const admin = isAdminUid(uid);
  const ref = firestore.doc(db, USERS_COLLECTION, uid);

  let data = null;
  try {
    const snap = await firestore.getDoc(ref);
    if (snap.exists()) {
      data = snap.data();
    }
  } catch (err) {
    console.warn('Kunde inte läsa användarprofil:', err);
  }

  const now = new Date().toISOString();

  if (!data) {
    const newProfile = {
      uid,
      username: extractUsername(email),
      label: formatTeacherLabel(email, preferredLabel),
      status: admin ? 'approved' : 'pending',
      favorites: [],
      createdAt: now,
      updatedAt: now
    };
    try {
      await firestore.setDoc(ref, newProfile);
    } catch (err) {
      console.warn('Kunde inte skapa användarprofil i Firestore:', err);
    }
    data = newProfile;
  } else if (admin && data.status !== 'approved') {
    // Säkerställ att Admin alltid har status approved i sin profil
    data.status = 'approved';
    try {
      await firestore.updateDoc(ref, { status: 'approved', updatedAt: now });
    } catch {
      // ignorera
    }
  }

  return {
    uid,
    email,
    username: data.username || extractUsername(email),
    label: formatTeacherLabel(email, data.label || preferredLabel),
    status: admin ? 'approved' : data.status || 'pending',
    isAdmin: admin,
    favorites: Array.isArray(data.favorites) ? data.favorites : []
  };
}

export async function refreshCurrentUserProfile() {
  const { auth } = await getFirebaseClients();
  if (!auth.currentUser) return null;
  return ensureAndLoadUserProfile(auth.currentUser);
}

/* ---------- Autentisering (Logga in, Skapa konto, Logga ut) ---------- */

export async function subscribeAuthState(callback) {
  const { auth, authMod } = await getFirebaseClients();
  return authMod.onAuthStateChanged(auth, async (fbUser) => {
    if (!fbUser) {
      callback(null);
      return;
    }
    try {
      const profile = await ensureAndLoadUserProfile(fbUser);
      callback(profile);
    } catch (err) {
      console.error('Fel vid hämtning av profil:', err);
      callback({
        uid: fbUser.uid,
        email: fbUser.email || '',
        username: extractUsername(fbUser.email || ''),
        label: formatTeacherLabel(fbUser.email || ''),
        status: isAdminUid(fbUser.uid) ? 'approved' : 'pending',
        isAdmin: isAdminUid(fbUser.uid),
        favorites: []
      });
    }
  });
}

export async function signInTeacher(username, password) {
  const email = normalizeTeacherEmail(username);
  if (!email) {
    throw new Error('Skriv in ditt användarnamn, t.ex. viktor eller anna.');
  }
  if (!password) {
    throw new Error('Skriv in lösenordet.');
  }

  const { auth, authMod } = await getFirebaseClients();
  try {
    const cred = await authMod.signInWithEmailAndPassword(auth, email, password);
    return await ensureAndLoadUserProfile(cred.user);
  } catch (err) {
    const code = err?.code || '';
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    ) {
      throw new Error('Fel användarnamn eller lösenord.');
    }
    if (code === 'auth/user-disabled') {
      throw new Error('Det här kontot är inaktiverat. Kontakta Viktor.');
    }
    if (code === 'auth/too-many-requests') {
      throw new Error('För många försök just nu. Vänta en liten stund och prova igen.');
    }
    if (code === 'auth/network-request-failed') {
      throw new Error('Kunde inte nå Firebase. Kontrollera internetanslutningen.');
    }
    throw new Error(`Kunde inte logga in (${code || err.message}).`);
  }
}

export async function registerTeacher(usernameInput, password) {
  const displayClean = String(usernameInput || '').trim();
  const email = normalizeTeacherEmail(displayClean);
  const localPart = extractUsername(email);

  if (!localPart || localPart.length < 2) {
    throw new Error('Användarnamnet måste vara minst 2 tecken (t.ex. anna eller kalle).');
  }
  if (!/^[a-z0-9._-]+$/.test(localPart)) {
    throw new Error('Använd bara bokstäver (a–ö), siffror, punkt eller bindestreck i användarnamnet.');
  }
  if (!password || password.length < 6) {
    throw new Error('Lösenordet måste vara minst 6 tecken långt.');
  }

  const { auth, authMod } = await getFirebaseClients();
  try {
    const cred = await authMod.createUserWithEmailAndPassword(auth, email, password);
    const niceLabel = displayClean.charAt(0).toUpperCase() + displayClean.slice(1);
    return await ensureAndLoadUserProfile(cred.user, niceLabel);
  } catch (err) {
    const code = err?.code || '';
    if (code === 'auth/email-already-in-use') {
      throw new Error(
        `Användarnamnet "${displayClean}" är redan upptaget. Prova t.ex. "${displayClean}2" eller logga in om det är ditt konto!`
      );
    }
    if (code === 'auth/weak-password') {
      throw new Error('Lösenordet är för svagt (välj minst 6 tecken).');
    }
    if (code === 'auth/network-request-failed') {
      throw new Error('Kunde inte nå Firebase. Kontrollera internetanslutningen.');
    }
    throw new Error(`Kunde inte skapa kontot (${code || err.message}).`);
  }
}

export async function signOutTeacher() {
  const { auth, authMod } = await getFirebaseClients();
  await authMod.signOut(auth);
}

/**
 * Låter en inloggad lärare byta sitt eget lösenord (kräver nuvarande lösenord som bekräftelse).
 */
export async function changeTeacherPassword(currentPassword, newPassword) {
  if (!currentPassword) {
    throw new Error('Skriv in ditt nuvarande lösenord.');
  }
  if (!newPassword || newPassword.length < 6) {
    throw new Error('Det nya lösenordet måste vara minst 6 tecken långt.');
  }

  const { auth, authMod } = await getFirebaseClients();
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Du måste vara inloggad för att byta lösenord.');
  }

  try {
    const cred = authMod.EmailAuthProvider.credential(user.email, currentPassword);
    await authMod.reauthenticateWithCredential(user, cred);
    await authMod.updatePassword(user, newPassword);
  } catch (err) {
    const code = err?.code || '';
    if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
      throw new Error('Nuvarande lösenord stämmer inte.');
    }
    if (code === 'auth/weak-password') {
      throw new Error('Det nya lösenordet är för svagt (välj minst 6 tecken).');
    }
    if (code === 'auth/too-many-requests') {
      throw new Error('För många försök just nu. Vänta en stund och prova igen.');
    }
    throw new Error(`Kunde inte byta lösenord (${code || err.message}).`);
  }
}

/* ---------- Favoriter (Låna kollegors bilder till Mitt material) ---------- */

export async function saveUserFavorites(favoritesList) {
  const { db, firestore, auth } = await getFirebaseClients();
  const user = auth.currentUser;
  if (!user) throw new Error('Inte inloggad.');
  const clean = Array.from(new Set(favoritesList.map((id) => String(id)).filter(Boolean)));
  const ref = firestore.doc(db, USERS_COLLECTION, user.uid);
  await firestore.updateDoc(ref, {
    favorites: clean,
    updatedAt: new Date().toISOString()
  });
  return clean;
}

/* ---------- Admin-funktioner (endast Admin) ---------- */

export async function fetchAllUsersForAdmin() {
  const { db, firestore } = await getFirebaseClients();
  const colRef = firestore.collection(db, USERS_COLLECTION);
  const snap = await firestore.getDocs(colRef);
  const users = [];
  snap.forEach((docSnap) => {
    const d = docSnap.data();
    users.push({
      uid: docSnap.id,
      username: d.username || docSnap.id,
      label: d.label || d.username || 'Lärare',
      status: isAdminUid(docSnap.id) ? 'approved' : d.status || 'pending',
      isAdmin: isAdminUid(docSnap.id),
      favorites: Array.isArray(d.favorites) ? d.favorites : [],
      createdAt: d.createdAt || '',
      updatedAt: d.updatedAt || ''
    });
  });
  // Väntande först, sedan namn A–Ö
  users.sort((a, b) => {
    const rank = (s) => (s === 'pending' ? 0 : s === 'approved' ? 1 : 2);
    const diff = rank(a.status) - rank(b.status);
    if (diff !== 0) return diff;
    return a.label.localeCompare(b.label, 'sv');
  });
  return users;
}

export async function setUserApprovalStatus(targetUid, nextStatus) {
  const { db, firestore } = await getFirebaseClients();
  if (isAdminUid(targetUid)) {
    throw new Error('Admin-kontot kan inte ändras.');
  }
  const ref = firestore.doc(db, USERS_COLLECTION, targetUid);
  await firestore.updateDoc(ref, {
    status: nextStatus,
    updatedAt: new Date().toISOString()
  });
}

/**
 * Flyttar alla publicerade bilder från ett gammalt konto (t.ex. vid glömt lösenord) till ett nytt konto.
 */
export async function transferImagesBetweenUsers(fromUid, toUid, toLabel) {
  const { db, firestore } = await getFirebaseClients();
  const colRef = firestore.collection(db, IMAGES_COLLECTION);
  const q = firestore.query(colRef, firestore.where('ownerUid', '==', fromUid));
  const snap = await firestore.getDocs(q);

  let moved = 0;
  const updates = [];
  snap.forEach((docSnap) => {
    moved++;
    updates.push(
      firestore.updateDoc(docSnap.ref, {
        ownerUid: toUid,
        ownerLabel: toLabel,
        updatedAt: new Date().toISOString()
      })
    );
  });
  await Promise.all(updates);
  return moved;
}

/* ---------- Cloud Firestore (publicera & bibliotek) ---------- */

/**
 * Skapar ett kryptografiskt slumpat 16-teckens delnings-ID (~80 bitars entropi – omöjligt att gissa).
 */
function generateShareSlug() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let slug = '';
  for (let i = 0; i < bytes.length; i++) {
    slug += chars[bytes[i] % chars.length];
  }
  return slug;
}

function buildImagePayload(project, user, currentProfile, { isDraft }) {
  const ownerLabel = currentProfile?.label || formatTeacherLabel(user.email || '');
  const cleanTags = Array.isArray(project.tags)
    ? project.tags.map((t) => String(t).trim()).filter(Boolean)
    : project.subject
      ? [String(project.subject).trim()]
      : [];

  const payload = {
    title: project.title || 'Interaktiv bild',
    subject: cleanTags[0] || '',
    tags: cleanTags,
    description: project.description || '',
    backgroundImage: project.backgroundImage || '',
    showLabels: Boolean(project.showLabels),
    showNavList: project.showNavList !== false,
    isDraft: Boolean(isDraft),
    sharedWithColleagues: isDraft ? false : project.sharedWithColleagues !== false,
    hotspots: project.hotspots || [],
    ownerUid: user.uid,
    ownerLabel,
    updatedAt: new Date().toISOString()
  };

  const byteSize = new Blob([JSON.stringify(payload)]).size;
  if (byteSize > 950_000) {
    throw new Error(
      `Projektet är ${Math.round(byteSize / 1024)} KB, vilket överstiger Firebases gratisgräns på 950 KB. Tips: använd bildlänkar (URL) i några punkter!`
    );
  }

  return { payload, ownerLabel };
}

/**
 * Sparar bilden som ett privat utkast i molnet under lärarens eget "Mitt material".
 * Om bilden redan är publicerad uppdateras den befintliga publicerade versionen utan att avpublicera den.
 */
export async function saveProjectToCloudDraft(project, currentProfile) {
  const { db, firestore, auth } = await getFirebaseClients();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Logga in med ditt lärarkonto först för att spara i biblioteket.');
  }

  const isOwnerOfExisting = Boolean(project.publishedId && project.ownerUid === user.uid);
  const alreadyPublished = Boolean(isOwnerOfExisting && project.isDraft === false);
  const docId = isOwnerOfExisting ? project.publishedId : generateShareSlug();

  const { payload, ownerLabel } = buildImagePayload(project, user, currentProfile, {
    isDraft: !alreadyPublished
  });

  const ref = firestore.doc(db, IMAGES_COLLECTION, docId);
  await firestore.setDoc(ref, payload);

  return {
    shareId: docId,
    isDraft: !alreadyPublished,
    ownerUid: user.uid,
    ownerLabel
  };
}

export async function publishProjectToCloud(project, currentProfile) {
  const { db, firestore, auth } = await getFirebaseClients();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Logga in med ditt lärarkonto först för att publicera.');
  }

  const isOwnerOfExisting = Boolean(project.publishedId && project.ownerUid === user.uid);
  const shareId = isOwnerOfExisting ? project.publishedId : generateShareSlug();

  const { payload, ownerLabel } = buildImagePayload(project, user, currentProfile, {
    isDraft: false
  });

  const ref = firestore.doc(db, IMAGES_COLLECTION, shareId);
  await firestore.setDoc(ref, payload);

  const shareUrl = buildShareUrl(shareId);
  return {
    shareId,
    shareUrl,
    isDraft: false,
    ownerUid: user.uid,
    ownerLabel
  };
}

export async function fetchPublishedProject(shareId) {
  const { db, firestore } = await getFirebaseClients();
  const ref = firestore.doc(db, IMAGES_COLLECTION, shareId);
  const snap = await firestore.getDoc(ref);
  if (!snap.exists()) {
    return null;
  }
  return {
    id: shareId,
    publishedId: shareId,
    ...snap.data()
  };
}

export async function fetchAllPublishedProjects() {
  const { db, firestore } = await getFirebaseClients();
  const colRef = firestore.collection(db, IMAGES_COLLECTION);
  const snap = await firestore.getDocs(colRef);
  const items = [];
  snap.forEach((docSnap) => {
    items.push({
      id: docSnap.id,
      publishedId: docSnap.id,
      ...docSnap.data()
    });
  });
  items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  return items;
}

export async function deletePublishedProject(shareId, { isDraft = false } = {}) {
  const { db, firestore, auth } = await getFirebaseClients();
  if (!auth.currentUser) {
    throw new Error('Du måste vara inloggad.');
  }
  if (!isDraft && !isAdminUid(auth.currentUser.uid)) {
    throw new Error('Bara Admin kan radera publicerade bilder från molnet.');
  }
  const ref = firestore.doc(db, IMAGES_COLLECTION, shareId);
  await firestore.deleteDoc(ref);
}

export function buildShareUrl(shareId) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('id', shareId);
  return url.toString();
}

export function buildAdminNotifyLinks(usernameLabel) {
  const appUrl = new URL(window.location.href);
  appUrl.search = '';
  appUrl.hash = '';
  const subject = `Godkänn konto i Interaktiva bilder: ${usernameLabel}`;
  const body =
    `Hej Viktor!\n\n` +
    `Jag har skapat kontot "${usernameLabel}" i Interaktiva bilder och vill gärna bli godkänd.\n\n` +
    `Öppna appen för att godkänna i Admin-panelen:\n${appUrl.toString()}\n`;

  const gmailUrl =
    `https://mail.google.com/mail/?view=cm&fs=1` +
    `&to=${encodeURIComponent(ADMIN_NOTIFY_EMAIL)}` +
    `&su=${encodeURIComponent(subject)}` +
    `&body=${encodeURIComponent(body)}`;

  const mailtoUrl =
    `mailto:${ADMIN_NOTIFY_EMAIL}` +
    `?subject=${encodeURIComponent(subject)}` +
    `&body=${encodeURIComponent(body)}`;

  return { subject, body, gmailUrl, mailtoUrl };
}
