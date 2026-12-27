import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../js/config.js';
import { calcular, configInicial, crearTorneo, estadisticasTorneo, jugarTodo } from '../js/torneos/index.js';
import { prepararEquipo } from '../js/datos/equipos.js';
import { leerTodos } from '../herramientas/leer-datos.js';

const equipos = leerTodos().map((e) => prepararEquipo(e));
const nuevo = (n, cambios, semilla = 's') => crearTorneo({ id: 't', nombre: 'x', creado: 'x', semilla, config: { ...configInicial(), ...cambios }, equipos: equipos.slice(0, n), configMotor: CONFIG.motor });
const r = (golesA, golesB, extra = {}) => ({ golesA, golesB, prorroga: null, penaltis: null, ganador: golesA > golesB ? 'a' : 'b', ...extra });

test('sin partidos no hay premios ni errores', () => {
  const s = estadisticasTorneo(nuevo(4, { formato: 'liga' }));
  assert.deepEqual([s.partidos, s.goles, s.media, s.maximosGoleadores, s.zamora, s.mejorAtaque, s.mayorGoleada], [0, 0, 0, [], [], [], null]);
});

test('en la liga, las estadísticas cuadran con la clasificación', () => {
  const t = jugarTodo(nuevo(16, { formato: 'liga', vueltasLiga: 2 }));
  const { tabla } = calcular(t).grupos[0];
  const s = estadisticasTorneo(t);
  assert.equal(s.goles, tabla.reduce((n, f) => n + f.goles, 0));
  assert.equal(s.goleadores.reduce((n, g) => n + g.goles, 0), s.goles);
  assert.equal(s.porteros.length, 16);
  for (const p of s.porteros) assert.equal(p.encajados, tabla.find((f) => f.id === p.equipo).encajados);
  assert.equal(s.zamora[0].encajados, Math.min(...tabla.map((f) => f.encajados)));
  assert.equal(s.maximosGoleadores[0].goles, Math.max(...s.goleadores.map((g) => g.goles)));
  for (const { equipo, id } of s.porteros) assert.equal(t.equipos.find((e) => e.id === equipo).titulares.find((j) => j.id === id).posicion, 'POR');
});

test('quien cae pronto sin encajar no gana el Zamora; la prórroga cuenta y los penaltis no', () => {
  const t = nuevo(4, { formato: 'copa' });
  const [[a, b], [c, d]] = t.sorteo.cruces;
  // b cae en penaltis sin encajar; c gana la final encajando 1 gol en la prórroga.
  t.resultados = {
    'K2-0-1': r(0, 0, { prorroga: { a: 0, b: 0 }, penaltis: { a: 5, b: 4 }, ganador: 'a' }),
    'K2-1-1': r(3, 0),
    'K1-0-1': r(1, 1, { prorroga: { a: 0, b: 1 }, ganador: 'b' }),
  };
  const s = estadisticasTorneo(t);
  assert.equal(calcular(t).podio.campeon, c);
  assert.equal(s.minimoZamora, 2);
  assert.deepEqual(s.porteros.map((p) => [p.equipo, p.encajados, p.pj, p.aCero]), [[c, 1, 2, 1], [a, 2, 2, 1]]);
  assert.deepEqual(s.zamora.map((p) => p.equipo), [c]);
  assert.ok(![b, d].includes(s.zamora[0].equipo));
  assert.equal(s.goles, 6);
  assert.equal(s.mayorGoleada.id, 'K2-1-1');
  assert.deepEqual(s.mejorAtaque.map((x) => x.equipo), [c]);
});

test('los premios se comparten si hay empate, y siempre hay ganadores', () => {
  const t = nuevo(2, { formato: 'liga' });
  t.resultados = { 'G0-0-0': r(1, 1) };
  assert.equal(estadisticasTorneo(t).zamora.length, 2);
  for (const formato of ['liga', 'copa', 'grupos']) for (let i = 0; i < 20; i++) {
    const s = estadisticasTorneo(jugarTodo(nuevo(12, { formato }, i)));
    assert.ok(s.zamora.length && s.maximosGoleadores.length && s.mejorAtaque.length);
  }
});
