import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { leerJson, leerTodos } from '../herramientas/leer-datos.js';
import { claveClub, montarEquipos } from '../js/datos/equipos.js';

const escudos = leerJson('datos/escudos.json');
const carpeta = new URL('../imagenes/escudos/', import.meta.url);

test('cada escudo existe, es de dominio público y tiene crédito', () => {
  for (const e of escudos) {
    assert.ok(existsSync(new URL(e.archivo, carpeta)), e.archivo);
    assert.equal(e.licencia, 'Public domain');
    assert.ok(e.autor && e.origen.startsWith('https://commons.wikimedia.org/'));
  }
  assert.deepEqual(readdirSync(carpeta).sort(), escudos.map((e) => e.archivo).sort());
});

test('cada equipo lleva el escudo de su temporada y la imagen del usuario se respeta', () => {
  const lista = montarEquipos({ crudos: leerTodos(), fotos: {}, escudos }, {}, new Map([['milan-2006-07', 'mia']]));
  const de = (id) => lista.find((e) => e.id === id);
  assert.equal(de('bayern-2012-13').escudo.archivo, 'bayern-2002.png');
  assert.equal(de('bayern-2019-20').escudo.archivo, 'bayern-2017.png');
  assert.equal(de('inter-2009-10').escudo.archivo, 'inter-2007.png');
  assert.equal(de('milan-2006-07').imagen, 'mia');
  assert.equal(de('chelsea-2004-05').escudo, null);
});

test('el escudo puesto a un club vale para todas sus temporadas, salvo que un equipo tenga el suyo', () => {
  const mapa = new Map([[claveClub('FC Barcelona'), 'club'], ['barcelona-2010-11', 'equipo']]);
  const lista = montarEquipos({ crudos: leerTodos(), fotos: {}, escudos }, {}, mapa);
  const barcelonas = lista.filter((e) => e.club === 'FC Barcelona');
  assert.equal(barcelonas.length, 4);
  for (const e of barcelonas) assert.equal(e.imagen, e.id === 'barcelona-2010-11' ? 'equipo' : 'club');
  assert.ok(lista.filter((e) => e.club !== 'FC Barcelona').every((e) => e.imagen === null));
});
