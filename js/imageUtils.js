/**
 * Hjälpfunktioner för bilder, komprimering, YouTube och säker text/URL-hantering.
 * Komprimeringen håller projekt under Firebases dokumentgräns (1 MB) och gör laddningen blixtsnabb.
 */

export const CLOUD_LIMIT_KB = 950;

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeHttpUrl(url = '') {
  const trimmed = String(url).trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch {
    try {
      const parsed = new URL('https://' + trimmed);
      if (parsed.hostname.includes('.')) {
        return parsed.href;
      }
    } catch {
      return '';
    }
  }
  return '';
}

export function extractYoutubeId(url = '') {
  const trimmed = String(url).trim();
  if (!trimmed) return null;

  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
    /^[A-Za-z0-9_-]{11}$/
  ];

  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match) return match[1] || match[0];
  }
  return null;
}

/**
 * Kontrollerar bildformat och ger snälla, tydliga felmeddelanden på svenska.
 */
function validateImageFile(file) {
  if (!file) {
    throw new Error('Ingen fil valdes.');
  }

  const name = (file.name || '').toLowerCase();
  const type = (file.type || '').toLowerCase();

  if (name.endsWith('.heic') || name.endsWith('.heif') || type.includes('heic') || type.includes('heif')) {
    throw new Error(
      'iPhone-formatet HEIC stöds tyvärr inte direkt i webbläsaren. Tips: Öppna bilden i Förhandsvisning → Arkiv → Exportera som JPG eller PNG!'
    );
  }

  if (name.endsWith('.pdf') || type === 'application/pdf') {
    throw new Error(
      'PDF-filer kan inte användas direkt som bild. Tips: Ta en skärmdump eller spara sidan som PNG/JPG först!'
    );
  }

  if (!type.startsWith('image/') && !/\.(png|jpe?g|webp|gif|svg|bmp|avif)$/i.test(name)) {
    throw new Error('Filen verkar inte vara en bild (använd PNG, JPG, WebP, GIF eller SVG).');
  }
}

/**
 * Läser och komprimerar en bildfil till en lätt data-URL (WebP/JPEG).
 * Små SVG- och animerade GIF-filer bevaras direkt.
 */
export function compressImageFile(
  file,
  { maxWidth = 1400, maxHeight = 1400, quality = 0.82, targetMaxBytes = 420_000 } = {}
) {
  return new Promise((resolve, reject) => {
    try {
      validateImageFile(file);
    } catch (err) {
      reject(err);
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Kunde inte läsa bildfilen.'));
    reader.onload = () => {
      const dataUrl = reader.result;

      // Behåll små SVG-bilder skarpt som vektorer (säkerställ att de inte saknar mått)
      if (file.type === 'image/svg+xml' && dataUrl.length < 350_000) {
        resolve(dataUrl);
        return;
      }

      // Behåll små animerade GIF-bilder om de ryms
      if (file.type === 'image/gif' && dataUrl.length < 380_000) {
        resolve(dataUrl);
        return;
      }

      const img = new Image();
      img.onerror = () =>
        reject(new Error('Webbläsaren kunde inte öppna bilden. Prova att spara om den som JPG eller PNG.'));
      img.onload = () => {
        let { width, height } = img;
        const scale = Math.min(1, maxWidth / width, maxHeight / height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        // Försök WebP först (bäst kvalitet per KB), fallback till JPEG
        let output = canvas.toDataURL('image/webp', quality);
        const supportsWebp = output.startsWith('data:image/webp');
        if (!supportsWebp) {
          output = canvas.toDataURL('image/jpeg', quality);
        }

        // Om bilden ändå är större än målet, sänk kvaliteten mjukt i steg
        const mime = supportsWebp ? 'image/webp' : 'image/jpeg';
        if (output.length > targetMaxBytes) {
          output = canvas.toDataURL(mime, Math.max(0.62, quality - 0.12));
        }
        if (output.length > targetMaxBytes * 1.35) {
          output = canvas.toDataURL(mime, 0.56);
        }

        resolve(output);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function generateId(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 8);
  const time = Date.now().toString(36).slice(-4);
  return `${prefix}_${time}${rand}`;
}

export function estimateProjectSizeKB(project) {
  try {
    const bytes = new Blob([JSON.stringify(project)]).size;
    return Math.round(bytes / 1024);
  } catch {
    return 0;
  }
}
