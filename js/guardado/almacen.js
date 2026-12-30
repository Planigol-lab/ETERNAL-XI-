// Ajustes, partidos y equipos propios: todo lo que se guarda como texto en el dispositivo pasa por aquí.
// Las imágenes van aparte, en imagenes.js, porque ocupan más.
import { CONFIG } from '../config.js';
import { RAREZAS, cartasVacias } from '../cartas/index.js';
import { nuevaSemilla } from '../motor/index.js';
import { comprobarFirma, firmar, juntar, trasBorrar } from './copias.js';
import { conCuenta, sinCuenta } from '../online/index.js';
import { contarAntiguas, rachasVacias } from '../rachas/index.js';

const CLAVE = 'eternal-xi';
export const VERSION_DATOS = 17;

export const apuestasIniciales = () => ({ saldoInicial: CONFIG.apuestas.saldoInicial, margen: CONFIG.apuestas.margen, lista: [] });
const inicial = () => ({ version: VERSION_DATOS, ajustes: { tema: 'auto', motor: {}, sonido: false, visor: '2d' }, caraACara: {}, historial: [], misEquipos: {}, torneos: [], apuestas: apuestasIniciales(), directo: null, ranking: null, reto: [], rachas: rachasVacias(), cartas: cartasVacias(), partida: nuevaSemilla(), paso: 0, memoria: [], cuenta: null });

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
  // Salón de la fama: null hasta que la app lo rellena con los partidos que ya había (necesita los equipos).
  if (r.version === 7) r = { ...r, version: 8, ranking: null };
  if (r.version === 8) r = { ...r, version: 9, reto: [] }; // reto del día
  if (r.version === 9) r = { ...r, version: 10, rachas: rachasVacias() };
  if (r.version === 10) r = { ...r, version: 11, rachas: contarAntiguas(r.rachas) }; // veces que se alcanza cada nivel
  if (r.version === 11) r = { ...r, version: 12, rachas: { ...r.rachas, ultimo: r.rachas.ultimo && { ...r.rachas.ultimo, goles: null, visto: true } } }; // pantalla del resultado
  if (r.version === 12) r = { ...r, version: 13, cartas: cartasVacias() }; // los retos ya jugados también dan su carta
  // Premios por actividad: el último partido de Rachas de antes ya no da carta.
  if (r.version === 13) r = { ...r, version: 14, cartas: { ...cartasVacias(), ...r.cartas }, rachas: { ...r.rachas, ultimo: r.rachas.ultimo && { ...r.rachas.ultimo, premio: [] } } };
  if (r.version === 14) r = { ...r, version: 15, cartas: { ...r.cartas, regalo: false } }; // el regalo de bienvenida es también para quien ya jugaba
  if (r.version === 15) {
    // Contra las trampas en Rachas: ver copias.js.
    const cobrados = Array.isArray(r.reto) ? r.reto.filter((x) => x?.carta).map((x) => x.fecha).sort() : [];
    r = { ...r, version: 16, cartas: { ...r.cartas, retoHasta: cobrados.at(-1) ?? '' }, partida: nuevaSemilla(), paso: 0, memoria: [] };
  }
  if (r.version === 16) r = { ...r, version: 17, cuenta: null }; // Rachas online
  return r;
}

function esValido(d) {
  return esObjeto(d) && d.version === VERSION_DATOS && esObjeto(d.ajustes) && esObjeto(d.ajustes.motor)
    && ['auto', 'claro', 'oscuro'].includes(d.ajustes.tema) && typeof (d.ajustes.sonido ?? false) === 'boolean' && ['2d', '3d'].includes(d.ajustes.visor ?? '2d')
    && esObjeto(d.caraACara) && Array.isArray(d.historial) && d.historial.every(esPartido)
    && (d.directo === null || esObjeto(d.directo)) && (d.ranking === null || esRanking(d.ranking))
    && Array.isArray(d.reto) && d.reto.every(esReto) && esProgreso(d)
    && (d.cuenta === null || esCuenta(d.cuenta))
    && Array.isArray(d.memoria) && d.memoria.every((p) => esObjeto(p) && Array.isArray(p.reto) && p.reto.every(esReto) && esProgreso(p))
    && esObjeto(d.misEquipos) && Object.values(d.misEquipos).every(esObjeto)
    && Array.isArray(d.torneos) && d.torneos.every((t) => esObjeto(t) && typeof t.id === 'string' && typeof t.nombre === 'string')
    && esObjeto(d.apuestas) && Number.isInteger(d.apuestas.saldoInicial) && d.apuestas.margen >= 0 && d.apuestas.margen <= CONFIG.apuestas.margenMaximo
    && Array.isArray(d.apuestas.lista) && d.apuestas.lista.every(esApuesta);
}

const esRanking = (r) => {
  const cabe = (n, lista) => Number.isInteger(n) && n >= 0 && n < lista.length;
  return esObjeto(r) && [r.equipos, r.jugadores, r.onces, r.titulos].every(Array.isArray) && typeof r.partidos === 'string'
    && r.equipos.every((e) => esObjeto(e) && [e.id, e.nombre, e.nombreCorto, e.temporada, e.siglas].every((v) => typeof v === 'string') && Array.isArray(e.colores) && Number.isFinite(e.nota))
    && r.jugadores.every((j) => Array.isArray(j) && j.length === 2 && j.every((v) => typeof v === 'string'))
    && r.onces.every((o) => Array.isArray(o) && o.length === 12 && cabe(o[0], r.equipos) && o.slice(1).every((n) => cabe(n, r.jugadores)))
    && r.titulos.every((t) => Array.isArray(t) && typeof t[0] === 'string' && cabe(t[1], r.equipos))
    && r.partidos.split(';').every((p, i, todos) => (i === todos.length - 1 ? p === '' : /^[0-9a-z]+,[0-9a-z]+,[0-9a]*,[0-9a]*,(\d+-\d+)?,[0-9a-z]+,[0-9a-z]+$/.test(p) && p.split(',', 2).every((n) => cabe(parseInt(n, 36), r.onces))));
};
const cuenta = (n) => Number.isInteger(n) && n >= 0;
const esRachas = (r) => esObjeto(r) && esObjeto(r.mejores) && Object.values(r.mejores).every(cuenta) && cuenta(r.jugadas)
  && [r.veces, r.primeras].every((l) => Array.isArray(l) && l.length === rachasVacias().veces.length) && r.veces.every(cuenta)
  && r.primeras.every((x) => x === null || (esObjeto(x) && [x.equipo, x.fecha].every((v) => typeof v === 'string')))
  && (r.actual === null || (esObjeto(r.actual) && [r.actual.equipo, r.actual.semilla].every((v) => typeof v === 'string') && cuenta(r.actual.victorias) && Array.isArray(r.actual.rivales)))
  && (r.ultimo === null || (esObjeto(r.ultimo) && [r.ultimo.equipo, r.ultimo.rival].every((v) => typeof v === 'string') && [r.ultimo.nivel, r.ultimo.golesA, r.ultimo.golesB, r.ultimo.previas].every(cuenta)
    && typeof r.ultimo.visto === 'boolean' && (r.ultimo.premio === null || (Array.isArray(r.ultimo.premio) && r.ultimo.premio.every((x) => RAREZAS.includes(x)))) && (r.ultimo.goles === null || (Array.isArray(r.ultimo.goles) && r.ultimo.goles.every((g) => esObjeto(g) && ['a', 'b'].includes(g.lado) && typeof g.id === 'string' && cuenta(g.minuto))))));
const esProgreso = (d) => esRachas(d.rachas) && esCartas(d.cartas) && typeof d.partida === 'string' && cuenta(d.paso);
const esCuenta = (c) => esObjeto(c) && typeof c.apodo === 'string' && typeof c.codigo === 'string' && cuenta(c.paso) && esObjeto(c.antes) && esRachas(c.antes.rachas) && esCartas(c.antes.cartas)
  && (c.pendiente === null || (esObjeto(c.pendiente) && Array.isArray(c.pendiente.premio) && Array.isArray(c.pendiente.nuevas) && c.pendiente.nuevas.every(esCarta)));
const esCartas = (c) => esObjeto(c) && typeof c.retoHasta === 'string' && typeof c.regalo === 'boolean' && esObjeto(c.hoy) && typeof c.hoy.dia === 'string' && cuenta(c.hoy.caras) && cuenta(c.hoy.torneos) && Array.isArray(c.hoy.dados) && Array.isArray(c.lista) && esObjeto(c.puestas) && Object.values(c.puestas).every((v) => typeof v === 'string')
  && c.lista.every(esCarta);
const esCarta = (x) => esObjeto(x) && [x.id, x.origen, x.fecha].every((v) => typeof v === 'string') && RAREZAS.includes(x.rareza) && cuenta(x.usos) && x.usos > 0;
// Los retos de antes de la 0.51.0 llevan también "puntos", que ya no se usan.
const esReto = (x) => esObjeto(x) && /^\d{4}-\d\d-\d\d$/.test(x.fecha) && [x.a, x.b].every((v) => typeof v === 'string') && esObjeto(x.pronostico)
  && [x.pronostico.a, x.pronostico.b, x.golesA, x.golesB].every((n) => Number.isInteger(n) && n >= 0)
  && (x.pronostico.goleador === null || typeof x.pronostico.goleador === 'string') && [x.signo, x.exacto, x.goleador].every((v) => typeof v === 'boolean') && (x.carta === undefined || x.carta === null || RAREZAS.includes(x.carta));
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
      const guardado = JSON.parse(texto);
      const leido = migrar(guardado);
      if (esValido(leido)) {
        datos = leido;
        // Se guarda ya, para que el nombre del progreso (partida) sea siempre el mismo.
        if (leido !== guardado) try { soporte.setItem(CLAVE, JSON.stringify(datos)); } catch { /* se intentará al guardar */ }
      }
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
    if (!('paso' in cambios) && ['rachas', 'cartas', 'reto'].some((k) => k in cambios)) nuevos.paso = datos.paso + 1;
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
    exportar(imagenes = {}) {
      const { memoria, ...suyos } = sinCuenta(datos); // la memoria es de este dispositivo, y la cuenta online no viaja nunca: quien tuviera la copia entraría en ella
      return JSON.stringify({ app: 'eternal-xi', exportado: new Date().toISOString(), firma: firmar(suyos), datos: suyos, imagenes });
    },
    // Comprueba una copia sin tocar nada todavía. Rachas, cartas y retos no vuelven atrás: "progreso" dice de dónde salen.
    leerCopia(texto) {
      let copia;
      try { copia = JSON.parse(texto); } catch { throw new Error('El archivo no es una copia válida.'); }
      const migrados = migrar(copia?.datos);
      const nuevos = esObjeto(migrados) ? ({ ...migrados, memoria: [], cuenta: null }) : migrados;
      if (copia?.app !== 'eternal-xi' || !esValido(nuevos)) throw new Error('El archivo no es una copia de Eternal XI o está dañado.');
      const r = juntar(sinCuenta(datos), nuevos, comprobarFirma(copia.datos, copia.firma));
      return { ...r, datos: conCuenta(r.datos, datos), imagenes: esObjeto(copia.imagenes) ? copia.imagenes : {} };
    },
    borrar: () => guardar(trasBorrar(sinCuenta(datos), inicial())),
  };
}
