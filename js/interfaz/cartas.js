// Dibujo de las cartas y su entrega, para las pantallas de Rachas, Mis cartas, reto del día y directo.
import { CONFIG } from '../config.js';
import { entregarRetos } from '../cartas/index.js';

const { rarezas, usos } = CONFIG.cartas;
export const nombreCarta = (rareza) => rarezas[rareza].nombre;
export const mejoraCarta = (rareza) => `+${Math.round(rarezas[rareza].mejora * 100)} %`;
export const quedan = (n) => (n === 1 ? 'Queda 1 partido' : `Quedan ${n} partidos`);

export function htmlCarta(rareza, quedanUsos = usos) {
  return `<span class="carta ${rareza}"><b>${mejoraCarta(rareza)}</b><small>${nombreCarta(rareza)}</small><i aria-hidden="true">${Array.from({ length: usos }, (_, k) => `<u${k < quedanUsos ? ' class="si"' : ''}></u>`).join('')}</i></span>`;
}

// Da las cartas pendientes. El reto que se está viendo en directo espera a que acabe.
export function cobrarCartas({ almacen }) {
  const r = entregarRetos(almacen.datos, almacen.datos.directo?.reto);
  return r && almacen.guardar({ cartas: r.cartas, reto: r.reto }) ? r.nuevas : [];
}

export const htmlPremio = (rareza) => `<section class="premio-carta" role="status">${htmlCarta(rareza)}<div><strong>Has ganado una carta ${nombreCarta(rareza).toLowerCase()}</strong><p>Sube un ${mejoraCarta(rareza).slice(1)} la nota de un jugador en Rachas, durante ${usos} partidos.</p><a href="#/cartas">Ver mis cartas</a></div></section>`;
