# Eternal XI

**Abrir la app:** https://planigol-lab.github.io/ETERNAL-XI-/

Web app para enfrentar equipos históricos de fútbol desde el año 2000. Funciona en el navegador del iPhone y el iPad, sin servidor, y guarda los datos solo en el dispositivo.

## Estado
- **Fase 1, construida:** 4 equipos, fichas con once ideal, notas explicadas, buscador, cara a cara, goleadores, simulador, fotos de jugadores con sus créditos, ajustes del motor y copia de seguridad.
- Fase 2: los 16 equipos, el editor y las imágenes propias.
- Fase 3: torneos. Fase 4: apuestas ficticias. Fase 5: pulido, instalación (PWA) y más equipos.

## Notas
Cada jugador recibe de 1 a 10 en cuatro criterios: rendimiento (40 %), importancia en el equipo (25 %), nivel frente a los mejores de su puesto (20 %) y títulos y premios (15 %). La nota del equipo es la media de sus 11 titulares. Son valoraciones propias, no datos oficiales.

## Datos
Los equipos marcados como "pendiente de verificar" aún no se han contrastado del todo con fuentes.

Para añadir una tanda: crear `datos/tandas/tanda-NN.json` con el mismo formato que `tanda-01.json`, apuntarla en `datos/indice.json` y ejecutar `npm run validar`.

## Carpetas
| Carpeta | Contenido |
|---|---|
| `js/config.js` | Todos los parámetros ajustables |
| `datos/` | Equipos, por tandas |
| `js/datos/` | Notas, formaciones, buscador y validador |
| `js/motor/` | Motor de partidos, sustituible |
| `js/torneos/`, `js/apuestas/` | Fases 3 y 4 |
| `js/guardado/` | Datos del dispositivo y copias |
| `js/interfaz/` | Pantallas |
| `pruebas/` | Pruebas automáticas (`npm test`) |

App de aficionado, sin relación con ningún club. Los escudos son dibujos genéricos propios.
