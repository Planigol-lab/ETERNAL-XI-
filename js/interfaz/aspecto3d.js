// Qué distingue a unos muñecos de otros en el 3D: peinado, barba, estatura y el dibujo de la camiseta.
// El aspecto sale al azar del id de cada jugador, siempre el mismo. NO pretende parecerse a la persona real.
import { crearAzar } from '../motor/index.js';

export const PEINADOS = { corto: 34, rapado: 22, rizado: 16, largo: 12, cresta: 8, mono: 8 };
const PELOS = ['#2b211c', '#15110f', '#4a3222', '#2b211c', '#5f3f24', '#15110f', '#dcb968'];

export function aspecto(id, portero = false) {
  const azar = crearAzar(`aspecto|${id}`);
  let x = azar() * Object.values(PEINADOS).reduce((s, p) => s + p, 0);
  const peinado = Object.keys(PEINADOS).find((k) => (x -= PEINADOS[k]) < 0) ?? 'corto';
  return {
    peinado, pelo: PELOS[Math.floor(azar() * PELOS.length)], barba: azar() < 0.4,
    alto: 0.955 + azar() * 0.08 + (portero ? 0.02 : 0), // 1 = 1,80 m
    ancho: 0.96 + azar() * 0.1,
  };
}

export const DIBUJOS = ['liso', 'rayas', 'aros', 'cuadros', 'banda', 'franja', 'mangas'];
// Camisetas típicas que no salen del dibujo del escudo. Solo colores y formas: ni escudos ni marcas.
const PROPIOS = [['croacia-', 'cuadros'], ['river-plate-', 'banda'], ['boca-juniors-', 'franja'], ['celtic-', 'aros'], ['flamengo-', 'aros']];
// Si el equipo juega con otro color para no confundirse con el rival, va de liso.
export function dibujoCamiseta(e, camiseta) {
  const segundo = e.colores[1];
  if (!segundo || camiseta !== e.colores[0]) return { dibujo: 'liso', segundo: camiseta };
  const dibujo = PROPIOS.find(([id]) => e.id?.startsWith(id))?.[1] ?? e.patron;
  return DIBUJOS.includes(dibujo) && dibujo !== 'liso' ? { dibujo, segundo } : { dibujo: 'liso', segundo: camiseta };
}
