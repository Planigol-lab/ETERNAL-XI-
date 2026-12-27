import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { leerJson, leerTodos } from '../herramientas/leer-datos.js';

const carpeta = new URL('../imagenes/jugadores/', import.meta.url);

test('cada foto existe, es de licencia libre y tiene autor y enlace', () => {
  const fotos = leerJson('datos/fotos.json');
  const ids = new Set(leerTodos().flatMap((e) => e.plantilla.map((j) => j.id)));
  for (const [id, f] of Object.entries(fotos)) {
    assert.ok(ids.has(id), `${id} no es de ningún equipo`);
    assert.ok(existsSync(new URL(f.archivo, carpeta)), `falta ${f.archivo}`);
    assert.match(f.licencia, /^(CC BY(-SA)? \d|CC0|Public domain|Uso libre con atribución)/, id);
    assert.ok(f.autor && f.origen.startsWith('https://commons.wikimedia.org/'), id);
  }
  const usados = new Set(Object.values(fotos).map((f) => f.archivo));
  if (existsSync(carpeta)) for (const f of readdirSync(carpeta)) assert.ok(usados.has(f), `${f} no tiene créditos`);
  // Cada foto tiene su figura sin fondo para el campo, y no sobra ninguna.
  const figuras = readdirSync(new URL('../imagenes/figuras/', import.meta.url));
  assert.deepEqual(figuras.sort(), [...usados].map((a) => a.replace(/\.\w+$/, '.webp')).sort());
});
