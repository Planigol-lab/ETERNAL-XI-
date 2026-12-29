// Salón de la fama: todos los partidos jugados en este dispositivo, para siempre, aunque se borre el torneo.
// No decide nada: solo apunta resultados que ya existen. La clasificación no se guarda, se deduce con calcularRanking().
//
//   construirRanking(datos, equipos, configMotor) -> ranking con lo que ya había guardado (torneos y últimos cara a cara)
//   apuntarCara(ranking, registro, a, b, goles)   -> ranking nuevo; el mismo partido (misma semilla) no cuenta dos veces
//   apuntarTorneo(ranking, torneo, estado, { fecha, antes }) -> ranking nuevo con los partidos que falten y el título
//   claveDirecto(directo) -> { partido, torneo } para no contar en pantalla uno que aún se está viendo
//   calcularRanking(ranking, ocultar) -> { partidos, goles, equipos, jugadores }
//
// Se guarda muy apretado, porque el navegador deja poco sitio:
//   equipos:   [{ id, nombre, ..., nota }]   como eran la primera vez que jugaron
//   jugadores: [[clave, nombre]]
//   onces:     [[equipo, portero, ...los otros diez]]   números de las dos listas anteriores
//   partidos:  "onceA,onceB,golesA,golesB,penaltis,dia,huella;"...   números en base 36. En los goles, una cifra por gol: el puesto del autor en su once
//   titulos:   [[idTorneo, equipo, nombre del torneo]]
import { CONFIG } from '../config.js';
import { crearAzar, goleadoresPartido } from '../motor/index.js';
import { calcular, coronado, golesPartido } from '../torneos/index.js';

export const rankingVacio = () => ({ equipos: [], jugadores: [], onces: [], partidos: '', titulos: [] });

const DIA = 86400000;
const n36 = (n) => n.toString(36);
const de36 = (t) => parseInt(t, 36);
const huella = (texto) => n36(Math.floor(crearAzar(texto)() * 2 ** 32));
const claveCara = (a, b, semilla) => huella(`cara|${[a, b].sort().join('|')}|${semilla}`);
const claveTorneo = (torneo, partido) => huella(`torneo|${torneo}|${partido}`);
// Los jugadores creados en el editor repiten id de un equipo a otro: no son la misma persona.
const claveJugador = (equipo, id) => (id.startsWith('propio-') ? `${equipo}/${id}` : id);

// Añade partidos [{ a, b, goles, penaltis, fecha, clave }], con a y b como equipos completos.
function apuntar(ranking, partidos) {
  const hechas = new Set(ranking.partidos.split(';').map((p) => p.slice(p.lastIndexOf(',') + 1)));
  const r = { ...ranking, equipos: [...ranking.equipos], jugadores: [...ranking.jugadores], onces: [...ranking.onces] };
  const numeros = { equipos: new Map(r.equipos.map((e, i) => [e.id, i])), jugadores: new Map(r.jugadores.map(([c], i) => [c, i])), onces: new Map(r.onces.map((o, i) => [o.join(), i])) };
  const numero = (lista, clave, dato) => {
    if (!numeros[lista].has(clave)) numeros[lista].set(clave, r[lista].push(dato) - 1);
    return numeros[lista].get(clave);
  };
  const numeroOnce = ({ id, nombre, nombreCorto, temporada, siglas, colores, patron, nota, titulares }) => {
    const equipo = numero('equipos', id, { id, nombre, nombreCorto, temporada, siglas, colores, patron, nota });
    const once = [equipo, ...titulares.map((j) => { const c = claveJugador(id, j.id); return numero('jugadores', c, [c, j.nombre]); })];
    return numero('onces', once.join(), once);
  };
  let nuevos = '';
  for (const p of partidos) {
    if (hechas.has(p.clave)) continue;
    hechas.add(p.clave);
    const autores = (lado) => p.goles.filter((g) => g.lado === lado).map((g) => n36(p[lado].titulares.findIndex((j) => j.id === g.id))).join('');
    const dia = Math.floor(Date.parse(p.fecha) / DIA) || 0;
    nuevos += `${n36(numeroOnce(p.a))},${n36(numeroOnce(p.b))},${autores('a')},${autores('b')},${p.penaltis ? `${p.penaltis.a}-${p.penaltis.b}` : ''},${n36(dia)},${p.clave};`;
  }
  return nuevos ? { ...r, partidos: ranking.partidos + nuevos } : ranking;
}

export const apuntarCara = (ranking, registro, a, b, goles) => apuntar(ranking, [{ a, b, goles, penaltis: registro.penaltis, fecha: registro.fecha, clave: claveCara(a.id, b.id, registro.semilla) }]);

export function apuntarTorneo(ranking, torneo, estado, { fecha = torneo.creado, antes = {} } = {}) {
  const equipos = new Map(torneo.equipos.map((e) => [e.id, e]));
  const nuevos = estado.jornadas.flatMap((j) => j.partidos).filter((p) => p.resultado && !antes[p.id]);
  const r = apuntar(ranking, nuevos.map((p) => ({ a: equipos.get(p.a), b: equipos.get(p.b), goles: golesPartido(torneo, p), penaltis: p.resultado.penaltis, fecha, clave: claveTorneo(torneo.id, p.id) })));
  const corona = coronado(estado);
  if (!corona || r.titulos.some(([id]) => id === torneo.id)) return r;
  return { ...r, titulos: [...r.titulos, [torneo.id, r.equipos.findIndex((e) => e.id === corona.campeon), torneo.nombre]] };
}

export function construirRanking({ torneos, historial }, equipos, configMotor) {
  const porId = new Map(equipos.map((e) => [e.id, e]));
  const pasos = [
    ...torneos.map((t) => ({ fecha: t.creado, hacer: (r) => apuntarTorneo(r, t, calcular(t)) })),
    ...historial.map((h) => ({ fecha: h.fecha, hacer: (r) => {
      const [a, b] = [porId.get(h.a), porId.get(h.b)];
      return a && b ? apuntarCara(r, h, a, b, goleadoresPartido(h, a, b, { semilla: h.semilla, parametros: configMotor.goleadores })) : r;
    } })),
  ].sort((x, y) => (x.fecha < y.fecha ? -1 : x.fecha > y.fecha ? 1 : 0));
  // Un torneo dañado no impide aprovechar los demás.
  return pasos.reduce((r, p) => { try { return p.hacer(r); } catch { return r; } }, rankingVacio());
}

export const claveDirecto = (d) => (!d ? {} : d.torneo ? { partido: claveTorneo(d.torneo, d.partido), torneo: d.corona ? d.torneo : null } : { partido: claveCara(d.a, d.b, d.semilla) });

// Las tandas de penaltis cuentan como empate, como en las estadísticas oficiales. La prórroga sí cuenta.
export function calcularRanking(ranking, ocultar = {}) {
  const P = CONFIG.ranking;
  const equipos = ranking.equipos.map((e) => ({ ...e, pj: 0, victorias: 0, empates: 0, derrotas: 0, goles: 0, encajados: 0, titulos: 0, puntos: P.puntosBase + (e.nota - P.notaBase) * P.puntosPorNota, goleadores: new Map() }));
  const jugadores = ranking.jugadores.map(([clave, nombre]) => ({ clave, nombre, pj: 0, goles: 0, porteria: 0, encajados: 0, aCero: 0, equipos: new Map() }));
  let [partidos, total] = [0, 0];
  for (const texto of ranking.partidos.split(';')) {
    if (!texto) continue;
    const [oa, ob, ga, gb, , , clave] = texto.split(',');
    if (clave === ocultar.partido) continue;
    partidos++;
    total += ga.length + gb.length;
    const lados = [[ranking.onces[de36(oa)], ga, gb], [ranking.onces[de36(ob)], gb, ga]];
    const [x, y] = lados.map(([once]) => equipos[once[0]]);
    const real = ga.length > gb.length ? 1 : ga.length < gb.length ? 0 : 0.5;
    // Puntos Eternal: se gana más cuanto menos se esperaba, y lo que gana uno lo pierde el otro.
    const cambio = P.reparto * (real - 1 / (1 + 10 ** ((y.puntos - x.puntos) / 400)));
    x.puntos += cambio;
    y.puntos -= cambio;
    for (const [once, favor, contra] of lados) {
      const e = equipos[once[0]];
      e.pj++;
      e.goles += favor.length;
      e.encajados += contra.length;
      e[favor.length > contra.length ? 'victorias' : favor.length < contra.length ? 'derrotas' : 'empates']++;
      for (let i = 1; i < once.length; i++) {
        const j = jugadores[once[i]];
        j.pj++;
        j.equipos.set(e.id, (j.equipos.get(e.id) ?? 0) + 1);
      }
      const portero = jugadores[once[1]];
      portero.porteria++;
      portero.encajados += contra.length;
      if (!contra.length) portero.aCero++;
      for (const g of favor) {
        const j = jugadores[once[de36(g) + 1]];
        j.goles++;
        e.goleadores.set(j.clave, (e.goleadores.get(j.clave) ?? 0) + 1);
      }
    }
  }
  for (const [torneo, equipo] of ranking.titulos) if (torneo !== ocultar.torneo) equipos[equipo].titulos++;
  return { partidos, goles: total, equipos: equipos.filter((e) => e.pj), jugadores: jugadores.filter((j) => j.pj) };
}

const parte = (e) => e.victorias / e.pj;
const llega = (veces) => veces >= CONFIG.ranking.minimoPartidos;
const desempate = (x, y) => y.victorias - x.victorias || parte(y) - parte(x) || (y.goles - y.encajados) - (x.goles - x.encajados) || y.goles - x.goles || x.nombre.localeCompare(y.nombre, 'es');
const ORDENES = {
  victorias: desempate,
  // Con pocos partidos se va detrás: ganar el único que has jugado no es un 100 % de verdad.
  porcentaje: (x, y) => llega(y.pj) - llega(x.pj) || parte(y) - parte(x) || desempate(x, y),
  titulos: (x, y) => y.titulos - x.titulos || desempate(x, y),
  puntos: (x, y) => y.puntos - x.puntos || desempate(x, y),
};
export const ordenarEquipos = (equipos, orden) => [...equipos].sort(ORDENES[orden]);
const masGoles = (x, y) => y.goles - x.goles || x.pj - y.pj || x.nombre.localeCompare(y.nombre, 'es');
export const goleadoresRanking = (jugadores) => jugadores.filter((j) => j.goles).sort(masGoles);
// Por goles por partido, con los que han jugado poco detrás.
export const mediasRanking = (jugadores) => jugadores.filter((j) => j.goles).sort((x, y) => llega(y.pj) - llega(x.pj) || y.goles / y.pj - x.goles / x.pj || masGoles(x, y));
export const porterosRanking = (jugadores) => jugadores.filter((j) => llega(j.porteria)).sort((x, y) => x.encajados / x.porteria - y.encajados / y.porteria || y.porteria - x.porteria || x.nombre.localeCompare(y.nombre, 'es'));
