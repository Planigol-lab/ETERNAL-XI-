// Cómo van las apuestas durante un partido en directo. No decide ni cobra nada: solo compara cada apuesta con el marcador
// que se está viendo, para no adelantar el final.
//   apuestasEnVivo({ lista, torneo, estado, partido, cobros }) -> [{ apuesta, situacion(marcador) }]
// lista: todas las apuestas. partido: el de calcular(torneo). cobros: ids de las que se cerraron al jugarse este partido.
// marcador = { noventa: { a, b }, cerrado: si ya pasaron los 90 minutos, goles: { a, b }, penaltis: { a, b } | null }   lo visto hasta ahora
// situacion -> 'gana' | 'pierde' | 'aire'
const comparar = (mio, suyo) => (mio > suyo ? 'gana' : mio < suyo ? 'pierde' : 'aire');

export function apuestasEnVivo({ lista, torneo, estado, partido: p, cobros = [] }) {
  const { cuadro } = estado;
  const tiene = (cruce) => Boolean(cruce?.partidos?.some((x) => x.id === p.id));
  const enCuadro = Boolean(cuadro) && cuadro.rondas.some((r) => r.cruces.some(tiene));
  const enFinal = enCuadro && tiene(cuadro.rondas.at(-1).cruces[0]);
  const enTercero = tiene(cuadro?.tercero);
  // En qué partidos ganar acerca a cada premio. En los demás (grupos, ligas) un solo resultado no lo decide.
  const cuenta = { campeon: enCuadro, finalista: enCuadro && !enFinal, tercero: enTercero };
  // Eliminatoria: marcador global si es la vuelta, y penaltis si los hay.
  const eliminatoria = (lado) => ({ goles, penaltis }) => {
    const ida = p.vuelta && p.idaResultado ? { a: p.idaResultado.golesB, b: p.idaResultado.golesA } : { a: 0, b: 0 };
    const otro = lado === 'a' ? 'b' : 'a';
    const va = comparar(goles[lado] + ida[lado], goles[otro] + ida[otro]);
    return va === 'aire' && penaltis ? comparar(penaltis[lado], penaltis[otro]) : va;
  };
  return lista.filter((x) => x.torneo === torneo.id && (x.estado === 'abierta' || cobros.includes(x.id))).flatMap((apuesta) => {
    if (apuesta.mercado === 'resultado') {
      const [id, lado] = apuesta.seleccion.split(':');
      if (id !== p.id) return [];
      return [{ apuesta, situacion: ({ noventa: n, cerrado }) => {
        const sale = n.a > n.b ? 'a' : n.a < n.b ? 'b' : 'empate';
        return sale === lado ? 'gana' : sale === 'empate' && !cerrado ? 'aire' : 'pierde'; // empatados: falta un gol
      } }];
    }
    const lado = apuesta.seleccion === p.a ? 'a' : apuesta.seleccion === p.b ? 'b' : null;
    return lado && cuenta[apuesta.mercado] ? [{ apuesta, situacion: eliminatoria(lado) }] : [];
  });
}
