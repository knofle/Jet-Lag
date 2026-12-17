// Hide and Seek Oslo: main app (map, questions, answers, timers, setup, sharing).
window.App = (() => {
  const D = window.OSLO_DATA;
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const r5 = n => Math.round(n * 1e5) / 1e5;
  const uid = () => Math.random().toString(36).slice(2, 9);
  // Bump on every change so you can see which version a phone is running (Setup tab).
  const VERSION = '14 (17 Dec 2026)';

  // ---------- Rules and presets (metric versions of the show's numbers, all editable) ----------
  const SIZES = {
    small: { label: 'Small', hideMins: 30, zoneR: 400, radar: [500, 1000, 2000, 3000, 5000], thermo: [500, 1500], tentacle: [1500], answerMins: 5, photoMins: 10 },
    medium: { label: 'Medium', hideMins: 60, zoneR: 400, radar: [500, 1000, 2000, 5000, 10000], thermo: [500, 1500, 5000], tentacle: [1500, 5000], answerMins: 5, photoMins: 10 },
    large: { label: 'Large', hideMins: 180, zoneR: 800, radar: [1000, 2000, 5000, 10000, 20000], thermo: [1000, 5000, 15000], tentacle: [1500, 15000], answerMins: 5, photoMins: 20 },
  };
  const QTYPES = {
    match: { label: 'Matching', draw: 3, keep: 1, color: '#3a86ff', help: 'Is your nearest ___ the same as mine?', yes: 'Same', no: 'Different' },
    measure: { label: 'Measuring', draw: 3, keep: 1, color: '#8338ec', help: 'Compared to me, are you closer to or further from your nearest ___?', yes: 'Closer', no: 'Further' },
    radar: { label: 'Radar', draw: 2, keep: 1, color: '#06a77d', help: 'Are you within ___ of me?', yes: 'Hit (inside)', no: 'Miss (outside)' },
    thermo: { label: 'Thermometer', draw: 2, keep: 1, color: '#f3722c', help: 'We moved from A to B. Are we hotter or colder?', yes: 'Hotter', no: 'Colder' },
    tentacle: { label: 'Tentacles', draw: 4, keep: 2, color: '#d4a017', help: 'Of all ___ within range of me, which are you closest to?' },
    photo: { label: 'Photo', draw: 1, keep: 1, color: '#6c757d', help: 'Send us a photo of ___.', yes: 'Photo sent' },
  };
  const TRANSIT = ['tbane', 'trikk', 'train', 'bus'];
  const CATS = {
    tbane: { label: 'T-bane station', color: '#e4572e' },
    trikk: { label: 'Trikk stop', color: '#1d8fe1' },
    train: { label: 'Train station', color: '#6a4c93' },
    bus: { label: 'Bus stop', color: '#c9184a' },
    museum: { label: 'Museum' }, park: { label: 'Park' }, library: { label: 'Library' }, hospital: { label: 'Hospital' },
    cinema: { label: 'Cinema' }, golf: { label: 'Golf course' }, embassy: { label: 'Embassy or consulate' },
    peak: { label: 'Hilltop' }, zoo: { label: 'Zoo or aquarium' },
  };
  const catLabel = c => c === 'district' ? 'Bydel (district)' : c === 'coastline' ? 'Coastline' : CATS[c].label;
  const MATCH_CATS = ['district'].concat(Object.keys(CATS));
  const MEASURE_CATS = ['coastline'].concat(Object.keys(CATS));
  const TENT_CATS = Object.keys(CATS);

  // ---------- State ----------
  // Game state (shared by link). Role is per phone and never shared.
  const KEY = 'hs_game';
  function fresh(size, keep) {
    const z = SIZES[size || 'medium'];
    return {
      v: 1, size: size || 'medium', zoneR: keep ? keep.zoneR : z.zoneR, zoneRs: keep && keep.zoneRs ? keep.zoneRs : {},
      mode: keep ? keep.mode : 'digital', drawHelp: keep ? keep.drawHelp : false,
      transit: keep ? keep.transit : { tbane: true, trikk: false, train: false, bus: false },
      q: [], t: { hideStart: null, hideMins: keep ? keep.t.hideMins : z.hideMins, seekEnd: null, custom: [] },
      places: keep ? keep.places : { rm: {}, add: {} }, seq: 1,
    };
  }
  function upgrade(s) {
    if (!s.mode) s.mode = 'digital';
    if (s.drawHelp == null) s.drawHelp = false;
    for (const q of s.q) if (!q.uid) q.uid = uid();
    return s;
  }
  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return upgrade(s); } catch (e) { }
    return fresh();
  }
  let S = load();
  function save() { localStorage.setItem(KEY, JSON.stringify(S)); }
  let role = localStorage.getItem('hs_role');
  // Per-phone map view choices from the Layers button. Display only: never part of the shared game.
  const V = { hide: {}, zones: false, area: true, light: true };
  try { Object.assign(V, JSON.parse(localStorage.getItem('hs_view') || '{}')); } catch (e) { /* keep defaults */ }
  const saveView = () => localStorage.setItem('hs_view', JSON.stringify(V));
  // Light or dark look, per phone. Auto follows the phone's own setting.
  const theme = () => localStorage.getItem('hs_theme') || 'auto';
  const applyTheme = () => { document.documentElement.dataset.theme = theme(); };
  applyTheme();
  const isHider = () => role === 'hider';
  const shading = () => role === 'seeker' && S.mode === 'digital';
  const physical = () => S.mode === 'physical';

  const pkey = p => p.name + '@' + p.lat + ',' + p.lon;
  function places(cat) {
    const base = D.stations[cat] || D.pois[cat] || [];
    const rm = new Set(S.places.rm[cat] || []);
    return base.filter(p => !rm.has(pkey(p))).concat(S.places.add[cat] || []);
  }
  const catKey = c => JSON.stringify([S.places.rm[c], S.places.add[c]]);
  // Hiding zone radius for a station type: its own value if set in Setup, else the game default.
  const zr = t => (S.zoneRs && S.zoneRs[t]) || S.zoneR;

  // ---------- Geometry ----------
  let zoneCache = {}, qCache = {}, lastRem = null;
  function hidingArea() {
    const on = TRANSIT.filter(t => S.transit[t]);
    const key = JSON.stringify([on, on.map(zr), on.map(catKey)]);
    if (zoneCache.key === key) return zoneCache.geo;
    let g = D.boundary;
    if (on.length) {
      const circles = [].concat(...on.map(t => places(t).map(p => Geo.circle([p.lat, p.lon], zr(t), 24))));
      g = Geo.intersect(Geo.union(circles), D.boundary);
    }
    zoneCache = { key, geo: g };
    return g;
  }
  const tentCands = q => places(q.cat).filter(p => Geo.dist(q.o, [p.lat, p.lon]) <= q.r);
  const districtAt = ll => D.districts.features.find(f => Geo.contains(f, ll));
  const distTo = (ll, cat) => cat === 'coastline' ? { d: Geo.distToLines(ll, D.coastline), p: null } : Geo.nearest(ll, places(cat));

  // Returns ['and' | 'not', area] for an answered question, or null.
  function qRegion(q) {
    if (q.ans == null || q.type === 'photo') return null;
    const key = q.uid + '|' + q.ans + '|' + (q.cat ? catKey(q.cat) : '');
    if (qCache[key] !== undefined) return qCache[key];
    const yes = q.ans === 'yes';
    let r = null;
    try {
      switch (q.type) {
        case 'radar': r = [yes ? 'and' : 'not', Geo.circle(q.o, q.r)]; break;
        case 'thermo': r = ['and', Geo.halfPlane(q.a, q.b, yes)]; break;
        case 'match': {
          let reg = null;
          if (q.cat === 'district') reg = districtAt(q.o);
          else { const pts = places(q.cat), n = Geo.nearest(q.o, pts); if (n.p) reg = Geo.cellOf(n.p, pts, D.boundary); }
          if (reg) r = [yes ? 'and' : 'not', reg];
          break;
        }
        case 'measure': {
          let reg;
          if (q.cat === 'coastline') reg = Geo.coastNear(D.coastGrid, Geo.distToLines(q.o, D.coastline));
          else { const pts = places(q.cat), d = Geo.nearest(q.o, pts).d; reg = Geo.union(pts.map(p => Geo.circle([p.lat, p.lon], d, 32))); }
          if (reg) r = [yes ? 'and' : 'not', reg];
          break;
        }
        case 'tentacle': {
          if (q.ans === '__none') { r = ['not', Geo.circle(q.o, q.r)]; break; }
          const c = tentCands(q), t = c.find(p => pkey(p) === q.ans);
          if (t) r = ['and', Geo.intersect(Geo.cellOf(t, c, D.boundary), Geo.circle(q.o, q.r))];
          break;
        }
      }
    } catch (e) { console.error(e); r = null; }
    qCache[key] = r;
    return r;
  }
  function remaining() {
    let g = hidingArea();
    for (const q of S.q) {
      const c = qRegion(q);
      if (!c || !g) continue;
      g = c[0] === 'and' ? Geo.intersect(g, c[1]) : Geo.diff(g, c[1]);
    }
    return g;
  }

  // ---------- Formatting ----------
  const fmtD = m => m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.0', '') + ' km';
  function fmtT(ms) {
    ms = Math.max(0, ms);
    const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60;
    const p = n => String(n).padStart(2, '0');
    return h ? h + ':' + p(m) + ':' + p(x) : p(m) + ':' + p(x);
  }
  function near(ll) {
    const n = Geo.nearest(ll, places('tbane').concat(places('trikk')));
    return n.p ? 'near ' + n.p.name + ' (' + fmtD(n.d) + ')' : ll[0].toFixed(4) + ', ' + ll[1].toFixed(4);
  }
  function qTitle(q) {
    switch (q.type) {
      case 'radar': return 'Radar ' + fmtD(q.r);
      case 'thermo': return 'Thermometer (' + fmtD(Geo.dist(q.a, q.b)) + ' moved)';
      case 'match': return 'Matching: ' + catLabel(q.cat);
      case 'measure': return 'Measuring: ' + catLabel(q.cat);
      case 'tentacle': return 'Tentacles: ' + catLabel(q.cat) + ' within ' + fmtD(q.r);
      case 'photo': return 'Photo: ' + q.text;
    }
    return QTYPES[q.type].label;
  }
  function ansText(q, ans) {
    if (ans === undefined) ans = q.ans;
    if (ans == null) return 'Not answered';
    if (q.type === 'tentacle') return ans === '__none' ? 'Out of range' : ans.split('@')[0];
    return ans === 'yes' ? QTYPES[q.type].yes : QTYPES[q.type].no;
  }
  function seekerPos(q) {
    if (q.type === 'thermo') return 'A ' + near(q.a) + ', B ' + near(q.b);
    if (q.type === 'photo') return '';
    return near(q.o);
  }

  // Hider side: work out the true answer from the hider's position h.
  function computeAnswer(q, h) {
    switch (q.type) {
      case 'radar': { const d = Geo.dist(h, q.o); return { ans: d <= q.r ? 'yes' : 'no', why: 'You are ' + fmtD(d) + ' from the seekers (radius ' + fmtD(q.r) + ').' }; }
      case 'thermo': { const da = Geo.dist(h, q.a), db = Geo.dist(h, q.b); return { ans: db < da ? 'yes' : 'no', why: 'You are ' + fmtD(da) + ' from their start and ' + fmtD(db) + ' from where they ended.' }; }
      case 'match': {
        if (q.cat === 'district') {
          const a = districtAt(h), b = districtAt(q.o);
          return { ans: a && b && a === b ? 'yes' : 'no', why: 'You: ' + (a ? a.properties.name : 'outside Oslo') + '. Seekers: ' + (b ? b.properties.name : 'outside Oslo') + '.' };
        }
        const a = Geo.nearest(h, places(q.cat)).p, b = Geo.nearest(q.o, places(q.cat)).p;
        return { ans: a && b && pkey(a) === pkey(b) ? 'yes' : 'no', why: 'Your nearest: ' + (a ? a.name : 'none') + '. Seekers\' nearest: ' + (b ? b.name : 'none') + '.' };
      }
      case 'measure': {
        const a = distTo(h, q.cat), b = distTo(q.o, q.cat);
        const nm = x => fmtD(x.d) + (x.p ? ' (' + x.p.name + ')' : '');
        return { ans: a.d < b.d ? 'yes' : 'no', why: 'You: ' + nm(a) + '. Seekers: ' + nm(b) + '.' };
      }
      case 'tentacle': {
        const d = Geo.dist(h, q.o);
        if (d > q.r) return { ans: '__none', why: 'You are ' + fmtD(d) + ' from the seekers, outside the ' + fmtD(q.r) + ' range.' };
        const c = tentCands(q), n = Geo.nearest(h, c).p;
        return { ans: n ? pkey(n) : '__none', why: n ? 'Closest of the ' + c.length + ' in range: ' + n.name + '.' : 'Nothing of that kind in range.' };
      }
      case 'photo': return { ans: null, why: 'Take the photo, send it in your chat, then press Photo sent.' };
    }
    return { ans: null, why: '' };
  }

  // Seeker side, physical maps: what to draw.
  function helpText(q) {
    if (q.ans == null) return '';
    const yes = q.ans === 'yes';
    switch (q.type) {
      case 'radar': return 'Draw a ' + fmtD(q.r) + ' circle around where you asked (' + near(q.o) + '). The hider is ' + (yes ? 'inside' : 'outside') + ' it.';
      case 'thermo': return 'Draw a line halfway between A (' + near(q.a) + ') and B (' + near(q.b) + '), at right angles to your path. The hider is on the ' + (yes ? 'B' : 'A') + ' side.';
      case 'match': {
        if (q.cat === 'district') { const f = districtAt(q.o); return 'You were in bydel ' + (f ? f.properties.name : '?') + '. The hider is ' + (yes ? 'in the same bydel.' : 'in a different bydel.'); }
        const n = Geo.nearest(q.o, places(q.cat)).p;
        return 'Your nearest ' + catLabel(q.cat).toLowerCase() + ' was ' + (n ? n.name : '?') + '. The hider\'s nearest is ' + (yes ? 'the same one.' : 'a different one.');
      }
      case 'measure': {
        const x = distTo(q.o, q.cat);
        if (q.cat === 'coastline') return 'You were ' + fmtD(x.d) + ' from the coast. The hider is ' + (yes ? 'closer to' : 'further from') + ' the coast than that.';
        return 'Your nearest ' + catLabel(q.cat).toLowerCase() + ' was ' + (x.p ? x.p.name : '?') + ', ' + fmtD(x.d) + ' away. Draw ' + fmtD(x.d) + ' circles around every ' + catLabel(q.cat).toLowerCase() + ': the hider is ' + (yes ? 'inside' : 'outside') + ' all of them.';
      }
      case 'tentacle':
        if (q.ans === '__none') return 'The hider is more than ' + fmtD(q.r) + ' from where you asked (' + near(q.o) + ').';
        return 'The hider is within ' + fmtD(q.r) + ' of where you asked, and closer to ' + q.ans.split('@')[0] + ' than to any other ' + catLabel(q.cat).toLowerCase() + ' in that range.';
    }
    return '';
  }

  // ---------- UI helpers ----------
  let toastT;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3500);
  }
  function busy(on) { $('#busy').hidden = !on; }
  function dialog(title, html) {
    $('#dlgTitle').textContent = title;
    $('#dlgBody').innerHTML = html;
    $('#dialog').hidden = false;
  }

  // ---------- Map ----------
  let map = null, info = null, accCircle = null;
  const L = {};
  function gkey() { return localStorage.getItem('hs_gkey') || (window.HS_CONFIG || {}).googleMapsKey || ''; }
  function mapMsg(m) { const e = $('#mapmsg'); e.textContent = m; e.hidden = !m; }
  function loadGoogle() {
    return new Promise((res, rej) => {
      window.__gmInit = res;
      window.gm_authFailure = () => mapMsg('Google Maps refused the API key. Check it under Setup.');
      const s = document.createElement('script'), k = gkey();
      s.src = 'https://maps.googleapis.com/maps/api/js?' + (k ? 'key=' + encodeURIComponent(k) + '&' : '') + 'callback=__gmInit&loading=async' + (I18N.on ? '&language=no&region=NO' : '');
      s.async = true;
      s.onerror = () => rej(new Error('Could not load Google Maps'));
      document.head.appendChild(s);
    });
  }
  function initMap() {
    const G = google.maps;
    map = new G.Map($('#map'), {
      center: { lat: 59.925, lng: 10.76 }, zoom: 11, gestureHandling: 'greedy',
      mapTypeControl: false, streetViewControl: false, fullscreenControl: false, clickableIcons: false,
    });
    const mk = style => { const l = new G.Data({ map }); l.setStyle(style); return l; };
    const dot = (color, scale) => ({ path: G.SymbolPath.CIRCLE, scale, fillColor: color, fillOpacity: 1, strokeColor: '#fff', strokeWeight: 1.5 });
    L.mask = mk({ fillColor: '#0b132b', fillOpacity: 0.5, strokeWeight: 0, clickable: false, zIndex: 1 });
    L.border = mk({ fillOpacity: 0, strokeColor: '#333', strokeWeight: 1, strokeOpacity: 0.6, clickable: false, zIndex: 2 });
    L.zone = mk({ fillOpacity: 0, strokeColor: '#e63946', strokeWeight: 2.5, clickable: false, zIndex: 3 });
    L.q = mk(f => ({ fillColor: f.getProperty('color'), fillOpacity: f.getProperty('fill') == null ? 0.06 : f.getProperty('fill'), strokeColor: f.getProperty('color'), strokeWeight: f.getProperty('w') || 2, clickable: false, zIndex: 4 }));
    L.poi = mk({ fillOpacity: 0, strokeColor: '#ffb703', strokeWeight: 2, clickable: false, zIndex: 5 });
    L.pin = mk(f => ({ icon: dot(f.getProperty('color'), 11), label: { text: f.getProperty('label'), color: '#fff', fontWeight: '700', fontSize: '11px' }, zIndex: 8 }));
    L.me = mk({ icon: { path: G.SymbolPath.CIRCLE, scale: 8, fillColor: '#1a73e8', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2.5 }, clickable: false, zIndex: 9 });
    accCircle = new G.Circle({ map, fillColor: '#1a73e8', fillOpacity: 0.12, strokeWeight: 0, clickable: false, radius: 0, center: { lat: 0, lng: 0 } });
    info = new G.InfoWindow();
    dots = makeDots();
    L.pin.addListener('click', e => onMapClick(e.latLng, e.feature));
    map.addListener('click', e => onMapClick(e.latLng));
    map.addListener('idle', () => dots.draw());
    setGeo(L.border, D.boundary);
    if (me) setGeo(L.me, ptF(me, {}));
  }
  // Only rebuild a layer when its contents actually changed.
  const layerKey = new Map();
  function setGeo(layer, gj) {
    if (!layer) return;
    const last = layerKey.get(layer);
    if (last && last.ref === gj) return;
    const k = gj ? JSON.stringify(gj) : '';
    if (last && last.k === k) { last.ref = gj; return; }
    layerKey.set(layer, { ref: gj, k });
    layer.forEach(f => layer.remove(f));
    if (gj) layer.addGeoJson(gj);
  }

  // All station and place dots are painted on one canvas instead of hundreds of
  // separate markers. The canvas is larger than the screen so panning shows
  // already-drawn dots; it is redrawn when the map stops moving.
  let dots = null;
  function makeDots() {
    const G = google.maps;
    class Dots extends G.OverlayView {
      constructor() {
        super();
        this.pts = [];
        this.cv = document.createElement('canvas');
        this.cv.style.cssText = 'position:absolute;pointer-events:none';
      }
      onAdd() { this.getPanes().overlayLayer.appendChild(this.cv); }
      onRemove() { this.cv.remove(); }
      setPoints(pts) { this.pts = pts; this.draw(); }
      visible() { const z = map.getZoom(); return this.pts.filter(p => !p.minZoom || z >= p.minZoom); }
      draw() {
        const pr = this.getProjection();
        if (!pr) return;
        const div = map.getDiv(), w = div.offsetWidth, h = div.offsetHeight, m = 0.5;
        const W = Math.round(w * (1 + 2 * m)), H = Math.round(h * (1 + 2 * m));
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const tl = pr.fromLatLngToDivPixel(pr.fromContainerPixelToLatLng(new G.Point(-w * m, -h * m)));
        const cv = this.cv;
        cv.style.left = tl.x + 'px'; cv.style.top = tl.y + 'px';
        cv.style.width = W + 'px'; cv.style.height = H + 'px';
        if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
        const ctx = cv.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        const vis = this.visible();
        if (V.zones) {
          // Hiding zones: one path per colour, filled once so overlaps don't get darker.
          // Radius in pixels from the same projection as the dots, so it stays in step during zoom animations.
          // p.zone holds the radius in metres for that station's type.
          const a = pr.fromLatLngToDivPixel(new G.LatLng(59.92, 10.75)), b = pr.fromLatLngToDivPixel(new G.LatLng(59.92 + 1000 / 111320, 10.75));
          const ppm = Math.abs(a.y - b.y) / 1000;
          const byColor = new Map();
          for (const p of vis) {
            if (!p.zone) continue;
            const rr = p.zone * ppm;
            const d = pr.fromLatLngToDivPixel(new G.LatLng(p.lat, p.lon));
            const x = d.x - tl.x, y = d.y - tl.y;
            if (x < -rr || y < -rr || x > W + rr || y > H + rr) continue;
            if (!byColor.has(p.color)) byColor.set(p.color, []);
            byColor.get(p.color).push(x, y, rr);
          }
          ctx.lineWidth = 1.5;
          for (const [color, xy] of byColor) {
            ctx.beginPath();
            for (let i = 0; i < xy.length; i += 3) { ctx.moveTo(xy[i] + xy[i + 2], xy[i + 1]); ctx.arc(xy[i], xy[i + 1], xy[i + 2], 0, 6.2832); }
            ctx.fillStyle = color; ctx.globalAlpha = 0.13; ctx.fill();
            ctx.strokeStyle = color; ctx.globalAlpha = 0.7; ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
        ctx.strokeStyle = '#fff';
        for (const p of vis) {
          const d = pr.fromLatLngToDivPixel(new G.LatLng(p.lat, p.lon));
          const x = d.x - tl.x, y = d.y - tl.y;
          if (x < -10 || y < -10 || x > W + 10 || y > H + 10) continue;
          ctx.beginPath();
          ctx.arc(x, y, p.r, 0, 6.2832);
          ctx.fillStyle = p.color; ctx.fill();
          ctx.lineWidth = p.r > 3 ? 1.5 : 1; ctx.stroke();
        }
      }
      // Nearest dot within finger reach of a tap, or null.
      hit(latLng) {
        const pr = this.getProjection();
        if (!pr) return null;
        const c = pr.fromLatLngToContainerPixel(latLng);
        let best = null, bd = 16 * 16;
        for (const p of this.visible()) {
          const q = pr.fromLatLngToContainerPixel(new G.LatLng(p.lat, p.lon));
          const d = (q.x - c.x) ** 2 + (q.y - c.y) ** 2;
          if (d < bd) { bd = d; best = p; }
        }
        return best;
      }
    }
    const o = new Dots();
    o.setMap(map);
    return o;
  }
  const ptF = (ll, props) => ({ type: 'Feature', properties: props, geometry: { type: 'Point', coordinates: [ll[1], ll[0]] } });
  const fc = feats => ({ type: 'FeatureCollection', features: feats });

  function onMapClick(latLng, feature) {
    let ll = [latLng.lat(), latLng.lng()], name = null, sub = null;
    if (feature) {
      name = feature.getProperty('name'); sub = feature.getProperty('sub');
      const g = feature.getGeometry();
      if (g && g.getType() === 'Point') { const p = g.get(); ll = [p.lat(), p.lng()]; }
    } else if (dots) {
      const d = dots.hit(latLng);
      if (d) { ll = [d.lat, d.lon]; name = d.name; sub = d.sub; }
    }
    if (pick) { finishPick(ll, name); return; }
    if (name && info) {
      info.setContent('<b>' + esc(name) + '</b>' + (sub ? '<br>' + esc(sub) : ''));
      info.setPosition({ lat: ll[0], lng: ll[1] });
      info.open({ map });
    }
  }

  // Heavy: recompute remaining hiding area (seekers in digital mode only).
  let areaGeo = null;
  // Show or hide the remaining area with the chosen shading (no recalculation).
  function paintArea() {
    if (!L.mask) return;
    L.mask.setStyle({ fillColor: '#0b132b', fillOpacity: V.light ? 0.14 : 0.5, strokeWeight: 0, clickable: false, zIndex: 1 });
    L.zone.setStyle({ fillOpacity: 0, strokeColor: '#e63946', strokeOpacity: 0.95, strokeWeight: V.light ? 4.5 : 2.5, clickable: false, zIndex: 3 });
    const g = shading() && V.area && areaGeo;
    setGeo(L.mask, g ? g.mask : null);
    setGeo(L.zone, g ? g.show : null);
  }
  function drawArea() {
    if (!shading()) {
      lastRem = null; areaGeo = null;
      paintArea();
      drawOverlays();
      return;
    }
    busy(true);
    setTimeout(() => {
      try {
        const rem = remaining();
        lastRem = rem;
        // Draw a simplified copy (about 5 m accuracy): same look, far fewer corners to move when panning.
        let show = rem, mask;
        try {
          show = rem && turf.simplify(rem, { tolerance: 0.00005 });
          mask = show ? Geo.diff(Geo.regionBox(D.boundary), show) : Geo.regionBox(D.boundary);
        } catch (e) {
          show = rem;
          mask = rem ? Geo.diff(Geo.regionBox(D.boundary), rem) : Geo.regionBox(D.boundary);
        }
        areaGeo = { mask: mask && turf.rewind(mask), show };
        paintArea();
        if (!rem) toast('No area left: check your answers');
      } catch (e) { console.error(e); toast('Map calculation failed: ' + e.message); }
      busy(false);
      drawOverlays();
      if (tab === 'list') renderPanel();
    }, 30);
  }

  function possibleStations() {
    const on = TRANSIT.filter(t => S.transit[t]);
    const pts = [].concat(...on.map(t => places(t).map(p => Object.assign({ t }, p))));
    if (!lastRem || pts.length > 400) return null;
    return pts.filter(p => Geo.hits(lastRem, [p.lat, p.lon], zr(p.t)));
  }

  function qShapes(q, color, fill) {
    const out = [];
    if (q.type === 'radar' || q.type === 'tentacle') out.push(Object.assign(Geo.circle(q.o, q.r, 40), { properties: { color, fill } }));
    if (q.type === 'thermo') out.push({ type: 'Feature', properties: { color }, geometry: { type: 'LineString', coordinates: [[q.a[1], q.a[0]], [q.b[1], q.b[0]]] } });
    return out;
  }
  function qPins(q, label) {
    const col = QTYPES[q.type].color;
    if (q.type === 'thermo') return [ptF(q.a, { label: 'A', name: label + ' start', color: col }), ptF(q.b, { label: 'B', name: label + ' end', color: col })];
    if (q.o) return [ptF(q.o, { label: q.id ? String(q.id) : 'S', name: label, color: col })];
    return [];
  }

  // ---------- Question history: tap a card to see it on the map ----------
  let selQ = null;          // uid of the question card tapped
  const selArea = {};
  function selected() {
    if (!selQ || isHider() || (tab !== 'ask' && tab !== 'list')) return null;
    return S.q.find(q => q.uid === selQ) || null;
  }
  // What the answer means on the map, cut to the game area: keep = hider is inside it, else ruled out.
  function answerArea(q) {
    const c = qRegion(q);
    if (!c || !c[1]) return null;
    const key = q.uid + '|' + q.ans;
    if (!(key in selArea)) {
      let g = null;
      try { g = Geo.intersect(c[1], D.boundary); g = g && turf.simplify(g, { tolerance: 0.00005 }); } catch (e) { console.error(e); }
      selArea[key] = g;
    }
    return selArea[key] ? { g: selArea[key], keep: c[0] === 'and' } : null;
  }
  function selectQ(uid) {
    selQ = selQ === uid ? null : uid;
    renderPanel(); drawOverlays();
    const q = selected();
    if (info) info.close();
    if (!q || !map) { closeSelBar(); return; }
    const ar = answerArea(q);
    const legend = q.ans == null ? '' : ar ? `<br><small>${ar.keep ? 'Green: the hider is somewhere in here' : 'Red: ruled out, the hider is not here'}</small>` : '';
    const text = `<b>#${q.id} ${esc(qTitle(q))}</b><br>${q.ans == null ? 'Not answered yet' : 'Answer: <b>' + esc(ansText(q)) + '</b>'}${legend}`;
    const wide = window.innerWidth >= 800;
    // On a phone the panel would hide most of the map: tuck it away and show a small bar instead.
    if (!wide) {
      $('#seltext').innerHTML = text;
      $('#selbar').hidden = false;
      $('#sheet').classList.add('collapsed');
    }
    // Fit the question (and its answer area) into the visible part of the map.
    const feats = qShapes(q, '#000', 0).concat(qPins(q, ''));
    if (ar && ar.keep) feats.push(ar.g);
    if (feats.length) {
      const b = turf.bbox(fc(feats));
      const pad = { top: 90, right: 70, left: wide ? 470 : 20, bottom: wide ? 80 : $('#selbar').offsetHeight + 90 };
      if (b[2] - b[0] < 0.004 && b[3] - b[1] < 0.002) { b[0] -= 0.006; b[2] += 0.006; b[1] -= 0.003; b[3] += 0.003; }
      map.fitBounds({ west: b[0], south: b[1], east: b[2], north: b[3] }, pad);
    }
    const at = q.type === 'thermo' ? q.b : q.o;
    if (wide && at && info) {
      info.setContent(text);
      info.setPosition({ lat: at[0], lng: at[1] });
      info.open({ map, shouldFocus: false });
    }
  }
  function closeSelBar() {
    if ($('#selbar').hidden) return;
    $('#selbar').hidden = true;
    $('#sheet').classList.toggle('collapsed', !tab);
  }

  // Light: stations, question shapes, pins, highlighted places.
  function drawOverlays() {
    if (!map) return;
    const poss = possibleStations();
    const okSet = poss ? new Set(poss.map(pkey)) : null;
    const pts = [];
    for (const t of TRANSIT) {
      if (!S.transit[t] || V.hide[t]) continue;
      for (const p of places(t)) {
        const ok = !okSet || okSet.has(pkey(p));
        pts.push({ lat: p.lat, lon: p.lon, name: p.name, sub: CATS[t].label, color: ok ? CATS[t].color : '#9aa0a6', r: t === 'bus' ? 3 : 4.5, minZoom: t === 'bus' ? 13 : 0, zone: zr(t) });
      }
    }

    const qs = [], pins = [];
    const formOpen = (tab === 'ask') || (tab === 'answer' && manual && !pending);
    if (isHider()) {
      if (tab === 'answer' && pending) {
        qs.push(...qShapes(pending, QTYPES[pending.type].color, 0.1));
        pins.push(...qPins(Object.assign({}, pending, { id: 0 }), 'Seekers'));
        if (draft.h) pins.push(ptF(draft.h, { label: 'H', name: 'Your position (set by hand)', color: '#14213d' }));
      }
    } else if (!formOpen) {
      for (const q of S.q) {
        if (q.hide) continue;
        qs.push(...qShapes(q, QTYPES[q.type].color, q.ans == null ? 0.1 : 0.03));
        pins.push(...qPins(q, '#' + q.id + ' ' + QTYPES[q.type].label));
      }
    }
    if (formOpen) {
      const col = QTYPES[draft.type].color;
      if ((draft.type === 'radar' || draft.type === 'tentacle') && draft.o && draft.r) qs.push(Object.assign(Geo.circle(draft.o, draft.r, 40), { properties: { color: '#111', fill: 0.05 } }));
      if (draft.type === 'thermo') {
        if (draft.a) pins.push(ptF(draft.a, { label: 'A', name: 'Start', color: col }));
        if (draft.b) pins.push(ptF(draft.b, { label: 'B', name: 'End', color: col }));
      } else if (draft.o && draft.type !== 'photo') pins.push(ptF(draft.o, { label: 'S', name: 'Seekers', color: col }));
    }
    const sq = selected();
    if (sq) {
      const col = QTYPES[sq.type].color, sp = qPins(sq, '#' + sq.id + ' ' + QTYPES[sq.type].label + ': ' + ansText(sq));
      const ar = answerArea(sq);
      if (ar) qs.push(Object.assign({}, ar.g, { properties: { color: ar.keep ? '#00a651' : '#e5262b', fill: 0.28, w: 1 } }));
      qs.push(...qShapes(sq, col, 0).map(f => Object.assign(f, { properties: Object.assign(f.properties, { w: 4 }) })));
      pins.push(...sp);
    }
    setGeo(L.q, fc(qs));
    setGeo(L.pin, fc(pins));

    let cat = null;
    if (formOpen && ['match', 'measure', 'tentacle'].includes(draft.type)) cat = draft.cat;
    if (tab === 'answer' && pending && pending.cat) cat = pending.cat;
    if (placesOpen) cat = placeCat;
    if (cat === 'district') setGeo(L.poi, D.districts);
    else if (cat === 'coastline') setGeo(L.poi, D.coastline);
    else {
      setGeo(L.poi, null);
      if (cat && !(TRANSIT.includes(cat) && S.transit[cat]))
        for (const p of places(cat)) pts.push({ lat: p.lat, lon: p.lon, name: p.name, sub: CATS[cat].label, color: '#ffb703', r: 6, minZoom: cat === 'bus' ? 13 : 0 });
    }
    dots.setPoints(pts);
  }

  function fitRemaining() {
    if (!map) return;
    const g = lastRem || D.boundary, b = turf.bbox(g);
    map.fitBounds({ west: b[0], south: b[1], east: b[2], north: b[3] }, 40);
  }

  // ---------- GPS ----------
  let me = null, gpsStarted = false, gpsErr = null;
  function startGps() {
    if (gpsStarted || !navigator.geolocation) return;
    gpsStarted = true;
    navigator.geolocation.watchPosition(p => {
      const first = !me;
      me = [p.coords.latitude, p.coords.longitude]; gpsErr = null;
      setGeo(L.me, ptF(me, {}));
      if (accCircle) { accCircle.setCenter({ lat: me[0], lng: me[1] }); accCircle.setRadius(p.coords.accuracy); }
      if (first && tab === 'answer' && pending && !draft.h) renderPanel();
    }, e => { gpsErr = e.message; gpsStarted = false; toast('GPS: ' + e.message); }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 });
  }

  // ---------- Pick on map ----------
  let pick = null;
  function startPick(field, label) {
    pick = { field };
    $('#pickwhat').textContent = 'Tap the map to set ' + label;
    $('#pickbar').hidden = false;
    $('#sheet').classList.add('collapsed');
    $('#placesPop').hidden = true;
  }
  function endPick() { pick = null; $('#pickbar').hidden = true; $('#sheet').classList.toggle('collapsed', !tab); $('#placesPop').hidden = !placesOpen; }
  function finishPick(ll, name) {
    const f = pick.field;
    endPick();
    if (f === 'place') {
      const nm = prompt('Name of the new ' + catLabel(placeCat).toLowerCase(), name || '');
      if (nm) {
        (S.places.add[placeCat] = S.places.add[placeCat] || []).push({ name: nm.trim(), lat: r5(ll[0]), lon: r5(ll[1]) });
        save(); drawArea();
      }
    } else draft[f] = ll;
    if (placesOpen) renderPlacesPop();
    renderPanel(); drawOverlays();
  }

  // ---------- Tabs ----------
  let tab = null, placeCat = 'museum', placeFilter = '';
  let draft = { type: 'match', cat: 'museum', r: null };
  let lastAsked = null;                // seeker: uid of the question just asked
  let pending = null, override = null, sentAns = undefined, manual = false; // hider: question being answered

  function tabsFor() {
    if (isHider()) return [['answer', 'Answer'], ['deck', 'Cards'], ['timers', 'Timers'], ['setup', 'Setup']];
    const t = [['ask', 'Ask']];
    if (!physical()) t.push(['list', 'Questions']);
    return t.concat([['timers', 'Timers'], ['setup', 'Setup']]);
  }
  function renderTabs() {
    const list = tabsFor();
    if (tab && !list.some(t => t[0] === tab)) tab = null;
    $('#tabs').innerHTML = list.map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('');
    $('#sheet').classList.toggle('collapsed', !tab);
  }
  function setTab(t, keepOpen) {
    const wasBar = !$('#selbar').hidden;
    closeSelBar();
    if (wasBar && tab === t) keepOpen = true;   // tapping the tab again brings the panel back
    tab = (tab === t && !keepOpen) ? null : t;
    if (pick) endPick();
    renderTabs(); renderPanel(); drawOverlays();
  }
  function renderPanel() {
    const el = $('#panel');
    if (!tab) { el.innerHTML = ''; return; }
    ({ ask: renderAsk, list: renderList, answer: renderAnswer, timers: renderTimers, deck: e => Deck.render(e, S.size), setup: renderSetup })[tab](el);
  }

  // ---------- Question form (seekers ask; hider can also enter one by hand) ----------
  function stationOpts() {
    const on = TRANSIT.filter(t => S.transit[t] && t !== 'bus');
    const pts = [].concat(...(on.length ? on : ['tbane']).map(places)).sort((a, b) => a.name.localeCompare(b.name, 'nb'));
    return pts.map(p => `<option value="${p.lat},${p.lon}">${esc(p.name)}</option>`).join('');
  }
  function pointRow(f, label) {
    const v = draft[f];
    let state;
    if (f === 'h') state = v ? near(v) + ' (set by hand)' : me ? 'Live GPS, ' + near(me) : 'Waiting for GPS...';
    else state = v ? near(v) : 'not set';
    return `<div class="pt"><div class="pt-top"><b>${label}</b><span class="muted">${esc(state)}</span></div>
      <div class="pt-btns"><button data-a="gps" data-f="${f}">${f === 'h' ? 'Live GPS' : 'My GPS'}</button><button data-a="tap" data-f="${f}" data-l="${esc(label)}">Tap map</button>
      <select data-c="ptst" data-f="${f}"><option value="">Station...</option>${stationOpts()}</select></div></div>`;
  }
  function radiusOpts(t) { const z = SIZES[S.size]; return t === 'radar' ? z.radar : t === 'tentacle' ? z.tentacle : z.thermo; }

  function draftReady() {
    const d = draft;
    if (d.type === 'photo') return !!(d.text || '').trim();
    if (d.type === 'thermo') return !!(d.a && d.b);
    if (d.type === 'tentacle') return !!(d.o && d.r && d.cat);
    return !!(d.o && (d.type !== 'radar' || d.r));
  }
  function previewText() {
    const d = draft;
    if (!d.o && d.type !== 'thermo') return '';
    const who = isHider() ? 'Seekers\'' : 'Your';
    switch (d.type) {
      case 'match': {
        if (d.cat === 'district') { const f = districtAt(d.o); return f ? who + ' bydel: ' + f.properties.name : 'Outside Oslo'; }
        const n = Geo.nearest(d.o, places(d.cat)); return n.p ? who + ' nearest: ' + n.p.name + ' (' + fmtD(n.d) + ')' : 'No places in this category';
      }
      case 'measure': {
        const x = distTo(d.o, d.cat); return who + ' distance: ' + fmtD(x.d) + (x.p ? ' to ' + x.p.name : '');
      }
      case 'tentacle': { if (!d.r) return ''; const c = tentCands(d); return c.length + ' ' + catLabel(d.cat).toLowerCase() + '(s) within ' + fmtD(d.r) + (c.length ? ': ' + c.map(p => p.name).join(', ') : ''); }
      case 'thermo': return d.a && d.b ? 'Distance travelled: ' + fmtD(Geo.dist(d.a, d.b)) + (d.r && Geo.dist(d.a, d.b) < d.r ? ' (less than the ' + fmtD(d.r) + ' minimum!)' : '') : '';
      default: return '';
    }
  }
  function formHtml(btnLabel) {
    const t = draft.type, Q = QTYPES[t];
    if (['radar', 'tentacle', 'thermo'].includes(t) && !draft.r) draft.r = radiusOpts(t)[0];
    let h = `<div class="seg">` + Object.entries(QTYPES).map(([k, q]) => `<button data-a="dtype" data-k="${k}" class="${k === t ? 'on' : ''}" style="--c:${q.color}">${q.label}</button>`).join('') + `</div>`;
    h += `<p class="help">"${esc(Q.help)}"<br><span class="muted">Hider draws ${Q.draw}, keeps ${Q.keep}.</span></p>`;
    const who = isHider() ? 'Seekers' : 'Seeker';
    if (t === 'thermo') h += pointRow('a', who + ' start (A)') + pointRow('b', who + ' end (B)');
    else if (t !== 'photo') h += pointRow('o', who + ' position');
    if (['radar', 'tentacle', 'thermo'].includes(t)) {
      const opts = radiusOpts(t), custom = !opts.includes(+draft.r);
      h += `<label>${t === 'thermo' ? 'Minimum travel' : 'Radius'} <select data-c="r">${opts.map(r => `<option value="${r}" ${+draft.r === r ? 'selected' : ''}>${fmtD(r)}</option>`).join('')}<option value="custom" ${custom ? 'selected' : ''}>Custom</option></select></label>`;
      if (custom) h += `<label>Custom (km) <input type="number" step="0.1" min="0.1" data-c="rkm" value="${draft.r / 1000}"></label>`;
    }
    if (['match', 'measure', 'tentacle'].includes(t)) {
      const cats = t === 'match' ? MATCH_CATS : t === 'measure' ? MEASURE_CATS : TENT_CATS;
      if (!cats.includes(draft.cat)) draft.cat = 'museum';
      h += `<label>Category <select data-c="cat">${cats.map(c => `<option value="${c}" ${c === draft.cat ? 'selected' : ''}>${esc(catLabel(c))}</option>`).join('')}</select></label>`;
    }
    if (t === 'photo') h += `<label>Photo of <input data-c="text" value="${esc(draft.text || '')}" placeholder="e.g. the tallest building you can see"></label>`;
    const pv = previewText();
    if (pv) h += `<p class="preview">${esc(pv)}</p>`;
    h += `<button class="primary" data-a="add" ${draftReady() ? '' : 'disabled'}>${btnLabel}</button>`;
    return h;
  }
  function buildQ() {
    const d = draft, q = { uid: uid(), type: d.type, at: Date.now(), ans: null };
    if (d.type === 'thermo') { q.a = d.a; q.b = d.b; q.r = +d.r; }
    else if (d.type !== 'photo') q.o = d.o;
    if (d.type === 'radar' || d.type === 'tentacle') q.r = +d.r;
    if (['match', 'measure', 'tentacle'].includes(d.type)) q.cat = d.cat;
    if (d.type === 'photo') q.text = d.text.trim();
    return q;
  }
  const pasteHtml = what => `<details class="paste"><summary>Got ${what}? Paste it here</summary>
      <div class="row"><button data-a="clip">Paste from clipboard</button></div>
      <textarea id="pasteBox" placeholder="Or paste the whole message here"></textarea><button data-a="pasteload">Open</button></details>`;

  // ---------- Seeker: Ask ----------
  function renderAsk(el) {
    let h = '';
    const last = lastAsked && S.q.find(q => q.uid === lastAsked);
    if (last && last.ans == null) {
      h += `<div class="sendbox"><b>Question #${last.id} is ready.</b> Send it to the hider:
        <div class="row"><button class="primary" data-a="sendq" data-u="${last.uid}">Send to hider</button></div>
        <p class="small"><b>Asked out loud or by text instead?</b> Tap what the hider answered:</p>
        <div class="ans">${ansButtons(last, last.ans, 'ans', `data-id="${last.id}"`)}</div>
        <div class="row"><button data-a="newq">Ask another question</button><button data-a="qdel" data-id="${last.id}" class="danger">Delete</button></div></div>`;
    } else h += formHtml('Ask this question');
    h += pasteHtml('an answer from the hider');
    if (physical()) {
      h += `<h3>Answers</h3>`;
      if (S.q.length) h += `<p class="muted small">Tap a question to see it and its answer on the map.</p>`;
      if (!S.q.length) h += `<p class="muted">Nothing asked yet.</p>`;
      for (const q of S.q.slice().reverse()) {
        const Q = QTYPES[q.type];
        h += `<div class="q${selQ === q.uid ? ' sel' : ''}" data-sel="${q.uid}" style="--c:${Q.color}"><div class="qh"><span class="line">${q.id}</span> ${esc(qTitle(q))}`;
        if (q.ans == null) h += ` <span class="due" data-due="${dueAt(q)}"></span>`;
        h += `</div><div class="bigans">${q.ans == null ? '<span class="muted">Waiting for the hider...</span>' : esc(ansText(q))}</div>`;
        if (S.drawHelp && q.ans != null) h += `<div class="drawhelp">${esc(helpText(q))}</div>`;
        h += `<div class="ans">${ansButtons(q, q.ans, 'ans', `data-id="${q.id}"`)}</div><div class="qtools">`;
        if (q.ans == null) h += `<button data-a="sendq" data-u="${q.uid}">Send again</button>`;
        else h += `<button data-a="ans" data-id="${q.id}" data-v="">Clear answer</button>`;
        h += `<button data-a="qdel" data-id="${q.id}" class="danger">Delete</button></div></div>`;
      }
    }
    el.innerHTML = h;
    tick();
  }

  // ---------- Seeker: Questions (digital map) ----------
  function dueAt(q) { const z = SIZES[S.size]; return q.at + (q.type === 'photo' ? z.photoMins : z.answerMins) * 60000; }
  function ansButtons(q, cur, act, idAttr) {
    const Q = QTYPES[q.type];
    let h = '';
    if (q.type === 'tentacle') {
      for (const p of tentCands(q)) h += `<button data-a="${act}" ${idAttr} data-v="${esc(pkey(p))}" class="${cur === pkey(p) ? 'on' : ''}">${esc(p.name)}</button>`;
      h += `<button data-a="${act}" ${idAttr} data-v="__none" class="${cur === '__none' ? 'on' : ''}">Out of range</button>`;
    } else {
      h += `<button data-a="${act}" ${idAttr} data-v="yes" class="${cur === 'yes' ? 'on' : ''}">${Q.yes}</button>`;
      if (Q.no) h += `<button data-a="${act}" ${idAttr} data-v="no" class="${cur === 'no' ? 'on' : ''}">${Q.no}</button>`;
    }
    return h;
  }
  function renderList(el) {
    let h = '';
    const area = Geo.area(lastRem) / 1e6;
    h += `<div class="row stats"><span>Area left <b>${area < 10 ? area.toFixed(2) : area.toFixed(0)} km&sup2;</b></span>`;
    const poss = possibleStations();
    if (poss) h += `<span>Stations left <b>${poss.length}</b></span>`;
    h += `<button data-a="fit">Show</button></div>`;
    if (poss && poss.length && poss.length <= 60) h += `<details><summary>Possible stations</summary><p class="muted">${poss.map(p => esc(p.name)).join(', ')}</p></details>`;
    if (!S.q.length) h += `<p class="muted">No questions yet. Use Ask.</p>`;
    else h += `<p class="muted small">Tap a question to see it and its answer on the map.</p>`;
    for (const q of S.q.slice().reverse()) {
      const Q = QTYPES[q.type];
      h += `<div class="q${selQ === q.uid ? ' sel' : ''}" data-sel="${q.uid}" style="--c:${Q.color}"><div class="qh"><span class="line">${q.id}</span> ${esc(qTitle(q))}`;
      if (q.ans == null) h += ` <span class="due" data-due="${dueAt(q)}"></span>`;
      h += `</div>`;
      if (q.info) h += `<div class="muted small">${esc(q.info)}</div>`;
      h += `<div class="ans">${ansButtons(q, q.ans, 'ans', `data-id="${q.id}"`)}</div><div class="qtools">`;
      if (q.ans == null) h += `<button data-a="sendq" data-u="${q.uid}">Send to hider</button>`;
      h += `<button data-a="qhide" data-id="${q.id}">${q.hide ? 'Show on map' : 'Hide on map'}</button>`;
      if (q.ans != null) h += `<button data-a="ans" data-id="${q.id}" data-v="">Clear answer</button>`;
      h += `<button data-a="qdel" data-id="${q.id}" class="danger">Delete</button></div></div>`;
    }
    el.innerHTML = h;
    tick();
  }

  // ---------- Hider: Answer ----------
  function renderAnswer(el) {
    let h = '';
    if (pending) {
      const q = pending, Q = QTYPES[q.type], hp = draft.h || me;
      h += `<div class="q" style="--c:${Q.color}"><div class="qh"><b>${esc(qTitle(q))}</b>`;
      if (sentAns === undefined && q.at) h += ` <span class="due" data-due="${dueAt(q)}"></span>`;
      h += `</div>`;
      h += `<div class="asktext">${esc(askSentence(q))}</div>`;
      if (q.type !== 'photo') h += `<div class="muted small">Seekers: ${esc(seekerPos(q))}</div>`;
      h += `</div>`;
      if (sentAns !== undefined) {
        h += `<div class="bigans">Sent: ${esc(ansText(q, sentAns))}</div>
          <div class="row"><button data-a="resend">Send again</button></div>
          <button class="primary" data-a="drawfor" data-k="${q.type}">Draw cards (draw ${Q.draw}, keep ${Q.keep})</button>
          <button data-a="donepending">Done</button>`;
      } else {
        if (q.type !== 'photo') h += pointRow('h', 'Your position');
        const res = q.type === 'photo' ? computeAnswer(q, null) : hp ? computeAnswer(q, hp) : null;
        const ans = override !== null ? override : res ? res.ans : null;
        if (res) {
          h += `<div class="bigans">${ans == null ? '<span class="muted">Choose below</span>' : esc(ansText(q, ans))}${override !== null && res.ans !== null && override !== res.ans ? ' <small>(changed by you)</small>' : ''}</div>
            <p class="muted small">${esc(res.why)}</p>`;
        } else h += `<p class="muted">Waiting for your GPS. You can also set your position with Tap map or Station.</p>`;
        h += `<p class="small muted">Change the answer (for example after a Veto or Randomize card):</p><div class="ans">${ansButtons(q, ans, 'override', '')}</div>
          <button class="primary" data-a="sendans" ${ans == null ? 'disabled' : ''}>Send answer to seekers</button>
          <button class="danger" data-a="droppending">Discard question</button>`;
      }
    } else if (manual) {
      h += `<p class="muted small">Enter the question the seekers asked.</p>` + formHtml('Work out the answer') + `<button data-a="cancelmanual">Cancel</button>`;
    } else {
      h += `<p>When the seekers send a question in your chat, copy the whole message and paste it here. The answer is worked out from your GPS.</p>`;
      h += pasteHtml('a question from the seekers').replace('<details class="paste">', '<details class="paste" open>');
      h += `<button class="primary" data-a="manual">Enter a question by hand</button>`;
      const done = S.q.filter(q => q.ans != null);
      if (done.length) {
        h += `<h3>Answered</h3>`;
        for (const q of done.slice().reverse()) h += `<div class="row timerrow"><span>${esc(qTitle(q))}</span><b>${esc(ansText(q))}</b></div>`;
      }
    }
    el.innerHTML = h;
    tick();
  }

  // ---------- Timers ----------
  function renderTimers(el) {
    const t = S.t;
    let h = `<h3>Round</h3>`;
    if (!t.hideStart) {
      h += `<label>Hiding period (minutes) <input type="number" min="1" data-c="hideMins" value="${t.hideMins}"></label>
        <button class="primary" data-a="hidestart">Start hiding period</button>`;
    } else {
      h += `<div class="bigclock"><span id="phase2"></span> <b id="clock2"></b></div>`;
      if (!t.seekEnd) { if (phaseInfo()[0] === 'Seeking') h += `<button class="primary" data-a="found">Hider found!</button>`; }
      else {
        const bonus = isHider() ? Deck.bonusMins() : 0;
        h += `<p>Seek time ${fmtT(t.seekEnd - t.hideStart - t.hideMins * 60000)}${bonus ? ` + ${bonus} min time bonus in your hand = <b>${fmtT(t.seekEnd - t.hideStart - t.hideMins * 60000 + bonus * 60000)}</b>` : ''}</p>
          <button data-a="unfound">Undo found</button>`;
      }
      h += `<button class="danger" data-a="treset">Reset round timer</button>`;
    }
    h += `<p class="muted small">Timers run on each phone separately. Start them on all phones, or share the game link after starting.</p>`;
    h += `<h3>Other timers</h3><p class="muted small">For curses, rests, anything.</p>`;
    for (const c of t.custom) h += `<div class="row timerrow"><span>${esc(c.label)}</span><b data-due="${c.end}"></b><button data-a="cdel" data-id="${c.id}">Remove</button></div>`;
    h += `<div class="row"><input id="ctLabel" placeholder="Label" value="${esc(I18N.tr('Curse'))}"><input id="ctMins" type="number" min="1" value="10" style="width:5em"><button data-a="cadd">Add</button></div>`;
    const open = isHider() ? [] : S.q.filter(q => q.ans == null);
    if (open.length) {
      h += `<h3>Waiting for answers</h3>`;
      for (const q of open) h += `<div class="row timerrow"><span>#${q.id} ${esc(QTYPES[q.type].label)}</span><b data-due="${dueAt(q)}"></b></div>`;
    }
    el.innerHTML = h;
    tick();
  }

  // ---------- Setup ----------
  function renderSetup(el) {
    let h = `<h3>This phone</h3><div class="seg">
        <button data-a="role" data-k="seeker" class="${role === 'seeker' ? 'on' : ''}">Seeker</button>
        <button data-a="role" data-k="hider" class="${role === 'hider' ? 'on' : ''}">Hider</button></div>
      <label>Appearance <select data-c="theme">
        ${[['auto', 'Auto (follow the phone)'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => `<option value="${v}" ${theme() === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>Language <select data-c="lang"><option value="en">English</option><option value="no" ${I18N.on ? 'selected' : ''}>Norsk</option></select></label>`;
    h += `<h3>Game</h3><label>Map mode <select data-c="mode">
        <option value="digital" ${S.mode === 'digital' ? 'selected' : ''}>Digital map: the app shades the map for the seekers</option>
        <option value="physical" ${S.mode === 'physical' ? 'selected' : ''}>Physical map: paper maps, the app only relays answers</option></select></label>`;
    if (physical()) h += `<label class="tog"><input type="checkbox" data-c="drawHelp" ${S.drawHelp ? 'checked' : ''}> Show drawing help with each answer</label>`;
    h += `<label>Game size <select data-c="size">${Object.entries(SIZES).map(([k, z]) => `<option value="${k}" ${k === S.size ? 'selected' : ''}>${z.label}</option>`).join('')}</select></label>
      <label>Default hiding zone radius (m) <input type="number" min="50" step="50" data-c="zoneR" value="${S.zoneR}"></label>
      <h4>Stations that count as hiding zones</h4>
      <p class="muted small">Radius per type in metres. Leave it empty to use the default.</p><div class="zrows">`;
    for (const t of TRANSIT) {
      const own = S.zoneRs && S.zoneRs[t];
      h += `<div class="zrow"><label class="tog"><input type="checkbox" data-c="transit" data-k="${t}" ${S.transit[t] ? 'checked' : ''}><span style="--c:${CATS[t].color}">${CATS[t].label}</span> <small>${places(t).length}</small></label>
        <input type="number" min="50" step="50" data-c="zoneRt" data-k="${t}" value="${own || ''}" placeholder="${S.zoneR}" aria-label="${CATS[t].label} radius in metres"></div>`;
    }
    h += `</div>`;

    h += `<h3>Places</h3><p class="muted small">Museums, parks, stations and the rest, loaded from OpenStreetMap. Everyone needs the same list, so share the game link after changing it.</p>
      <button data-a="places">Edit places</button>`;

    h += `<h3>Share</h3><div class="row"><button data-a="share">Share game link</button></div>
      <textarea id="importBox" placeholder="Paste a game link here"></textarea><button data-a="import">Load pasted game</button>
      <p class="muted small">Sharing sends the game settings, places, questions and timers. Loading replaces the game on this phone. The hider's cards are never shared.</p>`;

    h += `<h3>Google Maps</h3><p class="muted small">${gkey() ? 'An API key is set.' : 'No API key set: the map runs in limited development mode.'}</p>
      <input id="gkeyBox" placeholder="Paste Google Maps API key"><div class="row"><button data-a="savekey">Save key and reload</button>${localStorage.getItem('hs_gkey') ? '<button data-a="clearkey">Remove saved key</button>' : ''}</div>`;

    h += `<h3>Reset</h3><button class="danger" data-a="newgame">New game (keeps settings and places)</button>
      <p class="version">App version ${esc(VERSION)}</p>
      <p class="muted small">Map data &copy; OpenStreetMap contributors, fetched ${esc(D.fetched)}.</p>`;
    el.innerHTML = h;
  }

  // ---------- Places editor (popout over the map, open and close any time) ----------
  let placesOpen = false;
  function openPlaces(on) {
    placesOpen = on;
    $('#placesPop').hidden = !on;
    if (on) renderPlacesPop();
    drawOverlays();
  }
  function renderPlacesPop() {
    $('#placesBody').innerHTML = `<p class="muted small">Untick places you do not want to count, or add your own.</p>
      <label>Category <select data-c="placeCat">${Object.keys(CATS).map(c => `<option value="${c}" ${c === placeCat ? 'selected' : ''}>${esc(CATS[c].label)}</option>`).join('')}</select></label>
      <input data-c="pfilter" placeholder="Filter by name" value="${esc(placeFilter)}" style="width:100%">
      <div class="row"><button data-a="addplace">Add by tapping map</button><button data-a="resetplaces">Reset category</button></div>
      <div id="plist"></div>`;
    renderPlaces();
  }
  function renderPlaces() {
    const el = $('#plist');
    if (!el) return;
    const base = D.stations[placeCat] || D.pois[placeCat] || [];
    const rm = new Set(S.places.rm[placeCat] || []);
    const f = placeFilter.toLowerCase();
    let h = '';
    const rows = base.map(p => [p, false]).concat((S.places.add[placeCat] || []).map(p => [p, true])).filter(([p]) => !f || p.name.toLowerCase().includes(f));
    for (const [p, added] of rows.slice(0, 300)) {
      const k = esc(pkey(p));
      h += added
        ? `<div class="place"><span>${esc(p.name)} <small>(yours)</small></span><button data-a="delplace" data-k="${k}">Remove</button></div>`
        : `<label class="place"><input type="checkbox" data-c="place" data-k="${k}" ${rm.has(pkey(p)) ? '' : 'checked'}> ${esc(p.name)}</label>`;
    }
    if (rows.length > 300) h += `<p class="muted small">${rows.length - 300} more, use the filter.</p>`;
    el.innerHTML = h || '<p class="muted">None.</p>';
  }

  // ---------- Actions ----------
  function invalidate() { qCache = {}; save(); drawArea(); }
  function setRole(r) {
    role = r; localStorage.setItem('hs_role', r);
    $('#rolepick').hidden = true;
    tab = null; renderTabs(); renderPanel(); drawArea();
  }
  function upsertQ(q) {
    const ex = S.q.find(x => x.uid === q.uid);
    if (ex) { ex.ans = q.ans; return ex; }
    const nq = Object.assign({}, q, { id: S.seq++ });
    delete nq.hide;
    S.q.push(nq);
    return nq;
  }

  function onAction(b) {
    const a = b.dataset.a, id = +b.dataset.id;
    const q = S.q.find(x => x.id === id);
    switch (a) {
      case 'dtype': draft.type = b.dataset.k; draft.r = null; break;
      case 'gps':
        if (b.dataset.f === 'h') { draft.h = null; startGps(); break; }
        startGps();
        if (!me) { toast(gpsErr ? 'GPS: ' + gpsErr : 'Waiting for GPS fix, try again in a moment'); return; }
        draft[b.dataset.f] = me.slice(); break;
      case 'tap': startPick(b.dataset.f, b.dataset.l.toLowerCase()); return;
      case 'add': {
        const nq = buildQ();
        nq.info = previewText();
        const keep = { type: draft.type, cat: draft.cat, r: draft.r };
        if (isHider()) {
          pending = nq; override = null; sentAns = undefined; manual = false;
          draft = Object.assign(keep, { h: draft.h });
          break;
        }
        const added = upsertQ(nq); save();
        draft = keep;
        lastAsked = added.uid;
        break;
      }
      case 'newq': lastAsked = null; break;
      case 'sendq': { const sq = S.q.find(x => x.uid === b.dataset.u); if (sq) sendText(sq, false, 'Question for the hider'); return; }
      case 'ans': if (q) { q.ans = b.dataset.v === '' ? null : b.dataset.v; save(); drawArea(); toast(q.ans == null ? 'Answer cleared' : 'Saved #' + q.id + ': ' + ansText(q)); } break;
      case 'qhide': if (q) { q.hide = !q.hide; save(); } break;
      case 'qdel': if (q && confirm('Delete question #' + q.id + '?')) { S.q = S.q.filter(x => x !== q); save(); drawArea(); } break;
      case 'fit': fitRemaining(); setTab(tab); return;
      // hider
      case 'manual': manual = true; draft.o = draft.a = draft.b = null; break;
      case 'cancelmanual': manual = false; break;
      case 'override': override = b.dataset.v; break;
      case 'sendans': {
        const res = pending.type === 'photo' ? { ans: null } : (draft.h || me) ? computeAnswer(pending, draft.h || me) : { ans: null };
        const ans = override !== null ? override : res.ans;
        if (ans == null) return;
        sentAns = ans;
        const out = Object.assign({}, pending, { ans });
        upsertQ(out); save();
        sendText(out, true, 'Answer from the hider');
        break;
      }
      case 'resend': sendText(Object.assign({}, pending, { ans: sentAns }), true, 'Answer from the hider'); return;
      case 'drawfor': Deck.drawFor(b.dataset.k, S.size); pending = null; sentAns = undefined; setTab('deck', true); return;
      case 'donepending': case 'droppending':
        if (a === 'droppending' && !confirm('Discard this question without answering?')) return;
        pending = null; sentAns = undefined; override = null; break;
      case 'clip':
        if (!navigator.clipboard || !navigator.clipboard.readText) { toast('Paste the message into the box instead'); return; }
        navigator.clipboard.readText().then(t => { if (!handleIncoming(t)) toast('No question or answer found on the clipboard'); }).catch(() => toast('Paste the message into the box instead'));
        return;
      case 'pasteload': if (!handleIncoming($('#pasteBox').value)) toast('No question or answer found in that text'); return;
      // timers
      case 'hidestart': S.t.hideStart = Date.now(); S.t.seekEnd = null; save(); break;
      case 'found': S.t.seekEnd = Date.now(); save(); break;
      case 'unfound': S.t.seekEnd = null; save(); break;
      case 'treset': if (!confirm('Reset the round timer?')) return; S.t.hideStart = null; S.t.seekEnd = null; save(); break;
      case 'cadd': {
        const label = $('#ctLabel').value.trim() || 'Timer', mins = +$('#ctMins').value || 10;
        S.t.custom.push({ id: Date.now(), label, end: Date.now() + mins * 60000 }); save(); break;
      }
      case 'cdel': S.t.custom = S.t.custom.filter(c => c.id !== id); save(); break;
      // setup
      case 'role': setRole(b.dataset.k); setTab('setup'); return;
      case 'places': openPlaces(true); return;
      case 'addplace': startPick('place', 'a new ' + CATS[placeCat].label.toLowerCase()); return;
      case 'delplace': S.places.add[placeCat] = (S.places.add[placeCat] || []).filter(p => pkey(p) !== b.dataset.k); invalidate(); break;
      case 'resetplaces': if (!confirm('Restore the OpenStreetMap list for ' + CATS[placeCat].label + '?')) return; delete S.places.rm[placeCat]; delete S.places.add[placeCat]; invalidate(); break;
      case 'share': share(); return;
      case 'import': if (!handleIncoming($('#importBox').value)) toast('That is not a game link'); return;
      case 'savekey': { const k = $('#gkeyBox').value.trim(); if (!k) return; localStorage.setItem('hs_gkey', k); location.reload(); return; }
      case 'clearkey': localStorage.removeItem('hs_gkey'); location.reload(); return;
      case 'newgame':
        if (!confirm('Start a new game? Questions and timers are cleared on this phone.')) return;
        S = fresh(S.size, S); pending = null; lastAsked = null; invalidate(); break;
      default: return;
    }
    renderPanel(); drawOverlays();
  }

  function onChange(e) {
    const i = e.target, c = i.dataset.c;
    if (!c) return;
    switch (c) {
      case 'r': if (i.value === 'custom') draft.r = draft.r || 1000; else draft.r = +i.value; break;
      case 'rkm': draft.r = Math.max(50, Math.round(+i.value * 1000)) || 1000; break;
      case 'cat': draft.cat = i.value; break;
      case 'ptst': if (!i.value) return; draft[i.dataset.f] = i.value.split(',').map(Number); break;
      case 'text': { draft.text = i.value; const btn = document.querySelector('[data-a="add"]'); if (btn) btn.disabled = !draftReady(); return; }
      case 'hideMins': S.t.hideMins = Math.max(1, +i.value || 60); save(); break;
      case 'mode': S.mode = i.value; save(); renderTabs(); drawArea(); break;
      case 'drawHelp': S.drawHelp = i.checked; save(); break;
      case 'theme': localStorage.setItem('hs_theme', i.value); applyTheme(); return;
      case 'lang': localStorage.setItem('hs_lang', i.value); location.reload(); return;
      case 'size': {
        const z = SIZES[i.value];
        S.size = i.value; S.zoneR = z.zoneR; S.t.hideMins = z.hideMins; save();
        toast(z.label + ' game: ' + z.hideMins + ' min hiding, ' + z.zoneR + ' m zones');
        invalidate(); break;
      }
      case 'zoneR': S.zoneR = Math.max(50, +i.value || 400); invalidate(); break;
      case 'zoneRt': {
        S.zoneRs = S.zoneRs || {};
        const v = Math.round(+i.value);
        if (v > 0) S.zoneRs[i.dataset.k] = Math.max(50, v); else delete S.zoneRs[i.dataset.k];
        invalidate(); break;
      }
      case 'transit': S.transit[i.dataset.k] = i.checked; invalidate(); break;
      case 'placeCat': placeCat = i.value; placeFilter = ''; break;
      case 'pfilter': placeFilter = i.value; renderPlaces(); return;
      case 'place': {
        const rm = S.places.rm[placeCat] = S.places.rm[placeCat] || [];
        const k = i.dataset.k, at = rm.indexOf(k);
        if (i.checked && at >= 0) rm.splice(at, 1);
        if (!i.checked && at < 0) rm.push(k);
        invalidate(); return;
      }
      default: return;
    }
    renderPanel(); drawOverlays();
  }

  // ---------- Links: #g= game, #q= question (to hider), #a= answer (to seekers) ----------
  const enc = obj => LZString.compressToEncodedURIComponent(JSON.stringify(obj));
  const base = () => location.href.split('#')[0];
  async function copy(text, msg) {
    try { await navigator.clipboard.writeText(text); toast(msg); }
    catch (e) { prompt('Copy this:', text); }
  }
  async function shareUrl(url, title, text) {
    title = I18N.tr(title); text = I18N.tr(text);
    if (navigator.share) {
      try { await navigator.share({ title, text, url }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    copy(text + '\n' + url, 'Link copied: paste it in your chat');
  }
  function share() { shareUrl(base() + '#g=' + enc(S), 'Hide and Seek game', 'Our Hide and Seek game:'); }
  // ---------- Readable chat messages for questions and answers ----------
  // A message is a normal sentence plus one code line the app reads back, e.g.
  //   Radar: Are you within 2 km of us? We're near Majorstuen.
  //   HS? radar 2km @59.92971,10.71442 #k3f9a2x
  // Answers start with HS! and end with "= answer".
  const TYPE_WORD = { radar: 'radar', thermo: 'thermometer', match: 'matching', measure: 'measuring', tentacle: 'tentacles', photo: 'photo' };
  const CAT_WORD = { district: 'bydel', coastline: 'coastline', tbane: 't-bane', trikk: 'trikk', train: 'train', bus: 'bus-stop', museum: 'museum', park: 'park', library: 'library', hospital: 'hospital', cinema: 'cinema', golf: 'golf', embassy: 'embassy', peak: 'hilltop', zoo: 'zoo' };
  const ANS_WORD = { radar: ['hit', 'miss'], thermo: ['hotter', 'colder'], match: ['same', 'different'], measure: ['closer', 'further'], photo: ['sent', 'sent'] };
  const inv = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [v, k]));
  const WORD_TYPE = inv(TYPE_WORD), WORD_CAT = inv(CAT_WORD);
  const llTxt = p => p[0].toFixed(5) + ',' + p[1].toFixed(5);
  const dTxt = m => m % 1000 === 0 ? (m / 1000) + 'km' : m >= 1000 ? (m / 1000).toFixed(1).replace('.0', '') + 'km' : Math.round(m) + 'm';
  const nearName = ll => { const n = Geo.nearest(ll, places('tbane').concat(places('trikk'))).p; return n ? 'near ' + n.name : 'at ' + llTxt(ll); };
  const catPlural = c => ({ district: 'bydeler', coastline: 'coast', tbane: 'T-bane stations', trikk: 'trikk stops', train: 'train stations', bus: 'bus stops', library: 'libraries', embassy: 'embassies or consulates', peak: 'hilltops', zoo: 'zoos or aquariums' }[c] || catLabel(c).toLowerCase() + 's');

  function askSentence(q) {
    const at = q.o ? ' We\'re ' + nearName(q.o) + '.' : '';
    const c = q.cat && (q.cat === 'tbane' ? 'T-bane station' : catLabel(q.cat).toLowerCase());
    switch (q.type) {
      case 'radar': return 'Radar: Are you within ' + fmtD(q.r) + ' of us?' + at;
      case 'thermo': return 'Thermometer: We moved ' + fmtD(Geo.dist(q.a, q.b)) + ', from ' + nearName(q.a) + ' to ' + nearName(q.b) + '. Are we hotter or colder?';
      case 'match': return 'Matching: ' + (q.cat === 'district' ? 'Are you in the same bydel as us?' : 'Is your nearest ' + c + ' the same as ours?') + at;
      case 'measure': return 'Measuring: ' + (q.cat === 'coastline' ? 'Are you closer to or further from the coast than us?' : 'Compared to us, are you closer to or further from your nearest ' + c + '?') + at;
      case 'tentacle': return 'Tentacles: Of all the ' + catPlural(q.cat) + ' within ' + fmtD(q.r) + ' of us, which one are you closest to?' + at;
      case 'photo': return 'Photo: Send us a photo of ' + q.text + '.';
    }
    return '';
  }
  function tentacleAnsWord(q) {
    if (q.ans === '__none') return 'out of range';
    const [name, ll] = q.ans.split('@');
    const dup = tentCands(q).filter(p => p.name === name).length > 1;
    return dup ? name + ' (' + ll + ')' : name;
  }
  function codeLine(q, withAns) {
    const parts = [withAns ? 'HS!' : 'HS?', TYPE_WORD[q.type]];
    if (q.cat) parts.push(CAT_WORD[q.cat]);
    if (q.r && q.type !== 'thermo') parts.push(dTxt(q.r));
    if (q.type === 'thermo') parts.push('from ' + llTxt(q.a) + ' to ' + llTxt(q.b) + (q.r ? ' min ' + dTxt(q.r) : ''));
    if (q.o) parts.push('@' + llTxt(q.o));
    if (q.type === 'photo') parts.push('"' + q.text.replace(/"/g, "'") + '"');
    parts.push('#' + q.uid);
    if (withAns) parts.push('= ' + (q.type === 'tentacle' ? tentacleAnsWord(q) : ANS_WORD[q.type][q.ans === 'yes' ? 0 : 1]));
    return parts.join(' ');
  }
  function messageText(q, withAns) {
    if (!withAns) return askSentence(q) + '\n' + codeLine(q, false);
    const where = q.o ? ' (asked ' + nearName(q.o) + ')' : '';
    return 'Answer to ' + qTitle(q) + where + ': ' + ansText(q) + '.\n' + codeLine(q, true);
  }
  function parseCode(text) {
    const m = String(text || '').match(/HS([?!])\s+([^\n]+)/i);
    if (!m) return null;
    let s = m[2].trim();
    const q = { at: Date.now(), ans: null };
    let ans = null;
    if (m[1] === '!') { const a = s.match(/\s=\s*(.+)$/); if (a) { ans = a[1].trim(); s = s.slice(0, a.index); } }
    const id = s.match(/#([a-z0-9]+)/i); q.uid = id ? id[1] : uid();
    const txt = s.match(/"([^"]*)"/); if (txt) q.text = txt[1];
    const num = '(-?\\d+(?:\\.\\d+)?),\\s*(-?\\d+(?:\\.\\d+)?)';
    const th = s.match(new RegExp('from\\s+' + num + '\\s+to\\s+' + num, 'i'));
    if (th) { q.a = [+th[1], +th[2]]; q.b = [+th[3], +th[4]]; }
    const at = s.match(new RegExp('@' + num)); if (at) q.o = [+at[1], +at[2]];
    const words = s.replace(/"[^"]*"/, '').split(/\s+/);
    q.type = WORD_TYPE[(words[0] || '').toLowerCase()];
    if (!q.type) return null;
    if (WORD_CAT[(words[1] || '').toLowerCase()]) q.cat = WORD_CAT[words[1].toLowerCase()];
    const ds = [...s.replace(/"[^"]*"/, '').matchAll(/(?:^|\s)(\d+(?:\.\d+)?)(km|m)(?=\s|$)/gi)].map(x => +x[1] * (x[2].toLowerCase() === 'km' ? 1000 : 1));
    if (ds.length) q.r = ds[ds.length - 1];
    if (ans != null) {
      const a = ans.toLowerCase();
      if (q.type === 'tentacle') {
        if (a === 'out of range') q.ans = '__none';
        else {
          const pm = ans.match(new RegExp('^(.*?)\\s*\\(' + num + '\\)$'));
          const name = pm ? pm[1] : ans;
          const c = (q.o && q.r) ? tentCands(q).filter(p => p.name.toLowerCase() === name.toLowerCase()) : [];
          const hit = pm ? c.find(p => p.lat === +pm[2] && p.lon === +pm[3]) : c[0];
          q.ans = hit ? pkey(hit) : null;
        }
      } else {
        const w = ANS_WORD[q.type];
        q.ans = a.startsWith(w[0]) ? 'yes' : a.startsWith(w[1]) ? 'no' : null;
      }
      if (q.ans == null) return { kind: '!', q, bad: true };
    }
    const okShape = q.type === 'thermo' ? q.a && q.b : q.type === 'photo' ? true : !!q.o;
    if (!okShape) return null;
    return { kind: m[1], q };
  }
  async function sendText(q, withAns, title) {
    const text = I18N.msg(messageText(q, withAns));
    title = I18N.tr(title);
    if (navigator.share) {
      try { await navigator.share({ title, text }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    copy(text, 'Copied: paste it in your chat');
  }

  function receiveQuestion(obj) {
    if (!isHider()) {
      if (!confirm('This is a question for the hider. Switch this phone to hider?')) return;
      setRole('hider');
    }
    pending = obj; pending.ans = null; override = null; sentAns = undefined; manual = false;
    setTab('answer', true);
  }
  function receiveAnswer(obj) {
    if (isHider()) { toast('That is an answer for the seekers'); return; }
    const q = upsertQ(obj); save();
    drawArea();
    let body = `<div class="bigans">${esc(ansText(q))}</div>`;
    if (physical() && S.drawHelp) body += `<div class="drawhelp">${esc(helpText(q))}</div>`;
    if (!physical()) body += `<p class="muted small">The map has been updated.</p>`;
    dialog('#' + q.id + ' ' + qTitle(q), body);
    renderPanel();
  }

  function handleIncoming(txt) {
    const code = parseCode(txt);
    if (code) {
      if (code.bad) { toast('Could not read the answer in that message'); return true; }
      if (code.kind === '?') receiveQuestion(code.q); else receiveAnswer(code.q);
      return true;
    }
    const m = String(txt || '').match(/#([gqa])=([A-Za-z0-9+\-$]+)/);
    if (!m) return false;
    let obj;
    try { obj = JSON.parse(LZString.decompressFromEncodedURIComponent(m[2])); } catch (e) { obj = null; }
    if (!obj) { toast('That link is broken or cut off'); return true; }
    if (m[1] === 'g') {
      if (!obj.v || !confirm('Load the shared game? It replaces the game on this phone.')) return true;
      S = upgrade(obj); save(); qCache = {}; zoneCache = {}; pending = null; lastAsked = null;
      toast('Game loaded'); renderTabs(); renderPanel(); drawArea();
    } else if (m[1] === 'q') {
      receiveQuestion(obj);
    } else {
      if (isHider()) { toast('That is an answer link for the seekers'); return true; }
      const q = upsertQ(obj); save();
      drawArea();
      let body = `<div class="bigans">${esc(ansText(q))}</div>`;
      if (physical() && S.drawHelp) body += `<div class="drawhelp">${esc(helpText(q))}</div>`;
      if (!physical()) body += `<p class="muted small">The map has been updated.</p>`;
      dialog('#' + q.id + ' ' + qTitle(q), body);
      renderPanel();
    }
    return true;
  }
  function checkHash() {
    if (!/^#[gqa]=/.test(location.hash)) return;
    const h = location.hash;
    history.replaceState(null, '', location.pathname + location.search);
    handleIncoming(h);
  }

  // ---------- Clock ----------
  const fired = new Set();
  function phaseInfo() {
    const t = S.t, now = Date.now();
    if (!t.hideStart) return ['Setup', fmtT(t.hideMins * 60000)];
    const he = t.hideStart + t.hideMins * 60000;
    if (now < he) return ['Hiding', fmtT(he - now)];
    if (!t.seekEnd) return ['Seeking', fmtT(now - he)];
    return ['Found', fmtT(t.seekEnd - he)];
  }
  function alarm(msg) {
    toast(msg);
    if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
  }
  let lastPhase = null;
  function tick() {
    const [ph, clk] = phaseInfo();
    $('#phase').textContent = ph; $('#clock').textContent = clk;
    const p2 = $('#phase2'), c2 = $('#clock2');
    if (p2) { p2.textContent = ph === 'Hiding' ? 'Hiding ends in' : ph === 'Seeking' ? 'Seeking for' : ph; c2.textContent = clk; }
    document.body.dataset.phase = ph;
    if (lastPhase === 'Hiding' && ph === 'Seeking') alarm('Hiding period over: seekers go!');
    const changed = lastPhase !== null && lastPhase !== ph;
    lastPhase = ph;
    if (changed && tab === 'timers') { renderTimers($('#panel')); return; }
    const now = Date.now();
    document.querySelectorAll('[data-due]').forEach(e => {
      const left = +e.dataset.due - now;
      e.textContent = left > 0 ? fmtT(left) : 'time up';
      e.classList.toggle('late', left <= 0);
    });
    for (const c of S.t.custom) if (c.end <= now && c.end > now - 5000 && !fired.has(c.id)) { fired.add(c.id); alarm(c.label + ' timer done'); }
  }

  // ---------- Layers menu (map button) ----------
  function renderLayers() {
    const on = TRANSIT.filter(t => S.transit[t]);
    const box = (v, checked, text, color) =>
      `<label class="tog${color ? '' : ' nodot'}"${color ? ` style="--c:${color}"` : ''}><input type="checkbox" data-v="${v}" ${checked ? 'checked' : ''}><span>${text}</span></label>`;
    let h = '<h4>Stations</h4>';
    if (!on.length) h += '<p class="muted small">None turned on in Setup.</p>';
    for (const t of on) h += box('st:' + t, !V.hide[t], esc(CATS[t].label), CATS[t].color);
    h += box('zones', V.zones, 'Hiding zones');
    if (shading()) {
      h += '<h4>Remaining area</h4>';
      h += box('area', V.area, 'Show remaining area');
      h += box('light', V.light, 'Light shading, bold outline');
    }
    $('#layers').innerHTML = h;
  }
  function onLayers(e) {
    const k = e.target.dataset.v;
    if (!k) return;
    if (k.startsWith('st:')) V.hide[k.slice(3)] = !e.target.checked; else V[k] = e.target.checked;
    saveView();
    if (k === 'area' || k === 'light') paintArea(); else drawOverlays();
  }

  // ---------- Boot ----------
  function boot() {
    const pop = $('#placesBody');
    pop.addEventListener('click', e => {
      const b = e.target.closest('[data-a]');
      if (!b || b.disabled) return;
      onAction(b);
      if (b.dataset.a !== 'addplace') renderPlacesPop();
    });
    pop.addEventListener('change', e => { onChange(e); if (e.target.dataset.c === 'placeCat') renderPlacesPop(); });
    pop.addEventListener('input', e => { if (e.target.dataset.c === 'pfilter') onChange(e); });
    $('#placesClose').addEventListener('click', () => openPlaces(false));
    $('#selBack').addEventListener('click', () => { closeSelBar(); if (info) info.close(); renderPanel(); });
    $('#btnLayers').addEventListener('click', () => { const el = $('#layers'); if (el.hidden) renderLayers(); el.hidden = !el.hidden; });
    $('#layers').addEventListener('change', onLayers);
    document.addEventListener('click', e => { if (!e.target.closest('#layers, #btnLayers')) $('#layers').hidden = true; });
    $('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setTab(b.dataset.tab); });
    const panel = $('#panel');
    panel.addEventListener('click', e => {
      const b = e.target.closest('[data-a],[data-d]');
      if (!b) {
        const card = e.target.closest('[data-sel]');
        if (card && !e.target.closest('input, select, textarea, summary, a')) selectQ(card.dataset.sel);
        return;
      }
      if (b.disabled) return;
      if (b.dataset.d) { Deck.onClick(b, panel, S.size); return; }
      onAction(b);
    });
    panel.addEventListener('change', onChange);
    panel.addEventListener('input', e => { if (e.target.dataset.c === 'pfilter' || e.target.dataset.c === 'text') onChange(e); });
    $('#btnShare').addEventListener('click', share);
    $('#pickCancel').addEventListener('click', () => { endPick(); renderPanel(); });
    $('#btnLocate').addEventListener('click', () => {
      startGps();
      if (me && map) { map.panTo({ lat: me[0], lng: me[1] }); if (map.getZoom() < 14) map.setZoom(15); }
      else toast(gpsErr ? 'GPS: ' + gpsErr : 'Waiting for GPS...');
    });
    $('#btnFit').addEventListener('click', fitRemaining);
    $('#dlgOk').addEventListener('click', () => { $('#dialog').hidden = true; });
    document.querySelectorAll('#rolepick [data-role]').forEach(b => b.addEventListener('click', () => { setRole(b.dataset.role); checkHash(); }));
    window.addEventListener('hashchange', checkHash);

    renderTabs();
    tick(); setInterval(tick, 1000);
    startGps();
    if (!role) $('#rolepick').hidden = false; else checkHash();
    loadGoogle().then(() => { initMap(); drawArea(); fitRemaining(); if (!gkey()) mapMsg('No Google Maps API key yet: add one under Setup.'); })
      .catch(e => { mapMsg(e.message + '. Check your internet connection.'); drawArea(); });
  }

  document.addEventListener('DOMContentLoaded', boot);

  return { esc, toast, QTYPES };
})();
