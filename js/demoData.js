/**
 * Pedagogiskt startexempel: Människans öga (biologilektion).
 * SVG-illustrationen är helt fristående och laddar blixtsnabbt utan externa länkar.
 */

const EYE_DIAGRAM_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="600" viewBox="0 0 960 600">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f8fafc"/>
      <stop offset="100%" stop-color="#e0f2fe"/>
    </linearGradient>
    <radialGradient id="scleraGrad" cx="48%" cy="48%" r="52%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="78%" stop-color="#f8fafc"/>
      <stop offset="100%" stop-color="#e2e8f0"/>
    </radialGradient>
    <radialGradient id="vitreousGrad" cx="55%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#f0f9ff"/>
      <stop offset="100%" stop-color="#bae6fd"/>
    </radialGradient>
    <linearGradient id="lensGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#e0f2fe"/>
      <stop offset="50%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#bae6fd"/>
    </linearGradient>
    <linearGradient id="nerveGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#fde68a"/>
      <stop offset="100%" stop-color="#f59e0b"/>
    </linearGradient>
  </defs>

  <rect width="960" height="600" fill="url(#bgGrad)"/>

  <!-- Diskret titel i bilden -->
  <text x="48" y="56" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="24" font-weight="700" fill="#0f172a">Människans öga – genomskärning</text>
  <text x="48" y="84" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="14" fill="#475569">Ljus kommer in från vänster och bildar en bild på näthinnan längst bak</text>

  <!-- Ljusstrålar från vänster -->
  <g stroke="#f59e0b" stroke-width="2.5" stroke-dasharray="7 6" opacity="0.75">
    <line x1="75" y1="248" x2="225" y2="274"/>
    <line x1="75" y1="310" x2="225" y2="310"/>
    <line x1="75" y1="372" x2="225" y2="346"/>
  </g>
  <text x="82" y="226" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="13" font-weight="600" fill="#b45309">Ljus in →</text>

  <!-- Synnerven (höger bak) -->
  <path d="M 678 274 C 755 266, 825 274, 895 292 L 895 352 C 825 332, 755 326, 678 334 Z" fill="url(#nerveGrad)" stroke="#d97706" stroke-width="3"/>
  <path d="M 692 292 C 760 286, 825 294, 888 310" stroke="#fef3c7" stroke-width="2.5" fill="none"/>
  <path d="M 692 314 C 760 308, 825 316, 888 332" stroke="#fef3c7" stroke-width="2.5" fill="none"/>

  <!-- Ögongloben (senhinnan / yttervägg) -->
  <circle cx="495" cy="310" r="210" fill="url(#scleraGrad)" stroke="#94a3b8" stroke-width="5"/>

  <!-- Åderhinna (mellanlager) -->
  <circle cx="495" cy="310" r="196" fill="#fecaca" stroke="#ef4444" stroke-width="3"/>

  <!-- Näthinna (innerlager, gul/orange båge bak) -->
  <circle cx="495" cy="310" r="184" fill="url(#vitreousGrad)" stroke="#f59e0b" stroke-width="6"/>

  <!-- Öppning framtill för hornhinna -->
  <path d="M 326 196 C 242 240, 242 380, 326 424 L 352 406 C 325 350, 325 270, 352 214 Z" fill="#e0f2fe"/>

  <!-- Hornhinnan (kupol längst fram till vänster) -->
  <path d="M 328 194 C 234 238, 234 382, 328 426" fill="none" stroke="#0284c7" stroke-width="9" stroke-linecap="round"/>
  <path d="M 328 194 C 234 238, 234 382, 328 426" fill="none" stroke="#bae6fd" stroke-width="3" stroke-linecap="round"/>

  <!-- Regnbågshinnan / Iris (övre & undre flik) -->
  <path d="M 328 202 C 335 232, 336 258, 332 276 L 315 276 C 312 254, 314 226, 322 200 Z" fill="#2563eb" stroke="#1d4ed8" stroke-width="2"/>
  <path d="M 328 418 C 335 388, 336 362, 332 344 L 315 344 C 312 366, 314 394, 322 420 Z" fill="#2563eb" stroke="#1d4ed8" stroke-width="2"/>

  <!-- Pupill-öppningen -->
  <rect x="313" y="276" width="18" height="68" rx="6" fill="#0f172a" opacity="0.88"/>

  <!-- Linsen -->
  <ellipse cx="372" cy="310" rx="28" ry="64" fill="url(#lensGrad)" stroke="#38bdf8" stroke-width="3.5"/>

  <!-- Linsens upphängningstrådar -->
  <g stroke="#64748b" stroke-width="1.8">
    <line x1="364" y1="246" x2="342" y2="212"/>
    <line x1="376" y1="246" x2="365" y2="206"/>
    <line x1="364" y1="374" x2="342" y2="408"/>
    <line x1="376" y1="374" x2="365" y2="414"/>
  </g>

  <!-- Gula fläcken (skarpt seende bak på näthinnan) -->
  <ellipse cx="676" cy="310" rx="8" ry="18" fill="#ea580c" opacity="0.85"/>

  <!-- Diskreta stödetiketter -->
  <text x="500" y="315" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="14" font-weight="600" fill="#0369a1" opacity="0.65">Glaskroppen</text>
</svg>`;

export const DEMO_EYE_IMAGE_URL =
  'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(EYE_DIAGRAM_SVG);

export function createDemoProject() {
  const svgDataUrl = DEMO_EYE_IMAGE_URL;
  const now = new Date().toISOString();

  return {
    id: 'demo_ogat',
    title: 'Ögats delar – Biologi',
    subject: 'Biologi',
    tags: ['Biologi', 'Människokroppen'],
    description: 'Klicka på punkterna i bilden för att upptäcka hur människans öga fungerar.',
    backgroundImage: svgDataUrl,
    showLabels: false,
    showNavList: true,
    createdAt: now,
    updatedAt: now,
    hotspots: [
      {
        id: 'hs_1',
        x: 27.5,
        y: 51.5,
        title: 'Hornhinnan',
        body: 'Hornhinnan är den genomskinliga kupolen längst fram på ögat. Den skyddar ögat och står för största delen av ljusbrytningen när ljuset kommer in.',
        color: '#0284c7',
        markerType: 'number',
        icon: 'i',
        pulse: true,
        image: '',
        youtubeUrl: '',
        linkUrl: '',
        linkLabel: ''
      },
      {
        id: 'hs_2',
        x: 33.6,
        y: 41.2,
        title: 'Regnbågshinnan (Iris) & Pupillen',
        body: 'Regnbågshinnan är den färgade delen av ögat. Den fungerar som en bländare och gör pupillen (öppningen i mitten) mindre i starkt ljus och större i mörker.',
        color: '#2563eb',
        markerType: 'number',
        icon: '👁️',
        pulse: true,
        image: '',
        youtubeUrl: '',
        linkUrl: '',
        linkLabel: ''
      },
      {
        id: 'hs_3',
        x: 38.8,
        y: 51.7,
        title: 'Linsen',
        body: 'Linsen kan ändra form med hjälp av små muskler. När du tittar på något nära blir linsen rundare, och när du tittar långt bort blir den plattare – så att bilden alltid blir skarp!',
        color: '#059669',
        markerType: 'number',
        icon: '🔍',
        pulse: true,
        image: '',
        youtubeUrl: '',
        linkUrl: '',
        linkLabel: ''
      },
      {
        id: 'hs_4',
        x: 70.3,
        y: 51.7,
        title: 'Näthinnan & Gula fläcken',
        body: 'Längst bak i ögat sitter näthinnan. Den innehåller miljontals synceller – tappar (som ser färger) och stavar (som ser i mörker). I gula fläcken ser vi som allra skarpast.',
        color: '#ea580c',
        markerType: 'number',
        icon: '✨',
        pulse: true,
        image: '',
        youtubeUrl: '',
        linkUrl: '',
        linkLabel: ''
      },
      {
        id: 'hs_5',
        x: 82.0,
        y: 51.5,
        title: 'Synnerven',
        body: 'Synnerven fungerar som en snabb kabel som skickar elektriska signaler från näthinnan direkt till hjärnans syncentrum. Det är först i hjärnan som bilden vänds rätt och vi faktiskt "ser"!',
        color: '#d97706',
        markerType: 'number',
        icon: '⚡',
        pulse: true,
        image: '',
        youtubeUrl: '',
        linkUrl: '',
        linkLabel: ''
      }
    ]
  };
}
