// Revisa una lista de equipos y devuelve todos los errores en lenguaje sencillo.
import { CONFIG } from '../config.js';
import { FORMACIONES, POSICIONES } from './formaciones.js';

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const COLOR = /^#[0-9a-f]{6}$/i;
const texto = (v) => typeof v === 'string' && v.trim() !== '';

export function errorNota(n) {
  const { minima, maxima, decimales } = CONFIG.notas;
  if (typeof n !== 'number' || !Number.isFinite(n)) return 'la nota no es un número';
  if (n < minima || n > maxima) return `la nota ${n} está fuera de rango (${minima} a ${maxima})`;
  if (Math.abs(n - Number(n.toFixed(decimales))) > 1e-9) return `la nota ${n} tiene más de ${decimales} decimales`;
  return null;
}

function repetidos(lista) {
  return [...new Set(lista.filter((v, i) => lista.indexOf(v) !== i))];
}

function validarTemporada({ temporada: t, tipo }) {
  if (tipo === 'seleccion') return /^\d{4}$/.test(t ?? '') && Number(t) >= CONFIG.equipos.primerAnioSelecciones ? null : `el año "${t}" de una selección debe escribirse como 2010 y no ser anterior a ${CONFIG.equipos.primerAnioSelecciones}`;
  // En Sudamérica muchas ligas se juegan de enero a diciembre: la temporada es un solo año.
  if (/^\d{4}$/.test(t ?? '')) return Number(t) >= CONFIG.equipos.primerAnio ? null : `la temporada "${t}" es anterior al año ${CONFIG.equipos.primerAnio}`;
  const m = /^(\d{4})-(\d{2})$/.exec(t ?? '');
  if (!m) return `la temporada "${t}" debe escribirse como 2008-09 (o 2019, si se juega en un solo año)`;
  if ((Number(m[1]) + 1) % 100 !== Number(m[2])) return `la temporada "${t}" no son dos años seguidos`;
  if (Number(m[1]) + 1 < CONFIG.equipos.primerAnio) return `la temporada "${t}" es anterior al año ${CONFIG.equipos.primerAnio}`;
  return null;
}

export function validarEquipo(e) {
  const errores = [];
  const falla = (m) => errores.push(`${e?.id ?? 'equipo sin id'}: ${m}`);
  if (!e || typeof e !== 'object') return ['Hay un equipo vacío.'];

  if (!ID.test(e.id ?? '')) falla('el id solo puede tener minúsculas, números y guiones');
  for (const [campo, nombre] of [['club', 'el club'], ['nombreCorto', 'el nombre corto'], ['siglas', 'las siglas'], ['pais', 'el país'], ['entrenador', 'el entrenador']]) if (!texto(e[campo])) falla(`rellena ${nombre}`);
  const temporada = validarTemporada(e);
  if (e.tipo != null && e.tipo !== 'seleccion') falla('"tipo" solo puede ser "seleccion"; los clubes no lo llevan');
  if (temporada) falla(temporada);
  if (!Array.isArray(e.colores) || e.colores.length < 2 || !e.colores.every((c) => COLOR.test(c))) falla('necesita al menos dos colores como #a50044');
  if (!Array.isArray(e.titulos) || !e.titulos.every(texto)) falla('"titulos" debe ser una lista de textos (puede estar vacía)');

  const v = e.verificacion;
  if (!['verificado', 'pendiente', 'propio'].includes(v?.estado)) falla('la verificación debe ser "verificado" o "pendiente"');
  else if (!Array.isArray(v.fuentes) || !v.fuentes.every((f) => f?.url?.startsWith('https://')) || typeof v.nota !== 'string') falla('la verificación necesita "fuentes" y "nota"');
  else if (v.estado === 'verificado' && !v.fuentes?.length) falla('está "verificado" pero no indica ninguna fuente');

  const plantilla = Array.isArray(e.plantilla) ? e.plantilla : [];
  const ids = plantilla.map((j) => j.id);
  repetidos(ids).forEach((id) => falla(`el jugador "${id}" está duplicado`));
  repetidos(plantilla.map((j) => j.dorsal).filter((d) => d != null)).forEach((d) => falla(`el dorsal ${d} está repetido`));

  for (const j of plantilla) {
    const quien = j.nombre || j.id || 'jugador sin nombre';
    if (!ID.test(j.id ?? '')) falla(`${quien}: id no válido`);
    for (const [campo, nombre] of [['nombre', 'el nombre'], ['nacionalidad', 'la nacionalidad'], ['justificacion', 'el comentario de la nota']]) if (!texto(j[campo])) falla(`${quien}: rellena ${nombre}`);
    if (!Object.hasOwn(POSICIONES, j.posicion)) falla(`${quien}: posición "${j.posicion}" desconocida`);
    if (j.dorsal != null && (!Number.isInteger(j.dorsal) || j.dorsal < 1 || j.dorsal > 99)) falla(`${quien}: dorsal no válido`);
    if (j.valoracion) {
      for (const criterio of Object.keys(CONFIG.notas.pesos)) {
        const error = errorNota(j.valoracion[criterio]);
        if (error) falla(`${quien}: en "${criterio}", ${error}`);
      }
    }
    if (j.nota != null || !j.valoracion) {
      const error = errorNota(j.nota);
      if (error) falla(`${quien}: ${error}`);
    }
  }

  const once = Array.isArray(e.once) ? e.once : [];
  const { titulares, minimoSuplentes } = CONFIG.equipos;
  if (!Object.hasOwn(FORMACIONES, e.formacion ?? '')) falla(`la formación "${e.formacion}" no existe`);
  if (once.length !== titulares) falla(`el once está incompleto: tiene ${once.length} de ${titulares} jugadores`);
  repetidos(once).forEach((id) => falla(`"${id}" aparece dos veces en el once`));
  once.filter((id) => !ids.includes(id)).forEach((id) => falla(`"${id}" está en el once pero no en la plantilla`));
  const portero = plantilla.find((j) => j.id === once[0]);
  if (portero && portero.posicion !== 'POR') falla('el primer jugador del once debe ser el portero');
  const suplentes = ids.filter((id) => !once.includes(id)).length;
  if (suplentes < minimoSuplentes) falla(`tiene ${suplentes} suplentes y necesita al menos ${minimoSuplentes}`);
  return errores;
}

export function validarEquipos(equipos) {
  const errores = equipos.flatMap(validarEquipo);
  repetidos(equipos.map((e) => e?.id)).forEach((id) => errores.push(`El equipo "${id}" está duplicado.`));
  repetidos(equipos.map((e) => `${e?.club} ${e?.temporada}`)).forEach((c) => errores.push(`Hay dos equipos para ${c}.`));

  // Una misma persona debe llamarse igual en todos sus equipos.
  const nombres = new Map();
  for (const e of equipos) for (const j of e?.plantilla ?? []) {
    if (nombres.has(j.id) && nombres.get(j.id) !== j.nombre) errores.push(`El id "${j.id}" se usa para "${nombres.get(j.id)}" y "${j.nombre}".`);
    else nombres.set(j.id, j.nombre);
  }
  return errores;
}
