import test from 'node:test';
import assert from 'node:assert/strict';
import { crearAlmacen } from '../js/guardado/almacen.js';
import { apuntarActividad, entregarCartas } from '../js/cartas/index.js';
import { empezarRacha } from '../js/rachas/index.js';
import { ahora, ponerEnHora } from '../js/reloj.js';

const HOY = '2026-12-29';
const soporte = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const cobrar = (a, dia = HOY) => { const r = entregarCartas(a.datos, { dia }); if (r) a.guardar({ cartas: r.cartas, reto: r.reto, rachas: r.rachas }); return r?.nuevas ?? []; };
const abrir = (m = soporte()) => { const a = crearAlmacen(m); cobrar(a); return a; };
const cargar = (a, texto) => { const c = a.leerCopia(texto); assert.ok(a.guardar(c.datos)); return c; };
const empezar = (a) => a.guardar({ rachas: empezarRacha(a.datos.rachas, { equipo: 'x', semilla: 's', fecha: HOY }) });
const gastarUna = (a) => a.guardar({ cartas: { ...a.datos.cartas, lista: a.datos.cartas.lista.slice(1) } });
const reto = (fecha, exacto = false) => ({ fecha, a: 'x', b: 'y', pronostico: { a: 1, b: 0, goleador: null }, golesA: 1, golesB: 0, signo: exacto, exacto, goleador: false, puntos: 0 });
const partido = { fecha: HOY, a: 'x', b: 'y', semilla: '1', golesA: 2, golesB: 1, prorroga: null, penaltis: null };

test('cargar una copia de antes de perder no devuelve la racha ni las cartas, pero sí lo demás', () => {
  const a = abrir();
  empezar(a);
  a.guardar({ historial: [partido] });
  const copia = a.exportar();
  gastarUna(a);
  a.guardar({ rachas: { ...a.datos.rachas, actual: null, jugadas: 1 }, historial: [] });
  const c = cargar(a, copia);
  assert.equal(c.progreso, 'aqui');
  assert.equal(a.datos.rachas.actual, null);
  assert.equal(a.datos.cartas.lista.length, 7);
  assert.equal(a.datos.historial.length, 1);
  // Tampoco borrando antes los datos, ni pasando por la copia de otra persona.
  a.borrar();
  assert.equal(cobrar(a).length, 0, 'el regalo no se repite');
  assert.equal(a.datos.cartas.lista.length, 0);
  cargar(a, copia);
  assert.equal(a.datos.cartas.lista.length, 7);
  const otro = abrir();
  empezar(otro);
  cargar(a, otro.exportar());
  assert.equal(a.datos.cartas.lista.length, 8);
  cargar(a, copia);
  assert.equal(a.datos.cartas.lista.length, 7);
});

test('la racha en juego de este dispositivo sigue al cargar una copia suya', () => {
  const a = abrir();
  const copia = a.exportar();
  empezar(a);
  a.guardar({ directo: { racha: true } });
  cargar(a, copia);
  assert.equal(a.datos.rachas.actual.equipo, 'x');
  assert.deepEqual(a.datos.directo, { racha: true });
});

test('en un móvil nuevo se conservan cartas y contador, sin la racha a medias, y se puede volver al primero', () => {
  const a = abrir();
  empezar(a);
  gastarUna(a);
  const b = abrir();
  const c = cargar(b, a.exportar());
  assert.deepEqual([c.progreso, c.rachaPerdida, b.datos.rachas.actual, b.datos.rachas.veces[0], b.datos.cartas.lista.length], ['copia', true, null, 1, 7]);
  assert.equal(cobrar(b).length, 0);
  gastarUna(b);
  assert.equal(cargar(a, b.exportar()).progreso, 'copia'); // lo jugado en el segundo va por delante
  assert.equal(a.datos.cartas.lista.length, 6);
  assert.equal(crearAlmacen({ getItem: () => JSON.stringify(a.datos), setItem() {} }).aviso, null); // lo guardado es válido
});

test('un archivo cambiado a mano carga todo menos rachas, cartas y retos', () => {
  const a = abrir();
  a.guardar({ historial: [partido] });
  const copia = JSON.parse(a.exportar());
  copia.datos.rachas.veces[10] = 5;
  const b = abrir();
  const c = cargar(b, JSON.stringify(copia));
  assert.deepEqual([c.progreso, b.datos.rachas.veces[10], b.datos.historial.length], ['modificada', 0, 1]);
  delete copia.firma;
  assert.equal(b.leerCopia(JSON.stringify(copia)).progreso, 'modificada');
  // Editar el resto, como un equipo, no molesta.
  const otra = JSON.parse(a.exportar());
  otra.datos.historial = [];
  assert.equal(abrir().leerCopia(JSON.stringify(otra)).progreso, 'copia');
});

test('una copia antigua, sin firma, vale en un dispositivo sin estrenar y no pisa lo ya jugado', () => {
  const a = abrir();
  empezar(a);
  gastarUna(a);
  const { partida, paso, memoria, ...datos } = a.datos;
  const antigua = JSON.stringify({ app: 'eternal-xi', datos: { ...datos, version: 15 } });
  const b = abrir();
  assert.equal(cargar(b, antigua).progreso, 'copia');
  assert.equal(b.datos.cartas.lista.length, 7);
  gastarUna(b);
  assert.equal(cargar(b, antigua).progreso, 'aqui');
  b.borrar();
  cargar(b, antigua);
  assert.equal(b.datos.cartas.lista.length, 6);
  // De antes del regalo de bienvenida: se queda con el que ya se ha dado.
  const { regalo, ...cartas } = datos.cartas;
  const c = abrir();
  cargar(c, JSON.stringify({ app: 'eternal-xi', datos: { ...datos, version: 14, cartas: { ...cartas, lista: [] } } }));
  cobrar(c);
  assert.equal(c.datos.cartas.lista.length, 8);
});

test('atrasar la fecha o borrar los datos no vuelve a dar las cartas del día', () => {
  const a = abrir();
  a.guardar({ reto: [reto(HOY)] });
  assert.equal(cobrar(a).length, 1);
  for (let k = 0; k < 3; k++) a.guardar({ cartas: apuntarActividad(a.datos.cartas, 'caras', HOY) });
  assert.equal(cobrar(a).length, 1);
  const ayer = '2026-12-28';
  assert.equal(apuntarActividad(a.datos.cartas, 'caras', ayer), a.datos.cartas);
  a.guardar({ reto: [...a.datos.reto, reto(ayer, true)] });
  assert.equal(cobrar(a, ayer).length, 0);
  assert.equal(a.datos.reto[1].carta, null);
  a.borrar();
  a.guardar({ reto: [reto(HOY, true)] });
  for (let k = 0; k < 3; k++) a.guardar({ cartas: apuntarActividad(a.datos.cartas, 'caras', HOY) });
  assert.equal(cobrar(a).length, 0);
  assert.equal(crearAlmacen({ getItem: () => JSON.stringify(a.datos), setItem() {} }).aviso, null);
  a.guardar({ reto: [...a.datos.reto, reto('2026-12-30')] });
  assert.equal(cobrar(a, '2026-12-30').length, 1);
});

test('la hora sale de la web si la del dispositivo va mal, y sin conexión vale la del dispositivo', async () => {
  const lejos = () => Math.abs(ahora() - Date.now()) / 3600000;
  await ponerEnHora(async () => { throw new Error('sin conexión'); });
  assert.ok(lejos() < 0.01);
  await ponerEnHora(async () => new Date(Date.now() - 48 * 3600000).toUTCString());
  assert.ok(Math.abs(lejos() - 48) < 0.01);
  await ponerEnHora(async () => null);
  assert.ok(Math.abs(lejos() - 48) < 0.01);
  await ponerEnHora(async () => new Date(Date.now() - 300000).toUTCString());
  assert.ok(lejos() < 0.01);
});
