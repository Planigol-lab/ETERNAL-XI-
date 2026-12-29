// El jugador del partido: sale de lo que se ha contado (goles, pases de gol, paradas) y no cuenta en ninguna estadística.
//   figuraPartido(guion, partido, a, b, parametros) -> { lado, jugador, goles, asistencias, paradas, aCero }
const otro = { a: 'b', b: 'a' };
const DEFENSAS = ['DFC', 'LD', 'LI', 'MCD'];

export function figuraPartido(guion, partido, a, b, p) {
  const equipos = { a, b };
  const fichas = new Map();
  for (const lado of ['a', 'b']) equipos[lado].titulares.forEach((jugador, i) => fichas.set(lado + jugador.id, { lado, jugador, portero: !i, goles: 0, asistencias: 0, paradas: 0 }));
  const van = { a: 0, b: 0 };
  for (const e of guion.eventos) {
    if (e.tipo === 'gol') {
      van[e.lado]++;
      fichas.get(e.lado + e.id).goles++;
      const pasa = fichas.get(e.lado + e.quien.c);
      if (e.texto.includes(pasa.jugador.nombre)) pasa.asistencias++; // solo si la narración dice que el pase es suyo
    } else if (e.tipo === 'parada' || (e.tipo === 'penaltiFallo' && /¡Para |detiene/.test(e.texto))) fichas.get(otro[e.lado] + equipos[otro[e.lado]].titulares[0].id).paradas++;
  }
  const gana = partido.ganador ?? (van.a > van.b ? 'a' : van.b > van.a ? 'b' : null);
  const puntos = (f) => {
    const aCero = !van[otro[f.lado]];
    return f.goles * p.gol + f.asistencias * p.asistencia + f.paradas * p.parada + (f.lado === gana ? p.ganar : 0) + f.jugador.nota * p.nota
      + (aCero ? (f.portero ? p.aCeroPortero : DEFENSAS.includes(f.jugador.posicion) ? p.aCeroDefensa : 0) : 0);
  };
  const { portero, ...figura } = [...fichas.values()].reduce((m, f) => (puntos(f) > puntos(m) ? f : m));
  return { ...figura, aCero: !van[otro[figura.lado]] && (portero || DEFENSAS.includes(figura.jugador.posicion)) };
}
