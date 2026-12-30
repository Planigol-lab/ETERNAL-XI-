// Dibujo de las cartas y su entrega, para las pantallas de Rachas, Mis cartas, reto del día y directo.
import { CONFIG } from '../config.js';
import { RAREZAS, entregarCartas, premiosGrupo } from '../cartas/index.js';
import { entregarPendiente } from '../online/index.js';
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
// Con cuenta online las reparte el servidor: aquí solo se enseña el premio del último partido y se le pide el resto.
export function cobrarCartas(contexto) {
  const { almacen } = contexto;
  if (almacen.datos.cuenta) {
    const p = entregarPendiente(almacen.datos);
    const nuevas = p && almacen.guardar(p.cambios) ? p.nuevas : [];
    contexto.cobrarOnline();
    return nuevas;
  }
  const r = entregarCartas(almacen.datos, { dia: fechaReto(), directo: almacen.datos.directo });
  return r && almacen.guardar({ cartas: r.cartas, reto: r.reto, rachas: r.rachas }) ? r.nuevas : [];
}

const { cara } = CONFIG.cartas;
export function motivoCarta(origen) {
  if (origen.startsWith('nivel')) return `Has llegado al nivel ${origen.slice(5)}`;
  return { regalo: 'Regalo de bienvenida', reto: 'Reto del día', cara: `Has jugado ${cara.partidos} cara a cara hoy`, torneo: 'Has acabado un torneo', cima: '¡Has superado el nivel 10!' }[origen] ?? '';
}
// ['diamante', 'diamante', 'oro'] -> [['diamante', 2], ['oro', 1]]
const contar = (lista) => [...new Set(lista)].map((r) => [r, lista.filter((x) => x === r).length]);
// "2 diamantes y 1 oro"; si son todas iguales, "una carta oro" o "3 cartas diamante".
export const textoCartas = (lista) => contar(lista).map(([r, n]) => `${n} ${nombreCarta(r).toLowerCase()}${n > 1 ? 's' : ''}`).join(', ').replace(/, ([^,]*)$/, ' y $1');
export const cuantasSon = (lista) => (new Set(lista).size > 1 ? `${lista.length} cartas: ${textoCartas(lista)}` : `${lista.length === 1 ? 'una carta' : `${lista.length} cartas`} ${nombreCarta(lista[0]).toLowerCase()}`);
// Cartas pequeñas con su cantidad, para las tablas de premios.
export const htmlFichas = (lista) => `<span class="fichas">${contar(lista).map(([r, n]) => `<span class="carta ${r}" role="img" aria-label="${n} ${nombreCarta(r).toLowerCase()}"><b>×${n}</b></span>`).join('')}</span>`;

export function htmlPremio(lista, origen = 'reto') {
  const distintas = contar(lista);
  const varias = distintas.length > 1;
  const [[primera, n]] = distintas;
  return `<section class="premio-carta${varias ? ' varias' : ''}" role="status">${varias ? htmlFichas([...lista].sort((x, y) => RAREZAS.indexOf(y) - RAREZAS.indexOf(x))) : `<div class="abanico"><span>${htmlCarta(primera)}${n > 1 ? `<em>×${n}</em>` : ''}</span></div>`}<div><small>${motivoCarta(origen)}</small><strong>Has ganado ${cuantasSon(lista)}</strong><p>${distintas.length === 1 ? `Sube un ${mejoraCarta(lista[0]).slice(1)}` : 'Suben'} la nota de un jugador en Rachas, durante ${usos} partidos.</p><a href="#/cartas">Ver mis cartas</a></div></section>`;
}
// Las recién ganadas, una tarjeta por motivo.
const porMotivo = (nuevas) => [...new Set(nuevas.map((c) => c.origen))].map((o) => [o, nuevas.filter((c) => c.origen === o).map((c) => c.rareza)]);
export const htmlPremios = (nuevas) => porMotivo(nuevas).map(([o, lista]) => htmlPremio(lista, o)).join('');
export const motivosCartas = (nuevas) => { const m = porMotivo(nuevas); return m.length === 1 ? motivoCarta(m[0][0]) : 'Cartas para Rachas'; };

// Partido en directo de Rachas. Colores para dibujar en el campo: [claro, fuerte].
export const COLOR_CARTA = { bronce: ['#f0b27e', '#c9793a'], plata: ['#ffffff', '#c3ced9'], oro: ['#ffe27a', '#ffb81f'], diamante: ['#c9f3ff', '#4fcbff'] };
// Carta en miniatura, junto a un nombre.
export const htmlMini = (rareza) => `<i class="mini-carta ${rareza}" role="img" aria-label="Carta ${nombreCarta(rareza).toLowerCase()}"></i>`;

// Durante la racha, debajo de los niveles: qué se gana en cada uno. "nivel": el que se está jugando; se resalta el próximo premio.
export function htmlTiraPremios(grupo, nivel) {
  const premios = premiosGrupo(grupo);
  const proximo = premios.find((p) => p.clave === 'cima' || p.nivel > nivel);
  return `<ul class="tira-premios" aria-label="Premios de esta racha">${premios.map((p) => {
    const ganado = p.clave !== 'cima' && p.nivel <= nivel; // ya en esta racha
    return `<li class="${ganado ? 'dado' : p === proximo ? 'proximo' : ''}"><b>${p.clave === 'cima' ? `Superar ${p.nivel}` : `Nivel ${p.nivel}`}</b>${htmlFichas(p.cartas)}<small>${ganado ? '✓ Ganado' : textoCartas(p.cartas)}</small></li>`;
  }).join('')}</ul>`;
}

// Premios de Rachas con un equipo de ese grupo.
export function htmlPremiosGrupo(grupo) {
  return `<ul class="tabla-premios">${premiosGrupo(grupo).map((p) => `<li><span>${p.clave === 'cima' ? `Superar el ${p.nivel}` : `Nivel ${p.nivel}`}</span>${htmlFichas(p.cartas)}</li>`).join('')}</ul>`;
}

// Lo que se lleva hecho hoy. atrasada: la fecha del dispositivo es anterior a la del último premio y no cuenta.
export const FECHA_ATRASADA = 'Las cartas de este día ya se han repartido. Revisa la fecha del dispositivo.';
export function avanceHoy({ almacen }) {
  const { hoy } = almacen.datos.cartas;
  const dia = fechaReto();
  const mismo = hoy.dia === dia;
  return { caras: mismo ? Math.min(hoy.caras, cara.partidos) : 0, dados: mismo ? hoy.dados : [], atrasada: dia < hoy.dia };
}
export function htmlAvanceCara(contexto) {
  const { caras, dados, atrasada } = avanceHoy(contexto);
  if (atrasada) return `<p class="avance-carta">${FECHA_ATRASADA}</p>`;
  const hecho = dados.includes('cara');
  return `<p class="avance-carta${hecho ? ' hecho' : ''}"><span class="puntos" aria-hidden="true">${Array.from({ length: cara.partidos }, (_, k) => `<i${k < caras ? ' class="si"' : ''}></i>`).join('')}</span>${hecho ? 'Carta de hoy conseguida' : `${caras} de ${cara.partidos} partidos para una carta ${nombreCarta(cara.rareza).toLowerCase()}`}</p>`;
}
