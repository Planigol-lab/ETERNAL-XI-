// Escenas cortas del visor 3D que no son remates: la salida al campo, una falta con amarilla y un fuera de juego.
// Igual que todo lo demás, solo recrean: quién hace qué viene del guion, y las amarillas y los fueras de juego son ambiente.
//   crearSalida(dura)                              -> { escena(s), rastro(s) }
//   montarIncidencia(jug, { equipos, semilla })    -> { escena(s), rastro(s), corte, foco }
// corte: segundo en el que se pasa al plano de cerca; foco: a quién enseña { x, y } (ya girado a la vista).
// Los jueces de línea van en `liniers`: [el de la banda de enfrente, el de la banda de la cámara].
import { crearAzar } from '../motor/index.js';
import { FORMACIONES } from '../datos/formaciones.js';
import { ANCHO, LARGO } from './campo.js';

const MEDIO = ANCHO / 2;
const otro = { a: 'b', b: 'a' };
const limitar = (v, min, max) => Math.max(min, Math.min(max, v));
const mezclar = (x, y, p) => x + (y - x) * p;
const lejos = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
export const DURA = { amarilla: 5.2, fuerajuego: 5 };
export const MOMENTO = { amarilla: 1.4, fuerajuego: 2.8 }; // cuándo ocurre: ahí lo cuenta la narración
const nada = { gol: null, desdeGol: 0, celebra: null, aviso: null, camara: 0, tanda: null, estilo: null, cartelAbajo: false };

// Camino por puntos [segundo, x, y], redondeando las esquinas para que nadie arranque ni gire de golpe.
function camino(...puntos) {
  const recto = (s) => {
    const k = puntos.findIndex((q) => s < q[0]);
    if (k === 0) return puntos[0].slice(1);
    if (k < 0) return puntos.at(-1).slice(1);
    const [q, w] = [puntos[k - 1], puntos[k]];
    const u = (s - q[0]) / (w[0] - q[0]);
    return [mezclar(q[1], w[1], u), mezclar(q[2], w[2], u)];
  };
  return (s) => {
    let [x, y] = [0, 0];
    for (let k = -4; k <= 4; k++) { const q = recto(s + k * 0.07); x += q[0] / 9; y += q[1] / 9; }
    return { x, y };
  };
}

// Los dos equipos salen del túnel en fila, detrás del árbitro, que lleva el balón.
export function crearSalida(dura) {
  const paso = 2.3;
  const cabeza = (s) => -6 + paso * s;
  const fila = (s, x) => Array.from({ length: 11 }, (_, i) => ({ x: x + Math.sin(i * 2.1) * 0.12, y: cabeza(s) - i * 1.95 }));
  const arbitro = (s) => ({ x: LARGO / 2, y: cabeza(s) + 5 });
  const SALUDAN = [[2, 1.1], [5, 2], [8, 3.1]]; // quién levanta los brazos a la grada y cuándo
  return {
    escena(s) {
      const juez = arbitro(s);
      const gestos = [];
      for (const [n, lado] of ['a', 'b'].entries()) for (const [i, t0] of SALUDAN) { const t = s - t0 - n * 0.5; if (t > 0 && t < 1.8) gestos.push({ lado, i: i + n, tipo: 'saluda', t }); }
      return {
        ...nada, cambiados: false, dueno: null, gestos,
        a: fila(s, LARGO / 2 - 2.3), b: fila(s, LARGO / 2 + 2.3),
        arbitro: { ...juez, pita: false, gesto: { tipo: 'lleva', t: s + 1 } },
        liniers: [-1.75, 1.75].map((x) => ({ x: juez.x + x, y: juez.y - 0.5 })),
        balon: { x: juez.x, y: juez.y + 0.72, alto: 0.23 },
        saliendo: limitar(s / 0.5, 0, 1) * limitar((dura - s) / 0.4, 0, 1),
      };
    },
    rastro: (s) => arbitro(s),
  };
}

export function montarIncidencia(jug, { equipos, semilla }) {
  const { evento: e } = jug;
  const azar = crearAzar(`${semilla}|incidencia|${e.s.toFixed(2)}`);
  const entre = (min, max) => min + azar() * (max - min);
  const [at, de] = [e.lado, otro[e.lado]];
  const gente = { at: FORMACIONES[equipos[at].formacion], de: FORMACIONES[equipos[de].formacion] };
  const quien = (lado, id, reserva) => { const i = equipos[lado].titulares.findIndex((x) => x.id === id); return i > 0 ? i : reserva; };
  const j = quien(at, e.quien.j, 9);
  let c = quien(at, e.quien.c, 7);
  if (c === j) c = j === 7 ? 6 : 7;
  const d = quien(de, e.quien.d, 2);
  // Todo se piensa atacando hacia la derecha y se gira al enseñarlo, como en resumen.js.
  const gira = (at === 'b') !== jug.cambiados;
  const ver = (q) => (gira ? { ...q, x: LARGO - q.x, y: ANCHO - q.y } : q);
  const cerca = gira ? -1 : 1; // hacia qué banda está la cámara
  const amarilla = e.tipo === 'falta';

  // El resto, cada uno en su puesto y sin estorbar: `libres` son los puntos por donde pasa la acción.
  function repartir(balon, linea, actores, libres) {
    const sitios = [];
    for (const [equipo, base] of [['at', 0], ['de', 11]]) gente[equipo].forEach(([, px, py], i) => {
      const fondo = (71 - py) / 60;
      const lado = ((px / 100) * ANCHO - MEDIO) * (equipo === 'at' ? 0.9 : -0.7);
      const x = equipo === 'at' ? Math.min(limitar(balon.x - 25 + fondo * 38, 22, 96), linea - 2) : linea - fondo * 26;
      sitios[base + i] = i ? { x, y: limitar(MEDIO + lado + (balon.y - MEDIO) * 0.25, 4, 64) } : { x: equipo === 'at' ? 14 : LARGO - 4, y: MEDIO };
    });
    const mueve = (i) => i !== 0 && i !== 11 && !actores.includes(i);
    for (let vez = 0; vez < 40; vez++) for (let i = 1; i < 22; i++) {
      if (!mueve(i)) continue;
      const q = sitios[i];
      const estorban = [...libres, ...sitios.filter((_, k) => k !== i && !actores.includes(k))];
      for (const o of estorban) {
        const [dx, dy] = [q.x - o.x, q.y - o.y];
        const l = Math.hypot(dx, dy) || 0.01;
        if (l >= 3.4) continue;
        q.y = limitar(q.y + ((dy || 0.1) / l) * (3.4 - l) * 0.5, 3, 65);
        if (i < 11 || amarilla) q.x += (dx / l) * (3.4 - l) * 0.4;
      }
      if (i < 11) q.x = Math.min(q.x, linea - 2);
    }
    return sitios;
  }
  const tramo = (p, q, n = 8) => Array.from({ length: n + 1 }, (_, k) => ({ x: mezclar(p.x, q.x, k / n), y: mezclar(p.y, q.y, k / n) }));
  const respira = (q, i, s) => ({ x: q.x + Math.sin(s * 0.7 + i) * 0.25, y: q.y + Math.cos(s * 0.6 + i * 1.7) * 0.35 });
  const mirar = (g, desde, a) => { const [p, q] = [ver(desde), ver(a)]; return { ...g, miraX: q.x - p.x, miraZ: q.y - p.y }; };

  function armar({ sitios, actores, balon, gestos, juez, gestoJuez, bandera, aviso, linea, corte, foco }) {
    const donde = (i, s) => (actores[i] ? actores[i](s) : respira(sitios[i], i, s));
    return {
      corte, foco: ver(foco),
      rastro: (s) => { const { x, y } = ver(balon(s)); return { x, y }; },
      escena(s) {
        const lista = gestos(s, donde).map(([i, tipo, t, mira]) => { const g = { lado: i < 11 ? at : de, i: i % 11, tipo, t }; return mira ? mirar(g, donde(i, s), mira) : g; });
        const { h, dueno, ...q } = balon(s);
        const p = juez(s);
        const gj = gestoJuez?.(s);
        const b = bandera?.(s);
        // Lleva la bandera quien está en la banda hacia la que se ataca: enfrente si es a la derecha.
        const alza = b && { ...ver({ x: b.x, y: gira ? ANCHO + 1.2 : 0 }), gesto: b.t > 0 ? { tipo: 'bandera', t: b.t, miraX: 0, miraZ: gira ? -1 : 1 } : null };
        if (alza) alza.y = gira ? ANCHO + 1.2 : -1.2;
        const texto = aviso(s);
        return {
          ...nada, cambiados: jug.cambiados, gestos: lista,
          [at]: gente.at.map((_, i) => ver(donde(i, s))), [de]: gente.de.map((_, i) => ver(donde(11 + i, s))),
          arbitro: { ...ver(p), pita: s > MOMENTO[jug.tipo] && s < MOMENTO[jug.tipo] + 0.9, gesto: gj ? mirar({ tipo: gj.tipo, t: gj.t }, p, gj.mira) : null },
          liniers: b ? (gira ? [null, alza] : [alza, null]) : undefined,
          balon: { ...ver(q), alto: (h ?? 0) / 5 },
          dueno: dueno === undefined ? null : { lado: at, i: dueno },
          aviso: texto ? { lado: null, abajo: false, ...texto } : null,
          lineaFuera: linea && s > linea.desde ? ver({ x: linea.x, y: 0 }).x : null,
        };
      },
    };
  }

  if (amarilla) {
    const y = entre(22, 46);
    const F = { x: entre(52, 60), y };
    const en = (dx, dy) => ({ x: F.x + dx, y: F.y + dy * cerca });
    const G = MOMENTO.amarilla;
    const [final, juezFin] = [en(0.2, -2.6), en(-3.4, -2.2)];
    const cae = en(3.4, 1.6);
    const punto = (s, q) => [s, q.x, q.y];
    const actores = {
      [j]: camino(punto(0, en(-10, 0.6)), punto(G, en(0, 0)), punto(G + 0.6, cae)),
      [11 + d]: camino(punto(0, en(3, -8.5)), punto(G - 0.05, en(1, -1.3)), punto(G + 0.55, en(1.6, -0.6)), punto(G + 1.1, en(1.6, -0.8)), punto(G + 1.75, final)),
    };
    const juez = camino(punto(0, en(-13, -8)), punto(1.6, en(-9, -5.5)), punto(2.9, juezFin));
    const sale = en(8.5, -5);
    const libres = [...tramo(en(-10, 0.6), cae), ...tramo(en(3, -8.5), en(1, -1)), ...tramo(en(-13, -8), juezFin), ...tramo(F, sale), ...tramo(final, en(-1.5, 10), 6)];
    const sitios = repartir(F, F.x + 15, [j, 11 + d], libres);
    return armar({
      sitios, actores, juez, corte: 2.55, foco: { x: (final.x + juezFin.x) / 2, y: (final.y + juezFin.y) / 2 },
      balon: (s) => {
        const pie = actores[j](Math.min(s, G));
        if (s <= G) return { x: pie.x + 0.95, y: pie.y, dueno: j };
        const u = 1 - (1 - limitar((s - G) / 1.7, 0, 1)) ** 2;
        return { x: mezclar(pie.x + 0.95, sale.x, u), y: mezclar(pie.y, sale.y, u) };
      },
      gestos: (s, donde) => [
        s > G - 0.2 && s < G + 1.6 && [11 + d, 'barre', s - G + 0.2, s < G + 0.7 ? en(0, 8) : null],
        s > G + 0.08 && s < G + 1.9 && [j, 'suelo', s - G - 0.08, s < G + 0.7 ? en(12, 1) : null],
        s > 3.15 && [11 + d, 'protesta', s - 3.15, donde ? juezFin : null],
      ].filter(Boolean),
      gestoJuez: (s) => (s > 2.95 ? { tipo: 'tarjeta', t: s - 2.95, mira: final } : null),
      aviso: (s) => (s > 3.1 ? { texto: `Amarilla para ${equipos[de].titulares[d].nombre}`, tarjeta: true } : s > G ? { texto: 'Falta' } : null),
    });
  }

  // Fuera de juego: cuando sale el pase, quien lo espera ya está por delante de toda la defensa.
  const linea0 = entre(72, 77);
  const [T0, T1] = [1.1, MOMENTO.fuerajuego];
  const y = entre(20, 48);
  const pasa = { x: linea0 - 14, y: limitar(y + (y < MEDIO ? 1 : -1) * entre(3, 8), 8, 60) };
  const libres = [...tramo(pasa, { x: linea0 + 11, y }, 12), ...tramo({ x: linea0 - 4, y }, { x: linea0 + 4, y }, 6), ...tramo({ x: pasa.x - 6, y: pasa.y }, pasa, 3)];
  const sitios = repartir(pasa, linea0, [j, c], libres);
  const linea = Math.max(...sitios.slice(12).map((q) => q.x)) + 0.35;
  const actores = {
    [j]: camino([0, linea - 0.6, y - 0.6], [T0, linea + 2.2, y], [T1, linea + 11, y], [T1 + 0.9, linea + 13, y]),
    [c]: camino([0, pasa.x - 4.5, pasa.y], [T0, pasa.x, pasa.y], [T0 + 0.6, pasa.x + 1.2, pasa.y]),
  };
  const pie = (i, s) => { const q = actores[i](s); return { x: q.x + 0.95, y: q.y }; };
  const reclaman = sitios.map((q, i) => ({ i, d: i > 11 ? lejos(q, { x: linea, y }) : 99 })).sort((p, q) => p.d - q.d).slice(0, 3).map((q) => q.i);
  return armar({
    sitios, actores, corte: T1 + 0.75, foco: { x: linea, y: gira ? ANCHO + 1.2 : 0 }, linea: { x: linea, desde: T0 },
    juez: camino([0, pasa.x - 11, pasa.y + (y < MEDIO ? 9 : -9)], [3, pasa.x - 3, pasa.y + (y < MEDIO ? 9 : -9)]),
    bandera: (s) => ({ x: linea, t: s - T0 - 0.75 }),
    balon: (s) => {
      if (s <= T0) return { ...pie(c, s), dueno: c };
      if (s >= T1) return { ...pie(j, s), dueno: j };
      const [q, w] = [pie(c, T0), pie(j, T1)];
      const u = (s - T0) / (T1 - T0);
      return { x: mezclar(q.x, w.x, u), y: mezclar(q.y, w.y, u), h: 4 * u * (1 - u) * 1.4 };
    },
    gestos: (s) => [
      s > T0 - 0.35 && s < T0 + 0.5 && [c, 'chuta', s - T0 + 0.35, { x: linea + 11, y }],
      ...reclaman.map((i, n) => s > T0 + 0.35 + n * 0.15 && [i, 'reclama', s - T0 - 0.35 - n * 0.15]),
      s > T1 + 0.45 && [j, 'lamento', s - T1 - 0.45],
    ].filter(Boolean).map((g) => (g[1] === 'chuta' ? g : g.slice(0, 3))),
    aviso: (s) => (s > T1 ? { texto: 'Fuera de juego' } : null),
  });
}
