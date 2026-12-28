import assert from 'node:assert/strict';
import test from 'node:test';
import { CONFIG } from '../js/config.js';
import { crearGuion, estadoEn } from '../js/directo/index.js';
import { crearAzar, crearMotor, goleadoresPartido } from '../js/motor/index.js';
import { prepararEquipo } from '../js/datos/equipos.js';
import { leerTodos } from '../herramientas/leer-datos.js';

const equipos = leerTodos().map((e) => prepararEquipo(e));
const motor = crearMotor(CONFIG.motor);
function jugar(i, extra = {}) {
  const a = equipos[i % equipos.length];
  const b = equipos[(i * 7 + 1 + (i % equipos.length)) % equipos.length === i % equipos.length ? (i + 1) % equipos.length : (i * 7 + 1 + (i % equipos.length)) % equipos.length];
  const semilla = `s${i}`;
  const partido = motor.jugar(a, b, { azar: crearAzar(semilla), eliminatoria: i % 2 === 0 });
  const goles = goleadoresPartido(partido, a, b, { semilla, parametros: CONFIG.motor.goleadores });
  const guion = crearGuion(partido, goles, a, b, { semilla, parametros: CONFIG.directo, pesos: CONFIG.motor.goleadores.pesoPosicion, penaltis: CONFIG.motor.penaltis, ...extra });
  return { a, b, partido, goles, guion };
}

test('el directo cuenta exactamente el resultado del motor, con sus goleadores y sus penaltis', () => {
  let conPenaltis = 0;
  for (let i = 0; i < 1500; i++) {
    const { partido, goles, guion } = jugar(i);
    const fin = estadoEn(guion, guion.duracion);
    assert.ok(fin.terminado);
    assert.equal(fin.datos.a.goles, partido.golesA + (partido.prorroga?.a ?? 0));
    assert.equal(fin.datos.b.goles, partido.golesB + (partido.prorroga?.b ?? 0));
    assert.deepEqual(fin.eventos.filter((e) => e.tipo === 'gol').map((e) => [e.lado, e.id, e.minuto]), goles.map((g) => [g.lado, g.id, g.minuto]));
    assert.deepEqual(fin.penaltis, partido.penaltis ? { a: partido.penaltis.a, b: partido.penaltis.b } : null);
    if (partido.penaltis) conPenaltis++;
    guion.eventos.forEach((e, k) => {
      assert.ok(!k || e.s >= guion.eventos[k - 1].s, 'en orden');
      assert.ok(!/[{}]|undefined|null/.test(e.texto), e.texto);
    });
    for (const l of ['a', 'b']) assert.ok(fin.datos[l].posesion >= 20 && fin.datos[l].posesion <= 80 && fin.datos[l].tiros >= fin.datos[l].puerta && fin.datos[l].puerta >= fin.datos[l].goles);
  }
  assert.ok(conPenaltis > 20);
});

test('dura unos cinco minutos y no adelanta nada', () => {
  for (let i = 1; i < 60; i += 2) {
    const { guion } = jugar(i);
    assert.ok(guion.duracion > 285 && guion.duracion < 315, String(guion.duracion));
    let antes = 0;
    for (let s = 0; s <= guion.duracion; s += 7) {
      const e = estadoEn(guion, s);
      assert.ok(e.minuto >= antes && e.minuto <= 90);
      assert.ok(e.eventos.every((x) => x.s <= s));
      antes = e.minuto;
    }
  }
});

test('la misma semilla se narra igual y no cambia el azar del motor', () => {
  assert.deepEqual(jugar(8).guion, jugar(8).guion);
  assert.deepEqual(jugar(8).partido, jugar(8).partido);
});

test('en la vuelta de una eliminatoria dice quién pasa, aunque pierda el partido', () => {
  const [a, b] = equipos;
  const partido = { golesA: 1, golesB: 0, prorroga: null, penaltis: null, ganador: 'b' };
  const goles = goleadoresPartido(partido, a, b, { semilla: 'x', parametros: CONFIG.motor.goleadores });
  const g = crearGuion(partido, goles, a, b, { semilla: 'x', parametros: CONFIG.directo, pesos: CONFIG.motor.goleadores.pesoPosicion, penaltis: CONFIG.motor.penaltis, ida: { golesA: 3, golesB: 0 } });
  assert.match(g.eventos.at(-1).texto, /Pasa /);
  assert.ok(!/Gana /.test(g.eventos.at(-1).texto));
});
