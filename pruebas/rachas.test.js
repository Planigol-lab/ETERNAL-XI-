import assert from 'node:assert/strict';
import test from 'node:test';
import { CONFIG } from '../js/config.js';
import { prepararEquipo } from '../js/datos/equipos.js';
import { crearAlmacen } from '../js/guardado/almacen.js';
import { crearAzar, crearMotor } from '../js/motor/index.js';
import { NIVELES, empezarRacha, jugarRacha, mejorRacha, nivelDe, rachasVacias, rachasVistas, siguientePartido } from '../js/rachas/index.js';
import { leerTodos } from '../herramientas/leer-datos.js';

const equipos = leerTodos().map((e) => prepararEquipo(e));
const fecha = '2026-12-30T10:00:00.000Z';
function jugarEntera(equipo, semilla, antes = rachasVacias()) {
  let r = empezarRacha(antes, { equipo, semilla });
  const pasos = [];
  while (r.actual) { const x = jugarRacha(r, equipos, { fecha }); pasos.push(x); r = x.rachas; }
  return { r, pasos };
}

test('hay 10 niveles y cada equipo está en uno y solo uno', () => {
  assert.equal(NIVELES.length, 10);
  assert.deepEqual(NIVELES.flat().sort(), equipos.map((e) => e.id).sort());
  assert.deepEqual([0, 1, 8, 9, 10, 30].map(nivelDe), [1, 2, 9, 10, 10, 10]);
});

test('una racha sube un nivel por victoria, acaba al perder y usa el motor de siempre', () => {
  const motor = crearMotor(CONFIG.motor);
  const vistos = { victoria: 0, prorroga: 0, penaltis: 0 };
  for (let n = 0; n < 300; n++) {
    const { r, pasos } = jugarEntera('barcelona-2010-11', `s${n}`);
    pasos.forEach((x, i) => {
      assert.equal(x.nivel, nivelDe(i));
      assert.ok(NIVELES[x.nivel - 1].includes(x.b.id) && x.b.id !== 'barcelona-2010-11');
      assert.equal(x.gana, i < pasos.length - 1);
      assert.deepEqual(x.partido, motor.jugar(x.a, x.b, { azar: crearAzar(x.semilla), campo: 'neutral', eliminatoria: true }));
      assert.equal(Boolean(x.partido.prorroga), x.partido.golesA === x.partido.golesB); // tras un empate, prórroga
      if (x.gana) vistos.victoria++;
      if (x.partido.prorroga) vistos.prorroga++;
      if (x.partido.penaltis) vistos.penaltis++;
    });
    assert.equal(r.mejores['barcelona-2010-11'], pasos.length - 1);
    assert.equal(r.jugadas, 1);
  }
  assert.ok(Object.values(vistos).every((n) => n > 20), JSON.stringify(vistos));
});

test('después del nivel 10 se sigue en el 10 sin repetir rival mientras queden otros', () => {
  let actual = { equipo: 'espana-2010', semilla: 'larga', victorias: 9, rivales: [] };
  const rivales = [];
  for (let i = 0; i < 12; i++) {
    const { b, nivel } = siguientePartido(actual, equipos);
    assert.equal(nivel, 10);
    assert.notEqual(b.id, rivales.at(-1));
    rivales.push(b.id);
    actual = { ...actual, victorias: actual.victorias + 1, rivales: [...rivales] };
  }
  assert.equal(new Set(rivales.slice(0, 9)).size, 9);
});

test('no se puede cambiar de equipo a mitad, la mejor racha queda y en directo no se adelanta', () => {
  const r = empezarRacha(rachasVacias(), { equipo: 'girona-2023-24', semilla: 'x' });
  assert.equal(empezarRacha(r, { equipo: 'espana-2010', semilla: 'y' }), r);
  let datos = rachasVacias();
  let mejor = 0;
  for (let n = 0; n < 60; n++) {
    const { r: tras, pasos } = jugarEntera('valencia-2003-04', `m${n}`, datos);
    const previas = pasos.length > 1 ? pasos.at(-2).rachas : datos;
    assert.deepEqual(rachasVistas(tras).mejores, previas.mejores);
    assert.equal(rachasVistas(tras).jugadas, previas.jugadas);
    mejor = Math.max(mejor, pasos.length - 1);
    datos = tras;
  }
  assert.deepEqual(mejorRacha(datos), { equipo: 'valencia-2003-04', victorias: mejor });
  assert.equal(datos.jugadas, 60);
});

test('las rachas se guardan y se vuelven a leer', () => {
  const m = new Map();
  const soporte = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const a = crearAlmacen(soporte);
  const enJuego = empezarRacha(jugarEntera('girona-2023-24', 'g').r, { equipo: 'girona-2023-24', semilla: 'h' });
  assert.ok(a.guardar({ rachas: jugarRacha(enJuego, equipos, { fecha }).rachas }));
  const b = crearAlmacen(soporte);
  assert.equal(b.aviso, null);
  assert.deepEqual(b.datos.rachas, a.datos.rachas);
});
