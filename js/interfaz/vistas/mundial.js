// Ranking mundial de Rachas.
import { CONFIG } from '../../config.js';
import { disponible, pedir } from '../../online/index.js';
import { NIVELES } from '../../rachas/index.js';
import { escudo } from '../componentes.js';
import { avisar, entero, esc } from '../util.js';

let guardado = null; // { codigo, paso, hora, datos }

const nivel = (tope) => (tope === NIVELES.length ? `Nivel ${tope} superado` : `Nivel ${tope + 1}`);

export async function mundial(raiz, contexto) {
  const { almacen, equiposOriginales } = contexto;
  const { cuenta, directo } = almacen.datos;
  const viendo = Boolean(cuenta && directo?.racha); // tu puesto destriparía el partido que estás viendo
  raiz.innerHTML = `<a class="volver" href="#/rachas">‹ Rachas</a><header class="cabeza-rachas largo"><h1>Ranking mundial</h1><p>Quién ha llegado más lejos en Rachas y cuántas veces.</p></header><section class="panel" data-lista aria-live="polite"><p class="ayuda">Cargando…</p></section>`;
  const caja = raiz.querySelector('[data-lista]');
  if (!disponible()) { caja.innerHTML = '<p>Todavía no está abierto.</p>'; return; }
  let datos;
  try {
    const vale = guardado && guardado.codigo === cuenta?.codigo && guardado.paso === cuenta?.paso && Date.now() - guardado.hora < CONFIG.online.refresco;
    datos = vale ? guardado.datos : await pedir('ranking', {}, cuenta?.codigo);
    if (!vale) guardado = { codigo: cuenta?.codigo, paso: cuenta?.paso, hora: Date.now(), datos };
  } catch (e) {
    if (!caja.isConnected) return;
    caja.innerHTML = `<p>${esc(e.message)}</p><button class="boton principal">Reintentar</button>`;
    caja.querySelector('button').addEventListener('click', () => mundial(raiz, contexto));
    return;
  }
  if (!caja.isConnected) return;
  const equipos = equiposOriginales();
  const { yo } = datos;
  const lista = viendo ? datos.lista.filter((x) => x.apodo !== yo?.apodo) : datos.lista;
  const fila = (x, puesto, mio) => {
    const e = equipos.find((y) => y.id === x.equipo);
    return `<li class="${mio ? 'yo' : ''}${puesto <= 3 ? ` medalla p${puesto}` : ''}"><b class="puesto">${entero(puesto)}</b>${e ? escudo(e, 34) : '<span></span>'}<span><strong>${esc(x.apodo)}</strong><small>${e ? esc(e.nombre.replaceAll('-', '\u2011')) : ''}</small></span><span class="hasta"><b>Nivel ${Math.min(x.tope + 1, NIVELES.length)}</b><small>${x.tope === NIVELES.length ? 'superado ' : ''}${entero(x.veces)} ${x.veces === 1 ? 'vez' : 'veces'}</small></span></li>`;
  };
  const dentro = yo && lista.some((x) => x.apodo === yo.apodo);
  caja.innerHTML = `${viendo ? '<p class="ayuda">Tu puesto sale cuando acabes de ver tu partido.</p>' : ''}
    ${lista.length ? `<ol class="mundial">${lista.map((x, i) => fila(x, i + 1, x.apodo === yo?.apodo)).join('')}</ol>` : '<p>Todavía no hay nadie. El primero que gane un partido se pone líder.</p>'}
    ${!viendo && yo && !dentro ? (yo.puesto ? `<ol class="mundial aparte">${fila(yo, yo.puesto, true)}</ol>` : '<p class="ayuda">Gana un partido de Rachas para entrar en el ranking.</p>') : ''}
    <p class="ayuda">Manda el nivel más alto; si hay empate, las veces que se ha alcanzado, y luego quien llegó antes. El equipo es el de la primera vez.</p>
    ${cuenta ? '' : '<a class="boton principal" href="#/cuenta">Crear mi cuenta</a>'}<button class="boton" data-retar>Retar a mis amigos</button>`;
  caja.querySelector('[data-retar]').addEventListener('click', async () => {
    const url = `${location.origin}${location.pathname}#/mundial`;
    const text = !viendo && yo?.puesto ? `🔥 Voy ${entero(yo.puesto)}.º en el ranking mundial de Rachas de Eternal XI (${nivel(yo.tope).toLowerCase()}). ¿Me superas?` : '🔥 ¿Quién llega al nivel 10 en Rachas de Eternal XI?';
    try {
      if (navigator.share) await navigator.share({ text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); avisar('Copiado. Pégalo donde quieras.'); }
    } catch (e) { if (e.name !== 'AbortError') avisar('No se ha podido compartir en este dispositivo.'); }
  });
}
