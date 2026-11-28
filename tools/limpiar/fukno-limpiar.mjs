// fukno-limpiar.mjs — deja un modelo de Pop! Yourself listo para Blender/laminador.
// Uso:  node fukno-limpiar.mjs <entrada.gltf|.glb> <salida.glb>
//  - Acepta .gltf + .bin (piezas personalizadas) y .glb (piezas base, aunque vengan con extensión .gltf).
//  - Descomprime Draco y meshopt.
//  - Quita texturas y materiales: para imprimir solo hace falta la geometría,
//    así no necesitas descargar los .webp/.ktx2/.jpg.
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder } from 'meshoptimizer';

const [, , input, output] = process.argv;
if (!input || !output) {
  console.error('Uso: node fukno-limpiar.mjs <entrada.gltf|.glb> <salida.glb>');
  process.exit(1);
}

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'meshopt.decoder': MeshoptDecoder,
});

const raw = fs.readFileSync(input);
const isGLB = raw.subarray(0, 4).toString('latin1') === 'glTF';
let doc;

if (isGLB) {
  doc = await io.readBinary(new Uint8Array(raw));
} else {
  // glTF en JSON: quitamos las referencias a texturas antes de leerlo
  const json = JSON.parse(raw.toString('utf8'));
  const TEX_EXT = ['KHR_texture_basisu', 'EXT_texture_webp', 'KHR_texture_transform'];
  delete json.images;
  delete json.textures;
  delete json.samplers;
  for (const m of json.materials || []) {
    if (m.pbrMetallicRoughness) {
      delete m.pbrMetallicRoughness.baseColorTexture;
      delete m.pbrMetallicRoughness.metallicRoughnessTexture;
    }
    delete m.normalTexture;
    delete m.occlusionTexture;
    delete m.emissiveTexture;
  }
  for (const key of ['extensionsUsed', 'extensionsRequired']) {
    if (json[key]) json[key] = json[key].filter((e) => !TEX_EXT.includes(e));
  }
  const resources = {};
  const dir = path.dirname(input);
  for (const b of json.buffers || []) {
    if (b.uri && !b.uri.startsWith('data:')) {
      resources[b.uri] = new Uint8Array(fs.readFileSync(path.join(dir, decodeURIComponent(b.uri))));
    }
  }
  doc = await io.readJSON({ json, resources });
}

// Fuera texturas y extensiones de compresión
for (const t of doc.getRoot().listTextures()) t.dispose();
for (const ext of doc.getRoot().listExtensionsUsed()) {
  if (['KHR_draco_mesh_compression', 'EXT_meshopt_compression', 'KHR_meshopt_compression',
       'KHR_texture_basisu', 'EXT_texture_webp'].includes(ext.extensionName)) ext.dispose();
}
await doc.transform(dequantize());

await io.write(output, doc);
const meshes = doc.getRoot().listMeshes();
const tris = meshes.reduce((n, m) => n + m.listPrimitives().reduce((k, p) => {
  const idx = p.getIndices();
  return k + (idx ? idx.getCount() : p.getAttribute('POSITION').getCount()) / 3;
}, 0), 0);
console.log(`OK -> ${output}  (${meshes.length} mallas, ${Math.round(tris)} triángulos)`);
