// Builds the Extras page world map (assets/img/world-map.svg) and the map dots
// (_data/interview_spots.json) from tools/places.json and _data/interviews.yml.
// Run from the repo root: node tools/make-map.mjs  (needs d3-geo, topojson-client, world-atlas)
import fs from 'fs';
import {createRequire} from 'module';
const require = createRequire(process.env.MAPGEN_MODULES ? process.env.MAPGEN_MODULES + '/' : import.meta.url);
const {geoNaturalEarth1, geoPath} = require('d3-geo');
const {feature} = require('topojson-client');
const world = require('world-atlas/land-110m.json');
const W = 1000, H = 470, MERGE_PX = 0;
const land = feature(world, world.objects.land);
land.features.forEach(f => {
  if (f.geometry.type === 'MultiPolygon')
    f.geometry.coordinates = f.geometry.coordinates.filter(p => p[0].some(([, lat]) => lat > -58));
});
const proj = geoNaturalEarth1().rotate([-10, 0]).fitExtent([[0, 0], [W, H]], {type: 'Sphere'});
// crop Antarctica: re-fit to lat > -58 extent
proj.fitExtent([[4, 4], [W - 4, H - 4]], land);
const path = geoPath(proj);
const d = path(land);
fs.writeFileSync('assets/img/world-map.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><path fill="#2a2a27" d="${d}"/></svg>\n`);
const places = JSON.parse(fs.readFileSync('tools/places.json', 'utf8'));
const yml = fs.readFileSync('_data/interviews.yml', 'utf8');
const rows = [...yml.matchAll(/- file: "([^"]+)"[\s\S]*?location: "([^"]*)"/g)].map(m => ({file: m[1], loc: m[2]}));
const byLoc = {};
for (const r of rows) {
  if (!places[r.loc]) throw new Error('No coordinates for ' + r.loc);
  (byLoc[r.loc] ||= []).push(r.file);
}
let spots = Object.entries(byLoc).map(([loc, files]) => {
  const [lat, lng] = places[loc]; const [x, y] = proj([lng, lat]);
  return {x, y, places: [{name: loc, count: files.length}], files};
});
// nudge dots apart so each one can be clicked (MIN_PX apart, in map units)
const MIN_PX = 11;
for (let k = 0; k < 200; k++) {
  let moved = false;
  for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) {
    const a = spots[i], b = spots[j];
    let dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
    if (dist < MIN_PX) {
      if (dist === 0) { dx = 1; dy = 0; dist = 1; }
      const push = (MIN_PX - dist) / 2 + 0.01;
      a.x -= dx / dist * push; a.y -= dy / dist * push;
      b.x += dx / dist * push; b.y += dy / dist * push; moved = true;
    }
  }
  if (!moved) break;
}
// merge dots that would overlap
let merged = true;
while (merged) {
  merged = false;
  outer: for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) {
    const a = spots[i], b = spots[j];
    if (Math.hypot(a.x - b.x, a.y - b.y) < MERGE_PX) {
      const na = a.files.length, nb = b.files.length;
      spots[i] = {x: (a.x * na + b.x * nb) / (na + nb), y: (a.y * na + b.y * nb) / (na + nb),
        places: [...a.places, ...b.places].sort((p, q) => q.count - p.count), files: [...a.files, ...b.files]};
      spots.splice(j, 1); merged = true; break outer;
    }
  }
}
spots = spots.map(s => ({x: +(s.x / W * 100).toFixed(2), y: +(s.y / H * 100).toFixed(2), count: s.files.length,
  label: s.places.map(p => p.count > 1 ? `${p.name} (${p.count})` : p.name).join(' · '), files: s.files}));
fs.writeFileSync('_data/interview_spots.json', JSON.stringify(spots, null, 1) + '\n');
console.log(rows.length, 'photos,', Object.keys(byLoc).length, 'places,', spots.length, 'dots');
spots.filter(s => s.label.includes(',') && s.label.split('), ').length > 1 || s.label.split(', ').length > 2).forEach(s => console.log(' merged:', s.label));
