// Cámara de televisión del visor 3D: qué punto mira y desde dónde, según el segundo del partido.
//   crearCamara(recreo, parametros) -> (segundo, anchoPantalla) => { mira: { x, y }, desde: { x, y, alto }, ancho }
// Medidas en metros del campo (x a lo largo, y a lo ancho); la cámara está siempre en la banda de abajo, y > ANCHO.
// `ancho`: metros de campo que caben en pantalla a la altura del punto que mira. Depende solo del segundo.
import { ANCHO, LARGO } from './campo.js';

const limitar = (v, min, max) => Math.max(min, Math.min(max, v));
const mezclar = (x, y, p) => x + (y - x) * p;

export function crearCamara(recreo, p) {
  return (s, pantalla) => {
    const plano = recreo.tramo?.(s) ?? { t0: -Infinity, t1: Infinity }; // en el resumen no mira más allá del corte
    // El operador se adelanta un poco y no da tirones: media del recorrido del balón alrededor de este momento.
    let [x, y, xx, pesos] = [0, 0, 0, 0];
    for (let k = -6; k <= 6; k++) {
      const w = 7 - Math.abs(k);
      const b = recreo.rastro(limitar(s + 0.1 + (k * p.suavidad) / 6, plano.t0, plano.t1 - 0.001));
      x += b.x * w; y += b.y * w; xx += b.x * b.x * w; pesos += w;
    }
    x /= pesos; y /= pesos;
    const recorre = Math.sqrt(Math.max(0, xx / pesos - x * x)); // si el balón cruza el campo deprisa, abre plano
    // Si el balón se escapa del cuadro, la cámara lo alcanza.
    const b = recreo.rastro(s);
    const cerca = recreo.escena(s).camara; // 1 en los penaltis
    const ancho = mezclar(limitar(pantalla / p.pixelesPorMetro, p.anchoMinimo, p.anchoMaximo) + Math.min(p.abre, recorre * 0.9), p.anchoPenaltis, cerca);
    const margen = ancho * 0.44;
    x = limitar(x, b.x - margen, b.x + margen);
    x = mezclar(limitar(x, ancho * 0.27, LARGO - ancho * 0.27), LARGO - ancho * 0.36, cerca);
    y = mezclar(ANCHO / 2 + (y - ANCHO / 2) * 0.62 - 2 + Math.max(0, ancho - 38) * p.baja, ANCHO / 2, cerca); // con plano ancho mira más abajo: más césped y menos grada
    return { mira: { x, y }, desde: { x: LARGO / 2 + (x - LARGO / 2) * 0.86, y: ANCHO + p.lejos, alto: p.altura }, ancho };
  };
}
