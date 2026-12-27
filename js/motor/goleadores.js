// Reparte los goles de un partido ya jugado entre los titulares.
// Usa su propio azar: no altera ni el resultado ni el marcador de una semilla.
import { crearAzar } from './aleatorio.js';

// Lista de titulares con opción de marcar, según su puesto y su nota.
function candidatos(equipo, p) {
  const lista = equipo.titulares
    .map((jugador) => ({ jugador, peso: (p.pesoPosicion[jugador.posicion] ?? 0) * Math.exp(p.pesoNota * (jugador.nota - 8)) }))
    .filter((c) => c.peso > 0);
  lista.total = lista.reduce((s, c) => s + c.peso, 0);
  return lista;
}

function sortear(lista, azar) {
  let x = azar() * lista.total;
  for (const c of lista) {
    x -= c.peso;
    if (x < 0) return c.jugador;
  }
  return lista.at(-1).jugador;
}

// Devuelve los goles ordenados: [{ lado: 'a' | 'b', id, minuto }]. Los de los penaltis no cuentan.
export function goleadoresPartido(partido, a, b, { semilla, parametros }) {
  const azar = crearAzar(`${semilla}|goleadores`);
  const listas = { a: candidatos(a, parametros), b: candidatos(b, parametros) };
  const goles = [];
  const anotar = (lado, cuantos, desde, duracion) => {
    for (let i = 0; i < cuantos; i++) {
      goles.push({ lado, id: sortear(listas[lado], azar).id, minuto: desde + Math.floor(azar() * duracion) });
    }
  };
  anotar('a', partido.golesA, 1, 90);
  anotar('b', partido.golesB, 1, 90);
  if (partido.prorroga) {
    anotar('a', partido.prorroga.a, 91, 30);
    anotar('b', partido.prorroga.b, 91, 30);
  }
  return goles.sort((x, y) => x.minuto - y.minuto);
}

// Máximos goleadores de una simulación larga.
export function goleadoresSimulacion({ totalGolesA, totalGolesB, veces }, a, b, { semilla, parametros, cuantos }) {
  const azar = crearAzar(`${semilla}|goleadores`);
  const tabla = [];
  for (const [lado, equipo, total] of [['a', a, totalGolesA], ['b', b, totalGolesB]]) {
    const lista = candidatos(equipo, parametros);
    const cuenta = new Map();
    for (let i = 0; i < total; i++) {
      const { id } = sortear(lista, azar);
      cuenta.set(id, (cuenta.get(id) ?? 0) + 1);
    }
    for (const [id, goles] of cuenta) tabla.push({ lado, id, goles, media: goles / veces });
  }
  return tabla.sort((x, y) => y.goles - x.goles).slice(0, cuantos);
}
