/**
 * Molnintegration mot Firebase (Authentication + Cloud Firestore i europe-north2 / Stockholm).
 *
 * - Elever och kollegor kan alltid läsa/visa publicerade bilder helt utan inloggning.
 * - Lärare loggar in anonymt med t.ex. "lärare1" (omvandlas i bakgrunden till larare1@skola.local).
 * - Säkerhetsreglerna i Firestore garanterar att bara skaparen kan ändra/radera sina egna bilder.
 */

const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyClH9mHmCcft7zJYo7XBekjmtnZ5Im8X7A',
  authDomain: 'interaktiva-bilder.firebaseapp.com',
  projectId: 'interaktiva-bilder',
  storageBucket: 'interaktiva-bilder.firebasestorage.app',
  messagingSenderId: '238866445060',
  appId: '1:238866445060:web:ad06a923b1c42da331d651'
};

const COLLECTION_NAME = 'interactive_images';
const EMAIL_DOMAIN = 'skola.local';

let clientsPromise = null;

export function isCloudConfigured() {
  return Boolean(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId);
}

/**
 * Omvandlar t.ex. "lärare1" eller "Lärare 1" till "larare1@skola.local".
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

/**
 * Gör "larare1@skola.local" snyggt i gränssnittet → "Lärare 1".
 */
export function formatTeacherLabel(email = '') {
  const local = String(email).split('@')[0] || 'Lärare';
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

/* ---------- Autentisering (anonyma lärarkonton) ---------- */

export async function subscribeAuthState(callback) {
  const { auth, authMod } = await getFirebaseClients();
  return authMod.onAuthStateChanged(auth, (user) => {
    if (!user) {
      callback(null);
      return;
    }
    callback({
      uid: user.uid,
      email: user.email || '',
      label: formatTeacherLabel(user.email || '')
    });
  });
}

export async function signInTeacher(username, password) {
  const email = normalizeTeacherEmail(username);
  if (!email) {
    throw new Error('Skriv in ditt lärarnamn, t.ex. lärare1.');
  }
  if (!password) {
    throw new Error('Skriv in lösenordet.');
  }

  const { auth, authMod } = await getFirebaseClients();
  try {
    const cred = await authMod.signInWithEmailAndPassword(auth, email, password);
    return {
      uid: cred.user.uid,
      email: cred.user.email || email,
      label: formatTeacherLabel(cred.user.email || email)
    };
  } catch (err) {
    const code = err?.code || '';
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    ) {
      throw new Error('Fel användarnamn eller lösenord. Prova t.ex. lärare1.');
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

export async function signOutTeacher() {
  const { auth, authMod } = await getFirebaseClients();
  await authMod.signOut(auth);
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

export async function publishProjectToCloud(project) {
  const { db, firestore, auth } = await getFirebaseClients();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Logga in med ditt lärarkonto först för att publicera.');
  }

  // Återanvänd samma länk om läraren redan äger den här publicerade bilden;
  // annars skapa en ny unik länk (t.ex. vid kopia av kollegas bild).
  const isOwnerOfExisting = Boolean(project.publishedId && project.ownerUid === user.uid);
  const shareId = isOwnerOfExisting ? project.publishedId : generateShareSlug();
  const ownerLabel = formatTeacherLabel(user.email || '');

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
    sharedWithColleagues: project.sharedWithColleagues !== false,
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

  const ref = firestore.doc(db, COLLECTION_NAME, shareId);
  await firestore.setDoc(ref, payload);

  const shareUrl = buildShareUrl(shareId);
  return {
    shareId,
    shareUrl,
    ownerUid: user.uid,
    ownerLabel
  };
}

export async function fetchPublishedProject(shareId) {
  const { db, firestore } = await getFirebaseClients();
  const ref = firestore.doc(db, COLLECTION_NAME, shareId);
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
  const colRef = firestore.collection(db, COLLECTION_NAME);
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

export async function deletePublishedProject(shareId) {
  const { db, firestore, auth } = await getFirebaseClients();
  if (!auth.currentUser) {
    throw new Error('Du måste vara inloggad för att ta bort en publicerad bild.');
  }
  const ref = firestore.doc(db, COLLECTION_NAME, shareId);
  await firestore.deleteDoc(ref);
}

export function buildShareUrl(shareId) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('id', shareId);
  return url.toString();
}
