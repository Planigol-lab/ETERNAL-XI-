import assert from 'node:assert/strict';
import test from 'node:test';
import { prepararEquipo } from '../js/datos/equipos.js';
import { apuntarReto, faltaReto, fechaReto, jugarReto, motorReto, puntuar, resumenReto, retoDe, situacionReto } from '../js/reto/index.js';
import { leerTodos } from '../herramientas/leer-datos.js';

const equipos = leerTodos().map((e) => prepararEquipo(e));
const dias = Array.from({ length: 400 }, (_, n) => new Date(Date.UTC(2026, 11, 30 + n)).toISOString().slice(0, 10));

test('el día del reto es el de España en cualquier parte del mundo', () => {
  assert.equal(fechaReto(new Date('2026-12-30T22:59:59Z')), '2026-12-30');
  assert.equal(fechaReto(new Date('2026-12-30T23:00:00Z')), '2026-12-31');
  assert.equal(fechaReto(new Date('2026-07-01T22:00:00Z')), '2026-07-02'); // en verano, dos horas
  assert.equal(faltaReto(new Date('2026-12-30T22:59:00Z')), 60);
});

test('cada día sale el mismo partido para todos, igualado y sin repetir equipo en una semana', () => {
  const retos = dias.map((d) => retoDe(d, equipos));
  const alReves = [...equipos].reverse();
  const distintos = new Set();
  retos.forEach((r, i) => {
    assert.notEqual(r.a.club, r.b.club);
    assert.equal(r.a.tipo, r.b.tipo);
    const p = motorReto().probabilidades(r.a, r.b, { campo: 'neutral' });
    assert.ok(Math.max(p.a, p.b) < 0.75, `${r.fecha}: ${r.a.id} - ${r.b.id}`);
    distintos.add(r.a.id).add(r.b.id);
    if (i % 40) return;
    const otro = retoDe(r.fecha, alReves);
    assert.deepEqual([otro.a.id, otro.b.id], [r.a.id, r.b.id]);
    assert.deepEqual(jugarReto(otro), jugarReto(r));
  });
  assert.ok(distintos.size > 95, `salen ${distintos.size} equipos`);
  const seguidos = retos.filter((r, i) => i && [retos[i - 1].a.id, retos[i - 1].b.id].some((id) => id === r.a.id || id === r.b.id));
  assert.ok(seguidos.length <= 2, `${seguidos.length} días repiten equipo del día anterior`);
});

test('añadir un equipo casi no cambia los retos', () => {
  const menos = equipos.filter((e) => e.id !== 'girona-2023-24');
  const iguales = dias.filter((d) => { const [x, y] = [retoDe(d, equipos), retoDe(d, menos)]; return x.a.id === y.a.id && x.b.id === y.b.id; }).length;
  assert.ok(iguales > dias.length * 0.85, `${iguales}`);
});

test('aciertos: ganador, marcador exacto y goleador', () => {
  const real = { golesA: 2, golesB: 1, autores: ['x', 'y', 'x'] };
  assert.deepEqual(puntuar({ a: 2, b: 1, goleador: 'x' }, real), { signo: true, exacto: true, goleador: true });
  assert.deepEqual(puntuar({ a: 1, b: 0, goleador: null }, real), { signo: true, exacto: false, goleador: false });
  assert.deepEqual(puntuar({ a: 0, b: 0, goleador: 'y' }, real), { signo: false, exacto: false, goleador: true });
  assert.deepEqual(puntuar({ a: 0, b: 1, goleador: 'z' }, real), { signo: false, exacto: false, goleador: false });
});

test('sin pronóstico no se juega, un día solo cuenta una vez y la racha no se rompe por faltar', () => {
  const r = retoDe(dias[0], equipos);
  const jugado = jugarReto(r);
  assert.throws(() => apuntarReto([], r, { a: 1, b: null }, jugado));
  const una = apuntarReto([], r, { a: jugado.partido.golesA, b: jugado.partido.golesB }, jugado);
  assert.deepEqual([una[0].signo, una[0].exacto, 'puntos' in una[0]], [true, true, false]);
  assert.equal(apuntarReto(una, r, { a: 9, b: 9 }, jugado), una);
  const x = (fecha, signo) => ({ fecha, signo, exacto: false });
  assert.deepEqual(resumenReto([x('2026-01-09', true), x('2026-01-01', true), x('2026-01-03', false), x('2026-01-05', true)]), { retos: 4, signos: 3, exactos: 0, racha: 2 });
});

test('el pronóstico en directo acaba diciendo lo mismo que los aciertos', () => {
  for (const d of dias.slice(0, 60)) {
    const { partido } = jugarReto(retoDe(d, equipos));
    const p = puntuar({ a: 1, b: 0 }, { ...partido, autores: [] });
    assert.equal(situacionReto({ a: 1, b: 0 }, { a: partido.golesA, b: partido.golesB }, true).va, p.signo ? 'gana' : 'pierde');
  }
});
