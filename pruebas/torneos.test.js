import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../js/config.js';
import { crearAzar } from '../js/motor/index.js';
import { calcular, configInicial, crearTorneo, explicar, goleadoresTorneo, golesPartido, jugarJornada, jugarPartido, jugarTodo, sortear, validarConfig } from '../js/torneos/index.js';
import { todosContraTodos } from '../js/torneos/calendario.js';
import { clasificar } from '../js/torneos/clasificacion.js';

const POS = ['POR', 'LD', 'DFC', 'DFC', 'LI', 'MCD', 'MC', 'MC', 'ED', 'DC', 'EI'];
const equipos = (n) => Array.from({ length: n }, (_, i) => ({
  id: `e${i}`, nombre: `Equipo ${i}`, nombreCorto: `E${i}`, club: 'X', temporada: '2008-09', siglas: 'X', colores: ['#000000', '#ffffff'], patron: 'liso', nota: 9.5 - i * 0.05,
  titulares: POS.map((posicion, k) => ({ id: `j${i}-${k}`, nombre: `J${k}`, posicion, nota: 8 })),
}));
const nuevo = (n, cambios = {}, semilla = 's') => crearTorneo({ id: 't', nombre: 'Copa', creado: 'x', semilla, config: { ...configInicial(), ...cambios }, equipos: equipos(n), configMotor: CONFIG.motor });

function comprobarFinal(t) {
  const e = calcular(t);
  assert.ok(e.terminado && e.jugados === e.total);
  const { campeon, subcampeon, terceros } = e.podio;
  assert.equal(new Set([campeon, subcampeon, ...terceros]).size, 2 + terceros.length);
  assert.ok([campeon, subcampeon, ...terceros].every((id) => t.equipos.some((x) => x.id === id)));
  assert.equal(Object.keys(t.resultados).length, e.total);
  if (e.cuadro) for (const r of e.cuadro.rondas) for (const c of r.cruces) assert.ok(c.ganador && (c.exento || c.a !== c.b));
  return e;
}

test('torneos con 2, 3, 5, 8, 16 y 20 equipos terminan en todos los formatos', () => {
  for (const n of [2, 3, 5, 8, 16, 20]) {
    for (const vueltas of [1, 2]) for (const sorteo of ['azar', 'bombos']) for (const finalUnica of [true, false]) for (const ventajaCampo of [true, false]) {
      const base = { vueltasLiga: vueltas, vueltasCopa: vueltas, sorteo, finalUnica, ventajaCampo };
      const liga = comprobarFinal(jugarTodo(nuevo(n, { ...base, formato: 'liga' })));
      assert.equal(liga.total, (n * (n - 1) / 2) * vueltas);
      for (const tercerPuesto of n >= 4 ? [true, false] : [false]) {
        const copa = comprobarFinal(jugarTodo(nuevo(n, { ...base, formato: 'copa', tercerPuesto })));
        const cruces = n - 1;
        assert.equal(copa.total, (cruces - 1) * vueltas + (finalUnica ? 1 : vueltas) + (tercerPuesto ? 1 : 0));
      }
      for (const [g, k, m] of [[1, 2, 0], [2, 1, 0], [2, 2, 0], [2, 1, 1], [4, 2, 0], [4, 1, 2], [3, 2, 2], [6, 2, 1], [5, 2, 0]]) {
        const c = { ...base, formato: 'grupos', grupos: g, clasificados: k, terceros: m };
        if (validarConfig({ ...configInicial(), ...c }, n).length) continue;
        const e = comprobarFinal(jugarTodo(nuevo(n, c)));
        assert.equal(e.cuadro.rondas[0].cruces.flatMap((x) => [x.a, x.b]).filter(Boolean).length, g * k + m);
      }
    }
  }
});

test('un torneo del tamaño máximo termina', () => {
  for (const formato of ['liga', 'copa', 'grupos']) comprobarFinal(jugarTodo(nuevo(64, { formato, grupos: 16 })));
});

test('todas las configuraciones de grupos que se aceptan se pueden jugar', () => {
  let aceptadas = 0;
  for (let n = 2; n <= 20; n++) for (let g = 1; g <= 8; g++) for (let k = 1; k <= 4; k++) for (let m = 0; m <= 4; m++) {
    const c = { formato: 'grupos', grupos: g, clasificados: k, terceros: m };
    if (validarConfig({ ...configInicial(), ...c }, n).length) continue;
    aceptadas++;
    const e = comprobarFinal(jugarTodo(nuevo(n, c)));
    // Sin repetir grupo en la primera ronda cuando hay dos o más grupos con dos clasificados.
    if (g >= 2 && k === 2 && m === 0) {
      const grupoDe = (id) => e.grupos.findIndex((x) => x.tabla.some((f) => f.id === id));
      for (const x of e.cuadro.rondas[0].cruces) if (!x.exento) assert.notEqual(grupoDe(x.a), grupoDe(x.b), `${n} ${g}`);
    }
  }
  assert.ok(aceptadas > 200);
});

test('las configuraciones imposibles se bloquean con un mensaje', () => {
  const mal = (n, c) => {
    assert.ok(validarConfig({ ...configInicial(), ...c }, n)[0]?.length > 10, JSON.stringify([n, c]));
    assert.throws(() => nuevo(n, c));
  };
  mal(1, {});
  mal(65, {});
  mal(3, { formato: 'grupos', grupos: 2 });
  mal(8, { formato: 'grupos', grupos: 2, clasificados: 5 });
  mal(8, { formato: 'grupos', grupos: 2, clasificados: 4 });
  mal(8, { formato: 'grupos', grupos: 2, clasificados: 1, terceros: 2 });
  mal(8, { formato: 'grupos', grupos: 1, clasificados: 1 });
  mal(9, { formato: 'grupos', grupos: 4, clasificados: 2, terceros: 2 });
  mal(3, { formato: 'copa', tercerPuesto: true });
  mal(4, { puntos: { victoria: 1, empate: 1, derrota: 0 } });
  mal(4, { formato: 'otro' });
  assert.throws(() => crearTorneo({ nombre: ' ', config: configInicial(), equipos: equipos(4), semilla: 's', configMotor: CONFIG.motor }), /nombre/);
});

test('en la liguilla cada pareja juega una vez por vuelta y nadie juega dos veces por jornada', () => {
  for (let n = 2; n <= 21; n++) for (const v of [1, 2]) {
    const ids = equipos(n).map((e) => e.id);
    const jornadas = todosContraTodos(ids, v);
    const vistos = new Set();
    const casa = Object.fromEntries(ids.map((id) => [id, 0]));
    for (const j of jornadas) {
      assert.equal(new Set(j.flat()).size, j.length * 2);
      for (const [a, b] of j) { assert.ok(!vistos.has(`${a}-${b}`)); vistos.add(`${a}-${b}`); casa[a]++; casa[b]--; }
    }
    assert.equal(vistos.size, (n * (n - 1) / 2) * v);
    assert.ok(Object.values(casa).every((x) => Math.abs(x) <= (v === 2 ? 0 : 1)), `locales ${n}`);
  }
});

test('las exenciones van a los equipos con mejor nota y se explican', () => {
  for (const sorteo of ['azar', 'bombos']) for (const n of [3, 5, 6, 7, 11, 20]) {
    const libres = 2 ** Math.ceil(Math.log2(n)) - n;
    for (let s = 0; s < 20; s++) {
      const { cruces } = sortear({ ...configInicial(), formato: 'copa', sorteo }, equipos(n), crearAzar(s));
      assert.deepEqual(cruces.filter((c) => c[1] === null).map((c) => c[0]).sort(), equipos(n).slice(0, libres).map((e) => e.id).sort());
    }
  }
  const texto = explicar({ ...configInicial(), formato: 'copa' }, equipos(5)).join(' ');
  assert.match(texto, /cuadro de 8.*Equipo 0, Equipo 1 y Equipo 2/);
});

test('los bombos reparten a los mejores', () => {
  for (let s = 0; s < 30; s++) {
    const { grupos } = sortear({ ...configInicial(), formato: 'grupos', grupos: 4, sorteo: 'bombos' }, equipos(16), crearAzar(s));
    for (const g of grupos) assert.deepEqual(g.map((id) => Math.floor(Number(id.slice(1)) / 4)).sort(), [0, 1, 2, 3]);
    const { cruces } = sortear({ ...configInicial(), formato: 'copa', sorteo: 'bombos' }, equipos(16), crearAzar(s));
    const mitad = (id) => cruces.findIndex((c) => c.includes(id)) < 4;
    assert.notEqual(mitad('e0'), mitad('e1'));
    for (const c of cruces) assert.equal(c.filter((id) => Number(id.slice(1)) < 8).length, 1);
  }
});

test('el sorteo manual se respeta y se comprueba', () => {
  const datos = { id: 't', nombre: 'x', creado: 'x', semilla: 's', config: { ...configInicial(), formato: 'copa', sorteo: 'manual' }, equipos: equipos(4), configMotor: CONFIG.motor };
  const cruces = [['e3', 'e0'], ['e1', 'e2']];
  assert.deepEqual(crearTorneo({ ...datos, sorteo: { cruces } }).sorteo.cruces, cruces);
  assert.throws(() => crearTorneo({ ...datos, sorteo: { cruces: [['e3', 'e0'], ['e1', 'e0']] } }));
  assert.throws(() => crearTorneo(datos));
  assert.throws(() => crearTorneo({ ...datos, equipos: equipos(3), sorteo: { cruces: [['e2', null], ['e0', 'e1']] } }));
});

test('los criterios de desempate se aplican en el orden elegido', () => {
  const p = (a, b, golesA, golesB) => ({ a, b, resultado: { golesA, golesB } });
  // a y b empatan a puntos: a ganó el directo, b tiene mejor diferencia.
  const partidos = [p('a', 'b', 1, 0), p('b', 'c', 5, 0), p('c', 'a', 1, 0)];
  const puntos = { victoria: 3, empate: 1, derrota: 0 };
  const orden = (desempates, ps = partidos, ids = ['a', 'b', 'c']) => clasificar(ids, ps, { puntos, desempates }, (id) => id.charCodeAt(0)).map((f) => f.id).join('');
  assert.equal(orden(['diferencia', 'goles', 'directo', 'victorias']), 'bac');
  const cuatro = [p('a', 'b', 1, 0), p('b', 'c', 5, 0), p('a', 'c', 0, 1), p('d', 'c', 1, 0), p('d', 'a', 3, 0), p('b', 'd', 0, 0)];
  // b 4, a 3, c 3, d 7: c ganó a a.
  assert.equal(orden(['directo', 'diferencia', 'goles', 'victorias'], cuatro, ['a', 'b', 'c', 'd']), 'dbca');
  assert.equal(orden(['diferencia', 'directo', 'goles', 'victorias'], cuatro, ['a', 'b', 'c', 'd']), 'dbac');
  const [x, y] = clasificar(['b', 'a'], [p('a', 'b', 1, 1)], { puntos, desempates: ['diferencia', 'goles', 'directo', 'victorias'] }, (id) => id.charCodeAt(0));
  assert.deepEqual([x.id, x.porSorteo, y.puntos], ['a', true, 1]);
});

test('avanzar partido a partido, por jornada o hasta el final da lo mismo', () => {
  for (const c of [{ formato: 'liga' }, { formato: 'copa', vueltasCopa: 2 }, { formato: 'grupos', tercerPuesto: true }]) {
    const inicio = nuevo(8, c);
    const antes = structuredClone(inicio);
    let uno = inicio;
    for (let e = calcular(uno); !e.terminado; e = calcular(uno)) {
      const pendientes = e.jornadas[e.actual].partidos.filter((p) => !p.resultado);
      uno = jugarPartido(uno, pendientes.at(-1).id);
    }
    let jornada = inicio;
    while (!calcular(jornada).terminado) jornada = jugarJornada(jornada);
    assert.deepEqual(uno.resultados, jornada.resultados);
    assert.deepEqual(jugarTodo(inicio).resultados, jornada.resultados);
    assert.deepEqual(inicio, antes);
    assert.equal(jugarPartido(jornada, 'K1-0-1'), jornada);
  }
});

test('no se puede jugar un partido de una jornada posterior', () => {
  const t = nuevo(8, { formato: 'grupos' });
  assert.equal(jugarPartido(t, 'G0-2-0'), t);
  assert.equal(jugarPartido(t, 'K1-0-1'), t);
});

test('a doble partido pasa quien gana el global, y solo hay prórroga si acaba igualado', () => {
  let prorrogas = 0;
  for (let s = 0; s < 60; s++) {
    const e = calcular(jugarTodo(nuevo(8, { formato: 'copa', vueltasCopa: 2, finalUnica: false }, s)));
    for (const r of e.cuadro.rondas) for (const c of r.cruces) {
      const [ida, vuelta] = c.partidos.map((p) => p.resultado);
      const [ga, gb] = [ida.golesA + vuelta.golesB, ida.golesB + vuelta.golesA];
      assert.equal(ida.prorroga, null);
      assert.equal(Boolean(vuelta.prorroga), ga === gb);
      if (vuelta.prorroga) prorrogas++;
      if (c.global[0] !== c.global[1]) assert.equal(c.ganador, c.global[0] > c.global[1] ? c.a : c.b);
      else assert.equal(c.ganador, vuelta.penaltis.b > vuelta.penaltis.a ? c.a : c.b);
    }
  }
  assert.ok(prorrogas > 10);
});

test('los goleadores del torneo suman todos los goles', () => {
  const t = jugarTodo(nuevo(8, { formato: 'grupos', vueltasCopa: 2 }));
  let goles = 0;
  for (const j of calcular(t).jornadas) for (const p of j.partidos) {
    const r = p.resultado;
    const n = r.golesA + r.golesB + (r.prorroga ? r.prorroga.a + r.prorroga.b : 0);
    assert.equal(golesPartido(t, p).length, n);
    goles += n;
  }
  assert.equal(goleadoresTorneo(t).reduce((s, f) => s + f.goles, 0), goles);
});

test('un torneo guardado y leído sigue igual, y los mejores ganan más', () => {
  const t = jugarJornada(nuevo(8, { formato: 'grupos' }));
  assert.deepEqual(jugarTodo(JSON.parse(JSON.stringify(t))), jugarTodo(t));
  let mejor = 0;
  let peor = 0;
  for (let s = 0; s < 400; s++) {
    const { campeon } = calcular(jugarTodo(nuevo(8, { formato: 'copa' }, s))).podio;
    if (campeon === 'e0') mejor++;
    if (campeon === 'e7') peor++;
  }
  assert.ok(mejor > peor, `${mejor} ${peor}`);
});
