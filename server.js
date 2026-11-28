// Fukno POP · servidor
// Sirve la web (carpeta public/) y guarda en /data la biblioteca de figuras y la de piezas.
// Sin dependencias: solo Node.js.
//
// Figuras
//   GET    /api/figuras            -> lista de figuras guardadas
//   POST   /api/figuras            -> guarda una figura (cuerpo: GLB; cabeceras X-Nombre y X-Piezas opcionales)
//   GET    /api/figuras/:id.glb    -> descarga el GLB
//   PATCH  /api/figuras/:id        -> renombra ({"nombre": "..."})
//   DELETE /api/figuras/:id        -> borra
//
// Piezas (una pieza = una variante de un hueco: unas piernas, un pelo, una mascota…)
//   GET    /api/piezas             -> lista de piezas (sin geometría)
//   POST   /api/piezas             -> guarda una pieza (cuerpo: GLB; cabeceras X-Hueco, X-Codigo, X-Nombre, X-Triangulos X-Cuerpo opcional: F, M o B (bebé), y X-Completo: 1 si es un traje completo)
//                                     si ya existe la misma pieza (hueco + código) no la duplica
//   GET    /api/piezas/:id.glb     -> geometría de la pieza
//   PUT    /api/piezas/:id.png     -> sube la miniatura (cuerpo: PNG)
//   GET    /api/piezas/:id.png     -> miniatura
//   DELETE /api/piezas/:id         -> borra
//
// GET /api/version -> versión de Fukno POP (la de package.json)
import http from 'node:http';
import fs from 'node:fs/promises';
import { createReadStream, existsSync, mkdirSync, accessSync, constants, readFileSync } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.PORT || 8080);
const DATA = process.env.DATA_DIR || '/data';
const MAX_BYTES = Number(process.env.MAX_MB || 80) * 1024 * 1024;
const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const FIG = path.join(DATA, 'figuras');
const PIE = path.join(DATA, 'piezas');
const VERSION = (() => {
  try { return JSON.parse(readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'package.json'), 'utf8')).version || '?'; }
  catch { return '?'; }
})();
try {
  mkdirSync(FIG, { recursive: true });
  mkdirSync(PIE, { recursive: true });
  accessSync(FIG, constants.W_OK);
  accessSync(PIE, constants.W_OK);
} catch (err) {
  console.error(`No puedo escribir en la carpeta de datos (${DATA}): ${err.message}`);
  console.error('Con Docker, dale permisos al usuario del contenedor (uid 1000):  sudo chown -R 1000:1000 ./data');
  process.exit(1);
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json',
};

const send = (res, code, body, type = 'application/json; charset=utf-8') => {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const sendFile = (res, file, type, cache = 'no-store') => {
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': cache });
  createReadStream(file).pipe(res);
};
const validId = (id) => /^[a-z0-9-]{8,40}$/.test(id);
const isGLB = (buf) => buf.length >= 20 && buf.readUInt32LE(0) === 0x46546c67;
// Huella de forma (ver public/huella.js): { v, bb[6], occ base64 }. Se valida antes de guardarla.
const cleanHuella = (h) => {
  try {
    if (typeof h === 'string') h = JSON.parse(h);
    if (!h || !Number.isFinite(h.v) || !Array.isArray(h.bb) || h.bb.length !== 6 || !h.bb.every(Number.isFinite)) return null;
    if (typeof h.occ !== 'string' || h.occ.length > 1000 || !/^[A-Za-z0-9+/=]+$/.test(h.occ)) return null;
    return { v: Math.round(h.v), bb: h.bb.map(Number), occ: h.occ };
  } catch { return null; }
};
const isPNG = (buf) => buf.length > 8 && buf.readUInt32BE(0) === 0x89504e47;
const header = (req, name, fallback = '') => {
  try { return decodeURIComponent(req.headers[name] || '') || fallback; } catch { return fallback; }
};

async function readBody(req, limit) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw Object.assign(new Error('Archivo demasiado grande'), { status: 413 });
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

async function listMeta(dir) {
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith('.json'));
  const out = [];
  for (const f of files) {
    try { out.push(JSON.parse(await fs.readFile(path.join(dir, f), 'utf8'))); } catch { /* ignorar */ }
  }
  return out.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
}

// ---------------------------------------------------------------- figuras
async function apiFiguras(req, res, raw) {
  const metaPath = (id) => path.join(FIG, id + '.json');
  const glbPath = (id) => path.join(FIG, id + '.glb');

  if (!raw) {
    if (req.method === 'GET') return send(res, 200, await listMeta(FIG));
    if (req.method === 'POST') {
      const body = await readBody(req, MAX_BYTES);
      if (!isGLB(body)) return send(res, 400, { error: 'No es un GLB válido' });
      const id = new Date().toISOString().slice(0, 10) + '-' + crypto.randomBytes(4).toString('hex');
      let piezas = [];
      try { piezas = JSON.parse(header(req, 'x-piezas', '[]')); } catch { /* sin piezas */ }
      const meta = { id, nombre: header(req, 'x-nombre', 'Figura sin nombre').slice(0, 120), fecha: new Date().toISOString(), bytes: body.length, piezas: piezas.slice(0, 60) };
      await fs.writeFile(glbPath(id), body);
      await fs.writeFile(metaPath(id), JSON.stringify(meta, null, 2));
      return send(res, 201, meta);
    }
    return send(res, 405, { error: 'Método no permitido' });
  }

  const id = raw.replace(/\.glb$/, '');
  if (!validId(id) || !existsSync(metaPath(id))) return send(res, 404, { error: 'Figura no encontrada' });
  if (req.method === 'GET' && raw.endsWith('.glb')) return sendFile(res, glbPath(id), 'model/gltf-binary');
  if (req.method === 'GET') return send(res, 200, await fs.readFile(metaPath(id), 'utf8'));
  if (req.method === 'PATCH') {
    const { nombre } = JSON.parse((await readBody(req, 64 * 1024)).toString('utf8') || '{}');
    const meta = JSON.parse(await fs.readFile(metaPath(id), 'utf8'));
    if (typeof nombre === 'string' && nombre.trim()) meta.nombre = nombre.trim().slice(0, 120);
    await fs.writeFile(metaPath(id), JSON.stringify(meta, null, 2));
    return send(res, 200, meta);
  }
  if (req.method === 'DELETE') {
    await fs.rm(glbPath(id), { force: true });
    await fs.rm(metaPath(id), { force: true });
    return send(res, 200, { ok: true });
  }
  return send(res, 405, { error: 'Método no permitido' });
}

// ---------------------------------------------------------------- piezas
async function apiPiezas(req, res, raw) {
  const p = (id, ext) => path.join(PIE, id + ext);

  if (!raw) {
    if (req.method === 'GET') return send(res, 200, await listMeta(PIE));
    if (req.method === 'POST') {
      const hueco = header(req, 'x-hueco').slice(0, 80);
      const codigo = header(req, 'x-codigo').slice(0, 200);
      if (!hueco || !codigo) return send(res, 400, { error: 'Faltan X-Hueco o X-Codigo' });
      // Misma pieza (hueco + código) -> mismo id: no se duplica
      const id = 'p-' + crypto.createHash('sha1').update(hueco + '|' + codigo).digest('hex').slice(0, 20);
      if (existsSync(p(id, '.json'))) {
        await readBody(req, MAX_BYTES); // vaciar la petición
        return send(res, 200, { ...JSON.parse(await fs.readFile(p(id, '.json'), 'utf8')), existente: true });
      }
      const body = await readBody(req, MAX_BYTES);
      if (!isGLB(body)) return send(res, 400, { error: 'No es un GLB válido' });
      const meta = {
        id, hueco, codigo,
        nombre: header(req, 'x-nombre', codigo).slice(0, 160),
        triangulos: Number(req.headers['x-triangulos']) || 0,
        cuerpo: /^[FMB]$/.test(header(req, 'x-cuerpo')) ? header(req, 'x-cuerpo') : '',
        completo: header(req, 'x-completo') === '1', // traje completo (arriba + abajo en una pieza)
        huella: cleanHuella(header(req, 'x-huella')),
        fecha: new Date().toISOString(), bytes: body.length, miniatura: false,
      };
      await fs.writeFile(p(id, '.glb'), body);
      await fs.writeFile(p(id, '.json'), JSON.stringify(meta, null, 2));
      return send(res, 201, meta);
    }
    return send(res, 405, { error: 'Método no permitido' });
  }

  const ext = path.extname(raw);
  const id = raw.slice(0, raw.length - ext.length);
  if (!validId(id) || !existsSync(p(id, '.json'))) return send(res, 404, { error: 'Pieza no encontrada' });

  if (ext === '.glb' && req.method === 'GET') return sendFile(res, p(id, '.glb'), 'model/gltf-binary');
  if (ext === '.png' && req.method === 'GET') {
    if (!existsSync(p(id, '.png'))) return send(res, 404, { error: 'Sin miniatura' });
    return sendFile(res, p(id, '.png'), 'image/png', 'public, max-age=86400');
  }
  if (ext === '.png' && req.method === 'PUT') {
    const body = await readBody(req, 2 * 1024 * 1024);
    if (!isPNG(body)) return send(res, 400, { error: 'No es un PNG' });
    await fs.writeFile(p(id, '.png'), body);
    const meta = JSON.parse(await fs.readFile(p(id, '.json'), 'utf8'));
    meta.miniatura = true;
    await fs.writeFile(p(id, '.json'), JSON.stringify(meta, null, 2));
    return send(res, 200, meta);
  }
  if (!ext && req.method === 'GET') return send(res, 200, await fs.readFile(p(id, '.json'), 'utf8'));
  if (!ext && req.method === 'PATCH') { // completar datos de piezas antiguas (de momento, la huella)
    const body = JSON.parse((await readBody(req, 64 * 1024)).toString('utf8') || '{}');
    const meta = JSON.parse(await fs.readFile(p(id, '.json'), 'utf8'));
    const h = cleanHuella(body.huella);
    if (h) meta.huella = h;
    await fs.writeFile(p(id, '.json'), JSON.stringify(meta, null, 2));
    return send(res, 200, meta);
  }
  if (!ext && req.method === 'DELETE') {
    for (const e of ['.glb', '.png', '.json']) await fs.rm(p(id, e), { force: true });
    return send(res, 200, { ok: true });
  }
  return send(res, 405, { error: 'Método no permitido' });
}

// ---------------------------------------------------------------- estáticos
async function staticFile(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC)) return send(res, 403, 'Prohibido', 'text/plain');
  try {
    const st = await fs.stat(file);
    if (!st.isFile()) throw new Error();
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': rel.startsWith('/vendor/') ? 'public, max-age=604800' : 'no-cache',
    });
    createReadStream(file).pipe(res);
  } catch {
    send(res, 404, 'No encontrado', 'text/plain; charset=utf-8');
  }
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts[0] === 'api') {
      if (parts[1] === 'figuras') return await apiFiguras(req, res, parts[2]);
      if (parts[1] === 'piezas') return await apiPiezas(req, res, parts[2]);
      if (parts[1] === 'version') return send(res, 200, { version: VERSION });
      return send(res, 404, { error: 'No encontrado' });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Método no permitido' });
    return await staticFile(req, res, url);
  } catch (err) {
    console.error(err);
    send(res, err.status || 500, { error: err.message || 'Error interno' });
  }
}).listen(PORT, () => console.log(`Fukno POP escuchando en :${PORT} (datos en ${DATA})`));
