// Modo Rachas: con un mismo equipo, ganar todos los partidos seguidos que se pueda contra rivales cada vez más difíciles.
// Es un modo aparte: no toca apuestas, torneos, reto del día ni ranking, y se irá ampliando (el usuario quiere «boosts»).
// Cada victoria sube un nivel; tras el último se sigue en él. Si hay empate, prórroga y penaltis. Al perder, se acaba.
// Usa los equipos ORIGINALES y el motor de config.js, sin ninguna ayuda: las probabilidades son las de siempre.
//
//   rachasVacias()                              -> lo que se guarda en almacen.datos.rachas
//   nivelDe(victorias)                          -> nivel (de 1 a 10) del siguiente partido
//   empezarRacha(rachas, { equipo, semilla })   -> rachas nuevas; no hace nada si ya hay una en juego
//   siguientePartido(actual, equipos)           -> { a, b, nivel, semilla }: a es siempre el equipo del usuario
//   jugarRacha(rachas, equipos, { fecha })      -> { rachas, partido, goles, a, b, nivel, semilla, gana }
//   rachasVistas(rachas)                        -> como estaban antes del último partido (mientras se ve en directo)
//   mejorRacha(rachas)                          -> { equipo, victorias } o null
//
// rachas: { actual: { equipo, semilla, victorias, rivales: [id] } | null,
//           ultimo: { equipo, rival, nivel, gana, golesA, golesB, prorroga, penaltis, previas, mejorAntes, fecha } | null,
//           mejores: { idEquipo: victorias }, jugadas: rachas terminadas }
import { CONFIG } from '../config.js';
import { crearAzar, crearMotor, goleadoresPartido } from '../motor/index.js';
import { NIVELES } from './niveles.js';

export { NIVELES };
export const rachasVacias = () => ({ actual: null, ultimo: null, mejores: {}, jugadas: 0 });
export const nivelDe = (victorias) => Math.min(victorias + 1, NIVELES.length);

export function empezarRacha(rachas, { equipo, semilla }) {
  return rachas.actual ? rachas : { ...rachas, ultimo: null, actual: { equipo, semilla, victorias: 0, rivales: [] } };
}

// El rival sale al azar entre los del nivel, sin repetir mientras queden otros. Depende solo de la semilla de la racha:
// salir y volver a entrar no lo cambia.
export function siguientePartido({ equipo, semilla, victorias, rivales }, equipos) {
  const nivel = nivelDe(victorias);
  const suya = `${semilla}|${victorias + 1}`;
  const candidatos = NIVELES[nivel - 1].filter((id) => id !== equipo);
  const nuevos = candidatos.filter((id) => !rivales.includes(id));
  const lista = nuevos.length ? nuevos : candidatos.filter((id) => id !== rivales.at(-1));
  const rival = lista[Math.floor(crearAzar(`${suya}|rival`)() * lista.length)];
  const [a, b] = [equipo, rival].map((id) => equipos.find((e) => e.id === id));
  return { a, b, nivel, semilla: suya };
}

export const motorRachas = () => crearMotor(CONFIG.motor);

export function jugarRacha(rachas, equipos, { fecha }) {
  const { actual } = rachas;
  const { a, b, nivel, semilla } = siguientePartido(actual, equipos);
  const partido = motorRachas().jugar(a, b, { azar: crearAzar(semilla), campo: 'neutral', eliminatoria: true });
  const goles = goleadoresPartido(partido, a, b, { semilla, parametros: CONFIG.motor.goleadores });
  const gana = partido.ganador === 'a';
  const victorias = actual.victorias + (gana ? 1 : 0);
  const mejorAntes = rachas.mejores[a.id] ?? null;
  const ultimo = { equipo: a.id, rival: b.id, nivel, gana, golesA: partido.golesA, golesB: partido.golesB, prorroga: partido.prorroga, penaltis: partido.penaltis, previas: actual.victorias, mejorAntes, fecha };
  const nuevas = {
    actual: gana ? { ...actual, victorias, rivales: [...actual.rivales, b.id] } : null,
    ultimo,
    mejores: { ...rachas.mejores, [a.id]: Math.max(mejorAntes ?? 0, victorias) },
    jugadas: rachas.jugadas + (gana ? 0 : 1),
  };
  return { rachas: nuevas, partido, goles, a, b, nivel, semilla, gana };
}

export function rachasVistas(rachas) {
  const { ultimo } = rachas;
  if (!ultimo) return rachas;
  const mejores = { ...rachas.mejores };
  if (ultimo.mejorAntes === null) delete mejores[ultimo.equipo];
  else mejores[ultimo.equipo] = ultimo.mejorAntes;
  return { ...rachas, mejores, jugadas: rachas.jugadas - (ultimo.gana ? 0 : 1) };
}

export function mejorRacha({ mejores }) {
  const [primera] = Object.entries(mejores).sort((x, y) => y[1] - x[1]);
  return primera && primera[1] ? { equipo: primera[0], victorias: primera[1] } : null;
}
