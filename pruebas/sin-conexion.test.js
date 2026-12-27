import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { leerJson } from '../herramientas/leer-datos.js';
import { listarArchivos } from '../herramientas/archivos.js';

const existe = (ruta) => existsSync(new URL(`../${ruta}`, import.meta.url));

test('archivos.json está al día (si falla: npm run archivos)', () => {
  assert.deepEqual(leerJson('archivos.json'), listarArchivos());
});

test('la app se puede instalar: manifiesto e iconos', () => {
  const m = leerJson('manifest.webmanifest');
  assert.equal(m.display, 'standalone');
  assert.equal(m.start_url, './');
  for (const i of m.icons) assert.ok(existe(i.src), i.src);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const [, ruta] of html.matchAll(/(?:href|src)="([^"#]+)"/g)) assert.ok(existe(ruta), ruta);
});
