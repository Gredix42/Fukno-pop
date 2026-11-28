# Fukno POP · Montador STL

**De la web de Funko a tu impresora 3D.** Diseña tu figura en el configurador *Pop! Yourself*, captúrala con un marcador del navegador y exporta un STL listo para el laminador.

![Fukno POP](docs/captura.png)

> Proyecto presentado en **HackMadrid** (diciembre de 2026) en la charla *101 · Introducción a la Impresión 3D*.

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

```bash
git clone https://github.com/Gredix42/fukno-pop.git
cd fukno-pop
mkdir -p data && sudo chown -R 1000:1000 data   # en Windows y macOS no hace falta
docker compose up -d --build
```

Abre **http://localhost:8095**.

¿Sin descargar el código? Usa la imagen publicada:

```bash
docker run -d --name fukno-pop --restart unless-stopped -p 8095:8080 \
  -v "$(pwd)/data:/data" ghcr.io/Gredix42/fukno-pop:latest
```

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

### Controles del visor

| Acción | Ratón / teclado |
|---|---|
| Seleccionar pieza | Clic izquierdo (clic en vacío o Esc para soltar) |
| Girar la vista | Clic derecho y arrastrar |
| Desplazar la vista | Clic central y arrastrar, o Mayús + clic derecho |
| Zoom | Rueda |
| Vista superior, frontal, lateral… | Clic en una cara del cubo de vista |
| Mover · rotar · escalar la pieza | W · E · R |

> **Importante:** el marcador guarda dentro la dirección de la web. Créalo desde la misma dirección con la que vas a usar Fukno POP. Después de cada actualización, bórralo y arrástralo de nuevo.

### Consejos

- Elige primero la **cabeza definitiva** y luego los pelos: cada pelo se ajusta a la cabeza que tengas puesta.
- Para imprimir, el pelo y los accesorios suelen necesitar **soportes**. Otra opción es exportar **STL por piezas** e imprimir cada una en la mejor orientación.

## Configuración

| Variable | Por defecto | Para qué sirve |
|---|---|---|
| `PORT` | `8080` | Puerto dentro del contenedor |
| `DATA_DIR` | `/data` | Carpeta de la biblioteca |
| `MAX_MB` | `80` | Tamaño máximo de una figura subida (MB) |

El puerto de tu máquina se cambia en `docker-compose.yml` (`"8095:8080"`).

## Estructura

```
├── server.js            Servidor Node.js sin dependencias (web + API)
├── public/
│   ├── index.html       La web
│   ├── app.js           Visor, variantes, bibliotecas y exportación
│   ├── extractor.js     Código del marcador (la web lo convierte en marcador)
│   └── vendor/          three.js r187, Draco, meshopt, fflate
├── tools/limpiar/       Script opcional para limpiar modelos sueltos (.gltf/.bin)
├── Dockerfile
├── docker-compose.yml       Construir y arrancar desde el código
├── docker-compose.ghcr.yml  Arrancar con la imagen publicada
└── docs/                Guía de instalación y capturas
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
| POST | `/api/piezas` | Guarda una pieza (GLB; cabeceras `X-Hueco`, `X-Codigo`, `X-Nombre`, `X-Triangulos` y `X-Cuerpo` opcional: `F` o `M`). Si ya existe, no la duplica |
| GET | `/api/piezas/:id.glb` · `/api/piezas/:id.png` | Geometría · miniatura |
| PUT | `/api/piezas/:id.png` | Sube la miniatura |
| DELETE | `/api/piezas/:id` | Borra |
| GET | `/api/version` | Versión de Fukno POP |

## ⚠️ Seguridad

Fukno POP **no tiene usuarios ni contraseñas**: cualquiera que llegue a la web puede ver y borrar la biblioteca. Úsala en tu red local. Si la quieres publicar en internet, ponle autenticación delante, por ejemplo Cloudflare Tunnel + Cloudflare Access (ver [docs/INSTALACION.md](docs/INSTALACION.md#acceder-desde-fuera-de-casa)).

## Aviso legal

- Proyecto personal y educativo, **sin relación con Funko** ni con sus proveedores. *Funko*, *Pop!* y *Pop! Yourself* son marcas de sus respectivos propietarios. «Fukno» es un nombre paródico.
- Este repositorio **no incluye ningún modelo de Funko**. Los modelos se obtienen en tu navegador, desde tu propia sesión en el configurador, y se guardan solo en tu servidor.
- Úsalo solo para uso personal y no comercial (lo exige también la licencia). No redistribuyas ni vendas los modelos ni las impresiones. Respeta los términos de uso de la web de Funko. Lo que hagas con la herramienta es responsabilidad tuya.
- La web de Funko puede cambiar en cualquier momento y dejar de ser compatible con el marcador.

## Licencia

**Uso no comercial.** Fukno POP se distribuye bajo la licencia [PolyForm Noncommercial 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0) (ver [LICENSE.md](LICENSE.md)):

- ✅ Puedes usarlo, modificarlo y compartirlo para uso personal, aficiones, estudio, docencia u organizaciones sin ánimo de lucro.
- ❌ No puedes venderlo, ofrecerlo como servicio de pago, usarlo para vender figuras o impresiones ni meterlo en un producto comercial.
- ❌ Lo mismo vale para versiones modificadas o derivadas de este código, aunque el cambio sea pequeño.

Las librerías incluidas en `public/vendor/` tienen sus propias licencias (MIT y Apache-2.0): ver [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
