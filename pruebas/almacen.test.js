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
  b.importar(a.exportar());
  assert.deepEqual(b.datos, a.datos);
});

test('una copia dañada se rechaza sin perder lo que había', () => {
  const a = crearAlmacen(memoria());
  a.guardar({ historial: [partido] });
  for (const malo of ['hola', '{}', '{"app":"eternal-xi","datos":{"version":1}}', '{"app":"eternal-xi","datos":{"version":1,"ajustes":{"tema":"auto","motor":{}},"caraACara":{},"historial":[{}]}}']) {
    assert.throws(() => a.importar(malo));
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
