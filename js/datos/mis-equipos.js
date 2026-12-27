// Equipos editados o creados por el usuario. Los originales nunca se modifican:
// una edición es una copia con el mismo id que se usa en su lugar.
import { FORMACIONES } from './formaciones.js';
import { validarEquipo } from './validador.js';

export const PROPIO = { estado: 'propio', fuentes: [], nota: '' };

// Une originales y propios. Lo propio que no sea válido se ignora, para que la app siempre arranque.
export function combinarEquipos(originales, mios) {
  const valido = (id) => {
    try {
      return Object.hasOwn(mios, id) && mios[id].id === id && validarEquipo(mios[id]).length === 0;
    } catch {
      return false;
    }
  };
  const ids = new Set(originales.map((e) => e.id));
  return [
    ...originales.map((e) => (valido(e.id) ? { ...mios[e.id], origen: 'editado' } : { ...e, origen: 'original' })),
    ...Object.keys(mios).filter((id) => !ids.has(id) && valido(id)).map((id) => ({ ...mios[id], origen: 'creado' })),
  ];
}

export function idNuevo(texto, ocupados) {
  const base = texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'nuevo';
  let id = base;
  for (let n = 2; ocupados.has(id); n++) id = `${base}-${n}`;
  return id;
}

export function jugadorNuevo(posicion, dorsal, ocupados) {
  const nombre = `Jugador ${dorsal}`;
  return { id: idNuevo(`propio-${nombre}`, ocupados), nombre, posicion, dorsal, nacionalidad: 'Sin indicar', nota: 7, justificacion: 'Nota puesta por ti.' };
}

export function equipoEnBlanco(id) {
  const ocupados = new Set();
  const puestos = [...FORMACIONES['4-3-3'].map(([p]) => p), 'POR', 'DFC', 'MC', 'MC', 'DC'];
  const plantilla = puestos.map((p, i) => {
    const j = jugadorNuevo(p, i + 1, ocupados);
    ocupados.add(j.id);
    return j;
  });
  return {
    id, club: 'Mi equipo', nombreCorto: 'Mi equipo', siglas: 'YO', pais: 'España', temporada: '2025-26', colores: ['#0a6b47', '#ffffff'], patron: 'liso',
    entrenador: 'Sin indicar', formacion: '4-3-3', titulos: [], verificacion: PROPIO, once: plantilla.slice(0, 11).map((j) => j.id), plantilla,
  };
}

export function copiarEquipo(crudo, id) {
  const { origen, ...copia } = structuredClone(crudo);
  return { ...copia, id, nombreCorto: `${copia.nombreCorto} (copia)`, verificacion: PROPIO };
}

// Pone a "entra" en el puesto indicado. Si ya era titular, los dos cambian de sitio.
export function cambiarTitular(equipo, puesto, entra) {
  const once = [...equipo.once];
  const otro = once.indexOf(entra);
  if (otro >= 0) once[otro] = once[puesto];
  once[puesto] = entra;
  return { ...equipo, once };
}

// Solo un portero puede ocupar la portería, y nunca otro puesto.
export function puedeOcupar(equipo, puesto, id) {
  const esPortero = (x) => equipo.plantilla.find((j) => j.id === x).posicion === 'POR';
  return esPortero(id) === (puesto === 0);
}

// Al cambiar de formación, reparte a los mismos once buscando el puesto más parecido.
export function cambiarFormacion(equipo, formacion) {
  const linea = { POR: 0, LD: 1, DFC: 1, LI: 1, MCD: 2, MC: 2.4, MD: 2.6, MI: 2.6, MCO: 3, ED: 3.6, EI: 3.6, DC: 4 };
  const lado = { LD: 1, MD: 1, ED: 1, LI: -1, MI: -1, EI: -1 };
  const posicion = new Map(equipo.plantilla.map((j) => [j.id, j.posicion]));
  const distancia = (p, q) => (p === q ? 0 : Math.abs(linea[p] - linea[q]) * 2 + Math.abs((lado[p] ?? 0) - (lado[q] ?? 0)) + 0.5);
  const puestos = FORMACIONES[formacion].map(([p]) => p);
  const once = Array(11).fill(null);
  once[0] = equipo.once[0];
  const libres = new Set(equipo.once.slice(1));
  const pares = [];
  for (const id of libres) for (let i = 1; i < 11; i++) pares.push([distancia(posicion.get(id), puestos[i]), equipo.once.indexOf(id), i, id]);
  pares.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  for (const [, , i, id] of pares) {
    if (once[i] || !libres.has(id)) continue;
    once[i] = id;
    libres.delete(id);
  }
  // Mejora por intercambios hasta que ninguno ayude.
  for (let mejora = true; mejora;) {
    mejora = false;
    for (let i = 1; i < 11; i++) for (let k = i + 1; k < 11; k++) {
      const coste = (x, y) => distancia(posicion.get(once[x]), puestos[y]);
      if (coste(i, k) + coste(k, i) < coste(i, i) + coste(k, k) - 1e-9) {
        [once[i], once[k]] = [once[k], once[i]];
        mejora = true;
      }
    }
  }
  return { ...equipo, formacion, once };
}
