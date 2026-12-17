// Geometry helpers built on Turf. Points in the app are [lat, lon]; GeoJSON is [lon, lat].
window.Geo = (() => {
  const LAT0 = 59.91;
  const K = Math.cos(LAT0 * Math.PI / 180);
  // Local flat projection so Voronoi cells and bisectors match real distances in Oslo.
  const proj = c => [c[0] * K, c[1]];
  const unproj = c => [c[0] / K, c[1]];

  function mapC(c, f) { return typeof c[0] === 'number' ? f(c) : c.map(x => mapC(x, f)); }
  function tf(feat, f) {
    return { type: 'Feature', properties: feat.properties || {}, geometry: { type: feat.geometry.type, coordinates: mapC(feat.geometry.coordinates, f) } };
  }
  const ll = p => [p[1], p[0]];

  function dist(a, b) { return turf.distance(ll(a), ll(b), { units: 'meters' }); }

  function circle(c, r, steps) { return turf.circle(ll(c), r / 1000, { steps: steps || 64, units: 'kilometers' }); }

  function union(list) {
    list = list.filter(Boolean);
    if (!list.length) return null;
    if (list.length === 1) return list[0];
    return turf.union(turf.featureCollection(list));
  }
  function intersect(a, b) {
    if (!a || !b) return null;
    return turf.intersect(turf.featureCollection([a, b]));
  }
  function diff(a, b) {
    if (!a) return null;
    if (!b) return a;
    return turf.difference(turf.featureCollection([a, b]));
  }

  function nearest(o, pts) {
    let best = null, bd = Infinity;
    for (const p of pts) {
      const d = dist(o, [p.lat, p.lon]);
      if (d < bd) { bd = d; best = p; }
    }
    return { p: best, d: bd };
  }

  // Box around the whole play area, used as "everything" for masks and cells.
  let box = null;
  function regionBox(boundary) {
    if (box) return box;
    const b = turf.bbox(boundary);
    box = turf.bboxPolygon([b[0] - 0.6, b[1] - 0.3, b[2] + 0.6, b[3] + 0.3]);
    return box;
  }

  // Area of all locations whose nearest point (of pts) is target.
  function cellOf(target, pts, boundary) {
    const seen = new Set();
    const uniq = [];
    for (const p of pts) {
      const k = p.lat + ',' + p.lon;
      if (seen.has(k)) continue;
      seen.add(k); uniq.push(p);
    }
    if (uniq.length < 2) return regionBox(boundary);
    const rb = turf.bbox(regionBox(boundary));
    const fc = turf.featureCollection(uniq.map(p => turf.point(proj([p.lon, p.lat]))));
    const v = turf.voronoi(fc, { bbox: [rb[0] * K, rb[1], rb[2] * K, rb[3]] });
    const i = uniq.findIndex(p => p.lat === target.lat && p.lon === target.lon);
    const cell = v.features[i];
    return cell ? tf(cell, unproj) : null;
  }

  // Half of the world closer to b than to a (towardB) or closer to a.
  function halfPlane(a, b, towardB) {
    const A = proj(ll(a)), B = proj(ll(b));
    const M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    let d = [B[0] - A[0], B[1] - A[1]];
    const n = Math.hypot(d[0], d[1]) || 1;
    d = [d[0] / n, d[1] / n];
    if (!towardB) d = [-d[0], -d[1]];
    const p = [-d[1], d[0]], L = 5;
    const ring = [
      [M[0] + p[0] * L, M[1] + p[1] * L],
      [M[0] + p[0] * L + d[0] * L, M[1] + p[1] * L + d[1] * L],
      [M[0] - p[0] * L + d[0] * L, M[1] - p[1] * L + d[1] * L],
      [M[0] - p[0] * L, M[1] - p[1] * L],
    ];
    ring.push(ring[0]);
    return turf.polygon([ring.map(unproj)]);
  }

  function distToLines(o, fc) {
    let bd = Infinity;
    const pt = turf.point(ll(o));
    for (const f of fc.features) {
      const d = turf.pointToLineDistance(pt, f, { units: 'meters' });
      if (d < bd) bd = d;
    }
    return bd;
  }
  // Area closer than r to the coast, contoured from a precomputed 100 m distance grid
  // (buffering the real coastline is far too slow on a phone).
  let gridPts = null;
  function coastNear(grid, r) {
    if (!gridPts) {
      const bin = atob(grid.b64), u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const vals = new Uint16Array(u8.buffer);
      const pts = [];
      for (let j = 0; j < grid.ny; j++) for (let i = 0; i < grid.nx; i++)
        pts.push(turf.point([grid.x0 + i * grid.dLon, grid.y0 + j * grid.dLat], { v: vals[j * grid.nx + i] }));
      gridPts = turf.featureCollection(pts);
    }
    const bands = turf.isobands(gridPts, [0, r], { zProperty: 'v' });
    const f = bands.features[0];
    if (!f || !f.geometry.coordinates.length) return null;
    // isobands can emit rings in any order; rebuild as a clean polygon set
    return cleanPoly(f);
  }
  function cleanPoly(f) {
    try { return turf.union(turf.featureCollection([f, f])) || f; } catch (e) { return f; }
  }

  function area(f) { return f ? turf.area(f) : 0; }
  function contains(f, p) { return !!f && turf.booleanPointInPolygon(turf.point(ll(p)), f); }
  function hits(f, c, r) { return !!f && turf.booleanIntersects(f, circle(c, r, 16)); }

  return { dist, circle, union, intersect, diff, nearest, regionBox, cellOf, halfPlane, distToLines, coastNear, area, contains, hits };
})();
