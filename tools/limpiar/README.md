# fukno-limpiar

Script opcional para el **modo manual**: deja una pieza suelta de Pop! Yourself (`.gltf` + `.bin` o `.glb`) lista para Blender o para el laminador. No hace falta para usar la web.

- Descomprime Draco y meshopt.
- Quita texturas y materiales (para imprimir solo hace falta la geometría).

```bash
cd tools/limpiar
npm install
node fukno-limpiar.mjs CZ-Blank_Female_Grey_V3.gltf cuerpo.glb
node fukno-limpiar.mjs CZ-94980_BAP_HAIR_FM_MessyBun-BK.gltf pelo.glb
```

El `.bin` tiene que estar en la misma carpeta que el `.gltf`.
