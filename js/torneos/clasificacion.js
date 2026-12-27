// Clasificación de una liguilla o de un grupo.
function contar(ids, partidos, puntos) {
  const filas = new Map(ids.map((id) => [id, { id, pj: 0, victorias: 0, empates: 0, derrotas: 0, goles: 0, encajados: 0, diferencia: 0, puntos: 0 }]));
  for (const { a, b, resultado: r } of partidos) {
    if (!r || !filas.has(a) || !filas.has(b)) continue;
    for (const [id, favor, contra] of [[a, r.golesA, r.golesB], [b, r.golesB, r.golesA]]) {
      const f = filas.get(id);
      f.pj++;
      f.goles += favor;
      f.encajados += contra;
      f.diferencia += favor - contra;
      const que = favor > contra ? 'victoria' : favor < contra ? 'derrota' : 'empate';
      f[`${que}s`]++;
      f.puntos += puntos[que];
    }
  }
  return [...filas.values()];
}

// Separa a los empatados por el primer criterio y, a los que sigan igual, por los siguientes.
function ordenar(filas, criterios, contexto) {
  if (filas.length < 2) return filas;
  const [criterio, ...resto] = criterios;
  if (!criterio) return filas.map((f) => ({ ...f, porSorteo: f.pj > 0 })).sort((x, y) => contexto.lote(x.id) - contexto.lote(y.id));
  let valor = (f) => f[criterio];
  if (criterio === 'directo') {
    // Solo cuentan los partidos entre los empatados.
    const mini = new Map(contar(filas.map((f) => f.id), contexto.partidos, contexto.puntos).map((f) => [f.id, f.puntos * 1e6 + f.diferencia * 1e3 + f.goles]));
    valor = (f) => mini.get(f.id);
  }
  const niveles = new Map();
  for (const f of filas) niveles.set(valor(f), [...(niveles.get(valor(f)) ?? []), f]);
  return [...niveles].sort(([x], [y]) => y - x).flatMap(([, iguales]) => ordenar(iguales, resto, contexto));
}

// lote(id): número al azar pero fijo, para el último desempate.
export function clasificar(ids, partidos, { puntos, desempates }, lote) {
  return ordenar(contar(ids, partidos, puntos), ['puntos', ...desempates], { partidos, puntos, lote }).map((f, i) => ({ ...f, puesto: i + 1 }));
}

// Compara equipos de grupos distintos, por partido jugado para que valga con grupos desiguales.
export function compararEntreGrupos(lote) {
  const media = (f, c) => (f.pj ? f[c] / f.pj : 0);
  return (x, y) => media(y, 'puntos') - media(x, 'puntos') || media(y, 'diferencia') - media(x, 'diferencia') || media(y, 'goles') - media(x, 'goles') || lote(x.id) - lote(y.id);
}
