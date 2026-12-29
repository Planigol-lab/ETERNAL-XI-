import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../js/config.js';
import { crearAzar } from '../js/motor/index.js';
import { calcular, configInicial, coronado, crearTorneo, jugarJornada, jugarPartido, simularTorneo } from '../js/torneos/index.js';
import { anular, apostar, apuestasEnVivo, balance, calcularCuotas, crearContexto, cuota, liquidar, mercadosDe, ofrecer, premio, reiniciar } from '../js/apuestas/index.js';
import { apuestasIniciales } from '../js/guardado/almacen.js';
import { prepararEquipo } from '../js/datos/equipos.js';
import { leerTodos } from '../herramientas/leer-datos.js';

const equipos = leerTodos().map((e) => prepararEquipo(e));
const nuevo = (n, cambios, semilla = 's') => crearTorneo({ id: 't', nombre: 'x', creado: 'x', semilla, config: { ...configInicial(), ...cambios }, equipos: equipos.slice(0, n), configMotor: CONFIG.motor });
const contexto = (t, veces = 300) => crearContexto(t, simularTorneo(t, { veces, semilla: 'z' }));
const ofertas = (c, margen = 0.05) => mercadosDe(c).flatMap((m) => m.opciones(c).map((o) => ({ m, o, oferta: ofrecer(c, m, o, margen) })));
const abiertas = (c) => ofertas(c).filter((x) => x.oferta);
const poner = (ap, c, x, importe, id) => apostar(ap, c, { id, fecha: 'f', mercado: x.m.id, seleccion: x.o.seleccion, importe, cuota: x.oferta.cuota });

test('la cuota sigue la fórmula y nunca baja de 1,01', () => {
  assert.equal(cuota(0.5, 0.05), 1.9);
  assert.equal(cuota(0.25, 0), 4);
  assert.equal(cuota(0.999, 0.05), 1.01);
  assert.equal(cuota(1, 0.5), 1.01);
});

test('cada torneo ofrece solo sus mercados', () => {
  const ids = (n, c) => mercadosDe(contexto(nuevo(n, c), 10)).map((m) => m.id);
  assert.deepEqual(ids(8, { formato: 'liga' }), ['resultado', 'campeon']);
  assert.deepEqual(ids(8, { formato: 'copa' }), ['resultado', 'campeon', 'finalista']);
  assert.deepEqual(ids(8, { formato: 'copa', tercerPuesto: true }), ['resultado', 'campeon', 'finalista', 'tercero']);
  assert.deepEqual(ids(8, { formato: 'grupos' }), ['resultado', 'campeon', 'finalista', 'clasificado']);
});

test('las probabilidades de cada mercado suman lo que deben', () => {
  const c = contexto(nuevo(12, { formato: 'grupos', grupos: 3, clasificados: 2, terceros: 2, tercerPuesto: true }), 1000);
  const suma = (id) => { const m = mercadosDe(c).find((x) => x.id === id); return m.opciones(c).reduce((s, o) => s + m.probabilidad(c, o), 0); };
  for (const [id, total] of [['campeon', 1], ['finalista', 2], ['tercero', 1], ['clasificado', 8]]) assert.ok(Math.abs(suma(id) - total) < 1e-9, id);
  const partido = mercadosDe(c)[0];
  assert.ok(Math.abs(partido.opciones(c).slice(0, 3).reduce((s, o) => s + partido.probabilidad(c, o), 0) - 1) < 1e-9);
});

test('no se puede apostar más del saldo, ni cantidades raras, ni con otra cuota', () => {
  const c = contexto(nuevo(8, { formato: 'copa' }));
  const [x] = abiertas(c);
  const ap = apuestasIniciales();
  for (const importe of [0, -5, 1.5, NaN, 1001, Infinity]) assert.throws(() => poner(ap, c, x, importe, 'a'));
  assert.throws(() => apostar(ap, c, { id: 'a', mercado: x.m.id, seleccion: x.o.seleccion, importe: 10, cuota: 99 }), /cuota/);
  assert.throws(() => apostar(ap, c, { id: 'a', mercado: 'otro', seleccion: x.o.seleccion, importe: 10, cuota: 2 }), /cerrada/);
  const toda = poner(ap, c, x, 1000, 'a');
  assert.equal(balance(toda).saldo, 0);
  assert.equal(ap.lista.length, 0);
  assert.throws(() => poner(toda, c, x, 1, 'b'), /suficientes/);
  assert.throws(() => poner(poner(ap, c, x, 5, 'a'), c, x, 5, 'a'), /ya está hecha/);
});

test('los mercados se cierran al jugarse el partido o estar decididos', () => {
  const t = nuevo(4, { formato: 'copa', tercerPuesto: true });
  const antes = contexto(t);
  const x = abiertas(antes).find((y) => y.o.partido === 'K2-0-1');
  const jugado = contexto(jugarPartido(t, 'K2-0-1'));
  assert.throws(() => poner(apuestasIniciales(), jugado, x, 10, 'a'), /cerrada/);
  const { cuadro } = jugado.estado;
  const { ganador, perdedor } = cuadro.rondas[0].cruces[0];
  const abierta = (m, id) => abiertas(jugado).some((y) => y.m.id === m && y.o.seleccion === id);
  assert.deepEqual([abierta('campeon', ganador), abierta('campeon', perdedor), abierta('finalista', ganador), abierta('tercero', ganador), abierta('tercero', perdedor)], [true, false, false, false, true]);
  let fin = t;
  while (!calcular(fin).terminado) fin = jugarJornada(fin);
  assert.equal(abiertas(contexto(fin)).length, 0);
});

test('en cientos de apuestas al azar el saldo siempre cuadra y se paga una sola vez', () => {
  const azar = crearAzar('apuestas');
  const formatos = [{ formato: 'liga' }, { formato: 'copa', vueltasCopa: 2, tercerPuesto: true }, { formato: 'grupos', grupos: 3, clasificados: 1, terceros: 1, tercerPuesto: false }, { formato: 'grupos', tercerPuesto: true }];
  let hechas = 0;
  for (let i = 0; i < 16; i++) {
    let t = nuevo(8 + (i % 3), formatos[i % 4], `q${i}`);
    let ap = apuestasIniciales();
    let saldo = 1000; // cuenta aparte, moneda a moneda
    for (let n = 0; !calcular(t).terminado; n++) {
      const c = contexto(t, 100);
      const libres = abiertas(c);
      for (let k = 0; k < 6 && saldo > 0 && libres.length; k++) {
        const x = libres[Math.floor(azar() * libres.length)];
        const importe = 1 + Math.floor(azar() * Math.min(60, saldo));
        ap = poner(ap, c, x, importe, `${n}-${k}`);
        saldo -= importe;
        hechas++;
      }
      assert.equal(balance(ap).saldo, saldo);
      t = jugarJornada(t);
      const despues = crearContexto(t);
      const r = liquidar(ap, despues);
      for (const a of r.cerradas) if (a.estado === 'ganada') saldo += premio(a.importe, a.cuota);
      ap = r.apuestas;
      assert.equal(balance(ap).saldo, saldo);
      const otra = liquidar(ap, despues);
      assert.equal(otra.cerradas.length, 0);
      assert.equal(otra.apuestas, ap);
    }
    const b = balance(ap);
    assert.equal(b.abiertas, 0, 'al terminar no queda ninguna abierta');
    assert.equal(b.saldo, 1000 + b.ganancia);
    // Comprobación independiente de cada apuesta con el torneo terminado.
    const e = calcular(t);
    for (const a of ap.lista) {
      const acierta = {
        campeon: () => e.podio.campeon === a.seleccion,
        finalista: () => [e.podio.campeon, e.podio.subcampeon].includes(a.seleccion),
        tercero: () => e.podio.terceros[0] === a.seleccion,
        clasificado: () => e.cuadro.rondas[0].cruces.some((x) => x.a === a.seleccion || x.b === a.seleccion),
        resultado: () => { const [id, lado] = a.seleccion.split(':'); const r = t.resultados[id]; return Math.sign(r.golesA - r.golesB) === { a: 1, empate: 0, b: -1 }[lado]; },
      }[a.mercado]();
      assert.equal(a.estado, acierta ? 'ganada' : 'perdida', JSON.stringify(a));
    }
  }
  assert.ok(hechas > 300, String(hechas));
});

test('eliminar un torneo devuelve solo sus apuestas abiertas, y reiniciar vuelve a 1.000', () => {
  const c = contexto(nuevo(8, { formato: 'copa' }));
  const ap = poner(poner({ ...apuestasIniciales(), margen: 0.1 }, c, { ...abiertas(c)[0], oferta: ofrecer(c, abiertas(c)[0].m, abiertas(c)[0].o, 0.1) }, 100, 'a'), c, { ...abiertas(c)[1], oferta: ofrecer(c, abiertas(c)[1].m, abiertas(c)[1].o, 0.1) }, 50, 'b');
  assert.equal(balance(ap).saldo, 850);
  assert.equal(balance(anular(ap, 'otro')).saldo, 850);
  const devuelta = anular(anular(ap, 't'), 't');
  assert.deepEqual([balance(devuelta).saldo, balance(devuelta).anuladas], [1000, 2]);
  assert.deepEqual(reiniciar(ap), { saldoInicial: 1000, margen: 0.1, lista: [] });
});

test('las cuotas no cambian al volver a entrar y sí tras jugar un partido', async () => {
  const t = nuevo(4, { formato: 'copa' });
  const una = await calcularCuotas(t);
  assert.equal(una.veces, 10000);
  assert.deepEqual(await calcularCuotas(structuredClone(t)), una);
  const despues = await calcularCuotas(jugarPartido(t, 'K2-0-1'));
  assert.notDeepEqual(despues, una);
  assert.deepEqual(await calcularCuotas(t), una);
});

test('las cuotas de un torneo normal usan 10.000 simulaciones y las de uno enorme, menos', async () => {
  const { simulacionesPara } = await import('../js/apuestas/calculo.js');
  const todos = leerTodos().map((e) => prepararEquipo(e));
  const con = (n, cambios) => simulacionesPara(crearTorneo({ id: 't', nombre: 'x', creado: 'x', semilla: 's', config: { ...configInicial(), ...cambios }, equipos: todos.slice(0, n), configMotor: CONFIG.motor }));
  assert.equal(con(16, { formato: 'liga', vueltasLiga: 2 }), 10000);
  assert.equal(con(41, { formato: 'copa' }), 10000);
  assert.ok(con(41, { formato: 'liga', vueltasLiga: 2 }) < 4000);
});

test('el boleto en vivo: con el marcador final dice lo mismo que se cobra', () => {
  let [miradas, conPenaltis] = [0, 0];
  const formatos = [{ formato: 'liga' }, { formato: 'copa', tercerPuesto: true }, { formato: 'copa', vueltasCopa: 2 }, { formato: 'grupos', tercerPuesto: true }];
  for (let i = 0; i < 24; i++) {
    let t = nuevo(8, formatos[i % 4], `vivo${i}`);
    while (!calcular(t).terminado) {
      const antes = contexto(t, 20);
      const p = antes.estado.jornadas[antes.estado.actual].partidos.find((x) => !x.resultado);
      // Una apuesta de cada opción, sin mirar saldo ni cuota: aquí solo importa cómo se siguen.
      const lista = mercadosDe(antes).flatMap((m) => m.opciones(antes).filter((o) => !m.resolver(antes, o.seleccion)).map((o) => ({ id: `${m.id}|${o.seleccion}`, torneo: 't', mercado: m.id, seleccion: o.seleccion, importe: 1, cuota: 2, estado: 'abierta', pago: 0 })));
      t = jugarPartido(t, p.id);
      const { apuestas, cerradas } = liquidar({ ...apuestasIniciales(), lista }, crearContexto(t));
      const estado = calcular(t);
      const jugado = estado.jornadas.flatMap((j) => j.partidos).find((x) => x.id === p.id);
      const r = jugado.resultado;
      const vivas = apuestasEnVivo({ lista: apuestas.lista, torneo: t, estado, partido: jugado, cobros: cerradas.map((x) => x.id) });
      assert.equal(vivas.filter((v) => v.apuesta.mercado === 'resultado').length, 3);
      const final = { cerrado: true, noventa: { a: r.golesA, b: r.golesB }, goles: { a: r.golesA + (r.prorroga?.a ?? 0), b: r.golesB + (r.prorroga?.b ?? 0) }, penaltis: r.penaltis };
      if (r.penaltis) conPenaltis++;
      for (const { apuesta, situacion } of vivas) {
        miradas++;
        assert.ok([p.a, p.b].includes(apuesta.seleccion) || apuesta.seleccion.startsWith(`${p.id}:`));
        const va = situacion(final);
        if (apuesta.estado === 'ganada') assert.equal(va, 'gana', apuesta.id);
        // Perder la semifinal cierra «campeón», y ganarla cierra «finalista»; lo que sigue abierto no se comprueba.
        if (apuesta.estado === 'perdida') assert.equal(va, 'pierde', apuesta.id);
      }
      const inicio = { noventa: { a: 0, b: 0 }, goles: { a: 0, b: 0 }, penaltis: null };
      for (const v of vivas) if (v.apuesta.mercado === 'resultado') assert.equal(v.situacion(inicio), v.apuesta.seleccion.endsWith(':empate') ? 'gana' : 'aire');
    }
    const { campeon, subcampeon } = coronado(calcular(t));
    assert.equal(campeon, calcular(t).podio.campeon);
    assert.equal(subcampeon, calcular(t).podio.subcampeon);
  }
  assert.ok(miradas > 500 && conPenaltis > 0);
  assert.equal(coronado(calcular(nuevo(4, { formato: 'copa' }))), null);
});
