// Apuestas con monedas ficticias. No sabe nada de pantallas ni de guardado.
//
// Para añadir un mercado: crear un archivo en mercados/ y apuntarlo en MERCADOS. Contrato:
//   id, nombre, ayuda
//   simulado                       true si su probabilidad sale de simular el torneo
//   existe(torneo, estado)         si ese torneo lo ofrece
//   opciones(contexto)             -> [{ seleccion, texto, ... }]   "seleccion" es un texto único en el mercado
//   probabilidad(contexto, opcion) -> 0..1, cada opción por separado
//   resolver(contexto, seleccion)  -> 'ganada' | 'perdida' | null (sin decidir)
// contexto = { torneo, estado: calcular(torneo), motor, simulacion }
import { CONFIG } from '../config.js';
import { crearMotor } from '../motor/index.js';
import { calcular } from '../torneos/index.js';
import { resultado } from './mercados/resultado.js';
import { campeon } from './mercados/campeon.js';
import { finalista } from './mercados/finalista.js';
import { tercero } from './mercados/tercero.js';
import { clasificado } from './mercados/clasificado.js';

export { calcularCuotas } from './calculo.js';
export { apuestasEnVivo } from './envivo.js';

const MERCADOS = [resultado, campeon, finalista, tercero, clasificado];
export const mercadoPorId = (id) => MERCADOS.find((m) => m.id === id);

export const crearContexto = (torneo, simulacion = null, estado = calcular(torneo)) => ({ torneo, estado, motor: crearMotor(torneo.motor), simulacion });
export const mercadosDe = ({ torneo, estado }) => MERCADOS.filter((m) => m.existe(torneo, estado));

export function cuota(probabilidad, margen) {
  return Math.max(CONFIG.apuestas.cuotaMinima, Math.round(100 / (probabilidad * (1 + margen))) / 100);
}

// { probabilidad, cuota } o null si está cerrada: ya decidida, sin calcular o sin duda posible.
export function ofrecer(contexto, mercado, opcion, margen) {
  if (contexto.estado.terminado || mercado.resolver(contexto, opcion.seleccion)) return null;
  if (mercado.simulado && !contexto.simulacion) return null;
  const probabilidad = mercado.probabilidad(contexto, opcion);
  return probabilidad > 0 && probabilidad < 1 ? { probabilidad, cuota: cuota(probabilidad, margen) } : null;
}

// --- Cuentas ---
// No se guarda el saldo: se deduce de la lista, así no puede descuadrar ni pagarse nada dos veces.
export function balance({ saldoInicial, lista }) {
  const suma = (l, campo) => l.reduce((s, a) => s + a[campo], 0);
  const de = (estado) => lista.filter((a) => a.estado === estado);
  const cerradas = [...de('ganada'), ...de('perdida')];
  return {
    saldo: saldoInicial + suma(lista, 'pago') - suma(lista, 'importe'),
    enJuego: suma(de('abierta'), 'importe'),
    ganancia: suma(cerradas, 'pago') - suma(cerradas, 'importe'),
    abiertas: de('abierta').length, ganadas: de('ganada').length, perdidas: de('perdida').length, anuladas: de('anulada').length,
  };
}

export const premio = (importe, suCuota) => Math.round(importe * suCuota);

// Devuelve las apuestas con la nueva añadida, o lanza un Error con el motivo.
export function apostar(apuestas, contexto, { id, fecha, mercado: idMercado, seleccion, importe, cuota: vista }) {
  const { saldo } = balance(apuestas);
  if (!Number.isInteger(importe) || importe < 1) throw new Error('Escribe un número entero de monedas, desde 1.');
  if (importe > saldo) throw new Error(`No tienes suficientes monedas: te quedan ${saldo}.`);
  if (apuestas.lista.some((a) => a.id === id)) throw new Error('Esa apuesta ya está hecha.');
  const mercado = mercadosDe(contexto).find((m) => m.id === idMercado);
  const opcion = mercado?.opciones(contexto).find((o) => o.seleccion === seleccion);
  const oferta = opcion && ofrecer(contexto, mercado, opcion, apuestas.margen);
  if (!oferta) throw new Error('Esta apuesta ya está cerrada.');
  if (oferta.cuota !== vista) throw new Error('La cuota ha cambiado. Vuelve a abrir la apuesta.');
  const nueva = { id, fecha, torneo: contexto.torneo.id, nombreTorneo: contexto.torneo.nombre, mercado: idMercado, seleccion, texto: opcion.texto, importe, cuota: oferta.cuota, estado: 'abierta', pago: 0 };
  return { ...apuestas, lista: [nueva, ...apuestas.lista] };
}

// Cierra las apuestas abiertas de un torneo que ya estén decididas. Repetirlo no cambia nada.
export function liquidar(apuestas, contexto) {
  const cerradas = [];
  const lista = apuestas.lista.map((a) => {
    if (a.estado !== 'abierta' || a.torneo !== contexto.torneo.id) return a;
    const estado = mercadoPorId(a.mercado)?.resolver(contexto, a.seleccion);
    if (!estado) return a;
    const cerrada = { ...a, estado, pago: estado === 'ganada' ? premio(a.importe, a.cuota) : 0 };
    cerradas.push(cerrada);
    return cerrada;
  });
  return { apuestas: cerradas.length ? { ...apuestas, lista } : apuestas, cerradas };
}

// Al eliminar un torneo, sus apuestas abiertas se devuelven.
export function anular(apuestas, idTorneo) {
  return { ...apuestas, lista: apuestas.lista.map((a) => (a.estado === 'abierta' && a.torneo === idTorneo ? { ...a, estado: 'anulada', pago: a.importe } : a)) };
}

export const reiniciar = ({ margen }) => ({ saldoInicial: CONFIG.apuestas.saldoInicial, margen, lista: [] });
