// Premios y estadísticas de un torneo, deducidos de sus partidos. Valen con el torneo a medias.
// Los goles de la prórroga cuentan; los de las tandas de penaltis, no.
import { CONFIG } from '../config.js';
import { calcular, goleadoresTorneo } from './torneo.js';

// Los que van igualados con el primero (premio compartido).
const lideres = (lista, iguales) => lista.filter((x) => iguales(x, lista[0]));

export function estadisticasTorneo(torneo, estado = calcular(torneo)) {
  const equipos = new Map(torneo.equipos.map((e) => [e.id, { equipo: e.id, portero: e.titulares.find((j) => j.posicion === 'POR')?.id ?? null, pj: 0, goles: 0, encajados: 0, aCero: 0 }]));
  const partidos = [];
  for (const j of estado.jornadas) for (const p of j.partidos) {
    const r = p.resultado;
    if (!r) continue;
    const goles = { a: r.golesA + (r.prorroga?.a ?? 0), b: r.golesB + (r.prorroga?.b ?? 0) };
    partidos.push({ id: p.id, a: p.a, b: p.b, golesA: goles.a, golesB: goles.b, titulo: p.titulo || j.titulo });
    for (const [lado, otro] of [['a', 'b'], ['b', 'a']]) {
      const e = equipos.get(p[lado]);
      e.pj++;
      e.goles += goles[lado];
      e.encajados += goles[otro];
      if (!goles[otro]) e.aCero++;
    }
  }
  const lista = [...equipos.values()].filter((e) => e.pj);
  // Mínimo de partidos, para que no gane quien cae en la primera ronda sin encajar.
  const minimo = Math.max(1, Math.ceil(CONFIG.torneos.zamoraMinimo * Math.max(0, ...lista.map((e) => e.pj)) - 1e-9));
  const porteros = lista.filter((e) => e.portero && e.pj >= minimo)
    .map((e) => ({ equipo: e.equipo, id: e.portero, pj: e.pj, encajados: e.encajados, aCero: e.aCero, media: e.encajados / e.pj }))
    .sort((x, y) => x.media - y.media || y.pj - x.pj || x.id.localeCompare(y.id));
  const ataques = lista.filter((e) => e.pj >= minimo).map((e) => ({ equipo: e.equipo, goles: e.goles, media: e.goles / e.pj })).sort((x, y) => y.media - x.media || y.goles - x.goles);
  const goleadores = goleadoresTorneo(torneo, estado);
  const goles = partidos.reduce((s, p) => s + p.golesA + p.golesB, 0);
  const total = (p) => p.golesA + p.golesB;
  const diferencia = (p) => Math.abs(p.golesA - p.golesB);
  return {
    partidos: partidos.length,
    goles,
    media: partidos.length ? goles / partidos.length : 0,
    goleadores,
    maximosGoleadores: lideres(goleadores, (x, y) => x.goles === y.goles),
    porteros,
    minimoZamora: minimo,
    zamora: lideres(porteros, (x, y) => x.media === y.media && x.pj === y.pj),
    mejorAtaque: lideres(ataques, (x, y) => x.media === y.media && x.goles === y.goles),
    mayorGoleada: [...partidos].sort((x, y) => diferencia(y) - diferencia(x) || total(y) - total(x)).find((p) => diferencia(p)) ?? null,
    masGoles: [...partidos].sort((x, y) => total(y) - total(x)).find((p) => total(p)) ?? null,
  };
}
