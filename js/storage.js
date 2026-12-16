/**
 * Lokal lagring via IndexedDB (klarar många projekt med bilder utan 5 MB-gränsen i localStorage).
 * Har automatisk fallback till localStorage om IndexedDB skulle vara avstängt.
 */

const DB_NAME = 'interaktiva_bilder_db';
const DB_VERSION = 1;
const STORE_NAME = 'projects';
const ACTIVE_KEY = 'interaktiva_bilder_active_id';
const LS_FALLBACK_KEY = 'interaktiva_bilder_projects_v1';

function openDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('IndexedDB saknas'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllProjects() {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = req.result || [];
        items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return parsed.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    } catch {
      return [];
    }
  }
}

export async function saveProjectLocal(project) {
  const copy = {
    ...project,
    updatedAt: new Date().toISOString()
  };

  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(copy);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const all = await getAllProjects();
    const idx = all.findIndex((p) => p.id === copy.id);
    if (idx >= 0) all[idx] = copy;
    else all.unshift(copy);
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(all));
  }

  setActiveProjectId(copy.id);
  return copy;
}

export async function deleteProjectLocal(id) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const all = await getAllProjects();
    const filtered = all.filter((p) => p.id !== id);
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(filtered));
  }
}

export function getActiveProjectId() {
  try {
    return localStorage.getItem(ACTIVE_KEY);
  } catch {
    return null;
  }
}

export function setActiveProjectId(id) {
  try {
    localStorage.setItem(ACTIVE_KEY, id);
  } catch {
    // ignorera
  }
}

export function downloadProjectJson(project) {
  const safeName = (project.title || 'interaktiv-bild')
    .toLowerCase()
    .replace(/[^a-z0-9åäö_-]+/gi, '-')
    .replace(/^-+|-+$/g, '') || 'interaktiv-bild';

  const payload = {
    format: 'interaktiva-bilder-v1',
    exportedAt: new Date().toISOString(),
    project
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function readProjectJsonFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Kunde inte läsa filen.'));
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        const project = parsed.project || parsed;
        if (!project || !Array.isArray(project.hotspots)) {
          reject(new Error('Filen verkar inte vara en giltig projektfil för Interaktiva bilder.'));
          return;
        }
        resolve(project);
      } catch {
        reject(new Error('Kunde inte tolka JSON-filen.'));
      }
    };
    reader.readAsText(file);
  });
}
