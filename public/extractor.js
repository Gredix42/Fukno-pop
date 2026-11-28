/* Fukno POP · extractor (con grabación de variantes)
 * Se ejecuta como marcador en el configurador de Pop! Yourself (funko.com).
 *
 * 1er clic: activa la grabación y muestra un panel. Desde ese momento, cada
 *           pieza que te pruebes en el configurador se guarda ya colocada
 *           (lee la escena 3D de Babylon.js tal y como se ve en pantalla).
 * Panel:    "Descargar Fukno POP" manda la figura actual + todas las variantes
 *           probadas a la herramienta, como un GLB. "Parar" desactiva la grabación.
 * Si el navegador bloquea la ventana, descarga el GLB para arrastrarlo a la web.
 *
 * __FUKNO_URL__ lo sustituye la herramienta al generar el marcador.
 */
(() => {
  const TOOL = '__FUKNO_URL__';
  // Huecos que no forman parte de la figura. POPGrey es el cuerpo gris de muestra del paso
  // "Body & Tone" (con su propia cabeza): si se captura, se superpone al cuerpo real.
  const EXCLUDE = /^(POPGround|POPBox|POPBoxTexture|POPBlister|POPBlisterStrap|POPProtector|POPBacker|POPStickers|POPHolidayCalendar|POPEnvironment|POPGrey|POPOther|root|__root__)$/;
  // Las mascotas y packs se ven en los huecos de vista previa (los reales quedan desactivados)

  // Si ya está grabando, el marcador solo muestra el panel
  if (window.__fuknoRec) { window.__fuknoRec.show(); return; }

  // ---------------------------------------------------------------- visor 3D
  const findViewer = () => {
    const rootEl = [...document.querySelectorAll('*')].find((e) => e.__vue__);
    if (!rootEl) return null;
    const all = [];
    const collect = (vm) => { all.push(vm); (vm.$children || []).forEach(collect); };
    collect(rootEl.__vue__.$root);
    const viewer = all.find((vm) => vm.engine && vm.engine.scenes && vm.engine.scenes.length);
    if (!viewer) return null;
    const ctrl = viewer.controller || (all.find((vm) => vm.mainController) || {}).mainController;
    return { viewer, ctrl };
  };
  const found = findViewer();
  if (!found) { alert('Fukno: abre primero el configurador de Pop! Yourself y diseña tu figura.'); return; }
  const { viewer, ctrl } = found;

  const placementOf = (m) => {
    for (let p = m; p; p = p.parent) {
      const mm = /^([A-Za-z0-9]+)->/.exec(p.name || '');
      if (mm) return mm[1];
    }
    return null;
  };

  // Pieza elegida ahora mismo en cada hueco (código + nombre legible)
  const selection = () => {
    const out = {};
    try {
      (ctrl && ctrl.state || []).forEach((s) => {
        const d = s.component && s.component.description && s.component.description[0];
        out[s.placement.code] = { code: s.component.code, label: (d && (d.name || d.description)) || s.component.code };
      });
    } catch (e) { /* sin selección */ }
    return out;
  };

  // Tipo de cuerpo de la figura (F/M), deducido de los códigos del torso y las piernas.
  // Se guarda con cada pieza para que la biblioteca pueda filtrar como el configurador.
  const bodyOf = (sel) => {
    const txt = ['POPTorso', 'POPLegs', 'POPHead'].map((k) => sel[k] ? sel[k].code + ' ' + sel[k].label : '').join(' ').toLowerCase();
    if (/baby|bebe|infant|toddler/.test(txt)) return 'B';
    if (/female|mujer|femenin/.test(txt)) return 'F';
    if (/(^|[^e])male|hombre|masculin/.test(txt)) return 'M';
    return '';
  };

  // ¿Traje completo? Arriba y abajo en una sola pieza: va en el hueco del torso (o en uno propio
  // de traje) y Funko oculta las piernas mientras está puesto.
  const OUTFIT_RE = /outfit|fullbody|full_body|costume|onesie|jumpsuit/i;
  const isFullOutfit = (pl, vis) => (pl === 'POPTorso' || OUTFIT_RE.test(pl)) && !vis.has('POPLegs');

  // Mallas visibles agrupadas por hueco
  const visibleByPlacement = () => {
    const scene = viewer.engine.scenes[0];
    const map = new Map();
    for (const m of scene.meshes) {
      if (!m.isEnabled() || !m.isVisible || m.visibility === 0 || m.getTotalVertices() === 0) continue;
      const pl = placementOf(m);
      if (!pl || EXCLUDE.test(pl)) continue;
      if (!map.has(pl)) map.set(pl, []);
      map.get(pl).push(m);
    }
    return map;
  };

  // Geometría en coordenadas de mundo, pasada de Babylon (mano izq.) a glTF (mano der.)
  const bake = (meshes) => meshes.map((m) => {
    const local = m.getPositionData ? m.getPositionData(true, true) : m.getVerticesData('position');
    const w = m.computeWorldMatrix(true).m;
    const n = local.length / 3;
    const pos = new Float32Array(local.length);
    for (let i = 0; i < n; i++) {
      const x = local[i * 3], y = local[i * 3 + 1], z = local[i * 3 + 2];
      pos[i * 3] = x * w[0] + y * w[4] + z * w[8] + w[12];
      pos[i * 3 + 1] = x * w[1] + y * w[5] + z * w[9] + w[13];
      pos[i * 3 + 2] = -(x * w[2] + y * w[6] + z * w[10] + w[14]);
    }
    const det = w[0] * (w[5] * w[10] - w[6] * w[9]) - w[1] * (w[4] * w[10] - w[6] * w[8]) + w[2] * (w[4] * w[9] - w[5] * w[8]);
    const src = m.getIndices();
    let idx;
    if (src && src.length) idx = Uint32Array.from(src);
    else { idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i; }
    if (det > 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    return { pos, idx };
  }).filter((g) => g.pos.length);

  // ---------------------------------------------------------------- grabación
  // variants: Map<hueco, Map<código, {label, geoms}>>
  const variants = new Map();
  // hueco -> {code, ids, stable, sig, owner: Map<ids de mallas, código con el que aparecieron>}
  const track = new Map();
  const idsOf = (meshes) => meshes.map((m) => m.uniqueId).sort().join(',');
  // Huella de la geometría (caja envolvente): sirve para saber si la pieza ya ha terminado de
  // ajustarse a la cabeza o al cuerpo (morphs, huesos, animaciones de Funko)
  const sigOf = (geoms) => {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    let n = 0;
    for (const { pos } of geoms) {
      n += pos.length;
      for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { const v = pos[i + k]; if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v; }
    }
    return n + ':' + mn.concat(mx).map((v) => v.toFixed(4)).join(',');
  };

  const poll = () => {
    let sel;
    try { sel = selection(); } catch (e) { return; }
    const vis = visibleByPlacement();
    for (const [pl, meshes] of vis) {
      const s = sel[pl];
      const code = s ? s.code : pl;
      const ids = idsOf(meshes);
      const t = track.get(pl) || { code: null, ids: null, stable: 0, sig: null, owner: new Map() };
      track.set(pl, t);
      if (t.code !== code || t.ids !== ids) { t.code = code; t.ids = ids; t.stable = 0; t.sig = null; }
      else t.stable++;
      // Si el código cambia antes de que carguen las mallas nuevas, las que se ven son de la pieza anterior
      if (!t.owner.has(ids)) t.owner.set(ids, code);
      if (t.owner.get(ids) !== code) continue;
      if (t.stable < 2) continue;
      // Se vuelve a hornear mientras la pieza esté a la vista: se queda siempre la última versión,
      // ya ajustada a la cabeza y al cuerpo que tengas puestos en ese momento
      const geoms = bake(meshes);
      const sig = sigOf(geoms);
      if (sig !== t.sig) { t.sig = sig; continue; } // aún se está moviendo: esperar a la siguiente lectura
      if (!variants.has(pl)) variants.set(pl, new Map());
      const isNew = !variants.get(pl).has(code);
      variants.get(pl).set(code, { label: s ? s.label : pl, geoms, body: bodyOf(sel), full: isFullOutfit(pl, vis) });
      if (isNew) render();
    }
  };

  // ---------------------------------------------------------------- GLB
  const buildGLB = () => {
    const sel = selection();
    const vis = visibleByPlacement();
    const json = { asset: { version: '2.0', generator: 'Fukno POP extractor' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [] };
    const chunks = [];
    let offset = 0;
    const push = (arr, target) => {
      const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
      json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.byteLength, target });
      chunks.push(bytes); offset += bytes.byteLength;
      const pad = (4 - (offset % 4)) % 4; if (pad) { chunks.push(new Uint8Array(pad)); offset += pad; }
      return json.bufferViews.length - 1;
    };
    const addNode = (pl, label, code, current, geoms, body, full) => {
      const prims = [];
      for (const { pos, idx } of geoms) {
        const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { const v = pos[i + k]; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; }
        json.accessors.push({ bufferView: push(pos, 34962), componentType: 5126, count: pos.length / 3, type: 'VEC3', min, max });
        const a = json.accessors.length - 1;
        json.accessors.push({ bufferView: push(idx, 34963), componentType: 5125, count: idx.length, type: 'SCALAR' });
        prims.push({ attributes: { POSITION: a }, indices: json.accessors.length - 1 });
      }
      if (!prims.length) return;
      json.meshes.push({ name: pl, primitives: prims });
      json.nodes.push({ name: `${pl}:${code}`, mesh: json.meshes.length - 1, extras: { placement: pl, label, code, current, body: body || '', full: !!full } });
      json.scenes[0].nodes.push(json.nodes.length - 1);
    };
    // Figura actual (siempre se hornea en el momento de enviar)
    const currentCodes = {};
    for (const [pl, meshes] of vis) {
      const s = sel[pl];
      const code = s ? s.code : pl;
      currentCodes[pl] = code;
      addNode(pl, s ? s.label : pl, code, true, bake(meshes), bodyOf(sel), isFullOutfit(pl, vis));
    }
    // Variantes probadas
    for (const [pl, map] of variants) {
      for (const [code, v] of map) {
        if (currentCodes[pl] === code) continue;
        addNode(pl, v.label, code, false, v.geoms, v.body, v.full);
      }
    }
    if (!json.nodes.length) return null;
    json.buffers.push({ byteLength: offset });
    const enc = new TextEncoder().encode(JSON.stringify(json));
    const jsonLen = Math.ceil(enc.length / 4) * 4;
    const total = 28 + jsonLen + offset;
    const glb = new Uint8Array(total);
    const dv = new DataView(glb.buffer);
    dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
    dv.setUint32(12, jsonLen, true); dv.setUint32(16, 0x4e4f534a, true);
    glb.fill(0x20, 20, 20 + jsonLen); glb.set(enc, 20);
    let o = 20 + jsonLen;
    dv.setUint32(o, offset, true); dv.setUint32(o + 4, 0x004e4942, true); o += 8;
    for (const c of chunks) { glb.set(c, o); o += c.byteLength; }
    return glb;
  };

  const download = (glb, name) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' }));
    a.download = name + '.glb';
    document.body.appendChild(a); a.click(); a.remove();
  };

  const send = () => {
    poll();
    const glb = buildGLB();
    if (!glb) { setMsg('No hay piezas visibles que enviar.'); return; }
    const name = 'fukno-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    if (!TOOL || TOOL.indexOf('__FUKNO') === 0) { download(glb, name); return; }
    // ?t=... obliga a recargar la pestaña de Fukno si ya estaba abierta (si no, no respondería)
    const win = window.open(TOOL + (TOOL.includes('?') ? '&' : '?') + 't=' + Date.now() + '#funko', 'fukno-stl');
    if (!win) { setMsg('Ventana bloqueada: descargo el GLB para que lo arrastres a la web.'); download(glb, name); return; }
    const origin = new URL(TOOL, location.href).origin;
    let sent = false;
    const onMsg = (ev) => {
      if (ev.source !== win || !ev.data || ev.data.type !== 'fukno-ready' || sent) return;
      sent = true;
      window.removeEventListener('message', onMsg);
      const copy = glb.slice().buffer;
      win.postMessage({ type: 'fukno-glb', name, buffer: copy }, origin, [copy]);
      setMsg('Enviado a Fukno ✔');
    };
    window.addEventListener('message', onMsg);
    setMsg('Enviando…');
    setTimeout(() => {
      if (sent) return;
      window.removeEventListener('message', onMsg);
      setMsg('La web no ha respondido: descargo el GLB.');
      download(glb, name);
    }, 20000);
  };

  // ---------------------------------------------------------------- panel
  const NAMES = { POPHead: 'Cabeza', POPHair: 'Pelo', POPGlasses: 'Gafas', POPBeard: 'Barba', POPTorso: 'Parte de arriba', POPLegs: 'Parte de abajo', POPAccessory1: 'Accesorio 1', POPAccessory2: 'Accesorio 2', POPAccessory3: 'Accesorio 3', POPPetPreview: 'Mascota 1', POPPetPreviewSecondary: 'Mascota 2', POPAttachPackPreview: 'Pack 1', POPAttachPackPreviewSecondary: 'Pack 2' };
  const box = document.createElement('div');
  box.id = 'fukno-panel';
  box.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;width:260px;background:#161b22;color:#e6edf3;border:2px solid #ff9800;border-radius:12px;padding:12px;font:13px/1.4 Segoe UI,system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.5)';
  box.innerHTML = '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><span style="width:9px;height:9px;border-radius:50%;background:#f85149;box-shadow:0 0 8px #f85149"></span><b style="flex:1">Fukno · grabando</b><button data-a="min" title="Minimizar" style="all:unset;cursor:pointer;color:#8b949e">▁</button></div>'
    + '<div data-r="body"><div data-r="list" style="color:#8b949e;margin-bottom:8px">Pruébate piezas en el configurador: cada una se guarda ya colocada.</div>'
    + '<div style="display:flex;gap:6px"><button data-a="send" style="flex:1;cursor:pointer;background:linear-gradient(135deg,#ffe066,#ff9800 55%,#d84315);color:#1b1300;font-weight:700;border:0;border-radius:8px;padding:7px;font-weight:600">Descargar Fukno POP</button><button data-a="stop" style="cursor:pointer;background:#21262d;color:#e6edf3;border:1px solid #30363d;border-radius:8px;padding:7px">Parar</button></div>'
    + '<div data-r="msg" style="color:#8b949e;font-size:12px;margin-top:6px"></div></div>';
  document.body.appendChild(box);
  const $ = (r) => box.querySelector(`[data-r="${r}"]`);
  const setMsg = (t) => { $('msg').textContent = t; };
  function render() {
    const rows = [...variants].map(([pl, m]) => `<div><b style="color:#e6edf3">${NAMES[pl] || pl}</b>: ${m.size} variante${m.size === 1 ? '' : 's'}</div>`);
    $('list').innerHTML = rows.length ? rows.join('') : 'Pruébate piezas en el configurador: cada una se guarda ya colocada.';
  }
  const timer = setInterval(poll, 500);
  const stop = () => { clearInterval(timer); box.remove(); delete window.__fuknoRec; };
  box.addEventListener('click', (e) => {
    const a = e.target.dataset.a;
    if (a === 'send') send();
    if (a === 'stop') { if (confirm('¿Parar la grabación? Se perderán las variantes no enviadas.')) stop(); }
    if (a === 'min') { const b = $('body'); b.style.display = b.style.display === 'none' ? '' : 'none'; }
  });
  window.__fuknoRec = { show: () => { box.style.display = ''; $('body').style.display = ''; }, send, stop, variants };
  poll();
})();
