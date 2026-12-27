import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../js/config.js';
import { crearAzar, crearMotor, goleadoresPartido, goleadoresSimulacion, simularMuchos } from '../js/motor/index.js';
import { prepararEquipo } from '../js/datos/equipos.js';
import { leerTodos } from '../herramientas/leer-datos.js';

const equipos = leerTodos().map((e) => prepararEquipo(e));
const [a, b] = equipos;
const motor = crearMotor(CONFIG.motor);
const parametros = CONFIG.motor.goleadores;

test('los goleadores cuadran con el marcador, son titulares y tienen minutos válidos', () => {
  for (let i = 0; i < 3000; i++) {
    const semilla = String(i);
    const p = motor.jugar(a, b, { azar: crearAzar(semilla), eliminatoria: true });
    const goles = goleadoresPartido(p, a, b, { semilla, parametros });
    for (const [lado, equipo, normal, extra] of [['a', a, p.golesA, p.prorroga?.a ?? 0], ['b', b, p.golesB, p.prorroga?.b ?? 0]]) {
      const suyos = goles.filter((g) => g.lado === lado);
      assert.equal(suyos.filter((g) => g.minuto <= 90).length, normal);
      assert.equal(suyos.filter((g) => g.minuto > 90 && g.minuto <= 120).length, extra);
      assert.ok(suyos.every((g) => equipo.once.includes(g.id) && g.id !== equipo.once[0] && g.minuto >= 1));
    }
    assert.deepEqual(goles, goleadoresPartido(p, a, b, { semilla, parametros }));
  }
});

test('en una simulación larga la suma cuadra y los atacantes marcan más', () => {
  const r = simularMuchos(motor, a, b, { veces: 10000, semilla: 'x' });
  const todos = goleadoresSimulacion(r, a, b, { semilla: 'x', parametros, cuantos: 99 });
  assert.equal(todos.reduce((s, g) => s + g.goles, 0), r.totalGolesA + r.totalGolesB);
  const goles = (lado, id) => todos.find((g) => g.lado === lado && g.id === id).goles;
  assert.ok(goles('a', 'samuel-etoo') > goles('a', 'xavi') && goles('a', 'xavi') > goles('a', 'gerard-pique'));
});
