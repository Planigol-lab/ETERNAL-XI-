// Salón de la fama: clasificación histórica de equipos y jugadores con todos los partidos jugados.
import { CONFIG } from '../../config.js';
import { calcularRanking, claveDirecto, goleadoresRanking, mediasRanking, ordenarEquipos, porterosRanking, rankingVacio } from '../../ranking/index.js';
import { avatar, escudo } from '../componentes.js';
import { decimal, entero, esc, porcentaje } from '../util.js';

const cuantos = (n, uno, varios) => `${entero(n)} ${n === 1 ? uno : varios}`;
const historial = (e) => `${e.victorias} G · ${e.empates} E · ${e.derrotas} P`;
const ORDENES = {
  porcentaje: { nombre: '% ganados', dato: (e) => porcentaje(e.victorias / e.pj), texto: (e) => cuantos(e.pj, 'partido', 'partidos'), ayuda: `Los equipos con menos de ${CONFIG.ranking.minimoPartidos} partidos van detrás.` },
  victorias: { nombre: 'Victorias', dato: (e) => entero(e.victorias), texto: (e) => (e.victorias === 1 ? 'victoria' : 'victorias'), ayuda: 'Una eliminatoria que se decide por penaltis cuenta como empate.' },
  titulos: { nombre: 'Títulos', dato: (e) => entero(e.titulos), texto: (e) => (e.titulos === 1 ? 'título' : 'títulos'), ayuda: 'Torneos ganados.' },
  puntos: { nombre: 'Puntos', dato: (e) => entero(Math.round(e.puntos)), texto: () => 'puntos', ayuda: 'Puntos Eternal: cada equipo empieza según su nota. Ganar a uno mejor da muchos puntos y ganar a uno flojo, pocos. Al perder se restan.' },
};
// Lo que se estaba viendo. Se abre por porcentaje y por media: por totales ganaría siempre quien más juega (lo pidió el usuario).
const visto = { parte: 'equipos', orden: 'porcentaje', jugadores: 'media', todos: false };

// El partido en directo ya está guardado, pero no se cuenta hasta que se acaba de ver.
const leer = ({ almacen }) => calcularRanking(almacen.datos.ranking ?? rankingVacio(), claveDirecto(almacen.datos.directo));

// Como es ahora; si se borró, como era al jugar.
const equipoActual = (contexto, e) => contexto.equipos.find((x) => x.id === e.id) ?? e;

// Botón de la portada.
export function accesoRanking(contexto) {
  const { equipos, partidos } = leer(contexto);
  const [primero] = ordenarEquipos(equipos, 'porcentaje');
  return `<a class="fila acceso-ranking" href="#/ranking"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20v-7h6v7M9 20V6h6v14M15 20v-10h6v10zM3 20h12"/></svg>
    <span class="fila-texto"><b>Salón de la fama</b><small>${primero ? `1.º ${esc(primero.nombre)}, ${porcentaje(primero.victorias / primero.pj)} de victorias · ${cuantos(partidos, 'partido', 'partidos')}` : 'Juega y empieza tu ranking'}</small></span><i aria-hidden="true">›</i></a>`;
}

// Historial de un equipo, para su ficha.
export function historialEquipo(contexto, id) {
  const r = leer(contexto);
  const e = r.equipos.find((x) => x.id === id);
  if (!e) return '';
  const puesto = ordenarEquipos(r.equipos, 'porcentaje').indexOf(e) + 1;
  const [mejor] = [...e.goleadores].sort((x, y) => y[1] - x[1]);
  const datos = [
    ['Puesto', `${puesto}.º de ${r.equipos.length} por % de victorias`],
    ['Partidos', `${entero(e.pj)}: ${historial(e)} (${porcentaje(e.victorias / e.pj)} ganados)`],
    ['Goles', `${entero(e.goles)} a favor, ${entero(e.encajados)} en contra`],
    ['Títulos', entero(e.titulos)],
    ...(mejor ? [['Máximo goleador', `${esc(r.jugadores.find((j) => j.clave === mejor[0]).nombre)} (${mejor[1]})`]] : []),
  ];
  return `<section class="panel"><h2>Tu historial</h2><dl class="datos">${datos.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl><a class="boton" href="#/ranking">Ver el Salón de la fama</a></section>`;
}

export function ranking(raiz, contexto) {
  const r = leer(contexto);
  const { directo } = contexto.almacen.datos;
  visto.todos = false;
  if (!r.partidos) {
    raiz.innerHTML = '<a class="volver" href="#/inicio">‹ Inicio</a><h1>Salón de la fama</h1><div class="vacio"><p>Cada partido que juegues quedará aquí para siempre: victorias, títulos y goleadores.</p><a class="boton principal" href="#/cara-a-cara">Jugar un partido</a></div>';
    return;
  }
  const grupo = (clave, etiqueta, opciones) => `<div class="segmentos pestanas" role="group" aria-label="${etiqueta}">${opciones.map(([v, t]) => `<button data-${clave}="${v}" aria-pressed="${visto[clave] === v}">${t}</button>`).join('')}</div>`;
  const recortar = (lista) => (visto.todos ? lista : lista.slice(0, CONFIG.ranking.primeros));
  const verTodos = (lista) => (recortar(lista).length < lista.length ? `<button class="boton" data-todos>Ver los ${entero(lista.length)}</button>` : '');

  function parteEquipos() {
    const o = ORDENES[visto.orden];
    const lista = ordenarEquipos(r.equipos, visto.orden);
    const fila = (e, i) => {
      const x = equipoActual(contexto, e);
      const dentro = `<span class="puesto">${i + 1}</span>${escudo(x, 38)}<span class="fila-texto"><b>${esc(x.nombreCorto)} <small>${esc(x.temporada)}</small></b><small>${historial(e)} · ${entero(e.goles)}-${entero(e.encajados)}</small></span><span class="goles"><b>${o.dato(e)}</b><small>${o.texto(e)}</small></span>`;
      return `<li>${x === e ? `<div class="fila">${dentro}</div>` : `<a class="fila" href="#/equipo/${esc(e.id)}">${dentro}</a>`}</li>`;
    };
    const puesto = (n) => { const x = equipoActual(contexto, lista[n - 1]); return `<li class="p${n}"><div>${escudo(x, n === 1 ? 60 : 44)}<b>${esc(x.nombreCorto)}</b><small>${esc(x.temporada)}</small></div><span>${n}.º</span></li>`; };
    return `${grupo('orden', 'Ordenar por', Object.entries(ORDENES).map(([v, x]) => [v, x.nombre]))}
      ${lista.length > 2 ? `<ol class="podio" aria-label="Los tres primeros">${[2, 1, 3].map(puesto).join('')}</ol>` : ''}
      <ol class="lista ranking">${recortar(lista).map(fila).join('')}</ol>${verTodos(lista)}<p class="ayuda">${o.ayuda} G, ganados; E, empatados; P, perdidos.</p>`;
  }

  function parteJugadores() {
    const media = visto.jugadores === 'media';
    const goles = visto.jugadores !== 'porteros';
    const lista = (media ? mediasRanking : goles ? goleadoresRanking : porterosRanking)(r.jugadores);
    const fila = (j, i) => {
      const suyos = [...j.equipos].sort((x, y) => y[1] - x[1]).map(([id]) => equipoActual(contexto, r.equipos.find((e) => e.id === id)));
      const ficha = suyos.flatMap((e) => e.plantilla ?? []).find((x) => j.clave === x.id || j.clave.endsWith(`/${x.id}`)) ?? { nombre: j.nombre };
      const otros = suyos.length - 1;
      return `<li class="fila"><span class="puesto">${i + 1}</span>${avatar(ficha, suyos[0])}<span class="fila-texto"><b>${esc(j.nombre)}</b><small>${esc(suyos[0].nombre)}${otros ? ` y ${otros} más` : ''}<br>${goles ? media ? `${cuantos(j.goles, 'gol', 'goles')} en ${cuantos(j.pj, 'partido', 'partidos')}` : `${decimal(j.goles / j.pj)} por partido` : `${cuantos(j.porteria, 'partido', 'partidos')}, ${j.aCero} a cero`}</small></span>
        <span class="goles">${media ? `<b>${decimal(j.goles / j.pj)}</b><small>por partido</small>` : goles ? `<b>${entero(j.goles)}</b><small>${j.goles === 1 ? 'gol' : 'goles'}</small>` : `<b>${decimal(j.encajados / j.porteria)}</b><small>${cuantos(j.encajados, 'gol', 'goles')}</small>`}</span></li>`;
    };
    const vacio = goles ? 'Todavía no hay goles.' : `Para entrar hay que haber jugado al menos ${CONFIG.ranking.minimoPartidos} partidos.`;
    return `${grupo('jugadores', 'Tipo de jugador', [['media', 'Goles/partido'], ['goles', 'Goles'], ['porteros', 'Porteros']])}
      ${lista.length ? `<ol class="lista ranking">${recortar(lista).map(fila).join('')}</ol>${verTodos(lista)}` : `<p class="vacio">${vacio}</p>`}
      <p class="ayuda">Cada jugador suma lo que ha hecho en todos sus equipos. ${media ? `Los que tienen menos de ${CONFIG.ranking.minimoPartidos} partidos van detrás. ` : ''}${goles ? 'Los goles de las tandas de penaltis no cuentan.' : `Goles encajados por partido, con al menos ${CONFIG.ranking.minimoPartidos} partidos.`}</p>`;
  }

  function pintar() {
    raiz.innerHTML = `<a class="volver" href="#/inicio">‹ Inicio</a><h1>Salón de la fama</h1>
      <p class="cuenta">${cuantos(r.partidos, 'partido', 'partidos')} · ${cuantos(r.goles, 'gol', 'goles')} · ${cuantos(r.equipos.length, 'equipo', 'equipos')}</p>
      ${directo ? '<p class="ayuda">El partido que tienes en directo contará cuando acabe.</p>' : ''}
      ${grupo('parte', 'Partes del Salón de la fama', [['equipos', 'Equipos'], ['jugadores', 'Jugadores']])}
      ${visto.parte === 'equipos' ? parteEquipos() : parteJugadores()}
      <p class="ayuda">Cuentan los partidos de torneos y de Cara a cara. No cuentan las simulaciones de muchos partidos ni repetir un partido con la misma semilla. Se guarda solo en este dispositivo y va en tu copia de seguridad.</p>`;
  }
  raiz.onclick = (ev) => {
    const b = ev.target.closest('button');
    if (!b || !raiz.querySelector('.ranking, [data-parte]')) return;
    const clave = ['parte', 'orden', 'jugadores'].find((k) => b.dataset[k]);
    if (clave) { visto[clave] = b.dataset[clave]; visto.todos = false; } else if ('todos' in b.dataset) visto.todos = true;
    else return;
    pintar();
    if (clave) raiz.querySelector(`[data-${clave}="${visto[clave]}"]`).focus({ preventScroll: true });
  };
  pintar();
}
