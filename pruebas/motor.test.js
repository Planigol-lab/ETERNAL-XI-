import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../js/config.js';
import { crearAzar, crearMotor, simularMuchos, validarMotor } from '../js/motor/index.js';

const motor = crearMotor(CONFIG.motor);
const eq = (nota) => ({ nota });
const conResultado = (r) => ({ ...CONFIG.motor, resultado: { ...CONFIG.motor.resultado, ...r } });

test('ejemplo de control: 9,750 contra 9,250', () => {
  const p = motor.probabilidades(eq(9.75), eq(9.25));
  assert.equal((p.a * 100).toFixed(1), '46.8');
  assert.equal((p.empate * 100).toFixed(1), '25.4');
  assert.equal((p.b * 100).toFixed(1), '27.8');
});

test('las probabilidades suman 100 % y nunca son negativas', () => {
  for (const campo of ['neutral', 'a', 'b']) for (let a = 1; a <= 10; a += 0.125) for (let b = 1; b <= 10; b += 0.125) {
    const p = motor.probabilidades(eq(a), eq(b), { campo });
    assert.ok(Math.abs(p.a + p.empate + p.b - 1) < 1e-12);
    assert.ok(Math.min(p.a, p.empate, p.b) >= 0);
  }
});

test('en 10.000 partidos lo real se acerca a lo teórico (±2 puntos)', () => {
  for (const [a, b, campo] of [[9.75, 9.25, 'neutral'], [8, 8, 'neutral'], [9, 6, 'neutral'], [7, 9.5, 'a'], [8.5, 8.7, 'b']]) {
    const r = simularMuchos(motor, eq(a), eq(b), { veces: 10000, semilla: `${a}-${b}`, campo });
    for (const k of ['a', 'empate', 'b']) assert.ok(Math.abs(r.real[k] - r.teorico[k]) < 0.02, `${a}-${b} ${k}`);
  }
});

test('el marcador siempre es coherente con el resultado y es realista', () => {
  const azar = crearAzar('coherencia');
  let goles = 0;
  for (let i = 0; i < 10000; i++) {
    const p = motor.jugar(eq(9), eq(8.5), { azar });
    assert.equal(p.golesA > p.golesB ? 'a' : p.golesA < p.golesB ? 'b' : 'empate', p.resultado);
    goles += p.golesA + p.golesB;
  }
  assert.ok(goles / 10000 > 2.2 && goles / 10000 < 3.3, `media ${goles / 10000}`);
});

test('en eliminatoria siempre hay ganador, con tandas válidas y ligera ventaja del mejor', () => {
  const azar = crearAzar('copa');
  const penaltis = { a: 0, b: 0 };
  for (let i = 0; i < 40000; i++) {
    const p = motor.jugar(eq(9.5), eq(8), { azar, eliminatoria: true });
    assert.ok(p.ganador === 'a' || p.ganador === 'b');
    assert.equal(p.resultado === 'empate', p.prorroga !== null);
    if (!p.prorroga) continue;
    assert.equal(p.prorroga.a === p.prorroga.b, p.penaltis !== null);
    if (!p.penaltis) { assert.equal(p.prorroga.a > p.prorroga.b ? 'a' : 'b', p.ganador); continue; }
    const { a, b } = p.penaltis;
    penaltis[p.ganador]++;
    assert.equal(a > b ? 'a' : 'b', p.ganador);
    assert.ok(Math.max(a, b) <= 5 || Math.abs(a - b) === 1, `tanda imposible ${a}-${b}`);
  }
  const cuota = penaltis.a / (penaltis.a + penaltis.b);
  assert.ok(cuota > 0.5 && cuota < 0.65, `cuota ${cuota}`);
});

test('la misma semilla repite el mismo partido', () => {
  const serie = (s) => { const azar = crearAzar(s); return Array.from({ length: 50 }, () => motor.jugar(eq(9), eq(8.8), { azar, eliminatoria: true })); };
  assert.deepEqual(serie('abc'), serie('abc'));
  assert.notDeepEqual(serie('abc'), serie('abd'));
});

test('jugar en casa ayuda', () => {
  const p = (campo) => motor.probabilidades(eq(8), eq(8), { campo }).a;
  assert.ok(p('a') > p('neutral') && p('neutral') > p('b'));
});

test('se rechazan configuraciones imposibles', () => {
  assert.deepEqual(validarMotor(CONFIG.motor), []);
  for (const r of [{ empateBase: 0.9, empateAncho: 6 }, { escala: 0 }, { escala: 0.5 }, { empateAncho: -1 }, { empateBase: 1.2 }, { escala: NaN }]) {
    assert.ok(validarMotor(conResultado(r)).length > 0, JSON.stringify(r));
    assert.throws(() => crearMotor(conResultado(r)));
  }
});
