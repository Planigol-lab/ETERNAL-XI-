// Salón de la fama: clasificación histórica de equipos y jugadores con todos los partidos jugados.
import { CONFIG } from '../../config.js';
import { calcularRanking, claveDirecto, goleadoresRanking, mediasRanking, novedades, ordenarEquipos, porterosRanking, rankingVacio, rivalidad, rivalidades } from '../../ranking/index.js';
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
// Con guion que no se parte, para que "2009-10" no quede en dos líneas.
const nombre = (e) => esc(e.nombre.replaceAll('-', '\u2011'));
const fecha = (ms) => (ms ? new Date(ms).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '');
// Cada récord: título, dato y explicación. "equipo" da los datos de un id y "jugador" el nombre de una clave.
const RECORDS = {
  goleada: ['Mayor goleada', ({ valor }) => cuantos(Math.floor(valor), 'gol de diferencia', 'goles de diferencia')],
  goles: ['Partido con más goles', ({ valor }) => cuantos(valor, 'gol', 'goles')],
  racha: ['Racha más larga sin perder', ({ valor }) => cuantos(valor, 'partido', 'partidos')],
  jugador: ['Más goles en un partido', ({ valor }) => cuantos(valor, 'gol', 'goles')],
  sorpresa: ['Mayor sorpresa', ({ valor }) => `Ganó con ${decimal(valor, 3)} menos de nota`],
};
function detalleRecord(clave, x, equipo, jugador) {
  const p = x.partido;
  const partido = p && `${nombre(equipo(p.a))} ${p.golesA}-${p.golesB} ${nombre(equipo(p.b))}`;
  if (clave === 'racha') return `<b>${nombre(equipo(x.equipo))}</b>`;
  if (clave === 'jugador') return `<b>${esc(jugador(x.jugador))}</b><span>${partido}</span>`;
  return `<b>${partido}</b>`;
}

// Qué ha cambiado en el ranking con lo que se acaba de jugar. "antes" y "despues" salen de calcularRanking().
export function htmlNovedades(contexto, antes, despues, ids = []) {
  if (antes.partidos === despues.partidos) return ids.length ? '<p class="ayuda">Este partido ya contaba en tu ranking: es la misma semilla.</p>' : '';
  const equipo = (id) => equipoActual(contexto, despues.equipos.find((e) => e.id === id));
  const jugador = (clave) => despues.jugadores.find((j) => j.clave === clave).nombre;
  const { records, puestos } = novedades(antes, despues, ids);
  const movimiento = ({ id, antes: de, ahora, de: total }) => {
    const [clase, signo, texto] = !de ? ['sube', '★', `entra en el ranking: ${ahora}.º de ${total}`] : ahora < de ? ['sube', '▲', `sube del ${de}.º al ${ahora}.º`] : ahora > de ? ['baja', '▼', `baja del ${de}.º al ${ahora}.º`] : ['', '=', `sigue ${ahora}.º`];
    return `<li class="${clase}"><i aria-hidden="true">${signo}</i><span><b>${nombre(equipo(id))}</b> ${texto}</span></li>`;
  };
  if (!records.length && !puestos.length) return '';
  return `<section class="panel novedades">${records.map((k) => `<div class="nuevo-record"><strong>¡Nuevo récord!</strong><small>${RECORDS[k][0]} · ${RECORDS[k][1](despues.records[k])}</small>${detalleRecord(k, despues.records[k], equipo, jugador)}</div>`).join('')}
    ${puestos.length ? `<h2>Tu ranking</h2><ul>${puestos.map(movimiento).join('')}</ul>` : ''}<a href="#/ranking">Ver el Salón de la fama</a></section>`;
}

// Lo que se estaba viendo. Se abre por porcentaje y por media: por totales ganaría siempre quien más juega (lo pidió el usuario).
const visto = { parte: 'equipos', orden: 'porcentaje', jugadores: 'media', todos: false, a: null, b: null };

// El partido en directo ya está guardado, pero no se cuenta hasta que se acaba de ver.
const leer = ({ almacen }) => calcularRanking(almacen.datos.ranking ?? rankingVacio(), claveDirecto(almacen.datos.directo));

// Como es ahora; si se borró, como era al jugar.
const equipoActual = (contexto, e) => contexto.equipos.find((x) => x.id === e.id) ?? e;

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
    raiz.innerHTML = '<h1>Salón de la fama</h1><div class="vacio"><p>Cada partido que juegues quedará aquí para siempre: victorias, títulos y goleadores.</p><a class="boton principal" href="#/cara-a-cara">Jugar un partido</a></div>';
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

  const equipo = (id) => equipoActual(contexto, r.equipos.find((e) => e.id === id));
  function parteRecords() {
    const tarjeta = ([k, [titulo, dato]]) => {
      const x = r.records[k];
      if (!x) return '';
      const p = x.partido;
      return `<li class="panel"><h2>${titulo}</h2><div class="escudos">${(p ? [p.a, p.b] : [x.equipo]).map((id) => escudo(equipo(id), 40)).join('')}</div><strong>${dato(x)}</strong>${detalleRecord(k, x, equipo, (c) => r.jugadores.find((j) => j.clave === c).nombre)}${p ? `<small>${fecha(p.fecha)}</small>` : ''}</li>`;
    };
    return `<ul class="records">${Object.entries(RECORDS).map(tarjeta).join('')}</ul><p class="ayuda">Para quitar un récord hay que superarlo: igualarlo no basta.</p>`;
  }

  // El partido en directo tampoco cuenta aquí hasta que acaba.
  const guardado = contexto.almacen.datos.ranking;
  const oculto = claveDirecto(directo);
  function parteRivalidades() {
    const todas = rivalidades(guardado, oculto);
    const esta = (id) => r.equipos.some((e) => e.id === id);
    if (!esta(visto.a) || !esta(visto.b) || visto.a === visto.b) [visto.a, visto.b] = [todas[0].a, todas[0].b];
    const [a, b] = [equipo(visto.a), equipo(visto.b)];
    const lista = r.equipos.map((e) => equipo(e.id)).sort((x, y) => x.nombre.localeCompare(y.nombre, 'es'));
    const elegir = (lado, e) => `<label class="lado-${lado}">${escudo(e, 56)}<span class="elegido"><strong>${esc(e.nombreCorto)}</strong><small>${esc(e.temporada)} ▾</small></span><select name="${lado}" aria-label="${lado === 'a' ? 'Primer' : 'Segundo'} equipo">${lista.map((x) => `<option value="${esc(x.id)}"${x.id === e.id ? ' selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></label>`;
    const d = rivalidad(guardado, visto.a, visto.b, oculto);
    const manda = d.victoriasA === d.victoriasB ? 'Están igualados.' : `Manda ${nombre(d.victoriasA > d.victoriasB ? a : b)}.`;
    const goleador = (j) => {
      const e = equipo(j.equipo);
      const ficha = e.plantilla?.find((x) => j.clave === x.id || j.clave.endsWith(`/${x.id}`)) ?? { nombre: j.nombre };
      return `<li>${avatar(ficha, e)}<span class="fila-texto"><b>${esc(j.nombre)}</b><small>${nombre(e)}</small></span><span class="goles"><b>${j.goles}</b><small>${j.goles === 1 ? 'gol' : 'goles'}</small></span></li>`;
    };
    const jugar = vivos(visto.a, visto.b) ? '<button class="boton principal" data-enfrentar>Jugar otra vez</button>' : '';
    return `<section class="panel"><div class="selector rival">${elegir('a', a)}<span aria-hidden="true">vs</span>${elegir('b', b)}</div>
      ${d.partidos.length ? `<div class="barra-1x2" aria-hidden="true"><i class="a" style="flex:${d.victoriasA}"></i><i class="x" style="flex:${d.empates}"></i><i class="b" style="flex:${d.victoriasB}"></i></div>
      <dl class="valores-1x2"><div class="a"><dt>${cuantosTexto(d.victoriasA)}</dt><dd>${d.victoriasA}</dd></div><div class="x"><dt>${d.empates === 1 ? 'Empate' : 'Empates'}</dt><dd>${d.empates}</dd></div><div class="b"><dt>${cuantosTexto(d.victoriasB)}</dt><dd>${d.victoriasB}</dd></div></dl>
      <p><b>${manda}</b> ${cuantos(d.partidos.length, 'partido', 'partidos')}, goles ${d.golesA}-${d.golesB}.</p>${jugar}</section>
      <div class="columnas"><section class="panel"><h2>Sus partidos</h2><ul class="cruces">${d.partidos.slice(0, CONFIG.ranking.enfrentamientos).map((p) => `<li><small>${fecha(p.fecha)}</small><b>${p.golesA}-${p.golesB}</b><small>${p.penaltis ? `Penaltis ${p.penaltis}` : ''}</small></li>`).join('')}</ul>${d.partidos.length > CONFIG.ranking.enfrentamientos ? `<p class="ayuda">Los ${CONFIG.ranking.enfrentamientos} últimos de ${d.partidos.length}.</p>` : ''}</section>
      <section class="panel"><h2>Sus goleadores</h2>${d.goleadores.length ? `<ol class="goleadores">${d.goleadores.slice(0, 5).map(goleador).join('')}</ol>` : '<p>Sin goles entre ellos.</p>'}</section></div>`
    : `<p>Todavía no se han enfrentado.</p>${jugar.replace('Jugar otra vez', 'Enfrentarlos')}</section>`}
      <section><h2>Los que más se han enfrentado</h2><ul class="lista">${todas.slice(0, CONFIG.ranking.rivalidades).map((p) => { const [x, y] = [equipo(p.a), equipo(p.b)]; return `<li><button class="fila" data-rivales="${esc(`${p.a}|${p.b}`)}">${escudo(x, 32)}${escudo(y, 32)}<span class="fila-texto">${nombre(x)} y ${nombre(y)}</span><span class="goles"><b>${p.veces}</b></span></button></li>`; }).join('')}</ul></section>`;
  }
  const vivos = (...ids) => ids.every((id) => contexto.equipos.some((e) => e.id === id));
  const cuantosTexto = (n) => (n === 1 ? 'Victoria' : 'Victorias');

  function pintar() {
    raiz.innerHTML = `<h1>Salón de la fama</h1>
      <p class="cuenta">${cuantos(r.partidos, 'partido', 'partidos')} · ${cuantos(r.goles, 'gol', 'goles')} · ${cuantos(r.equipos.length, 'equipo', 'equipos')}</p>
      ${directo ? '<p class="ayuda">El partido que tienes en directo contará cuando acabe.</p>' : ''}
      ${grupo('parte', 'Partes del Salón de la fama', [['equipos', 'Equipos'], ['jugadores', 'Jugadores'], ['records', 'Récords'], ['rivalidades', 'Rivales']])}
      ${{ equipos: parteEquipos, jugadores: parteJugadores, records: parteRecords, rivalidades: parteRivalidades }[visto.parte]()}
      <p class="ayuda">Cuentan los partidos de torneos y de Cara a cara. No cuentan las simulaciones de muchos partidos ni repetir un partido con la misma semilla. Se guarda solo en este dispositivo y va en tu copia de seguridad.</p>`;
  }
  raiz.onclick = (ev) => {
    const b = ev.target.closest('button');
    if (!b || !raiz.querySelector('[data-parte]')) return;
    const clave = ['parte', 'orden', 'jugadores'].find((k) => b.dataset[k]);
    if (clave) { visto[clave] = b.dataset[clave]; visto.todos = false; } else if ('todos' in b.dataset) visto.todos = true;
    else if (b.dataset.rivales) {
      [visto.a, visto.b] = b.dataset.rivales.split('|');
      scrollTo(0, 0);
    } else if ('enfrentar' in b.dataset) {
      const { almacen } = contexto;
      almacen.guardar({ caraACara: { ...almacen.datos.caraACara, a: visto.a, b: visto.b } });
      location.hash = '#/cara-a-cara';
      return;
    }
    else return;
    pintar();
    if (clave) raiz.querySelector(`[data-${clave}="${visto[clave]}"]`).focus({ preventScroll: true });
  };
  raiz.onchange = (ev) => {
    const { name, value } = ev.target;
    if (!['a', 'b'].includes(name)) return;
    const otro = name === 'a' ? 'b' : 'a';
    // Si eliges el mismo equipo en los dos lados, se intercambian.
    if (value === visto[otro]) visto[otro] = visto[name];
    visto[name] = value;
    pintar();
    raiz.querySelector(`[name=${name}]`).focus({ preventScroll: true });
  };
  pintar();
}
