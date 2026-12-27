// Imágenes añadidas por el usuario. Viven solo en este dispositivo (IndexedDB) y en sus copias de seguridad.
// Claves: "club:Nombre" para el escudo de un club, "idEquipo" para el de un solo equipo e "idEquipo/idJugador" para un jugador.
const VALIDA = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
export const esImagen = (v) => typeof v === 'string' && VALIDA.test(v);

const promesa = (peticion) => new Promise((ok, mal) => {
  peticion.onsuccess = () => ok(peticion.result);
  peticion.onerror = () => mal(peticion.error);
});

export async function abrirImagenes() {
  const mapa = new Map();
  let base = null;
  try {
    const peticion = indexedDB.open('eternal-xi-imagenes', 1);
    peticion.onupgradeneeded = () => peticion.result.createObjectStore('imagenes');
    base = await promesa(peticion);
    const almacen = base.transaction('imagenes').objectStore('imagenes');
    const [claves, valores] = await Promise.all([promesa(almacen.getAllKeys()), promesa(almacen.getAll())]);
    claves.forEach((c, i) => { if (esImagen(valores[i])) mapa.set(c, valores[i]); });
  } catch {
    base = null;
  }

  // Aplica todos los cambios juntos, o ninguno.
  function escribir(cambio) {
    if (!base) return Promise.reject(new Error('Este navegador no permite guardar imágenes.'));
    return new Promise((ok, mal) => {
      const t = base.transaction('imagenes', 'readwrite');
      cambio(t.objectStore('imagenes'));
      t.oncomplete = () => ok();
      t.onabort = () => mal(new Error('No hay espacio para guardar la imagen en este dispositivo.'));
    });
  }

  return {
    mapa,
    // cambios: { clave: imagen } y null para quitarla.
    async aplicar(cambios) {
      const lista = Object.entries(cambios);
      if (!lista.length) return;
      await escribir((a) => lista.forEach(([c, v]) => (v ? a.put(v, c) : a.delete(c))));
      lista.forEach(([c, v]) => (v ? mapa.set(c, v) : mapa.delete(c)));
    },
    async sustituir(nuevas) {
      const lista = Object.entries(nuevas).filter(([, v]) => esImagen(v));
      if (!base && !lista.length) return;
      await escribir((a) => { a.clear(); lista.forEach(([c, v]) => a.put(v, c)); });
      mapa.clear();
      lista.forEach(([c, v]) => mapa.set(c, v));
    },
  };
}
