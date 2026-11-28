<a id="readme-top"></a>

<p align="center">
  <img src="public/icons/icon-512.png" alt="Fukno POP" width="128">
</p>

<h1 align="center">Fukno POP</h1>

<p align="center">
  <b>From the Pop! Yourself configurator to your 3D printer · Del configurador Pop! Yourself a tu impresora 3D</b>
</p>

<p align="center">
  <a href="LICENSE.md"><img src="https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-blue" alt="License"></a>
  <img src="https://img.shields.io/badge/version-1.1.0-green" alt="Version 1.1.0">
  <img src="https://img.shields.io/badge/Docker-x86__64%20%7C%20ARM64-2496ED?logo=docker&logoColor=white" alt="Docker">
</p>

<p align="center">
  <b><a href="#english">🇬🇧 English</a></b> &nbsp;·&nbsp; <b><a href="#español">🇪🇸 Español</a></b>
</p>

<p align="center">
  📘 <a href="docs/INSTALACION.md">Guía de instalación / Installation guide (ES)</a>
</p>

<p align="center">
  Design your figure in the <i>Pop! Yourself</i> configurator, capture it with a browser bookmarklet<br>
  and export an STL ready for your slicer.<br><br>
  <i>Diseña tu figura en el configurador <i>Pop! Yourself</i>, captúrala con un marcador del navegador<br>
  y exporta un STL listo para el laminador.</i>
</p>

<p align="center">
  <img src="docs/captura.png" alt="Fukno POP" width="900">
</p>

---

# English

> Presented at **HackMadrid** (December 2026) in the talk *101 · Introduction to 3D Printing*.

> **About the interface:** the web interface is in Spanish. In this guide, button names are written exactly as they appear on screen, with an English translation in brackets.

## Contents

- [Features](#features)
- [Quick install](#quick-install)
- [How to use it](#how-to-use-it)
- [Viewer controls](#viewer-controls)
- [Configuration](#configuration)
- [Repository layout](#repository-layout)
- [API](#api)
- [Security](#security)
- [Legal notice](#legal-notice)
- [License](#license)

## Features

- **«Descargar Fukno POP» bookmarklet** *(Download Fukno POP)*. You use it inside Funko's configurator and it reads the figure exactly as shown on screen: placed parts, poses and accessories in the hands. While it is active it **records every part you try on** as a variant. When you finish, it downloads a `.glb` with everything.
- **3D viewer.** Shows the assembled figure. Each slot (hair, top, bottom…) has a variant picker with thumbnails. Parts can be moved, rotated and scaled by hand (W · E · R).
- **Tinkercad-style mouse and Bambu Studio-style view cube.** Left click selects, right click orbits, middle click (or Shift + right) pans and the wheel zooms. The cube in the bottom-left corner changes the view with one click (top, front, right…). The X, Y and Z axes are the printing axes.
- **Step-by-step parts library.** Every part you load is saved on the server automatically, only once and with its thumbnail. You choose step by step, as in Funko's configurator: body (female, male or baby), head, hair, glasses, beard, full outfits, top, bottom, accessories and pets. Inside each step, parts are grouped into collapsible categories (short hair, updos, hats…). Clothing is filtered by the chosen body. If Funko repeats a model changing only its texture, it is stored once. One click adds a part to the figure, without going back to Funko's website.
- **Accessories in both hands and pets on both sides.** Whatever is in Accessory 1 also appears, mirrored, as a variant of Accessory 2. Pets share a single list: each one can go in Pet 1 or Pet 2.
- **Figure library.** Save complete figures to open them later.
- **Export.** STL of the whole figure, STL per part (ZIP) or GLB. In millimetres, Z up and base at Z = 0. Sizes from Mini (5 cm) to Mega (45 cm), or a custom height.
- **Works offline.** three.js, Draco, meshopt and fflate are bundled. You only need a connection to capture new figures on Funko's website.

## Quick install

You need [Docker](https://docs.docker.com/get-docker/).

**With the published image** (no need to download the code):

```bash
mkdir -p fukno-pop/data && cd fukno-pop
sudo chown -R 1000:1000 data     # not needed on Windows or macOS
docker run -d --name fukno-pop --restart unless-stopped -p 8095:8080 \
  -v "$(pwd)/data:/data" ghcr.io/gredix42/fukno-pop:latest
```

**Building from the code:**

```bash
git clone https://github.com/Gredix42/fukno-pop.git
cd fukno-pop
mkdir -p data && sudo chown -R 1000:1000 data   # not needed on Windows or macOS
docker compose up -d --build
```

Open **http://localhost:8095**.

The full step-by-step guide (Windows/macOS, Linux, QNAP and Synology NAS, without Docker, updates, backups and remote access) is in [docs/INSTALACION.md](docs/INSTALACION.md) (Spanish).

## How to use it

1. **Install the bookmarklet.** Open Fukno POP and drag the orange **Descargar Fukno POP** button to your bookmarks bar. You only need to do this once per browser.
2. **Open the configurator.** Click **Abrir Pop! Yourself** *(Open Pop! Yourself)* and choose the body type and head.
3. **Click the bookmarklet.** The *Fukno · grabando* *(recording)* panel appears.
4. **Try on parts.** Hair, clothes, accessories, pets… Leave each one on screen for a second and it is recorded as a variant.
5. **Click «Descargar Fukno POP» in the panel.** A `.glb` with the figure and its variants is downloaded.
6. **Drag that `.glb` into Fukno POP** (section 2).
7. **Choose variants and size, and export the STL.** If a part is misplaced, select it with a left click and adjust it with W (move), E (rotate) and R (scale).

You can also build a figure using only the **parts library** (right panel): choose the body and click **Siguiente ›** *(Next)* step by step.

> **Important:** the bookmarklet stores the address of the website. Create it from the same address you will use Fukno POP with. After each update, delete it and drag it again.

**Tips**

- Choose the **final head** first and then the hair: each hairstyle adapts to the head you are wearing.
- For printing, hair and accessories usually need **supports**. You can also export **STL per part** and print each one in its best orientation.

## Viewer controls

| Action | Mouse / keyboard |
|---|---|
| Select part | Left click (click on empty space or Esc to deselect) |
| Orbit | Right click and drag |
| Pan | Middle click and drag, or Shift + right click |
| Zoom | Wheel |
| Top, front, side view… | Click a face of the view cube |
| Move · rotate · scale part | W · E · R |

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `8080` | Port inside the container |
| `DATA_DIR` | `/data` | Library folder |
| `MAX_MB` | `80` | Maximum size of an uploaded figure (MB) |

The port on your machine is set in `docker-compose.yml` (`"8095:8080"`).

## Repository layout

```
├── server.js                Node.js server with no dependencies (web + API)
├── public/
│   ├── index.html           The web app
│   ├── app.js               Viewer, variants, libraries and export
│   ├── categorias.js        Library categories (by name and code)
│   ├── huella.js            Shape fingerprint to avoid duplicates
│   ├── extractor.js         Bookmarklet code (the web turns it into a bookmarklet)
│   └── vendor/              three.js r187, Draco, meshopt, fflate
├── tools/limpiar/           Optional script to clean loose models (.gltf/.bin)
├── Dockerfile
├── docker-compose.yml       Build and run from the code
├── docker-compose.ghcr.yml  Run the published image
└── docs/                    Installation guide and screenshots
```

## API

| Method | Path | What it does |
|---|---|---|
| GET | `/api/figuras` | List figures |
| POST | `/api/figuras` | Save a GLB (optional headers `X-Nombre`, `X-Piezas`) |
| GET | `/api/figuras/:id.glb` | Download the GLB |
| PATCH | `/api/figuras/:id` | Rename (`{"nombre": "..."}`) |
| DELETE | `/api/figuras/:id` | Delete |
| GET | `/api/piezas` | List parts |
| POST | `/api/piezas` | Save a part (GLB; headers `X-Hueco`, `X-Codigo`, `X-Nombre`, `X-Triangulos`, optional `X-Cuerpo` `F`/`M`/`B`, `X-Completo`, `X-Huella`). Existing parts are not duplicated |
| PATCH | `/api/piezas/:id` | Complete an existing part's data (shape fingerprint) |
| GET | `/api/piezas/:id.glb` · `/api/piezas/:id.png` | Geometry · thumbnail |
| PUT | `/api/piezas/:id.png` | Upload the thumbnail |
| DELETE | `/api/piezas/:id` | Delete |
| GET | `/api/version` | Fukno POP version |

## Security

Fukno POP **has no users or passwords**: anyone who reaches the website can view and delete the library. Use it on your local network. If you want to publish it on the internet, put authentication in front of it, for example Cloudflare Tunnel + Cloudflare Access (see [docs/INSTALACION.md](docs/INSTALACION.md#acceder-desde-fuera-de-casa)).

## Legal notice

- Personal and educational project, **not affiliated with Funko** or its suppliers. *Funko*, *Pop!* and *Pop! Yourself* are trademarks of their respective owners. «Fukno» is a parody name.
- This repository **does not include any Funko model**. Models are obtained in your browser, from your own session in the configurator, and are stored only on your server.
- For personal, non-commercial use only (the license requires it too). Do not redistribute or sell the models or the prints. Respect the terms of use of Funko's website. What you do with the tool is your responsibility.
- Funko's website may change at any time and stop working with the bookmarklet.

## License

**Non-commercial use.** Fukno POP is distributed under the **[PolyForm Noncommercial License 1.0.0](LICENSE.md)**.

- ✔ You can **use, modify and share it for free for non-commercial purposes**: personal use, hobbies, learning, teaching, non-profit organisations…
- ✘ **No commercial use is allowed**: selling it, offering it as a paid service, using it to sell figures or prints, or including it in a commercial product.
- ✘ The same applies to modified or derived versions of this code, even small changes.
- The libraries bundled in `public/vendor/` keep their own licenses (MIT and Apache-2.0): see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

<p align="right"><a href="#readme-top">⬆ Back to top</a> · <a href="#español">🇪🇸 Leer en español</a></p>

---

# Español

> Proyecto presentado en **HackMadrid** (diciembre de 2026) en la charla *101 · Introducción a la Impresión 3D*.

## Índice

- [Qué hace](#qué-hace)
- [Instalación rápida](#instalación-rápida)
- [Cómo se usa](#cómo-se-usa)
- [Controles del visor](#controles-del-visor)
- [Configuración](#configuración)
- [Estructura](#estructura)
- [API](#api-1)
- [Seguridad](#seguridad)
- [Aviso legal](#aviso-legal)
- [Licencia](#licencia)

## Qué hace

- **Marcador «Descargar Fukno POP».** Se usa dentro del configurador de Funko y lee la figura tal y como se ve en pantalla: piezas colocadas, poses y accesorios en las manos. Mientras está activo, **graba cada pieza que te pruebes** como una variante. Al terminar, descarga un `.glb` con todo.
- **Visor 3D.** Muestra la figura montada. Cada hueco (pelo, parte de arriba, parte de abajo…) tiene un selector de variantes con miniaturas. Las piezas se pueden mover, rotar y escalar a mano (W · E · R).
- **Ratón como en Tinkercad y cubo de vista como en Bambu Studio.** Clic izquierdo selecciona, clic derecho gira, clic central (o Mayús + derecho) desplaza y la rueda hace zoom. El cubo de abajo a la izquierda cambia de vista con un clic (superior, frontal, derecha…). Los ejes X, Y y Z son los de impresión.
- **Biblioteca de piezas por pasos.** Cada pieza que cargas se guarda sola en el servidor, una sola vez y con su miniatura. Se elige paso a paso, como en el configurador de Funko: cuerpo (femenino, masculino o bebé), cabeza, pelo, gafas, barba, trajes completos, parte de arriba, parte de abajo, accesorios y mascotas. Dentro de cada paso, las piezas se agrupan en desplegables por categoría (pelo corto, recogidos, sombreros…). La ropa se filtra según el cuerpo elegido. Si Funko repite un modelo cambiando solo la textura, se guarda una sola vez. Con un clic se la pones a la figura, sin volver a pasar por la web de Funko.
- **Accesorios en las dos manos y mascotas a los dos lados.** Lo que tengas en el Accesorio 1 aparece también, en espejo, como variante del Accesorio 2. Con las mascotas hay una sola lista: cada una se puede poner en la Mascota 1 o en la 2.
- **Biblioteca de figuras.** Guarda figuras completas para abrirlas más tarde.
- **Exportar.** STL de la figura completa, STL por piezas (ZIP) o GLB. En milímetros, con Z hacia arriba y la base en Z = 0. Tamaños de Mini (5 cm) a Mega (45 cm), o una altura a medida.
- **Sin internet.** three.js, Draco, meshopt y fflate van incluidos. Solo hace falta conexión para capturar figuras nuevas en la web de Funko.

## Instalación rápida

Necesitas [Docker](https://docs.docker.com/get-docker/).

**Con la imagen publicada** (sin descargar el código):

```bash
mkdir -p fukno-pop/data && cd fukno-pop
sudo chown -R 1000:1000 data     # en Windows y macOS no hace falta
docker run -d --name fukno-pop --restart unless-stopped -p 8095:8080 \
  -v "$(pwd)/data:/data" ghcr.io/gredix42/fukno-pop:latest
```

**Construyendo desde el código:**

```bash
git clone https://github.com/Gredix42/fukno-pop.git
cd fukno-pop
mkdir -p data && sudo chown -R 1000:1000 data   # en Windows y macOS no hace falta
docker compose up -d --build
```

Abre **http://localhost:8095**.

👉 La guía completa paso a paso está en **[docs/INSTALACION.md](docs/INSTALACION.md)**. Incluye Windows/macOS, Linux, NAS (QNAP y Synology), instalación sin Docker, actualizaciones, copias de seguridad y cómo acceder desde fuera de casa.

## Cómo se usa

1. **Instala el marcador.** Abre Fukno POP y arrastra el botón naranja **Descargar Fukno POP** a la barra de marcadores. Solo hay que hacerlo una vez por navegador.
2. **Abre el configurador.** Pulsa **Abrir Pop! Yourself** y elige el tipo de cuerpo y la cabeza.
3. **Pulsa el marcador.** Aparece el panel *Fukno · grabando*.
4. **Pruébate piezas.** Pelos, ropa, accesorios, mascotas… Deja cada una un segundo en pantalla y se graba como variante.
5. **Pulsa «Descargar Fukno POP» en el panel.** Se descarga un `.glb` con la figura y sus variantes.
6. **Arrastra ese `.glb` a Fukno POP** (sección 2).
7. **Elige las variantes y el tamaño, y exporta el STL.** Si alguna pieza ha quedado mal colocada, selecciónala con clic izquierdo y ajústala con W (mover), E (rotar) y R (escalar).

También puedes montar una figura solo con la **biblioteca de piezas** (panel derecho): elige el cuerpo y ve pulsando **Siguiente ›** paso a paso.

> **Importante:** el marcador guarda dentro la dirección de la web. Créalo desde la misma dirección con la que vas a usar Fukno POP. Después de cada actualización, bórralo y arrástralo de nuevo.

**Consejos**

- Elige primero la **cabeza definitiva** y luego los pelos: cada pelo se ajusta a la cabeza que tengas puesta.
- Para imprimir, el pelo y los accesorios suelen necesitar **soportes**. Otra opción es exportar **STL por piezas** e imprimir cada una en la mejor orientación.

## Controles del visor

| Acción | Ratón / teclado |
|---|---|
| Seleccionar pieza | Clic izquierdo (clic en vacío o Esc para soltar) |
| Girar la vista | Clic derecho y arrastrar |
| Desplazar la vista | Clic central y arrastrar, o Mayús + clic derecho |
| Zoom | Rueda |
| Vista superior, frontal, lateral… | Clic en una cara del cubo de vista |
| Mover · rotar · escalar la pieza | W · E · R |

## Configuración

| Variable | Por defecto | Para qué sirve |
|---|---|---|
| `PORT` | `8080` | Puerto dentro del contenedor |
| `DATA_DIR` | `/data` | Carpeta de la biblioteca |
| `MAX_MB` | `80` | Tamaño máximo de una figura subida (MB) |

El puerto de tu máquina se cambia en `docker-compose.yml` (`"8095:8080"`).

## Estructura

```
├── server.js                Servidor Node.js sin dependencias (web + API)
├── public/
│   ├── index.html           La web
│   ├── app.js               Visor, variantes, bibliotecas y exportación
│   ├── categorias.js        Categorías de la biblioteca (por nombre y código)
│   ├── huella.js            Huella de forma para evitar duplicados
│   ├── extractor.js         Código del marcador (la web lo convierte en marcador)
│   └── vendor/              three.js r187, Draco, meshopt, fflate
├── tools/limpiar/           Script opcional para limpiar modelos sueltos (.gltf/.bin)
├── Dockerfile
├── docker-compose.yml       Construir y arrancar desde el código
├── docker-compose.ghcr.yml  Arrancar con la imagen publicada
└── docs/                    Guía de instalación y capturas
```

## API

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/api/figuras` | Lista de figuras |
| POST | `/api/figuras` | Guarda un GLB (cabeceras opcionales `X-Nombre`, `X-Piezas`) |
| GET | `/api/figuras/:id.glb` | Descarga el GLB |
| PATCH | `/api/figuras/:id` | Renombra (`{"nombre": "..."}`) |
| DELETE | `/api/figuras/:id` | Borra |
| GET | `/api/piezas` | Lista de piezas |
| POST | `/api/piezas` | Guarda una pieza (GLB; cabeceras `X-Hueco`, `X-Codigo`, `X-Nombre`, `X-Triangulos`, y opcionales `X-Cuerpo` `F`/`M`/`B`, `X-Completo`, `X-Huella`). Si ya existe, no la duplica |
| PATCH | `/api/piezas/:id` | Completa los datos de una pieza ya guardada (huella de forma) |
| GET | `/api/piezas/:id.glb` · `/api/piezas/:id.png` | Geometría · miniatura |
| PUT | `/api/piezas/:id.png` | Sube la miniatura |
| DELETE | `/api/piezas/:id` | Borra |
| GET | `/api/version` | Versión de Fukno POP |

## Seguridad

Fukno POP **no tiene usuarios ni contraseñas**: cualquiera que llegue a la web puede ver y borrar la biblioteca. Úsala en tu red local. Si la quieres publicar en internet, ponle autenticación delante, por ejemplo Cloudflare Tunnel + Cloudflare Access (ver [docs/INSTALACION.md](docs/INSTALACION.md#acceder-desde-fuera-de-casa)).

## Aviso legal

- Proyecto personal y educativo, **sin relación con Funko** ni con sus proveedores. *Funko*, *Pop!* y *Pop! Yourself* son marcas de sus respectivos propietarios. «Fukno» es un nombre paródico.
- Este repositorio **no incluye ningún modelo de Funko**. Los modelos se obtienen en tu navegador, desde tu propia sesión en el configurador, y se guardan solo en tu servidor.
- Úsalo solo para uso personal y no comercial (lo exige también la licencia). No redistribuyas ni vendas los modelos ni las impresiones. Respeta los términos de uso de la web de Funko. Lo que hagas con la herramienta es responsabilidad tuya.
- La web de Funko puede cambiar en cualquier momento y dejar de ser compatible con el marcador.

## Licencia

**Uso no comercial.** Fukno POP se distribuye con la **[PolyForm Noncommercial License 1.0.0](LICENSE.md)**.

- ✔ Puedes **usarlo, modificarlo y compartirlo gratis para fines no comerciales**: uso personal, aficiones, estudio, docencia, asociaciones sin ánimo de lucro…
- ✘ **No se permite ningún uso comercial**: venderlo, ofrecerlo como servicio de pago, usarlo para vender figuras o impresiones ni meterlo en un producto comercial.
- ✘ Lo mismo vale para versiones modificadas o derivadas de este código, aunque el cambio sea pequeño.
- Las librerías incluidas en `public/vendor/` mantienen sus propias licencias (MIT y Apache-2.0): ver [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

<p align="right"><a href="#readme-top">⬆ Volver arriba</a> · <a href="#english">🇬🇧 Read in English</a></p>
