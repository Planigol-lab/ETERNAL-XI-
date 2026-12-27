import { CONFIG } from '../config.js';

export const redondear = (n) => Number(n.toFixed(CONFIG.notas.decimales));

// Nota del jugador a partir de los cuatro criterios.
export function notaDesdeValoracion(v, pesos = CONFIG.notas.pesos) {
  return redondear(Object.entries(pesos).reduce((suma, [criterio, peso]) => suma + v[criterio] * peso, 0));
}

// Nota del equipo: media de los titulares.
export function notaEquipo(titulares) {
  return redondear(titulares.reduce((suma, j) => suma + j.nota, 0) / titulares.length);
}
