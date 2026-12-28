# Eternal XI: reglas y estado

## Cómo trabajar con el usuario
- No programa y usa solo la app de Claude en iPhone y iPad. Hablar en español sencillo.
- Tomar las decisiones técnicas. Preguntar solo si una decisión cambia el juego.
- Si tiene que hacer algo él mismo (p. ej. en GitHub), pasos uno a uno.
- Trabajar por fases. Al acabar cada una: pruebas, guardar en GitHub, actualizar README y este archivo, decir qué probar en el iPhone y ESPERAR su visto bueno.

## Reglas técnicas
- HTML, CSS y JavaScript modular, sin compilación, dependencias ni servidor. Rutas relativas (GitHub Pages).
- Datos, motor, torneos, apuestas e interfaz separados. Fuera de `js/motor/` solo se importa `js/motor/index.js`, que documenta el contrato.
- Todos los parámetros en `js/config.js`.
- Primero iPhone, luego iPad. Modo claro y oscuro. Botones de 44 px o más. Textos de la app en español.
- Todo texto que se pinte con `innerHTML` pasa por `esc()`.
- Todo lo guardado pasa por `js/guardado/almacen.js`. Si cambia el formato: subir `VERSION_DATOS` y migrar, nunca borrar datos del usuario.
- El azar sale siempre de `crearAzar(semilla)`.
- Tras cambiar CUALQUIER archivo de la app: `npm run archivos` (rehace `archivos.json`; una prueba falla si se olvida y sin ello el usuario no recibe la versión nueva).
- Comprobar con `npm run validar` y `npm test`, y mirar la app en un navegador con tamaño iPhone.

## Datos
- Equipo = club + temporada. "Barcelona 2009" = 2008-09. Las selecciones llevan `tipo: "seleccion"` y `temporada` de un solo año ("2010"); los clubes no llevan `tipo`. Clubes solo desde 2000 (`primerAnio`). Selecciones solo desde 1995 (tanda-07: 16, todas las campeonas del Mundial y de la Eurocopa de Alemania 1996 a España 2026; "2020" es la Eurocopa jugada en 2021): el usuario pidió quitar las anteriores, no volver a incluirlas. Su escudo es un dibujo propio con la bandera.
- No inventar. Sin contrastar con fuentes: `verificacion.estado = "pendiente"`. Verificado exige fuentes.
- La nota NO se escribe: se calcula de `valoracion` (40/25/20/15). Un campo `nota` explícito la sustituye (para el editor).
- Escala: 10 histórica, 9 élite mundial, 8 estrella, 7 buen titular, 6 correcto, 5 o menos bajo. Porteros y defensas por su función. Mismo criterio en todas las épocas.
- Guía para "titulos": triplete 9,7-10; Liga + Champions 9,5-10; Liga + Copa 8,5-9; liga invicta 8,4-8,8; más si hay premios individuales, menos para suplentes.
- El once va en el orden de puestos de `js/datos/formaciones.js` (portero primero, defensa de derecha a izquierda).
- El mismo jugador usa el mismo `id` en todos sus equipos.
- Escudos (pedidos por el usuario): en `datos/escudos.json` (club y temporadas) e `imagenes/escudos/` (240x276), con crédito y `nota`. Ningún club lleva dibujo propio: todos salen de Wikimedia Commons, y la licencia se mira en la ficha de cada archivo. Reales: Milan, Inter, Bayern, Dortmund, Juventus y Como. Históricos del club: Real Madrid 1920, Arsenal 1949, Barcelona 1899, Atlético 1912, Ajax 1928, United 1902, City 1890 (Ardwick), Oporto 1893, Roma 1927, Nápoles 1984, PSG 1992 y Leverkusen 1970. Símbolos de la ciudad (sin histórico libre): Liverpool, Chelsea, Valencia, Lyon, Leicester y Brighton. Los que tienen partes negras van sobre blanco para verse en modo oscuro. Nunca escudos de federaciones. No publicar oficiales con derechos (el del Barça de 1910, protegido en España hasta 2057) ni fiarse de un oficial que alguien suba a Commons como obra propia. El usuario puede poner los suyos. Nada de fotos con derechos. Imágenes del usuario: solo en su dispositivo. Commons limita mucho su API: leer las páginas normales de `Category:Logos of ...`.

## Especificación pendiente
- **NO construir:** ataque/medio/defensa, tácticas, lesiones, forma, multijugador.

## Estado
- Goleadores (pedidos por el usuario tras la fase 1): `js/motor/goleadores.js`, con azar propio para no cambiar los resultados de una semilla. Solo marcan titulares; no hay cambios ni penaltis en juego. El mercado de apuestas de goleador sigue siendo futuro.
- Fotos: `datos/fotos.json` (id de jugador -> archivo, autor, licencia, enlace) e `imagenes/jugadores/`. Solo licencia libre; pantalla `#/creditos`. Todo equipo nuevo debe intentar traer las suyas. Cómo: API de en.wikipedia.org (`pageimages`, luego `imageinfo` con `extmetadata` y `iiurlwidth=500`, en lotes de 50), descargar solo la miniatura `thumburl` (nunca originales, Wikimedia lo pide), 1 por segundo y esperando si da 429; recortar la cara con OpenCV a 192x192 y revisar todas a ojo. Sin autor conocido, no se usa.
- Campo del once (pedido por el usuario, con otra web de ejemplo): jugadores grandes de cabeza y hombros sin fondo, en `imagenes/figuras/` (webp 240x264, uno por foto y con el mismo nombre; una prueba lo vigila). Se hacen del original con el modelo isnet, buscando dentro la cara ya revisada de `imagenes/jugadores/`, y se revisan a ojo; si el recorte sale mal, la figura es la foto redonda. Nunca cambiar la ropa ni poner camisetas del equipo a personas reales. Con imagen del usuario o sin foto sale el círculo. El campo es siempre oscuro y los rayos llevan el color del club (`--club`).
- Portada (pedida por el usuario, estilo de una web que enseñó: oscura, humo, jugador grande, botón blanco): `js/interfaz/portada.js`, jugadores y créditos en `js/datos/portada.js`, imágenes en `imagenes/portada/` (840x1000, fondo quitado con el modelo isnet, cabeza a la misma altura; el usuario las quiere algo pequeñas para que no se note qué fotos tienen menos calidad: cabeza de unos 365 px, y 270-295 en las de poca resolución). Alterna moderno (humo verde) y clásico (humo dorado), SIEMPRE uno solo cada vez, para que no parezca una foto real de varios juntos. Se para con el botón o con "Reducir movimiento". Clásicos elegidos por el usuario: Zidane y Cannavaro (los dos en la final de 2006, de espaldas: no hay libre de Cannavaro de frente en 2006), Bergkamp, Ronaldo 2002, Shevchenko (2004) y Kaká (2007); no volver a poner a Cruyff, Beckenbauer ni Rivellino. El usuario quiere a Ronaldo Nazario en 2002 con el flequillo: no hay foto libre donde se vea bien; está puesta la de la víspera de la final de 2002.
- Rótulo: símbolo SVG `#logo` en `index.html`, arriba a la derecha (así lo pidió el usuario); ETERNAL sale de la letra Exo 2 (licencia OFL) y XI es dibujo propio. Colores `--logo-1/2`. El icono (`iconos/app-*.png`) es el mismo rótulo con el XI más grande y la punta más corta, para que se lea en pequeño. El iPhone no cambia el icono ya instalado: hay que volver a añadir la app (antes, exportar copia).
- Web: https://planigol-lab.github.io/ETERNAL-XI-/ (distingue mayúsculas).
- Fases 1 a 5 aprobadas: plan inicial completo (entonces 53 equipos, instalable, sin conexión, portada nueva). A partir de aquí, solo los cambios que pida el usuario. Quiere que todo el mundo vea la misma portada: nada de fotos propias ahí.
- Sin conexión: `sw.js` sirve siempre una versión completa y comprobada con huellas (`archivos.json`), nunca mezcla. La nueva se baja de fondo y se estrena al abrir la app o con el botón "Actualizar" (`js/interfaz/instalar.js`). La app instalada en iPhone NO comparte datos con Safari: exportar copia en Safari e importarla en la app (explicado en Ajustes). Nunca pedir al usuario que borre datos de Safari.
- Apuestas: lógica en `js/apuestas/` (contrato de mercados en `index.js`; uno por archivo en `mercados/`), pantallas en `vistas/apuestas.js` y `boleto.js`. Nada de dinero real. El saldo NO se guarda: `balance()` lo deduce de `almacen.datos.apuestas.lista`. `avanzar()` en `vistas/torneo.js` guarda resultado y cobro a la vez. Eliminar un torneo devuelve sus apuestas abiertas.
- Cuotas: 1X2 exacta con el motor; las demás con `js/torneos/simulador.js` (10.000 torneos en un Web Worker; menos si hay muchísimos partidos, ver `simulacionesPara`). Repite las reglas de `calcular()` con números: si cambia una regla de torneos, cambiar los dos (`pruebas/simulador.test.js` compara ambos).
- Solo se apuesta en torneos, no en el cara a cara (allí la semilla se puede elegir).
- Torneos: lógica en `js/torneos/` (fuera se importa solo `index.js`), pantallas en `vistas/{torneos,crear-torneo,torneo}.js`. Se guarda en `almacen.datos.torneos` lo mínimo: configuración, copia congelada de equipos y del motor, sorteo y resultados; lo demás lo deduce `calcular()`. Cada partido usa la semilla `semilla|idPartido`, así que el orden de juego no cambia el resultado.
- Decisiones de torneos: exentos = mejor nota (copa) o mejores de los grupos; tras los grupos, mejor contra peor evitando repetir grupo; sin valor doble de goles fuera; tercer puesto siempre a partido único; "mejores terceros" vale para el puesto que toque y compara por media por partido.
- Estadísticas (pedidas por el usuario): `js/torneos/estadisticas.js`, siempre deducidas, no se guardan. Zamora = menos goles encajados por partido, con un mínimo de partidos (`CONFIG.torneos.zamoraMinimo`, 60 % del que más ha jugado); a igual media, más partidos; si siguen igual, compartido. El máximo goleador también puede ser compartido.
- Editor: `js/interfaz/vistas/editor.js` (pantallas) y `js/datos/mis-equipos.js` (lógica). Los originales no se tocan: `almacen.datos.misEquipos[id]` guarda una copia completa que los sustituye; restaurar = borrarla. Verificación de lo propio: `estado: "propio"`.
- Imágenes del usuario: IndexedDB (`js/guardado/imagenes.js`), claves `club:Nombre` (escudo de todo el club, pantalla `#/escudos`), `idEquipo` (escudo de un solo equipo, manda sobre el del club) e `idEquipo/idJugador`. Van dentro de la copia de seguridad.
- Equipos 2026-27 (tanda-06, pedidos por el usuario: Barcelona, Madrid, Bayern, PSG, Atlético, Arsenal, City, United, Como y Brighton): temporada EN CURSO, datos de Wikipedia a finales de diciembre de 2026. Notas por lo jugado; "titulos" es igual para toda la plantilla según trofeos y posición. Sus comentarios llevan partidos y goles hasta diciembre: al actualizarlos, rehacerlos todos a la vez, y al acabar la temporada poner los títulos.
- Los 58 equipos están verificados con Wikipedia (dorsales, plantilla, entrenador y títulos). Truco: leer la página normal con curl y una petición cada vez; si responde 429, esperar.
- Publicación: GitHub Pages lo activa el usuario a mano (la sesión no tiene permiso para hacerlo).
