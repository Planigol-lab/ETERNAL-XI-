// Reglas de los apodos y del código de recuperación. Las usan la app y el servidor.
//
//   limpiarApodo(texto)   -> sin espacios de sobra
//   claveApodo(texto)     -> para comparar: "Pepe", "pépe" y "P3pe" son el mismo
//   errorApodo(texto)     -> por qué no vale, o null
//   limpiarCodigo(texto)  -> el código sin guiones ni espacios, o null si no puede ser uno
//   escribirCodigo(codigo) -> "ABCD-EFGH-JKMN-PQRS"
import { CONFIG } from '../config.js';

const { minimo, maximo } = CONFIG.online.apodo;
const CIFRAS = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b' };
export const LETRAS_CODIGO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin las que se confunden
export const LARGO_CODIGO = 16;

export const limpiarApodo = (t) => String(t ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');
export const claveApodo = (t) => limpiarApodo(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ ._-]/g, '').replace(/[0134578]/g, (c) => CIFRAS[c]);

// Trozos que no se admiten en ningún sitio del apodo. Alguno bueno puede caer: basta con elegir otro.
const PROHIBIDOS = ['puta', 'puto', 'mierda', 'cabron', 'gilipoll', 'maricon', 'marica', 'polla', 'follar', 'zorra', 'subnormal', 'retrasad', 'mongol', 'sudaca', 'negrata', 'panchit', 'hitler', 'nazi', 'violad', 'pedofil', 'pederast', 'fuck', 'shit', 'bitch', 'cunt', 'nigg', 'faggot', 'rape', 'whore', 'penis', 'pene', 'vagina', 'porn', 'terroris', 'eternalxi', 'admin', 'soporte', 'moderador'];
const clavesProhibidas = PROHIBIDOS.map(claveApodo);

export function errorApodo(texto) {
  const apodo = limpiarApodo(texto);
  if ([...apodo].length < minimo || [...apodo].length > maximo) return `El apodo debe tener entre ${minimo} y ${maximo} letras.`;
  if (!/^[A-Za-zÁÉÍÓÚÜÑÇÀÈÒÏáéíóúüñçàèòï0-9 ._-]+$/.test(apodo)) return 'Usa solo letras, números, espacios, puntos y guiones.';
  const clave = claveApodo(apodo);
  if (clave.length < minimo) return 'Pon alguna letra más.';
  return clavesProhibidas.some((p) => clave.includes(p)) ? 'Ese apodo no se puede usar. Prueba con otro.' : null;
}

export function limpiarCodigo(texto) {
  const c = String(texto ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === LARGO_CODIGO && [...c].every((x) => LETRAS_CODIGO.includes(x)) ? c : null;
}
export const escribirCodigo = (c) => c.match(/.{4}/g).join('-');
