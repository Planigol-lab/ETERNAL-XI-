// El reto del día: un partido al día, el mismo para todo el mundo y sin servidor, porque todo sale de la fecha.
// Quien llame debe pasar siempre los equipos ORIGINALES y el motor de config.js: con los ajustes o los equipos editados
// de cada uno, cada persona vería un partido distinto.
//
//   fechaReto(ahora)                 -> "2026-12-30", el día en España, para que cambie a la vez en todas partes
//   faltaReto(ahora)                 -> segundos hasta el siguiente
//   retoDe(fecha, equipos)           -> { fecha, a, b, semilla }, sin jugarlo
//   jugarReto(reto)                  -> { partido, goles }, siempre lo mismo para la misma fecha
//   puntuar(pronostico, real)        -> { signo, exacto, goleador, puntos }
//   apuntarReto(lista, reto, pronostico, jugado) -> lista nueva; un día solo se puede jugar una vez
//   resumenReto(lista)               -> { retos, puntos, signos, exactos, racha }
//   situacionReto(pronostico, goles, terminado) -> cómo va el pronóstico con el marcador que se está viendo
//
// pronostico: { a, b, goleador }   goles de cada equipo (obligatorios) e id de un jugador, o null.
import { CONFIG } from '../config.js';
import { ahora as horaApp } from '../reloj.js';
import { crearAzar, crearMotor, goleadoresPartido } from '../motor/index.js';

const DIA = 86400000;
const P = CONFIG.reto;
const reloj = (ahora) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: P.zona, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(ahora).map((x) => [x.type, x.value]));

export const fechaReto = (ahora = horaApp()) => { const r = reloj(ahora); return `${r.year}-${r.month}-${r.day}`; };
export const faltaReto = (ahora = horaApp()) => { const r = reloj(ahora); return 86400 - (Number(r.hour) * 3600 + Number(r.minute) * 60 + Number(r.second)); };
const sumarDias = (fecha, n) => new Date(Date.parse(`${fecha}T00:00:00Z`) + n * DIA).toISOString().slice(0, 10);

// Cada equipo saca un número para esa fecha y gana el menor. Así, añadir equipos en el futuro casi no cambia los retos.
function elegir(fecha, papel, candidatos) {
  let mejor = null;
  let minimo = Infinity;
  for (const e of candidatos) {
    const n = crearAzar(`reto|${fecha}|${papel}|${e.id}`)();
    if (n < minimo) [mejor, minimo] = [e, n];
  }
  return mejor;
}
// Dos equipos de nota parecida, para que el pronóstico no sea evidente. Clubes con clubes y selecciones con selecciones.
function pareja(fecha, equipos, fuera = new Set()) {
  const libres = equipos.filter((e) => !fuera.has(e.id));
  const a = elegir(fecha, 'a', libres);
  const rivales = libres.filter((e) => e.club !== a.club && e.tipo === a.tipo);
  const cerca = rivales.filter((e) => Math.abs(e.nota - a.nota) <= P.diferencia);
  return [a, elegir(fecha, 'b', cerca.length ? cerca : rivales)];
}

// Se reparten los días de cada bloque en orden, dejando fuera a quien ha salido hace poco.
export function retoDe(fecha, equipos) {
  const n = Date.parse(`${fecha}T00:00:00Z`) / DIA % P.bloque;
  const ultimas = Array.from({ length: P.descanso }, (_, k) => pareja(sumarDias(fecha, k - P.descanso - n), equipos));
  for (let k = 0; k <= n; k++) ultimas.push(pareja(sumarDias(fecha, k - n), equipos, new Set(ultimas.slice(-P.descanso).flat().map((e) => e.id))));
  const [a, b] = ultimas.at(-1);
  return { fecha, a, b, semilla: `reto|${fecha}` };
}

export const motorReto = () => crearMotor(CONFIG.motor);

export function jugarReto({ a, b, semilla }) {
  const partido = motorReto().jugar(a, b, { azar: crearAzar(semilla), campo: 'neutral', eliminatoria: false });
  return { partido, goles: goleadoresPartido(partido, a, b, { semilla, parametros: CONFIG.motor.goleadores }) };
}

const valido = (n) => Number.isInteger(n) && n >= 0 && n <= P.golesMaximos;
export const pronosticoCompleto = (p) => valido(p?.a) && valido(p?.b);

export function puntuar(p, { golesA, golesB, autores }) {
  const signo = Math.sign(p.a - p.b) === Math.sign(golesA - golesB);
  const exacto = p.a === golesA && p.b === golesB;
  const goleador = Boolean(p.goleador) && autores.includes(p.goleador);
  return { signo, exacto, goleador, puntos: (signo ? P.puntos.signo : 0) + (exacto ? P.puntos.exacto : 0) + (goleador ? P.puntos.goleador : 0) };
}

export function apuntarReto(lista, reto, pronostico, { partido, goles }) {
  if (!pronosticoCompleto(pronostico)) throw new Error('Falta el pronóstico.');
  if (lista.some((x) => x.fecha === reto.fecha)) return lista;
  const real = { golesA: partido.golesA, golesB: partido.golesB, autores: goles.map((g) => g.id) };
  return [...lista, { fecha: reto.fecha, a: reto.a.id, b: reto.b.id, pronostico: { a: pronostico.a, b: pronostico.b, goleador: pronostico.goleador ?? null }, golesA: real.golesA, golesB: real.golesB, ...puntuar(pronostico, real) }];
}

// La racha cuenta retos jugados acertando quién gana: no se pierde por no entrar un día.
export function resumenReto(lista) {
  const orden = [...lista].sort((x, y) => (x.fecha < y.fecha ? 1 : -1));
  const fallo = orden.findIndex((x) => !x.signo);
  return {
    retos: lista.length,
    puntos: lista.reduce((n, x) => n + x.puntos, 0),
    signos: lista.filter((x) => x.signo).length,
    exactos: lista.filter((x) => x.exacto).length,
    racha: fallo < 0 ? orden.length : fallo,
  };
}

export function situacionReto(p, goles, terminado) {
  if (p.a === goles.a && p.b === goles.b) return { va: 'gana', texto: terminado ? '¡Clavado!' : 'Marcador exacto' };
  const signo = Math.sign(p.a - p.b) === Math.sign(goles.a - goles.b);
  if (signo) return { va: 'gana', texto: terminado ? 'Acertado' : 'Va acertando' };
  return { va: terminado ? 'pierde' : 'aire', texto: terminado ? 'Fallado' : 'De momento, no' };
}
