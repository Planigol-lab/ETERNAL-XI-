# Eternal XI

**Abrir la app:** https://planigol-lab.github.io/ETERNAL-XI-/

Web app para enfrentar clubes de fútbol desde la temporada 1999-2000 y selecciones desde 1995. Funciona en el navegador del iPhone y el iPad, sin servidor, y guarda los datos solo en el dispositivo.

## Estado
- **Fase 1, aprobada:** fichas con once ideal, notas explicadas, buscador, cara a cara, goleadores, simulador, fotos con sus créditos, ajustes del motor y copia de seguridad.
- **Fase 2, aprobada:** los 16 equipos, editor de equipos y jugadores, equipos propios e imágenes desde el dispositivo.
- **Fase 3, aprobada:** torneos de liguilla, eliminatorias o grupos con eliminatorias, con sorteo al azar, por bombos o manual, calendario, clasificación, cuadro, podio, máximo goleador, trofeo Zamora, estadísticas e historial.
- **Fase 4, aprobada:** apuestas con monedas ficticias (1X2, campeón, finalista, tercer puesto y clasificado de grupo), con cuotas calculadas al simular el torneo 10.000 veces.
- **Fase 5, aprobada:** 53 equipos (32 clubes y 21 selecciones, desde Hungría 1954 hasta España 2026), app instalable en la pantalla de inicio, funciona sin conexión y avisa de las versiones nuevas.
- **Equipos actuales:** a petición del usuario se quitaron las selecciones anteriores a 1995 y se añadieron 10 equipos de la temporada 2026-27. Hay 58 equipos: 42 clubes y 16 selecciones, de Alemania 1996 a España 2026, con todas las campeonas del Mundial y de la Eurocopa de esos años.
- **16 selecciones más:** finalistas, semifinalistas y sorpresas de 1998 a 2022, de Brasil 1998 a Marruecos 2022. Hay 32 selecciones, así que se puede jugar un Mundial de 32.
- **16 clubes más:** del Deportivo 1999-00 al Real Madrid 2021-22, diez de ellos clubes nuevos.
- **Los 101 equipos:** once clubes nuevos (Girona 2023-24, Flamengo 2019, River Plate 2018, Santos 2011, Tottenham 2018-19, Atalanta 2023-24, Schalke 2010-11, PSV 2004-05, Real Sociedad 2002-03, Zenit 2007-08 y Celtic 2002-03) y un repaso de las notas de todos. En total, 68 clubes y 32 selecciones.
- **Fotos de los equipos nuevos:** en total ya hay 1387 jugadores con foto libre; el resto muestra sus iniciales.
- **Partido en directo:** desde Cara a cara y desde los torneos. El motor decide el resultado como siempre y el directo lo cuenta en 3 minutos (algo más si hay prórroga o penaltis), con un campo visto desde arriba donde se mueven los 22 jugadores, el balón y el árbitro, con cambio de campo en el descanso, narración, goles, estadísticas y los onces de los dos equipos. Se ven los córners, las faltas, las celebraciones y, en los penaltis, la portería de cerca con el marcador de la tanda. El campo solo dibuja lo que ya ha decidido el motor. En cada gol tiembla el campo, vibra el móvil (solo Android) y, si se activa, ruge la grada. Se puede pausar, acelerar, saltar al final y seguir más tarde.
- **Visor 3D:** en el directo, el botón 3D/2D cambia de vista cuando quieras y se recuerda. Estadio con gradas y focos con haces de luz en el aire y un tono de color distinto según el ambiente, como en la tele, de día, al atardecer o de noche, a veces con lluvia o nieve; muñecos con peinados distintos y la camiseta de rayas, aros o lisa de cada equipo, árbitro y cámara de televisión. Enseña un resumen de hasta 3 minutos: todos los goles y las mejores ocasiones, cada jugada entera hasta el remate, con jugadores con nombre y dorsal, sombras, público, chuts, cabezazos, estiradas, entradas y celebraciones animadas. Cada gol se repite a cámara lenta desde otra cámara, y la grada salta, ondea banderas y suena si activas el sonido. Es el mismo partido que el 2D (mismo resultado y goleadores), funciona sin conexión y, si el dispositivo no puede con él, vuelve solo al 2D. Usa [three.js](https://threejs.org) (licencia MIT), guardado en `js/terceros/`.
- **Goles variados y jugador del partido:** en el 3D se marca de falta directa, chilena, volea, vaselina, cabeza, desde lejos o tras un rechace; al acabar el directo sale el jugador del partido con su foto y sus méritos.
- **Ambiente de partido:** los equipos salen del túnel, hay jueces de línea, amarillas y fueras de juego de adorno (sin rojas y sin efecto en nada), césped que brilla con la lluvia y estela en los tiros fuertes.
- **Césped con volumen en el 3D:** briznas con relieve y sombra, franjas de segado y líneas de cal, con cualquier luz y tiempo.
- **Rachas online (preparado, aún sin abrir):** cuenta con apodo y código, partidos que juega el servidor y ranking mundial. El servidor está en `servidor/` y se publica con `node herramientas/servidor.js subir REF`. Se abre poniendo su dirección en `CONFIG.online.url`.
- **Reto del día:** cada día, el mismo partido para todo el mundo. Pones tu marcador (y, si quieres, un goleador) antes de verlo, ganas una carta para Rachas, mejor cuanto más aciertes, y puedes retar a un amigo.
- **Rachas:** un modo aparte. Eliges un equipo e intentas ganar todos los partidos seguidos que puedas en 10 niveles, de rivales más flojos a los mejores de la historia. Si empatas, hay prórroga y penaltis; al perder, se acaba la racha. Guarda tus mejores rachas y cuenta las veces que has alcanzado cada nivel.
- **Menú:** «Modo libre» reúne Cara a cara y Torneos, y Rachas, el modo estrella, va destacado.
- **Aspecto de las cartas:** bronce martillado con balón, plata facetada con estrella y oro con rayos y corona; al ganarlas se reparten desde un mazo y las mejores estallan en el centro.
- **Contra las trampas en Rachas:** una copia de seguridad no recupera una racha perdida ni cartas gastadas, se detecta si el archivo se ha modificado y cambiar la fecha no repite los premios del día.
- **Fondo de Rachas:** un jugador emblemático muy difuminado, distinto cada vez que entras.
- **Cartas:** bronce, plata, oro y diamante. Todos empiezan con 2 de cada tipo de regalo. Se ganan con el reto del día, jugando cara a cara, acabando torneos y subiendo niveles en Rachas (mejores cuanto más flojo es el equipo que eliges), y suben la nota de un jugador de tu once en Rachas durante 5 partidos. Al ganarlas se giran una a una, y en el partido en directo se ve qué jugadores las llevan.
- **Emoción:** en los torneos, tu apuesta aparece en directo y cambia de color según vas ganando o perdiendo; al acertar, las monedas vuelan a tu saldo; y el campeón levanta la copa en 3D con confeti y fuegos artificiales (se puede repetir desde el torneo).
- **Salón de la fama:** cada partido que juegas queda guardado para siempre. Clasificación histórica de equipos (victorias, porcentaje, títulos y Puntos Eternal), máximos goleadores y porteros menos goleados, récords, rivalidades entre dos equipos y aviso de lo que cambia tras cada partido.
- **Portada nueva:** a pantalla completa, con jugadores modernos y clásicos que se turnan, y rótulo propio.

## Notas
Cada jugador recibe de 1 a 10 en cuatro criterios: rendimiento (40 %), importancia en el equipo (25 %), nivel frente a los mejores de su puesto (20 %) y títulos y premios (15 %). La nota del equipo es la media de sus 11 titulares. Son valoraciones propias, no datos oficiales.

## Datos
La plantilla, los dorsales, el entrenador y los títulos de los 101 equipos están contrastados con Wikipedia. Los de la 2026-27 son una temporada en curso, con datos de finales de diciembre de 2026. Un equipo nuevo sin contrastar se marca como "pendiente de verificar". Lo que se edita en la app se guarda solo en el dispositivo.

Para añadir una tanda: crear `datos/tandas/tanda-NN.json` con el mismo formato que `tanda-01.json`, apuntarla en `datos/indice.json` y ejecutar `npm run validar`. Las selecciones llevan `"tipo": "seleccion"` y un solo año en `temporada`, desde 1995. Los clubes de ligas de enero a diciembre también llevan un solo año.

Después de cambiar cualquier archivo hay que ejecutar `npm run archivos`: rehace `archivos.json`, la lista que usa el modo sin conexión. Una prueba avisa si se olvida.

## Carpetas
| Carpeta | Contenido |
|---|---|
| `js/config.js` | Todos los parámetros ajustables |
| `datos/` | Equipos, por tandas |
| `js/datos/` | Notas, formaciones, buscador y validador |
| `js/motor/` | Motor de partidos, sustituible |
| `js/torneos/` | Formatos, sorteo, calendario, clasificación y cuadro |
| `js/apuestas/` | Cuotas, cuentas y mercados, uno por archivo |
| `js/guardado/` | Datos del dispositivo y copias |
| `js/interfaz/` | Pantallas |
| `sw.js`, `archivos.json` | Modo sin conexión |
| `pruebas/` | Pruebas automáticas (`npm test`) |

App de aficionado, sin relación con ningún club ni federación. Los escudos reales son solo los de dominio público (Milan, Inter y Bayern, y los históricos de Real Madrid y Arsenal) y siguen siendo marcas de sus clubes; el resto son dibujos propios, no los oficiales. El de Liverpool usa un ave con licencia CC BY-SA 4.0. Detalles en la pantalla de créditos.


Las apuestas son un juego con monedas ficticias: no hay dinero real, pagos, premios ni compra de monedas.
