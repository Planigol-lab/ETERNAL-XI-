// Un torneo guardado contiene solo lo imprescindible: configuración, equipos, sorteo y resultados.
// Todo lo demás (jornadas, tablas, cuadro, podio) lo deduce calcular().
import { crearAzar, crearMotor, goleadoresPartido } from '../motor/index.js';
import { equiposEnCuadro, nombreRonda, numeroExentos, tamanoCuadro, validarConfig } from './formato.js';
import { ordenCabezas, sortear, validarSorteo } from './sorteo.js';
import { todosContraTodos } from './calendario.js';
import { clasificar, compararEntreGrupos } from './clasificacion.js';

// Copia del equipo al empezar: editarlo o borrarlo después no cambia un torneo ya creado.
function congelar(e) {
  const { id, nombre, nombreCorto, club, temporada, siglas, colores, patron, nota, formacion } = e;
  return {
    id, nombre, nombreCorto, club, temporada, siglas, colores, patron, nota, ...(formacion && { formacion }),
    titulares: e.titulares.map((j) => ({ id: j.id, nombre: j.nombre, ...(j.nombreCampo && { nombreCampo: j.nombreCampo }), posicion: j.posicion, nota: j.nota })),
  };
}

export function crearTorneo({ id, nombre, creado, semilla, config, equipos, configMotor, sorteo }) {
  const limpio = nombre.trim();
  const errores = [...(limpio ? [] : ['Pon un nombre al torneo.']), ...validarConfig(config, equipos.length)];
  if (errores.length) throw new Error(errores[0]);
  const reparto = config.sorteo === 'manual' && config.formato !== 'liga' ? sorteo : sortear(config, equipos, crearAzar(`${semilla}|sorteo`));
  const [fallo] = validarSorteo(config, equipos, reparto);
  if (fallo) throw new Error(fallo);
  return {
    id, nombre: limpio, creado, semilla, config: structuredClone(config), motor: structuredClone(configMotor),
    equipos: equipos.map(congelar), sorteo: structuredClone(reparto), resultados: {},
  };
}

const sumar = (r, lado) => (lado === 'a' ? r.golesA : r.golesB) + (r.prorroga?.[lado] ?? 0);

function crearCruce(torneo, clave, a, b, { exento = false, vueltas = 1, titulo }) {
  const casa = torneo.config.ventajaCampo && vueltas === 2 ? 'a' : 'neutral';
  const cruce = { clave, titulo, a, b, exento, partidos: [], ganador: null, perdedor: null, global: null };
  if (exento) return { ...cruce, ganador: a };
  const partido = (n, x, y, extra) => {
    const id = `${clave}-${n}`;
    return { id, a: x, b: y, campo: casa, titulo, resultado: (x && y && torneo.resultados[id]) || null, ...extra };
  };
  if (vueltas === 1) {
    cruce.partidos = [partido(1, a, b, { eliminatoria: true })];
    const { resultado: r } = cruce.partidos[0];
    if (r) {
      cruce.global = [sumar(r, 'a'), sumar(r, 'b')];
      cruce.ganador = r.ganador === 'a' ? a : b;
    }
  } else {
    const ida = partido(1, a, b, { ida: true });
    const vuelta = partido(2, b, a, { vuelta: true, idaResultado: ida.resultado });
    cruce.partidos = [ida, vuelta];
    if (ida.resultado) cruce.global = [ida.resultado.golesA, ida.resultado.golesB];
    if (ida.resultado && vuelta.resultado) {
      cruce.global = [cruce.global[0] + sumar(vuelta.resultado, 'b'), cruce.global[1] + sumar(vuelta.resultado, 'a')];
      cruce.ganador = vuelta.resultado.ganador === 'a' ? b : a;
    }
  }
  if (cruce.ganador) cruce.perdedor = cruce.ganador === a ? b : a;
  return cruce;
}

// Primera ronda a partir de los clasificados, del mejor al peor. Con lista vacía deja los huecos por decidir.
export function crucesDesdeGrupos(clasificados, total) {
  const parejas = tamanoCuadro(total) / 2;
  const libres = numeroExentos(total);
  const rival = new Map(); // cabeza -> puesto del rival
  if (clasificados.length) {
    // Rival ideal: el mejor contra el peor. Se cambia solo lo necesario para no repetir grupo.
    const deQuien = new Map(); // rival -> cabeza
    const colocar = (cabeza, vistos) => {
      const ideal = total - 1 - (cabeza - libres);
      const opciones = Array.from({ length: total - parejas }, (_, i) => parejas + i).sort((x, y) => Math.abs(x - ideal) - Math.abs(y - ideal) || y - x);
      for (const r of opciones) {
        if (vistos.has(r) || clasificados[r].grupo === clasificados[cabeza].grupo) continue;
        vistos.add(r);
        if (!deQuien.has(r) || colocar(deQuien.get(r), vistos)) {
          deQuien.set(r, cabeza);
          return true;
        }
      }
      return false;
    };
    for (let c = libres; c < parejas; c++) colocar(c, new Set());
    for (const [r, c] of deQuien) rival.set(c, r);
    const sobran = Array.from({ length: total - parejas }, (_, i) => total - 1 - i).filter((r) => !deQuien.has(r));
    for (let c = libres; c < parejas; c++) if (!rival.has(c)) rival.set(c, sobran.shift());
  }
  return ordenCabezas(parejas).map((c) => ({ a: clasificados[c]?.id ?? null, b: clasificados[rival.get(c)]?.id ?? null, exento: c < libres }));
}

function calcularCuadro(torneo, primeros) {
  const { config } = torneo;
  const rondas = [];
  let entradas = primeros;
  let tercero = null;
  for (;;) {
    const n = entradas.length;
    const titulo = nombreRonda(n);
    const vueltas = n === 1 && config.finalUnica ? 1 : config.vueltasCopa;
    const cruces = entradas.map((x, i) => crearCruce(torneo, `K${n}-${i}`, x.a, x.b, { exento: x.exento, vueltas, titulo }));
    rondas.push({ titulo, vueltas, cruces });
    if (n === 2 && config.tercerPuesto) tercero = crearCruce(torneo, 'T', cruces[0].perdedor, cruces[1].perdedor, { titulo: 'Tercer puesto' });
    if (n === 1) break;
    entradas = Array.from({ length: n / 2 }, (_, i) => ({ a: cruces[i * 2].ganador, b: cruces[i * 2 + 1].ganador }));
  }
  const jornadas = [];
  for (const r of rondas) {
    if (r.cruces.length === 1 && tercero) jornadas.push({ titulo: 'Tercer puesto', partidos: tercero.partidos });
    for (let v = 0; v < r.vueltas; v++) {
      jornadas.push({ titulo: r.titulo + (r.vueltas === 2 ? (v ? ' · vuelta' : ' · ida') : ''), partidos: r.cruces.filter((c) => !c.exento).map((c) => c.partidos[v]) });
    }
  }
  return { rondas, tercero, jornadas };
}

// Número fijo de cada equipo para el último desempate.
export const lotesDesempate = (torneo) => new Map(torneo.equipos.map((e) => [e.id, crearAzar(`${torneo.semilla}|desempate|${e.id}`)()]));

// Fotografía completa del torneo a partir de sus resultados.
export function calcular(torneo) {
  const { config, sorteo, resultados, equipos } = torneo;
  const lotes = lotesDesempate(torneo);
  const lote = (id) => lotes.get(id);
  const jornadas = [];
  let grupos = [];
  let siguientes = null;
  let cuadro = null;

  if (config.formato !== 'copa') {
    const reparto = config.formato === 'liga' ? [sorteo.orden] : sorteo.grupos;
    grupos = reparto.map((ids, g) => {
      const nombre = config.formato === 'liga' ? 'Clasificación' : `Grupo ${String.fromCharCode(65 + (g % 26))}${g >= 26 ? 2 : ''}`;
      const partidos = todosContraTodos(ids, config.vueltasLiga).flatMap((parejas, j) => {
        jornadas[j] ??= { titulo: `Jornada ${j + 1}`, partidos: [] };
        const suyos = parejas.map(([a, b], i) => {
          const id = `G${g}-${j}-${i}`;
          return { id, a, b, campo: config.ventajaCampo ? 'a' : 'neutral', titulo: config.formato === 'liga' ? '' : nombre, resultado: resultados[id] ?? null };
        });
        jornadas[j].partidos.push(...suyos);
        return suyos;
      });
      const completo = partidos.every((p) => p.resultado);
      const tabla = clasificar(ids, partidos, config, lote).map((f) => ({ ...f, porSorteo: completo && Boolean(f.porSorteo) }));
      return { nombre, tabla, completo, equipos: ids, partidos };
    });
  }
  if (config.formato !== 'liga') {
    let primeros;
    if (config.formato === 'copa') primeros = sorteo.cruces.map(([a, b]) => ({ a, b, exento: b === null }));
    else {
      const comparar = compararEntreGrupos(lote);
      const puesto = (n) => grupos.flatMap((g, i) => (g.tabla[n - 1] ? [{ ...g.tabla[n - 1], grupo: i }] : [])).sort(comparar);
      const pasan = Array.from({ length: config.clasificados }, (_, i) => puesto(i + 1)).flat();
      if (config.terceros) {
        siguientes = puesto(config.clasificados + 1).map((f, i) => ({ ...f, pasa: i < config.terceros }));
        pasan.push(...siguientes.filter((f) => f.pasa));
      }
      const listos = grupos.every((g) => g.completo);
      const dentro = new Set(pasan.map((f) => f.id));
      grupos.forEach((g) => g.tabla.forEach((f) => { f.pasa = dentro.has(f.id); }));
      primeros = crucesDesdeGrupos(listos ? pasan : [], equiposEnCuadro(config, equipos.length));
    }
    cuadro = calcularCuadro(torneo, primeros);
    jornadas.push(...cuadro.jornadas);
  }

  const total = jornadas.reduce((s, j) => s + j.partidos.length, 0);
  const jugados = jornadas.reduce((s, j) => s + j.partidos.filter((p) => p.resultado).length, 0);
  const actual = jornadas.findIndex((j) => j.partidos.some((p) => !p.resultado)); // -1 = terminado
  let podio = null;
  if (actual < 0) {
    if (cuadro) {
      const [final] = cuadro.rondas.at(-1).cruces;
      const semis = cuadro.rondas.at(-2)?.cruces ?? [];
      podio = { campeon: final.ganador, subcampeon: final.perdedor, terceros: cuadro.tercero ? [cuadro.tercero.ganador] : semis.map((c) => c.perdedor).filter(Boolean) };
    } else {
      const ids = grupos[0].tabla.map((f) => f.id);
      podio = { campeon: ids[0], subcampeon: ids[1], terceros: ids.slice(2, 3) };
    }
  }
  return { jornadas, grupos, siguientes, cuadro, total, jugados, actual, terminado: actual < 0, podio };
}

export const semillaPartido = (torneo, id) => `${torneo.semilla}|${id}`;

function resolver(torneo, motor, equipos, p) {
  const azar = crearAzar(semillaPartido(torneo, p.id));
  const [a, b] = [equipos.get(p.a), equipos.get(p.b)];
  let r = motor.jugar(a, b, { azar, campo: p.campo, eliminatoria: Boolean(p.eliminatoria) });
  if (p.vuelta) {
    const totalA = r.golesA + p.idaResultado.golesB;
    const totalB = r.golesB + p.idaResultado.golesA;
    r = totalA === totalB ? { ...r, ...motor.desempatar(a, b, { azar, campo: p.campo }) } : { ...r, ganador: totalA > totalB ? 'a' : 'b' };
  }
  const goles = (x) => (x ? { a: x.a, b: x.b } : null);
  return { golesA: r.golesA, golesB: r.golesB, prorroga: goles(r.prorroga), penaltis: goles(r.penaltis), ganador: r.ganador };
}

function jugarVarios(torneo, partidos) {
  const motor = crearMotor(torneo.motor);
  const equipos = new Map(torneo.equipos.map((e) => [e.id, e]));
  const nuevos = Object.fromEntries(partidos.map((p) => [p.id, resolver(torneo, motor, equipos, p)]));
  return { ...torneo, resultados: { ...torneo.resultados, ...nuevos } };
}

// Las tres devuelven un torneo nuevo; el que reciben no se modifica.
export function jugarPartido(torneo, id) {
  const { jornadas, actual } = calcular(torneo);
  const p = jornadas[actual]?.partidos.find((x) => x.id === id && !x.resultado);
  return p ? jugarVarios(torneo, [p]) : torneo;
}
export function jugarJornada(torneo) {
  const { jornadas, actual } = calcular(torneo);
  return actual < 0 ? torneo : jugarVarios(torneo, jornadas[actual].partidos.filter((p) => !p.resultado));
}
export function jugarTodo(torneo) {
  let t = torneo;
  for (let siguiente = jugarJornada(t); siguiente !== t; siguiente = jugarJornada(t)) t = siguiente;
  return t;
}

export function golesPartido(torneo, p) {
  const e = (id) => torneo.equipos.find((x) => x.id === id);
  return goleadoresPartido(p.resultado, e(p.a), e(p.b), { semilla: semillaPartido(torneo, p.id), parametros: torneo.motor.goleadores });
}

// Goleadores del torneo: [{ equipo, id, goles }]. El mismo jugador en dos equipos cuenta por separado.
export function goleadoresTorneo(torneo, estado = calcular(torneo)) {
  const cuenta = new Map();
  for (const { partidos } of estado.jornadas) for (const p of partidos) {
    if (!p.resultado) continue;
    for (const g of golesPartido(torneo, p)) {
      const equipo = p[g.lado];
      const clave = `${equipo}/${g.id}`;
      const f = cuenta.get(clave) ?? { equipo, id: g.id, goles: 0 };
      f.goles++;
      cuenta.set(clave, f);
    }
  }
  return [...cuenta.values()].sort((x, y) => y.goles - x.goles || x.id.localeCompare(y.id));
}

// { campeon, subcampeon } en cuanto se decide el título (en una copa, al acabar la final aunque falte el tercer puesto), o null.
export function coronado(estado) {
  const final = estado.cuadro?.rondas.at(-1).cruces[0];
  if (final) return final.ganador ? { campeon: final.ganador, subcampeon: final.perdedor } : null;
  return estado.terminado ? { campeon: estado.podio.campeon, subcampeon: estado.podio.subcampeon } : null;
}
