import assert from 'node:assert/strict';
import test from 'node:test';
import { CONFIG } from '../js/config.js';
import { apuntarActividad, cartasVacias, conCartas, entregarCartas, entregarRetos, premiosGrupo, conRarezas, gastar, poner, ponerMejores, premioReto, puestasEn } from '../js/cartas/index.js';
import { prepararEquipo } from '../js/datos/equipos.js';
import { crearAlmacen } from '../js/guardado/almacen.js';
import { NIVELES, empezarRacha, equiposDelGrupo, grupoDe, jugarRacha, motorRachas, rachasVacias, siguientePartido } from '../js/rachas/index.js';
import { leerTodos } from '../herramientas/leer-datos.js';

const equipos = leerTodos().map((e) => prepararEquipo(e));
const barsa = equipos.find((e) => e.id === 'barcelona-2010-11');
const fecha = '2026-12-30T10:00:00.000Z';
const carta = (id, rareza, usos = 5) => ({ id, rareza, usos, origen: 'reto', fecha });
const once = (rareza) => ponerMejores({ ...cartasVacias(), lista: barsa.titulares.map((_, i) => carta(`c${i}`, rareza)) }, barsa);
const cerca = (x, y) => assert.ok(Math.abs(x - y) < 0.002, `${x} ${y}`);

test('las rarezas suben 4, 6, 8 y 12 %, pueden pasar de 10 y no tocan el equipo original', () => {
  assert.deepEqual(Object.values(CONFIG.cartas.rarezas).map((r) => r.mejora), [0.04, 0.06, 0.08, 0.12]);
  const antes = structuredClone(barsa);
  for (const [rareza, { mejora }] of Object.entries(CONFIG.cartas.rarezas)) {
    const e = conCartas(barsa, once(rareza));
    e.titulares.forEach((j, i) => cerca(j.nota, barsa.titulares[i].nota * (1 + mejora)));
    cerca(e.nota, barsa.nota * (1 + mejora));
  }
  assert.ok(conCartas(barsa, once('diamante')).nota > 10);
  assert.equal(conCartas(barsa, cartasVacias()), barsa);
  assert.deepEqual(barsa, antes);
});

test('una carta por jugador y cada carta en un solo jugador', () => {
  let c = { lista: [carta('x', 'oro'), carta('y', 'plata')], puestas: {} };
  const [j1, j2] = barsa.titulares.map((j) => j.id);
  c = poner(c, j1, 'x');
  c = poner(c, j2, 'x');
  assert.deepEqual(c.puestas, { [j2]: 'x' });
  c = poner(c, j2, 'y');
  assert.deepEqual(c.puestas, { [j2]: 'y' });
  assert.deepEqual(poner(c, j2, null).puestas, {});
  assert.deepEqual(poner(c, j1, 'no-existe').puestas, { [j2]: 'y' });
});

test('«Poner las mejores» da la mejor carta a la mejor nota y no pone más de once', () => {
  const lista = [carta('b', 'bronce'), carta('d', 'diamante'), ...Array.from({ length: 12 }, (_, i) => carta(`p${i}`, 'plata'))];
  const puestas = puestasEn(ponerMejores({ lista, puestas: {} }, barsa), barsa);
  assert.equal(puestas.size, 11);
  const mejor = [...barsa.titulares].sort((x, y) => y.nota - x.nota)[0];
  assert.equal(puestas.get(mejor.id).id, 'd');
  assert.ok(![...puestas.values()].some((c) => c.id === 'b'));
});

test('cada partido gasta un uso, ganes o pierdas, solo de las puestas en ese once, y a los 5 desaparece', () => {
  let c = { lista: [carta('x', 'oro'), carta('y', 'plata'), carta('z', 'bronce')], puestas: { [barsa.titulares[0].id]: 'x', 'de-otro-equipo': 'z' } };
  const vistos = new Set();
  for (let n = 0; n < 5; n++) {
    const r = jugarRacha(empezarRacha(rachasVacias(), { equipo: barsa.id, semilla: `g${n}`, fecha }), equipos, { fecha, cartas: c });
    vistos.add(r.gana);
    c = r.cartas;
    assert.equal(c.lista.find((y) => y.id === 'x')?.usos, n < 4 ? 4 - n : undefined);
  }
  assert.equal(vistos.size, 2);
  assert.deepEqual(c, { lista: [carta('y', 'plata'), carta('z', 'bronce')], puestas: { 'de-otro-equipo': 'z' } });
  assert.deepEqual(gastar(cartasVacias(), barsa), cartasVacias());
});

test('las cartas ayudan de verdad: el partido se juega con las notas subidas', () => {
  const suben = { sin: 0, con: 0, previsto: 0 };
  const total = 1500;
  for (let n = 0; n < total; n++) {
    const r = empezarRacha(rachasVacias(), { equipo: barsa.id, semilla: `a${n}`, fecha });
    if (jugarRacha(r, equipos, { fecha }).partido.golesA > jugarRacha(r, equipos, { fecha }).partido.golesB) suben.sin++;
    const con = jugarRacha(r, equipos, { fecha, cartas: once('diamante') }).partido;
    if (con.golesA > con.golesB) suben.con++;
    const { a, b } = siguientePartido(r.actual, equipos);
    suben.previsto += motorRachas().probabilidades(conCartas(a, once('diamante')), b, { campo: 'neutral' }).a;
  }
  assert.ok(suben.con > suben.sin + total * 0.1, JSON.stringify(suben));
  assert.ok(Math.abs(suben.con - suben.previsto) < total * 0.04, JSON.stringify(suben)); // lo que promete la pantalla
});

test('premios del reto: solo el mejor, una vez, y nunca mientras se está viendo', () => {
  const r = (signo, exacto, goleador) => premioReto({ signo, exacto, goleador });
  assert.deepEqual([r(false, false, false), r(false, false, true), r(true, false, false), r(true, false, true), r(true, true, false)], ['bronce', 'bronce', 'plata', 'oro', 'diamante']);
  const reto = [{ fecha: '2026-12-29', signo: true, exacto: false, goleador: false }, { fecha: '2026-12-30', signo: true, exacto: true, goleador: false }];
  const una = entregarRetos({ cartas: cartasVacias(), reto }, '2026-12-30');
  assert.deepEqual(una.cartas.lista.map((c) => [c.rareza, c.usos]), [['plata', 5]]);
  assert.equal(entregarRetos(una, '2026-12-30'), null);
  const dos = entregarRetos(una);
  assert.deepEqual(dos.nuevas.map((c) => c.rareza), ['diamante']);
  assert.equal(dos.cartas.lista.length, 2);
  assert.equal(entregarRetos(dos), null);
});

test('las cartas se guardan, y los datos anteriores se conservan', () => {
  const m = new Map();
  const soporte = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const a = crearAlmacen(soporte);
  assert.ok(a.guardar({ cartas: once('oro') }));
  assert.deepEqual(crearAlmacen(soporte).datos.cartas, once('oro'));
  const [clave] = m.keys();
  const { cartas, ...viejos } = JSON.parse(m.get(clave));
  const reto = [{ fecha: '2026-12-29', a: 'x', b: 'y', pronostico: { a: 1, b: 0, goleador: null }, golesA: 1, golesB: 0, puntos: 7, signo: true, exacto: true, goleador: false }];
  m.set(clave, JSON.stringify({ ...viejos, version: 12, reto }));
  const b = crearAlmacen(soporte);
  assert.equal(b.aviso, null);
  assert.deepEqual(b.datos.reto, reto);
  assert.equal(entregarRetos(b.datos).nuevas[0].rareza, 'diamante'); // el reto ya jugado también da su carta
});

const HOY = '2026-12-30';
const base = (mas = {}) => ({ cartas: { ...cartasVacias(), regalo: true }, reto: [], rachas: rachasVacias(), ...mas });
const cuentaDe = (r) => (r?.nuevas ?? []).map((c) => [c.origen, c.rareza]);

test('actividad: 3 cara a cara dan un bronce y un torneo una plata, una vez al día', () => {
  let d = base();
  const cobrar = (dia = HOY) => { const r = entregarCartas(d, { dia }); if (r) d = { cartas: r.cartas, reto: r.reto, rachas: r.rachas }; return cuentaDe(r); };
  const jugar = (que, dia = HOY) => { d = { ...d, cartas: apuntarActividad(d.cartas, que, dia) }; };
  jugar('caras'); jugar('caras');
  assert.deepEqual(cobrar(), []);
  jugar('caras');
  assert.deepEqual(cobrar(), [['cara', 'bronce']]);
  for (let i = 0; i < 9; i++) jugar('caras');
  jugar('torneos');
  assert.deepEqual(cobrar(), [['torneo', 'plata']]);
  jugar('torneos');
  assert.deepEqual(cobrar(), []);
  jugar('caras', '2026-12-31'); // al día siguiente se empieza de cero
  assert.deepEqual(cobrar('2026-12-31'), []);
  jugar('caras', '2026-12-31'); jugar('caras', '2026-12-31'); jugar('torneos', '2026-12-31');
  assert.deepEqual(cobrar('2027-01-01'), [['cara', 'bronce'], ['torneo', 'plata']]); // pasada la medianoche no se pierde
  assert.equal(new Set(d.cartas.lista.map((c) => c.id)).size, 4);
});

const trasGanar = (victorias, gana = true) => ({ ...rachasVacias(), ultimo: { equipo: 'espana-2010', gana, previas: victorias - (gana ? 1 : 0), premio: null } });

test('niveles de racha: 3, 5, 7 y 9 dan carta al llegar, y superar el 10 da una de cada', () => {
  const premios = {};
  for (let v = 1; v <= 14; v++) premios[v] = entregarCartas(base({ rachas: trasGanar(v) }), { dia: HOY });
  const dados = Object.fromEntries(Object.entries(premios).filter(([, r]) => r.nuevas.length).map(([v, r]) => [v, r.rachas.ultimo.premio]));
  assert.deepEqual(dados, { 2: ['bronce'], 4: ['plata'], 6: ['oro'], 8: ['diamante'], 10: ['diamante', 'oro', 'plata', 'bronce'] });
  assert.equal(new Set(premios[10].cartas.lista.map((c) => c.id)).size, 4);
  for (const v of [2, 4, 10]) assert.deepEqual(entregarCartas(base({ rachas: trasGanar(v, false) }), { dia: HOY }).nuevas, []);
});

test('cada nivel premia cada vez que se llega y nunca mientras se ve el partido', () => {
  const uno = base({ rachas: trasGanar(2) });
  assert.equal(entregarCartas(uno, { dia: HOY, directo: { racha: true } }), null);
  const r = entregarCartas(uno, { dia: HOY });
  assert.deepEqual(cuentaDe(r), [['nivel3', 'bronce']]);
  assert.equal(entregarCartas(r, { dia: HOY }), null);
  const otra = entregarCartas({ ...r, rachas: trasGanar(2) }, { dia: HOY });
  assert.deepEqual([cuentaDe(otra), otra.rachas.ultimo.premio], [[['nivel3', 'bronce']], ['bronce']]);
  assert.equal(new Set(otra.cartas.lista.map((c) => c.id)).size, 2); // el mismo día, pero son dos cartas distintas
  assert.deepEqual(cuentaDe(entregarCartas({ ...r, rachas: trasGanar(4) }, { dia: HOY })), [['nivel5', 'plata']]);
  assert.deepEqual(cuentaDe(entregarCartas({ ...r, rachas: trasGanar(2) }, { dia: '2026-12-31' })), [['nivel3', 'bronce']]);
});

test('gastar, poner y quitar cartas no borran la cuenta del día', () => {
  const c = { ...once('oro'), hoy: { dia: HOY, caras: 2, torneos: 1, dados: ['torneo'] } };
  for (const x of [gastar(c, barsa), poner(c, barsa.titulares[0].id, null), ponerMejores(c, barsa)]) assert.deepEqual(x.hoy, c.hoy);
});

test('los datos de la fase 1 se conservan y su último partido no da carta', () => {
  const m = new Map();
  const soporte = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const a = crearAlmacen(soporte);
  const r = jugarRacha(empezarRacha(rachasVacias(), { equipo: barsa.id, semilla: 'v', fecha }), equipos, { fecha });
  assert.ok(a.guardar({ cartas: once('plata'), rachas: r.rachas }));
  const [clave] = m.keys();
  const d = JSON.parse(m.get(clave));
  delete d.cartas.hoy; delete d.rachas.ultimo.premio;
  m.set(clave, JSON.stringify({ ...d, version: 13 }));
  const b = crearAlmacen(soporte);
  assert.equal(b.aviso, null);
  assert.deepEqual(b.datos.cartas, once('plata'));
  assert.deepEqual(b.datos.rachas.ultimo, { ...r.rachas.ultimo, premio: [] });
});

test('cuanto más flojo es el equipo elegido, mejor es el premio de cada nivel', () => {
  assert.deepEqual([grupoDe('espana-2010'), grupoDe('barcelona-2010-11'), grupoDe('manchester-united-2026-27')], [1, 1, 10]);
  assert.deepEqual(NIVELES.map((_, i) => equiposDelGrupo(10 - i)), NIVELES);
  const valor = (cartas) => cartas.reduce((n, r) => n + CONFIG.cartas.rarezas[r].mejora, 0);
  const grupos = NIVELES.map((_, i) => premiosGrupo(i + 1));
  // El grupo 1 conserva la tabla que aprobó el usuario.
  assert.deepEqual(grupos[0].map((p) => [p.clave, p.cartas]), [['nivel3', ['bronce']], ['nivel5', ['plata']], ['nivel7', ['oro']], ['nivel9', ['diamante']], ['cima', ['diamante', 'oro', 'plata', 'bronce']]]);
  grupos.forEach((g, i) => g.forEach((p, k) => {
    assert.ok(p.cartas.every(Boolean));
    if (i) assert.ok(valor(p.cartas) > valor(grupos[i - 1][k].cartas), `grupo ${i + 1}, ${p.clave}`);
    if (k) assert.ok(valor(p.cartas) > valor(g[k - 1].cartas), `grupo ${i + 1}, ${p.clave}`); // y más nivel, más premio
  }));
  const r = { ...trasGanar(4), ultimo: { ...trasGanar(4).ultimo, equipo: 'manchester-united-2026-27' } };
  assert.deepEqual(entregarCartas(base({ rachas: r }), { dia: HOY }).rachas.ultimo.premio, ['diamante', 'oro', 'plata', 'bronce', 'bronce']);
  // Se reparten las cuatro rarezas y el diamante es la más escasa.
  const todas = grupos.flat().flatMap((p) => p.cartas);
  const parte = (x) => todas.filter((y) => y === x).length / todas.length;
  assert.ok(['bronce', 'plata', 'oro'].every((x) => parte(x) >= 0.2), 'alguna rareza sale poco');
  assert.ok(parte('diamante') < Math.min(parte('bronce'), parte('plata'), parte('oro')));
  for (const g of grupos) assert.equal(new Set(g.flatMap((p) => p.cartas)).size, 4);
});

test('en el directo, las cartas que se guardan al empezar dan las mismas notas con las que se ha jugado', () => {
  const equipo = barsa;
  const lista = ['diamante', 'oro', 'bronce'].map((rareza, i) => ({ id: `c${i}`, rareza, usos: 1, origen: 'reto', fecha }));
  const cartas = ponerMejores({ ...cartasVacias(), lista }, equipo);
  const guardadas = new Map([...puestasEn(cartas, equipo)].map(([j, c]) => [j, c.rareza]));
  assert.equal(gastar(cartas, equipo).lista.length, 0); // ya se han gastado, pero siguen a la vista
  assert.deepEqual(conRarezas(equipo, guardadas), conCartas(equipo, cartas));
  assert.equal(conRarezas(equipo, new Map()), equipo);
});

test('regalo de bienvenida: 2 cartas de cada tipo, una sola vez, también para quien ya jugaba', () => {
  const nuevo = { cartas: cartasVacias(), reto: [], rachas: rachasVacias() };
  const r = entregarCartas(nuevo, { dia: HOY });
  assert.deepEqual(r.nuevas.map((c) => c.rareza), ['bronce', 'bronce', 'plata', 'plata', 'oro', 'oro', 'diamante', 'diamante']);
  assert.ok(r.nuevas.every((c) => c.usos === 5 && c.origen === 'regalo') && new Set(r.nuevas.map((c) => c.id)).size === 8);
  assert.equal(entregarCartas({ ...r }, { dia: HOY }), null);
  assert.equal(entregarCartas({ ...r, cartas: { ...r.cartas, lista: [] } }, { dia: '2027-01-15' }), null); // ni al gastarlas
  // Datos de la versión 14, con sus cartas: se conservan y se suma el regalo.
  const guardado = { valor: null };
  const soporte = { getItem: () => guardado.valor, setItem: (_, v) => { guardado.valor = v; } };
  const datos = structuredClone(crearAlmacen(soporte).datos);
  delete datos.cartas.regalo;
  guardado.valor = JSON.stringify({ ...datos, version: 14, cartas: { ...datos.cartas, lista: [carta('mia', 'oro', 2)] } });
  const almacen = crearAlmacen(soporte);
  assert.equal(almacen.datos.cartas.lista[0].id, 'mia');
  assert.equal(entregarCartas(almacen.datos, { dia: HOY }).cartas.lista.length, 9);
});
