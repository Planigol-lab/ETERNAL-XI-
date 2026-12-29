// Ajustes, partidos y equipos propios: todo lo que se guarda como texto en el dispositivo pasa por aquí.
// Las imágenes van aparte, en imagenes.js, porque ocupan más.
import { CONFIG } from '../config.js';

const CLAVE = 'eternal-xi';
export const VERSION_DATOS = 7;

export const apuestasIniciales = () => ({ saldoInicial: CONFIG.apuestas.saldoInicial, margen: CONFIG.apuestas.margen, lista: [] });
const inicial = () => ({ version: VERSION_DATOS, ajustes: { tema: 'auto', motor: {}, sonido: false, visor: '2d' }, caraACara: {}, historial: [], misEquipos: {}, torneos: [], apuestas: apuestasIniciales(), directo: null });

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Convierte datos de versiones anteriores al formato actual, sin perder nada.
function migrar(d) {
  if (!esObjeto(d)) return d;
  let r = d;
  if (r.version === 1) r = { ...r, version: 2, misEquipos: {} };
  if (r.version === 2) r = { ...r, version: 3, torneos: [] };
  if (r.version === 3) r = { ...r, version: 4, apuestas: apuestasIniciales() };
  if (r.version === 4) r = { ...r, version: 5, directo: null };
  // El partido en directo pasa de 5 a 3 minutos: el que esté a medias sigue por el mismo sitio.
  if (r.version === 5) r = { ...r, version: 6, ajustes: esObjeto(r.ajustes) ? { ...r.ajustes, sonido: false } : r.ajustes, directo: esObjeto(r.directo) ? { ...r.directo, reloj: r.directo.reloj * 0.608 } : r.directo };
  if (r.version === 6) r = { ...r, version: 7, ajustes: esObjeto(r.ajustes) ? { ...r.ajustes, visor: '2d' } : r.ajustes };
  return r;
}

function esValido(d) {
  return esObjeto(d) && d.version === VERSION_DATOS && esObjeto(d.ajustes) && esObjeto(d.ajustes.motor)
    && ['auto', 'claro', 'oscuro'].includes(d.ajustes.tema) && typeof (d.ajustes.sonido ?? false) === 'boolean' && ['2d', '3d'].includes(d.ajustes.visor ?? '2d')
    && esObjeto(d.caraACara) && Array.isArray(d.historial) && d.historial.every(esPartido)
    && (d.directo === null || esObjeto(d.directo))
    && esObjeto(d.misEquipos) && Object.values(d.misEquipos).every(esObjeto)
    && Array.isArray(d.torneos) && d.torneos.every((t) => esObjeto(t) && typeof t.id === 'string' && typeof t.nombre === 'string')
    && esObjeto(d.apuestas) && Number.isInteger(d.apuestas.saldoInicial) && d.apuestas.margen >= 0 && d.apuestas.margen <= CONFIG.apuestas.margenMaximo
    && Array.isArray(d.apuestas.lista) && d.apuestas.lista.every(esApuesta);
}

const esApuesta = (a) => esObjeto(a) && [a.id, a.torneo, a.mercado, a.seleccion, a.texto].every((v) => typeof v === 'string')
  && Number.isInteger(a.importe) && a.importe > 0 && a.cuota >= 1 && Number.isInteger(a.pago) && a.pago >= 0
  && ['abierta', 'ganada', 'perdida', 'anulada'].includes(a.estado);
const esPartido = (p) => esObjeto(p) && [p.fecha, p.a, p.b, p.semilla].every((v) => typeof v === 'string')
  && Number.isInteger(p.golesA) && Number.isInteger(p.golesB)
  && [p.prorroga, p.penaltis].every((x) => x === null || (esObjeto(x) && Number.isInteger(x.a) && Number.isInteger(x.b)));

export function crearAlmacen(soporte) {
  let datos = inicial();
  let aviso = null;
  try {
    const texto = soporte.getItem(CLAVE);
    if (texto) {
      const leido = migrar(JSON.parse(texto));
      if (esValido(leido)) datos = leido;
      else {
        // Se aparta lo ilegible en vez de machacarlo.
        soporte.setItem(`${CLAVE}-dañado`, texto);
        throw new Error('formato no reconocido');
      }
    }
  } catch {
    aviso = 'No se pudieron leer los datos guardados y se ha empezado de cero.';
  }

  // Devuelve false, sin cambiar nada, si el dispositivo no deja guardar.
  function guardar(cambios) {
    const nuevos = { ...datos, ...cambios };
    try {
      soporte.setItem(CLAVE, JSON.stringify(nuevos));
      datos = nuevos;
      return true;
    } catch {
      return false;
    }
  }

  return {
    get datos() { return datos; },
    aviso,
    guardar,
    exportar: (imagenes = {}) => JSON.stringify({ app: 'eternal-xi', exportado: new Date().toISOString(), datos, imagenes }),
    // Comprueba una copia sin tocar nada todavía.
    leerCopia(texto) {
      let copia;
      try { copia = JSON.parse(texto); } catch { throw new Error('El archivo no es una copia válida.'); }
      const nuevos = migrar(copia?.datos);
      if (copia?.app !== 'eternal-xi' || !esValido(nuevos)) throw new Error('El archivo no es una copia de Eternal XI o está dañado.');
      return { datos: nuevos, imagenes: esObjeto(copia.imagenes) ? copia.imagenes : {} };
    },
    borrar: () => guardar(inicial()),
  };
}
