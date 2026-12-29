// Cartas del modo Rachas: suben un tanto por ciento la nota de un jugador del once y se gastan a los pocos partidos.
// Solo cuentan en Rachas; nunca en torneos, apuestas, cara a cara ni reto del día. Se ganan jugando y no se compran.
//
//   cartasVacias()                  -> lo que se guarda en almacen.datos.cartas
//   premioReto(reto)                -> rareza que da un reto del día ya jugado: solo el mejor premio
//   entregarRetos(datos, viendo)    -> { cartas, reto, nuevas } o null si no hay nada que dar. "viendo": fecha del reto que
//                                      se está viendo en directo, que no se entrega hasta el final para no destriparlo
//   poner(cartas, jugador, carta)   -> se la pone a ese jugador (y se la quita a quien la tuviera); null la quita
//   ponerMejores(cartas, equipo)    -> las mejores cartas, a los jugadores a los que más suben
//   quitarTodas(cartas)
//   puestasEn(cartas, equipo)       -> Map de id de titular a su carta
//   conCartas(equipo, cartas)       -> el equipo con las notas ya subidas; pueden pasar de 10 (lo decidió el usuario)
//   gastar(cartas, equipo)          -> tras un partido: un uso menos de cada carta puesta; sin usos, desaparece
//
// cartas: { lista: [{ id, rareza, usos, origen, fecha }], puestas: { idJugador: idCarta } }
import { CONFIG } from '../config.js';
import { notaEquipo, redondear } from '../datos/notas.js';

const P = CONFIG.cartas;
export const RAREZAS = Object.keys(P.rarezas); // de menos a más
export const cartasVacias = () => ({ lista: [], puestas: {} });

export function premioReto({ signo, exacto, goleador }) {
  return P.reto[exacto ? 'exacto' : signo && goleador ? 'goleador' : signo ? 'signo' : 'jugar'];
}

export function entregarRetos({ cartas, reto }, viendo = null) {
  const nuevas = [];
  const lista = reto.map((x) => {
    if (x.carta || x.fecha === viendo) return x;
    const rareza = premioReto(x);
    nuevas.push({ id: `reto|${x.fecha}`, rareza, usos: P.usos, origen: 'reto', fecha: x.fecha });
    return { ...x, carta: rareza };
  });
  return nuevas.length ? { cartas: { ...cartas, lista: [...cartas.lista, ...nuevas] }, reto: lista, nuevas } : null;
}

export function poner(cartas, jugador, carta) {
  const puestas = Object.fromEntries(Object.entries(cartas.puestas).filter(([j, c]) => j !== jugador && c !== carta));
  if (carta && cartas.lista.some((c) => c.id === carta)) puestas[jugador] = carta;
  return { ...cartas, puestas };
}

export const quitarTodas = (cartas) => ({ ...cartas, puestas: {} });

// Más rara primero y, a igual rareza, la que menos usos tenga, para no dejar muchas a medias.
export const ordenadas = (lista) => [...lista].sort((x, y) => RAREZAS.indexOf(y.rareza) - RAREZAS.indexOf(x.rareza) || x.usos - y.usos || (x.id < y.id ? -1 : 1));

export function ponerMejores(cartas, equipo) {
  const once = [...equipo.titulares].sort((x, y) => y.nota - x.nota);
  return { ...cartas, puestas: Object.fromEntries(ordenadas(cartas.lista).slice(0, once.length).map((c, i) => [once[i].id, c.id])) };
}

export function puestasEn({ lista, puestas }, equipo) {
  return new Map(equipo.titulares.map((j) => [j.id, lista.find((c) => c.id === puestas[j.id])]).filter(([, c]) => c));
}

export const notaCon = (nota, rareza) => redondear(nota * (1 + P.rarezas[rareza].mejora));

export function conCartas(equipo, cartas) {
  const puestas = puestasEn(cartas, equipo);
  if (!puestas.size) return equipo;
  const titulares = equipo.titulares.map((j) => (puestas.has(j.id) ? { ...j, nota: notaCon(j.nota, puestas.get(j.id).rareza) } : j));
  return { ...equipo, titulares, nota: notaEquipo(titulares) };
}

export function gastar(cartas, equipo) {
  const usadas = new Set([...puestasEn(cartas, equipo).values()].map((c) => c.id));
  const lista = cartas.lista.map((c) => (usadas.has(c.id) ? { ...c, usos: c.usos - 1 } : c)).filter((c) => c.usos > 0);
  const quedan = new Set(lista.map((c) => c.id));
  return { lista, puestas: Object.fromEntries(Object.entries(cartas.puestas).filter(([, c]) => quedan.has(c))) };
}
