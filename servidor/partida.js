// Reglas del servidor de Rachas online. Usa el mismo código que la app (js/rachas, js/cartas, js/reto y el motor), pero aquí:
// la semilla de cada partido es secreta y nueva, las cartas y la racha son las que guarda el servidor y la fecha es la suya.
// Todo son funciones puras: el azar, la hora y los equipos llegan de fuera.
//
//   nueva({ ahora })                                   -> { estado, nuevas } de una cuenta recién creada (con el regalo)
//   empezar(estado, { equipo }, { equipos, ahora, semilla })
//   jugar(estado, { puestas, directo }, { equipos, ahora, semilla }) -> además "jugado", para verlo en directo
//   cobrar(estado, { retos, caras, torneos }, { equipos, ahora })    -> además "retos": [{ fecha, carta }]
//     Las tres devuelven { estado, nuevas } o { error }.
//   paraApp(estado)                                    -> lo que se le manda a la app, sin la semilla
//   puesto(rachas)                                     -> { tope, veces, equipo, fecha } para el ranking
//
// estado: { rachas, cartas, creada: día, ritmo: { ultimo: ms del último partido, dia, partidos } }
import { CONFIG } from '../js/config.js';
import { apuntarActividad, cartasVacias, entregarCartas, poner, quitarTodas } from '../js/cartas/index.js';
import { empezarRacha, jugarRacha, rachasVacias, siguientePartido } from '../js/rachas/index.js';
import { fechaReto, jugarReto, pronosticoCompleto, puntuar, retoDe } from '../js/reto/index.js';

const P = CONFIG.online;
const DIA = 86400000;

// Lo que haya pendiente de entregar (regalo, nivel, actividad y retos), con la misma función que la app.
function entregar(estado, dia, reto = []) {
  const r = entregarCartas({ cartas: estado.cartas, reto, rachas: estado.rachas }, { dia });
  return r ? { estado: { ...estado, cartas: r.cartas, rachas: r.rachas }, nuevas: r.nuevas, reto: r.reto } : { estado, nuevas: [], reto };
}

export function nueva({ ahora }) {
  const dia = fechaReto(ahora);
  const { estado, nuevas } = entregar({ rachas: rachasVacias(), cartas: cartasVacias(), creada: dia, ritmo: { ultimo: 0, dia, partidos: 0 } }, dia);
  return { estado, nuevas };
}

// Semilla nueva y secreta para el partido que viene, con su rival ya sorteado.
function sortear(rachas, semilla, equipos) {
  if (!rachas.actual) return rachas;
  const { sorteado, ...actual } = { ...rachas.actual, semilla };
  return { ...rachas, actual: { ...actual, sorteado: siguientePartido(actual, equipos).b.id } };
}

export function empezar(estado, { equipo }, { equipos, ahora, semilla }) {
  if (estado.rachas.actual) return { error: 'atrasado' };
  if (!equipos.some((e) => e.id === equipo)) return { error: 'equipo' };
  const rachas = empezarRacha(estado.rachas, { equipo, semilla, fecha: ahora.toISOString() });
  return { estado: { ...estado, rachas: sortear(rachas, semilla, equipos), cartas: quitarTodas(estado.cartas) }, nuevas: [] };
}

export function jugar(estado, { puestas, directo }, { equipos, ahora, semilla }) {
  if (!estado.rachas.actual) return { error: 'atrasado' };
  const dia = fechaReto(ahora);
  const partidos = estado.ritmo.dia === dia ? estado.ritmo.partidos : 0;
  if (ahora.getTime() - estado.ritmo.ultimo < P.entrePartidos) return { error: 'deprisa' };
  if (partidos >= P.partidosDia) return { error: 'muchos' };
  // Las cartas puestas las dice la app, pero solo valen las que hay de verdad: una por jugador y cada una en un sitio.
  let cartas = quitarTodas(estado.cartas);
  for (const [jugador, carta] of Object.entries(puestas ?? {}).slice(0, CONFIG.equipos.titulares)) cartas = poner(cartas, jugador, carta);
  const r = jugarRacha(estado.rachas, equipos, { fecha: ahora.toISOString(), directo: Boolean(directo), cartas });
  const final = entregar({ ...estado, rachas: sortear(r.rachas, semilla, equipos), cartas: r.cartas, ritmo: { ultimo: ahora.getTime(), dia, partidos: partidos + 1 } }, dia);
  return { estado: final.estado, nuevas: final.nuevas, jugado: { a: r.a.id, b: r.b.id, semilla: r.semilla, partido: r.partido, goles: r.goles } };
}

// Los retos se vuelven a jugar aquí. De los cara a cara y torneos, que se juegan en el dispositivo, solo se sabe lo que dice
// la app; por eso dan como mucho una carta al día.
export function cobrar(estado, { retos = [], caras = false, torneos = false }, { equipos, ahora }) {
  const dia = fechaReto(ahora);
  const desde = [estado.creada, new Date(Date.parse(`${dia}T00:00:00Z`) - P.diasReto * DIA).toISOString().slice(0, 10)].sort().at(-1);
  let { cartas } = estado;
  if (caras) for (let k = 0; k < CONFIG.cartas.cara.partidos; k++) cartas = apuntarActividad(cartas, 'caras', dia);
  if (torneos) cartas = apuntarActividad(cartas, 'torneos', dia);
  const pedidos = (Array.isArray(retos) ? retos : []).filter((x) => /^\d{4}-\d\d-\d\d$/.test(x?.fecha)).slice(-P.diasReto - 1);
  const jugados = pedidos.filter((x) => x.fecha >= desde && x.fecha <= dia && pronosticoCompleto(x.pronostico)).sort((x, y) => (x.fecha < y.fecha ? -1 : 1))
    .filter((x, i, l) => !i || l[i - 1].fecha !== x.fecha)
    .map(({ fecha, pronostico }) => {
      const { partido, goles } = jugarReto(retoDe(fecha, equipos));
      return { fecha, ...puntuar(pronostico, { golesA: partido.golesA, golesB: partido.golesB, autores: goles.map((g) => g.id) }) };
    });
  const r = entregar({ ...estado, cartas }, dia, jugados);
  return { estado: r.estado, nuevas: r.nuevas, retos: pedidos.map(({ fecha }) => ({ fecha, carta: r.reto.find((x) => x.fecha === fecha)?.carta ?? null })) };
}

export function paraApp({ rachas, cartas }) {
  return { rachas: rachas.actual ? { ...rachas, actual: { ...rachas.actual, semilla: 'online' } } : rachas, cartas };
}

export function puesto({ veces, primeras }) {
  const tope = veces.findLastIndex((n) => n > 0);
  return tope > 0 ? { tope, veces: veces[tope], equipo: primeras[tope]?.equipo ?? null, fecha: primeras[tope]?.fecha ?? null } : { tope: 0, veces: 0, equipo: null, fecha: null };
}
