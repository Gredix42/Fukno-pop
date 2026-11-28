# Cambios

## 1.1.0 · noviembre de 2026

- Licencia de uso **no comercial** (PolyForm Noncommercial 1.0.0).
- Biblioteca de piezas **por pasos**, como el configurador de Funko: cuerpo, cabeza, pelo, gafas, barba, trajes completos, parte de arriba, parte de abajo, accesorios, mascotas y packs. El paso de cuerpo (femenino o masculino) filtra el resto.
- El marcador guarda el tipo de cuerpo de cada pieza que graba.
- **Cubo de vista** y ejes X/Y/Z de impresión, como en Bambu Studio. Clic en una cara para cambiar de vista.
- **Ratón como en Tinkercad**: clic izquierdo selecciona piezas, clic derecho gira, clic central o Mayús + derecho desplaza.
- La versión se muestra debajo del visor 3D (`/api/version`).
- Los accesorios del **Accesorio 1** se copian en espejo como variantes del **Accesorio 2**, para ponerlos en la otra mano.
- **Categorías desplegables** en cada paso de la biblioteca (pelo largo, corto, recogidos, sombreros…; comida, deporte, música…), deducidas del nombre y el código de cada pieza (`public/categorias.js`).
- El tipo de cuerpo se lee del código de Funko (FM / ML / GN) y solo filtra la ropa.
- **Sin duplicados por textura:** Funko repite algunos modelos cambiando solo la textura (p. ej. «Skinny Jeans - Blue» y «- Dark Blue»). Cada pieza guarda una huella de su forma (`public/huella.js`) y las repetidas no se vuelven a guardar ni se añaden como variante. Las piezas antiguas reciben su huella solas al abrir la web.
- Tipo de cuerpo **Bebé**: con él solo salen sus cabezas y bodis, además de accesorios y mascotas.
- Tema naranja degradado (como el logo) en lugar de rosa: «POP», botones principales, selecciones y el panel del marcador.
- La cabecera de la web pone solo «Fukno POP», con el logo delante. Favicon, icono para el móvil y `site.webmanifest` con el mismo logo (ámbar sobre gris oscuro).
- **Mascotas:** una sola lista. Cada mascota está disponible en los dos huecos (en espejo) y en la biblioteca sale una vez.

## 1.0.0 · noviembre de 2026

Primera versión pública, presentada en HackMadrid.

- Marcador «Descargar Fukno POP» para el configurador de Pop! Yourself, con grabación de variantes.
- Las piezas se graban cuando han terminado de colocarse y se actualizan mientras siguen a la vista.
- Visor 3D con selector de variantes con miniaturas y ajuste manual (mover, rotar, escalar).
- Biblioteca de figuras y biblioteca automática de piezas, guardadas en el servidor.
- Exportación a STL (completo o por piezas en ZIP) y GLB, en milímetros, con tamaños de Mini a Mega.
- Imagen Docker sin dependencias y script `tools/limpiar` para limpiar modelos sueltos.
