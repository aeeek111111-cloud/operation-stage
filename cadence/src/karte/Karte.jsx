/* Die Karte: Leaflet mit OpenStreetMap, ohne Netz eine gezeichnete Ersatzkarte. */
import { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { Check, ChevronRight, Footprints, Coffee, Leaf, MapPin } from 'lucide-react';
import { esc, EASE, spring, SPORTS, shortWhen, hashStr, mulberry32, fmtDist, sportOf } from '../core/basis.jsx';
import { CARTO_KEY } from '../../brand.js';
import { SANDBOXED } from '../core/geo.js';
import { t } from '../lib/i18n.js';
import { byId, CLUB_CATS } from '../core/backend.js';
import { C, useApp, Press } from '../ui/kit.jsx';
import { SportKachel } from '../ui/SportKopf.jsx';
import { PeopleStack } from './Einheiten.jsx';


/* Leaflet 1.9.4 liegt neben der App (build.mjs) und wird erst beim Öffnen der Karte geladen. Kein fremder Server, geprüfte Prüfsumme. */
let leafletPromise = null;
function loadLeaflet() {
  if (typeof window === 'undefined') return Promise.reject(new Error('ssr'));
  if (window.L && window.L.map) return Promise.resolve(window.L);
  if (leafletPromise) return leafletPromise;
  if (SANDBOXED) return Promise.reject(new Error('offline'));
  const ORTE = ['', '']; // zweimal derselbe Ort: Bei schlechtem Netz gibt es einen zweiten Versuch
  const SRI = { js: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=', css: 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=' };
  leafletPromise = new Promise((resolve, reject) => {
    let i = 0;
    const attempt = () => {
      if (i >= ORTE.length) { leafletPromise = null; reject(new Error('leaflet')); return; }
      const base = ORTE[i++];
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = `${base}leaflet.css`; css.integrity = SRI.css; css.crossOrigin = 'anonymous';
      const cssReady = new Promise((r) => { css.onload = r; css.onerror = r; setTimeout(r, 4000); });
      document.head.appendChild(css);
      const s = document.createElement('script'); s.src = `${base}leaflet.js`; s.integrity = SRI.js; s.crossOrigin = 'anonymous'; s.async = true;
      s.onload = () => { if (window.L && window.L.map) cssReady.then(() => resolve(window.L)); else { s.remove(); css.remove(); attempt(); } };
      s.onerror = () => { s.remove(); css.remove(); attempt(); };
      document.head.appendChild(s);
    };
    attempt();
  });
  return leafletPromise;
}
export const MAP_FILTERS = [
  { id: 'all', label: 'Alle' }, { id: 'heat', label: 'Wo viel los ist' }, { id: 'ev', label: 'Events' }, { id: 'run', label: 'Laufen' }, { id: 'hyrox', label: 'HYROX' }, { id: 'strength', label: 'Kraft' }, { id: 'trail', label: 'Trail' }, { id: 'bike', label: 'Rad' },
];
export const matchFilter = (ev, f) => f === 'all' || (f === 'hyrox' ? ev.sport === 'hybrid' : ev.sport === f);

/* Stilisierte Ersatzkarte (Canvas-GridLayer), falls keine Kartenkacheln geladen werden können.
   Deterministisch in Weltkoordinaten (Zoom 16) – Straßenraster, Hauptstraßen, Parks und Flüsse. */
function drawStylizedTile(ctx, { x, y, z }, size, r) {
  const s = 2 ** (16 - z); const x0 = x * size * s, y0 = y * size * s, span = size * s;
  ctx.setTransform(r / s, 0, 0, r / s, (-x0 * r) / s, (-y0 * r) / s);
  ctx.fillStyle = '#F3F3F6'; ctx.fillRect(x0, y0, span, span);
  const CELL = 1400;
  const i0 = Math.floor(x0 / CELL) - 1, i1 = Math.floor((x0 + span) / CELL) + 1;
  const j0 = Math.floor(y0 / CELL) - 1, j1 = Math.floor((y0 + span) / CELL) + 1;
  for (let i = i0; i <= i1; i++) {
    for (let j = j0; j <= j1; j++) {
      const rnd = mulberry32(hashStr(`${i}:${j}`)); const kind = rnd();
      const ox = i * CELL, oy = j * CELL;
      if (kind < 0.13) {
        ctx.fillStyle = '#E4E4E9'; ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(ox + 80, oy + 80, CELL - 160, CELL - 160, 140); else ctx.rect(ox + 80, oy + 80, CELL - 160, CELL - 160);
        ctx.fill();
        if (z >= 14) { ctx.strokeStyle = '#F3F3F6'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(ox + 140, oy + CELL * 0.7); ctx.bezierCurveTo(ox + CELL * 0.4, oy + CELL * 0.2, ox + CELL * 0.6, oy + CELL * 0.9, ox + CELL - 140, oy + CELL * 0.35); ctx.stroke(); }
        continue;
      }
      if (z < 13) continue;
      const ang = (rnd() - 0.5) * 0.9; const gap = 115 + Math.floor(rnd() * 60);
      ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, CELL, CELL); ctx.clip();
      ctx.translate(ox + CELL / 2, oy + CELL / 2); ctx.rotate(ang);
      if (z >= 15) {
        ctx.fillStyle = '#E4E4E9';
        for (let a = -CELL; a < CELL; a += gap) for (let b = -CELL; b < CELL; b += gap) {
          const h = hashStr(`${i}:${j}:${a}:${b}`) % 100; if (h < 18) continue;
          ctx.fillRect(a + 14, b + 14, gap - 28, gap - 28);
        }
      }
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(9, 0.9 * s); ctx.beginPath();
      for (let k = -CELL; k <= CELL; k += gap) { ctx.moveTo(-CELL, k); ctx.lineTo(CELL, k); ctx.moveTo(k, -CELL); ctx.lineTo(k, CELL); }
      ctx.stroke(); ctx.restore();
    }
  }
  const major = (w, color) => {
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath();
    for (let i = i0; i <= i1; i++) { ctx.moveTo(i * CELL, y0 - 10); ctx.lineTo(i * CELL, y0 + span + 10); }
    for (let j = j0; j <= j1; j++) { ctx.moveTo(x0 - 10, j * CELL); ctx.lineTo(x0 + span + 10, j * CELL); }
    ctx.stroke();
  };
  major(Math.max(26, 2.6 * s), '#E4E4E9'); major(Math.max(18, 1.6 * s), '#FFFFFF');
  const P_RIV = 9000; const k0 = Math.floor(y0 / P_RIV) - 1, k1 = Math.floor((y0 + span) / P_RIV) + 1;
  ctx.strokeStyle = '#F3F3F6'; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(170, 2.8 * s);
  for (let k = k0; k <= k1; k++) {
    if (hashStr(`r${k}`) % 3 === 0) continue;
    ctx.beginPath();
    for (let px = x0 - 400, n = 0; px <= x0 + span + 400; px += span / 28, n++) {
      const py = k * P_RIV + 4500 + 900 * Math.sin(px / 2600 + k * 1.7) + 320 * Math.sin(px / 870 + k);
      if (n === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
}
function stylizedLayer(L) {
  const Layer = L.GridLayer.extend({
    createTile(coords) {
      const tile = document.createElement('canvas'); const size = this.getTileSize().x; const r = Math.min(2, window.devicePixelRatio || 1);
      tile.width = size * r; tile.height = size * r;
      try { drawStylizedTile(tile.getContext('2d'), coords, size, r); } catch { /* leere Kachel */ }
      return tile;
    },
  });
  return new Layer({ tileSize: 256, minZoom: 10, maxZoom: 19, keepBuffer: 2, updateWhenZooming: false });
}

/** Pin als React-Portal im Leaflet-Marker: Sport-Icon + Teilnehmerzahl; ausgewählt hebt er sich an */
function MarkerPin({ item, selected }) {
  if (item.kind === 'sport') { // echtes Event: dunkles Rauchglas
    const S = sportOf(item.sport);
    return (
      <div className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2">
        <span className="ink flex h-[34px] items-center gap-1.5 rounded-full px-2.5 text-f12 font-semibold">{item.spot ? <MapPin size={15} /> : <S.icon size={15} />}{item.kurz && <span className="tnum whitespace-nowrap" translate="no">{item.kurz}</span>}{item.dabei && <Check size={13} className="bold" />}</span>
      </div>
    );
  }
  if (item.kind === 'club') {
    const S = sportOf(item.sport);
    return (
      <div className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2">
        <div className="flex h-[28px] max-w-[150px] items-center gap-1 rounded-full border border-[rgba(17,17,19,.75)] bg-[rgba(251,251,252,.96)] pl-1 pr-2.5 text-f12 font-semibold text-obsidian shadow-[0_6px_14px_-6px_rgba(17,17,19,.35)]">
          <span className="flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-full bg-obsidian text-white"><S.icon size={11} /></span>
          <span className="truncate">{item.title}</span>
        </div>
      </div>
    );
  }
  if (item.kind === 'spot') {
    return (
      <div className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2" title="Läufer-Spot">
        <div className="flex h-[26px] items-center gap-1 rounded-full border border-white bg-[rgba(243,243,246,.92)] px-2 text-f12 font-semibold text-obsidian shadow-[0_6px_14px_-6px_rgba(17,17,19,.35)]">
          <Footprints size={11} /> {item.count}
        </div>
      </div>
    );
  }
  const S = SPORTS[item.sport] || SPORTS.run;
  return (
    <div className="absolute left-0 top-0" style={{ transform: 'translate(-50%, -100%)' }}>
      <motion.div className="flex flex-col items-center" style={{ transformOrigin: '50% 100%' }}
        initial={item.fresh ? { y: -40, opacity: 0 } : false} animate={{ y: selected ? -10 : 0, scale: selected ? 1.12 : 1, opacity: 1 }} transition={spring}>
        <span className={`pin flex h-[34px] items-center gap-1.5 rounded-full pl-[5px] pr-2.5 text-f12 font-semibold ${selected ? 'pin-sel' : ''}`}>
          <span className={`flex h-[24px] w-[24px] items-center justify-center rounded-full ${selected ? 'bg-white/[0.14]' : item.mine ? 'bg-obsidian text-white' : 'bg-dunst'}`}><S.icon size={13} /></span>
          <span className="tnum">{item.going}</span>
          {item.joined && <Check size={12} className={`bold ${selected ? 'text-dunst' : 'text-obsidian'}`} />}
        </span>
        <svg width="12" height="7" viewBox="0 0 12 7" className="-mt-px" aria-hidden="true"><path d="M0 0h12L7.2 5.8a1.6 1.6 0 0 1-2.4 0Z" fill={selected ? C.ink : '#F3F3F6'} /></svg>
      </motion.div>
      <motion.span className="absolute left-1/2 top-full -ml-[7px] -mt-[3px] block h-[6px] w-[14px] rounded-[50%] bg-[rgba(17,17,19,.22)]" animate={{ scale: selected ? 1.5 : 1, opacity: selected ? 0.6 : 1 }} transition={spring} aria-hidden="true" />
    </div>
  );
}

const pinLabel = (it) => (it.kind === 'sport' ? `${it.title}, ${it.wann}` : it.kind === 'club' ? `${it.title}, ${t(`${CLUB_CATS[it.cat] || 'Club'}, Details öffnen`)}` : `${it.title}, ${t(`${shortWhen(it.start)}, ${it.going} dabei${it.joined ? ', du bist dabei' : ''}`)}`);
export function LeafletMap({ waerme = null, home, user, approx, items, selectedId, onSelect, onMoveEnd, apiRef, onStatus }) {
  const box = useRef(null);
  const mapRef = useRef(null); const LRef = useRef(null);
  const markers = useRef(new Map()); const userM = useRef(null);
  const [els, setEls] = useState(() => new Map());
  const [ready, setReady] = useState(false);
  const cb = useRef({}); cb.current = { onSelect, onMoveEnd, onStatus };
  // Clustering: nahe Pins verschmelzen beim Herauszoomen zu ruhigen Zahlen-Bubbles (Mitglieder werden nur ausgeblendet)
  const clusters = useRef([]);
  const itemsRef = useRef(items); itemsRef.current = items;
  const selRef = useRef(selectedId); selRef.current = selectedId;
  const recluster = useRef(() => {});
  recluster.current = () => {
    const L = LRef.current, map = mapRef.current; if (!L || !map) return;
    clusters.current.forEach((m) => map.removeLayer(m)); clusters.current = [];
    const z = map.getZoom(); const sel = selRef.current; const hidden = new Set();
    if (z < 15) {
      const pts = itemsRef.current.filter((it) => it.kind !== 'spot' && it.id !== sel && markers.current.has(it.id))
        .map((it) => ({ it, p: map.project([it.lat, it.lng], z) }))
        .sort((a, b) => Number(!!(b.it.mine || b.it.joined)) - Number(!!(a.it.mine || a.it.joined)));
      const R = 44;
      for (const a of pts) {
        if (hidden.has(a.it.id)) continue;
        const group = pts.filter((b) => !hidden.has(b.it.id) && Math.abs(b.p.x - a.p.x) < (a.it.kind === 'sport' && b.it.kind === 'sport' ? 78 : R) && Math.abs(b.p.y - a.p.y) < R); // Event-Pins tragen ein Datum und sind breiter
        if (group.length < 2) continue;
        group.forEach((g) => hidden.add(g.it.id));
        const n = group.length; const s = n < 10 ? 40 : n < 25 ? 46 : 52; const nurEvents = group.every((g) => g.it.kind === 'sport');
        const lat = group.reduce((x, g) => x + g.it.lat, 0) / n, lng = group.reduce((x, g) => x + g.it.lng, 0) / n;
        const m = L.marker([lat, lng], { icon: L.divIcon({ className: 'cad-marker', html: `<div class="cad-cluster${nurEvents ? ' ink' : ''}" style="--s:${esc(s)}px">${esc(n)}</div>`, iconSize: [0, 0], iconAnchor: [0, 0] }), keyboard: true, zIndexOffset: 300 });
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          map.flyToBounds(L.latLngBounds(group.map((g) => [g.it.lat, g.it.lng])), { maxZoom: Math.min(17, Math.max(15, z + 2)), duration: 0.7, paddingTopLeft: [30, 150], paddingBottomRight: [30, 210] });
        });
        m.addTo(map);
        const el = m.getElement(); if (el) el.setAttribute('aria-label', t(nurEvents ? `${n} Events, zum Vergrößern tippen` : `${n} Sessions, zum Vergrößern tippen`));
        clusters.current.push(m);
      }
    }
    for (const [id, rec] of markers.current) {
      const el = rec.m.getElement(); if (el) el.classList.toggle('cad-hidden', hidden.has(id) || (rec.spot && z < 12.5));
    }
  };
  useEffect(() => {
    const pins = markers.current;
    let dead = false; let ro = null; let moveT = 0; let failT = 0; let raf = 0;
    loadLeaflet().then((L) => {
      if (dead || !box.current) return;
      LRef.current = L;
      const map = L.map(box.current, { preferCanvas: true, zoomControl: false, attributionControl: false, minZoom: 2, maxZoom: 19, zoomSnap: 1, worldCopyJump: true, maxBounds: [[-85, -100000], [85, 100000]], maxBoundsViscosity: 1, fadeAnimation: false, zoomAnimation: true });
      mapRef.current = map;
      map.setView([home.lat, home.lng], 13);
      const attr = L.control.attribution({ prefix: false, position: 'topright' }).addTo(map);
      let fallbackOn = false;
      const fallback = () => {
        if (fallbackOn || dead) return; fallbackOn = true;
        map.eachLayer((l) => { if (l instanceof L.TileLayer) map.removeLayer(l); });
        box.current && box.current.classList.remove('soft-tiles');
        map.setMinZoom(10); if (map.getZoom() < 11) map.setZoom(12);
        stylizedLayer(L).addTo(map);
        attr.addAttribution('Stilisierte Karte · Kartenkacheln nicht erreichbar');
        cb.current.onStatus('stylized');
      };
      if (SANDBOXED) fallback();
      else {
        box.current.classList.add('soft-tiles');
        // Mit Schlüssel CARTO Positron in @2x. Ohne: OSM eine Stufe feiner. Unscharf wurde es früher bei halben Zoomstufen und beim Hochrechnen auf 19, beides gibt es nicht mehr.
        const osm = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'; const wie = { keepBuffer: 4, updateWhenIdle: false, updateWhenZooming: false }; const fein = L.Browser.retina;
        const tl = CARTO_KEY ? L.tileLayer(`https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(CARTO_KEY)}`, { ...wie, maxZoom: 20, attribution: `${osm}, &copy; <a href="https://carto.com/attribution" target="_blank" rel="noopener">CARTO</a>` })
          : L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { ...wie, maxZoom: fein ? 18 : 19, tileSize: fein ? 128 : 256, zoomOffset: fein ? 1 : 0, attribution: osm });
        map.setMaxZoom(fein && !CARTO_KEY ? 18 : 19);
        let loaded = 0, failed = 0;
        tl.on('tileload', () => { loaded++; if (loaded === 1) cb.current.onStatus('tiles'); });
        tl.on('tileerror', () => { failed++; if (!loaded && failed >= 4) fallback(); });
        tl.addTo(map);
        failT = setTimeout(() => { if (!loaded) fallback(); }, 6000);
      }
      map.on('click', () => cb.current.onSelect(null));
      map.on('zoomend', () => recluster.current());
      map.on('moveend', () => {
        clearTimeout(moveT);
        moveT = setTimeout(() => { const c = map.getCenter(); cb.current.onMoveEnd({ lat: c.lat, lng: ((c.lng + 540) % 360) - 180, zoom: map.getZoom() }); }, 280);
      });
      ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => map.invalidateSize({ pan: false })); });
      ro.observe(box.current);
      apiRef.current = {
        flyTo: (p, z = 14) => map.flyTo([p.lat, p.lng], Math.max(z, map.getMinZoom()), { duration: 0.9 }),
        center: () => { const c = map.getCenter(); return { lat: c.lat, lng: ((c.lng + 540) % 360) - 180 }; },
        invalidate: () => map.invalidateSize({ pan: false }),
        zeige: (l) => { if (l.length) map.flyToBounds(L.latLngBounds(l.map((p) => [p.lat, p.lng])), { maxZoom: 12, duration: 0.8, paddingTopLeft: [40, 150], paddingBottomRight: [40, 190] }); },
        reveal: (p) => {
          const pt = map.latLngToContainerPoint([p.lat, p.lng]); const size = map.getSize();
          const dy = pt.y > size.y - 330 || pt.y < 150 ? pt.y - size.y * 0.42 : 0;
          const dx = pt.x < 40 || pt.x > size.x - 40 ? pt.x - size.x / 2 : 0;
          if (dx || dy) map.panBy([dx, dy], { duration: 0.5 });
        },
      };
      [60, 350, 900].forEach((ms) => setTimeout(() => { if (!dead && mapRef.current) map.invalidateSize({ pan: false }); }, ms)); // die Seite fährt noch hoch, danach stimmt die Größe sicher
      setReady(true);
      if (!SANDBOXED || fallbackOn) cb.current.onStatus(fallbackOn ? 'stylized' : 'loading-tiles');
    }).catch(() => { if (!dead) cb.current.onStatus('error'); });
    return () => {
      dead = true; clearTimeout(moveT); clearTimeout(failT); cancelAnimationFrame(raf);
      if (ro) ro.disconnect();
      if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; }
      pins.clear(); clusters.current = []; userM.current = null; apiRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Pins synchronisieren (nur hinzufügen/entfernen, was sich geändert hat)
  useEffect(() => {
    const L = LRef.current, map = mapRef.current; if (!ready || !L || !map) return;
    const want = new Map(items.map((it) => [it.id, it]));
    let changed = false;
    for (const [id, rec] of markers.current) if (!want.has(id)) { map.removeLayer(rec.m); markers.current.delete(id); changed = true; }
    for (const [id, it] of want) {
      const rec = markers.current.get(id);
      if (rec) {
        if (rec.lat !== it.lat || rec.lng !== it.lng) { rec.m.setLatLng([it.lat, it.lng]); rec.lat = it.lat; rec.lng = it.lng; }
        const el = it.kind !== 'spot' && rec.m.getElement(); if (el) el.setAttribute('aria-label', pinLabel(it));
        continue;
      }
      const spot = it.kind === 'spot';
      const m = L.marker([it.lat, it.lng], { icon: L.divIcon({ className: 'cad-marker', html: '', iconSize: [0, 0], iconAnchor: [0, 0] }), keyboard: !spot, zIndexOffset: spot ? -200 : 0 });
      m.on('click', (e) => { L.DomEvent.stopPropagation(e); cb.current.onSelect(spot ? null : id); });
      m.addTo(map);
      const el = m.getElement();
      if (el) { if (spot) el.setAttribute('aria-hidden', 'true'); else el.setAttribute('aria-label', pinLabel(it)); }
      markers.current.set(id, { m, lat: it.lat, lng: it.lng, spot });
      changed = true;
    }
    if (changed) setEls(new Map([...markers.current].map(([id, r]) => [id, r.m.getElement()])));
    recluster.current();
  }, [items, ready]);
  useEffect(() => {
    if (!ready) return undefined;
    recluster.current();
    const rec = selectedId && markers.current.get(selectedId);
    if (rec) rec.m.setZIndexOffset(1000);
    return () => { if (rec) rec.m.setZIndexOffset(0); };
  }, [selectedId, ready]);
  // Wärmekarte: ein weicher Schein pro Stadt, ohne Zahl und ohne genauen Ort
  useEffect(() => {
    const L = LRef.current, map = mapRef.current; if (!ready || !L || !map || !waerme) return undefined;
    const l = waerme.map((c) => L.marker([c.lat, c.lng], { icon: L.divIcon({ className: 'cad-marker', html: `<div class="cad-heat" style="--s:${70 + c.stufe * 46}px"><span>${esc(c.city)}</span></div>`, iconSize: [0, 0], iconAnchor: [0, 0] }), interactive: false, keyboard: false, zIndexOffset: 100 * c.stufe }).addTo(map));
    return () => l.forEach((m) => map.removeLayer(m));
  }, [waerme, ready]);
  // Blauer Standort-Punkt mit Puls-Halo
  useEffect(() => {
    const L = LRef.current, map = mapRef.current; if (!ready || !L || !map || !user) return;
    const icon = L.divIcon({ className: 'cad-marker', html: `${approx ? '' : '<span class="udot-halo halo"></span>'}<span class="udot" style="${approx ? 'opacity:.55' : ''}"></span>`, iconSize: [20, 20], iconAnchor: [10, 10] });
    if (!userM.current) userM.current = L.marker([user.lat, user.lng], { icon, interactive: false, keyboard: false, zIndexOffset: 600 }).addTo(map);
    else { userM.current.setLatLng([user.lat, user.lng]); userM.current.setIcon(icon); }
  }, [user, approx, ready]);
  const byId = useMemo(() => new Map(items.map((it) => [it.id, it])), [items]);
  return (
    <div className="absolute inset-0 isolate" style={{ '--map-t': 'calc(var(--top) + 100px)' }}>
      <div ref={box} className="absolute inset-0" role="application" aria-label="Karte mit Treffen und Events in deiner Nähe" />
      {[...els].map(([id, el]) => { const it = byId.get(id); return it && el ? createPortal(<MarkerPin item={it} selected={id === selectedId} />, el, id) : null; })}
    </div>
  );
}

/** Vorschaukarte nach Tap auf einen Pin: Avatare, Pace-Gruppe, Coffee-Tag, 1-Tap „Dabei“ */
export function PreviewCard({ ev, onClose, onOpen }) {
  const { joinEvent } = useApp();
  const S = SPORTS[ev.sport] || SPORTS.run;
  return (
    <motion.div className="chrome gross pointer-events-auto mx-3 rounded-[28px] p-3.5" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={{ duration: 0.4, ease: EASE }}
      drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }} onDragEnd={(e, i) => { if (i.offset.y > 60) onClose(); }}>
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 text-left">
        <SportKachel sport={ev.sport} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-f12 font-semibold text-grau"><S.icon size={12} /> {S.label}{ev.mine && ' · Dein Treffen'}</span>
          <span className="block truncate text-f16 font-semibold tracking-[-0.015em]" translate="no">{ev.title}</span>
          <span className="block truncate text-f12 text-grau">{shortWhen(ev.start)} · {fmtDist(ev.away)} entfernt</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-nebel" />
      </button>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="rounded-full bg-dunst px-2.5 py-1 text-f12 font-semibold">{ev.pace}</span>
        <span className="rounded-full bg-dunst px-2.5 py-1 text-f12 font-semibold">{ev.level}</span>
        {ev.coffee && <span className="flex items-center gap-1 rounded-full bg-dunst px-2.5 py-1 text-f12 font-semibold text-obsidian">{ev.drink === 'matcha' ? <><Leaf size={12} /> danach Matcha</> : <><Coffee size={12} /> danach Kaffee</>}</span>}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="flex items-center gap-2"><PeopleStack ids={ev.people} size={28} /><span className="tnum text-f12 text-grau">{ev.going}/{ev.max}</span></span>
        <Press data-ticket="Dabei" onClick={() => joinEvent(ev)} disabled={ev.joined} className={`flex h-[40px] shrink-0 items-center gap-1.5 rounded-full px-5 text-f14 font-semibold ${ev.joined ? 'bg-dunst text-obsidian' : 'ink'}`}>
          {ev.joined ? <><Check size={15} className="bold" /> Dabei</> : 'Dabei'}
        </Press>
      </div>
    </motion.div>
  );
}
