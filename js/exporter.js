import { escapeHtml, extractYoutubeId, sanitizeHttpUrl } from './imageUtils.js';

/**
 * Skapar en helt fristående HTML-fil som fungerar både offline och direkt på GitHub Pages.
 * All data är säkert inbakad i filen – inga externa beroenden krävs.
 */
export function downloadStandaloneHtml(project) {
  const safeTitle = escapeHtml(project.title || 'Interaktiv bild');
  const safeDesc = escapeHtml(project.description || '');
  const safeFileName = (project.title || 'interaktiv-bild')
    .toLowerCase()
    .replace(/[^a-z0-9åäö_-]+/gi, '-')
    .replace(/^-+|-+$/g, '') || 'interaktiv-bild';

  const cleanData = {
    title: project.title || 'Interaktiv bild',
    description: project.description || '',
    backgroundImage: project.backgroundImage || '',
    showLabels: Boolean(project.showLabels),
    hotspots: (project.hotspots || []).map((hs, idx) => ({
      id: hs.id || `hs_${idx}`,
      x: Number(hs.x) || 50,
      y: Number(hs.y) || 50,
      title: hs.title || `Punkt ${idx + 1}`,
      body: hs.body || '',
      color: hs.color || '#2563eb',
      shape: hs.shape || 'circle',
      size: hs.size || 'md',
      width: Number(hs.width) || 12,
      height: Number(hs.height) || 10,
      markerType: hs.markerType || 'number',
      icon: hs.icon || 'i',
      pulse: hs.pulse !== false,
      arrows: Array.isArray(hs.arrows)
        ? hs.arrows.map((a) => ({ x: Number(a.x) || 50, y: Number(a.y) || 50 }))
        : [],
      image: hs.image || '',
      youtubeId: extractYoutubeId(hs.youtubeUrl || ''),
      linkUrl: sanitizeHttpUrl(hs.linkUrl || ''),
      linkLabel: hs.linkLabel || ''
    }))
  };

  // Skydda mot </script> i inbäddad JSON
  const serialized = JSON.stringify(cleanData).replace(/</g, '\\u003c');

  const html = `<!DOCTYPE html>
<html lang="sv">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      background: #f6f8fb;
      color: #0f172a;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      padding: 20px;
      gap: 14px;
    }
    .header {
      max-width: 1120px;
      width: 100%;
      margin: 0 auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }
    h1 { margin: 0; font-size: 24px; }
    .desc { margin: 4px 0 0; color: #475569; font-size: 15px; }
    .pill {
      display: inline-flex; align-items: center; gap: 8px;
      background: #fff; border: 1px solid #e2e8f0; border-radius: 999px;
      padding: 7px 14px; font-size: 13.5px; font-weight: 600; color: #475569;
    }
    .pill.done { background: #ecfdf5; border-color: #a7f3d0; color: #059669; }
    .dot { width: 9px; height: 9px; border-radius: 50%; background: #2563eb; }
    .pill.done .dot { background: #059669; }
    .stage-card {
      max-width: 1120px; width: 100%; margin: 0 auto; flex: 1; position: relative; overflow: hidden;
      background: #fff; border: 1px solid #e2e8f0; border-radius: 16px;
      padding: 18px; display: flex; align-items: center; justify-content: center;
      box-shadow: 0 2px 8px rgba(15,23,42,.05); touch-action: none;
    }
    .stage-card.can-pan { cursor: grab; }
    .stage-card.is-panning { cursor: grabbing; }
    .frame {
      position: relative; display: inline-block; max-width: 100%; line-height: 0;
      transform: translate(var(--px, 0px), var(--py, 0px)) scale(var(--z, 1));
      transform-origin: center center; transition: transform .12s ease-out;
    }
    .stage-card.is-panning .frame { transition: none; }
    .bg-img {
      display: block; max-width: 100%; max-height: 75vh; width: auto; height: auto;
      border-radius: 10px; box-shadow: 0 8px 24px rgba(15,23,42,.08); user-select: none;
    }
    .arrows { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; z-index: 3; }
    .layer { position: absolute; inset: 0; pointer-events: none; z-index: 4; }
    .pin {
      position: absolute; transform: translate(-50%, -50%) scale(var(--ps, 1));
      width: 36px; height: 36px; border-radius: 50%; border: 3px solid #fff;
      background: var(--c, #2563eb); color: #fff; font-weight: 700; font-size: 14px;
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 4px 14px rgba(15,23,42,.28); cursor: pointer; pointer-events: auto;
      transition: transform .15s; padding: 0;
    }
    .pin:hover { transform: translate(-50%, -50%) scale(calc(var(--ps, 1) * 1.14)); z-index: 10; }
    .pin.size-sm { width: 26px; height: 26px; font-size: 11.5px; border-width: 2.5px; }
    .pin.size-lg { width: 46px; height: 46px; font-size: 16.5px; border-width: 3.5px; }
    .pin.shape-ring {
      width: 46px; height: 46px; background: rgba(255,255,255,.06); border: 3.5px solid var(--c, #2563eb);
      box-shadow: 0 0 0 2px rgba(255,255,255,.9), 0 3px 10px rgba(15,23,42,.22); color: transparent;
    }
    .pin.shape-ring.size-sm { width: 34px; height: 34px; }
    .pin.shape-ring.size-lg { width: 64px; height: 64px; }
    .pin.shape-box {
      width: auto; height: auto; border-radius: 10px; border: 2.5px solid var(--c, #2563eb);
      background: color-mix(in srgb, var(--c, #2563eb) 22%, transparent);
      transform: translate(-50%, -50%); color: transparent;
    }
    .pin.shape-box:hover { transform: translate(-50%, -50%); background: color-mix(in srgb, var(--c, #2563eb) 34%, transparent); }
    .pin.shape-label {
      width: auto; height: auto; min-height: 32px; padding: 4px 11px 4px 5px; border-radius: 999px;
      font-size: 13px; gap: 7px; white-space: nowrap;
    }
    .cbadge {
      position: absolute; top: -8px; left: -8px; min-width: 20px; height: 20px; padding: 0 4px;
      border-radius: 999px; background: var(--c, #2563eb); color: #fff; font-size: 11px; font-weight: 800;
      border: 2px solid #fff; display: inline-flex; align-items: center; justify-content: center; pointer-events: none;
    }
    .lnum {
      width: 22px; height: 22px; border-radius: 50%; background: rgba(255,255,255,.24); color: #fff;
      font-size: 11.5px; font-weight: 800; display: inline-flex; align-items: center; justify-content: center;
    }
    .zoom-bar {
      position: absolute; right: 14px; bottom: 14px; display: inline-flex; align-items: center; gap: 2px;
      background: rgba(255,255,255,.94); border: 1px solid #cbd5e1; border-radius: 999px;
      padding: 4px; box-shadow: 0 6px 20px rgba(15,23,42,.1); z-index: 20;
    }
    .zbtn {
      border: none; background: transparent; color: #0f172a; font-weight: 700; cursor: pointer;
      border-radius: 999px; height: 28px; min-width: 28px; padding: 0 7px; font-size: 14px;
    }
    .zbtn:hover { background: #f1f5f9; }
    .pin.pulse::after {
      content: ""; position: absolute; inset: -4px; border-radius: 50%;
      border: 2.5px solid var(--c, #2563eb); animation: pulse 2.1s infinite; pointer-events: none;
    }
    .pin.visited::before {
      content: "✓"; position: absolute; top: -5px; right: -5px;
      width: 17px; height: 17px; border-radius: 50%; background: #059669; color: #fff;
      font-size: 10px; display: flex; align-items: center; justify-content: center; border: 2px solid #fff;
    }
    @keyframes pulse { 0% { transform: scale(1); opacity: .75; } 75%,100% { transform: scale(1.75); opacity: 0; } }
    .tag {
      position: absolute; top: calc(100% + 7px); left: 50%; transform: translateX(-50%);
      background: rgba(15,23,42,.88); color: #fff; font-size: 12px; font-weight: 600;
      padding: 4px 9px; border-radius: 6px; white-space: nowrap; pointer-events: none; line-height: 1.3;
    }
    .nav { display: flex; justify-content: center; align-items: center; gap: 14px; }
    .btn {
      border: 1px solid #cbd5e1; background: #fff; color: #0f172a; border-radius: 8px;
      padding: 7px 14px; font-size: 13.5px; font-weight: 600; cursor: pointer;
    }
    .btn:hover { background: #f1f5f9; }
    .btn.primary { background: #2563eb; border-color: #2563eb; color: #fff; }
    .btn.primary:hover { background: #1d4ed8; }
    .backdrop {
      position: fixed; inset: 0; background: rgba(15,23,42,.48); backdrop-filter: blur(3px);
      display: none; align-items: center; justify-content: center; padding: 20px; z-index: 50;
    }
    .backdrop.open { display: flex; }
    .modal {
      width: 100%; max-width: 540px; max-height: 88vh; background: #fff; border-radius: 16px;
      overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 20px 50px rgba(15,23,42,.22);
    }
    .m-head { padding: 16px 20px; border-bottom: 1px solid #e2e8f0; display: flex; align-items: center; gap: 12px; }
    .badge {
      width: 32px; height: 32px; border-radius: 50%; color: #fff; font-weight: 700;
      display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .m-title { margin: 0; font-size: 18px; flex: 1; }
    .close { border: none; background: transparent; font-size: 18px; cursor: pointer; color: #64748b; }
    .m-body { padding: 20px; overflow-y: auto; }
    .m-img { width: 100%; max-height: 280px; object-fit: contain; border-radius: 10px; margin-bottom: 14px; background: #f1f5f9; cursor: zoom-in; }
    .lightbox {
      position: fixed; inset: 0; background: rgba(15,23,42,.86); display: none;
      align-items: center; justify-content: center; padding: 24px; z-index: 90; cursor: zoom-out;
    }
    .lightbox.open { display: flex; }
    .lightbox img { max-width: 94vw; max-height: 90vh; border-radius: 10px; }
    .m-video { position: relative; width: 100%; padding-top: 56.25%; border-radius: 10px; overflow: hidden; margin-bottom: 14px; background: #000; }
    .m-video iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
    .m-text { font-size: 15px; line-height: 1.65; white-space: pre-wrap; }
    .m-link {
      display: inline-block; margin-top: 16px; padding: 9px 14px; border-radius: 8px;
      background: #eff6ff; color: #2563eb; font-weight: 600; text-decoration: none;
    }
    .m-foot { padding: 12px 20px; border-top: 1px solid #e2e8f0; background: #fafcff; display: flex; justify-content: space-between; align-items: center; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${safeTitle}</h1>
      ${safeDesc ? `<p class="desc">${safeDesc}</p>` : ''}
    </div>
    <div class="pill" id="pill"><span class="dot"></span><span id="prog"></span></div>
  </div>
  <div class="stage-card" id="stageCard">
    <div class="frame" id="frame">
      <img id="bg" class="bg-img" alt="${safeTitle}" draggable="false" />
      <svg id="arrows" class="arrows" aria-hidden="true"></svg>
      <div id="layer" class="layer"></div>
    </div>
    <div class="zoom-bar">
      <button class="zbtn" id="zOut" title="Zooma ut">−</button>
      <button class="zbtn" id="zReset" style="font-size:12px;color:#475569;">100%</button>
      <button class="zbtn" id="zIn" title="Zooma in">+</button>
    </div>
  </div>
  <div class="nav">
    <button class="btn" id="prev">← Föregående</button>
    <span id="counter" style="font-size:13.5px;color:#475569;">Klicka på en punkt i bilden</span>
    <button class="btn" id="next">Nästa →</button>
  </div>
  <div class="backdrop" id="backdrop">
    <div class="modal">
      <div class="m-head">
        <div class="badge" id="mBadge"></div>
        <h2 class="m-title" id="mTitle"></h2>
        <button class="close" id="mClose" aria-label="Stäng">✕</button>
      </div>
      <div class="m-body">
        <img id="mImg" class="m-img" style="display:none" alt="" />
        <div id="mVid" class="m-video" style="display:none"></div>
        <div id="mText" class="m-text"></div>
        <a id="mLink" class="m-link" style="display:none" target="_blank" rel="noopener noreferrer"></a>
      </div>
      <div class="m-foot">
        <button class="btn" id="mPrev">← Föregående</button>
        <span id="mStep" style="font-size:12.5px;color:#64748b;"></span>
        <button class="btn primary" id="mNext">Nästa →</button>
      </div>
    </div>
  </div>
  <div class="lightbox" id="lightbox"><img id="lbImg" alt="" /></div>
  <script>
    const DATA = ${serialized};
    const visited = new Set();
    let currentIdx = -1;
    let zoom = 1, panX = 0, panY = 0;
    const bg = document.getElementById('bg');
    const frame = document.getElementById('frame');
    const stageCard = document.getElementById('stageCard');
    const arrowsSvg = document.getElementById('arrows');
    const layer = document.getElementById('layer');
    const pill = document.getElementById('pill');
    const prog = document.getElementById('prog');
    const counter = document.getElementById('counter');
    const backdrop = document.getElementById('backdrop');
    const lightbox = document.getElementById('lightbox');

    bg.src = DATA.backgroundImage;

    function applyZoom() {
      if (zoom <= 1.001) { zoom = 1; panX = 0; panY = 0; }
      const ps = Math.round((1 / Math.pow(zoom, 0.72)) * 1000) / 1000;
      frame.style.setProperty('--z', String(zoom));
      frame.style.setProperty('--px', Math.round(panX) + 'px');
      frame.style.setProperty('--py', Math.round(panY) + 'px');
      frame.style.setProperty('--ps', String(ps));
      document.getElementById('zReset').textContent = Math.round(zoom * 100) + '%';
      stageCard.classList.toggle('can-pan', zoom > 1);
      renderArrows();
    }
    function setZoom(next) {
      const c = Math.max(1, Math.min(4, Math.round(next * 1000) / 1000));
      if (c === 1) { zoom = 1; panX = 0; panY = 0; }
      else { const r = c / zoom; zoom = c; panX *= r; panY *= r; }
      applyZoom();
    }
    document.getElementById('zIn').onclick = () => setZoom(zoom + 0.35);
    document.getElementById('zOut').onclick = () => setZoom(zoom - 0.35);
    document.getElementById('zReset').onclick = () => setZoom(1);
    stageCard.addEventListener('wheel', (e) => {
      e.preventDefault();
      setZoom(zoom + (e.ctrlKey ? -e.deltaY * 0.012 : -e.deltaY * 0.0022));
    }, { passive: false });
    let pDist = 0, pZoom = 1;
    stageCard.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 2) return;
      pDist = Math.hypot(e.touches[1].clientX - e.touches[0].clientX, e.touches[1].clientY - e.touches[0].clientY);
      pZoom = zoom;
    }, { passive: true });
    stageCard.addEventListener('touchmove', (e) => {
      if (e.touches.length !== 2 || pDist <= 0) return;
      e.preventDefault();
      const d = Math.hypot(e.touches[1].clientX - e.touches[0].clientX, e.touches[1].clientY - e.touches[0].clientY);
      setZoom(pZoom * (d / pDist));
    }, { passive: false });
    stageCard.addEventListener('touchend', (e) => { if (e.touches.length < 2) pDist = 0; }, { passive: true });
    stageCard.addEventListener('pointerdown', (e) => {
      if (zoom <= 1 || e.target.closest('.pin') || e.target.closest('.zoom-bar')) return;
      const sx = e.clientX, sy = e.clientY, ox = panX, oy = panY;
      stageCard.classList.add('is-panning');
      const mv = (ev) => { panX = ox + (ev.clientX - sx); panY = oy + (ev.clientY - sy); applyZoom(); };
      const up = () => { stageCard.classList.remove('is-panning'); window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
    });
    document.getElementById('mImg').onclick = () => {
      document.getElementById('lbImg').src = document.getElementById('mImg').src;
      lightbox.classList.add('open');
    };
    lightbox.onclick = () => lightbox.classList.remove('open');

    function pinText(hs, i) {
      if (hs.markerType === 'icon') return hs.icon || 'i';
      if (hs.markerType === 'plus') return '+';
      return String(i + 1);
    }

    function renderArrows() {
      const w = bg.clientWidth, h = bg.clientHeight;
      arrowsSvg.innerHTML = '';
      if (!w || !h) return;
      arrowsSvg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      const ps = Math.round((1 / Math.pow(zoom, 0.72)) * 1000) / 1000;
      const ns = 'http://www.w3.org/2000/svg';
      DATA.hotspots.forEach((hs, i) => {
        if (!hs.arrows || !hs.arrows.length) return;
        const x1 = (hs.x / 100) * w, y1 = (hs.y / 100) * h;
        hs.arrows.forEach((ar) => {
          const x2 = (ar.x / 100) * w, y2 = (ar.y / 100) * h;
          const dx = x2 - x1, dy = y2 - y1;
          if (Math.hypot(dx, dy) < 4) return;
          const a = Math.atan2(dy, dx), hl = 14 * ps, hw = 6.5 * ps;
          const ex = x2 - Math.cos(a) * hl * 0.72, ey = y2 - Math.sin(a) * hl * 0.72;
          const pts = x2.toFixed(1)+','+y2.toFixed(1)+' '+(x2-hl*Math.cos(a)+hw*Math.sin(a)).toFixed(1)+','+(y2-hl*Math.sin(a)-hw*Math.cos(a)).toFixed(1)+' '+(x2-hl*Math.cos(a)-hw*Math.sin(a)).toFixed(1)+','+(y2-hl*Math.sin(a)+hw*Math.cos(a)).toFixed(1);
          const g = document.createElementNS(ns, 'g');
          const mk = (tag, attrs) => { const el = document.createElementNS(ns, tag); Object.entries(attrs).forEach(([k,v]) => el.setAttribute(k, v)); return el; };
          const hit = mk('line', { x1, y1, x2, y2, stroke: 'transparent', 'stroke-width': 18, style: 'cursor:pointer;pointer-events:stroke;' });
          const halo = mk('line', { x1, y1, x2: ex, y2: ey, stroke: 'rgba(255,255,255,.92)', 'stroke-width': (7.5*ps).toFixed(1), 'stroke-linecap': 'round' });
          const main = mk('line', { x1, y1, x2: ex, y2: ey, stroke: hs.color, 'stroke-width': (3.5*ps).toFixed(1), 'stroke-linecap': 'round' });
          const hh = mk('polygon', { points: pts, fill: 'rgba(255,255,255,.94)', stroke: 'rgba(255,255,255,.94)', 'stroke-width': 3, 'stroke-linejoin': 'round' });
          const hf = mk('polygon', { points: pts, fill: hs.color, style: 'cursor:pointer;pointer-events:auto;' });
          hit.onclick = () => openModal(i);
          hf.onclick = () => openModal(i);
          g.append(hit, halo, hh, main, hf);
          arrowsSvg.appendChild(g);
        });
      });
    }

    function render() {
      layer.innerHTML = '';
      DATA.hotspots.forEach((hs, i) => {
        const shape = hs.shape || 'circle';
        const size = hs.size || 'md';
        const b = document.createElement('button');
        b.className = 'pin shape-' + shape + ' size-' + size + (hs.pulse && shape !== 'box' ? ' pulse' : '') + (visited.has(hs.id) ? ' visited' : '');
        b.style.left = hs.x + '%';
        b.style.top = hs.y + '%';
        b.style.setProperty('--c', hs.color);
        b.title = hs.title;
        if (shape === 'ring' || shape === 'box') {
          if (shape === 'box') { b.style.width = (hs.width || 12) + '%'; b.style.height = (hs.height || 10) + '%'; }
          const cb = document.createElement('span'); cb.className = 'cbadge'; cb.textContent = String(i + 1); b.appendChild(cb);
        } else if (shape === 'label') {
          const ln = document.createElement('span'); ln.className = 'lnum'; ln.textContent = String(i + 1);
          const lt = document.createElement('span'); lt.textContent = hs.title || ('Punkt ' + (i + 1));
          b.append(ln, lt);
        } else {
          b.textContent = pinText(hs, i);
        }
        if (DATA.showLabels && hs.title && shape !== 'label') {
          const t = document.createElement('span');
          t.className = 'tag';
          t.textContent = hs.title;
          b.appendChild(t);
        }
        b.addEventListener('click', () => openModal(i));
        layer.appendChild(b);
      });
      const total = DATA.hotspots.length;
      prog.textContent = visited.size + ' av ' + total + ' punkter utforskade';
      pill.classList.toggle('done', total > 0 && visited.size === total);
      renderArrows();
    }
    bg.addEventListener('load', renderArrows);
    window.addEventListener('resize', renderArrows);

    function openModal(i) {
      if (!DATA.hotspots.length) return;
      currentIdx = (i + DATA.hotspots.length) % DATA.hotspots.length;
      const hs = DATA.hotspots[currentIdx];
      visited.add(hs.id);
      render();
      document.getElementById('mBadge').style.background = hs.color;
      document.getElementById('mBadge').textContent = pinText(hs, currentIdx);
      document.getElementById('mTitle').textContent = hs.title;
      document.getElementById('mText').textContent = hs.body;
      const img = document.getElementById('mImg');
      if (hs.image) { img.src = hs.image; img.style.display = 'block'; } else { img.style.display = 'none'; }
      const vid = document.getElementById('mVid');
      if (hs.youtubeId) {
        vid.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + hs.youtubeId + '" allowfullscreen></iframe>';
        vid.style.display = 'block';
      } else { vid.innerHTML = ''; vid.style.display = 'none'; }
      const link = document.getElementById('mLink');
      if (hs.linkUrl) {
        link.href = hs.linkUrl;
        link.textContent = (hs.linkLabel || 'Öppna länk') + ' ↗';
        link.style.display = 'inline-block';
      } else { link.style.display = 'none'; }
      document.getElementById('mStep').textContent = (currentIdx + 1) + ' / ' + DATA.hotspots.length;
      counter.textContent = 'Punkt ' + (currentIdx + 1) + ' av ' + DATA.hotspots.length + ': ' + hs.title;
      backdrop.classList.add('open');
    }

    function closeModal() {
      backdrop.classList.remove('open');
      document.getElementById('mVid').innerHTML = '';
    }

    document.getElementById('mClose').onclick = closeModal;
    backdrop.onclick = (e) => { if (e.target === backdrop) closeModal(); };
    document.getElementById('mPrev').onclick = () => openModal(currentIdx - 1);
    document.getElementById('mNext').onclick = () => openModal(currentIdx + 1);
    document.getElementById('prev').onclick = () => openModal(currentIdx < 0 ? 0 : currentIdx - 1);
    document.getElementById('next').onclick = () => openModal(currentIdx < 0 ? 0 : currentIdx + 1);
    document.addEventListener('keydown', (e) => {
      if (!backdrop.classList.contains('open')) return;
      if (e.key === 'Escape') closeModal();
      if (e.key === 'ArrowLeft') openModal(currentIdx - 1);
      if (e.key === 'ArrowRight') openModal(currentIdx + 1);
    });

    render();
  </script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeFileName}.html`;
  a.click();
  URL.revokeObjectURL(url);
}
