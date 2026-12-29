import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../js/config.js';
import { prepararEquipo } from '../js/datos/equipos.js';
import { crearAlmacen } from '../js/guardado/almacen.js';
import { crearAzar, crearMotor, goleadoresPartido } from '../js/motor/index.js';
import { apuntarCara, apuntarTorneo, calcularRanking, claveDirecto, construirRanking, goleadoresRanking, mediasRanking, novedades, ordenarEquipos, porterosRanking, rankingVacio, rivalidad, rivalidades } from '../js/ranking/index.js';
import { calcular, configInicial, crearTorneo, estadisticasTorneo, jugarJornada, jugarPartido, jugarTodo } from '../js/torneos/index.js';
import { leerTodos } from '../herramientas/leer-datos.js';

const equipos = leerTodos().map((e) => prepararEquipo(e));
const porId = (id) => equipos.find((e) => e.id === id);
const motor = crearMotor(CONFIG.motor);
const torneo = (id, cambios, lista = equipos.slice(0, 8)) => crearTorneo({ id, nombre: id, creado: '2026-01-05T10:00:00.000Z', semilla: id, config: { ...configInicial(), ...cambios }, equipos: lista, configMotor: CONFIG.motor });
const cara = (a, b, semilla, fecha = '2026-01-02T10:00:00.000Z', eliminatoria = false) => {
  const p = motor.jugar(a, b, { azar: crearAzar(semilla), campo: 'neutral', eliminatoria });
  return [{ fecha, a: a.id, b: b.id, golesA: p.golesA, golesB: p.golesB, prorroga: p.prorroga, penaltis: p.penaltis, campo: 'neutral', semilla }, a, b, goleadoresPartido(p, a, b, { semilla, parametros: CONFIG.motor.goleadores })];
};

test('el ranking de un torneo cuadra con su tabla y sus goleadores, jugado de golpe o partido a partido', () => {
  const t = torneo('liga', { formato: 'liga' });
  const fin = jugarTodo(t);
  const estado = calcular(fin);
  const deGolpe = apuntarTorneo(rankingVacio(), fin, estado);
  let [paso, r] = [t, rankingVacio()];
  while (!calcular(paso).terminado) {
    const e = calcular(paso);
    const nuevo = jugarPartido(paso, e.jornadas[e.actual].partidos.find((p) => !p.resultado).id);
    r = apuntarTorneo(r, nuevo, calcular(nuevo), { antes: paso.resultados });
    paso = nuevo;
  }
  assert.deepEqual(r, deGolpe);
  assert.equal(apuntarTorneo(r, fin, estado), r); // repetirlo no suma nada
  const c = calcularRanking(r);
  for (const f of estado.grupos[0].tabla) {
    const e = c.equipos.find((x) => x.id === f.id);
    assert.deepEqual([e.pj, e.victorias, e.empates, e.derrotas, e.goles, e.encajados], [f.pj, f.victorias, f.empates, f.derrotas, f.goles, f.encajados]);
    assert.equal(e.titulos, f.id === estado.podio.campeon ? 1 : 0);
  }
  const s = estadisticasTorneo(fin, estado);
  assert.equal(c.goles, s.goles);
  const suma = new Map();
  for (const g of s.goleadores) suma.set(g.id, (suma.get(g.id) ?? 0) + g.goles);
  assert.deepEqual(new Map(goleadoresRanking(c.jugadores).map((j) => [j.clave, j.goles])), new Map([...suma].sort((x, y) => y[1] - x[1])));
  assert.ok(Math.abs(c.equipos.reduce((x, e) => x + e.puntos - (CONFIG.ranking.puntosBase + (e.nota - CONFIG.ranking.notaBase) * CONFIG.ranking.puntosPorNota), 0)) < 1e-6);
});

test('repetir un cara a cara con la misma semilla no cuenta, ni cambiando el orden de los equipos', () => {
  const [a, b] = equipos;
  const r = apuntarCara(rankingVacio(), ...cara(a, b, 'x'));
  assert.equal(apuntarCara(r, ...cara(a, b, 'x')), r);
  assert.equal(apuntarCara(r, ...cara(b, a, 'x')), r);
  assert.equal(calcularRanking(apuntarCara(r, ...cara(a, b, 'y'))).partidos, 2);
  assert.equal(calcularRanking(apuntarCara(r, ...cara(a, equipos[2], 'x'))).partidos, 2);
});

test('la prórroga cuenta y los penaltis son empate', () => {
  const [a, b] = equipos;
  let vistos = 0;
  for (let i = 0; i < 300; i++) {
    const partido = cara(a, b, `e${i}`, undefined, true);
    const [p] = partido;
    if (!p.prorroga) continue;
    vistos++;
    const e = calcularRanking(apuntarCara(rankingVacio(), ...partido)).equipos.find((x) => x.id === a.id);
    assert.equal(e.goles, p.golesA + p.prorroga.a);
    assert.equal(e.empates, p.penaltis ? 1 : 0);
  }
  assert.ok(vistos > 20);
});

test('un jugador suma los goles de todos sus equipos; los creados en el editor no se mezclan', () => {
  const messi = equipos.filter((e) => e.titulares.some((j) => j.id === 'lionel-messi' || j.nombre === 'Lionel Messi'));
  assert.ok(messi.length > 1);
  let r = rankingVacio();
  let goles = 0;
  for (const e of messi) for (let i = 0; i < 20; i++) {
    const partido = cara(e, porId('grecia-2004') ?? equipos.at(-1), `m${e.id}${i}`);
    const id = e.titulares.find((j) => j.nombre === 'Lionel Messi').id;
    goles += partido[3].filter((g) => g.id === id).length;
    r = apuntarCara(r, ...partido);
  }
  const suyos = calcularRanking(r).jugadores.filter((j) => j.nombre === 'Lionel Messi');
  assert.equal(suyos.length, 1);
  assert.deepEqual([suyos[0].goles, suyos[0].pj, suyos[0].equipos.size], [goles, messi.length * 20, messi.length]);
  const propio = (id) => ({ ...equipos[0], id, titulares: equipos[0].titulares.map((j, i) => ({ ...j, id: `propio-jugador-${i + 1}` })) });
  assert.equal(calcularRanking(apuntarCara(rankingVacio(), ...cara(propio('uno'), propio('dos'), 's'))).jugadores.length, 22);
});

test('se llena con lo que ya había guardado, por fecha y sin fallar por un torneo dañado', () => {
  const t = jugarJornada(torneo('copa', { formato: 'copa' }));
  const [h1] = cara(equipos[0], equipos[1], 'viejo');
  const [h2] = cara(equipos[2], equipos[3], 'nuevo', '2026-02-01T10:00:00.000Z');
  const r = construirRanking({ torneos: [{ id: 'roto', creado: 'x' }, t], historial: [h2, h1, { ...h1, a: 'borrado', semilla: 'z' }] }, equipos, CONFIG.motor);
  const dias = r.partidos.split(';').filter(Boolean).map((p) => parseInt(p.split(',')[5], 36));
  assert.equal(dias.length, 6);
  assert.deepEqual(dias, [...dias].sort((x, y) => x - y));
  assert.equal(r.titulos.length, 0);
});

test('un partido en directo no se cuenta, ni su título, hasta que se acaba de ver', () => {
  const t = torneo('final', { formato: 'copa' }, equipos.slice(0, 2));
  const [p] = calcular(t).jornadas[0].partidos;
  const fin = jugarPartido(t, p.id);
  const r = apuntarTorneo(rankingVacio(), fin, calcular(fin));
  assert.equal(calcularRanking(r, claveDirecto({ torneo: 'final', partido: p.id, corona: true })).partidos, 0);
  assert.equal(calcularRanking(r).equipos.reduce((s, e) => s + e.titulos, 0), 1);
  const suelto = apuntarCara(r, ...cara(equipos[4], equipos[5], 'd'));
  assert.equal(calcularRanking(suelto, claveDirecto({ a: equipos[4].id, b: equipos[5].id, semilla: 'd' })).partidos, 1);
  assert.equal(calcularRanking(suelto, claveDirecto(null)).partidos, 2);
});

test('pide un mínimo de partidos en porcentaje y porteros', () => {
  let r = apuntarTorneo(rankingVacio(), jugarTodo(torneo('l', { formato: 'liga' })), calcular(jugarTodo(torneo('l', { formato: 'liga' }))));
  let i = 0; // uno que gana su único partido
  let partido;
  do partido = cara(equipos[20], equipos[21], `u${i++}`); while (partido[0].golesA <= partido[0].golesB);
  r = apuntarCara(r, ...partido);
  const c = calcularRanking(r);
  assert.ok(ordenarEquipos(c.equipos, 'porcentaje').findIndex((e) => e.id === equipos[20].id) >= 8);
  const medias = mediasRanking(c.jugadores);
  const poco = medias.findIndex((j) => j.pj < CONFIG.ranking.minimoPartidos);
  assert.ok(poco > 0 && medias.slice(poco).every((j) => j.pj < CONFIG.ranking.minimoPartidos));
  for (let k = 1; k < poco; k++) assert.ok(medias[k - 1].goles / medias[k - 1].pj >= medias[k].goles / medias[k].pj);
  assert.ok(porterosRanking(c.jugadores).every((j) => j.porteria >= CONFIG.ranking.minimoPartidos));
});

test('miles de partidos ocupan poco, se calculan rápido y sobreviven a la copia de seguridad', () => {
  const t = jugarTodo(torneo('grande', { formato: 'liga', vueltasLiga: 2 }, equipos.slice(0, 64)));
  const r = apuntarTorneo(rankingVacio(), t, calcular(t));
  const c = calcularRanking(r);
  assert.equal(c.partidos, 64 * 63);
  assert.ok(r.partidos.length / c.partidos < 30, `${r.partidos.length / c.partidos} letras por partido`);
  assert.ok(JSON.stringify({ ...r, partidos: '' }).length < 60000);
  const m = new Map();
  const a = crearAlmacen({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) });
  a.guardar({ ranking: r });
  assert.deepEqual(a.leerCopia(a.exportar()).datos.ranking, r);
  for (const malo of [{}, { ...r, partidos: 'zzz,0,,,,0,1;' }, { ...r, partidos: 'hola;' }, { ...r, onces: [[0]] }, { ...r, titulos: [['x', 9999, '']] }]) {
    a.guardar({ ranking: malo });
    assert.throws(() => a.leerCopia(a.exportar()));
  }
});

test('los récords son los de verdad y solo cambian al superarlos', () => {
  const t = jugarTodo(torneo('rec', { formato: 'liga', vueltasLiga: 2 }));
  const estado = calcular(t);
  const r = apuntarTorneo(rankingVacio(), t, estado);
  const c = calcularRanking(r);
  const partidos = estado.jornadas.flatMap((j) => j.partidos);
  const nota = (id) => t.equipos.find((e) => e.id === id).nota;
  assert.equal(c.records.goles.valor, Math.max(...partidos.map((p) => p.resultado.golesA + p.resultado.golesB)));
  assert.equal(Math.floor(c.records.goleada.valor), Math.max(...partidos.map((p) => Math.abs(p.resultado.golesA - p.resultado.golesB))));
  assert.equal(c.records.sorpresa.valor, Math.max(...partidos.map(({ a, b, resultado: { golesA, golesB } }) => (golesA === golesB ? 0 : golesA > golesB ? nota(b) - nota(a) : nota(a) - nota(b)))));
  let racha = 0;
  for (const { id } of t.equipos) {
    let van = 0;
    for (const p of partidos) if (p.a === id || p.b === id) {
      const [mios, suyos] = p.a === id ? [p.resultado.golesA, p.resultado.golesB] : [p.resultado.golesB, p.resultado.golesA];
      van = mios < suyos ? 0 : van + 1;
      racha = Math.max(racha, van);
    }
  }
  assert.equal(c.records.racha.valor, racha);
  assert.ok(c.records.jugador.valor >= 2 && c.jugadores.some((j) => j.clave === c.records.jugador.jugador));
  assert.deepEqual(novedades(c, c, []).records, []);
});

test('las novedades dicen el récord superado y el puesto; al principio no todo es récord', () => {
  let r = rankingVacio();
  let antes = calcularRanking(r);
  let avisos = 0;
  for (let i = 0; i < 120; i++) {
    const [a, b] = [equipos[i % 7], equipos[7 + (i % 5)]];
    r = apuntarCara(r, ...cara(a, b, `n${i}`));
    const ahora = calcularRanking(r);
    const n = novedades(antes, ahora, [a.id, b.id]);
    if (i < CONFIG.ranking.minimoRecords) assert.deepEqual(n.records, []);
    for (const k of n.records) { avisos++; assert.ok(ahora.records[k].valor > (antes.records[k]?.valor ?? 0)); }
    const lista = ordenarEquipos(ahora.equipos, 'porcentaje');
    for (const p of n.puestos) { assert.equal(lista[p.ahora - 1].id, p.id); assert.equal(p.antes === null, !antes.equipos.some((e) => e.id === p.id)); }
    antes = ahora;
  }
  assert.ok(avisos > 0 && avisos < 40);
});

test('la rivalidad suma lo mismo se mire desde el equipo que se mire', () => {
  const [a, b, otro] = equipos;
  let r = rankingVacio();
  for (let i = 0; i < 60; i++) r = apuntarCara(r, ...cara(i % 2 ? a : b, i % 2 ? b : a, `r${i}`, undefined, true));
  r = apuntarCara(r, ...cara(a, otro, 'x'));
  const [x, y] = [rivalidad(r, a.id, b.id), rivalidad(r, b.id, a.id)];
  assert.equal(x.partidos.length, 60);
  assert.equal(x.victoriasA + x.empates + x.victoriasB, 60);
  assert.deepEqual([x.victoriasA, x.empates, x.victoriasB, x.golesA, x.golesB], [y.victoriasB, y.empates, y.victoriasA, y.golesB, y.golesA]);
  assert.deepEqual(x.goleadores, y.goleadores);
  assert.equal(x.goleadores.reduce((s, j) => s + j.goles, 0), x.golesA + x.golesB);
  const conPenaltis = x.partidos.findIndex((p) => p.penaltis);
  assert.equal(x.partidos[conPenaltis].penaltis, y.partidos[conPenaltis].penaltis.split('-').reverse().join('-'));
  assert.deepEqual(rivalidades(r).map((p) => p.veces), [60, 1]);
});
