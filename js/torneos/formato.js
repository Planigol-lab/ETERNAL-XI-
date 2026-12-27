// Reglas de cada formato: qué se puede configurar, qué es imposible y cómo se explica.
import { CONFIG } from '../config.js';

export const FORMATOS = { liga: 'Liguilla', copa: 'Eliminatorias', grupos: 'Grupos y eliminatorias' };
export const SORTEOS = { azar: 'Al azar', bombos: 'Por bombos', manual: 'Manual' };
export const DESEMPATES = {
  diferencia: 'Diferencia de goles', goles: 'Goles a favor', directo: 'Enfrentamientos directos', victorias: 'Partidos ganados',
};
const ORDINALES = ['', 'primeros', 'segundos', 'terceros', 'cuartos', 'quintos', 'sextos', 'séptimos', 'octavos', 'novenos'];
export const ordinal = (n) => ORDINALES[n] ?? `${n}.º`;
const RONDAS = { 1: 'Final', 2: 'Semifinales', 4: 'Cuartos de final', 8: 'Octavos de final', 16: 'Dieciseisavos de final', 32: 'Treintaidosavos de final' };
export const nombreRonda = (cruces) => RONDAS[cruces] ?? `Ronda de ${cruces * 2}`;

export const configInicial = () => ({ formato: 'liga', ...structuredClone(CONFIG.torneos.porDefecto) });

export const porNota = (equipos) => [...equipos].sort((a, b) => b.nota - a.nota || a.id.localeCompare(b.id));
// El cuadro es siempre de 2, 4, 8, 16... equipos.
export const tamanoCuadro = (n) => 2 ** Math.ceil(Math.log2(n));
export const tamanosGrupos = (n, grupos) => Array.from({ length: grupos }, (_, i) => Math.floor(n / grupos) + (i < n % grupos ? 1 : 0));
// Cuántos equipos juegan las eliminatorias.
export const equiposEnCuadro = (c, n) => (c.formato === 'liga' ? 0 : c.formato === 'copa' ? n : c.grupos * c.clasificados + c.terceros);
export const numeroExentos = (enCuadro) => (enCuadro < 2 ? 0 : tamanoCuadro(enCuadro) - enCuadro);

const entre = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;

// Lista de motivos por los que no se puede jugar. Vacía = todo bien.
export function validarConfig(c, n) {
  const { minimoEquipos, maximoEquipos } = CONFIG.torneos;
  if (n < minimoEquipos) return [`Elige al menos ${minimoEquipos} equipos.`];
  if (n > maximoEquipos) return [`Puede haber ${maximoEquipos} equipos como máximo.`];
  if (!Object.hasOwn(FORMATOS, c.formato) || !Object.hasOwn(SORTEOS, c.sorteo)) return ['El formato no es válido.'];
  if (![c.vueltasLiga, c.vueltasCopa].every((v) => v === 1 || v === 2)) return ['Elige ida o ida y vuelta.'];
  const errores = [];
  if (c.formato !== 'copa') {
    const { victoria, empate, derrota } = c.puntos;
    if (![victoria, empate, derrota].every((p) => entre(p, 0, 10))) errores.push('Los puntos deben ser números enteros de 0 a 10.');
    else if (victoria <= empate || empate < derrota) errores.push('Ganar debe dar más puntos que empatar, y empatar no puede dar menos que perder.');
    const claves = Object.keys(DESEMPATES);
    if (c.desempates.length !== claves.length || !claves.every((k) => c.desempates.includes(k))) errores.push('Los criterios de desempate no son válidos.');
  }
  if (c.formato === 'grupos') {
    if (!entre(c.grupos, 1, maximoEquipos) || !entre(c.clasificados, 1, maximoEquipos) || !entre(c.terceros, 0, maximoEquipos)) return [...errores, 'El número de grupos o de clasificados no es válido.'];
    const menor = Math.floor(n / c.grupos);
    const siguientes = ordinal(c.clasificados + 1);
    if (menor < 2) return [...errores, `Con ${n} equipos no se pueden hacer ${c.grupos} grupos: cada grupo necesita al menos 2 equipos. Pon ${Math.floor(n / 2)} grupos o menos, o añade equipos.`];
    if (c.clasificados > menor) return [...errores, `No pueden clasificarse ${c.clasificados} por grupo: hay grupos de ${menor} equipos.`];
    if (c.terceros >= c.grupos) errores.push(c.terceros === c.grupos ? `Si pasan todos los ${siguientes}, sube los clasificados por grupo a ${c.clasificados + 1}.` : `Solo hay ${c.grupos} ${siguientes}, no pueden pasar ${c.terceros}.`);
    else if (c.terceros > tamanosGrupos(n, c.grupos).filter((t) => t > c.clasificados).length) errores.push(`No hay suficientes ${siguientes}: los grupos son demasiado pequeños.`);
    const pasan = equiposEnCuadro(c, n);
    if (pasan < 2) errores.push('Deben clasificarse al menos 2 equipos para jugar las eliminatorias.');
    else if (pasan >= n) errores.push('Se clasificarían todos los equipos y los grupos no servirían de nada. Baja los clasificados o añade equipos.');
  }
  if (c.formato !== 'liga' && c.tercerPuesto && equiposEnCuadro(c, n) < 4) errores.push('Para jugar el tercer puesto hacen falta al menos 4 equipos en las eliminatorias.');
  return errores;
}

const lista = (t) => (t.length < 2 ? t.join('') : `${t.slice(0, -1).join(', ')} ${/^h?i(?!e)/i.test(t.at(-1)) ? 'e' : 'y'} ${t.at(-1)}`);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// Explica en frases sencillas cómo será el torneo.
export function explicar(c, equipos) {
  const n = equipos.length;
  const frases = [];
  if (c.formato === 'liga') {
    const vueltas = c.vueltasLiga === 2 ? 'dos veces' : 'una vez';
    frases.push(`Todos juegan contra todos ${vueltas}: ${plural((n * (n - 1) * c.vueltasLiga) / 2, 'partido', 'partidos')}.`);
    if (n % 2) frases.push('Al ser un número impar, en cada jornada descansa un equipo.');
    return frases;
  }
  const enCuadro = equiposEnCuadro(c, n);
  if (c.formato === 'grupos') {
    const t = tamanosGrupos(n, c.grupos);
    const tamanos = [...new Set(t)].map((x) => `${plural(t.filter((y) => y === x).length, 'grupo', 'grupos')} de ${x}`);
    frases.push(`${lista(tamanos)}. ${c.clasificados === 1 && !c.terceros ? 'Pasa' : 'Pasan'} ${c.clasificados === 1 ? 'el primero' : `los ${c.clasificados} primeros`} de cada grupo${c.terceros ? ` y ${c.terceros === 1 ? 'el mejor' : `los ${c.terceros} mejores`} de los ${ordinal(c.clasificados + 1)}` : ''}: ${enCuadro} equipos.`);
    if (c.terceros && t[0] !== t.at(-1)) frases.push(`Como los grupos son desiguales, los mejores ${ordinal(c.clasificados + 1)} se eligen por media de puntos y goles por partido.`);
    frases.push('En el cuadro, los mejores de la fase de grupos se cruzan con los peores clasificados, evitando rivales del mismo grupo en la primera ronda si es posible.');
  }
  const exentos = numeroExentos(enCuadro);
  if (exentos) {
    const quienes = c.formato === 'copa'
      ? `${exentos === 1 ? 'el equipo' : 'los equipos'} con mejor nota: ${lista(porNota(equipos).slice(0, exentos).map((e) => e.nombre))}`
      : exentos === 1 ? 'el mejor clasificado de los grupos' : `los ${exentos} mejores clasificados de los grupos`;
    frases.push(`${enCuadro} equipos no llenan un cuadro de ${tamanoCuadro(enCuadro)}. ${exentos === 1 ? 'Pasa' : 'Pasan'} la primera ronda sin jugar ${quienes}.`);
  }
  return frases;
}
