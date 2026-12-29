import { CONFIG } from '../../config.js';
import { crearCampo, crearGuion, crearResumen, estadoEn, figuraPartido } from '../../directo/index.js';
import { apuestasEnVivo, premio } from '../../apuestas/index.js';
import { calcular, coronado, golesPartido, semillaPartido } from '../../torneos/index.js';
import { situacionReto } from '../../reto/index.js';
import { calcularRanking, claveDirecto, rankingVacio } from '../../ranking/index.js';
import { POSICIONES } from '../../datos/formaciones.js';
import { avisarCierre } from '../boleto.js';
import { PROPORCION, crearDibujo } from '../campo2d.js';
import { celebrarCampeon } from '../ceremonia.js';
import { activarSonido, murmurar, sonarGrada, sonarSilbato, sonarUy, temblar, vibrar } from '../efectos.js';
import { COLOR_CARTA, cobrarCartas, htmlMini, htmlPremios, mejoraCarta, nombreCarta } from '../cartas.js';
import { conRarezas, notaCon } from '../../cartas/index.js';
import { entregar } from '../entrega.js';
import { avatar, campo, escudo, listaGoles, nombreEnCampo } from '../componentes.js';
import { avisar, entero, esc, nota3 } from '../util.js';
import { htmlNovedades } from './ranking.js';
import { equipoTorneo } from './torneos.js';

const P = CONFIG.directo;
const ICONOS = { pausa: 'M7 5h3.500v14H7zM13.500 5H17v14h-3.500z', seguir: 'M8 5l11 7-11 7z' };
const ROTULO = { gol: '¡Gol!', parada: 'Parada', fuera: 'Ocasión', poste: '¡Al palo!', bloqueo: 'Bloqueo', corner: 'Córner', falta: 'Falta', fuerajuego: 'Fuera de juego', penaltiGol: 'Gol', penaltiFallo: 'Fallo' };

// Reconstruye el partido guardado. null si no hay o si ya no se puede (torneo borrado, equipo eliminado...).
function leerDirecto({ almacen, equipos, equiposOriginales, configMotor }) {
  const d = almacen.datos.directo;
  if (!d) return null;
  try {
    let a;
    let b;
    let partido;
    let goles;
    let ida = null;
    let semilla;
    let motor;
    let volver;
    let titulo = 'Cara a cara';
    let final = null;
    let vivas = [];
    let pronostico = null; // el del reto del día
    if (d.torneo) {
      const t = almacen.datos.torneos.find((x) => x.id === d.torneo);
      const estado = calcular(t);
      const p = estado.jornadas.flatMap((j) => j.partidos.map((x) => ({ ...x, jornada: j.titulo }))).find((x) => x.id === d.partido);
      partido = p.resultado;
      if (!partido) return null;
      [a, b] = [p.a, p.b].map((id) => equipoTorneo(t, id, equipos));
      goles = golesPartido(t, p);
      if (p.vuelta) ida = p.idaResultado;
      semilla = semillaPartido(t, p.id);
      motor = t.motor;
      titulo = `${t.nombre} · ${p.jornada}`;
      volver = `#/torneo/${t.id}`;
      const { campeon, subcampeon } = (d.corona && coronado(estado)) || {};
      if (campeon) final = [equipoTorneo(t, campeon, equipos), equipoTorneo(t, subcampeon, equipos), t.nombre];
      vivas = apuestasEnVivo({ lista: almacen.datos.apuestas.lista, torneo: t, estado, partido: p, cobros: d.cobros });
    } else {
      ({ partido, goles, semilla } = d);
      const lista = d.reto || d.racha ? equiposOriginales() : equipos;
      [a, b] = [d.a, d.b].map((id) => lista.find((e) => e.id === id));
      motor = d.reto || d.racha ? CONFIG.motor : configMotor();
      volver = d.reto ? '#/reto' : d.racha ? '#/rachas' : '#/cara-a-cara';
      if (d.racha) titulo = `Rachas · Nivel ${almacen.datos.rachas.ultimo.nivel}`;
      if (d.reto) {
        titulo = 'Reto del día';
        pronostico = almacen.datos.reto.find((y) => y.fecha === d.reto)?.pronostico ?? null;
      }
    }
    const guion = crearGuion(partido, goles, a, b, { semilla, parametros: P, pesos: motor.goleadores.pesoPosicion, penaltis: motor.penaltis, ida });
    if (!guion.eventos.every((e) => typeof e.texto === 'string')) return null;
    // Solo para enseñarlas: el guion se narra con las notas de siempre.
    const cartas = new Map(Object.entries(d.cartas ?? {}).filter(([j, r]) => COLOR_CARTA[r] && a.titulares.some((y) => y.id === j)));
    const usos = new Map(Object.entries(d.usos ?? {}).filter(([j, n]) => cartas.has(j) && Number.isInteger(n))); // contando este partido
    return { usos, cartas, d, a, b, semilla, partido, goles, guion, titulo, volver, final, vivas, pronostico };
  } catch {
    return null;
  }
}

// Aviso para seguir viendo un partido que se dejó a medias. torneo: su id, 'reto', 'racha' o nada si es un cara a cara.
export function avisoDirecto(contexto, torneo) {
  const d = contexto.almacen.datos.directo;
  if (!d || (d.reto ? 'reto' : d.racha ? 'racha' : d.torneo) !== torneo) return '';
  const x = leerDirecto(contexto);
  return x && d.reloj < x.guion.duracion ? '<a class="boton seguir-directo" href="#/directo"><i aria-hidden="true"></i>Seguir el partido en directo</a>' : '';
}

export function directo(raiz, contexto) {
  const { almacen } = contexto;
  const x = leerDirecto(contexto);
  if (!x) {
    raiz.innerHTML = '<h1>Partido en directo</h1><div class="vacio"><p>No hay ningún partido en juego.</p><a class="boton" href="#/cara-a-cara">Ir a Cara a cara</a></div>';
    return;
  }
  const { a, b, partido, goles, guion, cartas } = x;
  const conNotas = { a: conRarezas(a, cartas), b }; // las cartas son siempre del equipo del usuario, que es el a
  const cartaDe = (lado, id) => (lado === 'a' ? cartas.get(id) : undefined);
  let reloj = Math.min(Number(x.d.reloj) || 0, guion.duracion);
  let velocidad = P.velocidades.includes(x.d.velocidad) ? x.d.velocidad : 1;
  let enMarcha = reloj < guion.duracion;
  let vistos = 0;
  let acabado = !enMarcha;
  const corto = (e) => esc((a.nombreCorto === b.nombreCorto ? e.nombre : e.nombreCorto).replaceAll('-', '\u2011'));

  raiz.innerHTML = `<div class="titulo-directo"><a class="volver" href="${esc(x.volver)}">‹ Salir</a><div><h1>Partido en directo</h1><small>${esc(x.titulo)}</small></div><p class="boleto-vivo" data-boleto hidden></p></div>
    <div class="directo" data-vista="campo">
      <div class="tablero" style="--club-a:${esc(a.colores[0])};--club-b:${esc(b.colores[0])}">
        <div class="lado">${escudo(a, 48)}<span><i data-color="a"></i>${corto(a)}${a.nombreCorto === b.nombreCorto ? '' : `<small>${esc(a.temporada)}</small>`}</span><p class="marcan" data-marcan="a"></p></div>
        <div class="centro"><strong><span data-goles="a">0</span><i aria-hidden="true">-</i><span data-goles="b">0</span></strong><b data-minuto></b><small data-tramo></small></div>
        <div class="lado">${escudo(b, 48)}<span><i data-color="b"></i>${corto(b)}${a.nombreCorto === b.nombreCorto ? '' : `<small>${esc(b.temporada)}</small>`}</span><p class="marcan" data-marcan="b"></p></div>
        <p class="boleto-vivo" data-boleto hidden></p>
        <progress max="${guion.duracion}" aria-label="Avance del partido"></progress>
      </div>
      <div class="mandos">
        <button class="boton principal" data-pausa></button>
        <button class="boton" data-velocidad></button>
        <button class="boton" data-visor></button>
        <button class="boton" data-final>Ir al final</button>
        <button class="boton" data-sonido></button>
      </div>
      <div id="fin"></div>
      <div class="segmentos pestanas" role="group" aria-label="Partes del directo"><button data-ver="campo">Campo</button><button data-ver="narracion">Narración</button><button data-ver="datos">Estadísticas</button><button data-ver="onces">Onces</button></div>
      <section class="campo-directo">
        <div class="visor" style="aspect-ratio:${PROPORCION}"><canvas role="img" aria-label="Campo"></canvas></div>
        <div class="leyenda"><span data-hacia="derecha"></span><span class="juez"><i data-color="arbitro"></i>Árbitro</span><span data-hacia="izquierda"></span></div>
        <p class="frase" data-frase></p>
      </section>
      <div class="columnas">
        <ol class="narracion" role="log" aria-live="polite" aria-label="Narración"></ol>
        <section class="panel datos-directo"><h2>Estadísticas</h2><div id="datos-directo"></div></section>
      </div>
      <section class="onces-directo" data-once="a">
        <div class="segmentos" role="group" aria-label="Equipo">${[['a', a], ['b', b]].map(([l, e]) => `<button data-lado="${l}">${escudo(e, 22)}${corto(e)}</button>`).join('')}</div>
        <div class="dos-onces">${[['a', a], ['b', b]].map(([l, e]) => `<div class="once-${l}"><h2>${corto(e)} <small>${esc(e.formacion)} · nota ${nota3(conNotas[l].nota)}</small></h2><div data-campo="${l}"></div></div>`).join('')}</div>
        <p class="ayuda">El balón señala a quien ha marcado${cartas.size ? '; el fondo de color, a quien lleva una carta' : ''}. Toca a un jugador para ver su ficha.</p>
      </section>
      <dialog class="hoja" aria-labelledby="nombre-jugador"></dialog>
    </div>`;
  const $ = (s) => raiz.querySelector(s);
  const caja = $('.directo');
  const lista = $('.narracion');
  const guardar = () => almacen.guardar({ directo: { ...x.d, reloj, velocidad } });

  function fila(e) {
    const equipo = e.lado && (e.lado === 'a' ? a : b);
    const goleador = e.tipo === 'gol' && equipo.titulares.find((j) => j.id === e.id);
    const li = document.createElement('li');
    li.className = `${e.tipo} ${e.lado ?? ''}`;
    if (equipo) li.style.setProperty('--club', equipo.colores[0]);
    const tanteo = e.tipo === 'gol' ? `${e.a}-${e.b}` : e.penaltis ? `${e.penaltis.a}-${e.penaltis.b}` : '';
    li.innerHTML = `<time>${e.penaltis ? 'Pen.' : `${e.minuto}'`}</time>${goleador ? avatar(goleador, equipo) : ''}<div>${ROTULO[e.tipo] ? `<b>${e.amarilla ? 'Falta y amarilla <i class="tarjeta" aria-hidden="true"></i>' : ROTULO[e.tipo]}${goleador ? ` ${esc(goleador.nombre)}` : ''}</b><small>${corto(equipo)}</small>` : ''}<p>${esc(e.texto)}</p></div>${tanteo ? `<strong>${tanteo}</strong>` : ''}`;
    return li;
  }

  function pintarDatos(e) {
    const barra = (nombre, k, sufijo = '') => {
      const [m, n] = [e.datos.a[k], e.datos.b[k]];
      return `<div><dt>${nombre}</dt><dd>${m}${sufijo}</dd><dd>${n}${sufijo}</dd><span aria-hidden="true"><i class="a" style="flex:${m || (n ? 0 : 1)}"></i><i class="b" style="flex:${n || (m ? 0 : 1)}"></i></span></div>`;
    };
    $('#datos-directo').innerHTML = `<dl class="comparar">${barra('Posesión', 'posesion', ' %')}${barra('Tiros', 'tiros')}${barra('Tiros a puerta', 'puerta')}${barra('Córners', 'corners')}${barra('Faltas', 'faltas')}${barra('Amarillas', 'amarillas')}${barra('Fueras de juego', 'fueras')}</dl>
      ${listaGoles(goles.slice(0, e.datos.a.goles + e.datos.b.goles), a, b)}`;
  }

  // --- Campo ---
  const visor = $('.visor');
  const lienzo = $('canvas');
  const recreo = crearCampo(guion, a, b, { semilla: x.semilla, parametros: P.campo });
  const dibujo = crearDibujo(lienzo, a, b, partido.penaltis ? P.campo.zoomPenaltis : 1, cartas);
  const calma = matchMedia('(prefers-reduced-motion: reduce)');
  raiz.querySelectorAll('[data-color]').forEach((y) => { y.style.background = dibujo.colores[y.dataset.color]; });
  // Entre un paso del reloj y el siguiente, el campo sigue moviéndose.
  const pendiente = () => (enMarcha && !cargando ? Math.min(1, Math.max(0, performance.now() - antes) / 1000) * velocidad : 0);
  let cambiados = null;
  function pintarCampo() {
    const en3d = tresD?.pintar(Math.min(resumen.duracion, pelicula + pendiente()), { calma: calma.matches });
    const e = en3d ?? recreo.escena(reloj + pendiente());
    if (en3d) {
      const q = e.dueno ?? e.celebra ?? e.tanda?.tira;
      dibujo.rotular(e, { calma: calma.matches, nombre: q && { ...q, ...tresD.enPantalla(e[q.lado][q.i].x, e[q.lado][q.i].y, 2) } });
    } else dibujo.pintar(e, { calma: calma.matches });
    if (e.cambiados === cambiados) return;
    cambiados = e.cambiados; // tras el descanso, cada equipo ataca hacia el otro lado
    const [der, izq] = cambiados ? ['b', 'a'] : ['a', 'b'];
    const punto = (l) => `<i style="background:${dibujo.colores[l]}"></i>`;
    $('[data-hacia=derecha]').innerHTML = `${punto(der)}${corto(der === 'a' ? a : b)} →`;
    $('[data-hacia=izquierda]').innerHTML = `← ${corto(izq === 'a' ? a : b)}${punto(izq)}`;
    lienzo.setAttribute('aria-label', `Partido en directo. ${(der === 'a' ? a : b).nombre} ataca hacia la derecha y ${(der === 'a' ? b : a).nombre}, hacia la izquierda.`);
  }
  // --- Visor 3D: se carga solo si se elige, y si el dispositivo no puede se vuelve al 2D ---
  // El 3D enseña un resumen con su propio tiempo (`pelicula`); el reloj del partido, el marcador y la narración van detrás de él.
  let resumen = null;
  let pelicula = 0;
  let tresD = null;
  let cargando = false;
  function quitar3d() {
    const viejo = tresD;
    tresD = null;
    visor.querySelector('.tres-d')?.remove();
    viejo?.cerrar();
  }
  function elegirVisor(cual, guardarlo = true) {
    if (guardarlo) almacen.guardar({ ajustes: { ...almacen.datos.ajustes, visor: cual } });
    if (cual === '2d') quitar3d();
    else if (!tresD && !cargando) poner3d();
    pintarMandos();
    pintarCampo();
  }
  async function poner3d() {
    cargando = true;
    visor.classList.add('cargando');
    try {
      const { crearVisor3d } = await import('../campo3d.js');
      if (!caja.isConnected || almacen.datos.ajustes.visor !== '3d') return;
      const nuevo = document.createElement('canvas');
      nuevo.className = 'tres-d';
      nuevo.setAttribute('aria-hidden', 'true');
      visor.prepend(nuevo);
      resumen ??= crearResumen(guion, recreo, a, b, { semilla: x.semilla, parametros: P.resumen });
      pelicula = resumen.desde(reloj);
      tresD = crearVisor3d(nuevo, resumen, a, b, { colores: dibujo.colores, parametros: P.campo3d, semilla: x.semilla, cartas: a.titulares.flatMap((j, i) => (cartas.has(j.id) ? [{ i, color: COLOR_CARTA[cartas.get(j.id)][1], brilla: cartas.get(j.id) === 'diamante' }] : [])), alPerder: () => { quitar3d(); if (caja.isConnected) poner3d(); } });
    } catch {
      quitar3d();
      if (caja.isConnected) { avisar('Este dispositivo no puede mostrar el 3D. Sigue el 2D.'); elegirVisor('2d'); }
    } finally {
      cargando = false;
      visor.classList.remove('cargando');
      if (caja.isConnected) { pintarMandos(); pintarCampo(); }
    }
  }
  function animar() {
    if (!caja.isConnected) return;
    if (caja.dataset.vista === 'campo' && enMarcha) pintarCampo();
    requestAnimationFrame(animar);
  }

  // --- Onces ---
  const marcados = (lado) => {
    const cuenta = new Map();
    for (const g of goles.slice(0, golesVistos)) if (g.lado === lado) cuenta.set(g.id, (cuenta.get(g.id) ?? 0) + 1);
    return cuenta;
  };
  let golesVistos = -1;
  // Quién ha marcado y cuándo, debajo de cada equipo en el marcador.
  function pintarMarcadores() {
    for (const [lado, e] of [['a', a], ['b', b]]) {
      const suyos = goles.slice(0, golesVistos).filter((g) => g.lado === lado);
      const ids = [...new Set(suyos.map((g) => g.id))];
      $(`[data-marcan=${lado}]`).innerHTML = ids.map((id) => {
        const j = e.titulares.find((y) => y.id === id);
        return `<span>${cartaDe(lado, id) ? htmlMini(cartaDe(lado, id)) : ''}${esc(j ? nombreEnCampo(j) : '')} <b>${suyos.filter((g) => g.id === id).map((g) => `${g.minuto}'`).join(', ')}</b></span>`;
      }).join('');
    }
    $('.tablero').classList.toggle('con-goles', golesVistos > 0);
  }
  function pintarOnces(cuantos) {
    if (cuantos === golesVistos) return; // solo cambia cuando hay un gol
    golesVistos = cuantos;
    pintarMarcadores();
    for (const [lado, e] of [['a', a], ['b', b]]) $(`[data-campo=${lado}]`).innerHTML = campo(conNotas[lado], `Once de ${esc(e.nombre)}`, marcados(lado), ...(lado === 'a' ? [cartas, x.usos] : []));
  }
  const hoja = $('dialog');
  $('.dos-onces').addEventListener('click', (ev) => {
    const boton = ev.target.closest('[data-jugador]');
    if (!boton) return;
    const lado = boton.closest('[data-campo]').dataset.campo;
    const e = lado === 'a' ? a : b;
    const j = e.titulares.find((y) => y.id === boton.dataset.jugador);
    const suyos = goles.slice(0, golesVistos).filter((g) => g.lado === lado && g.id === j.id);
    const carta = cartaDe(lado, j.id);
    hoja.innerHTML = `<div class="hoja-cabecera">${avatar(j, e)}<div><h2 id="nombre-jugador">${esc(j.nombre)}</h2><p>${POSICIONES[j.posicion]} · ${esc(e.nombre)}</p></div><strong>${nota3(carta ? notaCon(j.nota, carta) : j.nota)}</strong></div>
      ${carta ? `<p>${htmlMini(carta)}Lleva una carta ${nombreCarta(carta).toLowerCase()} (${mejoraCarta(carta)}): su nota pasa de ${nota3(j.nota)} a ${nota3(notaCon(j.nota, carta))}.</p>` : ''}
      <p>${suyos.length ? `Goles en este partido: ${suyos.map((g) => `${g.minuto}'`).join(', ')}.` : 'Sin goles en este partido.'}</p>
      <form method="dialog"><button class="boton principal">Cerrar</button></form>`;
    hoja.showModal();
  });
  hoja.addEventListener('click', (ev) => { if (ev.target === hoja) hoja.close(); });
  const verOnce = (lado) => {
    $('.onces-directo').dataset.once = lado;
    raiz.querySelectorAll('[data-lado]').forEach((y) => y.setAttribute('aria-pressed', y.dataset.lado === lado));
  };
  raiz.querySelectorAll('[data-lado]').forEach((y) => y.addEventListener('click', () => verOnce(y.dataset.lado)));
  verOnce('a');

  function pintarMandos() {
    const texto = enMarcha ? 'Pausa' : 'Seguir';
    $('[data-pausa]').innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="${ICONOS[enMarcha ? 'pausa' : 'seguir']}"/></svg>${texto}`;
    $('[data-velocidad]').textContent = `×${velocidad}`;
    $('[data-velocidad]').setAttribute('aria-label', `Velocidad ×${velocidad}. Cambiar`);
    const es3d = almacen.datos.ajustes.visor === '3d';
    $('[data-visor]').textContent = es3d ? '2D' : '3D';
    $('[data-visor]').setAttribute('aria-label', es3d ? 'Ver el campo en 2D' : 'Ver el campo en 3D');
    const suena = Boolean(almacen.datos.ajustes.sonido);
    $('[data-sonido]').innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path fill="currentColor" d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="${suena ? 'M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.3a8 8 0 0 1 0 11.4' : 'M16 9.5l5 5M21 9.5l-5 5'}"/></svg>`;
    $('[data-sonido]').setAttribute('aria-pressed', suena);
    $('[data-sonido]').setAttribute('aria-label', 'Sonido del partido');
    $('.mandos').hidden = acabado;
  }

  // Las apuestas de este partido, una a una si hay varias, según el marcador que se está viendo.
  let situacion = '';
  function pintarPronostico(e) {
    const { va, texto } = situacionReto(x.pronostico, { a: e.datos.a.goles, b: e.datos.b.goles }, e.terminado);
    if (situacion === `${va}|${texto}`) return;
    situacion = `${va}|${texto}`;
    for (const c of raiz.querySelectorAll('[data-boleto]')) {
      c.hidden = false;
      c.dataset.va = va;
      c.innerHTML = `<i aria-hidden="true">${{ gana: '▲', pierde: '▼', aire: '=' }[va]}</i><span>Tu pronóstico: ${x.pronostico.a}-${x.pronostico.b}</span><b>${texto}</b>`;
    }
  }
  function pintarBoleto(e) {
    if (x.pronostico) pintarPronostico(e);
    if (!x.vivas.length) return;
    const n = Math.floor(reloj / 5) % x.vivas.length;
    const { apuesta, situacion: mirar } = x.vivas[n];
    const noventa = { a: 0, b: 0 };
    for (const y of e.eventos) if (y.tipo === 'gol' && y.minuto <= 90) noventa[y.lado]++;
    // Acabado el partido, si ya está cerrada manda lo que se cobró.
    const cerrada = e.terminado && x.d.cobros?.includes(apuesta.id);
    const va = cerrada ? (apuesta.estado === 'ganada' ? 'gana' : 'pierde') : mirar({ noventa, cerrado: e.terminado || e.minuto > 90, goles: { a: e.datos.a.goles, b: e.datos.b.goles }, penaltis: e.penaltis });
    const texto = cerrada ? { gana: 'Acertada', pierde: 'Fallada' }[va] : { gana: 'Va ganando', pierde: 'Va perdiendo', aire: apuesta.mercado === 'resultado' ? 'Falta un gol' : 'En el aire' }[va];
    const cajas = [...raiz.querySelectorAll('[data-boleto]')]; // una arriba para el iPhone de pie y otra en el marcador; solo se ve una
    const nueva = `${n}|${va}|${texto}`;
    for (const c of cajas) c.classList.toggle('tension', enMarcha && e.minuto >= 80);
    if (nueva === situacion) return;
    const cambia = situacion.startsWith(`${n}|`);
    situacion = nueva;
    for (const c of cajas) {
      c.hidden = false;
      c.dataset.va = va;
      c.innerHTML = `<i aria-hidden="true">${{ gana: '▲', pierde: '▼', aire: '=' }[va]}</i><span>${esc(apuesta.texto)}</span><b>${texto}${va === 'gana' ? ` +${entero(premio(apuesta.importe, apuesta.cuota))}` : ''}</b>`;
      if (cambia && !calma.matches) c.animate?.([{ transform: 'scale(1.06)', filter: 'brightness(1.8)' }, { transform: 'none', filter: 'none' }], { duration: 600, easing: 'ease-out' });
    }
  }

  function pintar(celebrar = true) {
    const e = estadoEn(guion, reloj);
    const nuevos = e.eventos.slice(vistos);
    for (const y of nuevos) lista.prepend(fila(y));
    // El efecto del gol, solo si acaba de entrar (no al volver a un partido empezado).
    if (celebrar && vistos && nuevos.some((y) => y.tipo === 'gol')) {
      const t = $('.tablero');
      t.classList.remove('celebra');
      void t.offsetWidth;
      t.classList.add('celebra');
    }
    if (celebrar && vistos) {
      const tipo = ['gol', 'penaltiGol'].find((t) => nuevos.some((y) => y.tipo === t));
      if (tipo) {
        const fuerza = tipo === 'gol' ? 1 : 0.5;
        sonarGrada(fuerza);
        vibrar(tipo === 'gol' ? P.vibracion.gol : P.vibracion.penalti);
        if (!calma.matches) temblar(visor, fuerza);
      } else if (nuevos.some((y) => ['fuera', 'poste', 'parada', 'penaltiFallo'].includes(y.tipo))) sonarUy();
      const pita = nuevos.findLast((y) => ['silbato', 'falta', 'fuerajuego'].includes(y.tipo));
      if (pita) sonarSilbato(/^Final/.test(pita.texto) ? 3 : 1);
    }
    for (const lado of ['a', 'b']) $(`[data-goles=${lado}]`).textContent = e.datos[lado].goles;
    $('[data-minuto]').textContent = e.terminado ? 'Final' : e.tramo === 'Penaltis' ? (e.penaltis ? `${e.penaltis.a}-${e.penaltis.b}` : '0-0') : `${e.minuto}'`;
    $('[data-tramo]').textContent = e.terminado ? (partido.penaltis ? `Penaltis ${partido.penaltis.a}-${partido.penaltis.b}` : '') : e.tramo;
    $('progress').value = reloj;
    const ultimo = e.eventos.at(-1);
    if (nuevos.length) $('[data-frase]').innerHTML = `<b>${ultimo.penaltis ? 'Pen.' : `${ultimo.minuto}'`}</b> ${esc(ultimo.texto)}`;
    if (nuevos.length || !vistos || !e.parado) pintarDatos(e);
    pintarOnces(e.datos.a.goles + e.datos.b.goles);
    pintarBoleto(e);
    vistos = e.eventos.length;
    return nuevos.length > 0;
  }

  function htmlFigura() {
    const f = figuraPartido(guion, partido, a, b, P.figura);
    const e = { a, b }[f.lado];
    const cuantos = (n, uno, varios) => n && `${n} ${n === 1 ? uno : varios}`;
    const meritos = [cuantos(f.goles, 'gol', 'goles'), cuantos(f.asistencias, 'pase de gol', 'pases de gol'), cuantos(f.paradas, 'parada', 'paradas'), f.aCero && 'portería a cero'].filter(Boolean);
    const [c1, c2] = e.colores;
    return `<section class="panel figura-partido" style="--c1:${esc(c1)};--c2:${esc(c2 ?? c1)}">${avatar(f.jugador, e)}<div><small>Jugador del partido</small><strong>${esc(f.jugador.nombre)}</strong><span>${esc(e.nombre)}</span>${meritos.length ? `<b>${meritos.join(' · ')}</b>` : ''}</div></section>`;
  }

  function terminar() {
    acabado = true;
    enMarcha = false;
    soltar();
    pintarCampo();
    pintarMandos();
    const deRacha = x.d.racha ? `<p class="fin-racha ${partido.ganador === 'a' ? 'gana' : 'pierde'}">${partido.ganador === 'a' ? `¡Nivel ${almacen.datos.rachas.ultimo.nivel} superado!` : 'Fin de la racha'}</p>` : '';
    $('#fin').innerHTML = `${deRacha}${htmlFigura()}${goles.length ? `<section class="panel">${listaGoles(goles, a, b)}</section>` : ''}<a class="boton principal" href="${esc(x.volver)}">${x.d.torneo ? 'Volver al torneo' : x.d.reto ? 'Ver mis puntos' : x.d.racha ? (partido.ganador === 'a' ? 'Avanzar al siguiente nivel' : 'Ver mi racha') : 'Volver a Cara a cara'}</a>`;
    // Las apuestas se cobraron al empezar; se cuentan ahora para no estropear el partido.
    const cerradas = almacen.datos.apuestas.lista.filter((y) => x.d.cobros?.includes(y.id));
    if (almacen.datos.directo) {
      // Hasta ahora este partido no contaba en el ranking: se ve qué cambia al contarlo.
      const guardado = almacen.datos.ranking ?? rankingVacio();
      if (!x.d.racha) $('#fin').insertAdjacentHTML('beforeend', htmlNovedades(contexto, calcularRanking(guardado, claveDirecto(x.d)), calcularRanking(guardado), [a.id, b.id]));
      almacen.guardar({ directo: null });
      const nuevas = cobrarCartas(contexto);
      $('#fin').insertAdjacentHTML('afterbegin', htmlPremios(nuevas));
      // El récord puede quedar más abajo de lo que se ve; si hay copa o cobro, esos avisos mandan.
      const nuevo = $('.nuevo-record small');
      // Primero la copa, luego las cartas y al final el cobro.
      (x.final ? coronar() : Promise.resolve()).then(() => entregar(nuevas, contexto)).then(() => {
        if (nuevo && !x.final && !cerradas.length && caja.isConnected) avisar(`¡Nuevo récord! ${nuevo.textContent}`);
        avisarCierre(cerradas, contexto);
      });
    }
  }
  // Si este partido decidió el título, el campeón levanta la copa. Después del final, para no alargar el partido.
  async function coronar() {
    await new Promise((listo) => { setTimeout(listo, P.esperaCeremonia); });
    if (!caja.isConnected) return;
    const estaba = Boolean(tresD);
    quitar3d(); // un solo visor 3D a la vez
    await celebrarCampeon(contexto, ...x.final);
    if (estaba && caja.isConnected) elegirVisor('3d', false);
  }

  // La pantalla no se apaga mientras se juega, si el teléfono lo permite.
  let vigilia = null;
  const pedir = async () => {
    try {
      vigilia ??= await navigator.wakeLock?.request('screen') ?? null;
      vigilia?.addEventListener('release', () => { vigilia = null; });
      if (!enMarcha || !caja.isConnected) soltar();
    } catch { vigilia = null; }
  };
  const soltar = () => { vigilia?.release().catch(() => {}); vigilia = null; };

  let antes = performance.now();
  function avanzar() {
    const ahora = performance.now();
    const paso = Math.min(1, (ahora - antes) / 1000); // si el teléfono se duerme, el partido espera
    antes = ahora;
    if (!enMarcha || document.hidden) return;
    if (!vigilia) pedir();
    if (cargando) return; // el partido espera a que el 3D esté listo
    if (tresD) {
      pelicula = Math.min(resumen.duracion, pelicula + paso * velocidad);
      reloj = Math.max(reloj, resumen.reloj(pelicula));
      $('[data-frase]').classList.toggle('espera', resumen.toma(pelicula).tipo === 'salida'); // aún no rueda el balón
    } else {
      reloj = Math.min(guion.duracion, reloj + paso * velocidad);
      $('[data-frase]').classList.remove('espera');
    }
    const hayNuevos = pintar();
    if (reloj >= guion.duracion) terminar();
    else if (hayNuevos) guardar();
  }
  const intervalo = setInterval(() => {
    if (caja.isConnected) { avanzar(); murmurar(enMarcha && !document.hidden); return; }
    clearInterval(intervalo);
    murmurar(false);
    medidor.disconnect();
    quitar3d();
    soltar();
  }, 200);

  $('[data-pausa]').addEventListener('click', () => {
    avanzar();
    if (acabado) return;
    enMarcha = !enMarcha;
    if (!enMarcha) { soltar(); guardar(); pintarCampo(); }
    pintarMandos();
  });
  $('[data-velocidad]').addEventListener('click', () => {
    avanzar();
    velocidad = P.velocidades[(P.velocidades.indexOf(velocidad) + 1) % P.velocidades.length];
    guardar();
    pintarMandos();
  });
  $('[data-sonido]').addEventListener('click', () => {
    const sonido = !almacen.datos.ajustes.sonido;
    almacen.guardar({ ajustes: { ...almacen.datos.ajustes, sonido } });
    activarSonido(sonido);
    if (sonido) setTimeout(() => sonarGrada(0.5), 150); // una muestra, para saber que suena
    pintarMandos();
  });
  $('[data-visor]').addEventListener('click', () => { ver('campo'); elegirVisor(almacen.datos.ajustes.visor === '3d' ? '2d' : '3d'); });
  $('[data-final]').addEventListener('click', () => {
    reloj = guion.duracion;
    if (tresD) pelicula = resumen.duracion;
    pintar(false);
    terminar();
  });
  const ver = (cual) => {
    caja.dataset.vista = cual;
    raiz.querySelectorAll('[data-ver]').forEach((y) => y.setAttribute('aria-pressed', y.dataset.ver === cual));
  };
  raiz.querySelectorAll('[data-ver]').forEach((y) => y.addEventListener('click', () => ver(y.dataset.ver)));
  ver('campo');
  activarSonido(Boolean(almacen.datos.ajustes.sonido));
  pintarMandos();
  pintar();
  const medidor = new ResizeObserver(() => { if (lienzo.clientWidth) pintarCampo(); }); // girar el iPhone o volver a la pestaña
  medidor.observe(lienzo);
  if (almacen.datos.ajustes.visor === '3d') elegirVisor('3d', false);
  if (acabado) terminar();
  animar();
}
