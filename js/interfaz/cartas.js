// Dibujo de las cartas y su entrega, para las pantallas de Rachas, Mis cartas, reto del día y directo.
import { CONFIG } from '../config.js';
import { RAREZAS, entregarCartas } from '../cartas/index.js';
import { fechaReto } from '../reto/index.js';

const { rarezas, usos } = CONFIG.cartas;
export const nombreCarta = (rareza) => rarezas[rareza].nombre;
export const mejoraCarta = (rareza) => `+${Math.round(rarezas[rareza].mejora * 100)} %`;
export const quedan = (n) => (n === 1 ? 'Queda 1 partido' : `Quedan ${n} partidos`);

export function htmlCarta(rareza, quedanUsos = usos) {
  return `<span class="carta ${rareza}"><b>${mejoraCarta(rareza)}</b><small>${nombreCarta(rareza)}</small><i aria-hidden="true">${Array.from({ length: usos }, (_, k) => `<u${k < quedanUsos ? ' class="si"' : ''}></u>`).join('')}</i></span>`;
}

// Cuántas hay de cada tipo, siempre las cuatro. "puestas": Map de jugador a carta, para decir cuántas están ya en el once.
export function htmlExistencias({ lista }, puestas = new Map()) {
  return `<ul class="existencias" aria-label="Tus cartas">${RAREZAS.map((rareza) => {
    const n = lista.filter((c) => c.rareza === rareza).length;
    const en = [...puestas.values()].filter((c) => c.rareza === rareza).length;
    return `<li class="${n ? '' : 'nada'}"><span class="carta ${rareza}"><b>${mejoraCarta(rareza)}</b></span><strong>×${n}</strong><span>${nombreCarta(rareza)}</span><small>${en ? `${en} ${en === 1 ? 'puesta' : 'puestas'}` : ''}</small></li>`;
  }).join('')}</ul>`;
}

// Da las cartas pendientes. Lo que se está viendo en directo espera a que acabe.
export function cobrarCartas({ almacen }) {
  const r = entregarCartas(almacen.datos, { dia: fechaReto(), directo: almacen.datos.directo });
  return r && almacen.guardar({ cartas: r.cartas, reto: r.reto, rachas: r.rachas }) ? r.nuevas : [];
}

const { cara } = CONFIG.cartas;
export function motivoCarta(origen) {
  if (origen.startsWith('nivel')) return `Has llegado al nivel ${origen.slice(5)}`;
  return { reto: 'Reto del día', cara: `Has jugado ${cara.partidos} cara a cara hoy`, torneo: 'Has acabado un torneo', cima: '¡Has superado el nivel 10!' }[origen] ?? '';
}
const cuantasSon = (rareza, n) => (n === 1 ? `una carta ${nombreCarta(rareza).toLowerCase()}` : `${n} cartas ${nombreCarta(rareza).toLowerCase()}`);

export const htmlPremio = (rareza, n = 1, origen = 'reto') => `<section class="premio-carta" role="status">${htmlCarta(rareza)}<div><small>${motivoCarta(origen)}</small><strong>Has ganado ${cuantasSon(rareza, n)}</strong><p>Sube un ${mejoraCarta(rareza).slice(1)} la nota de un jugador en Rachas, durante ${usos} partidos.</p><a href="#/cartas">Ver mis cartas</a></div></section>`;

// Las recién ganadas, una tarjeta por motivo.
export function htmlPremios(nuevas) {
  return [...new Set(nuevas.map((c) => c.origen))].map((o) => { const suyas = nuevas.filter((c) => c.origen === o); return htmlPremio(suyas[0].rareza, suyas.length, o); }).join('');
}
export const textoPremios = (nuevas) => (new Set(nuevas.map((c) => c.origen)).size === 1 ? `${motivoCarta(nuevas[0].origen)}: ${cuantasSon(nuevas[0].rareza, nuevas.length)} para Rachas.` : `Has ganado ${nuevas.length} cartas para Rachas.`);

// Lo que se lleva hecho hoy.
export function avanceHoy({ almacen }) {
  const { hoy } = almacen.datos.cartas;
  const mismo = hoy.dia === fechaReto();
  return { caras: mismo ? Math.min(hoy.caras, cara.partidos) : 0, dados: mismo ? hoy.dados : [] };
}
export function htmlAvanceCara(contexto) {
  const { caras, dados } = avanceHoy(contexto);
  const hecho = dados.includes('cara');
  return `<p class="avance-carta${hecho ? ' hecho' : ''}"><span class="puntos" aria-hidden="true">${Array.from({ length: cara.partidos }, (_, k) => `<i${k < caras ? ' class="si"' : ''}></i>`).join('')}</span>${hecho ? 'Carta de hoy conseguida' : `${caras} de ${cara.partidos} partidos para una carta ${nombreCarta(cara.rareza).toLowerCase()}`}</p>`;
}
