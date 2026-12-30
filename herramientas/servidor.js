// Prepara lo que se sube al servidor de Supabase: servidor/ y los archivos de js/ que usa, sin cambiarlos, y los equipos.
//   node herramientas/servidor.js carpeta        -> lo deja todo en esa carpeta (para probarlo)
//   node herramientas/servidor.js subir REF      -> crea las tablas y sube la función al proyecto REF
// Al subir, la llave de Supabase (SUPABASE_ACCESS_TOKEN) se pone fuera: la añade la red de la sesión o la variable.
// Hay que volver a subirlo siempre que cambien el motor, las notas, los equipos, Rachas, las cartas o el reto.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { leerTodos } from './leer-datos.js';

const raiz = fileURLToPath(new URL('../', import.meta.url));

// Solo lo que necesitan las notas y los partidos: sin comentarios, fuentes ni créditos.
const aligerar = ({ id, club, nombreCorto, temporada, tipo, once, plantilla }) => ({ id, club, nombreCorto, temporada, ...(tipo ? { tipo } : {}), once, plantilla: plantilla.map(({ id: j, nombre, posicion, posiciones, puesto, dorsal, valoracion, nota }) => ({ id: j, nombre, posicion, posiciones, puesto, dorsal, valoracion, nota })) });

export function archivosServidor() {
  const archivos = new Map([['servidor/equipos.js', `export const EQUIPOS = ${JSON.stringify(leerTodos().map(aligerar))};\n`]]);
  const pendientes = ['servidor/index.js'];
  while (pendientes.length) {
    const ruta = pendientes.pop();
    if (archivos.has(ruta)) continue;
    const texto = readFileSync(join(raiz, ruta), 'utf8');
    archivos.set(ruta, texto);
    for (const [, de] of texto.matchAll(/^(?:import|export)\b[^;]*?\bfrom '(\.[^']+)'/gm)) pendientes.push(posix.join(posix.dirname(ruta), de));
  }
  return archivos;
}

async function api(ruta, opciones) {
  const r = await fetch(`https://api.supabase.com/v1/${ruta}`, { ...opciones, headers: { ...opciones.headers, authorization: `Bearer ${process.env.SUPABASE_ACCESS_TOKEN ?? 'pendiente'}` } });
  if (!r.ok) throw new Error(`${ruta}: ${r.status} ${await r.text()}`);
  return r.json();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , que, ref] = process.argv;
  const archivos = archivosServidor();
  if (que === 'subir' && /^[a-z]{20}$/.test(ref)) {
    await api(`projects/${ref}/database/query`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: readFileSync(join(raiz, 'servidor/esquema.sql'), 'utf8') }) });
    const envio = new FormData();
    envio.append('metadata', JSON.stringify({ name: 'rachas', entrypoint_path: 'servidor/index.js', verify_jwt: false }));
    for (const [ruta, texto] of archivos) envio.append('file', new Blob([texto], { type: 'application/javascript' }), ruta);
    const { version, status } = await api(`projects/${ref}/functions/deploy?slug=rachas`, { method: 'POST', body: envio });
    console.log(`Subido: versión ${version}, ${status}. https://${ref}.supabase.co/functions/v1/rachas`);
  } else if (que && que !== 'subir') {
    for (const [ruta, texto] of archivos) {
      mkdirSync(join(que, dirname(ruta)), { recursive: true });
      writeFileSync(join(que, ruta), texto);
    }
    console.log(`${archivos.size} archivos en ${que}`);
  } else throw new Error('Uso: node herramientas/servidor.js carpeta | subir REF');
}
