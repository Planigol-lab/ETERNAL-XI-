// Lista de archivos de la app con su huella: es lo que el modo sin conexión descarga y comprueba.
// Hay que rehacerla (npm run archivos) cada vez que cambie cualquier archivo; una prueba lo vigila.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const raiz = new URL('../', import.meta.url);
const huella = (dato) => createHash('sha256').update(dato).digest('hex');
const carpeta = (ruta) => readdirSync(new URL(ruta, raiz), { withFileTypes: true })
  .flatMap((f) => (f.isDirectory() ? carpeta(`${ruta}${f.name}/`) : f.name.startsWith('.') ? [] : [`${ruta}${f.name}`]));

export function listarArchivos() {
  const lista = (rutas) => Object.fromEntries(rutas.sort().map((r) => [r, huella(readFileSync(new URL(r, raiz)))]));
  const base = lista(['index.html', 'manifest.webmanifest', ...['css/', 'js/', 'datos/', 'iconos/'].flatMap(carpeta)]);
  const imagenes = lista(carpeta('imagenes/'));
  return { version: huella(JSON.stringify([base, imagenes])).slice(0, 12), base, imagenes };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const lista = listarArchivos();
  writeFileSync(new URL('archivos.json', raiz), `${JSON.stringify(lista, null, 1)}\n`);
  console.log(`archivos.json: ${Object.keys(lista.base).length} archivos y ${Object.keys(lista.imagenes).length} imágenes, versión ${lista.version}`);
}
