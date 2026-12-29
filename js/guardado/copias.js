// Copias de seguridad y trampas en Rachas. Sin servidor no se pueden impedir del todo: esto solo lo pone difícil.
// Rachas, cartas y retos son el "progreso" y van aparte del resto de la copia:
//   - Cada progreso tiene un nombre (partida) y un número que solo sube (paso). Una copia más antigua que lo que el dispositivo
//     ya conoce no lo devuelve atrás; el resto de la copia (equipos, torneos, apuestas...) se carga siempre.
//   - La racha a medias nunca viaja en una copia.
//   - El progreso va firmado: si se cambia el archivo a mano, no se acepta.
//   - Al borrar los datos o cargar otra copia, el dispositivo recuerda el progreso anterior (memoria) y lo ya cobrado.
//
//   firmar(datos)                    -> firma del progreso
//   comprobarFirma(datos, firma)     -> 'buena', 'mala' o 'antigua' (copias de antes de que hubiera firma)
//   juntar(aqui, copia, firma)       -> { datos, progreso: 'copia' | 'aqui' | 'modificada', rachaPerdida }
//   trasBorrar(aqui, vacios)         -> datos vacíos que recuerdan lo necesario
import { CONFIG } from '../config.js';
import { quitarTodas } from '../cartas/index.js';

const VERSION_FIRMA = 16; // primera versión de datos con firma
const progreso = ({ partida, paso, rachas, cartas, reto }) => ({ partida, paso, rachas, cartas, reto });

// Huella de 106 bits. No es criptografía: la clave está a la vista en la app.
function huella(texto, inicio) {
  let a = 0xdeadbeef ^ inicio;
  let b = 0x41c6ce57 ^ inicio;
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
export function firmar(datos) {
  const texto = `once|${JSON.stringify(progreso(datos))}|eterno`;
  return `${huella(texto, 11)}-${huella(texto, 1896)}`;
}
export function comprobarFirma(datos, firma) {
  if (datos?.version < VERSION_FIRMA) return 'antigua';
  return firma === firmar(datos ?? {}) ? 'buena' : 'mala';
}

// Nada más que el regalo de bienvenida, sin tocar.
const sinEstrenar = ({ rachas, cartas, reto }) => !rachas.veces[0] && !reto.length && cartas.lista.every((c) => c.origen === 'regalo' && c.usos === CONFIG.cartas.usos);
const recordar = (d, menos) => [...d.memoria, ...(sinEstrenar(d) ? [] : [progreso(d)])].filter((p, i, l) => p.partida !== menos && l.findLastIndex((x) => x.partida === p.partida) === i).slice(-CONFIG.copias.memoria);

const mayor = (x, y) => (x > y ? x : y);
function juntarHoy(x, y) {
  if (x.dia !== y.dia) return x.dia > y.dia ? x : y;
  return { dia: x.dia, caras: Math.max(x.caras, y.caras), torneos: Math.max(x.torneos, y.torneos), dados: [...new Set([...x.dados, ...y.dados])] };
}

export function juntar(aqui, copia, firma) {
  const deProgreso = (d) => Boolean(d?.racha || d?.reto);
  const datos = { ...copia, memoria: aqui.memoria };
  let suyo = null; // lo que el dispositivo ya sabe de ese progreso, si va por delante
  if (firma === 'mala') suyo = aqui;
  else if (firma === 'buena') suyo = [aqui, ...aqui.memoria].find((p) => p.partida === copia.partida && p.paso >= copia.paso);
  else suyo = sinEstrenar(aqui) ? aqui.memoria.at(-1) : aqui; // sin firma no se sabe de cuándo es: solo vale en un dispositivo sin estrenar
  if (suyo === aqui) {
    const directo = deProgreso(aqui.directo) ? aqui.directo : deProgreso(copia.directo) ? null : copia.directo;
    return { datos: { ...datos, ...progreso(aqui), directo }, progreso: firma === 'mala' ? 'modificada' : 'aqui', rachaPerdida: false };
  }
  const p = suyo ?? copia;
  const { actual } = p.rachas;
  const rachas = actual ? { ...p.rachas, actual: null, ultimo: null, jugadas: p.rachas.jugadas + 1 } : p.rachas;
  // Una copia de antes del regalo de bienvenida se queda con el que ya se ha dado aquí.
  const regalo = p.cartas.regalo ? [] : aqui.cartas.lista.filter((c) => c.origen === 'regalo');
  const cartas = {
    ...quitarTodas(p.cartas), lista: [...p.cartas.lista, ...regalo], regalo: p.cartas.regalo || aqui.cartas.regalo,
    hoy: juntarHoy(p.cartas.hoy, aqui.cartas.hoy), retoHasta: mayor(p.cartas.retoHasta, aqui.cartas.retoHasta),
  };
  return {
    datos: { ...datos, partida: p.partida, paso: p.paso + 1, rachas, cartas, reto: p.reto, directo: deProgreso(copia.directo) ? null : copia.directo, memoria: recordar(aqui, p.partida) },
    progreso: 'copia', rachaPerdida: Boolean(actual),
  };
}

export function trasBorrar(aqui, vacios) {
  const { regalo, hoy, retoHasta } = aqui.cartas;
  return { ...vacios, cartas: { ...vacios.cartas, regalo, hoy, retoHasta }, memoria: recordar(aqui) };
}
