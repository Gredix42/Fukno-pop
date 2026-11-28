// Fukno POP · Montador STL
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { zipSync } from './vendor/fflate.js';
import { CATS, OTHER, categoryOf, genderOf, BODY_SLOTS, BODIES } from './categorias.js';
import { fingerprint, sameShape } from './huella.js';

const $ = (s) => document.querySelector(s);
const API = './api/figuras';
const FUNKO_ORIGIN = /^https:\/\/([a-z0-9-]+\.)*funko\.com$/i;

const SIZES = [
  { name: 'Mini', mm: 50, hint: '2,5–5 cm' },
  { name: 'Estándar', mm: 100, hint: '10–12 cm' },
  { name: 'Super', mm: 180, hint: '15–22 cm' },
  { name: 'Jumbo', mm: 250, hint: '25 cm' },
  { name: 'Mega', mm: 450, hint: '45–46 cm' },
];
const NAMES = {
  POPHead: 'Cabeza', POPHair: 'Pelo', POPGlasses: 'Gafas', POPBeard: 'Barba', POPTorso: 'Parte de arriba',
  POPLegs: 'Parte de abajo', POPAccessory1: 'Accesorio 1', POPAccessory2: 'Accesorio 2', POPAccessory3: 'Accesorio 3',
  POPGrey: 'Cuerpo base', PopHairAddon: 'Complemento de pelo',
  POPPetPreview: 'Mascota 1', POPPetPreviewSecondary: 'Mascota 2', POPPet1: 'Mascota 1', POPPet2: 'Mascota 2',
  POPAttachPackPreview: 'Pack 1', POPAttachPackPreviewSecondary: 'Pack 2',
};
const ORDER = ['POPHead', 'POPHair', 'POPGlasses', 'POPBeard', 'POPTorso', 'POPLegs', 'POPAccessory1', 'POPAccessory2', 'POPAccessory3',
  'POPPetPreview', 'POPPetPreviewSecondary', 'POPAttachPackPreview', 'POPAttachPackPreviewSecondary'];
const PALETTE = ['#e8b796', '#2f2f35', '#5b8def', '#4dd0e1', '#3fb950', '#f0883e', '#a371f7', '#d29922', '#58a6ff', '#ff7b72', '#7ee787', '#c9d1d9'];

// ---------------------------------------------------------------- escena
const canvas = $('#view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d1117');
const camera = new THREE.PerspectiveCamera(35, 1, 0.0005, 100);
camera.position.set(0.25, 0.15, 0.35);
const orbit = new OrbitControls(camera, canvas);
orbit.enableDamping = true;
// Ratón como en Tinkercad: clic derecho gira, clic central (o Mayús + derecho) desplaza, rueda acerca.
// El clic izquierdo queda para seleccionar piezas.
orbit.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
scene.add(new THREE.HemisphereLight('#ffffff', '#30363d', 1.6));
const sun = new THREE.DirectionalLight('#ffffff', 2.2);
sun.position.set(1, 2, 1.5);
scene.add(sun);
const grid = new THREE.GridHelper(0.4, 40, '#30363d', '#1c2129');
scene.add(grid);
const figure = new THREE.Group(); // hijos = huecos (slots); cada hueco tiene una o varias variantes
scene.add(figure);

const gizmo = new TransformControls(camera, canvas);
gizmo.addEventListener('dragging-changed', (e) => { orbit.enabled = !e.value; });
gizmo.addEventListener('objectChange', () => updateInfo());
scene.add(gizmo.getHelper());

function resize() {
  const { clientWidth: w, clientHeight: h } = canvas.parentElement;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas.parentElement);
renderer.autoClear = false;
renderer.setAnimationLoop(() => {
  tweenCamera();
  orbit.update();
  renderer.setScissorTest(false);
  renderer.clear();
  renderer.render(scene, camera);
  renderViewCube();
});

// ---------------------------------------------------------------- ejes y cubo de vista (como en Bambu Studio)
// Ejes de impresión: X (rojo) = +x de la escena, Y (verde) = −z, Z (azul) = +y (la exportación usa Z hacia arriba)
const AXES = [
  { name: 'X', color: '#f85149', dir: new THREE.Vector3(1, 0, 0) },
  { name: 'Y', color: '#3fb950', dir: new THREE.Vector3(0, 0, -1) },
  { name: 'Z', color: '#58a6ff', dir: new THREE.Vector3(0, 1, 0) },
];
function labelSprite(text, color, px = 64) {
  const c = document.createElement('canvas'); c.width = c.height = px;
  const g = c.getContext('2d');
  g.font = `bold ${Math.round(px * 0.62)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = color; g.fillText(text, px / 2, px / 2 + 2);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
  sp.renderOrder = 10;
  return sp;
}
function axesGroup(len, withLabels) {
  const grp = new THREE.Group();
  for (const a of AXES) {
    const arrow = new THREE.ArrowHelper(a.dir, new THREE.Vector3(), len, a.color, len * 0.18, len * 0.09);
    arrow.line.material.depthTest = false; arrow.cone.material.depthTest = false;
    arrow.renderOrder = 9;
    grp.add(arrow);
    if (withLabels) { const l = labelSprite(a.name, a.color); l.position.copy(a.dir).multiplyScalar(len * 1.25); l.scale.setScalar(len * 0.3); grp.add(l); }
  }
  return grp;
}
// Ejes en la esquina delantera izquierda de la rejilla (el "origen de la cama")
const originAxes = axesGroup(0.04, true);
originAxes.visible = false; // se enseñan al encuadrar una figura
scene.add(originAxes);

// Cubo de vista: abajo a la izquierda; clic en una cara para ver la figura desde ahí
const CUBE_PX = 130;
const cubeScene = new THREE.Scene();
const cubeCam = new THREE.OrthographicCamera(-1.45, 1.45, 1.45, -1.45, 0.1, 10);
cubeCam.position.set(0, 0, 4);
cubeScene.add(new THREE.HemisphereLight('#ffffff', '#555555', 2.4));
const FACES = [ // orden de BoxGeometry: +x, −x, +y, −y, +z, −z
  { label: 'Derecha', dir: new THREE.Vector3(1, 0, 0) },
  { label: 'Izquierda', dir: new THREE.Vector3(-1, 0, 0) },
  { label: 'Superior', dir: new THREE.Vector3(0, 1, 0) },
  { label: 'Inferior', dir: new THREE.Vector3(0, -1, 0) },
  { label: 'Frontal', dir: new THREE.Vector3(0, 0, 1) },
  { label: 'Trasera', dir: new THREE.Vector3(0, 0, -1) },
];
function faceTexture(text, hover) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = hover ? '#ff9800' : '#30363d'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#8b949e'; g.lineWidth = 4; g.strokeRect(2, 2, 124, 124);
  g.fillStyle = '#e6edf3'; g.font = "bold 24px system-ui, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const faceMats = FACES.map((f) => new THREE.MeshLambertMaterial({ map: faceTexture(f.label, false) }));
const faceMatsHover = FACES.map((f) => new THREE.MeshLambertMaterial({ map: faceTexture(f.label, true) }));
const viewCube = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 1.5), faceMats.slice());
const cubeAxes = axesGroup(1.1, true);
cubeAxes.position.set(-0.75, -0.75, 0.75);
viewCube.add(cubeAxes);
cubeScene.add(viewCube);
let cubeHover = -1;
const cubeRect = () => { const r = canvas.getBoundingClientRect(); return { x: r.left + 12, y: r.bottom - CUBE_PX - 34, w: CUBE_PX, h: CUBE_PX }; };
function renderViewCube() {
  viewCube.quaternion.copy(camera.quaternion).invert();
  const { clientHeight: h } = canvas.parentElement;
  renderer.setScissorTest(true);
  renderer.setScissor(12, 34, CUBE_PX, CUBE_PX);
  renderer.setViewport(12, 34, CUBE_PX, CUBE_PX);
  renderer.clearDepth();
  renderer.render(cubeScene, cubeCam);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, canvas.parentElement.clientWidth, h);
}
const cubeRay = new THREE.Raycaster();
function cubeFaceAt(e) {
  const r = cubeRect();
  if (e.clientX < r.x || e.clientX > r.x + r.w || e.clientY < r.y || e.clientY > r.y + r.h) return null;
  const ndc = new THREE.Vector2(((e.clientX - r.x) / r.w) * 2 - 1, -((e.clientY - r.y) / r.h) * 2 + 1);
  cubeRay.setFromCamera(ndc, cubeCam);
  const hit = cubeRay.intersectObject(viewCube, false)[0];
  return hit ? hit.face.materialIndex : -1; // -1: dentro del recuadro pero fuera del cubo
}
function setCubeHover(i) {
  if (i === cubeHover) return;
  cubeHover = i;
  viewCube.material = FACES.map((_, k) => (k === i ? faceMatsHover[k] : faceMats[k]));
  canvas.style.cursor = i >= 0 ? 'pointer' : '';
}
let tween = null;
function viewFrom(dir) {
  const dist = camera.position.distanceTo(orbit.target);
  const end = dir.clone();
  if (Math.abs(end.y) > 0.99) end.z += 0.002; // evitar mirar exactamente en vertical
  tween = { from: camera.position.clone().sub(orbit.target).normalize(), to: end.normalize(), dist, t0: performance.now() };
}
function tweenCamera() {
  if (!tween) return;
  const k = Math.min(1, (performance.now() - tween.t0) / 350);
  const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  const d = tween.from.clone().lerp(tween.to, e);
  if (d.lengthSq() < 1e-6) d.set(0, 0, 1); // caras opuestas: pasar por delante
  camera.position.copy(orbit.target).add(d.normalize().multiplyScalar(tween.dist));
  camera.lookAt(orbit.target);
  if (k >= 1) tween = null;
}
// En fase de captura, para que OrbitControls y TransformControls no se queden con el clic del cubo
canvas.addEventListener('pointerdown', (e) => {
  const f = cubeFaceAt(e);
  if (f === null) return;
  e.stopImmediatePropagation(); e.preventDefault();
  if (f >= 0 && e.button === 0) viewFrom(FACES[f].dir);
}, { capture: true });
canvas.addEventListener('pointermove', (e) => { const f = cubeFaceAt(e); setCubeHover(f === null ? -1 : f); });
canvas.addEventListener('pointerleave', () => setCubeHover(-1));

// Clic izquierdo sobre una pieza: seleccionarla (como en Tinkercad). Clic en vacío: soltar.
const pickRay = new THREE.Raycaster();
let downAt = null;
canvas.addEventListener('pointerdown', (e) => { if (e.button === 0) downAt = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerup', (e) => {
  if (e.button !== 0 || !downAt) return;
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 4;
  downAt = null;
  if (moved || gizmo.dragging) return;
  const r = canvas.getBoundingClientRect();
  pickRay.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
  const hits = pickRay.intersectObjects(visibleSlots().map(activeOf), true);
  const slot = hits.length ? figure.children.find((s) => s === hits[0].object.parent || s.getObjectById(hits[0].object.id)) : null;
  if (slot) select(slot); else if (selected && !gizmo.axis) select(null);
});

// ---------------------------------------------------------------- versión
fetch('./api/version').then((r) => (r.ok ? r.json() : null)).then((v) => { if (v && v.version) $('#version').textContent = `Fukno POP v${v.version}`; }).catch(() => {});

// ---------------------------------------------------------------- miniaturas de variantes
const THUMB = 160;
const thumbRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
thumbRenderer.setPixelRatio(1);
thumbRenderer.setSize(THUMB, THUMB, false);
const thumbScene = new THREE.Scene();
thumbScene.add(new THREE.HemisphereLight('#ffffff', '#30363d', 1.7));
const thumbSun = new THREE.DirectionalLight('#ffffff', 2.4);
thumbSun.position.set(1, 1.5, 2);
thumbScene.add(thumbSun);
const thumbCam = new THREE.PerspectiveCamera(30, 1, 0.0001, 100);

// Tamaño común de las variantes de un hueco, para que las miniaturas sean comparables
function slotRadius(slot) {
  if (slot.userData.radius && slot.userData.radiusFor === slot.userData.variants.length) return slot.userData.radius;
  let r = 0;
  for (const v of slot.userData.variants) {
    const box = new THREE.Box3();
    v.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrix)); } });
    if (!box.isEmpty()) { const s = box.getSize(new THREE.Vector3()); r = Math.max(r, s.x, s.y, s.z); }
  }
  slot.userData.radius = r || 1;
  slot.userData.radiusFor = slot.userData.variants.length;
  return slot.userData.radius;
}

// Devuelve (y guarda) una imagen de la variante vista de frente y algo girada,
// a la escala común del hueco (refR) para poder comparar tamaños
function thumbOf(variant, refR) {
  const key = refR ? refR.toFixed(6) : 'auto';
  if (variant.userData.thumb && variant.userData.thumbKey === key) return variant.userData.thumb;
  const clone = variant.clone(true);
  clone.visible = true;
  clone.position.set(0, 0, 0); clone.rotation.set(0, 0, 0); clone.scale.set(1, 1, 1);
  thumbScene.add(clone);
  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  if (box.isEmpty()) { thumbScene.remove(clone); return ''; }
  const c = box.getCenter(new THREE.Vector3());
  const s = box.getSize(new THREE.Vector3());
  const r = refR || Math.max(s.x, s.y, s.z) || 1;
  const dist = r / (2 * Math.tan(THREE.MathUtils.degToRad(thumbCam.fov / 2))) * 1.25;
  thumbCam.position.copy(c).add(new THREE.Vector3(0.45, 0.25, 1).normalize().multiplyScalar(dist + r / 2));
  thumbCam.near = r / 100; thumbCam.far = dist * 10 + r * 10;
  thumbCam.lookAt(c);
  thumbCam.updateProjectionMatrix();
  thumbRenderer.render(thumbScene, thumbCam);
  variant.userData.thumb = thumbRenderer.domElement.toDataURL('image/png');
  variant.userData.thumbKey = key;
  thumbScene.remove(clone);
  return variant.userData.thumb;
}

// Selector desplegable con miniaturas
let openPicker = null;
function closePicker() { if (openPicker) { openPicker.remove(); openPicker = null; } }
addEventListener('click', (e) => { if (openPicker && !openPicker.contains(e.target) && !e.target.closest('.vbtn')) closePicker(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') closePicker(); });

function variantPicker(slot) {
  const vs = slot.userData.variants;
  const cur = activeOf(slot);
  const R = slotRadius(slot);
  const btn = document.createElement('button');
  btn.className = 'vbtn';
  btn.title = 'Elegir variante';
  btn.innerHTML = `<img alt=""><span></span><b>▾</b>`;
  btn.querySelector('img').src = thumbOf(cur, R);
  btn.querySelector('span').textContent = cur.userData.label;
  btn.onclick = (e) => {
    e.stopPropagation();
    if (openPicker && openPicker.dataset.slot === slot.uuid) return closePicker();
    closePicker();
    const pop = document.createElement('div');
    pop.className = 'vpicker';
    pop.dataset.slot = slot.uuid;
    const head = document.createElement('div');
    head.className = 'vhead';
    head.textContent = `${slot.userData.label} · ${vs.length} variantes`;
    pop.append(head);
    const grid = document.createElement('div');
    grid.className = 'vgrid';
    vs.forEach((v, i) => {
      const it = document.createElement('button');
      it.className = 'vitem' + (i === slot.userData.sel ? ' on' : '');
      it.innerHTML = '<img alt=""><span></span>';
      it.querySelector('img').src = thumbOf(v, R);
      it.querySelector('span').textContent = v.userData.label;
      it.title = v.userData.label;
      it.onclick = () => { setVariant(slot, i); closePicker(); renderParts(); updateInfo(); };
      grid.append(it);
    });
    pop.append(grid);
    document.body.append(pop);
    const r = btn.getBoundingClientRect();
    const w = Math.min(520, innerWidth - 24);
    pop.style.width = w + 'px';
    pop.style.left = Math.min(r.left, innerWidth - w - 12) + 'px';
    const below = r.bottom + 6;
    const maxH = innerHeight - below - 12;
    if (maxH > 260) { pop.style.top = below + 'px'; pop.style.maxHeight = maxH + 'px'; }
    else { pop.style.bottom = (innerHeight - r.top + 6) + 'px'; pop.style.maxHeight = (r.top - 18) + 'px'; }
    openPicker = pop;
  };
  return btn;
}

// ---------------------------------------------------------------- cargadores
const draco = new DRACOLoader().setDecoderPath('./vendor/addons/libs/draco/');
function makeLoader(manager) {
  const l = new GLTFLoader(manager);
  l.setDRACOLoader(draco);
  l.setMeshoptDecoder(MeshoptDecoder);
  return l;
}
const parseGLTF = (loader, data) => new Promise((ok, ko) => loader.parse(data, '', ok, ko));

// Quita texturas/imágenes: para imprimir solo cuenta la geometría
function stripTextures(json) {
  const TEX = ['KHR_texture_basisu', 'EXT_texture_webp', 'KHR_texture_transform'];
  delete json.images; delete json.textures; delete json.samplers;
  for (const m of json.materials || []) {
    if (m.pbrMetallicRoughness) { delete m.pbrMetallicRoughness.baseColorTexture; delete m.pbrMetallicRoughness.metallicRoughnessTexture; }
    delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture;
    if (m.extensions) for (const k of Object.keys(m.extensions)) if (/texture|clearcoat|sheen|specular|transmission|iridescence|anisotropy/i.test(k)) delete m.extensions[k];
  }
  for (const k of ['extensionsUsed', 'extensionsRequired']) if (json[k]) json[k] = json[k].filter((e) => !TEX.includes(e));
  return json;
}

// ---------------------------------------------------------------- huecos y variantes
let colorIdx = 0;
function paint(obj, color) {
  obj.traverse((o) => {
    if (o.isMesh) o.material = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05 });
  });
}

// Crea (o reutiliza) el hueco y le añade una variante
function addVariant({ placement, label, code, object3d, current = true, slotLabel, body = '', full = false }) {
  let slot = placement ? figure.children.find((s) => s.userData.placement === placement) : null;
  if (!slot) {
    slot = new THREE.Group();
    slot.name = placement || label || 'Pieza';
    const color = new THREE.Color(PALETTE[colorIdx++ % PALETTE.length]);
    slot.userData = { placement: placement || '', label: slotLabel || NAMES[placement] || label || 'Pieza', color: '#' + color.getHexString(), variants: [], sel: 0 };
    figure.add(slot);
  }
  const v = new THREE.Group();
  v.name = code || label || 'variante';
  v.userData = { label: label || code || 'Variante', code: code || label || '', body, full };
  paint(object3d, new THREE.Color(slot.userData.color));
  v.add(object3d);
  slot.add(v);
  slot.userData.variants.push(v);
  if (current || slot.userData.variants.length === 1) setVariant(slot, slot.userData.variants.length - 1);
  else v.visible = false;
  return slot;
}

function setVariant(slot, i) {
  slot.userData.sel = i;
  slot.userData.variants.forEach((v, k) => { v.visible = k === i; });
  syncOutfit(slot);
}
// Un traje completo (arriba + abajo en una pieza) oculta la parte de abajo; una parte de arriba normal la vuelve a mostrar
function syncOutfit(slot) {
  const v = slot.userData.variants[slot.userData.sel];
  if (!v || slot.userData.placement !== 'POPTorso') return;
  const legs = figure.children.find((s) => s.userData.placement === 'POPLegs');
  if (legs) legs.visible = !v.userData.full;
}
const activeOf = (slot) => slot.userData.variants[slot.userData.sel];
const visibleSlots = () => figure.children.filter((s) => s.visible && activeOf(s));
const slotLabel = (slot) => {
  const v = activeOf(slot);
  return v && v.userData.label !== slot.userData.label ? `${slot.userData.label} · ${v.userData.label}` : slot.userData.label;
};

function sortSlots() {
  const rank = (s) => { const i = ORDER.indexOf(s.userData.placement); return i < 0 ? 99 : i; };
  const sorted = [...figure.children].sort((a, b) => rank(a) - rank(b));
  sorted.forEach((s) => { figure.remove(s); figure.add(s); });
}

function clearFigure() {
  gizmo.detach();
  for (const s of [...figure.children]) {
    figure.remove(s);
    s.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  }
  colorIdx = 0;
  selected = null;
}

// GLB de figura (del extractor o de la biblioteca): un nodo por variante
async function loadFiguraGLB(buffer, { replace = true } = {}) {
  const gltf = await parseGLTF(makeLoader(), buffer);
  if (replace) clearFigure();
  const nodes = [...gltf.scene.children];
  // Primero las variantes actuales, para que queden seleccionadas
  nodes.sort((a, b) => (b.userData.current === false ? -1 : 0) - (a.userData.current === false ? -1 : 0));
  let variants = 0, repeated = 0;
  for (const node of nodes) {
    const ud = node.userData || {};
    const pl = ud.placement || node.name.split(':')[0];
    if (IGNORED_SLOTS.has(pl)) continue; // no es parte de la figura (p. ej. «root»: una tira plana delante, bajo el suelo)
    // Misma forma que otra variante del hueco (Funko solo cambia la textura): no se añade
    const fp = fpOf(node);
    const slot = figure.children.find((s) => s.userData.placement === pl);
    const twin = slot ? slot.userData.variants.findIndex((v) => sameShape(v.userData.fp, fp)) : -1;
    if (twin >= 0) {
      if (ud.current !== false) setVariant(slot, twin);
      repeated++;
      continue;
    }
    const sl = addVariant({ placement: pl, label: ud.label || pl, code: ud.code || node.name, object3d: node, current: ud.current !== false, body: ud.body || '', full: !!ud.full });
    sl.userData.variants[sl.userData.variants.length - 1].userData.fp = fp;
    variants++;
  }
  if (repeated) toast(`${repeated} variante${repeated === 1 ? '' : 's'} repetida${repeated === 1 ? '' : 's'} (misma forma, otra textura) no se ha${repeated === 1 ? '' : 'n'} añadido`);
  sortSlots();
  afterLoad(true);
  queueAutoSave();
  return { slots: figure.children.length, variants };
}

// Archivos sueltos (.glb / .gltf + .bin): cada archivo es un hueco propio
async function loadFiles(fileList) {
  const files = [...fileList];
  const byName = new Map(files.map((f) => [f.name, f]));
  const blobUrls = new Map(files.map((f) => [f.name, URL.createObjectURL(f)]));
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => {
    const base = decodeURIComponent(url.split('/').pop().split('?')[0]);
    return blobUrls.get(base) || url;
  });
  const loader = makeLoader(manager);
  const before = figure.children.length;
  let added = 0;
  try {
    for (const f of files) {
      const ext = f.name.split('.').pop().toLowerCase();
      if (ext === 'bin') continue;
      const buf = await f.arrayBuffer();
      const isGLB = new DataView(buf).getUint32(0, true) === 0x46546c67;
      if (isGLB) {
        const jsonLen = new DataView(buf).getUint32(12, true);
        const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)));
        if (head.asset && /Fukno/.test(head.asset.generator || '')) {
          await loadFiguraGLB(buf, { replace: figure.children.length === 0 });
          added++;
          continue;
        }
        const gltf = await parseGLTF(loader, buf);
        addVariant({ placement: 'file:' + f.name, label: f.name, code: f.name, object3d: gltf.scene, slotLabel: f.name });
      } else {
        const json = stripTextures(JSON.parse(new TextDecoder().decode(buf)));
        const missing = (json.buffers || []).map((b) => b.uri).filter((u) => u && !u.startsWith('data:') && !byName.has(decodeURIComponent(u.split('/').pop())));
        if (missing.length) { toast(`Falta ${missing.join(', ')} para ${f.name}`, true); continue; }
        const gltf = await parseGLTF(loader, JSON.stringify(json));
        addVariant({ placement: 'file:' + f.name, label: f.name, code: f.name, object3d: gltf.scene, slotLabel: f.name });
      }
      added++;
    }
  } catch (err) {
    console.error(err);
    toast('No he podido leer algún archivo: ' + err.message, true);
  } finally {
    setTimeout(() => blobUrls.forEach((u) => URL.revokeObjectURL(u)), 5000);
  }
  if (added) { afterLoad(before === 0); toast(`${added} archivo(s) cargado(s)`); queueAutoSave(); }
}

// ---------------------------------------------------------------- UI de piezas
let selected = null;
function renderParts() { renderPartsList(); renderPieces(); }
function renderPartsList() {
  closePicker();
  const ul = $('#parts');
  ul.innerHTML = '';
  $('#clearFig').disabled = !figure.children.length;
  if (!figure.children.length) { ul.innerHTML = '<li class="meta">Sin piezas cargadas.</li>'; return; }
  for (const slot of figure.children) {
    const li = document.createElement('li');
    if (slot === selected) li.classList.add('sel');
    const cb = document.createElement('input');
    cb.type = 'checkbox'; cb.checked = slot.visible;
    cb.onchange = () => { slot.visible = cb.checked; if (!slot.visible && selected === slot) select(null); updateInfo(); };
    const sw = document.createElement('span'); sw.className = 'swatch'; sw.style.background = slot.userData.color;
    const box = document.createElement('div'); box.className = 'grow';
    const nm = document.createElement('div'); nm.className = 'name'; nm.textContent = slot.userData.label; nm.title = slotLabel(slot);
    nm.onclick = () => select(slot === selected ? null : slot);
    box.append(nm);
    const vs = slot.userData.variants;
    if (vs.length > 1) {
      box.append(variantPicker(slot));
    } else {
      const lab = document.createElement('div'); lab.className = 'meta'; lab.textContent = vs[0] && vs[0].userData.label !== slot.userData.label ? vs[0].userData.label : '';
      if (lab.textContent) box.append(lab);
    }
    const meta = document.createElement('div'); meta.className = 'meta';
    meta.textContent = `${countTris(activeOf(slot)).toLocaleString('es-ES')} triángulos` + (vs.length > 1 ? ` · ${vs.length} variantes` : '');
    box.append(meta);
    const del = document.createElement('button'); del.className = 'mini danger'; del.textContent = '✕'; del.title = vs.length > 1 ? 'Quitar esta variante' : 'Quitar pieza';
    del.onclick = () => {
      if (vs.length > 1) {
        const v = activeOf(slot);
        slot.remove(v); vs.splice(slot.userData.sel, 1);
        setVariant(slot, Math.min(slot.userData.sel, vs.length - 1));
      } else {
        if (selected === slot) select(null);
        figure.remove(slot);
      }
      renderParts(); updateInfo();
    };
    li.append(cb, sw, box, del);
    ul.append(li);
  }
}

function select(slot) {
  selected = slot;
  if (slot) gizmo.attach(slot); else gizmo.detach();
  $('#gizmo').style.display = slot ? 'flex' : 'none';
  renderParts();
}
$('#gizmo').addEventListener('click', (e) => {
  const mode = e.target.dataset.mode;
  if (!mode) return;
  if (mode === 'none') return select(null);
  gizmo.setMode(mode);
  document.querySelectorAll('#gizmo button').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
});
addEventListener('keydown', (e) => {
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
  const map = { w: 'translate', e: 'rotate', r: 'scale' };
  if (map[e.key] && selected) $(`#gizmo [data-mode=${map[e.key]}]`).click();
  if (e.key === 'Escape') select(null);
});

function countTris(obj) {
  let n = 0;
  if (!obj) return 0;
  obj.traverse((o) => { if (o.isMesh) { const g = o.geometry; n += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  return Math.round(n);
}

// Huella de forma de una pieza (posiciones en el espacio de la figura; ver huella.js)
function fpOf(obj) {
  figure.updateMatrixWorld(true);
  obj.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(figure.matrixWorld).invert();
  const m = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const out = [];
  obj.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    m.multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m); out.push(v.x, v.y, v.z); }
  });
  return fingerprint(out);
}

// Caja de lo que se ve (solo variantes activas de huecos visibles)
function visibleBox() {
  figure.updateMatrixWorld(true);
  const box = new THREE.Box3();
  for (const s of visibleSlots()) box.expandByObject(activeOf(s));
  return box;
}

function frame() {
  const box = visibleBox();
  if (box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const r = Math.max(size.x, size.y, size.z);
  orbit.target.copy(center);
  camera.position.copy(center).add(new THREE.Vector3(0.9, 0.5, 1.4).multiplyScalar(r * 1.35));
  camera.near = r / 200; camera.far = r * 200; camera.updateProjectionMatrix();
  grid.scale.setScalar(Math.max(r / 0.2, 0.0001));
  grid.position.set(center.x, box.min.y, center.z);
  const half = 0.2 * grid.scale.x;
  originAxes.position.set(center.x - half, box.min.y, center.z + half);
  originAxes.scale.setScalar(grid.scale.x);
  originAxes.visible = !box.isEmpty();
}

// ---------------------------------------------------------------- piezas replicadas en espejo
// · Accesorio 1 -> Accesorio 2: lo que está en una mano se puede poner en la otra.
// · Mascota 1 <-> Mascota 2: en la práctica hay una sola lista de mascotas, disponible en los dos sitios.
// Cada copia se refleja respecto al centro del cuerpo y se añade como variante del otro hueco.
// Si el hueco de destino no existía, se crea desmarcado para no duplicar nada sin querer.
const MIRROR_PREFIX = 'espejo:';
const MIRRORS = [
  ['POPAccessory1', 'POPAccessory2'],
  ['POPPetPreview', 'POPPetPreviewSecondary'],
  ['POPPetPreviewSecondary', 'POPPetPreview'],
];
const baseCode = (v) => { const c = v.userData.code || v.userData.label; return c.startsWith(MIRROR_PREFIX) ? c.slice(MIRROR_PREFIX.length) : c; };

function mirrorSlot(srcPl, dstPl, mirrorWorld) {
  const src = figure.children.find((s) => s.userData.placement === srcPl);
  if (!src || !src.userData.variants.length) return 0;
  let dst = figure.children.find((s) => s.userData.placement === dstPl);
  const hadDst = !!dst;
  // Lo que ya tiene el destino, sea original o copia (mismo código base)
  const existing = new Set(dst ? dst.userData.variants.map(baseCode) : []);
  let added = 0;
  for (const v of src.userData.variants) {
    const code = v.userData.code || v.userData.label;
    if (code.startsWith(MIRROR_PREFIX) || existing.has(code)) continue; // no copiar copias
    const copy = v.clone(true);
    copy.visible = true;
    copy.traverse((o) => { if (o.isMesh) { o.geometry = o.geometry.clone(); o.material = o.material.clone(); } });
    const wrap = new THREE.Group();
    wrap.add(copy);
    const fromWorld = mirrorWorld.clone().multiply(src.matrixWorld); // hueco de origen -> mundo -> espejo
    dst = addVariant({ placement: dstPl, label: `${v.userData.label} (espejo)`, code: MIRROR_PREFIX + code, object3d: wrap, current: false, body: v.userData.body || '' });
    figure.updateMatrixWorld(true);
    wrap.matrixAutoUpdate = false;
    wrap.matrix.copy(new THREE.Matrix4().copy(dst.matrixWorld).invert().multiply(fromWorld)); // -> espacio del destino
    existing.add(code);
    added++;
  }
  if (added && !hadDst) dst.visible = false;
  return added;
}

function mirrorAll() {
  figure.updateMatrixWorld(true);
  // Centro del cuerpo (mundo): parte de arriba o, si no hay, toda la figura
  const torso = figure.children.find((s) => s.userData.placement === 'POPTorso' && activeOf(s));
  const box = new THREE.Box3().setFromObject(torso ? activeOf(torso) : figure);
  const cx = box.isEmpty() ? 0 : (box.min.x + box.max.x) / 2;
  const mirrorWorld = new THREE.Matrix4().makeTranslation(cx, 0, 0)
    .multiply(new THREE.Matrix4().makeScale(-1, 1, 1))
    .multiply(new THREE.Matrix4().makeTranslation(-cx, 0, 0));
  let added = 0;
  for (const [a, b] of MIRRORS) added += mirrorSlot(a, b, mirrorWorld);
  if (added) sortSlots();
  return added;
}

function afterLoad(reframe) {
  if (mirrorAll()) toast('Accesorios y mascotas también disponibles en el otro lado (en espejo)');
  renderParts();
  updateInfo();
  if (reframe) frame();
}
// ---------------------------------------------------------------- tamaño
let heightMM = 100;
const sizesEl = $('#sizes');
for (const s of SIZES) {
  const b = document.createElement('button');
  b.innerHTML = `${s.name}<small>${s.hint}</small>`;
  b.onclick = () => { heightMM = s.mm; $('#height').value = s.mm; updateInfo(); };
  b.dataset.mm = s.mm;
  sizesEl.append(b);
}
$('#height').addEventListener('input', (e) => { const v = Number(e.target.value); if (v > 0) { heightMM = v; updateInfo(); } });

function updateInfo() {
  const slots = visibleSlots();
  const has = slots.length > 0;
  $('#empty').style.display = figure.children.length ? 'none' : 'flex';
  for (const id of ['#stl', '#stlParts', '#glb', '#save']) $(id).disabled = !has;
  sizesEl.querySelectorAll('button').forEach((b) => b.classList.toggle('on', Number(b.dataset.mm) === heightMM));
  const hud = $('#hud');
  hud.innerHTML = '';
  if (!has) { $('#dims').textContent = '—'; return; }
  const size = visibleBox().getSize(new THREE.Vector3());
  const k = heightMM / size.y;
  const tris = slots.reduce((a, s) => a + countTris(activeOf(s)), 0);
  const nVar = figure.children.reduce((a, s) => a + s.userData.variants.length, 0);
  $('#dims').textContent = `Medidas finales: ${(size.x * k).toFixed(1)} × ${(size.z * k).toFixed(1)} × ${heightMM.toFixed(1)} mm (ancho × fondo × alto)`;
  const chips = [`${slots.length} piezas`, `${tris.toLocaleString('es-ES')} triángulos`, `${heightMM} mm de alto`];
  if (nVar > figure.children.length) chips.push(`${nVar - figure.children.length} variantes más para elegir`);
  for (const t of chips) { const c = document.createElement('span'); c.className = 'chip'; c.textContent = t; hud.append(c); }
}

// ---------------------------------------------------------------- exportación
// Triángulos en coordenadas de mundo de los objetos indicados
function bakeTriangles(objs) {
  figure.updateMatrixWorld(true);
  const out = [];
  const v = new THREE.Vector3();
  for (const obj of objs) {
    obj.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry;
      const pos = g.attributes.position;
      const idx = g.index;
      const m = o.matrixWorld;
      const flip = m.determinant() < 0;
      const n = idx ? idx.count : pos.count;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i += 3) {
        for (let j = 0; j < 3; j++) {
          const jj = flip && j ? 3 - j : j;
          const src = idx ? idx.getX(i + jj) : i + jj;
          v.fromBufferAttribute(pos, src).applyMatrix4(m);
          arr[(i + j) * 3] = v.x; arr[(i + j) * 3 + 1] = v.y; arr[(i + j) * 3 + 2] = v.z;
        }
      }
      out.push(arr);
    });
  }
  return out;
}

// Transformación de impresión: Y-arriba -> Z-arriba, mm, base en Z=0 y centrada
function printTransform() {
  const box = visibleBox();
  const size = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  const k = heightMM / size.y;
  return (x, y, z) => [(x - c.x) * k, -(z - c.z) * k, (y - box.min.y) * k];
}

function stlFromTriangles(chunks, tf) {
  const triCount = chunks.reduce((a, c) => a + c.length / 9, 0);
  const buf = new ArrayBuffer(84 + triCount * 50);
  const dv = new DataView(buf);
  const header = 'Fukno POP - STL en mm';
  for (let i = 0; i < header.length; i++) dv.setUint8(i, header.charCodeAt(i) & 0x7f);
  dv.setUint32(80, triCount, true);
  let o = 84;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3();
  for (const arr of chunks) {
    for (let i = 0; i < arr.length; i += 9) {
      a.fromArray(tf(arr[i], arr[i + 1], arr[i + 2]));
      b.fromArray(tf(arr[i + 3], arr[i + 4], arr[i + 5]));
      c.fromArray(tf(arr[i + 6], arr[i + 7], arr[i + 8]));
      n.subVectors(c, b).cross(t.subVectors(a, b)).normalize();
      for (const vec of [n, a, b, c]) { dv.setFloat32(o, vec.x, true); dv.setFloat32(o + 4, vec.y, true); dv.setFloat32(o + 8, vec.z, true); o += 12; }
      dv.setUint16(o, 0, true); o += 2;
    }
  }
  return new Uint8Array(buf);
}

const safe = (s) => (s || 'figura').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 60) || 'figura';
function download(bytes, name, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes], { type }));
  a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
const currentName = () => $('#figName').value.trim() || 'figura';

$('#stl').onclick = () => {
  const objs = visibleSlots().map(activeOf);
  download(stlFromTriangles(bakeTriangles(objs), printTransform()), `${safe(currentName())}-${heightMM}mm.stl`, 'model/stl');
};
$('#stlParts').onclick = () => {
  const tf = printTransform();
  const files = {};
  visibleSlots().forEach((s, i) => {
    files[`${String(i + 1).padStart(2, '0')}-${safe(slotLabel(s))}.stl`] = stlFromTriangles(bakeTriangles([activeOf(s)]), tf);
  });
  download(zipSync(files, { level: 6 }), `${safe(currentName())}-${heightMM}mm-piezas.zip`, 'application/zip');
};

// GLB a partir de una lista de entradas {pl, label, code, current, obj}: un nodo por entrada,
// con las transformaciones ya aplicadas (en metros)
function glbFromEntries(entries, generator = 'Fukno POP montador') {
  const json = { asset: { version: '2.0', generator }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [] };
  const chunks = [];
  let offset = 0;
  const push = (arr, target) => {
    const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
    json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.byteLength, target });
    chunks.push(bytes); offset += bytes.byteLength;
    const pad = (4 - (offset % 4)) % 4; if (pad) { chunks.push(new Uint8Array(pad)); offset += pad; }
    return json.bufferViews.length - 1;
  };
  for (const e of entries) {
    const prims = [];
    for (const tri of bakeTriangles([e.obj])) {
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (let k = 0; k < tri.length; k += 3) for (let d = 0; d < 3; d++) { min[d] = Math.min(min[d], tri[k + d]); max[d] = Math.max(max[d], tri[k + d]); }
      json.accessors.push({ bufferView: push(tri, 34962), componentType: 5126, count: tri.length / 3, type: 'VEC3', min, max });
      prims.push({ attributes: { POSITION: json.accessors.length - 1 } });
    }
    if (!prims.length) continue;
    json.meshes.push({ name: e.pl, primitives: prims });
    json.nodes.push({ name: `${e.pl}:${e.code}`, mesh: json.meshes.length - 1, extras: { placement: e.pl, label: e.label, code: e.code, current: e.current } });
    json.scenes[0].nodes.push(json.nodes.length - 1);
  }
  json.buffers.push({ byteLength: offset });
  const enc = new TextEncoder().encode(JSON.stringify(json));
  const jl = Math.ceil(enc.length / 4) * 4;
  const total = 28 + jl + offset;
  const glb = new Uint8Array(total);
  const dv = new DataView(glb.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, jl, true); dv.setUint32(16, 0x4e4f534a, true);
  glb.fill(0x20, 20, 20 + jl); glb.set(enc, 20);
  let o = 20 + jl;
  dv.setUint32(o, offset, true); dv.setUint32(o + 4, 0x004e4942, true); o += 8;
  for (const c of chunks) { glb.set(c, o); o += c.byteLength; }
  return glb;
}

// Figura con TODAS sus variantes
function figureToGLB() {
  const entries = [];
  for (const slot of figure.children.filter((s) => s.visible)) {
    const pl = slot.userData.placement || slot.name;
    slot.userData.variants.forEach((v, i) => entries.push({ pl, label: v.userData.label, code: v.userData.code, current: i === slot.userData.sel, obj: v }));
  }
  return glbFromEntries(entries);
}
$('#glb').onclick = () => download(figureToGLB(), `${safe(currentName())}.glb`, 'model/gltf-binary');

// ---------------------------------------------------------------- biblioteca (servidor del NAS)
const piezasResumen = () => figure.children.filter((s) => s.visible).map((s) => {
  const n = s.userData.variants.length;
  return slotLabel(s) + (n > 1 ? ` (+${n - 1} variantes)` : '');
});

async function saveFigure(name, glb) {
  const r = await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'model/gltf-binary', 'X-Nombre': encodeURIComponent(name), 'X-Piezas': encodeURIComponent(JSON.stringify(piezasResumen())) },
    body: glb,
  });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.statusText);
  return r.json();
}

async function refreshLibrary() {
  const ul = $('#library');
  try {
    const r = await fetch(API);
    if (!r.ok) throw new Error(r.statusText);
    const list = await r.json();
    ul.innerHTML = '';
    if (!list.length) { ul.innerHTML = '<li class="meta">Aún no hay figuras guardadas.</li>'; return; }
    for (const f of list) {
      const li = document.createElement('li');
      const box = document.createElement('div'); box.className = 'grow';
      const nm = document.createElement('div'); nm.className = 'name'; nm.textContent = f.nombre; nm.title = (f.piezas || []).join('\n') || f.nombre;
      nm.onclick = () => openFigure(f);
      const meta = document.createElement('div'); meta.className = 'meta';
      const extra = (f.piezas || []).some((p) => /variantes\)$/.test(p)) ? ' · con variantes' : '';
      meta.textContent = `${new Date(f.fecha).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })} · ${(f.bytes / 1048576).toFixed(1)} MB${extra}`;
      box.append(nm, meta);
      const ren = document.createElement('button'); ren.className = 'mini'; ren.textContent = '✎'; ren.title = 'Renombrar';
      ren.onclick = async () => {
        const nombre = prompt('Nuevo nombre', f.nombre);
        if (!nombre) return;
        await fetch(`${API}/${f.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombre }) });
        refreshLibrary();
      };
      const dl = document.createElement('a'); dl.className = 'btn mini'; dl.textContent = '⇩'; dl.title = 'Descargar GLB';
      dl.href = `${API}/${f.id}.glb`; dl.download = `${safe(f.nombre)}.glb`;
      const del = document.createElement('button'); del.className = 'mini danger'; del.textContent = '✕'; del.title = 'Borrar';
      del.onclick = async () => {
        if (!confirm(`¿Borrar «${f.nombre}» de la biblioteca? No se puede deshacer.`)) return;
        await fetch(`${API}/${f.id}`, { method: 'DELETE' });
        refreshLibrary();
      };
      li.append(box, ren, dl, del);
      ul.append(li);
    }
  } catch (err) {
    ul.innerHTML = '<li class="meta">Biblioteca no disponible (¿estás abriendo la web sin el servidor?).</li>';
  }
}

async function openFigure(f) {
  try {
    const r = await fetch(`${API}/${f.id}.glb`);
    if (!r.ok) throw new Error(r.statusText);
    await loadFiguraGLB(await r.arrayBuffer());
    $('#figName').value = f.nombre;
    toast(`«${f.nombre}» cargada`);
  } catch (err) { toast('No he podido abrir la figura: ' + err.message, true); }
}

$('#save').onclick = async () => {
  const name = currentName();
  try {
    await saveFigure(name, figureToGLB());
    toast(`«${name}» guardada en la biblioteca`);
    refreshLibrary();
  } catch (err) { toast('No se ha podido guardar: ' + err.message, true); }
};

// ---------------------------------------------------------------- biblioteca de piezas (servidor del NAS)
const PIEZAS = './api/piezas';
let piezas = [];          // metadatos de todas las piezas guardadas
let piezasOk = false;     // ¿hay servidor?
const pieceKey = (hueco, codigo) => `${hueco}|${codigo}`;
const huecoName = (pl) => NAMES[pl] || (pl.startsWith('file:') ? 'Otras piezas' : pl);
const slotKey = (pl) => (pl.startsWith('file:') ? 'file:' : pl);

// Huecos que no son parte de la figura y que versiones antiguas del marcador llegaron a grabar
const IGNORED_SLOTS = new Set(['root', '__root__']);

async function refreshPieces() {
  try {
    const r = await fetch(PIEZAS);
    if (!r.ok) throw new Error(r.statusText);
    piezas = (await r.json()).filter((p) => !IGNORED_SLOTS.has(p.hueco));
    piezasOk = true;
  } catch { piezasOk = false; piezas = []; }
  findDuplicates();
  renderPieces();
  backfillHuellas();
}

// Piezas con la misma forma que otra más antigua del mismo hueco: se ocultan en la biblioteca
let dupIds = new Set();
function findDuplicates() {
  dupIds = new Set();
  const byHueco = new Map();
  for (const p of [...piezas].sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)))) {
    if (!p.huella) continue;
    const seen = byHueco.get(p.hueco) || [];
    if (seen.some((q) => sameShape(q.huella, p.huella))) dupIds.add(p.id);
    else seen.push(p);
    byHueco.set(p.hueco, seen);
  }
}

// Las piezas guardadas antes de existir la huella se completan solas, en segundo plano y de una en una
let backfilling = false;
async function backfillHuellas() {
  if (backfilling || !piezasOk) return;
  const todo = piezas.filter((p) => !p.huella);
  if (!todo.length) return;
  backfilling = true;
  let done = 0;
  try {
    for (const p of todo) {
      try {
        const r = await fetch(`${PIEZAS}/${p.id}.glb`);
        if (!r.ok) continue;
        const gltf = await parseGLTF(makeLoader(), await r.arrayBuffer());
        gltf.scene.updateMatrixWorld(true);
        const pts = [];
        const v = new THREE.Vector3();
        gltf.scene.traverse((o) => {
          if (!o.isMesh) return;
          const pos = o.geometry.attributes.position;
          for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); pts.push(v.x, v.y, v.z); }
        });
        const huella = fingerprint(pts);
        if (!huella) continue;
        const u = await fetch(`${PIEZAS}/${p.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ huella }) });
        if (u.ok) { p.huella = huella; done++; }
      } catch { /* pieza dañada o red: se reintenta en la próxima carga */ }
    }
  } finally { backfilling = false; }
  if (done) {
    const before = dupIds.size;
    findDuplicates();
    renderPieces();
    if (dupIds.size > before) toast(`${dupIds.size} pieza${dupIds.size === 1 ? '' : 's'} repetida${dupIds.size === 1 ? '' : 's'} (misma forma, otra textura) oculta${dupIds.size === 1 ? '' : 's'} en la biblioteca`);
  }
}

const dataURLtoBlob = (url) => fetch(url).then((r) => r.blob());

// Guarda en la biblioteca cada variante de la figura que aún no esté (hueco + código)
let saving = Promise.resolve();
function queueAutoSave() { saving = saving.then(autoSavePieces).catch((e) => console.error(e)); return saving; }
async function autoSavePieces() {
  if (!piezasOk) await refreshPieces();
  if (!piezasOk) return;
  const known = new Set(piezas.map((p) => pieceKey(p.hueco, p.codigo)));
  const shapes = piezas.filter((p) => p.huella).map((p) => ({ hueco: p.hueco, huella: p.huella }));
  let nuevas = 0, repetidas = 0;
  for (const slot of figure.children) {
    const pl = slot.userData.placement || slot.name;
    for (const v of slot.userData.variants) {
      const code = v.userData.code || v.userData.label;
      if (code.startsWith(MIRROR_PREFIX)) continue; // copia en espejo: se rehace sola desde el accesorio 1
      if (known.has(pieceKey(pl, code))) continue;
      const fp = v.userData.fp || fpOf(v);
      if (shapes.some((x) => x.hueco === pl && sameShape(x.huella, fp))) { known.add(pieceKey(pl, code)); repetidas++; continue; }
      const glb = glbFromEntries([{ pl, label: v.userData.label, code, current: true, obj: v }], 'Fukno POP pieza');
      const r = await fetch(PIEZAS, {
        method: 'POST',
        headers: {
          'Content-Type': 'model/gltf-binary',
          'X-Hueco': encodeURIComponent(pl), 'X-Codigo': encodeURIComponent(code),
          'X-Nombre': encodeURIComponent(v.userData.label), 'X-Triangulos': String(countTris(v)),
          'X-Cuerpo': v.userData.body || bodyOfText(pl + ' ' + code + ' ' + v.userData.label),
          'X-Completo': v.userData.full ? '1' : '0',
          'X-Huella': encodeURIComponent(JSON.stringify(fp)),
        },
        body: glb,
      });
      if (!r.ok) continue;
      const meta = await r.json();
      known.add(pieceKey(pl, code));
      shapes.push({ hueco: pl, huella: fp });
      if (!meta.existente) {
        nuevas++;
        const png = thumbOf(v);
        if (png) await fetch(`${PIEZAS}/${meta.id}.png`, { method: 'PUT', headers: { 'Content-Type': 'image/png' }, body: await dataURLtoBlob(png) });
      }
    }
  }
  if (repetidas) console.info(`Fukno POP: ${repetidas} pieza(s) con la misma forma que otra ya guardada no se han duplicado`);
  if (nuevas) { toast(`${nuevas} pieza${nuevas === 1 ? '' : 's'} nueva${nuevas === 1 ? '' : 's'} en la biblioteca de piezas`); await refreshPieces(); }
}

// ¿Está esta pieza ya en la figura? -> {slot, index}
function findInFigure(p) {
  const slot = figure.children.find((s) => (s.userData.placement || s.name) === p.hueco);
  if (!slot) return null;
  const i = slot.userData.variants.findIndex((v) => (v.userData.code || v.userData.label) === p.codigo);
  return i < 0 ? null : { slot, i };
}

async function addPieceToFigure(p) {
  const found = findInFigure(p);
  if (found) {
    found.slot.visible = true;
    setVariant(found.slot, found.i);
  } else {
    try {
      const r = await fetch(`${PIEZAS}/${p.id}.glb`);
      if (!r.ok) throw new Error(r.statusText);
      const gltf = await parseGLTF(makeLoader(), await r.arrayBuffer());
      const node = gltf.scene.children[0] || gltf.scene;
      const before = figure.children.length;
      const slot = addVariant({ placement: p.hueco, label: p.nombre, code: p.codigo, object3d: node, current: true, body: p.cuerpo || '', full: isFull(p),
        slotLabel: p.hueco.startsWith('file:') ? p.nombre : undefined });
      slot.visible = true;
      syncOutfit(slot);
      sortSlots();
      if (figure.children.length !== before) frame(); // hueco nuevo: reencuadrar la figura
    } catch (err) { toast('No he podido cargar la pieza: ' + err.message, true); return; }
  }
  if (MIRRORS.some(([a]) => a === p.hueco)) mirrorAll();
  renderParts(); updateInfo();
  toast(`${huecoName(p.hueco)}: ${p.nombre}`);
}

async function deletePiece(p) {
  if (!confirm(`¿Borrar «${p.nombre}» de la biblioteca de piezas? No se puede deshacer.`)) return;
  await fetch(`${PIEZAS}/${p.id}`, { method: 'DELETE' });
  refreshPieces();
}

// ---------------------------------------------------------------- biblioteca por pasos (como el configurador de Funko)
// Tipo de cuerpo de una pieza: el que se guardó al grabarla o, si no hay, el que diga su código o nombre
function bodyOfText(txt) {
  const t = (txt || '').toLowerCase();
  if (/baby|bebe|infant|toddler/.test(t)) return 'B';
  if (/female|mujer|femenin/.test(t)) return 'F';
  if (/(^|[^e])male|hombre|masculin/.test(t)) return 'M';
  return '';
}
// Solo la ropa tiene la forma del cuerpo; pelos, gafas, accesorios y mascotas valen para los dos
// Tipo de cuerpo de una pieza: B (bebé) en cualquier hueco; F o M solo en la ropa, que tiene la forma del cuerpo
const pieceBody = (p) => {
  const g = genderOf(p);
  if (g === 'B') return 'B';
  return BODY_SLOTS.has(p.hueco) || isFull(p) ? g : '';
};
// Con cuerpo de bebé solo valen sus cabezas y bodis (sin pelo, gafas ni barba); accesorios y mascotas, siempre
const BABY_ONLY = new Set(['POPHead', 'POPTorso', 'POPLegs', 'POPHair', 'PopHairAddon', 'POPGlasses', 'POPBeard']);
function fitsWith(body, p) {
  if (!body) return true;
  const b = pieceBody(p);
  if (body === 'B') return b === 'B' || !(BABY_ONLY.has(p.hueco) || isFull(p));
  if (b === 'B') return false;
  return !b || b === body;
}
const STEPS = [
  { key: 'body', name: 'Cuerpo' },
  { key: 'head', name: 'Cabeza', slots: ['POPHead'] },
  { key: 'hair', name: 'Pelo', slots: ['POPHair', 'PopHairAddon'] },
  { key: 'glasses', name: 'Gafas', slots: ['POPGlasses'] },
  { key: 'beard', name: 'Barba', slots: ['POPBeard'] },
  { key: 'outfit', name: 'Trajes completos' },
  { key: 'torso', name: 'Parte de arriba', slots: ['POPTorso'] },
  { key: 'legs', name: 'Parte de abajo', slots: ['POPLegs'] },
  { key: 'acc', name: 'Accesorios', slots: ['POPAccessory1', 'POPAccessory2', 'POPAccessory3'] },
  { key: 'pets', name: 'Mascotas', slots: ['POPPetPreview', 'POPPetPreviewSecondary', 'POPPet1', 'POPPet2'] },
  { key: 'packs', name: 'Packs', slots: ['POPAttachPackPreview', 'POPAttachPackPreviewSecondary'] },
  { key: 'other', name: 'Otras' },
  { key: 'all', name: 'Todo' },
];
const KNOWN_SLOTS = new Set(STEPS.flatMap((st) => st.slots || []));
// Traje completo: marcado al grabarlo (Funko ocultaba las piernas) o con un hueco propio de traje
const isFull = (p) => !!p.completo || /outfit|fullbody|full_body|costume|onesie|jumpsuit/i.test(p.hueco);
const inStep = (st, p) => {
  if (st.key === 'all') return true;
  if (st.key === 'outfit') return isFull(p);
  if (isFull(p)) return false;
  if (st.key === 'other') return !KNOWN_SLOTS.has(p.hueco);
  return (st.slots || []).includes(p.hueco);
};
const lsGet = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };
let libStep = lsGet('fukno.paso', 'body');
let libBody = lsGet('fukno.cuerpo', '');
const fitsBody = (p) => fitsWith(libBody, p);
// Pasos que se muestran: Cuerpo y Todo siempre; el resto, solo si tienen piezas
const visibleSteps = () => STEPS.filter((st) => st.key === 'body' || st.key === 'all' || piezas.some((p) => !dupIds.has(p.id) && inStep(st, p) && fitsBody(p)));
function goStep(key) {
  libStep = key; lsSet('fukno.paso', key);
  $('#pieceSearch').value = '';
  renderPieces();
  $('#pieceGrid').scrollTop = 0;
}

function renderPieces() {
  const grid = $('#pieceGrid');
  if (!grid) return;
  const bar = $('#libSteps'), head = $('#libHead');
  if (!piezasOk) {
    bar.innerHTML = ''; head.innerHTML = '';
    grid.innerHTML = '<p class="note">Biblioteca de piezas no disponible (¿web sin servidor?).</p>';
    return;
  }
  const steps = visibleSteps();
  if (!steps.some((st) => st.key === libStep)) libStep = 'body';
  const idx = steps.findIndex((st) => st.key === libStep);
  const st = steps[idx];

  // Barra de pasos
  bar.innerHTML = '';
  steps.forEach((x, i) => {
    const b = document.createElement('button');
    b.className = 'stepchip' + (x.key === libStep ? ' on' : '');
    const n = x.key === 'body' ? '' : ` <small>${piezas.filter((p) => !dupIds.has(p.id) && inStep(x, p) && fitsBody(p)).length}</small>`;
    b.innerHTML = (x.key === 'all' ? '' : `${i + 1} · `) + x.name + n;
    b.onclick = () => goStep(x.key);
    bar.append(b);
  });

  // Cabecera del paso con anterior / siguiente
  head.innerHTML = '';
  const prev = document.createElement('button'); prev.className = 'mini'; prev.textContent = '‹ Anterior';
  prev.disabled = idx <= 0; prev.onclick = () => goStep(steps[idx - 1].key);
  const title = document.createElement('b');
  title.textContent = st.key === 'all' ? 'Todas las piezas' : `Paso ${idx + 1} de ${steps.length - 1} · ${st.name}`;
  const next = document.createElement('button'); next.className = 'mini primary'; next.textContent = 'Siguiente ›';
  next.disabled = idx >= steps.length - 1 || steps[idx + 1].key === 'all';
  next.onclick = () => goStep(steps[idx + 1].key);
  head.append(prev, title, next);

  const q = $('#pieceSearch').value.trim().toLowerCase();
  $('#pieceSearch').style.display = st.key === 'body' ? 'none' : '';
  const cl = $('#clearLib');
  grid.innerHTML = '';

  if (st.key === 'body') {
    cl.disabled = !piezas.length; cl.textContent = 'Borrar todas';
    grid.classList.remove('grouped'); grid.classList.add('bodies');
    for (const k of ['F', 'M', 'B', '']) {
      const n = piezas.filter((p) => !dupIds.has(p.id) && fitsWith(k, p)).length;
      const b = document.createElement('button');
      b.className = 'bodyopt' + (libBody === k ? ' on' : '');
      b.innerHTML = `<span>${{ F: '♀', M: '♂', B: '👶', '': '⚥' }[k]}</span><b>${BODIES[k]}</b><small>${n} pieza${n === 1 ? '' : 's'}</small>`;
      b.onclick = () => { libBody = k; lsSet('fukno.cuerpo', k); const s2 = visibleSteps(); goStep((s2[1] || s2[0]).key); };
      grid.append(b);
    }
    const note = document.createElement('p'); note.className = 'note';
    note.textContent = 'Elige el tipo de cuerpo y avanza por los pasos: en cada uno solo verás las piezas que encajan. Con Bebé solo salen sus cabezas y bodis, además de accesorios y mascotas.';
    grid.append(note);
    return;
  }
  grid.classList.remove('bodies', 'grouped');
  const list = filteredPieces();
  cl.disabled = !list.length;
  cl.textContent = st.key !== 'all' || q || libBody ? `Borrar estas (${list.length})` : 'Borrar todas';
  if (!list.length) { grid.innerHTML = `<p class="note">${piezas.length ? 'No hay piezas en este paso.' : 'Aún no hay piezas. Se guardan solas al recibir o cargar figuras.'}</p>`; return; }
  const rules = CATS[st.key];
  if (!rules || q) { renderPieceItems(grid, list); return; }
  // Desplegables por categoría, en el orden de las reglas; «Otros» al final
  const groups = new Map([...rules.map(([n]) => [n, []]), [OTHER, []]]);
  for (const p of list) groups.get(categoryOf(st.key, p)).push(p);
  const used = [...groups].filter(([, v]) => v.length);
  if (used.length < 2) { renderPieceItems(grid, list); return; }
  grid.classList.add('grouped');
  const openKey = `fukno.abiertos.${st.key}`;
  const opened = new Set(JSON.parse(lsGet(openKey, '[]')));
  for (const [name, items] of used) {
    const det = document.createElement('details');
    det.className = 'pcat';
    det.open = opened.has(name);
    det.innerHTML = `<summary>${name} <small>${items.length}</small></summary>`;
    const sub = document.createElement('div'); sub.className = 'pgrid';
    renderPieceItems(sub, items);
    det.append(sub);
    det.addEventListener('toggle', () => {
      if (det.open) opened.add(name); else opened.delete(name);
      lsSet(openKey, JSON.stringify([...opened]));
    });
    grid.append(det);
  }
}

function filteredPieces() {
  const st = STEPS.find((x) => x.key === libStep) || STEPS[STEPS.length - 1];
  const q = $('#pieceSearch').value.trim().toLowerCase();
  const rank = (h) => { const i = ORDER.indexOf(slotKey(h)); return i < 0 ? 99 : i; };
  if (st.key === 'body') return piezas.slice();
  const PET2 = 'POPPetPreviewSecondary';
  const pet1Codes = new Set(piezas.filter((p) => p.hueco === 'POPPetPreview').map((p) => p.codigo));
  return piezas
    .filter((p) => !(p.hueco === PET2 && pet1Codes.has(p.codigo))) // misma mascota en los dos huecos: se muestra una vez
    .filter((p) => !dupIds.has(p.id)) // misma forma que otra pieza (solo cambia la textura)
    .filter((p) => inStep(st, p) && fitsBody(p) && (!q || p.nombre.toLowerCase().includes(q) || huecoName(p.hueco).toLowerCase().includes(q)))
    .sort((a, b) => rank(a.hueco) - rank(b.hueco) || a.nombre.localeCompare(b.nombre, 'es'));
}

function renderPieceItems(grid, list) {
  for (const p of list) {
    const it = document.createElement('div');
    const inFig = findInFigure(p);
    const active = inFig && inFig.slot.visible && inFig.slot.userData.sel === inFig.i;
    it.className = 'pitem' + (active ? ' on' : inFig ? ' in' : '');
    it.title = `${huecoName(p.hueco)} · ${p.nombre}\n${(p.triangulos || 0).toLocaleString('es-ES')} triángulos\nClic: ponérsela a la figura`;
    const img = document.createElement('img');
    img.alt = '';
    img.loading = 'lazy';
    if (p.miniatura) img.src = `${PIEZAS}/${p.id}.png`;
    const tag = document.createElement('small'); tag.textContent = huecoName(p.hueco);
    const nm = document.createElement('span'); nm.textContent = p.nombre;
    const del = document.createElement('button'); del.className = 'pdel'; del.textContent = '✕'; del.title = 'Borrar de la biblioteca';
    del.onclick = (e) => { e.stopPropagation(); deletePiece(p); };
    it.append(img, tag, nm, del);
    it.onclick = () => addPieceToFigure(p);
    grid.append(it);
  }
}

// Limpiar la figura actual (no toca la biblioteca)
$('#clearFig').onclick = () => {
  if (!figure.children.length) return;
  clearFigure();
  $('#figName').value = '';
  $('#gizmo').style.display = 'none';
  renderParts(); updateInfo();
  toast('Figura vacía. Las piezas siguen en la biblioteca.');
};

// Borrar de la biblioteca las piezas de la lista (todas, o las del filtro actual)
$('#clearLib').onclick = async () => {
  const list = filteredPieces();
  if (!list.length) return;
  const filtered = list.length !== piezas.length;
  const what = filtered ? `estas ${list.length} piezas (las del filtro actual)` : `las ${list.length} piezas de la biblioteca`;
  if (!confirm(`¿Borrar ${what} del NAS?\n\nNo se puede deshacer. La figura que tienes en pantalla no cambia.`)) return;
  let ok = 0;
  for (const p of list) {
    const r = await fetch(`${PIEZAS}/${p.id}`, { method: 'DELETE' }).catch(() => null);
    if (r && r.ok) ok++;
  }
  toast(ok === list.length ? `${ok} pieza${ok === 1 ? '' : 's'} borrada${ok === 1 ? '' : 's'}` : `Borradas ${ok} de ${list.length}`, ok !== list.length);
  refreshPieces();
};
$('#pieceSearch').addEventListener('input', renderPieces);

// ---------------------------------------------------------------- recepción desde Funko
function defaultNameFromParts() {
  const want = ['POPTorso', 'POPLegs', 'POPHair', 'POPAccessory1'];
  const bits = want.map((pl) => figure.children.find((s) => s.userData.placement === pl)).filter(Boolean)
    .map((s) => (activeOf(s).userData.label || '').split(' - ')[0]).filter(Boolean).slice(0, 3);
  const fecha = new Date().toLocaleDateString('es-ES');
  return (bits.length ? bits.join(' + ') : 'Figura Funko') + ` (${fecha})`;
}

addEventListener('message', async (ev) => {
  if (!ev.data || ev.data.type !== 'fukno-glb' || !(ev.data.buffer instanceof ArrayBuffer)) return;
  if (!FUNKO_ORIGIN.test(ev.origin)) return;
  try {
    const glbBytes = new Uint8Array(ev.data.buffer.slice(0));
    const { slots, variants } = await loadFiguraGLB(ev.data.buffer);
    const name = defaultNameFromParts();
    $('#figName').value = name;
    const extra = variants > slots ? ` y ${variants - slots} variantes` : '';
    toast(`Figura recibida de Funko: ${slots} piezas${extra}`);
    try { await saveFigure(name, glbBytes); refreshLibrary(); toast(`Recibida${extra ? ' con variantes' : ''} y guardada como «${name}»`); }
    catch { toast('Figura recibida, pero no se ha podido guardar en la biblioteca', true); }
  } catch (err) { toast('No he podido leer la figura recibida: ' + err.message, true); }
});
// Abierta por el marcador: '#funko' o '?t=...' (el '#' puede perderse si Cloudflare Access pide login por el camino)
if ((location.hash === '#funko' || /[?&]t=\d+/.test(location.search)) && window.opener) {
  window.opener.postMessage({ type: 'fukno-ready' }, '*');
  history.replaceState(null, '', location.pathname);
}

// ---------------------------------------------------------------- marcador
(async () => {
  const a = $('#bookmarklet');
  try {
    const src = await (await fetch('./extractor.js', { cache: 'no-store' })).text();
    const url = location.origin + location.pathname.replace(/[^/]*$/, '');
    a.href = 'javascript:' + encodeURIComponent(src.replace('__FUKNO_URL__', url));
    a.onclick = (e) => { e.preventDefault(); toast('Arrástrame a la barra de marcadores y púlsame en la web de Funko'); };
  } catch { a.textContent = 'Marcador no disponible'; }
})();

// ---------------------------------------------------------------- arrastrar y soltar
const drop = $('#drop');
drop.onclick = () => $('#files').click();
$('#files').onchange = (e) => { loadFiles(e.target.files); e.target.value = ''; };
for (const t of [drop, canvas]) {
  t.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  t.addEventListener('dragleave', () => drop.classList.remove('over'));
  t.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files.length) loadFiles(e.dataTransfer.files); });
}

// ---------------------------------------------------------------- avisos
let toastTimer;
function toast(msg, err = false) {
  const t = $('#toast');
  t.textContent = msg; t.classList.toggle('err', err); t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3500);
}

resize();
updateInfo();
refreshLibrary();
refreshPieces();
window.__fukno = { figure, loadFiguraGLB, figureToGLB, bakeTriangles, stlFromTriangles, printTransform, setVariant };
