# Película 3D de Inicio
Abre la parte de Integrity en `index.html`. Su primer cuadro, el mapa, también se ve en el encabezado.
- `src/escena.js`: cámara, cielo, relieve, humo, Tierra y todo lo ligado al desplazamiento.
- `src/modelo.js`: cohete, torre y plataforma (dibujados por código, sin modelos externos).
- `npm run cohete` arma `assets/js/cohete.js`.
- `preparar.py` y `mapa.py` generan `assets/js/cohete-datos.js` y `assets/img/mapa-colima.svg`. Solo hacen falta si cambias de zona: piden los mosaicos de Terrain Tiles (z12, x 867-870, y 1819-1822) y las imágenes de NASA GIBS en una carpeta `datos/`.
