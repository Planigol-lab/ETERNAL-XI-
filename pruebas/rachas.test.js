import assert from 'node:assert/strict';
import test from 'node:test';
import { CONFIG } from '../js/config.js';
import { prepararEquipo } from '../js/datos/equipos.js';
import { crearAlmacen } from '../js/guardado/almacen.js';
import { crearAzar, crearMotor } from '../js/motor/index.js';
import { NIVELES, contarAntiguas, empezarRacha, jugarRacha, mejorRacha, nivelDe, rachasVacias, rachasVistas, siguientePartido, verResultado } from '../js/rachas/index.js';
import { leerTodos } from '../herramientas/leer-datos.js';

const equipos = leerTodos().map((e) => prepararEquipo(e));
const fecha = '2026-12-30T10:00:00.000Z';
function jugarEntera(equipo, semilla, antes = rachasVacias()) {
  let r = empezarRacha(antes, { equipo, semilla, fecha });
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
  const r = empezarRacha(rachasVacias(), { equipo: 'girona-2023-24', semilla: 'x', fecha });
  assert.equal(empezarRacha(r, { equipo: 'espana-2010', semilla: 'y', fecha }), r);
  let datos = rachasVacias();
  let mejor = 0;
  for (let n = 0; n < 60; n++) {
    const { r: tras, pasos } = jugarEntera('valencia-2003-04', `m${n}`, datos);
    const previas = pasos.length > 1 ? pasos.at(-2).rachas : datos;
    assert.deepEqual(rachasVistas(tras).mejores, previas.mejores);
    assert.equal(rachasVistas(tras).jugadas, previas.jugadas);
    pasos.forEach((x, i) => { // tampoco el contador adelanta que se ha subido de nivel
      const antes = i ? pasos[i - 1].rachas : null;
      if (antes) assert.deepEqual([rachasVistas(x.rachas).veces, rachasVistas(x.rachas).primeras], [antes.veces, antes.primeras]);
    });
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
  const enJuego = empezarRacha(jugarEntera('girona-2023-24', 'g').r, { equipo: 'girona-2023-24', semilla: 'h', fecha });
  assert.ok(a.guardar({ rachas: jugarRacha(enJuego, equipos, { fecha }).rachas }));
  const b = crearAlmacen(soporte);
  assert.equal(b.aviso, null);
  assert.deepEqual(b.datos.rachas, a.datos.rachas);
});

test('se cuentan las veces que se alcanza cada nivel, con el equipo y la fecha de la primera', () => {
  let datos = rachasVacias();
  const largas = [];
  for (let n = 0; n < 200; n++) { const { r, pasos } = jugarEntera(n % 2 ? 'espana-2010' : 'barcelona-2010-11', `c${n}`, datos); datos = r; largas.push(pasos.length - 1); }
  datos.veces.forEach((n, v) => {
    assert.equal(n, largas.filter((x) => x >= v).length);
    const i = largas.findIndex((x) => x >= v);
    assert.deepEqual(datos.primeras[v], i < 0 ? null : { equipo: i % 2 ? 'espana-2010' : 'barcelona-2010-11', fecha });
  });
});

test('superar el nivel 10 se cuenta una sola vez por racha aunque se siga ganando', () => {
  const veces = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0];
  let probadas = 0;
  for (let n = 0; probadas < 5; n++) {
    let r = { ...rachasVacias(), veces, actual: { equipo: 'espana-2010', semilla: `t${n}`, victorias: 9, rivales: [] } };
    let ganadas = 0;
    while (r.actual) { r = jugarRacha(r, equipos, { fecha }).rachas; if (r.actual) ganadas++; }
    assert.equal(r.veces[10], ganadas ? 1 : 0);
    assert.deepEqual(r.veces.slice(0, 10), veces.slice(0, 10));
    if (ganadas > 1) probadas++;
  }
});

test('lo jugado antes de existir el contador se conserva y se cuenta', () => {
  const { veces, primeras, ...viejas } = { ...rachasVacias(), mejores: { 'espana-2010': 3, 'girona-2023-24': 1, 'milan-2006-07': 0 }, jugadas: 6, actual: { equipo: 'espana-2010', semilla: 'v', victorias: 3, rivales: ['a', 'b', 'c'] } };
  assert.deepEqual(contarAntiguas(viejas).veces, [7, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0]);
  const m = new Map();
  const soporte = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const a = crearAlmacen(soporte);
  assert.ok(a.guardar({}));
  const [clave] = m.keys();
  m.set(clave, JSON.stringify({ ...JSON.parse(m.get(clave)), version: 10, rachas: viejas }));
  const b = crearAlmacen(soporte);
  assert.equal(b.aviso, null);
  assert.deepEqual(b.datos.rachas, contarAntiguas(viejas));
});

test('el resultado espera con sus goleadores hasta que se avanza, sin tocar la racha', () => {
  for (let n = 0; n < 60; n++) {
    const inicio = empezarRacha(rachasVacias(), { equipo: 'espana-2010', semilla: `r${n}`, fecha });
    const { rachas: r, goles, partido, gana } = jugarRacha(inicio, equipos, { fecha });
    assert.equal(r.ultimo.visto, false);
    assert.deepEqual(r.ultimo.goles, goles);
    assert.equal(goles.length, partido.golesA + partido.golesB + (partido.prorroga?.a ?? 0) + (partido.prorroga?.b ?? 0));
    const tras = verResultado(r, true);
    assert.deepEqual({ ...tras, ultimo: null }, { ...r, ultimo: null });
    assert.deepEqual(verResultado(tras, false), r);
    assert.equal(jugarRacha(inicio, equipos, { fecha, directo: true }).rachas.ultimo.visto, gana);
  }
});

test('los datos de antes de la pantalla del resultado se siguen leyendo', () => {
  const r = jugarRacha(empezarRacha(rachasVacias(), { equipo: 'espana-2010', semilla: 'q', fecha }), equipos, { fecha }).rachas;
  const { goles, visto, premio, ...ultimo } = r.ultimo;
  const m = new Map();
  const soporte = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  assert.ok(crearAlmacen(soporte).guardar({}));
  const [clave] = m.keys();
  m.set(clave, JSON.stringify({ ...JSON.parse(m.get(clave)), version: 11, rachas: { ...r, ultimo } }));
  const b = crearAlmacen(soporte);
  assert.equal(b.aviso, null);
  assert.deepEqual(b.datos.rachas, { ...r, ultimo: { ...ultimo, goles: null, visto: true, premio: [] } });
});
