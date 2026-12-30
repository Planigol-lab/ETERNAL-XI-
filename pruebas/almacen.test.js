import test from 'node:test';
import assert from 'node:assert/strict';
import { crearAlmacen } from '../js/guardado/almacen.js';

const memoria = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const partido = { fecha: '2026-01-01', a: 'x', b: 'y', semilla: '1', golesA: 2, golesB: 1, prorroga: null, penaltis: null };

test('los datos sobreviven al cerrar la app', () => {
  const m = memoria();
  crearAlmacen(m).guardar({ historial: [partido] });
  assert.deepEqual(crearAlmacen(m).datos.historial, [partido]);
});

test('exportar e importar conserva todo', () => {
  const a = crearAlmacen(memoria());
  a.guardar({ historial: [partido], ajustes: { tema: 'oscuro', motor: {} } });
  const b = crearAlmacen(memoria());
  const copia = b.leerCopia(a.exportar({ x: 'data:image/png;base64,AA==' }));
  const sin = ({ paso, ...d }) => d;
  assert.deepEqual(sin(copia.datos), sin(a.datos));
  assert.deepEqual(copia.imagenes, { x: 'data:image/png;base64,AA==' });
});

test('una copia dañada se rechaza sin perder lo que había', () => {
  const a = crearAlmacen(memoria());
  a.guardar({ historial: [partido] });
  for (const malo of ['hola', '{}', '{"app":"eternal-xi","datos":{"version":1}}', '{"app":"eternal-xi","datos":{"version":1,"ajustes":{"tema":"auto","motor":{}},"caraACara":{},"historial":[{}]}}']) {
    assert.throws(() => a.leerCopia(malo));
  }
  assert.equal(a.datos.historial.length, 1);
});

test('si lo guardado está dañado, empieza de cero y avisa', () => {
  const m = memoria();
  m.setItem('eternal-xi', '{roto');
  assert.ok(crearAlmacen(m).aviso);
});

test('si no hay espacio, lo dice en vez de fallar', () => {
  assert.equal(crearAlmacen({ getItem: () => null, setItem: () => { throw new Error('lleno'); } }).guardar({}), false);
});

test('los datos de la versión 1 se conservan al actualizar la app', () => {
  const m = memoria();
  const v1 = { version: 1, ajustes: { tema: 'oscuro', motor: {} }, caraACara: { a: 'x' }, historial: [partido] };
  m.setItem('eternal-xi', JSON.stringify(v1));
  const a = crearAlmacen(m);
  assert.equal(a.aviso, null);
  assert.deepEqual(a.datos, { ...v1, version: 17, cuenta: null, partida: a.datos.partida, paso: 0, memoria: [], cartas: { lista: [], puestas: {}, hoy: { dia: '', caras: 0, torneos: 0, dados: [] }, regalo: false, retoHasta: '' }, reto: [], rachas: { actual: null, ultimo: null, mejores: {}, jugadas: 0, veces: Array(11).fill(0), primeras: Array(11).fill(null) }, ajustes: { ...v1.ajustes, sonido: false, visor: '2d' }, directo: null, ranking: null, misEquipos: {}, torneos: [], apuestas: { saldoInicial: 1000, margen: 0.05, lista: [] } });
  assert.deepEqual(a.leerCopia(JSON.stringify({ app: 'eternal-xi', datos: v1 })).datos.historial, [partido]);
});

test('si falla el guardado, los datos en memoria no cambian', () => {
  const a = crearAlmacen({ getItem: () => null, setItem: () => { throw new Error('lleno'); } });
  a.guardar({ misEquipos: { x: {} } });
  assert.deepEqual(a.datos.misEquipos, {});
});

test('un directo a medias de la versión de 5 minutos sigue por el mismo sitio en la de 3', () => {
  const v5 = { version: 5, ajustes: { tema: 'claro', motor: {} }, caraACara: {}, historial: [], misEquipos: {}, torneos: [], apuestas: { saldoInicial: 1000, margen: 0.05, lista: [] }, directo: { torneo: 't', partido: 'p', reloj: 148, velocidad: 1 } };
  const m = memoria();
  m.setItem('eternal-xi', JSON.stringify(v5));
  const a = crearAlmacen(m);
  assert.ok(Math.abs(a.datos.directo.reloj - 90) < 1);
  assert.equal(a.datos.directo.partido, 'p');
  assert.equal(a.datos.ajustes.tema, 'claro');
});
