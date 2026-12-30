// Rachas online, en la app. Con cuenta, las rachas y las cartas que se ven son una copia de las del servidor, que es quien
// juega los partidos; las de antes quedan apartadas en cuenta.antes y vuelven al salir de la cuenta. Sin cuenta no cambia nada.
//
//   disponible()                        -> si hay servidor configurado
//   pedir(accion, datos, codigo)        -> respuesta del servidor; si no, lanza ErrorOnline (con .codigo y .datos)
//   abrirCuenta(datos, respuesta, codigo) -> cambios para almacen.guardar al crear una cuenta o entrar en ella
//   adoptar(datos, respuesta, opciones) -> cambios con lo que dice el servidor. "ocultar": las cartas nuevas esperan en
//                                          cuenta.pendiente, para no destripar un partido que se va a ver
//   entregarPendiente(datos)            -> { cambios, nuevas } o null
//   porCobrar(datos, hoy)               -> lo que hay que pedir de retos y actividad, o null
//   apuntarCobro(datos, respuesta)      -> cambios tras cobrar
//   sinCuenta(datos) / conCuenta(datos, aqui) -> quita la cuenta, volviendo a lo de antes, y la vuelve a poner
//
// cuenta: { apodo, codigo, paso, pendiente: { premio, nuevas } | null, antes: { rachas, cartas } }
import { CONFIG } from '../config.js';

const P = CONFIG.online;
export const disponible = () => Boolean(P.url);

const TEXTOS = {
  'sin-conexion': 'No hay conexión con el servidor. Rachas online necesita internet.',
  cuenta: 'Esa cuenta no existe. Revisa el código.',
  cogido: 'Ese apodo ya está cogido. Prueba con otro.',
  atrasado: 'Tu racha había avanzado en otro sitio. Ya está al día.',
  deprisa: 'Demasiado rápido. Espera un segundo y vuelve a probar.',
  muchos: 'Has llegado al máximo de partidos de hoy. Mañana, más.',
  cuentas: 'Se han creado demasiadas cuentas hoy desde esta conexión. Prueba mañana.',
  equipo: 'Ese equipo todavía no está en el servidor. Prueba más tarde.',
};
export class ErrorOnline extends Error {
  constructor(codigo, datos = {}) {
    super(datos.mensaje ?? TEXTOS[codigo] ?? 'El servidor no responde bien. Prueba dentro de un rato.');
    this.codigo = codigo;
    this.datos = datos;
  }
}

export async function pedir(accion, datos = {}, codigo = null) {
  let r;
  let respuesta;
  try {
    r = await fetch(P.url, {
      method: 'POST', body: JSON.stringify({ ...datos, accion }), signal: AbortSignal.timeout(P.espera),
      headers: { 'content-type': 'application/json', ...(codigo ? { 'x-codigo': codigo } : {}) },
    });
    respuesta = await r.json();
  } catch {
    throw new ErrorOnline('sin-conexion');
  }
  if (!r.ok || respuesta.error) throw new ErrorOnline(respuesta.error ?? 'servidor', respuesta);
  return respuesta;
}

export function abrirCuenta(datos, respuesta, codigo) {
  const { apodo, paso, rachas, cartas } = respuesta;
  const antes = datos.cuenta?.antes ?? { rachas: datos.rachas, cartas: datos.cartas };
  return { cuenta: { apodo, codigo, paso, pendiente: null, antes }, rachas, cartas, directo: datos.directo?.racha ? null : datos.directo };
}

// Lo que se ha jugado hoy en el dispositivo no lo sabe el servidor hasta que se cobra.
function conActividad(cartas, { hoy }) {
  return hoy.dia >= cartas.hoy.dia ? { ...cartas, hoy: { ...hoy, dados: hoy.dia === cartas.hoy.dia ? cartas.hoy.dados : [] } } : cartas;
}

export function adoptar(datos, respuesta, { ocultar = null, suPuesto = false } = {}) {
  const { cuenta, directo } = datos;
  const { apodo, paso, rachas } = respuesta;
  let cartas = conActividad(respuesta.cartas, datos.cartas);
  // Dónde está puesta cada carta se decide aquí, hasta que se juega.
  if (!suPuesto) cartas = { ...cartas, puestas: Object.fromEntries(Object.entries(datos.cartas.puestas).filter(([, c]) => cartas.lista.some((x) => x.id === c))) };
  const mismo = rachas.ultimo?.fecha === datos.rachas.ultimo?.fecha;
  const pendiente = ocultar ? { premio: rachas.ultimo.premio, nuevas: ocultar } : mismo ? cuenta.pendiente : null;
  let vistas = mismo && rachas.ultimo ? { ...rachas, ultimo: { ...rachas.ultimo, visto: datos.rachas.ultimo.visto } } : rachas;
  if (pendiente) {
    const fuera = new Set(pendiente.nuevas.map((c) => c.id));
    cartas = { ...cartas, lista: cartas.lista.filter((c) => !fuera.has(c.id)) };
    vistas = { ...vistas, ultimo: { ...vistas.ultimo, premio: null } };
  }
  // Si se ha jugado en otro dispositivo, el partido que se estaba viendo aquí ya no es el último.
  return { cuenta: { ...cuenta, apodo, paso, pendiente }, rachas: vistas, cartas, directo: directo?.racha && !mismo ? null : directo };
}

export function entregarPendiente({ cuenta, rachas, cartas, directo }) {
  if (!cuenta?.pendiente || directo?.racha) return null;
  const { premio, nuevas } = cuenta.pendiente;
  return { nuevas, cambios: { cuenta: { ...cuenta, pendiente: null }, rachas: { ...rachas, ultimo: { ...rachas.ultimo, premio } }, cartas: { ...cartas, lista: [...cartas.lista, ...nuevas] } } };
}

export function porCobrar({ reto, cartas: { hoy }, directo }, dia) {
  const retos = reto.filter((x) => x.carta === undefined && x.fecha !== directo?.reto).map(({ fecha, pronostico }) => ({ fecha, pronostico })).slice(-P.diasReto - 1);
  const suyo = (clave) => hoy.dia === dia && !hoy.dados.includes(clave);
  const caras = suyo('cara') && hoy.caras >= CONFIG.cartas.cara.partidos;
  const torneos = suyo('torneo') && hoy.torneos > 0;
  return retos.length || caras || torneos ? { retos, caras, torneos } : null;
}

export function apuntarCobro(datos, respuesta) {
  const cartas = new Map(respuesta.retos.map((x) => [x.fecha, x.carta]));
  return { ...adoptar(datos, respuesta), reto: datos.reto.map((x) => (x.carta === undefined && cartas.has(x.fecha) ? { ...x, carta: cartas.get(x.fecha) } : x)) };
}

const sinRacha = (directo) => (directo?.racha ? null : directo);
export const sinCuenta = (d) => (d.cuenta ? { ...d, ...d.cuenta.antes, cuenta: null, directo: sinRacha(d.directo) } : d);
export const conCuenta = (d, aqui) => (aqui.cuenta ? {
  ...d, rachas: aqui.rachas, cartas: aqui.cartas, cuenta: { ...aqui.cuenta, antes: { rachas: d.rachas, cartas: d.cartas } },
  directo: aqui.directo?.racha ? aqui.directo : sinRacha(d.directo),
} : d);
