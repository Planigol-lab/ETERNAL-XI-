// Cartas del modo Rachas: suben un tanto por ciento la nota de un jugador del once y se gastan a los pocos partidos.
// Solo cuentan en Rachas; nunca en torneos, apuestas, cara a cara ni reto del día. Se ganan jugando y no se compran.
//
//   cartasVacias()                  -> lo que se guarda en almacen.datos.cartas
//   premioReto(reto)                -> rareza que da un reto del día ya jugado: solo el mejor premio
//   entregarRetos(datos, viendo)    -> { cartas, reto, nuevas } o null si no hay nada que dar. "viendo": fecha del reto que
//                                      se está viendo en directo, que no se entrega hasta el final para no destriparlo
//   apuntarActividad(cartas, que, dia) -> cuenta un partido de cara a cara ('caras') o un torneo acabado ('torneos')
//   entregarCartas(datos, { dia, directo }) -> todo lo pendiente (regalo, retos, actividad y nivel de racha):
//                                      { cartas, reto, rachas, nuevas } o null. "directo": almacen.datos.directo
//   premiosGrupo(grupo)             -> premios de Rachas con un equipo de ese grupo
//   poner(cartas, jugador, carta)   -> se la pone a ese jugador (y se la quita a quien la tuviera); null la quita
//   ponerMejores(cartas, equipo)    -> las mejores cartas, a los jugadores a los que más suben
//   quitarTodas(cartas)
//   puestasEn(cartas, equipo)       -> Map de id de titular a su carta
//   conCartas(equipo, cartas)       -> el equipo con las notas ya subidas; pueden pasar de 10 (lo decidió el usuario)
//   conRarezas(equipo, rarezas)     -> lo mismo con un Map de id de jugador a rareza (para el partido en directo)
//   gastar(cartas, equipo)          -> tras un partido: un uso menos de cada carta puesta; sin usos, desaparece
//
// cartas: { lista: [{ id, rareza, usos, origen, fecha }], puestas: { idJugador: idCarta },
//           hoy: { dia, caras, torneos, dados: [premios ya dados ese día] }, regalo: si ya se ha dado el de bienvenida,
//           retoHasta: día del último reto que ha dado carta; los de ese día o antes ya no dan }
import { CONFIG } from '../config.js';
import { notaEquipo, redondear } from '../datos/notas.js';
import { NIVELES, grupoDe } from '../rachas/niveles.js';

const P = CONFIG.cartas;
export const RAREZAS = Object.keys(P.rarezas); // de menos a más
const diaNuevo = (dia) => ({ dia, caras: 0, torneos: 0, dados: [] });
export const cartasVacias = () => ({ lista: [], puestas: {}, hoy: diaNuevo(''), regalo: false, retoHasta: '' });

export function premioReto({ signo, exacto, goleador }) {
  return P.reto[exacto ? 'exacto' : signo && goleador ? 'goleador' : signo ? 'signo' : 'jugar'];
}

export function entregarRetos({ cartas, reto }, viendo = null) {
  const nuevas = [];
  const lista = reto.map((x) => {
    if (x.carta !== undefined || x.fecha === viendo) return x;
    // Borrar los datos o atrasar la fecha no vuelve a dar la carta de un día.
    if (x.fecha <= cartas.retoHasta) return { ...x, carta: null };
    const rareza = premioReto(x);
    nuevas.push({ id: `reto|${x.fecha}`, rareza, usos: P.usos, origen: 'reto', fecha: x.fecha });
    return { ...x, carta: rareza };
  });
  const retoHasta = nuevas.reduce((max, c) => (c.fecha > max ? c.fecha : max), cartas.retoHasta);
  return lista.some((x, i) => x !== reto[i]) ? { cartas: { ...cartas, lista: [...cartas.lista, ...nuevas], retoHasta }, reto: lista, nuevas } : null;
}

const deHoy = (cartas, dia) => (cartas.hoy.dia === dia ? cartas.hoy : diaNuevo(dia));

export function apuntarActividad(cartas, que, dia) {
  if (dia < cartas.hoy.dia) return cartas; // con la fecha atrasada no cuenta
  const hoy = deHoy(cartas, dia);
  return { ...cartas, hoy: { ...hoy, [que]: hoy[que] + 1 } };
}

const LETRAS = Object.fromEntries(RAREZAS.map((r) => [r[0].toUpperCase(), r]));
const leer = (letras) => [...letras].map((l) => LETRAS[l]);
// Lo que da cada nivel con un equipo de ese grupo: [{ clave, nivel, cartas: [rareza] }]; el último es superar el nivel 10.
export const premiosGrupo = (grupo) => [
  ...Object.entries(P.niveles).map(([n, g]) => ({ clave: `nivel${n}`, nivel: Number(n), cartas: leer(g[grupo - 1]) })),
  { clave: 'cima', nivel: NIVELES.length, cartas: leer(P.cima[grupo - 1]) },
];

// Premio de Rachas por el último partido, o undefined. Ganar en el nivel n es llegar al n + 1.
function premioRacha({ equipo, gana, previas }) {
  const victorias = previas + 1;
  return gana ? premiosGrupo(grupoDe(equipo)).find((p) => (p.clave === 'cima' ? victorias === NIVELES.length : victorias + 1 === p.nivel && victorias < NIVELES.length)) : undefined;
}

export function entregarCartas({ cartas, reto, rachas }, { dia, directo = null }) {
  const nuevas = [];
  let c = cartas;
  // Nunca dos cartas con el mismo id: el mismo nivel se puede premiar varias veces el mismo día.
  const sumar = (clave, rarezas, fecha) => {
    const usados = new Set(c.lista.map((x) => x.id));
    let k = 0;
    const suyas = rarezas.map((rareza) => {
      while (usados.has(`${clave}|${fecha}|${k}`)) k++;
      return { id: `${clave}|${fecha}|${k++}`, rareza, usos: P.usos, origen: clave, fecha };
    });
    nuevas.push(...suyas);
    c = { ...c, lista: [...c.lista, ...suyas] };
  };
  const unaAlDia = (clave, rareza) => {
    if (c.hoy.dados.includes(clave)) return;
    sumar(clave, [rareza], c.hoy.dia);
    c = { ...c, hoy: { ...c.hoy, dados: [...c.hoy.dados, clave] } };
  };
  // El regalo de bienvenida, una sola vez: no es de ningún día.
  if (!c.regalo) {
    sumar('regalo', Object.entries(P.regalo).flatMap(([rareza, n]) => Array(n).fill(rareza)), dia);
    c = { ...c, regalo: true };
  }
  // La actividad va con el día en que se hizo, aunque se entregue pasada la medianoche.
  if (c.hoy.caras >= P.cara.partidos) unaAlDia('cara', P.cara.rareza);
  if (c.hoy.torneos) unaAlDia('torneo', P.torneo.rareza);
  let r = rachas;
  if (r.ultimo?.premio === null && !directo?.racha) {
    const p = premioRacha(r.ultimo);
    if (p) sumar(p.clave, p.cartas, dia); // cada vez que se llega, sin límite
    r = { ...r, ultimo: { ...r.ultimo, premio: p?.cartas ?? [] } };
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

// rarezas: Map de id de titular a su rareza.
export function conRarezas(equipo, rarezas) {
  if (!rarezas.size) return equipo;
  const titulares = equipo.titulares.map((j) => (rarezas.has(j.id) ? { ...j, nota: notaCon(j.nota, rarezas.get(j.id)) } : j));
  return { ...equipo, titulares, nota: notaEquipo(titulares) };
}
export const conCartas = (equipo, cartas) => conRarezas(equipo, new Map([...puestasEn(cartas, equipo)].map(([j, c]) => [j, c.rareza])));

export function gastar(cartas, equipo) {
  const usadas = new Set([...puestasEn(cartas, equipo).values()].map((c) => c.id));
  const lista = cartas.lista.map((c) => (usadas.has(c.id) ? { ...c, usos: c.usos - 1 } : c)).filter((c) => c.usos > 0);
  const quedan = new Set(lista.map((c) => c.id));
  return { ...cartas, lista, puestas: Object.fromEntries(Object.entries(cartas.puestas).filter(([, c]) => quedan.has(c))) };
}
