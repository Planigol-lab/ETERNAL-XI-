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
- Comprobar con `npm run validar` y `npm test`, y mirar la app en un navegador con tamaño iPhone.

## Datos
- Equipo = club + temporada. "Barcelona 2009" = 2008-09.
- No inventar. Sin contrastar con fuentes: `verificacion.estado = "pendiente"`. Verificado exige fuentes.
- La nota NO se escribe: se calcula de `valoracion` (40/25/20/15). Un campo `nota` explícito la sustituye (para el editor).
- Escala: 10 histórica, 9 élite mundial, 8 estrella, 7 buen titular, 6 correcto, 5 o menos bajo. Porteros y defensas por su función. Mismo criterio en todas las épocas.
- Guía para "titulos": triplete 9,7-10; Liga + Champions 9,5-10; Liga + Copa 8,5-9; liga invicta 8,4-8,8; más si hay premios individuales, menos para suplentes.
- El once va en el orden de puestos de `js/datos/formaciones.js` (portero primero, defensa de derecha a izquierda).
- El mismo jugador usa el mismo `id` en todos sus equipos.
- Escudos reales (pedidos por el usuario): solo los de dominio público en Wikimedia Commons, en `datos/escudos.json` (club y temporadas) e `imagenes/escudos/`, con crédito. Hoy: Milan, Inter y Bayern. Con derechos y por tanto NO: Real Madrid, Barcelona (libre solo en EE. UU.), United, City, Chelsea, Liverpool y Arsenal; esos usan el genérico o la imagen que ponga el usuario. Nada de fotos con derechos. Imágenes del usuario: solo en su dispositivo.

## Especificación pendiente
- **Fase 4, apuestas:** 1.000 monedas ficticias, reiniciable; nada de dinero real. Mercados como módulos (nombre, opciones, probabilidad, resolución): 1X2, campeón, finalista, tercer puesto (solo si se juega), clasificado de grupo. Cuota = 1 / (prob × (1 + margen)), mínimo 1,01, margen 5 % editable. Con varios ganadores, probabilidad de cada opción por separado. Cuotas de torneo: 10.000 simulaciones sin bloquear la pantalla, recalculadas tras cada partido. Cuota fijada al apostar; cierre antes del partido o si ya está decidido. No apostar más del saldo ni pagar dos veces. Historial y balance.
- **Fase 5:** pulido, PWA instalable, más equipos.
- **NO construir:** ataque/medio/defensa, tácticas, lesiones, forma, multijugador.

## Estado
- Goleadores (pedidos por el usuario tras la fase 1): `js/motor/goleadores.js`, con azar propio para no cambiar los resultados de una semilla. Solo marcan titulares; no hay cambios ni penaltis en juego. El mercado de apuestas de goleador sigue siendo futuro.
- Fotos: `datos/fotos.json` (id de jugador -> archivo, autor, licencia, enlace) e `imagenes/jugadores/`. Solo licencia libre; pantalla `#/creditos`. Todo equipo nuevo debe intentar traer las suyas. Cómo: API de en.wikipedia.org (`pageimages`, luego `imageinfo` con `extmetadata` y `iiurlwidth=500`, en lotes de 50), descargar solo la miniatura `thumburl` (nunca originales, Wikimedia lo pide), 1 por segundo y esperando si da 429; recortar la cara con OpenCV a 192x192 y revisar todas a ojo. Sin autor conocido, no se usa.
- Web: https://planigol-lab.github.io/ETERNAL-XI-/ (distingue mayúsculas).
- Fases 1 y 2 aprobadas. Fase 3 (torneos) construida; falta el visto bueno del usuario para empezar la 4.
- Torneos: lógica en `js/torneos/` (fuera se importa solo `index.js`), pantallas en `vistas/{torneos,crear-torneo,torneo}.js`. Se guarda en `almacen.datos.torneos` lo mínimo: configuración, copia congelada de equipos y del motor, sorteo y resultados; lo demás lo deduce `calcular()`. Cada partido usa la semilla `semilla|idPartido`, así que el orden de juego no cambia el resultado.
- Decisiones de torneos: exentos = mejor nota (copa) o mejores de los grupos; tras los grupos, mejor contra peor evitando repetir grupo; sin valor doble de goles fuera; tercer puesto siempre a partido único; "mejores terceros" vale para el puesto que toque y compara por media por partido.
- Estadísticas (pedidas por el usuario): `js/torneos/estadisticas.js`, siempre deducidas, no se guardan. Zamora = menos goles encajados por partido, con un mínimo de partidos (`CONFIG.torneos.zamoraMinimo`, 60 % del que más ha jugado); a igual media, más partidos; si siguen igual, compartido. El máximo goleador también puede ser compartido.
- Para la fase 4: `jugarTodo` tarda de 0,5 ms (copa de 16) a 7 ms (liga de 16 a doble vuelta) en el ordenador; 10.000 simulaciones piden un Web Worker y quizá un camino rápido.
- Editor: `js/interfaz/vistas/editor.js` (pantallas) y `js/datos/mis-equipos.js` (lógica). Los originales no se tocan: `almacen.datos.misEquipos[id]` guarda una copia completa que los sustituye; restaurar = borrarla. Verificación de lo propio: `estado: "propio"`.
- Imágenes del usuario: IndexedDB (`js/guardado/imagenes.js`), claves `club:Nombre` (escudo de todo el club, pantalla `#/escudos`), `idEquipo` (escudo de un solo equipo, manda sobre el del club) e `idEquipo/idJugador`. Van dentro de la copia de seguridad.
- Los 16 equipos están verificados con Wikipedia (dorsales, plantilla, entrenador y títulos). Truco: leer la página normal con curl y una petición cada vez; si responde 429, esperar.
- Publicación: GitHub Pages lo activa el usuario a mano (la sesión no tiene permiso para hacerlo).
