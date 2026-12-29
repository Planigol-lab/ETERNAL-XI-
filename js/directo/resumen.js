// Resumen del partido para el visor 3D: solo las jugadas que acaban en remate, a velocidad real y sin dejar ninguna a medias.
// NO decide nada: las jugadas, su autor y cómo acaban salen del guion. Mismo tiempo total que el directo normal.
//   crearResumen(guion, campo, a, b, { semilla, parametros }) -> {
//     duracion,          segundos de película (distintos del reloj del partido)
//     reloj(t)           a qué segundo del guion corresponde ese momento; nunca retrocede
//     desde(reloj)       dónde empezar la película si el partido va por ahí
//     escena(t)          lo mismo que campo.escena, más carta: { alfa, titulo, texto } | null
//     rastro(t)          lo que debe seguir la cámara
//     tramo(t)           { t0, t1 } del plano sin cortes en el que está
//     toma(t)            qué cámara lo enseña: { tipo, t0, t1, ... } (ver camara.js)
//     estela(t)          por dónde acaba de pasar un tiro fuerte: [{ x, y, alto }], lo más nuevo primero
//     incidencias        [{ evento, tipo, t0, t1 }]: como mucho una amarilla y un fuera de juego, si hay sitio
//     jugadas            [{ evento, t0, t1, remate, contacto, toques }] (tiempos de película) }
// Tras cada gol va su repetición a cámara lenta: el reloj del partido no avanza mientras se ve.
// Cada jugada se piensa con el equipo que ataca hacia la derecha y se gira al enseñarla. Los penaltis son los de campo.js.
import { crearAzar } from '../motor/index.js';
import { FORMACIONES } from '../datos/formaciones.js';
import { ANCHO, LARGO } from './campo.js';
import { DURA, MOMENTO, crearSalida, montarIncidencia } from './incidencias.js';
import { ROTULOS, estiloRemate } from './estilos.js';

const MEDIO = ANCHO / 2;
const DT = 0.05;
const ACABAN = ['gol', 'poste', 'parada', 'fuera', 'bloqueo']; // por orden de interés
const otro = { a: 'b', b: 'a' };
const limitar = (v, min, max) => Math.max(min, Math.min(max, v));
const mezclar = (x, y, p) => x + (y - x) * p;
const lejos = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const frena = (u) => 1 - (1 - limitar(u, 0, 1)) ** 2;

export function crearResumen(guion, campo, a, b, { semilla, parametros: p }) {
  const equipos = { a, b };
  const tanda = guion.tramos.find((t) => t.nombre === 'Penaltis');
  const fin = tanda ? tanda.s : guion.duracion;
  const tiempos = guion.tramos.filter((t) => t.hasta > t.desde);

  // --- Qué jugadas caben: todos los goles y, repartidas por el partido, las mejores de las demás ---
  const remates = guion.eventos.filter((e) => ACABAN.includes(e.tipo));
  const estilos = new Map(remates.map((e) => [e, estiloRemate(e, crearAzar(`${semilla}|estilo|${e.s.toFixed(2)}`))]));
  const vueloDe = (e) => p.vuelos[estilos.get(e)] ?? p.vuelo;
  const cola = { gol: 4.3, parada: 2, fuera: 1.8, poste: 2.2, bloqueo: 1.9 };
  let fijo = p.carta * 2 + (tiempos.length - 1) * p.cartaLarga;
  // La repetición: se acerca casi a su velocidad y el remate va lento. De segundo de repetición a segundo de jugada.
  const carrera = p.repite.antes / p.repite.ritmo;
  const lento = (u) => (u < carrera ? u * p.repite.ritmo : p.repite.antes + (u - carrera) * p.repite.lento) - p.repite.antes - 0.2;
  const duraRepite = (e) => carrera + (0.2 + vueloDe(e) + p.repite.despues) / p.repite.lento;
  const gasto0 = (e) => cola[e.tipo] + vueloDe(e) + p.corte;
  // Si hay tantos goles que no caben todas, se repiten los últimos.
  const caben = Math.floor((fin - fijo - remates.reduce((s, e) => s + (e.tipo === 'gol' ? gasto0(e) + p.jugadaMinima : 0), 0)) / Math.max(...remates.map(duraRepite), 1));
  const repetidos = new Set(caben > 0 ? remates.filter((e) => e.tipo === 'gol').slice(-caben) : []);
  const gasto = (e) => gasto0(e) + (repetidos.has(e) ? duraRepite(e) : 0);
  let elegidas = remates.filter((e) => e.tipo === 'gol');
  // La salida al campo, una amarilla y un fuera de juego: solo si caben sin quitar sitio a los goles.
  const cabe = (mas) => fijo + mas + elegidas.reduce((s, e) => s + gasto(e) + p.jugadaNormal, 0) <= fin;
  const conSalida = cabe(p.salida - p.carta);
  if (conSalida) fijo += p.salida - p.carta;
  const azarExtra = crearAzar(`${semilla}|incidencias`);
  const extras = [];
  for (const [tipo, vale] of [['amarilla', (e) => e.amarilla], ['fuerajuego', (e) => e.tipo === 'fuerajuego']]) {
    const lista = guion.eventos.filter(vale);
    const e = lista[Math.floor(azarExtra() * lista.length)];
    if (!e || !cabe(DURA[tipo] + p.corte)) continue;
    fijo += DURA[tipo] + p.corte;
    extras.push({ e, tipo });
  }
  for (const tipo of ACABAN.slice(1)) {
    const resto = remates.filter((e) => e.tipo === tipo);
    while (resto.length) {
      // La más alejada de las que ya están, para que no se junten todas en un rato.
      const hueco = (e) => Math.min(...elegidas.map((x) => Math.abs(x.s - e.s)), 1e3);
      const e = resto.reduce((m, x) => (hueco(x) > hueco(m) ? x : m));
      resto.splice(resto.indexOf(e), 1);
      if (fijo + [...elegidas, e].reduce((s, x) => s + gasto(x) + p.jugadaNormal, 0) <= fin) elegidas.push(e);
    }
  }
  elegidas = elegidas.sort((x, y) => x.s - y.s);
  const libre = fin - fijo - elegidas.reduce((s, e) => s + gasto(e), 0);
  const reparto = elegidas.length ? limitar(libre / elegidas.length, p.jugadaMinima, p.jugadaMaxima) : 0;
  const duraDe = (e) => (estilos.get(e) === 'falta' ? Math.min(reparto, p.faltaMaxima) : reparto);

  // --- La película: cartas y jugadas, una detrás de otra ---
  const planos = []; // { t0, t1, r0, r1, carta | jugada | tanda }
  const jugadas = [];
  let t = 0;
  let r = 0;
  const cortos = a.nombreCorto === b.nombreCorto ? [a.nombre, b.nombre] : [a.nombreCorto, b.nombreCorto];
  const van = { a: 0, b: 0 };
  const cuenta = () => `${cortos[0]} ${van.a}-${van.b} ${cortos[1]}`;
  const poner = (duracion, r1, mas) => { planos.push({ t0: t, t1: t + duracion, r0: r, r1: Math.max(r, r1), ...mas }); t += duracion; r = Math.max(r, r1); };
  const incidencias = [];
  const salida = conSalida && crearSalida(p.salida);
  if (conSalida) poner(p.salida, 0, { salida: true });
  else poner(p.carta, 0, { carta: { titulo: 'Lo mejor del partido', texto: `${cortos[0]} - ${cortos[1]}` } });
  const lista = [...elegidas.map((e) => ({ e })), ...extras].sort((x, y) => x.e.s - y.e.s);
  tiempos.forEach((tiempo, n) => {
    if (n) poner(p.cartaLarga, tiempo.s, { carta: { titulo: tiempo.nombre === 'Prórroga' ? 'Prórroga' : 'Descanso', texto: cuenta() } });
    for (const { e, tipo } of lista.filter((x) => x.e.s > tiempo.s && x.e.s <= tiempo.fin)) {
      const siguiente = lista[lista.findIndex((x) => x.e === e) + 1]?.e.s ?? Infinity;
      poner(p.corte, Math.min(e.s - 0.05, e.s - 1.5), { carta: { titulo: `Minuto ${e.minuto}`, texto: cuenta() } });
      if (tipo) {
        const i = { evento: e, tipo, t0: t, t1: t + DURA[tipo], cambiados: tiempo.nombre === 'Segunda parte' };
        incidencias.push(i);
        poner(MOMENTO[tipo], e.s, { incidencia: i });
        poner(DURA[tipo] - MOMENTO[tipo], Math.min(e.s + 0.4, siguiente - 0.02, tiempo.fin - 0.02), { incidencia: i });
        continue;
      }
      const hasta = duraDe(e) + vueloDe(e);
      const j = { evento: e, estilo: estilos.get(e), t0: t, contacto: t + hasta, t1: t + hasta + cola[e.tipo], cambiados: tiempo.nombre === 'Segunda parte' };
      jugadas.push(j);
      poner(j.contacto - t, e.s, { jugada: j });
      poner(cola[e.tipo], Math.min(e.s + 0.4, siguiente - 0.02, tiempo.fin - 0.02), { jugada: j });
      if (repetidos.has(e)) poner(duraRepite(e), r, { repite: j });
      if (e.tipo === 'gol') { van.a = e.a; van.b = e.b; }
    }
  });
  if (tanda) {
    poner(p.cartaLarga, tanda.s + 3.1, { carta: { titulo: 'Penaltis', texto: cuenta() } });
    poner(guion.duracion - r, guion.duracion, { tanda: true });
  } else poner(p.carta, guion.duracion, { carta: { titulo: 'Final', texto: cuenta() } });
  const duracion = t;

  const planoEn = (s) => { let i = 0; let j = planos.length - 1; while (i < j) { const m = (i + j + 1) >> 1; if (planos[m].t0 <= s) i = m; else j = m - 1; } return planos[i]; };
  const relojEn = (s) => { const q = planoEn(limitar(s, 0, duracion)); return s >= duracion ? guion.duracion : mezclar(q.r0, q.r1, limitar((s - q.t0) / (q.t1 - q.t0 || 1), 0, 1)); };
  function desde(reloj) {
    if (reloj <= 0 || (conSalida && reloj < Math.min(4, lista[0]?.e.s ?? 4))) return 0; // recién empezado: aún se ve la salida
    if (reloj >= guion.duracion) return duracion;
    if (tanda && reloj > tanda.s + 3.1) return duracion - (guion.duracion - reloj);
    // La primera jugada que aún no ha acabado, desde el principio (con su carta delante).
    const q = planos.find((x) => (x.jugada ?? x.incidencia)?.evento.s > reloj);
    const n = q ? planos.indexOf(q) - 1 : planos.findIndex((x) => x.r1 >= reloj && !x.jugada && !x.incidencia && !x.repite && x.t0 >= Math.max(jugadas.at(-1)?.t1 ?? 0, incidencias.at(-1)?.t1 ?? 0));
    return planos[Math.max(0, n)].t0;
  }

  // --- Una jugada: primero el plan (quién toca, dónde y cuándo) y luego 22 personas corriendo a velocidad de persona ---
  function montar(jug) {
    const { evento: e, estilo } = jug;
    const [dura, vuelo0] = [duraDe(e), vueloDe(e)];
    const azar = crearAzar(`${semilla}|resumen|${e.s.toFixed(2)}`);
    const entre = (min, max) => min + azar() * (max - min);
    const [at, de] = [e.lado, otro[e.lado]];
    const gente = { at: FORMACIONES[equipos[at].formacion], de: FORMACIONES[equipos[de].formacion] };
    const quien = (lado, id) => equipos[lado].titulares.findIndex((x) => x.id === id);
    const tira = quien(at, e.quien.j);
    const pasa = quien(at, e.quien.c);
    const tapa = Math.max(1, quien(de, e.quien.d));
    const vuelo = vuelo0 * p.ritmo;
    const T = dura * p.ritmo; // segundo del remate, contando desde el principio de la jugada
    const cabeza = estilo === 'cabeza';
    const aire = { cabeza: 3.1, chilena: 2.9, volea: 1.1 }[estilo]; // a qué altura se remata sin dejarla caer
    const falta = estilo === 'falta';
    const rebote = estilo === 'rebote';
    const deLado = ['chilena', 'volea', 'vaselina'].includes(estilo); // se repiten de lado y cerca: que el defensa no tape
    const frontal = /frontal/.test(e.texto);
    const calle = (i) => (gente.at[i][1] / 100) * ANCHO;

    // Desde dónde se remata y a dónde va.
    const remate = { x: frontal ? entre(84, 87) : cabeza ? entre(95, 98) : entre(87, 95), y: limitar(MEDIO + (calle(tira) - MEDIO) * 0.35 + entre(-4, 4), MEDIO - 11, MEDIO + 11) };
    const palo = azar() < 0.5 ? -1 : 1;
    if (estilo === 'chilena') Object.assign(remate, { x: entre(92, 96), y: limitar(remate.y, MEDIO - 6, MEDIO + 6) });
    if (estilo === 'volea') remate.x = entre(88, 93);
    if (estilo === 'vaselina') Object.assign(remate, { x: entre(85, 88), y: limitar(remate.y, MEDIO - 7, MEDIO + 7) });
    if (estilo === 'lejos') remate.x = entre(76, 81);
    if (falta) Object.assign(remate, { x: entre(78, 83), y: MEDIO + (calle(tira) < MEDIO ? -1 : 1) * entre(3, 12) });
    if (rebote) Object.assign(remate, { x: entre(94, 96.5), y: MEDIO + palo * entre(1.5, 4) });
    // El primer tiro, que rechaza el portero hacia el otro lado.
    const rechace = { x: LARGO - 1.6, y: MEDIO - palo * 2.3, h: 1 };
    const arriba = /alto|encima|grada|arriba/.test(e.texto);
    const larguero = /arguero/.test(e.texto);
    const meta = {
      gol: { x: LARGO, y: MEDIO + palo * entre(2.2, 3.1), h: estilo === 'vaselina' ? 1 : /arriba|escuadra/.test(e.texto) || falta ? 2.5 : entre(0.4, 2) },
      parada: { x: LARGO - 1.6, y: MEDIO + palo * entre(2, 3), h: entre(0.7, 1.7) },
      fuera: arriba ? { x: LARGO, y: MEDIO + palo * entre(0, 3), h: entre(4.6, 6) } : { x: LARGO, y: MEDIO + palo * entre(4.7, 6), h: entre(0.4, 1.6) },
      poste: larguero ? { x: LARGO, y: MEDIO + palo * entre(0.5, 2.5), h: 3.3 } : { x: LARGO, y: MEDIO + palo * 3.66, h: entre(0.5, 1.5) },
    }[e.tipo] ?? { x: LARGO, y: MEDIO + palo * 2, h: 0.8 };
    if (e.tipo === 'bloqueo') {
      const d = lejos(remate, meta);
      Object.assign(meta, { x: remate.x + ((meta.x - remate.x) * 3.6) / d, y: remate.y + ((meta.y - remate.y) * 3.6) / d, h: 0.7 });
    }

    // Quién toca el balón: de atrás hacia delante, luego el pase bueno y el remate. Nunca dos veces el mismo.
    const toques = limitar(Math.round(T / p.porToque), 2, 7);
    // En una falta directa solo la toca quien la tira.
    const resto = falta ? [] : gente.at.map((_, i) => i).filter((i) => i && i !== tira && i !== pasa).sort(() => azar() - 0.5).slice(0, toques - 2);
    resto.sort((i, k) => gente.at[k][2] - gente.at[i][2]);
    const cadena = falta ? [tira] : [...resto, pasa, tira];
    const n = cadena.length;
    // Dónde recibe cada uno.
    const x0 = entre(44, 54);
    const banda = !rebote && (Boolean(aire) || azar() < 0.4);
    const sitios = cadena.map((i, k) => {
      if (k === n - 1) return { ...remate };
      if (k === n - 2 && rebote) return { x: entre(82, 86), y: MEDIO + palo * entre(3, 8) };
      const parte = k / (n - 1);
      if (k === n - 2 && banda) { const ladoBanda = Math.sign(calle(i) - MEDIO) || palo; return { x: aire ? entre(89, 95) : entre(82, 90), y: MEDIO + ladoBanda * entre(17, 25) }; }
      return { x: mezclar(x0, Math.min(remate.x - 4, 86), parte) + entre(-2, 2), y: limitar(mezclar(calle(i), MEDIO, 0.15) + entre(-3, 3), 8, 60) };
    });
    // Pases ni ridículos ni imposibles: de atrás hacia delante, ajustando el anterior.
    for (let k = n - 2; k >= 0; k--) {
      const [q, s] = [sitios[k], sitios[k + 1]];
      const d = lejos(q, s) || 1;
      const quiere = limitar(d, 10, 25);
      if (k === n - 2 && (banda || rebote)) continue;
      q.x = limitar(s.x + ((q.x - s.x) * quiere) / d, 30, 92); q.y = limitar(s.y + ((q.y - s.y) * quiere) / d, 5, 63);
    }
    // Cuándo: vuelos a velocidad real; lo que sobra se reparte entre los controles.
    const rumbo = (k) => { const [q, s] = [sitios[k], sitios[k + 1]]; const d = lejos(q, s) || 1; return { x: (s.x - q.x) / d, y: (s.y - q.y) / d }; };
    const pases = sitios.slice(0, -1).map((q, k) => {
      const d = lejos(q, sitios[k + 1]);
      const centro = k === n - 2 && aire;
      if (k === n - 2 && rebote) return { d, alto: 0, llega: 0, tiro: 0.6, dura: 1.35 }; // tiro, mano del portero y rechace
      return { d, alto: centro ? 5 : d > 22 ? 3 : 0, llega: centro ? aire : 0, dura: d / (d > 22 || centro ? 18 : 15.5) };
    });
    const control = aire ? 0 : rebote ? 0.12 : estilo === 'lejos' ? 0.9 : 0.7; // lo que tarda en armar el tiro quien remata
    // Si con tantos pases no da tiempo a llegar al remate, van un poco más rápidos.
    const vuelan = pases.reduce((s, q) => s + q.dura, 0);
    const prisa = Math.min(1, (T - control - 0.35 * (n - 1)) / (vuelan || 1));
    for (const q of pases) { q.dura *= prisa; if (q.tiro) q.tiro *= prisa; }
    const sobra = Math.max(0.35 * (n - 1), T - control - pases.reduce((s, q) => s + q.dura, 0));
    const pesos = pases.map(() => entre(0.8, 1.2));
    const total = pesos.reduce((s, w) => s + w, 0);
    const pasos = [];
    let ahora = 0;
    cadena.forEach((i, k) => {
      const recibe = ahora;
      const conduce = k === n - 1 ? T - recibe : (sobra * pesos[k]) / total;
      const u = k === n - 1 ? { x: 1, y: 0 } : rumbo(k);
      // Avanza con el balón hacia portería, un poco hacia donde va a pasar.
      const d = k === n - 1 ? Math.min(2, conduce * 3) : Math.min(7, conduce * 3.4);
      const suelta = k === n - 1 ? remate : { x: limitar(sitios[k].x + d * mezclar(0.9, u.x, 0.4), 5, 97), y: limitar(sitios[k].y + d * u.y * 0.4, 3, 65) };
      if (k === n - 1) sitios[k] = { x: remate.x - d, y: remate.y };
      ahora = recibe + conduce;
      pasos.push({ i, k, recibe, suelta: ahora, en: sitios[k], hasta: suelta });
      if (pases[k]) ahora += pases[k].dura;
    });
    const mira = (() => { const d = lejos(remate, meta) || 1; return { x: (meta.x - remate.x) / d, y: (meta.y - remate.y) / d }; })();
    if (falta) Object.assign(pasos[0], { recibe: T - 0.03, en: { ...remate }, hasta: { ...remate } }); // el balón, quieto hasta el golpeo
    const papel = new Map(pasos.map((q) => [q.i, q]));

    // Plan del balón, para que el bloque se mueva con él.
    const balonPlan = (s) => {
      const k = pasos.findLastIndex((q) => q.recibe <= s);
      const q = pasos[Math.max(0, k)];
      if (s <= q.suelta) return { x: mezclar(q.en.x, q.hasta.x, (s - q.recibe) / (q.suelta - q.recibe || 1)), y: mezclar(q.en.y, q.hasta.y, (s - q.recibe) / (q.suelta - q.recibe || 1)) };
      const w = pasos[k + 1];
      if (!w) return meta;
      const u = (s - q.suelta) / (w.recibe - q.suelta || 1);
      return { x: mezclar(q.hasta.x, w.en.x, u), y: mezclar(q.hasta.y, w.en.y, u) };
    };

    const contacto = T + vuelo;
    const largo = contacto + cola[e.tipo];
    const pasosTiempo = Math.ceil(largo / DT) + 2;
    const datos = new Float32Array(pasosTiempo * 46);
    const caras = new Float32Array(pasosTiempo * 22 * 2); // hacia dónde mira cada atacante: dónde lleva el balón

    // Casa de cada uno según el balón.
    const linea = (q) => limitar(q.x + 13 - Math.max(0, q.x - 78) * 0.75, 66, 96);
    const casaAt = (i, q, s) => {
      if (!i) return { x: 14, y: MEDIO };
      const [, px, py] = gente.at[i];
      const d = (71 - py) / 60;
      const area = d > 0.6 ? limitar((q.x - 72) / 14, 0, 1) : 0;
      return { x: Math.min(limitar(q.x - 27 + d * 40, 24, 97), linea(q) - 0.8 + area * 0.6), y: limitar(MEDIO + ((px / 100) * ANCHO - MEDIO) * mezclar(0.95, 0.5, area) + (q.y - MEDIO) * 0.12 + Math.sin(s * 0.8 + i * 2) * 1.2, 4, 64) };
    };
    const casaDe = (i, q, s) => {
      const [, px, py] = gente.de[i];
      const d = (71 - py) / 60;
      return { x: linea(q) - d * 27 - (d > 0.75 ? 8 : 0), y: limitar(MEDIO - ((px / 100) * ANCHO - MEDIO) * 0.7 + (q.y - MEDIO) * 0.34 + Math.sin(s * 0.7 + i * 1.3) * 0.9, 4, 64) };
    };
    // El portero, entre el balón y la portería, y en su sitio cuando llega el tiro.
    const guardaY = { gol: MEDIO + (azar() < 0.4 ? palo * 0.9 : -palo * 0.7), parada: meta.y - palo * 2.6, fuera: MEDIO + palo * 0.8, poste: MEDIO + palo * 0.4 }[e.tipo] ?? MEDIO;

    const todos = []; // 0-10 atacan, 11-21 defienden, 22 árbitro
    const inicio = balonPlan(0);
    for (let i = 0; i < 11; i++) {
      const q = papel.get(i);
      if (q) {
        const corre = Math.min(q.recibe, 2.4) * entre(2.6, 4.2);
        const giro = entre(-0.9, 0.9);
        q.espera = falta ? { x: remate.x - mira.x * 4.6 - mira.y * 1.2, y: remate.y - mira.y * 4.6 + mira.x * 1.2 } : { x: q.en.x - corre * Math.cos(giro), y: limitar(q.en.y + corre * Math.sin(giro), 3, 65) };
      }
      todos.push({ ...(q ? q.espera : casaAt(i, inicio, 0)), vx: 0, vy: 0 });
    }
    for (let i = 0; i < 11; i++) todos.push({ ...(i ? casaDe(i, inicio, 0) : { x: LARGO - 1.6, y: MEDIO }), vx: 0, vy: 0 });
    todos.push({ x: inicio.x - 9, y: inicio.y + (inicio.y < MEDIO ? 7 : -7), vx: 0, vy: 0 });
    const marca = e.tipo === 'bloqueo' ? 11 + tapa : 11 + gente.de.map((_, i) => i).slice(1).reduce((m, i) => (lejos(casaDe(i, remate, 0), remate) < lejos(casaDe(m, remate, 0), remate) ? i : m), 1);
    // Barrera a su distancia, tapando el palo más cercano.
    const barrera = new Map();
    if (falta) {
      const cerca = { x: LARGO, y: MEDIO + Math.sign(remate.y - MEDIO) * 1.6 };
      const d = lejos(remate, cerca);
      const [ux, uy] = [(cerca.x - remate.x) / d, (cerca.y - remate.y) / d];
      const centro = { x: remate.x + ux * 9.4, y: remate.y + uy * 9.4 };
      todos.map((_, i) => i).slice(12, 22).sort((i, k) => lejos(todos[i], centro) - lejos(todos[k], centro)).slice(0, 4).forEach((i, k) => {
        barrera.set(i, { x: centro.x - uy * (k - 1.5) * 1.05, y: centro.y + ux * (k - 1.5) * 1.05 });
        Object.assign(todos[i], barrera.get(i));
      });
    }
    const fiesta = { x: LARGO - 9, y: remate.y < MEDIO ? 7 : ANCHO - 7 };
    // Cómo lo celebra, si alguien se tira al suelo y si quien remata acaba cayendo.
    const celebra = ['rodillas', 'avion', 'puno'][Math.floor(azar() * 3)];
    const barre = e.tipo === 'bloqueo' ? azar() < 0.6 : ['gol', 'fuera'].includes(e.tipo) && !aire && azar() < 0.45 && !falta && !rebote && estilo !== 'vaselina';
    const cae = e.tipo === 'bloqueo' && azar() < 0.45;
    let presiona = null;
    let festejan = null;

    for (let k = -20; k < pasosTiempo; k++) { // un segundo de calentamiento, para empezar ya en movimiento
      const s = Math.max(0, k * DT);
      const q = balonPlan(Math.min(s, contacto));
      const lleva = pasos.find((w) => s >= w.recibe - 0.6 && s <= w.suelta);
      if (!falta && lleva && s < T && (k % 10 === 0 || presiona === null)) {
        const orden = todos.map((_, i) => i).slice(12, 22).filter((i) => i !== marca).sort((i, m) => lejos(todos[i], q) - lejos(todos[m], q));
        if (presiona === null || lejos(todos[orden[0]], q) < lejos(todos[presiona], q) - 2.5) presiona = orden[0];
      }
      if (e.tipo === 'gol' && s >= contacto && !festejan) festejan = todos.map((_, i) => i).slice(1, 11).filter((i) => i !== tira).sort((i, m) => lejos(todos[i], todos[tira]) - lejos(todos[m], todos[tira])).slice(0, 5);
      const acabado = s > contacto + 0.25;
      const objetivos = todos.map((o, i) => {
        if (i === 22) return { ...(acabado ? o : { x: limitar(q.x - 9, 5, 92), y: limitar(q.y + (q.y < MEDIO ? 8 : -8), 6, 62) }), v: 6 };
        if (barrera.has(i) && !acabado) return { ...barrera.get(i), falta: 0.3 };
        if (i === 11) {
          if (rebote) { // para el primero y ya no llega al segundo
            const tMano = pasos[n - 2].suelta + pases[n - 2].tiro;
            if (s > tMano - 1.1) return { x: LARGO - 1.6, y: rechace.y + palo * 1.9, v: s >= tMano ? 0 : 5 };
          }
          if (estilo === 'vaselina' && s > T - 2.4) return { x: LARGO - 8, y: mezclar(MEDIO, remate.y, 0.3), v: s >= contacto ? 0 : 5 }; // adelantado
          if (s > T - 0.7) return { x: LARGO - 1.6, y: guardaY, v: s >= contacto ? 0 : 5 };
          return { x: LARGO - 2.2, y: MEDIO + (q.y - MEDIO) * 0.07, v: 3 };
        }
        if (i < 11) {
          const w = papel.get(i);
          if (acabado && e.tipo === 'gol') {
            if (i === tira) {
              if (estilo === 'chilena' && s < contacto + 0.6) return { ...o, v: 0 }; // aún se está levantando
              if (celebra !== 'rodillas') return { ...(s > contacto + 2.1 ? o : fiesta), v: 7 };
              const u = limitar((s - contacto - 1.7) / 1.2, 0, 1); // de rodillas sigue resbalando
              const d = lejos(fiesta, o) || 1;
              return { x: o.x + ((fiesta.x - o.x) / d) * 8, y: o.y + ((fiesta.y - o.y) / d) * 8, v: 7 * (1 - u) ** 1.5 };
            }
            const lugar = festejan.indexOf(i);
            if (lugar >= 0) { const g = lugar * 1.25 - 2.5; return { x: todos[tira].x - 1.9 * Math.cos(g), y: todos[tira].y - (fiesta.y < MEDIO ? -1 : 1) * 1.9 * Math.sin(g + 1.6), v: 7.4 }; }
          }
          if (acabado) return { ...o, v: 1 };
          if (w && s < w.recibe) {
            const queda = w.recibe - s;
            if (falta) { // carrerilla, y el cuerpo se queda un paso por detrás del balón
              if (queda > 1.15) return { ...w.espera, v: 2 };
              return { x: remate.x - mira.x * 0.75, y: remate.y - mira.y * 0.75, falta: queda };
            }
            if (queda > 2.4) return { x: w.espera.x + Math.sin(s + i) * 0.7, y: w.espera.y + Math.cos(s * 0.8 + i) * 0.7, v: 2 };
            return { ...w.en, falta: queda };
          }
          if (w && s <= w.suelta) return { ...w.hasta, falta: w.suelta - s };
          return { ...casaAt(i, q, s), v: 5.6 };
        }
        // Defensas
        const d = i - 11;
        if (acabado && e.tipo === 'gol' && lejos(o, todos[tira]) < 9) return { x: o.x - 6, y: o.y + (fiesta.y < MEDIO ? 6 : -6), v: 3.2 }; // dejan sitio a quien celebra
        if (acabado) return { ...o, v: 1 };
        if (i === marca && !falta) {
          if (e.tipo === 'bloqueo' && s > T - 1.7) return { x: meta.x, y: meta.y, falta: contacto - s };
          const m = todos[tira];
          return { x: Math.min(m.x + 2.2, 99), y: m.y + (MEDIO - m.y) * 0.12 + (e.tipo === 'bloqueo' ? 0 : deLado ? (m.y < MEDIO ? 1 : -1) * 2.6 : -palo * 1.8), v: 6 };
        }
        if (i === presiona && lleva) return { x: q.x + 2.6, y: q.y + (MEDIO - q.y) * 0.1, v: 6 };
        const casa = casaDe(d, q, s);
        const cerca = falta ? lejos(casa, remate) : 99; // en las faltas, a distancia
        if (cerca < 9.6) return { x: remate.x + ((casa.x - remate.x) / (cerca || 1)) * 9.6, y: remate.y + ((casa.y - remate.y) / (cerca || 1)) * 9.6, v: 5.6 };
        return { ...casa, v: 5.6 };
      });
      // Nadie se pone en medio de un pase ni del tiro (salvo quien lo bloquea).
      const pase = pasos.find((w, m) => s > w.suelta - (falta ? 9 : 0.9) && s < (pasos[m + 1]?.recibe ?? contacto));
      if (pase) {
        let [o, f] = [pase.hasta, pasos[pase.k + 1]?.en ?? meta];
        if (rebote && pase.k === n - 2) { if (s < pase.suelta + pases[n - 2].tiro) f = rechace; else o = rechace; }
        const d = lejos(o, f) || 1;
        const [ux, uy] = [(f.x - o.x) / d, (f.y - o.y) / d];
        objetivos.forEach((w, i) => {
          if (i === 11 || barrera.has(i) || i === pase.i || i === pasos[pase.k + 1]?.i || (e.tipo === 'bloqueo' && i === marca && s > T - 1.3)) return;
          const r2 = todos[i];
          const largoEn = (r2.x - o.x) * ux + (r2.y - o.y) * uy;
          const fuera = (r2.x - o.x) * -uy + (r2.y - o.y) * ux;
          if (largoEn < -0.5 || largoEn > d + 0.5 || Math.abs(fuera) > 2.4) return;
          const signo = Math.sign(fuera) || 1;
          Object.assign(w, { x: r2.x - uy * signo * 3, y: r2.y + ux * signo * 3, v: 6.5, falta: undefined });
        });
      }
      todos.forEach((o, i) => {
        const w = objetivos[i];
        let [vx, vy] = [w.x - o.x, w.y - o.y];
        const d = Math.hypot(vx, vy);
        const quiere = w.falta === undefined ? Math.min(w.v, d * 1.8) : Math.min(p.velocidadMaxima, d / Math.max(w.falta, DT));
        if (d > 0.01) { vx *= quiere / d; vy *= quiere / d; }
        // Sitio para cada uno
        if (w.falta === undefined) for (let m = 0; m < 23; m++) {
          if (m === i) continue;
          const [dx, dy] = [o.x - todos[m].x, o.y - todos[m].y];
          const c = Math.hypot(dx, dy);
          const aire = objetivos[m].falta !== undefined ? 2.9 : 2.3; // más sitio a quien va al balón
          if (c < aire && c > 0.01) { vx += (dx / c) * (aire - c) * 6; vy += (dy / c) * (aire - c) * 6; }
          // Y a su camino: si viene corriendo hacia aquí, se aparta a un lado.
          const [mx, my] = [todos[m].vx, todos[m].vy];
          const mv = Math.hypot(mx, my);
          if (mv < 2 || c > 5 || c < 0.01) continue;
          const lado = (dx * -my + dy * mx) / mv;
          if (dx * mx + dy * my > 0 && Math.abs(lado) < 1.6) { const e2 = (lado < 0 ? -1 : 1) * (1.6 - Math.abs(lado)) * 2.5; vx += (-my / mv) * e2; vy += (mx / mv) * e2; }
        }
        const tope = Math.hypot(vx, vy);
        if (tope > p.velocidadMaxima) { vx *= p.velocidadMaxima / tope; vy *= p.velocidadMaxima / tope; }
        const g = Math.min(1, DT * (w.falta === undefined ? 5 : 9));
        o.vx += (vx - o.vx) * g; o.vy += (vy - o.vy) * g;
      });
      todos.forEach((o, i) => {
        o.x += o.vx * DT; o.y += o.vy * DT;
        if (k < 0) return;
        datos[k * 46 + i * 2] = o.x; datos[k * 46 + i * 2 + 1] = o.y;
      });
    }
    const sitioEn = (i, s) => {
      const k = limitar(s / DT, 0, pasosTiempo - 1.001);
      const m = Math.floor(k);
      const c = i * 2;
      return { x: mezclar(datos[m * 46 + c], datos[(m + 1) * 46 + c], k - m), y: mezclar(datos[m * 46 + c + 1], datos[(m + 1) * 46 + c + 1], k - m) };
    };
    // Dónde lleva el balón cada uno: delante, según corre, sin girar de golpe.
    for (let i = 0; i < 11; i++) {
      let [cx, cy] = [1, 0];
      for (let k = 0; k < pasosTiempo; k++) {
        const [q, w] = [sitioEn(i, (k - 2) * DT), sitioEn(i, (k + 2) * DT)];
        const v = lejos(q, w) / (4 * DT);
        const u = limitar(v / 3, 0, 1) * 0.25;
        if (v > 0.2) { cx = mezclar(cx, (w.x - q.x) / (v * 4 * DT), u); cy = mezclar(cy, (w.y - q.y) / (v * 4 * DT), u); }
        const d = Math.hypot(cx, cy) || 1;
        caras[k * 44 + i * 2] = cx / d; caras[k * 44 + i * 2 + 1] = cy / d;
      }
    }
    const pie = (i, s) => {
      const k = Math.round(limitar(s / DT, 0, pasosTiempo - 1));
      const q = sitioEn(i, s);
      return { x: q.x + caras[k * 44 + i * 2] * 0.85, y: q.y + caras[k * 44 + i * 2 + 1] * 0.85 };
    };

    // --- El balón, ya con todos en su sitio ---
    if (e.tipo === 'bloqueo') Object.assign(meta, sitioEn(marca, contacto)); // da justo en el defensa
    const guarda = 11;
    const sujeta = !/lado|dedos|reflejos|Paradón/.test(e.texto);
    // Dónde está el balón cuando lo toca: a los pies, salvo en la chilena, que va por encima.
    const toca = (i, s) => (estilo === 'chilena' && i === tira ? sitioEn(i, s) : pie(i, s));
    const rosca = falta || estilo === 'lejos' ? palo * entre(-1.6, 1.6) : 0; // cuánto se curva
    const arco = { vaselina: 5.6, falta: 3.1 }[estilo] ?? 1.2;
    function balon(s) {
      if (falta && s <= T) return { ...remate, h: 0, dueno: tira };
      const k = pasos.findLastIndex((w) => w.recibe <= s);
      const w = pasos[Math.max(0, k)];
      if (s < T || k < pasos.length - 1) {
        if (s <= w.suelta) return { ...toca(w.i, s), h: k === n - 1 && aire ? aire : 0, dueno: w.i };
        const [q, f] = [toca(w.i, w.suelta), toca(pasos[k + 1].i, pasos[k + 1].recibe)];
        if (rebote && k === n - 2) {
          const { tiro, dura: todo } = pases[k];
          const v = s - w.suelta;
          if (v < tiro) return { x: mezclar(q.x, rechace.x, v / tiro), y: mezclar(q.y, rechace.y, v / tiro), h: rechace.h * (v / tiro), dueno: null };
          const u = limitar((v - tiro) / (todo - tiro), 0, 1);
          return { x: mezclar(rechace.x, f.x, u), y: mezclar(rechace.y, f.y, u), h: rechace.h * (1 - u) + 4 * u * (1 - u) * 0.9, dueno: null };
        }
        const u = limitar((s - w.suelta) / pases[k].dura, 0, 1);
        return { x: mezclar(q.x, f.x, u), y: mezclar(q.y, f.y, u), h: 4 * u * (1 - u) * pases[k].alto + pases[k].llega * u, dueno: null };
      }
      const q = falta ? remate : toca(tira, T);
      const h0 = aire ?? 0;
      if (s <= contacto) {
        const u = (s - T) / vuelo;
        return { x: mezclar(q.x, meta.x, u), y: mezclar(q.y, meta.y, u) + 4 * u * (1 - u) * rosca, h: mezclar(h0, meta.h, u) + u * (1 - u) * (arco === 1.2 ? 1.2 : 4 * arco), dueno: null };
      }
      const pasado = s - contacto;
      const [ux, uy] = [(meta.x - q.x) / vuelo, (meta.y - q.y) / vuelo];
      if (e.tipo === 'gol') { // a la red y al suelo
        const u = frena(pasado / 0.3);
        const cae = Math.max(0, pasado - 0.12);
        return { x: LARGO + 1.25 * u, y: meta.y + limitar(uy * 0.05, -0.35, 0.35) * u, h: Math.max(0, meta.h - 5 * cae * cae), dueno: null };
      }
      if (e.tipo === 'parada') {
        if (sujeta) { // lo baja y se lo lleva al pecho
          const u = limitar((pasado - 0.15) / 0.4, 0, 1);
          return { x: meta.x - 0.45 * u, y: meta.y - palo * 0.55 * u, h: mezclar(meta.h, 0.15, frena(pasado / 0.35)), dueno: guarda };
        }
        const u = frena(pasado / 1.6);
        return { x: meta.x + 7 * u, y: meta.y + palo * 11 * u, h: Math.max(0, meta.h + 3 * pasado - 5 * pasado * pasado), dueno: null };
      }
      if (e.tipo === 'fuera') {
        const u = Math.min(pasado, 6 / ux);
        return { x: meta.x + ux * u, y: meta.y + uy * u, h: arriba ? meta.h + 1.2 * Math.min(1, pasado) : Math.max(0, meta.h - 4 * Math.max(0, pasado - u) ** 2), dueno: null };
      }
      const sale = e.tipo === 'poste' ? { x: 90, y: MEDIO - palo * 9 } : { x: meta.x - 5, y: meta.y + (remate.y < MEDIO ? -1 : 1) * 13 };
      const u = frena(pasado / 1.9);
      return { x: mezclar(meta.x, sale.x, u), y: mezclar(meta.y, sale.y, u), h: Math.max(0, meta.h + 2.5 * pasado - 5 * pasado * pasado), dueno: null };
    }

    // La jugada va algo más rápida que en la realidad; el final, a su velocidad.
    const aJugada = (f) => limitar(f <= dura + vuelo0 ? f * p.ritmo : contacto + (f - dura - vuelo0), 0, largo);
    // Se gira a la vista: quien ataca hacia la izquierda, y todos tras el descanso.
    const gira = (at === 'b') !== jug.cambiados;
    const ver = (q) => (gira ? { ...q, x: LARGO - q.x, y: ANCHO - q.y } : q);
    function escena(s0) {
      const s = aJugada(s0);
      const { h, dueno, ...q } = balon(s);
      const pos = (base) => gente.at.map((_, i) => ver(sitioEn(base + i, s)));
      const deQuien = (i) => (i < 11 ? { lado: at, i } : { lado: de, i: i - 11 });
      const pasado = s - contacto;
      const gestos = [];
      // Un gesto por persona: si ya está con otro, manda el último.
      const poner = (i, tipo, t2, mas = {}) => {
        const { mira, ...otros } = mas;
        const g = { ...deQuien(i), tipo, t: t2, ...otros };
        if (mira) { const q2 = ver(sitioEn(i, s)); const m = ver(mira); g.miraX = m.x - q2.x; g.miraZ = m.y - q2.y; }
        const ya = gestos.findIndex((x) => x.lado === g.lado && x.i === g.i);
        if (ya >= 0) gestos[ya] = g; else gestos.push(g);
      };
      // Pases y remate: el golpeo cae justo cuando sale el balón.
      for (const w of pasos) {
        const t2 = s - w.suelta + 0.35;
        const ultimo = w.k === n - 1;
        if (t2 < 0 || t2 > (ultimo && estilo === 'chilena' ? 1.45 : 0.85)) continue;
        const primero = rebote && w.k === n - 2; // el tiro que rechaza el portero
        const f = ultimo ? meta : primero ? rechace : pasos[w.k + 1].en;
        const como = (ultimo && { cabeza: 'cabecea', chilena: 'chilena', volea: 'volea' }[estilo]) || 'chuta';
        // En la chilena, de espaldas a la portería.
        const deEspaldas = como === 'chilena' ? { x: 2 * remate.x - meta.x, y: 2 * remate.y - meta.y } : f;
        poner(w.i, como, t2, { fuerza: ultimo ? (estilo === 'vaselina' ? 0.45 : 1) : primero ? 1 : pases[w.k].alto ? 0.6 : 0.3, zurdo: w.i % 4 === 0, mira: deEspaldas });
      }
      if (rebote) {
        const mano = s - pasos[n - 2].suelta - pases[n - 2].tiro + 0.42;
        if (mano > 0) poner(11, 'vuela', mano, { llega: 0.42, h: rechace.h, hacia: gira ? palo : -palo });
      } else if (estilo === 'vaselina' && e.tipo === 'gol') { if (s > T + 0.1) poner(11, 'alza', s - T - 0.1, { mira: remate }); }
      else if (['gol', 'parada', 'fuera', 'poste'].includes(e.tipo) && !(e.tipo === 'fuera' && arriba) && pasado > -0.42) {
        const va = e.tipo === 'gol' && guardaY < MEDIO !== palo < 0 ? -palo : palo;
        poner(11, 'vuela', pasado + 0.42, { llega: 0.42, h: e.tipo === 'parada' ? meta.h : limitar(meta.h, 0.7, 1.6), hacia: gira ? -va : va, sujeta: e.tipo === 'parada' && sujeta });
      }
      if (falta && s > T - 0.05 && s < T + 0.9) for (const i of barrera.keys()) poner(i, 'brinca', s - T + 0.05 - (i % 3) * 0.04, { mira: remate });
      if (barre && s > T - 0.15) poner(marca, 'barre', s - T + 0.15, { mira: e.tipo === 'bloqueo' ? remate : { x: remate.x, y: remate.y + 0.01 } });
      if (cae && pasado > 0.1) poner(tira, 'suelo', pasado - 0.1);
      if (['parada', 'fuera', 'poste'].includes(e.tipo) && pasado > 0.55) poner(tira, 'lamento', pasado - 0.55);
      if (e.tipo === 'gol' && pasado > 0.45) {
        const para = celebra === 'rodillas' ? 1.7 : 2.2;
        poner(tira, pasado < para ? (celebra === 'avion' ? 'avion' : 'brazos') : celebra === 'avion' ? 'salta' : celebra, pasado < para ? pasado - 0.45 : pasado - para);
        festejan.forEach((i, lugar) => {
          if (pasado < 0.6 + lugar * 0.12) return;
          if (pasado < 2.4) { if (lugar % 2 === 0) poner(i, 'brazos', pasado - 0.6 - lugar * 0.12); return; }
          poner(i, celebra !== 'rodillas' && lugar < 3 ? 'abraza' : lugar % 2 ? 'puno' : 'salta', pasado - 2.4 + lugar * 0.17, { mira: sitioEn(tira, s) });
        });
        if (pasado > 0.9) poner(marca, 'lamento', pasado - 0.9);
      }
      return {
        [at]: pos(0), [de]: pos(11),
        balon: { ...ver(q), alto: h / 5 },
        dueno: dueno === null ? null : deQuien(dueno),
        arbitro: { ...ver(sitioEn(22, s)), pita: e.tipo === 'gol' && pasado > 0.3 && pasado < 1.2 },
        cambiados: jug.cambiados,
        estilo: ROTULOS[estilo] ?? null,
        gol: e.tipo === 'gol' && pasado >= 0 && pasado < p.festejo ? e : null,
        desdeGol: Math.max(0, pasado),
        cartelAbajo: ver(fiesta).y < MEDIO,
        celebra: e.tipo === 'gol' && pasado > 0.25 ? { lado: at, i: tira } : null,
        aviso: pasado >= 0 && e.tipo !== 'gol' ? { texto: { parada: '¡Parada!', fuera: 'Fuera', poste: larguero ? '¡Al larguero!' : '¡Al palo!', bloqueo: 'Bloqueado' }[e.tipo], lado: null, abajo: false } : falta && s < T - 0.6 ? { texto: 'Falta directa', lado: at, abajo: false } : null,
        gestos, camara: 0, tanda: null,
      };
    }
    // El tiro va dejando estela: dónde estaba el balón hace un momento, desde el golpeo hasta la red.
    function estela(s0) {
      const s = aJugada(s0);
      if (s <= T || s > contacto + 0.12 || ['vaselina', 'cabeza'].includes(estilo)) return [];
      const r2 = [];
      for (let k = 0; k < 11; k++) { const s2 = s - k * 0.022; if (s2 < T) break; if (s2 > contacto) continue; const { x, y, h } = balon(s2); r2.push({ ...ver({ x, y }), alto: h / 5 }); }
      return r2;
    }
    function rastro(s0) {
      const s = aJugada(s0);
      const q = balon(s);
      const w = e.tipo === 'gol' ? limitar((s - contacto - 0.5) / 0.9, 0, 1) : 0; // tras el gol, la cámara se va con quien lo celebra
      const c = w && sitioEn(tira, s);
      return ver(w ? { x: mezclar(q.x, c.x, w), y: mezclar(q.y, c.y, w) } : { x: q.x, y: q.y });
    }
    return { escena, rastro, estela, fiesta: ver(sitioEn(tira, contacto + 2.6)), desde: ver(remate), meta: ver(meta), corre: gira ? -1 : 1, toques: pasos.map((w) => ({ lado: at, i: w.i, recibe: jug.t0 + w.recibe / p.ritmo, suelta: jug.t0 + w.suelta / p.ritmo })), remate: jug.t0 + dura };
  }
  const hechas = new Map(); // solo se calculan cuando hacen falta
  const vista = (j) => { if (!hechas.has(j)) hechas.set(j, j.tipo ? montarIncidencia(j, { equipos, semilla }) : montar(j)); return hechas.get(j); };
  for (const j of jugadas) {
    Object.defineProperty(j, 'toques', { get: () => vista(j).toques });
    Object.defineProperty(j, 'remate', { get: () => vista(j).remate });
  }

  // Qué se ve en cada momento. Detrás de una carta, la jugada que viene (o la última, al final).
  function lugar(s) {
    const q = planoEn(limitar(s, 0, duracion));
    if (q.salida) return { q, s: s - q.t0 };
    if (q.jugada ?? q.incidencia) return { q, j: q.jugada ?? q.incidencia, s };
    if (q.repite) return { q, j: q.repite, s: q.repite.remate + lento(s - q.t0) };
    if (q.tanda) return { q, s: guion.duracion - (duracion - s) };
    const j = jugadas.find((x) => x.t0 >= q.t1 - 1e-6) ?? jugadas.at(-1);
    return { q, j, s: j ? (j.t0 >= q.t1 - 1e-6 ? j.t0 : j.t1) : 0 };
  }
  function escena(t1) {
    const s = limitar(t1, 0, duracion);
    const { q, j, s: s1 } = lugar(s);
    if (q.salida) { const y = salida.escena(s1); return { ...y, saliendo: { alfa: y.saliendo, texto: `${cortos[0]} - ${cortos[1]}` }, carta: s > q.t1 - p.fundido ? { alfa: 1 - (q.t1 - s) / p.fundido, titulo: '', texto: '' } : null }; }
    const e = q.tanda || !j ? campo.escena(q.tanda ? s1 : q.r1) : vista(j).escena(s1 - j.t0);
    let carta = null;
    if (q.carta) {
      carta = { ...q.carta, alfa: 1, velo: aerea(q) ? p.velo : 1 };
      return { ...e, carta, gol: null, aviso: null, celebra: null, dueno: null };
    } else {
      // Funde al empezar y al acabar cada jugada.
      const [ini, final] = q.tanda ? [q.t0, Infinity] : q.repite ? [q.t0, q.t1] : [j.t0, j.t1];
      const alfa = Math.max(1 - (s - ini) / p.fundido, 1 - (final - s) / p.fundido);
      if (alfa > 0) carta = { alfa, titulo: '', texto: '' };
    }
    return q.repite ? { ...e, carta, gol: null, aviso: null, celebra: null, dueno: null, desdeGol: 0, repeticion: true, enRed: s1 > j.contacto } : { ...e, carta, enRed: Boolean(j) && j.evento.tipo === 'gol' && s1 > j.contacto };
  }
  // Las cartas largas dejan ver el estadio desde el aire.
  const aerea = (q) => Boolean(q.carta) && q.t1 - q.t0 > 1.5;
  const ANGULOS = ['porteria', 'tirador', 'contraria', 'aerea'];
  function toma(t1) {
    const s = limitar(t1, 0, duracion);
    const q = planoEn(s);
    if (q.salida) return { tipo: 'salida', t0: q.t0, t1: q.t1 };
    if (q.incidencia) {
      const { corte, foco } = vista(q.incidencia);
      const { t0, t1, tipo } = q.incidencia;
      return s < t0 + corte ? { tipo: 'tele', t0, t1: t0 + corte } : { tipo: 'oficial', t0: t0 + corte, t1, foco, linier: tipo === 'fuerajuego' };
    }
    if (aerea(q)) return { tipo: 'panoramica', t0: q.t0, t1: q.t1 };
    if (q.repite) {
      const { desde: remate, meta, corre } = vista(q.repite);
      const n = jugadas.filter((x) => x.evento.tipo === 'gol').indexOf(q.repite);
      const suyo = { falta: 'tirador', chilena: 'lateral', volea: 'lateral', vaselina: 'lateral' }[q.repite.estilo]; // desde donde mejor se ve
      return { tipo: suyo ?? ANGULOS[n % ANGULOS.length], t0: q.t0, t1: q.t1, remate, meta, corre, golpe: q.t0 + carrera + 0.2 / p.repite.lento, lejos: q.repite.estilo === 'vaselina' ? 13 : 8.5 };
    }
    if (q.jugada) {
      const corte = q.jugada.contacto + p.cercaTras;
      if (q.jugada.evento.tipo !== 'gol' || s < corte) return { tipo: 'tele', t0: q.jugada.t0, t1: q.jugada.evento.tipo === 'gol' ? corte : q.jugada.t1 };
      const { fiesta, corre } = vista(q.jugada);
      return { tipo: 'festejo', t0: corte, t1: q.jugada.t1, fiesta, corre };
    }
    return { tipo: 'tele', t0: q.t0, t1: q.t1 };
  }
  function rastro(s) {
    const { q, j, s: s1 } = lugar(limitar(s, 0, duracion));
    if (q.salida) return salida.rastro(s1);
    return q.tanda || !j ? campo.rastro(q.tanda ? s1 : q.r1) : vista(j).rastro(s1 - j.t0);
  }
  function tramo(s) {
    const q = planoEn(limitar(s, 0, duracion));
    const j = q.jugada ?? q.incidencia;
    return j ? { t0: j.t0, t1: j.t1 } : { t0: q.t0, t1: q.t1 };
  }
  function estela(t1) {
    const { q, j, s } = lugar(limitar(t1, 0, duracion));
    return (q.jugada || q.repite) ? vista(j).estela(s - j.t0) : [];
  }
  return { duracion, reloj: relojEn, desde, escena, rastro, estela, tramo, toma, jugadas, incidencias };
}
