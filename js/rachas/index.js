// Modo Rachas: con un mismo equipo, ganar todos los partidos seguidos que se pueda contra rivales cada vez más difíciles.
// Es un modo aparte: no toca apuestas, torneos, reto del día ni ranking, y se irá ampliando (el usuario quiere «boosts»).
// Cada victoria sube un nivel; tras el último se sigue en él. Si hay empate, prórroga y penaltis. Al perder, se acaba.
// Usa los equipos ORIGINALES y el motor de config.js. La única ayuda son las cartas que ponga el usuario (js/cartas/).
//
//   rachasVacias()                              -> lo que se guarda en almacen.datos.rachas
//   nivelDe(victorias)                          -> nivel (de 1 a 10) del siguiente partido
//   empezarRacha(rachas, { equipo, semilla, fecha }) -> rachas nuevas; no hace nada si ya hay una en juego
//   siguientePartido(actual, equipos)           -> { a, b, nivel, semilla }: a es siempre el equipo del usuario
//   jugarRacha(rachas, equipos, { fecha, directo, cartas }) -> { rachas, partido, goles, a, b, nivel, semilla, gana, cartas ya gastadas }
//   verResultado(rachas, visto)                 -> deja atrás el resultado del último partido (true) o vuelve a él (false)
//   rachasVistas(rachas)                        -> como estaban antes del último partido (mientras se ve en directo)
//   contarAntiguas(rachas)                      -> añade el contador a lo guardado antes de que existiera
//   mejorRacha(rachas)                          -> { equipo, victorias } o null
//
// rachas: { actual: { equipo, semilla, victorias, rivales: [id], sorteado: id del rival, solo con cuenta online } | null,
//           ultimo: { equipo, rival, nivel, gana, golesA, golesB, prorroga, penaltis, previas, mejorAntes, fecha, goles, visto, premio } | null,
//             (goles: como los da goleadoresPartido, o null si es de antes de guardarlos; visto: ya se ha pasado de su resultado; premio: cartas
//              que dio, [] si ninguna o null si está por entregar, ver js/cartas/)
//           mejores: { idEquipo: victorias }, jugadas: rachas terminadas,
//           veces: [n], primeras: [{ equipo, fecha } | null] }
// veces[v] = rachas que han llegado a v victorias, de 0 a 10. Como cada victoria sube un nivel, veces[n - 1] son las veces
// que se ha alcanzado el nivel n, y veces[10] las que se ha superado el último. primeras: con qué equipo y cuándo la primera vez.
import { CONFIG } from '../config.js';
import { crearAzar, crearMotor, goleadoresPartido } from '../motor/index.js';
import { cartasVacias, conCartas, gastar } from '../cartas/index.js';
import { NIVELES, equiposDelGrupo, grupoDe } from './niveles.js';

export { NIVELES, equiposDelGrupo, grupoDe };
export const rachasVacias = () => ({ actual: null, ultimo: null, mejores: {}, jugadas: 0, veces: Array(NIVELES.length + 1).fill(0), primeras: Array(NIVELES.length + 1).fill(null) });
export const nivelDe = (victorias) => Math.min(victorias + 1, NIVELES.length);

const con = (lista, i, valor) => lista.map((x, k) => (k === i ? valor : x));

// Apunta que una racha ha llegado a esas victorias. Pasado el último nivel ya no hay más que contar.
function contar({ veces, primeras }, victorias, equipo, fecha) {
  if (victorias >= veces.length) return { veces, primeras };
  return { veces: con(veces, victorias, veces[victorias] + 1), primeras: veces[victorias] ? primeras : con(primeras, victorias, { equipo, fecha }) };
}

export function empezarRacha(rachas, { equipo, semilla, fecha }) {
  return rachas.actual ? rachas : { ...rachas, ...contar(rachas, 0, equipo, fecha), ultimo: null, actual: { equipo, semilla, victorias: 0, rivales: [] } };
}

// El rival sale al azar entre los del nivel, sin repetir mientras queden otros. Depende solo de la semilla de la racha:
// salir y volver a entrar no lo cambia.
// Con cuenta online lo ha sorteado ya el servidor ("sorteado"), que se guarda la semilla.
export function siguientePartido({ equipo, semilla, victorias, rivales, sorteado = null }, equipos) {
  const nivel = nivelDe(victorias);
  const suya = `${semilla}|${victorias + 1}`;
  const candidatos = NIVELES[nivel - 1].filter((id) => id !== equipo);
  const nuevos = candidatos.filter((id) => !rivales.includes(id));
  const lista = nuevos.length ? nuevos : candidatos.filter((id) => id !== rivales.at(-1));
  const rival = sorteado ?? lista[Math.floor(crearAzar(`${suya}|rival`)() * lista.length)];
  const [a, b] = [equipo, rival].map((id) => equipos.find((e) => e.id === id));
  return { a, b, nivel, semilla: suya };
}

export const motorRachas = () => crearMotor(CONFIG.motor);

export function jugarRacha(rachas, equipos, { fecha, directo = false, cartas = cartasVacias() }) {
  const { actual } = rachas;
  const { a, b, nivel, semilla } = siguientePartido(actual, equipos);
  const suyo = conCartas(a, cartas);
  const partido = motorRachas().jugar(suyo, b, { azar: crearAzar(semilla), campo: 'neutral', eliminatoria: true });
  const goles = goleadoresPartido(partido, suyo, b, { semilla, parametros: CONFIG.motor.goleadores });
  const gana = partido.ganador === 'a';
  const victorias = actual.victorias + (gana ? 1 : 0);
  const mejorAntes = rachas.mejores[a.id] ?? null;
  // Quien gana en directo ya ha visto marcador y goleadores al acabar: pasa derecho al siguiente nivel.
  const ultimo = { equipo: a.id, rival: b.id, nivel, gana, golesA: partido.golesA, golesB: partido.golesB, prorroga: partido.prorroga, penaltis: partido.penaltis, previas: actual.victorias, mejorAntes, fecha, goles, visto: directo && gana, premio: null };
  const nuevas = {
    actual: gana ? { ...actual, victorias, rivales: [...actual.rivales, b.id] } : null,
    ultimo,
    mejores: { ...rachas.mejores, [a.id]: Math.max(mejorAntes ?? 0, victorias) },
    jugadas: rachas.jugadas + (gana ? 0 : 1),
    ...(gana ? contar(rachas, victorias, a.id, fecha) : { veces: rachas.veces, primeras: rachas.primeras }),
  };
  return { rachas: nuevas, partido, goles, a, b, nivel, semilla, gana, cartas: gastar(cartas, a) };
}

export const verResultado = (rachas, visto) => ({ ...rachas, ultimo: { ...rachas.ultimo, visto } });

export function rachasVistas(rachas) {
  const { ultimo } = rachas;
  if (!ultimo) return rachas;
  const mejores = { ...rachas.mejores };
  if (ultimo.mejorAntes === null) delete mejores[ultimo.equipo];
  else mejores[ultimo.equipo] = ultimo.mejorAntes;
  let { veces, primeras } = rachas;
  const llego = ultimo.previas + 1;
  if (ultimo.gana && llego < veces.length) {
    veces = con(veces, llego, veces[llego] - 1);
    if (!veces[llego]) primeras = con(primeras, llego, null);
  }
  return { ...rachas, mejores, veces, primeras, jugadas: rachas.jugadas - (ultimo.gana ? 0 : 1) };
}

// Lo guardado antes solo tenía la mejor racha de cada equipo: se cuenta lo que es seguro (una vez por equipo) y sin fecha.
export function contarAntiguas(rachas) {
  const { veces, primeras } = rachasVacias();
  const mejores = Object.values(rachas.mejores);
  return { ...rachas, primeras, veces: veces.map((_, v) => (v ? mejores.filter((n) => n >= v).length : rachas.jugadas + (rachas.actual ? 1 : 0))) };
}

export function mejorRacha({ mejores }) {
  const [primera] = Object.entries(mejores).sort((x, y) => y[1] - x[1]);
  return primera && primera[1] ? { equipo: primera[0], victorias: primera[1] } : null;
}
