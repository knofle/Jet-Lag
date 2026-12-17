// Hide and Seek Oslo: main app (map, questions, timers, setup, sharing).
window.App = (() => {
  const D = window.OSLO_DATA;
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const r5 = n => Math.round(n * 1e5) / 1e5;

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
    photo: { label: 'Photo', draw: 1, keep: 1, color: '#6c757d', help: 'Send us a photo of ___.', yes: 'Received' },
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
  const KEY = 'hs_game';
  function fresh(size, keep) {
    const z = SIZES[size || 'medium'];
    return {
      v: 1, size: size || 'medium', zoneR: z.zoneR,
      transit: keep ? keep.transit : { tbane: true, trikk: false, train: false, bus: false },
      q: [], t: { hideStart: null, hideMins: z.hideMins, seekEnd: null, custom: [] },
      places: keep ? keep.places : { rm: {}, add: {} }, seq: 1,
    };
  }
  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return s; } catch (e) { }
    return fresh();
  }
  let S = load();
  function save() { localStorage.setItem(KEY, JSON.stringify(S)); }

  const pkey = p => p.name + '@' + p.lat + ',' + p.lon;
  function places(cat) {
    const base = D.stations[cat] || D.pois[cat] || [];
    const rm = new Set(S.places.rm[cat] || []);
    return base.filter(p => !rm.has(pkey(p))).concat(S.places.add[cat] || []);
  }
  const catKey = c => JSON.stringify([S.places.rm[c], S.places.add[c]]);

  // ---------- Geometry ----------
  let zoneCache = {}, qCache = {}, lastRem = null;
  function hidingArea() {
    const on = TRANSIT.filter(t => S.transit[t]);
    const key = JSON.stringify([on, S.zoneR, on.map(catKey)]);
    if (zoneCache.key === key) return zoneCache.geo;
    let g = D.boundary;
    if (on.length) {
      const pts = [].concat(...on.map(places));
      g = Geo.intersect(Geo.union(pts.map(p => Geo.circle([p.lat, p.lon], S.zoneR, 24))), D.boundary);
    }
    zoneCache = { key, geo: g };
    return g;
  }
  const tentCands = q => places(q.cat).filter(p => Geo.dist(q.o, [p.lat, p.lon]) <= q.r);

  // Returns ['and' | 'not', area] for an answered question, or null.
  function qRegion(q) {
    if (q.ans == null || q.type === 'photo') return null;
    const key = q.id + '|' + q.ans + '|' + (q.cat ? catKey(q.cat) : '');
    if (qCache[key] !== undefined) return qCache[key];
    const yes = q.ans === 'yes';
    let r = null;
    try {
      switch (q.type) {
        case 'radar': r = [yes ? 'and' : 'not', Geo.circle(q.o, q.r)]; break;
        case 'thermo': r = ['and', Geo.halfPlane(q.a, q.b, yes)]; break;
        case 'match': {
          let reg = null;
          if (q.cat === 'district') reg = D.districts.features.find(f => Geo.contains(f, q.o));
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

  // ---------- UI helpers ----------
  let toastT;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3500);
  }
  function busy(on) { $('#busy').hidden = !on; }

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
      s.src = 'https://maps.googleapis.com/maps/api/js?' + (k ? 'key=' + encodeURIComponent(k) + '&' : '') + 'callback=__gmInit&loading=async';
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
    L.q = mk(f => ({ fillColor: f.getProperty('color'), fillOpacity: f.getProperty('fill') || 0.06, strokeColor: f.getProperty('color'), strokeWeight: 2, clickable: false, zIndex: 4 }));
    L.poi = mk(f => ({ icon: dot('#ffb703', 6), title: f.getProperty('name'), fillOpacity: 0, strokeColor: '#ffb703', strokeWeight: 2, zIndex: 5 }));
    L.st = mk(f => ({ icon: dot(f.getProperty('color'), f.getProperty('s')), title: f.getProperty('name'), zIndex: 6 }));
    L.pin = mk(f => ({ icon: dot(f.getProperty('color'), 11), label: { text: f.getProperty('label'), color: '#fff', fontWeight: '700', fontSize: '11px' }, zIndex: 8 }));
    L.me = mk({ icon: { path: G.SymbolPath.CIRCLE, scale: 8, fillColor: '#1a73e8', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2.5 }, clickable: false, zIndex: 9 });
    accCircle = new G.Circle({ map, fillColor: '#1a73e8', fillOpacity: 0.12, strokeWeight: 0, clickable: false, radius: 0, center: { lat: 0, lng: 0 } });
    info = new G.InfoWindow();
    for (const l of [L.st, L.poi, L.pin]) l.addListener('click', e => onMapClick(e.latLng, e.feature));
    map.addListener('click', e => onMapClick(e.latLng));
    setGeo(L.border, D.boundary);
  }
  function setGeo(layer, gj) {
    if (!layer) return;
    layer.forEach(f => layer.remove(f));
    if (gj) layer.addGeoJson(gj);
  }
  const ptF = (ll, props) => ({ type: 'Feature', properties: props, geometry: { type: 'Point', coordinates: [ll[1], ll[0]] } });
  const fc = feats => ({ type: 'FeatureCollection', features: feats });

  function onMapClick(latLng, feature) {
    let ll = [latLng.lat(), latLng.lng()], name = null;
    if (feature) {
      name = feature.getProperty('name');
      const g = feature.getGeometry();
      if (g && g.getType() === 'Point') { const p = g.get(); ll = [p.lat(), p.lng()]; }
    }
    if (pick) { finishPick(ll, name); return; }
    if (name && info) {
      info.setContent('<b>' + esc(name) + '</b>' + (feature.getProperty('sub') ? '<br>' + esc(feature.getProperty('sub')) : ''));
      info.setPosition({ lat: ll[0], lng: ll[1] });
      info.open({ map });
    }
  }

  // Heavy: recompute remaining hiding area.
  function drawArea() {
    busy(true);
    setTimeout(() => {
      try {
        const rem = remaining();
        lastRem = rem;
        const mask = rem ? Geo.diff(Geo.regionBox(D.boundary), rem) : Geo.regionBox(D.boundary);
        setGeo(L.mask, mask && turf.rewind(mask));
        setGeo(L.zone, rem);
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
    return pts.filter(p => Geo.hits(lastRem, [p.lat, p.lon], S.zoneR));
  }

  // Light: stations, question shapes, pins, highlighted places.
  function drawOverlays() {
    if (!map) return;
    const poss = possibleStations();
    const okSet = poss ? new Set(poss.map(pkey)) : null;
    const st = [];
    for (const t of TRANSIT) {
      if (!S.transit[t]) continue;
      for (const p of places(t)) {
        const ok = !okSet || okSet.has(pkey(p));
        st.push(ptF([p.lat, p.lon], { name: p.name, sub: CATS[t].label, color: ok ? CATS[t].color : '#9aa0a6', s: t === 'bus' ? 3 : 4.5 }));
      }
    }
    setGeo(L.st, fc(st));

    const qs = [];
    for (const q of S.q) {
      if (q.hide) continue;
      const color = QTYPES[q.type].color, fill = q.ans == null ? 0.1 : 0.03;
      if (q.type === 'radar' || q.type === 'tentacle') qs.push(Object.assign(Geo.circle(q.o, q.r), { properties: { color, fill } }));
      if (q.type === 'thermo') qs.push({ type: 'Feature', properties: { color }, geometry: { type: 'LineString', coordinates: [[q.a[1], q.a[0]], [q.b[1], q.b[0]]] } });
    }
    if (tab === 'ask' && (draft.type === 'radar' || draft.type === 'tentacle') && draft.o && draft.r)
      qs.push(Object.assign(Geo.circle(draft.o, draft.r), { properties: { color: '#111', fill: 0.05 } }));
    setGeo(L.q, fc(qs));

    const pins = [];
    if (tab === 'ask') {
      const col = QTYPES[draft.type].color;
      if (draft.type === 'thermo') {
        if (draft.a) pins.push(ptF(draft.a, { label: 'A', name: 'Start', color: col }));
        if (draft.b) pins.push(ptF(draft.b, { label: 'B', name: 'End', color: col }));
      } else if (draft.o && draft.type !== 'photo') pins.push(ptF(draft.o, { label: 'S', name: 'Seeker position', color: col }));
    } else {
      for (const q of S.q) {
        if (q.hide) continue;
        const col = QTYPES[q.type].color;
        if (q.type === 'thermo') { pins.push(ptF(q.a, { label: 'A', name: '#' + q.id + ' start', color: col })); pins.push(ptF(q.b, { label: 'B', name: '#' + q.id + ' end', color: col })); }
        else if (q.o) pins.push(ptF(q.o, { label: String(q.id), name: '#' + q.id + ' ' + QTYPES[q.type].label, color: col }));
      }
    }
    setGeo(L.pin, fc(pins));

    let cat = null;
    if (tab === 'ask' && ['match', 'measure', 'tentacle'].includes(draft.type)) cat = draft.cat;
    if (tab === 'setup') cat = placeCat;
    if (cat === 'district') setGeo(L.poi, D.districts);
    else if (cat === 'coastline') setGeo(L.poi, D.coastline);
    else if (cat && !(TRANSIT.includes(cat) && S.transit[cat])) setGeo(L.poi, fc(places(cat).map(p => ptF([p.lat, p.lon], { name: p.name, sub: CATS[cat].label }))));
    else setGeo(L.poi, null);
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
      me = [p.coords.latitude, p.coords.longitude]; gpsErr = null;
      setGeo(L.me, ptF(me, {}));
      if (accCircle) { accCircle.setCenter({ lat: me[0], lng: me[1] }); accCircle.setRadius(p.coords.accuracy); }
    }, e => { gpsErr = e.message; gpsStarted = false; toast('GPS: ' + e.message); }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 });
  }

  // ---------- Pick on map ----------
  let pick = null;
  function startPick(field, label) {
    pick = { field };
    $('#pickwhat').textContent = 'Tap the map to set ' + label;
    $('#pickbar').hidden = false;
    $('#sheet').classList.add('collapsed');
  }
  function endPick() { pick = null; $('#pickbar').hidden = true; $('#sheet').classList.toggle('collapsed', !tab); }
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
    renderPanel(); drawOverlays();
  }

  // ---------- Panels ----------
  let tab = null, placeCat = 'museum', placeFilter = '';
  let draft = { type: 'match', cat: 'museum', r: null };

  function setTab(t) {
    tab = tab === t ? null : t;
    if (pick) endPick();
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    $('#sheet').classList.toggle('collapsed', !tab);
    renderPanel(); drawOverlays();
  }
  function renderPanel() {
    const el = $('#panel');
    if (!tab) { el.innerHTML = ''; return; }
    ({ ask: renderAsk, list: renderList, timers: renderTimers, deck: e => Deck.render(e, S.size), setup: renderSetup })[tab](el);
  }

  function pointRow(f, label) {
    const v = draft[f];
    return `<div class="pt"><div><b>${label}</b><br><span class="muted">${v ? esc(near(v)) : 'not set'}</span></div>
      <div class="pt-btns"><button data-a="gps" data-f="${f}">My GPS</button><button data-a="tap" data-f="${f}" data-l="${label}">Tap map</button></div></div>`;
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
    switch (d.type) {
      case 'match': {
        if (d.cat === 'district') { const f = D.districts.features.find(f => Geo.contains(f, d.o)); return f ? 'You are in bydel ' + f.properties.name : 'You are outside Oslo'; }
        const n = Geo.nearest(d.o, places(d.cat)); return n.p ? 'Your nearest: ' + n.p.name + ' (' + fmtD(n.d) + ')' : 'No places in this category';
      }
      case 'measure': {
        if (d.cat === 'coastline') return 'Your distance to the coast: ' + fmtD(Geo.distToLines(d.o, D.coastline));
        const n = Geo.nearest(d.o, places(d.cat)); return n.p ? 'Your nearest: ' + n.p.name + ' at ' + fmtD(n.d) : 'No places in this category';
      }
      case 'tentacle': { if (!d.r) return ''; const c = tentCands(d); return c.length + ' ' + catLabel(d.cat).toLowerCase() + '(s) within ' + fmtD(d.r) + (c.length ? ': ' + c.map(p => p.name).join(', ') : ''); }
      case 'thermo': return d.a && d.b ? 'Distance travelled: ' + fmtD(Geo.dist(d.a, d.b)) + (d.r && Geo.dist(d.a, d.b) < d.r ? ' (less than the ' + fmtD(d.r) + ' minimum!)' : '') : '';
      default: return '';
    }
  }

  function renderAsk(el) {
    const t = draft.type, Q = QTYPES[t];
    if (['radar', 'tentacle', 'thermo'].includes(t) && !draft.r) draft.r = radiusOpts(t)[0];
    let h = `<div class="seg">` + Object.entries(QTYPES).map(([k, q]) => `<button data-a="dtype" data-k="${k}" class="${k === t ? 'on' : ''}" style="--c:${q.color}">${q.label}</button>`).join('') + `</div>`;
    h += `<p class="help">"${esc(Q.help)}"<br><span class="muted">Hider draws ${Q.draw}, keeps ${Q.keep}.</span></p>`;
    if (t === 'thermo') h += pointRow('a', 'Start (A)') + pointRow('b', 'End (B)');
    else if (t !== 'photo') h += pointRow('o', 'Seeker position');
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
    h += `<button class="primary" data-a="add" ${draftReady() ? '' : 'disabled'}>Ask this question</button>`;
    el.innerHTML = h;
  }

  function qTitle(q) {
    const Q = QTYPES[q.type];
    switch (q.type) {
      case 'radar': return 'Radar ' + fmtD(q.r);
      case 'thermo': return 'Thermometer (' + fmtD(Geo.dist(q.a, q.b)) + ' moved)';
      case 'match': return 'Matching: ' + catLabel(q.cat);
      case 'measure': return 'Measuring: ' + catLabel(q.cat);
      case 'tentacle': return 'Tentacles: ' + catLabel(q.cat) + ' within ' + fmtD(q.r);
      case 'photo': return 'Photo: ' + q.text;
    }
    return Q.label;
  }
  function dueAt(q) { const z = SIZES[S.size]; return q.at + (q.type === 'photo' ? z.photoMins : z.answerMins) * 60000; }

  function renderList(el) {
    let h = '';
    const area = Geo.area(lastRem) / 1e6;
    h += `<div class="row stats"><span>Area left <b>${area < 10 ? area.toFixed(2) : area.toFixed(0)} km&sup2;</b></span>`;
    const poss = possibleStations();
    if (poss) h += `<span>Stations left <b>${poss.length}</b></span>`;
    h += `<button data-a="fit">Show</button></div>`;
    if (poss && poss.length && poss.length <= 60) h += `<details><summary>Possible stations</summary><p class="muted">${poss.map(p => esc(p.name)).join(', ')}</p></details>`;
    if (!S.q.length) h += `<p class="muted">No questions yet. Use Ask.</p>`;
    for (const q of S.q.slice().reverse()) {
      const Q = QTYPES[q.type];
      h += `<div class="q" style="--c:${Q.color}"><div class="qh"><b>#${q.id}</b> ${esc(qTitle(q))}`;
      if (q.ans == null) h += ` <span class="due" data-due="${dueAt(q)}"></span>`;
      h += `</div>`;
      if (q.info) h += `<div class="muted small">${esc(q.info)}</div>`;
      h += `<div class="ans">`;
      if (q.type === 'tentacle') {
        for (const p of tentCands(q)) h += `<button data-a="ans" data-id="${q.id}" data-v="${esc(pkey(p))}" class="${q.ans === pkey(p) ? 'on' : ''}">${esc(p.name)}</button>`;
        h += `<button data-a="ans" data-id="${q.id}" data-v="__none" class="${q.ans === '__none' ? 'on' : ''}">Out of range</button>`;
      } else {
        h += `<button data-a="ans" data-id="${q.id}" data-v="yes" class="${q.ans === 'yes' ? 'on' : ''}">${Q.yes}</button>`;
        if (Q.no) h += `<button data-a="ans" data-id="${q.id}" data-v="no" class="${q.ans === 'no' ? 'on' : ''}">${Q.no}</button>`;
      }
      h += `</div><div class="qtools"><button data-a="qhide" data-id="${q.id}">${q.hide ? 'Show on map' : 'Hide on map'}</button>`;
      if (q.ans != null) h += `<button data-a="ans" data-id="${q.id}" data-v="">Clear answer</button>`;
      h += `<button data-a="qdel" data-id="${q.id}" class="danger">Delete</button></div></div>`;
    }
    el.innerHTML = h;
    tick();
  }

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
        const bonus = Deck.bonusMins();
        h += `<p>Seek time ${fmtT(t.seekEnd - t.hideStart - t.hideMins * 60000)}${bonus ? ` + ${bonus} min time bonus in this phone's hand = <b>${fmtT(t.seekEnd - t.hideStart - t.hideMins * 60000 + bonus * 60000)}</b>` : ''}</p>
          <button data-a="unfound">Undo found</button>`;
      }
      h += `<button class="danger" data-a="treset">Reset round timer</button>`;
    }
    h += `<h3>Other timers</h3><p class="muted small">For curses, rests, anything.</p>`;
    for (const c of t.custom) h += `<div class="row timerrow"><span>${esc(c.label)}</span><b data-due="${c.end}"></b><button data-a="cdel" data-id="${c.id}">Remove</button></div>`;
    h += `<div class="row"><input id="ctLabel" placeholder="Label" value="Curse"><input id="ctMins" type="number" min="1" value="10" style="width:5em"><button data-a="cadd">Add</button></div>`;
    const open = S.q.filter(q => q.ans == null);
    if (open.length) {
      h += `<h3>Waiting for answers</h3>`;
      for (const q of open) h += `<div class="row timerrow"><span>#${q.id} ${esc(QTYPES[q.type].label)}</span><b data-due="${dueAt(q)}"></b></div>`;
    }
    el.innerHTML = h;
    tick();
  }

  function renderSetup(el) {
    let h = `<h3>Game</h3><label>Game size <select data-c="size">${Object.entries(SIZES).map(([k, z]) => `<option value="${k}" ${k === S.size ? 'selected' : ''}>${z.label}</option>`).join('')}</select></label>
      <label>Hiding zone radius around each station (m) <input type="number" min="50" step="50" data-c="zoneR" value="${S.zoneR}"></label>
      <h4>Stations that count as hiding zones</h4><div class="toggles">`;
    for (const t of TRANSIT) h += `<label class="tog"><input type="checkbox" data-c="transit" data-k="${t}" ${S.transit[t] ? 'checked' : ''}><span style="--c:${CATS[t].color}">${CATS[t].label}</span> <small>${places(t).length}</small></label>`;
    h += `</div>`;

    h += `<h3>Places</h3><p class="muted small">Loaded from OpenStreetMap. Untick places you do not want to count, or add your own.</p>
      <label>Category <select data-c="placeCat">${Object.keys(CATS).map(c => `<option value="${c}" ${c === placeCat ? 'selected' : ''}>${esc(CATS[c].label)}</option>`).join('')}</select></label>
      <div class="row"><input data-c="pfilter" placeholder="Filter by name" value="${esc(placeFilter)}"><button data-a="addplace">Add by tapping map</button><button data-a="resetplaces">Reset category</button></div>
      <div id="plist"></div>`;

    h += `<h3>Share</h3><div class="row"><button data-a="share">Share game link</button><button data-a="copycode">Copy code</button></div>
      <textarea id="importBox" placeholder="Paste a share link or code here"></textarea><button data-a="import">Load pasted game</button>
      <p class="muted small">Sharing sends the whole game (questions, answers, timers, places). Loading replaces the game on this phone. The hider's cards are never shared.</p>`;

    h += `<h3>Google Maps</h3><p class="muted small">${gkey() ? 'An API key is set.' : 'No API key set: the map runs in limited development mode.'}</p>
      <input id="gkeyBox" placeholder="Paste Google Maps API key"><div class="row"><button data-a="savekey">Save key and reload</button>${localStorage.getItem('hs_gkey') ? '<button data-a="clearkey">Remove saved key</button>' : ''}</div>`;

    h += `<h3>Reset</h3><button class="danger" data-a="newgame">New game (keeps settings and places)</button>
      <p class="muted small">Map data &copy; OpenStreetMap contributors, fetched ${esc(D.fetched)}.</p>`;
    el.innerHTML = h;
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

  function onAction(b) {
    const a = b.dataset.a, id = +b.dataset.id;
    const q = S.q.find(x => x.id === id);
    switch (a) {
      case 'dtype': draft.type = b.dataset.k; draft.r = null; break;
      case 'gps':
        startGps();
        if (!me) { toast(gpsErr ? 'GPS: ' + gpsErr : 'Waiting for GPS fix, try again in a moment'); return; }
        draft[b.dataset.f] = me.slice(); break;
      case 'tap': startPick(b.dataset.f, b.dataset.l.toLowerCase()); return;
      case 'add': {
        const d = draft, nq = { id: S.seq++, type: d.type, at: Date.now(), ans: null };
        if (d.type === 'thermo') { nq.a = d.a; nq.b = d.b; nq.r = +d.r; }
        else if (d.type !== 'photo') nq.o = d.o;
        if (d.type === 'radar' || d.type === 'tentacle') nq.r = +d.r;
        if (['match', 'measure', 'tentacle'].includes(d.type)) nq.cat = d.cat;
        if (d.type === 'photo') nq.text = d.text.trim();
        nq.info = previewText();
        S.q.push(nq); save();
        draft = { type: d.type, cat: d.cat, r: d.r };
        toast('Question #' + nq.id + ' added. Enter the answer under Questions.');
        setTab('list');
        return;
      }
      case 'ans': if (q) { q.ans = b.dataset.v === '' ? null : b.dataset.v; save(); drawArea(); } break;
      case 'qhide': if (q) { q.hide = !q.hide; save(); } break;
      case 'qdel': if (q && confirm('Delete question #' + q.id + '?')) { S.q = S.q.filter(x => x !== q); save(); drawArea(); } break;
      case 'fit': fitRemaining(); setTab(tab); return;
      case 'hidestart': S.t.hideStart = Date.now(); S.t.seekEnd = null; save(); break;
      case 'found': S.t.seekEnd = Date.now(); save(); break;
      case 'unfound': S.t.seekEnd = null; save(); break;
      case 'treset': if (!confirm('Reset the round timer?')) return; S.t.hideStart = null; S.t.seekEnd = null; save(); break;
      case 'cadd': {
        const label = $('#ctLabel').value.trim() || 'Timer', mins = +$('#ctMins').value || 10;
        S.t.custom.push({ id: Date.now(), label, end: Date.now() + mins * 60000 }); save(); break;
      }
      case 'cdel': S.t.custom = S.t.custom.filter(c => c.id !== id); save(); break;
      case 'addplace': startPick('place', 'a new ' + CATS[placeCat].label.toLowerCase()); return;
      case 'delplace': S.places.add[placeCat] = (S.places.add[placeCat] || []).filter(p => pkey(p) !== b.dataset.k); invalidate(); break;
      case 'resetplaces': if (!confirm('Restore the OpenStreetMap list for ' + CATS[placeCat].label + '?')) return; delete S.places.rm[placeCat]; delete S.places.add[placeCat]; invalidate(); break;
      case 'share': share(); return;
      case 'copycode': copy(shareCode(), 'Game code copied'); return;
      case 'import': try { importCode($('#importBox').value); } catch (e) { toast('That code did not work'); } return;
      case 'savekey': { const k = $('#gkeyBox').value.trim(); if (!k) return; localStorage.setItem('hs_gkey', k); location.reload(); return; }
      case 'clearkey': localStorage.removeItem('hs_gkey'); location.reload(); return;
      case 'newgame':
        if (!confirm('Start a new game? Questions and timers are cleared on this phone.')) return;
        S = fresh(S.size, S); invalidate(); break;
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
      case 'text': { draft.text = i.value; const btn = document.querySelector('[data-a="add"]'); if (btn) btn.disabled = !draftReady(); return; }
      case 'hideMins': S.t.hideMins = Math.max(1, +i.value || 60); save(); break;
      case 'size': {
        const z = SIZES[i.value];
        S.size = i.value; S.zoneR = z.zoneR; S.t.hideMins = z.hideMins; save();
        toast(z.label + ' game: ' + z.hideMins + ' min hiding, ' + z.zoneR + ' m zones');
        invalidate(); break;
      }
      case 'zoneR': S.zoneR = Math.max(50, +i.value || 400); invalidate(); break;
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

  // ---------- Sharing ----------
  const shareCode = () => LZString.compressToEncodedURIComponent(JSON.stringify(S));
  const shareLink = () => location.href.split('#')[0] + '#g=' + shareCode();
  async function copy(text, msg) {
    try { await navigator.clipboard.writeText(text); toast(msg); }
    catch (e) { prompt('Copy this:', text); }
  }
  async function share() {
    const url = shareLink();
    if (navigator.share) {
      try { await navigator.share({ title: 'Hide and Seek game', url }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    copy(url, 'Share link copied');
  }
  function importCode(txt) {
    const m = String(txt).match(/#g=([^\s#]+)/);
    const code = (m ? m[1] : String(txt)).trim();
    const s = JSON.parse(LZString.decompressFromEncodedURIComponent(code));
    if (!s || s.v !== 1) throw new Error('bad code');
    S = s; save(); qCache = {}; zoneCache = {};
    toast('Game loaded');
    renderPanel(); drawArea();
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

  // ---------- Boot ----------
  function boot() {
    document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
    const panel = $('#panel');
    panel.addEventListener('click', e => {
      const b = e.target.closest('[data-a],[data-d]');
      if (!b || b.disabled) return;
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

    if (location.hash.startsWith('#g=')) {
      if (confirm('Load the shared game? It replaces the game on this phone.')) { try { importCode(location.hash); } catch (e) { toast('The shared link was broken'); } }
      history.replaceState(null, '', location.pathname + location.search);
    }

    tick(); setInterval(tick, 1000);
    startGps();
    loadGoogle().then(() => { initMap(); drawArea(); fitRemaining(); if (!gkey()) mapMsg('No Google Maps API key yet: add one under Setup.'); })
      .catch(e => { mapMsg(e.message + '. Check your internet connection.'); drawArea(); });
  }

  // Panel text input should not re-render on every keystroke except where handled.
  document.addEventListener('DOMContentLoaded', boot);

  return { esc, toast, QTYPES };
})();
