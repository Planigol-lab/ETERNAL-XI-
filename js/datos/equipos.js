// Prepara los equipos para la app: calcula notas, separa titulares y suplentes, busca y filtra.
import { notaDesdeValoracion, notaEquipo } from './notas.js';
import { validarEquipos } from './validador.js';
import { combinarEquipos } from './mis-equipos.js';

// Clave de la imagen que el usuario pone a un club entero.
export const claveClub = (club) => `club:${club.trim()}`;

// Escudo real que usaba el club esa temporada, si lo hay de uso libre.
const buscarEscudo = (escudos, { club, temporada }) => escudos.find((e) => e.club === club && temporada >= e.desde && temporada <= e.hasta) ?? null;

export function prepararEquipo(crudo, fotos = {}, imagenes = new Map(), escudos = []) {
  const plantilla = crudo.plantilla.map((j) => ({ ...j, foto: fotos[j.id] ?? null, imagen: imagenes.get(`${crudo.id}/${j.id}`) ?? null, nota: j.nota ?? notaDesdeValoracion(j.valoracion) }));
  const porId = new Map(plantilla.map((j) => [j.id, j]));
  const titulares = crudo.once.map((id) => porId.get(id));
  const suplentes = plantilla.filter((j) => !crudo.once.includes(j.id)).sort((a, b) => b.nota - a.nota);
  return {
    ...crudo,
    imagen: imagenes.get(crudo.id) ?? imagenes.get(claveClub(crudo.club)) ?? null, // primero la del equipo, luego la del club
    escudo: buscarEscudo(escudos, crudo),
    plantilla,
    titulares,
    suplentes,
    nota: notaEquipo(titulares),
    anio: Number(crudo.temporada.slice(0, 4)) + (crudo.temporada.includes('-') ? 1 : 0), // "Barcelona 2009" = 2008-09
    nombre: `${crudo.nombreCorto} ${crudo.temporada}`,
  };
}

// Lee los datos originales. No incluye nada del usuario.
export async function cargarOriginales(leerJson) {
  const { tandas } = await leerJson('datos/indice.json');
  const crudos = (await Promise.all(tandas.map((t) => leerJson(`datos/tandas/${t}`)))).flatMap((t) => t.equipos);
  const errores = validarEquipos(crudos);
  if (errores.length) throw new Error(`Los datos de equipos tienen errores: ${errores.join(' · ')}`);
  // Sin fotos la app funciona igual: se ven las iniciales.
  const fotos = await leerJson('datos/fotos.json').catch(() => ({}));
  const escudos = await leerJson('datos/escudos.json').catch(() => []);
  return { crudos, fotos, escudos };
}

export function montarEquipos({ crudos, fotos, escudos }, misEquipos, imagenes) {
  return combinarEquipos(crudos, misEquipos).map((e) => prepararEquipo(e, fotos, imagenes, escudos));
}

const normalizar = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function filtrarEquipos(equipos, { texto = '', tipo = '', club = '', temporada = '', pais = '', notaMinima = 0, orden = 'nota' } = {}) {
  const palabras = normalizar(texto).split(/\s+/).filter(Boolean);
  const lista = equipos.filter((e) => {
    if (tipo && (e.tipo ?? 'club') !== tipo) return false;
    if (club && e.club !== club) return false;
    if (temporada && e.temporada !== temporada) return false;
    if (pais && e.pais !== pais) return false;
    if (e.nota < notaMinima) return false;
    const indice = normalizar([e.club, e.nombreCorto, e.siglas, ...(e.alias ?? []), e.temporada, e.temporada.slice(2), e.pais, e.entrenador, ...e.plantilla.map((j) => j.nombre)].join(' '));
    // Un año suelto es el año en que TERMINA la temporada.
    return palabras.every((p) => (/^\d{4}$/.test(p) ? e.anio === Number(p) : indice.includes(p)));
  });
  const criterios = {
    nota: (a, b) => b.nota - a.nota,
    temporada: (a, b) => b.anio - a.anio || b.nota - a.nota,
    club: (a, b) => a.club.localeCompare(b.club, 'es') || a.anio - b.anio,
  };
  return lista.sort(criterios[orden]);
}
