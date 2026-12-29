// Cartas del modo Rachas: suben un tanto por ciento la nota de un jugador del once y se gastan a los pocos partidos.
// Solo cuentan en Rachas; nunca en torneos, apuestas, cara a cara ni reto del día. Se ganan jugando y no se compran.
//
//   cartasVacias()                  -> lo que se guarda en almacen.datos.cartas
//   premioReto(reto)                -> rareza que da un reto del día ya jugado: solo el mejor premio
//   entregarRetos(datos, viendo)    -> { cartas, reto, nuevas } o null si no hay nada que dar. "viendo": fecha del reto que
//                                      se está viendo en directo, que no se entrega hasta el final para no destriparlo
//   apuntarActividad(cartas, que, dia) -> cuenta un partido de cara a cara ('caras') o un torneo acabado ('torneos')
//   entregarCartas(datos, { dia, directo }) -> todo lo pendiente (retos, actividad y nivel de racha):
//                                      { cartas, reto, rachas, nuevas } o null. "directo": almacen.datos.directo
//   poner(cartas, jugador, carta)   -> se la pone a ese jugador (y se la quita a quien la tuviera); null la quita
//   ponerMejores(cartas, equipo)    -> las mejores cartas, a los jugadores a los que más suben
//   quitarTodas(cartas)
//   puestasEn(cartas, equipo)       -> Map de id de titular a su carta
//   conCartas(equipo, cartas)       -> el equipo con las notas ya subidas; pueden pasar de 10 (lo decidió el usuario)
//   gastar(cartas, equipo)          -> tras un partido: un uso menos de cada carta puesta; sin usos, desaparece
//
// cartas: { lista: [{ id, rareza, usos, origen, fecha }], puestas: { idJugador: idCarta },
//           hoy: { dia, caras, torneos, dados: [premios ya dados ese día] } }
import { CONFIG } from '../config.js';
import { notaEquipo, redondear } from '../datos/notas.js';

const P = CONFIG.cartas;
export const RAREZAS = Object.keys(P.rarezas); // de menos a más
const diaNuevo = (dia) => ({ dia, caras: 0, torneos: 0, dados: [] });
export const cartasVacias = () => ({ lista: [], puestas: {}, hoy: diaNuevo('') });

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

const deHoy = (cartas, dia) => (cartas.hoy.dia === dia ? cartas.hoy : diaNuevo(dia));

export function apuntarActividad(cartas, que, dia) {
  const hoy = deHoy(cartas, dia);
  return { ...cartas, hoy: { ...hoy, [que]: hoy[que] + 1 } };
}

// Premio de Rachas por el último partido: { clave, rareza, cuantas } o null. Ganar en el nivel n es llegar al n + 1.
function premioRacha({ gana, previas }, ultimoNivel) {
  if (!gana) return null;
  const victorias = previas + 1;
  if (victorias === ultimoNivel) return { clave: 'cima', ...P.cima };
  const rareza = victorias < ultimoNivel ? P.niveles[victorias + 1] : null;
  return rareza ? { clave: `nivel${victorias + 1}`, rareza, cuantas: 1 } : null;
}

export function entregarCartas({ cartas, reto, rachas }, { dia, directo = null }) {
  const nuevas = [];
  let c = cartas;
  const dar = (clave, rareza, cuantas = 1) => {
    if (c.hoy.dados.includes(clave)) return [];
    const suyas = Array.from({ length: cuantas }, (_, k) => ({ id: `${clave}|${c.hoy.dia}|${k}`, rareza, usos: P.usos, origen: clave, fecha: c.hoy.dia }));
    nuevas.push(...suyas);
    c = { ...c, lista: [...c.lista, ...suyas], hoy: { ...c.hoy, dados: [...c.hoy.dados, clave] } };
    return suyas.map((x) => x.rareza);
  };
  // La actividad va con el día en que se hizo, aunque se entregue pasada la medianoche.
  if (c.hoy.caras >= P.cara.partidos) dar('cara', P.cara.rareza);
  if (c.hoy.torneos) dar('torneo', P.torneo.rareza);
  let r = rachas;
  if (r.ultimo?.premio === null && !directo?.racha) {
    const p = premioRacha(r.ultimo, rachas.veces.length - 1);
    if (p) c = { ...c, hoy: deHoy(c, dia) };
    r = { ...r, ultimo: { ...r.ultimo, premio: p ? dar(p.clave, p.rareza, p.cuantas) : [] } };
  }
  const deRetos = entregarRetos({ cartas: c, reto }, directo?.reto);
  if (deRetos) nuevas.push(...deRetos.nuevas);
  return deRetos || r !== rachas || c !== cartas ? { cartas: deRetos?.cartas ?? c, reto: deRetos?.reto ?? reto, rachas: r, nuevas } : null;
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
  return { ...cartas, lista, puestas: Object.fromEntries(Object.entries(cartas.puestas).filter(([, c]) => quedan.has(c))) };
}
