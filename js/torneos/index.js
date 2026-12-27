// Puerta de entrada a los torneos. No sabe nada de pantallas ni de guardado.
//   crearTorneo(datos) -> torneo          lanza un Error con el motivo si es imposible
//   calcular(torneo)   -> { jornadas, grupos, siguientes, cuadro, total, jugados, actual, terminado, podio }
//   jugarPartido / jugarJornada / jugarTodo (torneo) -> torneo nuevo
export { DESEMPATES, FORMATOS, SORTEOS, configInicial, equiposEnCuadro, explicar, ordinal, validarConfig } from './formato.js';
export { sortear, validarSorteo } from './sorteo.js';
export { estadisticasTorneo } from './estadisticas.js';
export { calcular, crearTorneo, goleadoresTorneo, golesPartido, jugarJornada, jugarPartido, jugarTodo } from './torneo.js';
