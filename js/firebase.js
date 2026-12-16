/**
 * Molnintegration (Firebase Firestore) – förberedd från dag 1!
 *
 * När vi kopplar på ditt Firebase-projekt fyller vi bara i FIREBASE_CONFIG nedan.
 * Då aktiveras "Publicera"-knappen direkt och ger korta delbara länkar (?id=...)
 * som fungerar i Google Classroom, på Mac, PC, Chromebook och mobil.
 *
 * All annan kod i appen är redan byggd för det här formatet – inget behöver skrivas om!
 */

const FIREBASE_CONFIG = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: ''
};

const COLLECTION_NAME = 'interactive_images';
let firestorePromise = null;

export function isCloudConfigured() {
  return Boolean(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId);
}

async function getFirestoreClient() {
  if (!isCloudConfigured()) {
    throw new Error('Firebase är inte inkopplat ännu.');
  }
  if (!firestorePromise) {
    firestorePromise = (async () => {
      const [{ initializeApp }, firestore] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js')
      ]);
      const app = initializeApp(FIREBASE_CONFIG);
      const db = firestore.getFirestore(app);
      return { db, firestore };
    })();
  }
  return firestorePromise;
}

/**
 * Skapar en kort, lättläst delningskod (t.ex. "k7m4x2p9").
 */
function generateShareSlug() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let slug = '';
  for (let i = 0; i < 8; i++) {
    slug += chars[Math.floor(Math.random() * chars.length)];
  }
  return slug;
}

/**
 * Publicerar (eller uppdaterar) ett projekt i Cloud Firestore och returnerar delningslänken.
 */
export async function publishProjectToCloud(project) {
  const { db, firestore } = await getFirestoreClient();
  const shareId = project.publishedId || generateShareSlug();

  const payload = {
    title: project.title || 'Interaktiv bild',
    description: project.description || '',
    backgroundImage: project.backgroundImage || '',
    showLabels: Boolean(project.showLabels),
    hotspots: project.hotspots || [],
    updatedAt: new Date().toISOString()
  };

  // Säkerhetskoll mot Firebases 1 MB dokumentgräns
  const byteSize = new Blob([JSON.stringify(payload)]).size;
  if (byteSize > 950_000) {
    throw new Error(
      `Projektet är ${Math.round(byteSize / 1024)} KB, vilket är nära Firebases gräns på 1 MB. Prova med lite mindre extra bilder i punkterna.`
    );
  }

  const ref = firestore.doc(db, COLLECTION_NAME, shareId);
  await firestore.setDoc(ref, payload);

  const shareUrl = buildShareUrl(shareId);
  return { shareId, shareUrl };
}

/**
 * Hämtar en publicerad interaktiv bild via dess delnings-ID (?id=...).
 */
export async function fetchPublishedProject(shareId) {
  const { db, firestore } = await getFirestoreClient();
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

export function buildShareUrl(shareId) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('id', shareId);
  return url.toString();
}
