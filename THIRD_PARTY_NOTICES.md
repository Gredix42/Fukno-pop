# Software de terceros

La carpeta `public/vendor/` incluye estas librerías, sin modificar, para que la web funcione sin internet:

| Librería | Archivos | Licencia |
|---|---|---|
| [three.js](https://github.com/mrdoob/three.js) r187 | `three.module.js`, `three.core.js`, `addons/controls/*`, `addons/loaders/*`, `addons/utils/*` | MIT · © 2010-2026 three.js authors |
| [meshoptimizer](https://github.com/zeux/meshoptimizer) (decodificador) | `addons/libs/meshopt_decoder.module.js` | MIT · © 2016-2026 Arseny Kapoulkine |
| [Draco](https://github.com/google/draco) (decodificador) | `addons/libs/draco/*` | Apache-2.0 · © Google LLC |
| [fflate](https://github.com/101arrowz/fflate) | `fflate.js` | MIT · © 2023 Arjun Barrett |

La herramienta opcional `tools/limpiar/` usa, al instalarla con npm, [glTF-Transform](https://github.com/donmccurdy/glTF-Transform) (MIT), `draco3dgltf` (Apache-2.0) y `meshoptimizer` (MIT).

Cada licencia se aplica a su librería. El resto del código del repositorio está bajo la licencia PolyForm Noncommercial 1.0.0 de `LICENSE.md` (uso no comercial).
