import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../js/config.js';
import { FORMACIONES, POSICIONES } from '../js/datos/formaciones.js';
import { filtrarEquipos, prepararEquipo } from '../js/datos/equipos.js';
import { validarEquipos } from '../js/datos/validador.js';
import { leerTodos } from '../herramientas/leer-datos.js';

const crudos = leerTodos();
const equipos = crudos.map((e) => prepararEquipo(e));
const alterado = (cambio) => { const e = structuredClone(crudos[0]); cambio(e); return validarEquipos([e]).join('\n'); };

test('los equipos incluidos pasan el validador', () => assert.deepEqual(validarEquipos(crudos), []));

test('los pesos de la nota suman 1 y la nota sigue la fórmula 40/25/20/15', () => {
  assert.ok(Math.abs(Object.values(CONFIG.notas.pesos).reduce((a, b) => a + b) - 1) < 1e-12);
  for (const j of equipos.flatMap((e) => e.plantilla)) {
    const v = j.valoracion;
    assert.ok(Math.abs(j.nota - (v.rendimiento * 0.4 + v.importancia * 0.25 + v.comparacion * 0.2 + v.titulos * 0.15)) <= 0.0005 + 1e-9);
  }
});

test('la nota del equipo es la media de su once y cambia con él', () => {
  for (const e of equipos) {
    const media = e.once.reduce((s, id) => s + e.plantilla.find((j) => j.id === id).nota, 0) / 11;
    assert.ok(Math.abs(e.nota - media) <= 0.0005 + 1e-9);
  }
  const otro = structuredClone(crudos[0]);
  otro.once[10] = otro.plantilla.at(-2).id;
  assert.ok(prepararEquipo(otro).nota < equipos[0].nota);
});

test('el validador detecta los errores típicos', () => {
  assert.match(alterado((e) => { e.plantilla.push(structuredClone(e.plantilla[3])); }), /duplicado/);
  assert.match(alterado((e) => { e.plantilla[0].nota = 10.5; }), /fuera de rango/);
  assert.match(alterado((e) => { e.plantilla[0].valoracion.titulos = 0; }), /fuera de rango/);
  assert.match(alterado((e) => { e.plantilla[0].nota = 8.12345; }), /decimales/);
  assert.match(alterado((e) => { e.once.pop(); }), /incompleto/);
  assert.match(alterado((e) => { e.once[5] = e.once[4]; }), /dos veces/);
  assert.match(alterado((e) => { e.once[5] = 'nadie'; }), /no en la plantilla/);
  assert.match(alterado((e) => { e.plantilla.length = 14; }), /suplentes/);
  assert.match(alterado((e) => { e.temporada = '2008-10'; }), /años seguidos/);
  assert.match(alterado((e) => { e.verificacion = { estado: 'verificado', fuentes: [] }; }), /fuente/);
  assert.match(validarEquipos([crudos[0], crudos[0]]).join('\n'), /duplicado/);
});

test('las formaciones tienen 11 puestos válidos y empiezan por el portero', () => {
  for (const [nombre, puestos] of Object.entries(FORMACIONES)) {
    assert.equal(puestos.length, 11, nombre);
    assert.equal(puestos[0][0], 'POR');
    assert.equal(nombre.split('-').reduce((s, n) => s + Number(n), 0), 10);
    for (const [p] of puestos) assert.ok(POSICIONES[p], p);
  }
});

test('el buscador entiende años, acentos y jugadores', () => {
  const ids = (f) => filtrarEquipos(equipos, f).map((e) => e.id);
  assert.deepEqual(ids({ texto: 'Barcelona 2009' }), ['barcelona-2008-09']);
  assert.deepEqual(ids({ texto: 'barcelona 2008' }), []);
  assert.equal(ids({ texto: 'barça' }).length, 6);
  assert.deepEqual(ids({ texto: 'modric', orden: 'temporada' }), ['real-madrid-2021-22', 'croacia-2018', 'real-madrid-2016-17', 'real-madrid-2013-14']);
  assert.equal(ids({ pais: 'España' }).length, 26);
  assert.equal(ids({ temporada: '2026-27' }).length, 10);
  assert.deepEqual(ids({ texto: 'flamengo 2019' }), ['flamengo-2019']);
  assert.deepEqual(ids({ texto: 'españa 2010' }), ['espana-2010']);
  assert.equal(ids({ tipo: 'seleccion' }).length, 32);
  assert.equal(ids({ tipo: 'club' }).length, 69);
  assert.equal(ids({ notaMinima: 9.9 }).length, 0);
});

test('una selección lleva un solo año y un club, dos', () => {
  const seleccion = (cambio) => { const e = structuredClone(crudos[0]); e.tipo = 'seleccion'; e.temporada = '2002'; cambio(e); return validarEquipos([e]).join('\n'); };
  assert.equal(seleccion(() => {}), '');
  assert.notEqual(seleccion((e) => { e.temporada = '2001-02'; }), '');
  assert.notEqual(seleccion((e) => { e.temporada = '1929'; }), '');
  assert.equal(seleccion((e) => { e.temporada = '1970'; }), '');
  assert.notEqual(seleccion((e) => { delete e.tipo; e.temporada = '1970'; }), '');
  assert.equal(seleccion((e) => { delete e.tipo; e.temporada = '2019'; }), ''); // liga de enero a diciembre
  assert.equal(prepararEquipo({ ...crudos[0], temporada: '2019' }).anio, 2019);
  assert.notEqual(seleccion((e) => { e.tipo = 'otra'; }), '');
  assert.equal(prepararEquipo({ ...crudos[0], tipo: 'seleccion', temporada: '2002' }).anio, 2002);
});

test('están los 101 equipos, sin selecciones anteriores a 1995, y ninguno oficial está marcado como propio', () => {
  assert.equal(crudos.length, 101);
  assert.ok(crudos.every((e) => !e.tipo || Number(e.temporada) >= 1995));
  assert.ok(crudos.every((e) => e.verificacion.estado !== 'propio'));
});
