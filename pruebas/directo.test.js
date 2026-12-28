import assert from 'node:assert/strict';
import test from 'node:test';
import { CONFIG } from '../js/config.js';
import { ANCHO, LARGO, crearCampo, crearGuion, estadoEn } from '../js/directo/index.js';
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
  return { a, b, semilla, partido, goles, guion };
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

const crear = ({ guion, a, b, semilla }) => crearCampo(guion, a, b, { semilla, parametros: CONFIG.directo.campo });

test('el campo 2D enseña lo mismo que cuenta la narración', () => {
  let goles = 0;
  for (let i = 0; i < 40; i++) {
    const x = jugar(i);
    const campo = crear(x);
    for (const e of x.guion.eventos.filter((y) => y.lado)) {
      const { balon, gol } = campo.escena(e.s + 0.01);
      const porteria = e.penaltis || e.lado === 'a' ? LARGO : 0;
      const cerca = Math.abs(balon.x - porteria);
      if (e.tipo === 'gol' || e.tipo === 'penaltiGol') {
        assert.ok(cerca > 0 && (porteria ? balon.x > LARGO : balon.x < 0) && Math.abs(balon.y - ANCHO / 2) < 3.66, `${e.tipo} dentro`);
      }
      if (e.tipo === 'gol') { goles++; assert.equal(gol.id, e.id); }
      if (['fuera', 'penaltiFallo'].includes(e.tipo)) assert.ok(cerca < 3 && !(Math.abs(balon.y - ANCHO / 2) < 3.66 && (porteria ? balon.x > LARGO : balon.x < 0)), 'no entra');
      if (['parada', 'poste'].includes(e.tipo)) assert.ok(cerca < 3);
    }
  }
  assert.ok(goles > 60);
});

test('en el campo 2D nadie se sale ni da saltos, y siempre se ve igual', () => {
  for (let i = 0; i < 12; i++) {
    const x = jugar(i);
    const [campo, repetido] = [crear(x), crear(x)];
    assert.deepEqual(repetido.escena(150), campo.escena(150));
    let antes = null;
    for (let s = 0; s <= x.guion.duracion; s += 0.1) {
      const e = campo.escena(s);
      const gente = [...e.a, ...e.b];
      assert.equal(gente.length, 22);
      gente.forEach((q, k) => {
        assert.ok(q.x > -3 && q.x < LARGO + 3 && q.y > -3 && q.y < ANCHO + 3, `jugador ${k} en ${s}`);
        if (antes) assert.ok(Math.hypot(q.x - antes[k].x, q.y - antes[k].y) < 10, `salto de ${k} en ${s}`);
      });
      assert.ok(e.balon.x >= -4 && e.balon.x <= LARGO + 4 && e.balon.y >= -4 && e.balon.y <= ANCHO + 4);
      antes = gente;
    }
  }
});

test('córners, faltas, celebraciones y penaltis del campo 2D', () => {
  const visto = { corner: 0, falta: 0, celebra: 0, tanda: 0 };
  const lejos = (q, x, y) => Math.hypot(q.x - x, q.y - y);
  for (let i = 0; i < 60; i++) {
    const x = jugar(i);
    const campo = crear(x);
    const jugadas = x.guion.eventos.filter((e) => e.tipo !== 'aviso');
    jugadas.forEach((e, n) => {
      const hueco = (jugadas[n + 1]?.s ?? Infinity) - e.s;
      const pasos = Array.from({ length: 45 }, (_, k) => campo.escena(e.s + k / 10));
      if (e.tipo === 'corner' && hueco > 7.7) {
        visto.corner++;
        const meta = e.lado === 'a' ? LARGO : 0;
        assert.ok(pasos.some((p) => Math.min(lejos(p.balon, meta, 0), lejos(p.balon, meta, ANCHO)) < 1), 'se saca desde la esquina');
        assert.ok(pasos.some((p) => p.aviso?.texto === 'Córner' && p.aviso.lado === e.lado));
        assert.ok(pasos.every((p) => (e.lado === 'a' ? p.balon.x <= LARGO + 2 : p.balon.x >= -2) && !p.gol), 'no es gol');
      }
      if (e.tipo === 'falta' && hueco > 5.7) {
        visto.falta++;
        assert.ok(pasos.some((p) => p.gestos.some((g) => g.tipo === 'suelo' && g.lado === e.lado && x[e.lado].titulares[g.i].id === e.quien.j)));
      }
      if (e.tipo === 'gol' && hueco > 9.5) {
        visto.celebra++;
        const p = campo.escena(e.s + 2.6);
        assert.equal(x[e.lado].titulares[p.celebra.i].id, e.id);
        const suyo = p[e.lado][p.celebra.i];
        assert.ok(p[e.lado].filter((q) => lejos(q, suyo.x, suyo.y) < 9).length >= 5, 'le rodean los suyos');
      }
      if (e.penaltis) {
        visto.tanda++;
        const { tanda, camara } = campo.escena(e.s + 0.01);
        assert.equal(camara, 1);
        assert.deepEqual({ a: tanda.a.filter(Boolean).length, b: tanda.b.filter(Boolean).length }, e.penaltis);
        assert.equal(tanda.texto === '¡GOL!', e.tipo === 'penaltiGol');
      }
    });
  }
  for (const [k, n] of Object.entries(visto)) assert.ok(n > 5, `${k}: ${n}`);
});
