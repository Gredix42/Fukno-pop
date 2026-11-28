// Fukno POP · huella de forma de una pieza
//
// Funko repite el mismo modelo con texturas distintas (p. ej. «Skinny Jeans - Blue» y «- Dark Blue»).
// Como Fukno POP solo usa la forma, esas piezas son la misma para imprimir. La huella sirve para
// detectarlo sin tener la otra pieza cargada:
//   · v  : número de vértices
//   · bb : caja envolvente [minX, minY, minZ, maxX, maxY, maxZ]
//   · occ: rejilla de 16×16×16 dentro de la caja, con un bit por celda ocupada por algún vértice (base64)
// Dos piezas son la misma si tienen casi los mismos vértices, la misma caja (±1 %) y sus rejillas
// coinciden al menos un 97 %. Con las piezas reales de Funko, las repetidas dan 99-100 % y las que
// solo se parecen (dos perros, dos chaquetas…) se quedan por debajo del 94 %.
//
// No depende de nada: lo usa la web (app.js) y también se puede probar con Node.

const G = 16;
const SAME_GRID = 0.97;
const TOL = 0.01;

const toB64 = (bytes) => {
  if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
};
const fromB64 = (str) => {
  if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(str, 'base64'));
  const s = atob(str);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
};

// positions: lista plana x,y,z (Float32Array o array) en el espacio de la figura
export function fingerprint(positions) {
  const n = Math.floor(positions.length / 3);
  if (!n) return null;
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n * 3; i += 3) {
    for (let k = 0; k < 3; k++) { const v = positions[i + k]; if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v; }
  }
  const ext = [0, 1, 2].map((k) => Math.max(mx[k] - mn[k], 1e-9));
  const bits = new Uint8Array((G * G * G) / 8);
  for (let i = 0; i < n * 3; i += 3) {
    const c = [0, 1, 2].map((k) => Math.min(G - 1, Math.max(0, Math.floor(((positions[i + k] - mn[k]) / ext[k]) * G))));
    const idx = (c[0] * G + c[1]) * G + c[2];
    bits[idx >> 3] |= 1 << (idx & 7);
  }
  const r = (x) => Math.round(x * 1e5) / 1e5;
  return { v: n, bb: [...mn, ...mx].map(r), occ: toB64(bits) };
}

export function sameShape(a, b) {
  if (!a || !b || !a.occ || !b.occ) return false;
  if (Math.abs(a.v - b.v) > TOL * Math.max(a.v, b.v)) return false;
  const size = Math.max(...[0, 1, 2].map((k) => Math.max(a.bb[k + 3] - a.bb[k], b.bb[k + 3] - b.bb[k])));
  for (let k = 0; k < 6; k++) if (Math.abs(a.bb[k] - b.bb[k]) > TOL * size) return false;
  const A = fromB64(a.occ), B = fromB64(b.occ);
  let and = 0, or = 0;
  for (let i = 0; i < A.length; i++) {
    let x = A[i] & B[i], y = A[i] | B[i];
    while (x) { and += x & 1; x >>= 1; }
    while (y) { or += y & 1; y >>= 1; }
  }
  return or > 0 && and / or >= SAME_GRID;
}
