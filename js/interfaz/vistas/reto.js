// Pantalla del reto del día: pronóstico obligatorio, partido y puntos. Y la tarjeta que lo anuncia en Inicio.
import { CONFIG } from '../../config.js';
import { apuntarCara, rankingVacio } from '../../ranking/index.js';
import { apuntarReto, faltaReto, fechaReto, jugarReto, motorReto, pronosticoCompleto, resumenReto, retoDe } from '../../reto/index.js';
import { escudo, listaGoles, nombreEnCampo } from '../componentes.js';
import { cobrarCartas, htmlPremio } from '../cartas.js';
import { entregar } from '../entrega.js';
import { avisar, entero, esc, nota3, porcentaje } from '../util.js';
import { avisoDirecto } from './directo.js';

const P = CONFIG.reto;
const MAXIMO = P.puntos.signo + P.puntos.exacto + P.puntos.goleador;
const sinCorte = (t) => esc(t.replaceAll('-', '\u2011'));
const plural = (n, uno, varios) => `${entero(n)} ${n === 1 ? uno : varios}`;
const dia = (fecha, opciones) => new Date(`${fecha}T12:00:00Z`).toLocaleDateString('es-ES', { timeZone: 'UTC', ...opciones });
const falta = () => { const m = Math.ceil(faltaReto() / 60); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`; };
// Mientras se ve en directo, el resultado no se enseña en ningún sitio.
const viendo = (almacen, fecha) => almacen.datos.directo?.reto === fecha;

export function tarjetaReto(contexto) {
  const { almacen } = contexto;
  const hoy = fechaReto();
  const { a, b } = retoDe(hoy, contexto.equiposOriginales());
  const hecho = almacen.datos.reto.find((x) => x.fecha === hoy);
  const estado = !hecho ? 'Haz tu pronóstico' : viendo(almacen, hoy) ? 'Sigue viéndolo' : plural(hecho.puntos, 'punto', 'puntos');
  return `<a class="tarjeta-reto${hecho ? ' hecho' : ''}" href="#/reto" style="--a:${esc(a.colores[0])};--b:${esc(b.colores[0])}">
    <small>Reto del día · ${esc(dia(hoy, { day: 'numeric', month: 'long' }))}</small>
    <span class="duelo">${escudo(a, 44)}<span><b>${sinCorte(a.nombre)}</b><b>${sinCorte(b.nombre)}</b></span>${escudo(b, 44)}</span>
    <strong>${estado} ›</strong></a>`;
}

// En la portada, solo mientras el de hoy esté por jugar.
export function enlaceReto(contexto) {
  const hoy = fechaReto();
  if (contexto.almacen.datos.reto.some((x) => x.fecha === hoy)) return '';
  const { a, b } = retoDe(hoy, contexto.equiposOriginales());
  return `<a class="enlace-modo" href="#/reto"><b>Reto del día</b><span>${sinCorte(a.nombreCorto)} - ${sinCorte(b.nombreCorto)}</span></a>`;
}

export function reto(raiz, contexto) {
  const { almacen } = contexto;
  const hoy = fechaReto();
  const equipos = contexto.equiposOriginales();
  const elReto = retoDe(hoy, equipos);
  const { a, b } = elReto;
  const hecho = almacen.datos.reto.find((x) => x.fecha === hoy);
  const enDirecto = viendo(almacen, hoy);
  const jugador = (e, id) => e.titulares.find((j) => j.id === id);
  const elegido = { a: null, b: null, goleador: null };

  const lado = (e, l) => `<div class="lado-reto">${escudo(e, 72)}<strong>${sinCorte(e.nombreCorto)}</strong><small>${sinCorte(e.temporada)} · nota ${nota3(e.nota)}</small>${hecho ? '' : `
      <div class="contador" role="group" aria-label="Goles de ${esc(e.nombre)}"><button type="button" data-goles="${l}" data-suma="-1" aria-label="Un gol menos">−</button><output data-cuantos="${l}">?</output><button type="button" data-goles="${l}" data-suma="1" aria-label="Un gol más">+</button></div>`}</div>`;

  function htmlPronostico() {
    const p = motorReto().probabilidades(a, b, { campo: 'neutral' });
    const opciones = [a, b].map((e) => `<optgroup label="${esc(e.nombre)}">${e.titulares.map((j, i) => [j, i]).reverse().filter(([, i]) => i).map(([j]) => `<option value="${esc(j.id)}">${esc(j.nombre)}</option>`).join('')}</optgroup>`).join('');
    return `<div class="barra-1x2" aria-hidden="true"><i class="a" style="flex:${p.a}"></i><i class="x" style="flex:${p.empate}"></i><i class="b" style="flex:${p.b}"></i></div>
      <dl class="valores-1x2"><div class="a"><dt>Gana ${esc(a.nombreCorto)}</dt><dd>${porcentaje(p.a)}</dd></div><div class="x"><dt>Empate</dt><dd>${porcentaje(p.empate)}</dd></div><div class="b"><dt>Gana ${esc(b.nombreCorto)}</dt><dd>${porcentaje(p.b)}</dd></div></dl>
      <label class="campo-form">Un goleador (opcional, suma puntos)<select name="goleador"><option value="">Sin elegir</option>${opciones}</select></label>
      <button class="boton principal" data-jugar="directo" disabled>Pon tu marcador para jugar</button>
      <button class="boton" data-jugar="rapido" disabled>Ver solo el resultado</button>
      <p class="ayuda">Aciertas quién gana: ${P.puntos.signo} puntos. Marcador exacto: ${P.puntos.exacto} más. Goleador: ${P.puntos.goleador} más. Es a 90 minutos y, al empezar, el pronóstico ya no se puede cambiar.</p>
      <p class="ayuda">Además ganas una carta para Rachas: bronce por jugar, plata si aciertas quién gana, oro si aciertas también el goleador y diamante si clavas el marcador.</p>`;
  }

  function htmlHecho() {
    const { pronostico: q } = hecho;
    const autor = q.goleador && (jugador(a, q.goleador) ?? jugador(b, q.goleador));
    const tuyo = `<p class="tu-pronostico">Tu pronóstico: <b>${q.a}-${q.b}</b>${autor ? ` y gol de <b>${esc(nombreEnCampo(autor))}</b>` : ''}</p>`;
    if (enDirecto) return tuyo + (avisoDirecto(contexto, 'reto') || '<p class="ayuda">El resultado sale al acabar el partido.</p>');
    const linea = (bien, texto, puntos) => `<li class="${bien ? 'bien' : 'mal'}"><i aria-hidden="true">${bien ? '✓' : '✕'}</i><span>${texto}</span><b>${bien ? `+${puntos}` : '0'}</b></li>`;
    // Los goleadores no se guardan: salen de la fecha. Si una versión nueva cambiara el partido, no se enseñan.
    const { partido, goles } = jugarReto(elReto);
    const mismo = hecho.a === a.id && hecho.b === b.id && partido.golesA === hecho.golesA && partido.golesB === hecho.golesB;
    return `<h2 class="titulo-reto">Resultado final</h2><p class="final-reto">${hecho.golesA}<span aria-hidden="true">-</span>${hecho.golesB}</p>
      ${goles.length ? (mismo ? `<h3 class="titulo-goles">${goles.length === 1 ? 'Gol' : 'Goles'}</h3>${listaGoles(goles, a, b)}` : '') : '<p class="tu-pronostico">No marcó nadie.</p>'}
      <h2 class="titulo-reto tuyo">Tu pronóstico</h2>${tuyo.replace('Tu pronóstico: ', 'Dijiste ')}
      <ul class="puntos-reto">${linea(hecho.signo, 'Quién gana', P.puntos.signo)}${linea(hecho.exacto, 'Marcador exacto', P.puntos.exacto)}${autor ? linea(hecho.goleador, `${hecho.goleador ? 'Marcó' : 'No marcó'} ${esc(nombreEnCampo(autor))}`, P.puntos.goleador) : ''}</ul>
      <p class="total-reto"><strong>${hecho.puntos}</strong> de ${MAXIMO} puntos</p>
      ${hecho.carta ? htmlPremio([hecho.carta]) : hecho.carta === null ? '<p class="ayuda">La carta de este día ya se había entregado en este dispositivo.</p>' : ''}
      <button class="boton principal" data-compartir>Retar a un amigo</button>
      <p class="ayuda">Se envían tus puntos y el enlace, sin el resultado, para no estropearle el partido.</p>`;
  }

  // El de hoy no cuenta en pantalla hasta que se acaba de ver.
  const vistos = almacen.datos.reto.filter((x) => !viendo(almacen, x.fecha));
  const r = resumenReto(vistos);
  const nombre = (id) => sinCorte(equipos.find((e) => e.id === id)?.nombre ?? 'Equipo');
  raiz.innerHTML = `<a class="volver" href="#/inicio">‹ Inicio</a><h1>Reto del día</h1>
    <p class="fecha-reto">${esc(dia(hoy, { weekday: 'long', day: 'numeric', month: 'long' }))}. Todo el mundo juega hoy este mismo partido.</p>
    <div class="columnas"><section class="panel reto" style="--a:${esc(a.colores[0])};--b:${esc(b.colores[0])}">
      <div class="cartel-reto">${lado(a, 'a')}<span aria-hidden="true">vs</span>${lado(b, 'b')}</div>${hecho ? htmlHecho() : htmlPronostico()}</section>
    <div><section class="panel"><h2>Tus retos</h2>
      <dl class="cifras-reto"><div><dd>${entero(r.puntos)}</dd><dt>Puntos</dt></div><div><dd>${r.signos}/${r.retos}</dd><dt>Aciertos</dt></div><div><dd>${entero(r.exactos)}</dd><dt>Exactos</dt></div><div><dd>${entero(r.racha)}</dd><dt>Racha</dt></div></dl>
      <p class="ayuda">La racha son los aciertos seguidos. Si un día no entras, no pierdes nada.</p>
      ${vistos.length ? `<ul class="lista historial-reto">${[...vistos].sort((x, y) => (x.fecha < y.fecha ? 1 : -1)).slice(0, P.ultimos).map((x) => `<li><small>${esc(dia(x.fecha, { day: 'numeric', month: 'short' }))}</small><span>${nombre(x.a)} <b>${x.golesA}-${x.golesB}</b> ${nombre(x.b)}<small>Dijiste ${x.pronostico.a}-${x.pronostico.b}</small></span><strong>+${x.puntos}</strong></li>`).join('')}</ul>` : ''}
    </section><p class="ayuda" data-falta></p></div></div>`;

  const $ = (s) => raiz.querySelector(s);
  const pie = $('[data-falta]');
  const contar = () => { pie.textContent = fechaReto() === hoy ? `Nuevo reto dentro de ${falta()}.` : 'Ya hay un reto nuevo: vuelve a entrar para verlo.'; };
  contar();
  const cuenta = setInterval(() => { if (pie.isConnected) contar(); else clearInterval(cuenta); }, 20000);

  $('[data-compartir]')?.addEventListener('click', async () => {
    const url = `${location.origin}${location.pathname}#/reto`;
    const text = `⚽ Reto del día en Eternal XI: ${a.nombre} - ${b.nombre}. He hecho ${hecho.puntos} de ${MAXIMO} puntos. ¿Me superas?`;
    try {
      if (navigator.share) await navigator.share({ text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); avisar('Copiado. Pégalo donde quieras.'); }
    } catch (e) { if (e.name !== 'AbortError') avisar('No se ha podido compartir en este dispositivo.'); }
  });
  if (hecho) return;

  const botones = raiz.querySelectorAll('[data-jugar]');
  raiz.querySelectorAll('[data-goles]').forEach((x) => x.addEventListener('click', () => {
    const l = x.dataset.goles;
    const suma = Number(x.dataset.suma);
    elegido[l] = elegido[l] === null ? Math.max(0, suma) : Math.min(P.golesMaximos, Math.max(0, elegido[l] + suma));
    $(`[data-cuantos=${l}]`).textContent = elegido[l];
    if (!pronosticoCompleto(elegido)) return;
    botones.forEach((y) => { y.disabled = false; });
    botones[0].textContent = `Jugar con mi ${elegido.a}-${elegido.b}`;
  }));
  $('[name=goleador]').addEventListener('change', (ev) => { elegido.goleador = ev.target.value || null; });

  botones.forEach((x) => x.addEventListener('click', () => {
    if (!pronosticoCompleto(elegido)) return;
    if (fechaReto() !== hoy) { avisar('Acaba de salir un reto nuevo.'); reto(raiz, contexto); return; }
    const jugado = jugarReto(elReto);
    const { partido, goles } = jugado;
    const previo = almacen.datos.ranking ?? rankingVacio();
    const registro = { fecha: new Date().toISOString(), penaltis: null, semilla: elReto.semilla };
    // Pronóstico y resultado se guardan juntos y ya: no se puede mirar, salir y cambiarlo.
    const cambios = { reto: apuntarReto(almacen.datos.reto, elReto, elegido, jugado), ranking: apuntarCara(previo, registro, a, b, goles) };
    const directo = x.dataset.jugar === 'directo';
    if (directo) cambios.directo = { reto: hoy, a: a.id, b: b.id, semilla: elReto.semilla, partido, goles, repetido: cambios.ranking === previo, reloj: 0, velocidad: 1 };
    if (!almacen.guardar(cambios)) { avisar('No se ha podido guardar el reto en este dispositivo.'); return; }
    if (directo) location.hash = '#/directo';
    else { const nuevas = cobrarCartas(contexto); reto(raiz, contexto); window.scrollTo(0, 0); entregar(nuevas, contexto); }
  }));
}
