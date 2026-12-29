// Partido en directo. NO decide nada: recibe un partido ya jugado por el motor y sus goles, y escribe
// la narración minuto a minuto. Con la misma semilla cuenta siempre lo mismo.
//   crearGuion(partido, goles, a, b, opciones) -> { eventos, tramos, duracion, posesion }
//   crearCampo(guion, a, b, opciones)          -> el mismo partido visto desde arriba (campo.js)
//   crearCamara(campo, parametros)            -> hacia dónde mira la cámara de televisión del 3D (camara.js)
//   crearResumen(guion, campo, a, b, opciones) -> solo las jugadas de remate, a velocidad real, para el 3D (resumen.js)
//   elegirAmbiente(semilla, pesos)            -> hora y tiempo del 3D, solo decorado (ambiente.js)
//   estiloRemate(evento, azar)                 -> cómo se remata en el 3D: falta, chilena, vaselina... (estilos.js)
//   figuraPartido(guion, partido, a, b, p)     -> el jugador del partido (figura.js)
//   estadoEn(guion, segundos)                  -> marcador, minuto, estadísticas y eventos vistos hasta ese momento
import { crearAzar } from '../motor/index.js';
import { FRASES } from './frases.js';

export { crearCampo, LARGO, ANCHO } from './campo.js';
export { crearCamara } from './camara.js';
export { crearResumen } from './resumen.js';
export { elegirAmbiente } from './ambiente.js';
export { ESTILOS, ROTULOS, estiloRemate } from './estilos.js';
export { figuraPartido } from './figura.js';

const otro = { a: 'b', b: 'a' };
const DEFENSAS = ['DFC', 'LD', 'LI', 'MCD'];
// Qué suma cada tipo de jugada en las estadísticas.
const SUMA = {
  fuerajuego: ['fueras'],
  gol: ['tiros', 'puerta'], parada: ['tiros', 'puerta'], fuera: ['tiros'], poste: ['tiros'], bloqueo: ['tiros'], corner: ['corners'],
};

function crearSorteo(azar) {
  const uno = (lista) => lista[Math.floor(azar() * lista.length)];
  const conPeso = (lista, peso) => {
    const total = lista.reduce((s, x) => s + peso(x), 0);
    if (!(total > 0)) return uno(lista);
    let x = azar() * total;
    return lista.find((y) => (x -= peso(y)) < 0) ?? lista.at(-1);
  };
  const sin = (lista, ...fuera) => { const r = lista.filter((x) => !fuera.includes(x)); return r.length ? r : lista; };
  return { uno, conPeso, sin };
}

// Una tanda lanzamiento a lanzamiento que acaba justo con el marcador que dio el motor.
function crearTanda({ a, b }, { acierto, rondas }, azar) {
  for (let intento = 0; intento < 20000; intento++) {
    const goles = { a: 0, b: 0 };
    const tiros = { a: 0, b: 0 };
    const lista = [];
    let lado = azar() < 0.5 ? 'a' : 'b';
    while (goles.a <= a && goles.b <= b) {
      const gol = azar() < acierto;
      tiros[lado]++;
      if (gol) goles[lado]++;
      lista.push({ lado, gol });
      const quedan = (x) => Math.max(0, rondas - tiros[x]);
      const decidida = tiros.a >= rondas && tiros.b >= rondas
        ? tiros.a === tiros.b && goles.a !== goles.b
        : goles.a > goles.b + quedan('b') || goles.b > goles.a + quedan('a');
      if (decidida) {
        if (goles.a === a && goles.b === b) return lista;
        break;
      }
      lado = otro[lado];
    }
  }
  // Tandas larguísimas: todos marcan hasta que falla el último de quien pierde.
  const gana = a > b ? 'a' : 'b';
  const total = Math.max(a, b);
  return Array.from({ length: total * 2 }, (_, i) => ({ lado: i % 2 ? otro[gana] : gana, gol: i < total * 2 - 1 }));
}

export function crearGuion(partido, goles, a, b, { semilla, parametros: p, pesos, penaltis, ida = null }) {
  const azar = crearAzar(`${semilla}|directo`);
  const { uno, conPeso, sin } = crearSorteo(azar);
  const equipos = { a, b };
  const nombres = a.nombreCorto === b.nombreCorto ? { a: a.nombre, b: b.nombre } : { a: a.nombreCorto, b: b.nombreCorto };
  const gente = Object.fromEntries(['a', 'b'].map((lado) => {
    const [portero, ...campo] = equipos[lado].titulares;
    const defensas = campo.filter((j) => DEFENSAS.includes(j.posicion));
    return [lado, { portero, campo, defensas: defensas.length ? defensas : campo }];
  }));

  // Cada frase se gasta antes de repetirse.
  const bolsas = {};
  let quien = null; // ids de los protagonistas de la última frase, para el campo
  function frase(tipo, lado, j, c = uno(sin(gente[lado].campo, j))) {
    if (!bolsas[tipo]?.length) bolsas[tipo] = [...FRASES[tipo]];
    const [texto] = bolsas[tipo].splice(Math.floor(azar() * bolsas[tipo].length), 1);
    const rival = gente[otro[lado]];
    const d = uno(rival.defensas);
    quien = { j: j?.id, c: c.id, d: d.id };
    const datos = { j: j?.nombre, c: c.nombre, p: rival.portero.nombre, d: d.nombre, e: nombres[lado], r: nombres[otro[lado]] };
    return texto.replace(/\{(\w)\}/g, (_, k) => datos[k]);
  }

  const eventos = [];
  const tramos = [];
  const marcador = { a: 0, b: 0 };
  const cuenta = () => `${nombres.a} ${marcador.a}-${marcador.b} ${nombres.b}`;
  const anotar = (s, minuto, tipo, texto, mas = {}) => eventos.push({ s, minuto, tipo, texto, lado: null, ...mas });
  const mejor = 1 / (1 + Math.exp(-p.pesoNota * (a.nota - b.nota))); // parte de las jugadas que son del equipo A

  function contexto(lado) {
    const [mios, suyos] = [marcador[lado], marcador[otro[lado]]];
    if (mios === suyos) return `Empata ${nombres[lado]}.`;
    if (mios < suyos) return `Recorta ${nombres[lado]}.`;
    if (mios === suyos + 1) return suyos ? `Se pone por delante ${nombres[lado]}.` : `Se adelanta ${nombres[lado]}.`;
    return `Amplía la ventaja ${nombres[lado]}.`;
  }

  function jugarTramo(nombre, desde, hasta, s0) {
    const fin = s0 + (hasta - desde) * p.segundosPorMinuto;
    tramos.push({ nombre, desde, hasta, s: s0, fin });
    for (let minuto = desde + 1; minuto <= hasta; minuto++) {
      const momento = (parte) => s0 + (minuto - 1 - desde + parte) * p.segundosPorMinuto;
      const suyos = goles.filter((g) => g.minuto === minuto);
      suyos.forEach((g, i) => {
        const j = equipos[g.lado].titulares.find((x) => x.id === g.id);
        const c = uno(sin(gente[g.lado].campo, j));
        const parte = suyos.length > 1 ? 0.5 + (0.48 * i) / suyos.length : 0.75;
        if (!i && azar() < p.probAviso) anotar(momento(0.02), minuto, 'aviso', frase('aviso', g.lado, null, c), { lado: g.lado, quien });
        marcador[g.lado]++;
        anotar(momento(parte), minuto, 'gol', `${frase('gol', g.lado, j, c)} ${contexto(g.lado)}`, { lado: g.lado, id: g.id, a: marcador.a, b: marcador.b, quien });
      });
      if (suyos.length || minuto === desde + 1 || azar() >= p.ritmo) continue;
      const tipo = conPeso(Object.keys(p.jugadas), (k) => p.jugadas[k]);
      const lado = azar() < mejor ? 'a' : 'b';
      const { campo, defensas } = gente[lado];
      const remata = Boolean(SUMA[tipo]?.includes('tiros'));
      const j = remata ? conPeso(campo, (x) => pesos[x.posicion] ?? 0) : uno(tipo === 'robo' ? defensas : campo);
      const c = uno(sin(campo, j));
      if (remata && azar() < p.probAviso) anotar(momento(0.02), minuto, 'aviso', frase('aviso', lado, null, c), { lado, quien });
      anotar(momento(0.75), minuto, tipo, frase(tipo, lado, j, c), { lado, quien });
    }
    return fin;
  }

  anotar(0, 1, 'silbato', `Rueda el balón. ${uno(['Todo listo para un gran partido.', 'Noventa minutos por delante.', 'Ya están los veintidós en el campo.', 'Empieza el espectáculo.'])}`);
  if (ida) anotar(1, 1, 'silbato', `Partido de vuelta. En la ida: ${nombres.b} ${ida.golesA}-${ida.golesB} ${nombres.a}.`);
  let s = jugarTramo('Primera parte', 0, 45, 0);
  anotar(s, 45, 'silbato', `Descanso. ${cuenta()}.`);
  tramos.push({ nombre: 'Descanso', desde: 45, hasta: 45, s, fin: s + p.descanso });
  s += p.descanso;
  anotar(s, 46, 'silbato', 'Arranca la segunda parte.');
  s = jugarTramo('Segunda parte', 45, 90, s);
  anotar(s, 90, 'silbato', `Final de los noventa minutos. ${cuenta()}.`);

  if (partido.prorroga) {
    tramos.push({ nombre: 'Fin del partido', desde: 90, hasta: 90, s, fin: s + p.descanso });
    s += p.descanso;
    anotar(s, 91, 'silbato', 'Todo igualado: hay prórroga, treinta minutos más.');
    s = jugarTramo('Prórroga', 90, 120, s);
    anotar(s, 120, 'silbato', `Final de la prórroga. ${cuenta()}.`);
  }
  if (partido.penaltis) {
    const inicio = s;
    s += p.descanso;
    anotar(s, 120, 'silbato', 'El partido se decide en los penaltis.');
    const tanda = crearTanda(partido.penaltis, penaltis, azar);
    const van = { a: 0, b: 0 };
    // Tiran primero los que más gol tienen; el portero, el último.
    const orden = Object.fromEntries(['a', 'b'].map((l) => [l, [...gente[l].campo].sort((x, y) => (pesos[y.posicion] ?? 0) * y.nota - (pesos[x.posicion] ?? 0) * x.nota).concat(gente[l].portero)]));
    const tiros = { a: 0, b: 0 };
    for (const { lado, gol } of tanda) {
      s += p.penalti;
      const j = orden[lado][tiros[lado]++ % orden[lado].length];
      if (gol) van[lado]++;
      anotar(s, 120, gol ? 'penaltiGol' : 'penaltiFallo', frase(gol ? 'penaltiGol' : 'penaltiFallo', lado, j), { lado, penaltis: { ...van }, quien });
    }
    s += p.penalti;
    tramos.push({ nombre: 'Penaltis', desde: 120, hasta: 120, s: inicio, fin: s });
  }
  const pasa = partido.ganador && (ida || partido.prorroga) ? `Pasa ${nombres[partido.ganador]}.` : partido.ganador ? `Gana ${nombres[partido.ganador]}.` : 'Termina en empate.';
  anotar(s + 0.5, partido.prorroga ? 120 : 90, 'final', `¡Se acabó! ${cuenta()}${partido.penaltis ? ` (${partido.penaltis.a}-${partido.penaltis.b} en los penaltis)` : ''}. ${pasa}`);

  // Amarillas y fueras de juego: solo ambiente, con su propio azar. Nadie ve dos amarillas: no hay expulsados.
  const aparte = crearAzar(`${semilla}|tarjetas`);
  const conTarjeta = new Set();
  const nombre = (lado, id) => equipos[lado].titulares.find((j) => j.id === id)?.nombre;
  for (const e of eventos) {
    if (!['falta', 'dominio'].includes(e.tipo)) continue;
    const toca = aparte() < p.ambiente[e.tipo === 'falta' ? 'amarilla' : 'fuerajuego'];
    const rival = otro[e.lado];
    if (!toca || (e.tipo === 'falta' && conTarjeta.has(rival + e.quien.d))) continue;
    const datos = { j: nombre(e.lado, e.quien.j), c: nombre(e.lado, e.quien.c), d: nombre(rival, e.quien.d), e: nombres[e.lado], r: nombres[rival] };
    const lista = FRASES[e.tipo === 'falta' ? 'amarilla' : 'fuerajuego'];
    const texto = lista[Math.floor(aparte() * lista.length)].replace(/\{(\w)\}/g, (_, k) => datos[k]);
    if (e.tipo === 'falta') {
      conTarjeta.add(rival + e.quien.d);
      Object.assign(e, { amarilla: { lado: rival, id: e.quien.d }, texto: `${e.texto} ${texto}` });
    } else Object.assign(e, { tipo: 'fuerajuego', texto });
  }

  const base = 50 + (mejor - 0.5) * p.posesionMaxima + (azar() - 0.5) * 12;
  return { eventos, tramos, duracion: s + 0.5, posesion: { final: base, inicio: (azar() - 0.5) * 16 } };
}

export function estadoEn(guion, segundos) {
  const s = Math.max(0, Math.min(segundos, guion.duracion));
  const eventos = guion.eventos.filter((e) => e.s <= s);
  const tramo = guion.tramos.findLast?.((t) => t.s <= s) ?? [...guion.tramos].reverse().find((t) => t.s <= s);
  const parte = tramo.fin > tramo.s ? Math.min(1, (s - tramo.s) / (tramo.fin - tramo.s)) : 1;
  const minuto = Math.min(tramo.hasta, Math.floor(tramo.desde + parte * (tramo.hasta - tramo.desde)) + 1);
  const nuevo = () => ({ goles: 0, tiros: 0, puerta: 0, corners: 0, faltas: 0, amarillas: 0, fueras: 0 });
  const datos = { a: nuevo(), b: nuevo() };
  let penaltis = null;
  for (const e of eventos) {
    if (e.tipo === 'gol') datos[e.lado].goles++;
    if (e.tipo === 'falta') datos[otro[e.lado]].faltas++; // la falta la hace el rival de quien la recibe
    if (e.amarilla) datos[e.amarilla.lado].amarillas++;
    for (const k of SUMA[e.tipo] ?? []) datos[e.lado][k]++;
    if (e.penaltis) penaltis = e.penaltis;
  }
  const { final, inicio } = guion.posesion;
  const posesion = Math.round(final + (inicio * 10) / (minuto + 10));
  datos.a.posesion = posesion;
  datos.b.posesion = 100 - posesion;
  return { eventos, minuto, tramo: tramo.nombre, parado: tramo.desde === tramo.hasta, datos, penaltis, terminado: segundos >= guion.duracion };
}
