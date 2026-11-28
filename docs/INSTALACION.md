# Instalación paso a paso

Fukno POP es un servidor web pequeño: Node.js sin dependencias, unos 2 MB con las librerías 3D. Funciona en cualquier sitio donde haya Docker o Node.js 18 o superior: tu PC, un Raspberry Pi o un NAS.

- [1. Antes de empezar](#1-antes-de-empezar)
- [Opción rápida: imagen ya publicada](#opción-rápida-imagen-ya-publicada)
- [2. Windows o macOS (Docker Desktop)](#2-windows-o-macos-docker-desktop)
- [3. Linux](#3-linux)
- [4. NAS QNAP (Container Station)](#4-nas-qnap-container-station)
- [5. NAS Synology (Container Manager)](#5-nas-synology-container-manager)
- [6. Sin Docker (solo Node.js)](#6-sin-docker-solo-nodejs)
- [7. Primer uso: crear el marcador](#7-primer-uso-crear-el-marcador)
- [8. Actualizar](#8-actualizar)
- [9. Copias de seguridad](#9-copias-de-seguridad)
- [Acceder desde fuera de casa](#acceder-desde-fuera-de-casa)
- [Solución de problemas](#solución-de-problemas)

---

## 1. Antes de empezar

Descarga el proyecto de una de estas dos formas:

- **Con git:** `git clone https://github.com/Gredix42/fukno-pop.git`
- **Sin git:** en GitHub pulsa **Code → Download ZIP** y descomprímelo.

Lo que guarda Fukno POP (figuras y piezas) va a la carpeta **`data/`**, junto al proyecto. Esa carpeta es la única que tienes que copiar para hacer copias de seguridad.

## Opción rápida: imagen ya publicada

Si no vas a tocar el código, no hace falta construir nada: la imagen está en GitHub Container Registry para PC (amd64) y para ARM (Raspberry Pi, muchos NAS).

```bash
mkdir fukno-pop && cd fukno-pop
mkdir -p data && sudo chown -R 1000:1000 data      # en Windows y macOS no hace falta
docker run -d --name fukno-pop --restart unless-stopped \
  -p 8095:8080 -v "$(pwd)/data:/data" \
  ghcr.io/Gredix42/fukno-pop:latest
```

O con compose, descargando solo [`docker-compose.ghcr.yml`](../docker-compose.ghcr.yml):

```bash
docker compose -f docker-compose.ghcr.yml up -d
```

Para actualizar: `docker pull ghcr.io/Gredix42/fukno-pop:latest` y vuelve a crear el contenedor (`docker rm -f fukno-pop` y el mismo `docker run`).

## 2. Windows o macOS (Docker Desktop)

1. Instala [Docker Desktop](https://docs.docker.com/desktop/) y ábrelo.
2. Abre una terminal (PowerShell en Windows, Terminal en macOS) en la carpeta del proyecto.
3. Ejecuta:
   ```bash
   docker compose up -d --build
   ```
4. Abre **http://localhost:8095**.

Para pararlo: `docker compose down`. Tu biblioteca se queda en `data/`.

## 3. Linux

1. Instala Docker y el plugin de compose ([guía oficial](https://docs.docker.com/engine/install/)).
2. En la carpeta del proyecto:
   ```bash
   mkdir -p data
   sudo chown -R 1000:1000 data     # el contenedor no usa root, sino el usuario 1000
   docker compose up -d --build
   ```
3. Abre **http://localhost:8095**, o **http://IP-DEL-EQUIPO:8095** desde otro dispositivo de tu red.

## 4. NAS QNAP (Container Station)

En QNAP suele estar `docker` pero no `docker compose`, así que se usa `docker` directamente.

1. Copia la carpeta del proyecto al NAS, por ejemplo a `/share/Container/fukno-pop`. Puedes hacerlo con File Station o con una carpeta compartida.
2. Conéctate por SSH (con PuTTY, MobaXterm o la terminal) con un usuario administrador.
3. Ejecuta:
   ```bash
   cd /share/Container/fukno-pop
   DOCKER=$(which docker)        # en QNAP docker está dentro de Container Station
   mkdir -p data && sudo chown -R 1000:1000 data

   sudo $DOCKER build -t fukno-pop:latest .
   sudo $DOCKER run -d --name fukno-pop \
     --restart unless-stopped \
     -p 8095:8080 \
     -v /share/Container/fukno-pop/data:/data \
     fukno-pop:latest
   ```
4. Comprueba que funciona:
   ```bash
   sudo $DOCKER ps --filter name=fukno-pop          # debe poner "healthy" al cabo de unos segundos
   curl -s http://127.0.0.1:8095/api/piezas          # debe responder []
   ```
5. Abre **http://IP-DEL-NAS:8095**.

> Si `sudo` avisa de que no puede leer `config.json`, ignóralo: no afecta.

## 5. NAS Synology (Container Manager)

1. Copia la carpeta del proyecto a `/volume1/docker/fukno-pop` con File Station.
2. Crea dentro una carpeta vacía llamada `data`.
3. En **Container Manager → Proyecto → Crear**:
   - Nombre: `fukno-pop`.
   - Ruta: `/volume1/docker/fukno-pop`.
   - Origen: *Usar el docker-compose.yml existente*.
4. Pulsa **Siguiente → Hecho**. Container Manager construye la imagen y arranca el contenedor.
5. Si en el registro del contenedor sale *No puedo escribir en la carpeta de datos*, entra por SSH y ejecuta:
   ```bash
   sudo chown -R 1000:1000 /volume1/docker/fukno-pop/data
   ```
   Después reinicia el proyecto.
6. Abre **http://IP-DEL-NAS:8095**.

## 6. Sin Docker (solo Node.js)

Necesitas [Node.js](https://nodejs.org/) 18 o superior. No hace falta `npm install`, porque no hay dependencias.

```bash
# Linux / macOS
PORT=8095 DATA_DIR=./data node server.js

# Windows (PowerShell)
$env:PORT=8095; $env:DATA_DIR=".\data"; node server.js
```

Abre **http://localhost:8095**. Para dejarlo funcionando siempre, usa un servicio (systemd, pm2, NSSM en Windows…).

## 7. Primer uso: crear el marcador

1. Abre Fukno POP con **la misma dirección con la que lo vas a usar siempre** (`http://localhost:8095`, `http://IP-DEL-NAS:8095` o tu dominio). El marcador guarda esa dirección.
2. Muestra la barra de marcadores del navegador (Ctrl+Shift+B en Chrome y Edge, Cmd+Shift+B en macOS).
3. Arrastra el botón naranja **Descargar Fukno POP** a la barra.
4. Pulsa **Abrir Pop! Yourself**, elige el cuerpo y la cabeza, y pulsa el marcador. Debe aparecer el panel *Fukno · grabando*.

El resto del uso está en el [README](../README.md#cómo-se-usa).

## 8. Actualizar

```bash
git pull                                   # o descarga el ZIP nuevo encima

docker compose up -d --build               # con compose

# sin compose (QNAP):
sudo $DOCKER build -t fukno-pop:latest .
sudo $DOCKER rm -f fukno-pop
sudo $DOCKER run -d --name fukno-pop --restart unless-stopped \
  -p 8095:8080 -v /share/Container/fukno-pop/data:/data fukno-pop:latest
```

Tu biblioteca no se toca, porque está en `data/`. Después de actualizar, **recarga la web con Ctrl+F5 y vuelve a crear el marcador**: el código del marcador puede haber cambiado.

## 9. Copias de seguridad

Copia la carpeta `data/`:

```
data/
├── figuras/   figuras guardadas (.glb + .json)
└── piezas/    biblioteca de piezas (.glb + .json + miniatura .png)
```

Para llevarte la biblioteca a otro equipo, por ejemplo al portátil de una charla, copia `data/` allí y arranca Fukno POP.

---

## Acceder desde fuera de casa

> Fukno POP no tiene usuarios ni contraseñas. **No abras el puerto en el router.** Pon siempre autenticación delante.

### Opción A · Cloudflare Tunnel + Cloudflare Access (con dominio propio)

Sin abrir puertos, con HTTPS y con inicio de sesión. Necesitas un dominio gestionado por Cloudflare y una cuenta gratuita de Zero Trust.

1. **Crea el túnel.** En [Cloudflare One](https://one.dash.cloudflare.com/) → **Redes → Túneles → Crear un túnel** (tipo *Cloudflared*). Instala el conector `cloudflared` en el equipo o NAS con el comando que te da Cloudflare. Normalmente es otro contenedor Docker.
2. **Publica la aplicación.** En el túnel → **Rutas / Aplicaciones publicadas → Agregar**:
   - Subdominio y dominio: por ejemplo `fuknopop.tudominio.com`.
   - Servicio: depende de dónde esté `cloudflared`:
     - Si es un contenedor en la **misma red Docker** que Fukno POP: `http://fukno-pop:8080`, con el nombre del contenedor y el puerto **interno**.
     - Si está instalado en el propio equipo: `http://localhost:8095`.
3. **Protégela con Access.** En **Access → Aplicaciones → Agregar → Autoalojada**:
   - Dominio: `fuknopop.tudominio.com`.
   - Política: *Permitir* · Incluir · *Correos electrónicos* → tu correo.
   - Método de inicio de sesión: código por correo (One-time PIN) o tu proveedor (Google, GitHub…).
4. **Si `cloudflared` es un contenedor**, mete Fukno POP en su red. Si no, dará **error 502**:
   ```bash
   # nombre de la red de cloudflared
   docker inspect -f '{{range $k,$v := .NetworkSettings.Networks}}{{$k}} {{end}}' cloudflared
   # conectar ahora…
   docker network connect NOMBRE_DE_LA_RED fukno-pop
   # …o arrancarlo directamente en esa red (añade --network NOMBRE_DE_LA_RED al docker run)
   ```
5. Abre `https://fuknopop.tudominio.com`, inicia sesión y **vuelve a crear el marcador desde esa dirección**.

### Opción B · VPN (Tailscale, WireGuard, ZeroTier)

Si ya tienes una VPN hacia tu casa, conéctate y usa `http://IP-DEL-NAS:8095` como en local. No hay que configurar nada en Fukno POP.

---

## Solución de problemas

| Síntoma | Causa y solución |
|---|---|
| El contenedor se para nada más arrancar. En el registro pone *No puedo escribir en la carpeta de datos* | `data/` es de root. Ejecuta `sudo chown -R 1000:1000 data` y vuelve a arrancar. |
| La web carga pero la biblioteca dice *no disponible* | El servidor no responde en `/api`. Mira el registro con `docker logs fukno-pop --tail 50`. |
| **Error 502** de Cloudflare | `cloudflared` no llega al contenedor. Revisa la URL del servicio en la ruta del túnel y que Fukno POP esté en la red de `cloudflared` (paso 4 de la opción A). |
| Sigue saliendo la versión anterior de la web | Docker copia la web dentro de la imagen: hay que reconstruir (`build`) y volver a crear el contenedor. Después recarga con Ctrl+F5. |
| El marcador no hace nada o guarda la figura en otra dirección | Es un marcador antiguo o creado desde otra dirección. Bórralo y arrástralo de nuevo desde la web. |
| El marcador dice *abre primero el configurador* | Estás en otra página de Funko o el configurador aún no ha cargado. Espera a ver la figura en 3D. |
| Se superponen dos cuerpos o dos cabezas | Pulsaste el marcador en el paso del cuerpo gris de muestra. Elige el cuerpo, avanza al siguiente paso y vuelve a grabar. |
| Un pelo o accesorio no encaja bien | Algunas piezas se ajustan a la cabeza que tenías puesta al grabarlas. Pon la cabeza definitiva y vuelve a probarte la pieza, o ajústala a mano en Fukno POP (W · E · R). |
| La pieza no se actualiza en la biblioteca | La biblioteca no duplica piezas. Borra la antigua con la ✕ y vuelve a grabarla. |
| El laminador avisa de *regiones flotantes* | Es normal en pelos y accesorios. Activa soportes o exporta STL por piezas. |
