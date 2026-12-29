// Cámaras del visor 3D: qué punto mira y desde dónde, según el segundo del partido.
//   crearCamara(recreo, parametros) -> (segundo, anchoPantalla) => { mira: { x, y }, desde: { x, y, alto }, ancho }
// Medidas en metros del campo (x a lo largo, y a lo ancho); la cámara está siempre en la banda de abajo, y > ANCHO.
// Además de la cámara de televisión hay otras, que elige recreo.toma(s): plano cercano de la celebración, vista aérea y
// los ángulos de las repeticiones (tras la portería, desde quien tira, la banda contraria y desde arriba).
// `ancho`: metros de campo que caben en pantalla a la altura del punto que mira. Depende solo del segundo.
import { ANCHO, LARGO } from './campo.js';

const limitar = (v, min, max) => Math.max(min, Math.min(max, v));
const mezclar = (x, y, p) => x + (y - x) * p;

export function crearCamara(recreo, p) {
  const tele = (s, pantalla) => {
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
  // Media corta del balón (o de quien celebra), para que las cámaras cercanas no tiemblen.
  const sigue = (s, { t0, t1 }, radio) => {
    let [x, y, n] = [0, 0, 0];
    for (let k = -3; k <= 3; k++) { const b = recreo.rastro(limitar(s + (k * radio) / 3, t0, t1 - 0.001)); x += b.x; y += b.y; n++; }
    return { x: x / n, y: y / n };
  };
  // Con una apertura fija (grados a lo ancho), como una cámara de verdad.
  const montar = (desde, mira, grados) => ({ desde, mira, ancho: 2 * Math.hypot(desde.x - mira.x, desde.y - mira.y, desde.alto - (mira.alto ?? 1)) * Math.tan((grados * Math.PI) / 360) });
  const otras = {
    panoramica(s, m) {
      const u = (s - m.t0) / (m.t1 - m.t0) - 0.5;
      return montar({ x: LARGO / 2 + u * 14, y: ANCHO + 44, alto: 40 }, { x: LARGO / 2 + u * 5, y: 14, alto: 2 }, 62);
    },
    // Los equipos salen del túnel hacia la cámara, que retrocede con ellos.
    salida(s, m) {
      const u = (s - m.t0) / (m.t1 - m.t0);
      return montar({ x: LARGO / 2 + 9 - 5 * u, y: 14 + 7 * u, alto: 5.2 + 0.6 * u }, { x: LARGO / 2, y: -3 + 6.5 * u, alto: 1.5 }, 46);
    },
    // El árbitro con la tarjeta o el juez de línea con la bandera. No se gira a buscar el balón.
    oficial(s, m) {
      const u = (s - m.t0) / (m.t1 - m.t0);
      const dentro = m.linier && m.foco.y > ANCHO / 2 ? -1 : 1; // desde dentro del campo
      return montar({ x: m.foco.x + 2.2, y: m.foco.y + dentro * (11 - u), alto: 2.6 }, { x: m.foco.x, y: m.foco.y, alto: m.linier ? 2.3 : 1.9 }, m.linier ? 40 : 44);
    },
    festejo(s, m) {
      const c = sigue(s, m, 0.4);
      const u = (s - m.t0) / (m.t1 - m.t0);
      return montar({ x: limitar(m.fiesta.x + m.corre * 6, -4, LARGO + 4), y: m.fiesta.y + 11, alto: 3.6 }, { ...c, alto: 1.9 }, 46 - 8 * u);
    },
    porteria(s, m) {
      const c = sigue(s, m, 0.25);
      const x = m.corre > 0 ? LARGO + 8.2 : -8.2;
      const w = 0.35 * limitar(Math.abs(c.x - m.meta.x) / 12, 0, 1); // al final, solo el balón
      return montar({ x, y: ANCHO / 2 + (m.meta.y < ANCHO / 2 ? 5 : -5), alto: 6.2 }, { x: mezclar(c.x, m.remate.x, w), y: mezclar(c.y, m.remate.y, w), alto: 1.6 }, 56);
    },
    tirador(s, m) {
      const d = Math.hypot(m.meta.x - m.remate.x, m.meta.y - m.remate.y) || 1;
      const [ux, uy] = [(m.meta.x - m.remate.x) / d, (m.meta.y - m.remate.y) / d];
      const u = (s - m.t0) / (m.t1 - m.t0);
      return montar({ x: m.remate.x - ux * (12 - 3 * u) - uy * 3, y: m.remate.y - uy * (12 - 3 * u) + ux * 3, alto: 4.6 }, { x: mezclar(m.remate.x, m.meta.x, 0.6), y: mezclar(m.remate.y, m.meta.y, 0.6), alto: 1.4 }, 52);
    },
    // A ras de césped, de lado y cerca, desde la banda más próxima: para chilenas, voleas y vaselinas.
    lateral(s, m) {
      const c = sigue(s, m, 0.2);
      const u = limitar((s - m.golpe) / 0.5, 0, 1); // primero, quien remata; luego, el balón
      return montar({ x: m.remate.x - m.corre * 1.5, y: m.remate.y + (m.remate.y < ANCHO / 2 ? -1 : 1) * m.lejos, alto: 2.4 }, { x: mezclar(m.remate.x + m.corre * 1.2, c.x, u), y: mezclar(m.remate.y, c.y, u), alto: 2.1 }, 46);
    },
    contraria(s, m) {
      const c = sigue(s, m, 0.25);
      return montar({ x: mezclar(m.remate.x, m.meta.x, 0.35), y: -3.2, alto: 5 }, { ...c, alto: 1.4 }, 38);
    },
    aerea(s, m) {
      const c = sigue(s, m, 0.3);
      return montar({ x: m.remate.x - m.corre * 17, y: mezclar(ANCHO / 2, m.remate.y, 0.7) + 3, alto: 20 }, { x: mezclar(c.x, m.meta.x, 0.4), y: mezclar(c.y, m.meta.y, 0.4), alto: 1 }, 52);
    },
  };
  return (s, pantalla) => {
    const m = recreo.toma?.(s);
    if (!otras[m?.tipo]) return tele(s, pantalla);
    const c = otras[m.tipo](s, m);
    if (['panoramica', 'salida', 'oficial'].includes(m.tipo)) return c;
    // Si el balón se escapa por un lado, la cámara gira lo justo para no perderlo.
    const b = recreo.rastro(s);
    const [dx, dy] = [c.mira.x - c.desde.x, c.mira.y - c.desde.y];
    const [bx, by] = [b.x - c.desde.x, b.y - c.desde.y];
    const d = Math.hypot(dx, dy);
    const angulo = Math.atan2(dx * by - dy * bx, dx * bx + dy * by);
    const tope = 0.82 * Math.atan(c.ancho / 2 / Math.hypot(d, c.desde.alto - c.mira.alto));
    const gira = angulo - limitar(angulo, -tope, tope);
    if (gira) c.mira = { ...c.mira, x: c.desde.x + dx * Math.cos(gira) - dy * Math.sin(gira), y: c.desde.y + dx * Math.sin(gira) + dy * Math.cos(gira) };
    return c;
  };
}
