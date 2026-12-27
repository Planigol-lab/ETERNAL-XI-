// Modo sin conexión. Guarda la app entera por versiones (archivos.json) para no mezclar nunca
// archivos viejos y nuevos. Una versión nueva se baja de fondo, se comprueba y se estrena al abrir
// la app o al tocar "Actualizar". No toca los datos del usuario (localStorage e IndexedDB).
const ESTADO = 'eternal-xi-estado';
const ARCHIVOS = 'eternal-xi-archivos'; // clave: ruta?huella
const base = self.registration.scope;
const clave = (ruta, huella) => `${base}${ruta}?${huella}`;

let actual; // lista en uso, en memoria
async function leer(nombre) {
  const r = await (await caches.open(ESTADO)).match(`${base}${nombre}`);
  return r ? r.json() : null;
}
async function escribir(nombre, lista) {
  await (await caches.open(ESTADO)).put(`${base}${nombre}`, new Response(JSON.stringify(lista)));
}
const enUso = async () => (actual ??= await leer('actual'));

async function bajar(ruta, huella) {
  const cache = await caches.open(ARCHIVOS);
  if (await cache.match(clave(ruta, huella))) return;
  const r = await fetch(new Request(base + ruta, { cache: 'no-cache' }));
  if (!r.ok) throw new Error(`${ruta}: ${r.status}`);
  const datos = await r.arrayBuffer();
  const suma = [...new Uint8Array(await crypto.subtle.digest('SHA-256', datos))].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (suma !== huella) throw new Error(`${ruta}: no es de esta versión`); // se está publicando: se intentará más tarde
  await cache.put(clave(ruta, huella), new Response(datos, { headers: { 'Content-Type': r.headers.get('Content-Type') ?? '' } }));
}
async function bajarTodo(lista) {
  const cola = Object.entries(lista);
  await Promise.all(Array.from({ length: 6 }, async () => { while (cola.length) await bajar(...cola.shift()); }));
}

async function limpiar() {
  const listas = [await leer('actual'), await leer('nueva')].filter(Boolean);
  const valen = new Set(listas.flatMap((l) => Object.entries({ ...l.base, ...l.imagenes }).map(([r, h]) => clave(r, h))));
  const cache = await caches.open(ARCHIVOS);
  for (const p of await cache.keys()) if (!valen.has(p.url)) await cache.delete(p);
}
async function estrenar() {
  const nueva = await leer('nueva');
  if (!nueva) return;
  await escribir('actual', nueva);
  await (await caches.open(ESTADO)).delete(`${base}nueva`);
  actual = nueva;
}

let trabajo = null;
// Busca versión nueva y completa las imágenes. Devuelve true si hay una lista para estrenar.
const revisar = () => (trabajo ??= (async () => {
  const r = await fetch(new Request(`${base}archivos.json`, { cache: 'no-cache' }));
  if (!r.ok) throw new Error('sin lista');
  const lista = await r.json();
  const usada = await enUso();
  if (lista.version !== usada?.version) {
    await bajarTodo(lista.base);
    await escribir('nueva', lista);
    if (!usada) await estrenar();
  }
  await bajarTodo(lista.imagenes);
  await limpiar();
  return Boolean(await leer('nueva'));
})().finally(() => { trabajo = null; }));

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (ev) => ev.waitUntil(self.clients.claim()));
self.addEventListener('message', (ev) => {
  const responder = (dato) => ev.ports[0]?.postMessage(dato);
  if (ev.data === 'revisar') ev.waitUntil(revisar().then((nueva) => responder({ nueva }), () => responder({ nueva: false })));
  if (ev.data === 'estrenar') ev.waitUntil(estrenar().then(() => responder({ hecho: true })));
});

async function servir(peticion) {
  if (peticion.mode === 'navigate') await estrenar();
  const url = new URL(peticion.url);
  const ruta = decodeURIComponent(url.href.slice(base.length).split(/[?#]/)[0]) || 'index.html';
  const lista = await enUso();
  const huella = lista?.base[ruta] ?? lista?.imagenes[ruta];
  const guardado = huella && await (await caches.open(ARCHIVOS)).match(clave(ruta, huella));
  return guardado || fetch(peticion);
}
self.addEventListener('fetch', (ev) => {
  if (ev.request.method === 'GET' && ev.request.url.startsWith(base) && !ev.request.url.endsWith('/archivos.json')) ev.respondWith(servir(ev.request));
});
