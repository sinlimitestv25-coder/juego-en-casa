import {
  Scene, PerspectiveCamera, WebGLRenderer, Color, Fog, BufferGeometry, BufferAttribute,
  Mesh, MeshBasicMaterial, LineSegments, LineBasicMaterial, EdgesGeometry, BoxGeometry, Group,
} from 'three';

/* ---------- Config ---------- */
const CS = 16;            // tamaño de chunk
const CX = 8, CZ = 8;     // chunks en X y Z
const W = CS * CX, D = CS * CZ, H = 48;
const EYE = 1.62, PH = 1.8, PW = 0.3; // altura ojos, altura jugador, medio ancho
const REACH = 6;

/* ---------- Bloques ---------- */
// id: { top, side, bottom } (hex)
const BLOCKS = {
  1: { name: 'Pasto', top: 0x62b043, side: 0x7d9a45, bottom: 0x8a5a35 },
  2: { name: 'Tierra', top: 0x8a5a35, side: 0x8a5a35, bottom: 0x8a5a35 },
  3: { name: 'Piedra', top: 0x8a8d91, side: 0x8a8d91, bottom: 0x8a8d91 },
  4: { name: 'Arena', top: 0xe3d79a, side: 0xe3d79a, bottom: 0xe3d79a },
  5: { name: 'Madera', top: 0xb08a55, side: 0x6b4a2b, bottom: 0xb08a55 },
  6: { name: 'Hojas', top: 0x3f8a2f, side: 0x3f8a2f, bottom: 0x3f8a2f },
  7: { name: 'Tablones', top: 0xc69a5b, side: 0xc69a5b, bottom: 0xc69a5b },
  8: { name: 'Ladrillo', top: 0xa4483a, side: 0xa4483a, bottom: 0xa4483a },
  9: { name: 'Blanco', top: 0xf1f1f1, side: 0xf1f1f1, bottom: 0xf1f1f1 },
};
const HOTBAR = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const _c = new Color();
for (const id in BLOCKS) {
  const b = BLOCKS[id];
  b.rgb = ['top', 'side', 'bottom'].map((k) => { _c.set(b[k]); return [_c.r, _c.g, _c.b]; });
}

/* ---------- Ruido ---------- */
function hash(x, z, s = 0) {
  let h = (Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function smooth(t) { return t * t * (3 - 2 * t); }
function vnoise(x, z, s) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = smooth(x - xi), zf = smooth(z - zi);
  const a = hash(xi, zi, s), b = hash(xi + 1, zi, s), c = hash(xi, zi + 1, s), d = hash(xi + 1, zi + 1, s);
  return (a + (b - a) * xf) + ((c + (d - c) * xf) - (a + (b - a) * xf)) * zf;
}
function fbm(x, z, s) {
  let v = 0, amp = 0.5, f = 1, tot = 0;
  for (let i = 0; i < 4; i++) { v += vnoise(x * f, z * f, s + i * 17) * amp; tot += amp; amp *= 0.5; f *= 2; }
  return v / tot;
}

/* ---------- Mundo ---------- */
const blocks = new Uint8Array(W * H * D);
const idx = (x, y, z) => (y * D + z) * W + x;
function get(x, y, z) {
  if (y < 0) return 3;
  if (y >= H) return 0;
  if (x < 0 || z < 0 || x >= W || z >= D) return 3; // paredes del mundo
  return blocks[idx(x, y, z)];
}
function set(x, y, z, v) {
  if (x < 0 || z < 0 || y < 0 || x >= W || z >= D || y >= H) return;
  blocks[idx(x, y, z)] = v;
}
const heights = new Int16Array(W * D);

function generate() {
  for (let x = 0; x < W; x++) {
    for (let z = 0; z < D; z++) {
      const n = fbm(x / 40, z / 40, 1);
      const r = fbm(x / 14, z / 14, 7);
      let h = Math.round(13 + (n - 0.5) * 30 + (r - 0.5) * 6);
      h = Math.max(4, Math.min(H - 10, h));
      heights[z * W + x] = h;
      for (let y = 0; y <= h; y++) {
        let b;
        if (y === h) b = h <= 11 ? 4 : 1;
        else if (y >= h - 3) b = h <= 11 ? 4 : 2;
        else b = 3;
        set(x, y, z, b);
      }
    }
  }
  // árboles
  for (let x = 4; x < W - 4; x++) {
    for (let z = 4; z < D - 4; z++) {
      const h = heights[z * W + x];
      if (h <= 12 || hash(x, z, 99) > 0.012) continue;
      const th = 4 + Math.floor(hash(x, z, 5) * 2);
      for (let y = 1; y <= th; y++) set(x, h + y, z, 5);
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = th - 1; dy <= th + 2; dy++) {
        const dist = Math.abs(dx) + Math.abs(dz) + Math.max(0, dy - th) * 1.5;
        if (dist > 3.2) continue;
        if (get(x + dx, h + dy, z + dz) === 0) set(x + dx, h + dy, z + dz, 6);
      }
    }
  }
}

/* ---------- Mallado de chunks (caras visibles + oclusión ambiental) ---------- */
const SHADE = [0.82, 0.82, 1.0, 0.5, 0.68, 0.68]; // por eje normal: +x/-x, +y/-y, +z/-z
const AO = [0.55, 0.72, 0.87, 1.0];
const solid = (x, y, z) => get(x, y, z) !== 0;

function buildChunk(cx, cz) {
  const pos = [], col = [], ind = [];
  const x0 = cx * CS, z0 = cz * CS;
  const p = [0, 0, 0], q = [0, 0, 0];
  for (let y = 0; y < H; y++) for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
    const x = x0 + lx, z = z0 + lz;
    const b = blocks[idx(x, y, z)];
    if (!b) continue;
    const def = BLOCKS[b];
    const jit = 0.94 + hash(x * 3 + y, z * 7 + y * 5, 3) * 0.12;
    for (let a = 0; a < 3; a++) for (let s = -1; s <= 1; s += 2) {
      const nb = [x, y, z]; nb[a] += s;
      if (solid(nb[0], nb[1], nb[2])) continue;
      const u = (a + 1) % 3, v = (a + 2) % 3;
      const kind = a === 1 ? (s > 0 ? 0 : 2) : 1;
      const rgb = def.rgb[kind];
      const shade = SHADE[a * 2 + (s > 0 ? 0 : 1)] * jit;
      const base = pos.length / 3;
      const ao = [];
      for (let i = 0; i < 4; i++) {
        const cu = (i === 1 || i === 2) ? 1 : 0, cv = (i >= 2) ? 1 : 0;
        p[0] = x; p[1] = y; p[2] = z;
        p[a] += s > 0 ? 1 : 0; p[u] += cu; p[v] += cv;
        pos.push(p[0], p[1], p[2]);
        const su = cu ? 1 : -1, sv = cv ? 1 : -1;
        q[0] = nb[0]; q[1] = nb[1]; q[2] = nb[2];
        q[u] += su; const s1 = solid(q[0], q[1], q[2]) ? 1 : 0; q[u] -= su;
        q[v] += sv; const s2 = solid(q[0], q[1], q[2]) ? 1 : 0; q[v] -= sv;
        q[u] += su; q[v] += sv; const s3 = solid(q[0], q[1], q[2]) ? 1 : 0;
        const o = (s1 && s2) ? 0 : 3 - (s1 + s2 + s3);
        ao.push(o);
        const m = shade * AO[o];
        col.push(rgb[0] * m, rgb[1] * m, rgb[2] * m);
      }
      const flip = ao[0] + ao[2] > ao[1] + ao[3];
      if (s > 0) {
        if (!flip) ind.push(base, base + 1, base + 2, base, base + 2, base + 3);
        else ind.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
      } else {
        if (!flip) ind.push(base, base + 2, base + 1, base, base + 3, base + 2);
        else ind.push(base + 1, base + 3, base + 2, base + 1, base, base + 3);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.setIndex(new BufferAttribute(new Uint32Array(ind), 1));
  g.computeBoundingSphere();
  return g;
}

/* ---------- Escena ---------- */
const canvas = document.getElementById('c');
const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.autoClear = false;
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const SKY = 0x9ccfff;
const scene = new Scene();
scene.background = new Color(SKY);
scene.fog = new Fog(SKY, 50, 120);
const camera = new PerspectiveCamera(72, 1, 0.05, 300);
camera.rotation.order = 'YXZ';
const mat = new MeshBasicMaterial({ vertexColors: true });

const chunkMeshes = new Map();
function rebuild(cx, cz) {
  if (cx < 0 || cz < 0 || cx >= CX || cz >= CZ) return;
  const key = cx + ',' + cz;
  const old = chunkMeshes.get(key);
  const g = buildChunk(cx, cz);
  if (old) { old.geometry.dispose(); old.geometry = g; return; }
  const m = new Mesh(g, mat);
  scene.add(m);
  chunkMeshes.set(key, m);
}

/* ---------- Jugador (modelo en tercera persona) ---------- */
const model = new Group();
function part(w, h, d, color, x, y, z, pivotTop = false) {
  const geo = new BoxGeometry(w, h, d);
  if (pivotTop) geo.translate(0, -h / 2, 0);
  const m = new Mesh(geo, new MeshBasicMaterial({ color }));
  m.position.set(x, y, z);
  model.add(m);
  return m;
}
const head = part(0.5, 0.5, 0.5, 0xf0c39a, 0, 1.55, 0);
part(0.5, 0.14, 0.52, 0x5a3a1e, 0, 1.78, 0.0);                // pelo
part(0.08, 0.08, 0.02, 0x222222, -0.12, 1.58, -0.255);          // ojos
part(0.08, 0.08, 0.02, 0x222222, 0.12, 1.58, -0.255);
part(0.5, 0.7, 0.28, 0x3b82c4, 0, 0.95, 0);                   // torso
const armL = part(0.2, 0.7, 0.22, 0x3b82c4, -0.36, 1.3, 0, true);
const armR = part(0.2, 0.7, 0.22, 0x3b82c4, 0.36, 1.3, 0, true);
function makeAxe() {
  const g = new Group();
  const handle = new Mesh(new BoxGeometry(0.07, 0.62, 0.07), new MeshBasicMaterial({ color: 0x7a5230 }));
  handle.position.y = 0.2;
  const blade = new Mesh(new BoxGeometry(0.06, 0.24, 0.34), new MeshBasicMaterial({ color: 0xb9c0c8 }));
  blade.position.set(0, 0.42, -0.14);
  const edge = new Mesh(new BoxGeometry(0.04, 0.3, 0.06), new MeshBasicMaterial({ color: 0xe9eef3 }));
  edge.position.set(0, 0.42, -0.33);
  g.add(handle, blade, edge);
  return g;
}
let axe3, handAxe;
{
  axe3 = makeAxe();
  axe3.scale.setScalar(0.9);
  axe3.position.set(0, -0.72, -0.12);
  axe3.rotation.x = -1.2;
  armR.add(axe3);
}

/* ---------- Mano en primera persona (se dibuja encima de todo) ---------- */
const handScene = new Scene();
const handCam = new PerspectiveCamera(60, 1, 0.05, 10);
const hand = new Group();
{
  const sleeve = new Mesh(new BoxGeometry(0.17, 0.17, 0.5), new MeshBasicMaterial({ color: 0x3b82c4 }));
  sleeve.position.set(0, 0, -0.25);
  const skin = new Mesh(new BoxGeometry(0.17, 0.17, 0.2), new MeshBasicMaterial({ color: 0xf0c39a }));
  skin.position.set(0, 0, -0.6);
  handAxe = makeAxe();
  handAxe.position.set(0, 0.03, -0.62);
  handAxe.rotation.set(0.2, 0, 0);
  hand.add(sleeve, skin, handAxe);
}
hand.scale.setScalar(0.72);
handScene.add(hand);
let swing = 0, bobT = 0;
function startSwing() { if (swing === 0) swing = 0.0001; }

/* ---------- Grietas al romper ---------- */
const crack = new Mesh(new BoxGeometry(1.012, 1.012, 1.012), new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false }));
crack.visible = false;
scene.add(crack);
const legL = part(0.24, 0.6, 0.26, 0x2d3a8c, -0.13, 0.6, 0, true);
const legR = part(0.24, 0.6, 0.26, 0x2d3a8c, 0.13, 0.6, 0, true);
model.visible = false;
scene.add(model);

/* ---------- Resaltado del bloque apuntado ---------- */
const hl = new LineSegments(new EdgesGeometry(new BoxGeometry(1.005, 1.005, 1.005)), new LineBasicMaterial({ color: 0x000000 }));
hl.visible = false;
scene.add(hl);

/* ---------- Estado ---------- */
const P = { x: W / 2 + 0.5, y: 0, z: D / 2 + 0.5, vx: 0, vy: 0, vz: 0, ground: false, fly: false };
let yaw = 0, pitch = -0.1, third = false, sel = 0;
const keys = {};
let locked = false, fallback = false;

function collides(px, py, pz) {
  const x0 = Math.floor(px - PW), x1 = Math.floor(px + PW);
  const y0 = Math.floor(py), y1 = Math.floor(py + PH);
  const z0 = Math.floor(pz - PW), z1 = Math.floor(pz + PW);
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (solid(x, y, z)) return true;
  return false;
}

function physics(dt) {
  const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
  const r = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  const sy = Math.sin(yaw), cy = Math.cos(yaw);
  let mx = -sy * f + cy * r, mz = -cy * f - sy * r;
  const len = Math.hypot(mx, mz);
  if (len > 0) { mx /= len; mz /= len; }
  const sprint = keys.ControlLeft || keys.ControlRight;
  const speed = (P.fly ? 11 : 4.5) * (sprint ? 1.6 : 1);
  P.vx = mx * speed; P.vz = mz * speed;
  if (P.fly) {
    P.vy = ((keys.Space ? 1 : 0) - (keys.ShiftLeft || keys.ShiftRight ? 1 : 0)) * 9;
  } else {
    P.vy = Math.max(P.vy - 28 * dt, -30);
    if (P.ground && keys.Space) { P.vy = 8.6; P.ground = false; }
  }
  // X
  let nx = P.x + P.vx * dt;
  if (collides(nx, P.y, P.z)) nx = P.vx > 0 ? Math.floor(nx + PW) - PW - 0.001 : Math.floor(nx - PW) + 1 + PW + 0.001;
  P.x = nx;
  // Z
  let nz = P.z + P.vz * dt;
  if (collides(P.x, P.y, nz)) nz = P.vz > 0 ? Math.floor(nz + PW) - PW - 0.001 : Math.floor(nz - PW) + 1 + PW + 0.001;
  P.z = nz;
  // Y
  let ny = P.y + P.vy * dt;
  P.ground = false;
  if (collides(P.x, ny, P.z)) {
    if (P.vy < 0) { ny = Math.floor(ny) + 1; P.ground = true; }
    else ny = Math.floor(ny + PH) - PH - 0.001;
    P.vy = 0;
  }
  P.y = ny;
  return len > 0;
}

/* ---------- Raycast de bloques (DDA) ---------- */
function lookDir() {
  const cp = Math.cos(pitch);
  return [-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp];
}
function raycast(o, d, max) {
  let x = Math.floor(o[0]), y = Math.floor(o[1]), z = Math.floor(o[2]);
  const step = d.map((v) => (v > 0 ? 1 : -1));
  const tDelta = d.map((v) => (v === 0 ? Infinity : Math.abs(1 / v)));
  const cell = [x, y, z];
  const tMax = [0, 1, 2].map((i) => {
    if (d[i] === 0) return Infinity;
    const b = step[i] > 0 ? cell[i] + 1 - o[i] : o[i] - cell[i];
    return b * tDelta[i];
  });
  let t = 0, face = [0, 0, 0];
  while (t <= max) {
    if (get(cell[0], cell[1], cell[2])) return { pos: cell.slice(), prev: [cell[0] + face[0], cell[1] + face[1], cell[2] + face[2]] };
    let a = 0;
    if (tMax[1] < tMax[a]) a = 1;
    if (tMax[2] < tMax[a]) a = 2;
    t = tMax[a];
    cell[a] += step[a];
    tMax[a] += tDelta[a];
    face = [0, 0, 0]; face[a] = -step[a];
  }
  return null;
}

function touchChunks(x, z) {
  const cx = Math.floor(x / CS), cz = Math.floor(z / CS);
  rebuild(cx, cz);
  const lx = x - cx * CS, lz = z - cz * CS;
  if (lx === 0) rebuild(cx - 1, cz);
  if (lx === CS - 1) rebuild(cx + 1, cz);
  if (lz === 0) rebuild(cx, cz - 1);
  if (lz === CS - 1) rebuild(cx, cz + 1);
}

let target = null;

// Inventario: empieza vacío, se llena al romper bloques
const inv = {};
for (const id of HOTBAR) inv[id] = 0;
// Segundos para romper cada bloque (con la mano / el hacha)
// Segundos con la mano sola. La madera cuesta mucho: conviene fabricar el hacha.
const HARD = { 1: 0.7, 2: 0.6, 3: 1.8, 4: 0.5, 5: 6.0, 6: 0.8, 7: 2.0, 8: 1.6, 9: 0.6 };
// Segundos con el hacha (solo cambia madera, hojas y tablones)
const AXE_T = { 5: 1.2, 6: 0.25, 7: 0.6 };
const items = { palo: 0 };
let hasAxe = false;
const breakTime = (id) => (hasAxe && AXE_T[id]) || HARD[id];

function breakBlock() {
  if (!target) return false;
  const [x, y, z] = target.pos;
  if (y === 0) return false;
  const id = get(x, y, z);
  set(x, y, z, 0);
  touchChunks(x, z);
  if (inv[id] !== undefined) { inv[id]++; updateHotbar(); }
  return true;
}
function placeBlock() {
  if (!target) return;
  const [x, y, z] = target.prev;
  const id = HOTBAR[sel];
  if (inv[id] <= 0) { flashEmpty(); return; }
  if (y < 0 || y >= H || get(x, y, z)) return;
  set(x, y, z, id);
  if (collides(P.x, P.y, P.z)) { set(x, y, z, 0); return; } // no encerrarse
  inv[id]--;
  updateHotbar();
  touchChunks(x, z);
  startSwing();
}

/* ---------- UI ---------- */
const hotbarEl = document.getElementById('hotbar');
const slots = HOTBAR.map((id, i) => {
  const s = document.createElement('div');
  s.className = 'slot';
  const sw = document.createElement('div');
  sw.className = 'sw';
  const t = '#' + BLOCKS[id].top.toString(16).padStart(6, '0');
  const sd = '#' + BLOCKS[id].side.toString(16).padStart(6, '0');
  sw.style.background = `linear-gradient(${t} 0 35%, ${sd} 35% 100%)`;
  const n = document.createElement('span');
  n.textContent = i + 1;
  const cnt = document.createElement('b');
  cnt.className = 'cnt';
  s.append(sw, n, cnt);
  s.addEventListener('mousedown', (e) => { e.stopPropagation(); selectSlot(i); });
  hotbarEl.appendChild(s);
  return s;
});
const nameEl = document.getElementById('bname');
function updateHotbar() {
  slots.forEach((s, j) => {
    const c = inv[HOTBAR[j]];
    s.querySelector('.cnt').textContent = c > 0 ? c : '';
    s.classList.toggle('empty', c <= 0);
  });
  nameEl.textContent = BLOCKS[HOTBAR[sel]].name + ' × ' + inv[HOTBAR[sel]];
}
function selectSlot(i) {
  sel = (i + HOTBAR.length) % HOTBAR.length;
  slots.forEach((s, j) => s.classList.toggle('on', j === sel));
  updateHotbar();
}
function flashEmpty() {
  nameEl.textContent = 'No tienes ' + BLOCKS[HOTBAR[sel]].name + ': rompe uno para juntar';
  clearTimeout(flashEmpty.t);
  flashEmpty.t = setTimeout(updateHotbar, 1600);
}
selectSlot(0);
const itemsEl = document.getElementById('items');
function updateItems() {
  const parts = [];
  if (items.palo > 0) parts.push('Palos: ' + items.palo);
  parts.push(hasAxe ? 'Hacha \u2714' : 'Sin hacha (mano)');
  itemsEl.textContent = parts.join(' \u00b7 ');
  handAxe.visible = hasAxe;
  axe3.visible = hasAxe;
}
updateItems();

const RECIPES = [
  { id: 'palos', name: 'Palos \u00d74', needs: [['madera', 2]], give: () => { items.palo += 4; }, done: () => false },
  { id: 'hacha', name: 'Hacha', needs: [['palo', 2], ['piedra', 3]], give: () => { hasAxe = true; }, done: () => hasAxe },
];
const have = (k) => (k === 'madera' ? inv[5] : k === 'piedra' ? inv[3] : items.palo);
const take = (k, n) => { if (k === 'madera') inv[5] -= n; else if (k === 'piedra') inv[3] -= n; else items.palo -= n; };
const LABEL = { madera: 'Madera', piedra: 'Piedra', palo: 'Palos' };
const craftEl = document.getElementById('craft');
const craftList = document.getElementById('craftlist');
function renderCraft() {
  craftList.innerHTML = '';
  for (const r of RECIPES) {
    const row = document.createElement('div');
    row.className = 'rec';
    const ok = r.needs.every(([k, n]) => have(k) >= n);
    const txt = document.createElement('div');
    txt.innerHTML = '<b>' + r.name + '</b><br>' + r.needs.map(([k, n]) =>
      '<span class="' + (have(k) >= n ? 'y' : 'n') + '">' + LABEL[k] + ' ' + have(k) + '/' + n + '</span>').join(' + ');
    const btn = document.createElement('button');
    const done = r.done();
    btn.textContent = done ? 'Ya la tienes' : 'Fabricar';
    btn.disabled = done || !ok;
    btn.addEventListener('click', () => {
      if (!r.needs.every(([k, n]) => have(k) >= n) || r.done()) return;
      r.needs.forEach(([k, n]) => take(k, n));
      r.give();
      updateHotbar(); updateItems(); renderCraft();
    });
    row.append(txt, btn);
    craftList.appendChild(row);
  }
}
let menuOpen = false;
function setMenu(v) {
  menuOpen = v;
  craftEl.style.display = v ? 'flex' : 'none';
  if (v) {
    mining = false;
    for (const k in keys) keys[k] = false;
    renderCraft();
    if (document.pointerLockElement) document.exitPointerLock();
  } else if (!fallback) {
    lockPointer();
  }
}
document.getElementById('craftclose').addEventListener('click', () => setMenu(false));
const mineBar = document.getElementById('mine');
const mineFill = mineBar.firstElementChild;
const overlay = document.getElementById('overlay');
const modeEl = document.getElementById('mode');
function setThird(v) {
  third = v;
  modeEl.textContent = third ? 'Tercera persona' : 'Primera persona';
}
setThird(false);

function lockPointer() {
  try {
    const r = canvas.requestPointerLock();
    if (r && r.catch) r.catch(() => enterFallback());
  } catch (e) { enterFallback(); }
}
function enterFallback() {
  fallback = true;
  overlay.style.display = 'none';
  document.getElementById('fb').style.display = 'block';
}
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (locked) { fallback = false; document.getElementById('fb').style.display = 'none'; }
  overlay.style.display = (locked || fallback || menuOpen) ? 'none' : 'flex';
});
document.addEventListener('pointerlockerror', enterFallback);
overlay.addEventListener('click', lockPointer);
const active = () => (locked || fallback) && !menuOpen;

document.addEventListener('mousemove', (e) => {
  if (!locked) return;
  yaw -= e.movementX * 0.0022;
  pitch -= e.movementY * 0.0022;
  pitch = Math.max(-1.55, Math.min(1.55, pitch));
});
let mining = false;
canvas.addEventListener('mousedown', (e) => {
  if (!active()) return;
  if (e.button === 0) { mining = true; startSwing(); }
  else if (e.button === 2) placeBlock();
});
addEventListener('mouseup', (e) => { if (e.button === 0) mining = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('wheel', (e) => { if (active()) selectSlot(sel + (e.deltaY > 0 ? 1 : -1)); }, { passive: true });
addEventListener('keydown', (e) => {
  if (['Space', 'F5', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'F5' || e.code === 'KeyV') setThird(!third);
  if (e.code === 'KeyC' && (locked || fallback || menuOpen)) { setMenu(!menuOpen); return; }
  if (menuOpen) return;
  if (e.code === 'KeyF') { P.fly = !P.fly; P.vy = 0; }
  if (e.code >= 'Digit1' && e.code <= 'Digit9') selectSlot(+e.code.slice(5) - 1);
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mining = false; });

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  handCam.aspect = camera.aspect;
  handCam.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

/* ---------- Arranque ---------- */
generate();
for (let cx = 0; cx < CX; cx++) for (let cz = 0; cz < CZ; cz++) rebuild(cx, cz);
{
  const sx = Math.floor(P.x), sz = Math.floor(P.z);
  let y = H - 1;
  while (y > 0 && !get(sx, y, sz)) y--;
  P.y = y + 1.01;
}

/* ---------- Bucle ---------- */
let mineKey = null, mineT = 0;
let last = performance.now(), walkT = 0, fpsAcc = 0, fpsN = 0;
const fpsEl = document.getElementById('fps');
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 0.5) { fpsEl.textContent = Math.round(fpsN / fpsAcc) + ' FPS'; fpsAcc = 0; fpsN = 0; }

  if (fallback) {
    if (keys.ArrowLeft) yaw += 2 * dt;
    if (keys.ArrowRight) yaw -= 2 * dt;
    if (keys.ArrowUp) pitch = Math.min(1.55, pitch + 1.6 * dt);
    if (keys.ArrowDown) pitch = Math.max(-1.55, pitch - 1.6 * dt);
  }
  let moving = false;
  const n = Math.max(1, Math.ceil(dt / 0.016));
  for (let i = 0; i < n; i++) moving = physics(dt / n);

  // Cámara
  const eye = [P.x, P.y + EYE, P.z];
  const d = lookDir();
  let cam = eye;
  if (third) {
    let dist = 4.2;
    for (let t = 0.3; t <= 4.2; t += 0.1) {
      if (solid(Math.floor(eye[0] - d[0] * t), Math.floor(eye[1] - d[1] * t), Math.floor(eye[2] - d[2] * t))) { dist = Math.max(0.3, t - 0.25); break; }
    }
    cam = [eye[0] - d[0] * dist, eye[1] - d[1] * dist, eye[2] - d[2] * dist];
  }
  camera.position.set(cam[0], cam[1], cam[2]);
  camera.rotation.set(pitch, yaw, 0);

  // Modelo
  model.visible = third;
  if (third) {
    model.position.set(P.x, P.y, P.z);
    model.rotation.y = yaw;
    head.rotation.x = pitch * 0.6;
    if (moving && P.ground) walkT += dt * 9; else walkT *= 0.85;
    const sw = Math.sin(walkT) * 0.8;
    legL.rotation.x = sw; legR.rotation.x = -sw;
    armL.rotation.x = -sw; armR.rotation.x = sw - Math.sin(swing * Math.PI) * 1.6;
  }

  // Bloque apuntado
  target = active() ? raycast(eye, d, REACH) : null;
  hl.visible = !!target;
  if (target) hl.position.set(target.pos[0] + 0.5, target.pos[1] + 0.5, target.pos[2] + 0.5);

  // Romper manteniendo el clic
  let progress = 0;
  if (mining && target && target.pos[1] > 0) {
    const key = target.pos.join(',');
    if (key !== mineKey) { mineKey = key; mineT = 0; }
    const id = get(target.pos[0], target.pos[1], target.pos[2]);
    mineT += dt;
    progress = Math.min(1, mineT / breakTime(id));
    if (progress >= 1) { breakBlock(); mineKey = null; mineT = 0; progress = 0; }
  } else { mineKey = null; mineT = 0; }
  crack.visible = progress > 0;
  if (progress > 0) {
    crack.position.set(target.pos[0] + 0.5, target.pos[1] + 0.5, target.pos[2] + 0.5);
    crack.material.opacity = 0.08 + progress * 0.5;
  }
  mineBar.style.display = progress > 0 ? 'block' : 'none';
  mineFill.style.width = (progress * 100) + '%';

  // Animación del golpe (mientras se mantiene, se repite)
  if (swing > 0) {
    swing += dt / 0.36;
    if (swing >= 1) swing = mining ? 0.0001 : 0;
  }
  if (moving && P.ground) bobT += dt * 8;
  const sv = Math.sin(swing * Math.PI);
  hand.position.set(0.5 + Math.sin(bobT * 0.5) * 0.012 - sv * 0.05, -0.43 + Math.abs(Math.sin(bobT * 0.5)) * 0.02 - sv * 0.06, -0.3 - sv * 0.12);
  hand.rotation.set(-0.15 - sv * 1.05, 0.12 + sv * 0.25, -0.1 + sv * 0.15);

  renderer.clear();
  renderer.render(scene, camera);
  if (!third) {
    renderer.clearDepth();
    renderer.render(handScene, handCam);
  }
}
requestAnimationFrame(frame);

// Útil para pruebas
window.__game = { P, items, get hasAxe() { return hasAxe; }, breakTime, get yaw() { return yaw; }, set yaw(v) { yaw = v; }, set pitch(v) { pitch = v; }, setThird, keys, get target() { return target; }, enterFallback, breakBlock, placeBlock, get: get, inv, setSel: (i) => selectSlot(i) };
