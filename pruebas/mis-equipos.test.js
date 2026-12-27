import test from 'node:test';
import assert from 'node:assert/strict';
import { FORMACIONES } from '../js/datos/formaciones.js';
import { montarEquipos, prepararEquipo } from '../js/datos/equipos.js';
import { cambiarFormacion, cambiarTitular, combinarEquipos, copiarEquipo, equipoEnBlanco, puedeOcupar } from '../js/datos/mis-equipos.js';
import { validarEquipo } from '../js/datos/validador.js';
import { leerTodos } from '../herramientas/leer-datos.js';

const originales = leerTodos();
const primero = originales[0];

test('una edición sustituye al original sin tocarlo, y al quitarla vuelve', () => {
  const editado = structuredClone(primero);
  editado.plantilla[0].nota = 5;
  const lista = combinarEquipos(originales, { [primero.id]: editado });
  assert.equal(lista.length, originales.length);
  assert.equal(lista[0].origen, 'editado');
  assert.ok(prepararEquipo(lista[0]).nota < prepararEquipo(primero).nota);
  assert.equal(primero.plantilla[0].nota, undefined);
  assert.deepEqual(combinarEquipos(originales, {})[0], { ...primero, origen: 'original' });
});

test('un equipo guardado que esté roto se ignora y la app sigue', () => {
  for (const roto of [{}, { id: primero.id }, { ...primero, plantilla: [null] }, { ...primero, once: [] }]) {
    const lista = combinarEquipos(originales, { [primero.id]: roto, otro: { id: 'otro' } });
    assert.equal(lista.length, originales.length);
    assert.equal(lista[0].origen, 'original');
  }
});

test('los equipos en blanco y las copias son válidos', () => {
  assert.deepEqual(validarEquipo(equipoEnBlanco('propio-1')), []);
  for (const e of originales) assert.deepEqual(validarEquipo(copiarEquipo(e, 'propio-2')), []);
});

test('cambiar titulares actualiza la nota y mantiene once distintos', () => {
  const suplente = primero.plantilla[12].id;
  const con = cambiarTitular(primero, 5, suplente);
  assert.equal(con.once[5], suplente);
  assert.notEqual(prepararEquipo(con).nota, prepararEquipo(primero).nota);
  const giro = cambiarTitular(primero, 8, primero.once[9]);
  assert.deepEqual([giro.once[8], giro.once[9]], [primero.once[9], primero.once[8]]);
  assert.equal(new Set(giro.once).size, 11);
  assert.ok(!puedeOcupar(primero, 0, suplente) && !puedeOcupar(primero, 5, primero.once[0]));
});

test('cualquier cambio de formación conserva los mismos once y al portero', () => {
  for (const e of originales) for (const f of Object.keys(FORMACIONES)) {
    const c = cambiarFormacion(e, f);
    assert.deepEqual([...c.once].sort(), [...e.once].sort());
    assert.equal(c.once[0], e.once[0]);
    assert.deepEqual(validarEquipo(c), []);
  }
});

test('las imágenes propias llegan a su equipo y a su jugador', () => {
  const j = primero.plantilla[0].id;
  const lista = montarEquipos({ crudos: originales, fotos: {} }, {}, new Map([[primero.id, 'escudo'], [`${primero.id}/${j}`, 'cara']]));
  assert.equal(lista[0].imagen, 'escudo');
  assert.equal(lista[0].plantilla[0].imagen, 'cara');
  assert.equal(lista[1].imagen, null);
});
