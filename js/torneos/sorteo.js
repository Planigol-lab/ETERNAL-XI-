// Reparte a los equipos en grupos o en el cuadro.
//   liga   -> { orden: [ids] }
//   grupos -> { grupos: [[ids], ...] }
//   copa   -> { cruces: [[id, id | null], ...] }   null = pasa sin jugar
import { numeroExentos, porNota, tamanoCuadro, tamanosGrupos } from './formato.js';

export function barajar(lista, azar) {
  const l = [...lista];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

// Sitio de cada cabeza de serie: el 1 y el 2 solo se cruzan en la final, el 1 y el 3 o 4 en semifinales...
export function ordenCabezas(cuantos) {
  let s = [0];
  while (s.length < cuantos) {
    const total = s.length * 2;
    s = s.flatMap((x, i) => (i % 2 ? [total - 1 - x, x] : [x, total - 1 - x]));
  }
  return s;
}

function bombos(lista, tamano) {
  const r = [];
  for (let i = 0; i < lista.length; i += tamano) r.push(lista.slice(i, i + tamano));
  return r;
}

export function sortear(config, equipos, azar) {
  const ids = porNota(equipos).map((e) => e.id);
  if (config.formato === 'liga') return { orden: barajar(ids, azar) };

  if (config.formato === 'grupos') {
    const { grupos: g } = config;
    // Con bombos, cada grupo recibe un equipo de cada nivel.
    const orden = config.sorteo === 'bombos' ? bombos(ids, g).flatMap((b) => barajar(b, azar)) : barajar(ids, azar);
    return { grupos: tamanosGrupos(ids.length, g).map((_, i) => orden.filter((__, k) => k % g === i)) };
  }

  const parejas = tamanoCuadro(ids.length) / 2;
  const libres = numeroExentos(ids.length);
  const sitios = ordenCabezas(parejas);
  let cabezas;
  let resto;
  if (config.sorteo === 'bombos') {
    // Niveles 1, 2, 3-4, 5-8...: los mejores quedan repartidos por el cuadro y juegan contra la mitad de abajo.
    cabezas = [ids[0]];
    for (let i = 1; i < parejas; i *= 2) cabezas.push(...barajar(ids.slice(i, i * 2), azar));
    resto = barajar(ids.slice(parejas), azar);
  } else {
    const demas = barajar(ids.slice(libres), azar);
    cabezas = [...barajar(ids.slice(0, libres), azar), ...demas.splice(0, parejas - libres)];
    resto = demas;
  }
  const exentos = new Set(ids.slice(0, libres));
  return { cruces: sitios.map((s) => [cabezas[s], exentos.has(cabezas[s]) ? null : resto.pop()]) };
}

// Comprueba un sorteo (sobre todo el manual): están todos, una sola vez y con los exentos correctos.
export function validarSorteo(config, equipos, sorteo) {
  const ids = porNota(equipos).map((e) => e.id);
  const huecos = { liga: sorteo?.orden, grupos: sorteo?.grupos?.flat(), copa: sorteo?.cruces?.flat().filter((x) => x !== null) }[config.formato];
  if (!huecos || huecos.length !== ids.length || new Set(huecos).size !== ids.length || !ids.every((id) => huecos.includes(id))) return ['El sorteo está incompleto: repítelo.'];
  if (config.formato === 'grupos') {
    const t = tamanosGrupos(ids.length, config.grupos);
    if (sorteo.grupos.length !== t.length || sorteo.grupos.some((g, i) => g.length !== t[i])) return ['Los grupos no tienen el tamaño correcto: repite el sorteo.'];
  }
  if (config.formato === 'copa') {
    const libres = sorteo.cruces.filter((c) => c[1] === null).map((c) => c[0]);
    if (sorteo.cruces.length !== tamanoCuadro(ids.length) / 2 || sorteo.cruces.some((c) => c.length !== 2 || c[0] === null) || !libres.every((id) => ids.indexOf(id) < numeroExentos(ids.length))) return ['Solo pueden pasar sin jugar los equipos con mejor nota: repite el sorteo.'];
  }
  return [];
}
