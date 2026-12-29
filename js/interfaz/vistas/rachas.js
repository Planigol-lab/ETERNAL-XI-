// Pantalla del modo Rachas, con aspecto propio (clase en-rachas en <body>). Y su enlace en la portada.
import { CONFIG } from '../../config.js';
import { nuevaSemilla } from '../../motor/index.js';
import { NIVELES, empezarRacha, jugarRacha, mejorRacha, motorRachas, nivelDe, rachasVistas, siguientePartido, verResultado } from '../../rachas/index.js';
import { escudo, listaGoles, marcador } from '../componentes.js';
import { avisar, entero, esc, nota3, porcentaje } from '../util.js';
import { avisoDirecto } from './directo.js';

const LLAMA = '<svg class="llama" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2c1 4-1 5.500-3 8-.800-1-1.200-2-1.200-3C6 9.500 4.500 12 4.500 15a7.500 7.500 0 0 0 15 0C19.500 9.500 16 6 13 2z"/><path class="dentro" d="M12.500 11c.300 2-2.800 3-2.800 5.600a2.800 2.800 0 0 0 5.600 0c0-2-1.200-3.600-2.800-5.600z"/></svg>';
const sinCorte = (t) => esc(t.replaceAll('-', '\u2011'));
const victoriasSeguidas = (n) => `${entero(n)} ${n === 1 ? 'victoria' : 'victorias seguidas'}`;
// Mientras se ve en directo, el resultado no se enseña en ningún sitio.
// Si ese partido ya no se puede recuperar, se da por visto para no bloquear el modo.
const viendo = (contexto) => Boolean(contexto.almacen.datos.directo?.racha && avisoDirecto(contexto, 'racha'));

export function enlaceRachas(contexto) {
  const { actual, ultimo } = contexto.almacen.datos.rachas;
  const n = viendo(contexto) ? ultimo.previas : actual?.victorias;
  return `<a class="enlace-modo enlace-rachas" href="#/rachas"><b>${LLAMA}Rachas</b><span>${n === undefined ? '¿Llegarás al nivel 10?' : `Vas por el nivel ${nivelDe(n)}`}</span></a>`;
}

export function rachas(raiz, contexto) {
  const { almacen } = contexto;
  const equipos = contexto.equiposOriginales();
  const equipo = (id) => equipos.find((e) => e.id === id);
  const enDirecto = viendo(contexto);
  const datos = enDirecto ? rachasVistas(almacen.datos.rachas) : almacen.datos.rachas;
  const { actual, ultimo } = datos;
  const victorias = enDirecto ? ultimo.previas : actual?.victorias ?? 0;
  const enJuego = enDirecto || Boolean(actual);
  const hayUltimo = !enDirecto && ultimo && equipo(ultimo.equipo) && equipo(ultimo.rival);
  const resultado = hayUltimo && !ultimo.visto;
  const nivel = enJuego ? nivelDe(victorias) : resultado ? ultimo.nivel : 0;
  const mejor = mejorRacha(datos);

  const torre = `<ol class="torre" aria-label="Niveles">${NIVELES.map((_, i) => `<li class="${i + 1 < nivel ? 'hecho' : i + 1 === nivel ? 'ahora' : ''}"${i + 1 === nivel ? ' aria-current="step"' : ''}>${i + 1}</li>`).join('')}</ol>`;
  const lado = (e) => `<div>${escudo(e, 72)}<strong>${sinCorte(e.nombreCorto)}</strong><small>${sinCorte(e.temporada)} · nota ${nota3(e.nota)}</small></div>`;
  const cartel = (a, b) => `<div class="duelo-racha" style="--a:${esc(a.colores[0])};--b:${esc(b.colores[0])}">${lado(a)}<span aria-hidden="true">vs</span>${lado(b)}</div>`;

  // El partido recién jugado, con su marcador y sus goleadores, hasta que se pulsa avanzar.
  function htmlResultado() {
    const u = ultimo;
    const [a, b] = [equipo(u.equipo), equipo(u.rival)];
    const record = (u.gana ? u.previas + 1 : u.previas) > (u.mejorAntes ?? 0);
    return `<div class="ultimo-racha ${u.gana ? 'gana' : 'pierde'}" role="status"><strong>${u.gana ? `¡Nivel ${u.nivel} superado!` : 'Fin de la racha'}</strong>
      ${u.gana ? '' : `<p class="total">${LLAMA}${u.previas ? victoriasSeguidas(u.previas) : 'Sin victorias esta vez'}</p>`}${record ? '<em>Tu mejor racha con este equipo</em>' : ''}</div>
      ${marcador(u, a, b)}${u.goles ? listaGoles(u.goles, a, b) : ''}
      <button class="boton principal" data-visto="true">${u.gana ? `Avanzar al nivel ${nivelDe(u.previas + 1)}` : 'Empezar otra racha'}</button>`;
  }

  function htmlJuego() {
    if (enDirecto) return `${cartel(equipo(ultimo.equipo), equipo(ultimo.rival))}${avisoDirecto(contexto, 'racha')}<p class="ayuda">El resultado sale al acabar el partido.</p>`;
    const { a, b } = siguientePartido(actual, equipos);
    const p = motorRachas().probabilidades(a, b, { campo: 'neutral' });
    return `${cartel(a, b)}
      <div class="barra-1x2" aria-hidden="true"><i class="a" style="flex:${p.a}"></i><i class="x" style="flex:${p.empate}"></i><i class="b" style="flex:${p.b}"></i></div>
      <dl class="valores-1x2"><div class="a"><dt>Ganas</dt><dd>${porcentaje(p.a)}</dd></div><div class="x"><dt>Prórroga</dt><dd>${porcentaje(p.empate)}</dd></div><div class="b"><dt>Pierdes</dt><dd>${porcentaje(p.b)}</dd></div></dl>
      <button class="boton principal" data-jugar="directo">Jugar el nivel ${nivel}</button>
      <button class="boton" data-jugar="rapido">Ver solo el resultado</button>
      <p class="ayuda">Si empatas, hay prórroga y penaltis. El resultado se guarda al empezar: salir a mitad no lo cambia.</p>`;
  }

  function htmlEmpezar() {
    const seleccion = new Set(equipos.filter((e) => e.tipo === 'seleccion').map((e) => e.club));
    const clubes = [...new Set(equipos.map((e) => e.club))].sort((x, y) => seleccion.has(x) - seleccion.has(y) || x.localeCompare(y, 'es'));
    return `<h2>Elige tu equipo</h2>
      <div class="elige-racha"><span data-escudo></span><label><span class="oculto">Equipo</span><select name="equipo">${clubes.map((c) => `<optgroup label="${esc(c)}">${equipos.filter((e) => e.club === c).sort((x, y) => x.anio - y.anio).map((e) => `<option value="${esc(e.id)}">${esc(e.nombre)}</option>`).join('')}</optgroup>`).join('')}</select><small data-info></small></label></div>
      <button class="boton principal" data-empezar>Empezar la racha</button>
      <p class="ayuda">Jugarás siempre con él: no podrás cambiarlo hasta que la racha se acabe.</p>`;
  }

  // Veces que se ha llegado a cada nivel: llegar al nivel n es tener n - 1 victorias en una racha.
  const veces = (n) => `${entero(n)} ${n === 1 ? 'vez' : 'veces'}`;
  const fechaCorta = (f) => new Date(f).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  const primera = (v) => { const x = datos.primeras[v]; return x ? `Primera vez: ${sinCorte(equipo(x.equipo)?.nombre ?? 'Equipo')}, ${esc(fechaCorta(x.fecha))}` : ''; };
  function htmlContador() {
    const tope = datos.veces.reduce((alto, n, v) => (n ? v : alto), -1);
    if (tope < 0) return '<p class="ayuda">Empieza una racha y aquí verás las veces que llegas a cada nivel.</p>';
    const superado = tope === NIVELES.length;
    return `<div class="tope-racha${superado ? ' superado' : ''}"><small>Tu nivel más alto</small><strong>Nivel ${Math.min(tope + 1, NIVELES.length)}${superado ? ' superado' : ''}</strong><span>${veces(datos.veces[tope])}${primera(tope) ? `<br>${primera(tope)}` : ''}</span></div>
      <ol class="contador-rachas">${NIVELES.map((_, i) => `<li class="${datos.veces[i] ? 'si' : ''}"><small>Nivel ${i + 1}</small><b>${entero(datos.veces[i])}</b><small>${datos.veces[i] === 1 ? 'vez' : 'veces'}</small></li>`).join('')}</ol>
      <p class="ayuda">Llegas a un nivel al ganar el anterior. Nivel 10 superado: ${veces(datos.veces[NIVELES.length])}.</p>`;
  }

  const suyas = Object.entries(datos.mejores).filter(([id, n]) => n && equipo(id)).sort((x, y) => y[1] - x[1]).slice(0, CONFIG.rachas.mejores);
  raiz.innerHTML = `<a class="volver" href="#/inicio">‹ Inicio</a>
    <header class="cabeza-rachas${resultado ? ' breve' : ''}"><h1>Rachas</h1><p>${enJuego || resultado ? '' : 'Gana todos los partidos que puedas con el mismo equipo. Cada victoria sube un nivel.'}</p>
      ${enJuego && !resultado ? `<div class="cuenta-racha">${LLAMA}<strong>${entero(victorias)}</strong><span>${victorias === 1 ? 'victoria' : 'victorias'}<br>Nivel ${nivel} de ${NIVELES.length}</span></div>` : ''}</header>
    ${torre}
    <div class="columnas"><div><section class="panel">${resultado ? htmlResultado() : enJuego ? htmlJuego() : htmlEmpezar()}</section>${hayUltimo && ultimo.visto ? '<button class="boton anterior-racha" data-visto="false">Ver el partido anterior</button>' : ''}</div>
    <div><section class="panel"><h2>Niveles alcanzados</h2>${htmlContador()}</section>
    <section class="panel"><h2>Tus mejores rachas</h2>${mejor ? `<ol class="mejores-rachas">${suyas.map(([id, n]) => `<li>${escudo(equipo(id), 32)}<span>${sinCorte(equipo(id).nombre)}</span><b>${LLAMA}${entero(n)}</b></li>`).join('')}</ol>` : '<p class="ayuda">Todavía no has ganado ningún partido en este modo.</p>'}
      ${datos.jugadas ? `<p class="ayuda">Rachas terminadas: ${entero(datos.jugadas)}</p>` : ''}</section>
    <section class="panel niveles-rachas"><h2>Rivales de cada nivel</h2>${NIVELES.map((ids, i) => `<details><summary>Nivel ${i + 1}</summary>${primera(i) ? `<p class="ayuda">${primera(i)}</p>` : ''}<ul>${ids.map(equipo).filter(Boolean).map((e) => `<li>${escudo(e, 26)}${sinCorte(e.nombre)}<small>${nota3(e.nota)}</small></li>`).join('')}</ul></details>`).join('')}</section></div></div>`;

  const $ = (s) => raiz.querySelector(s);
  const repintar = () => { rachas(raiz, contexto); window.scrollTo(0, 0); };
  const elige = $('[name=equipo]');
  if (elige) {
    const favorito = [ultimo?.equipo, almacen.datos.caraACara.a].find((id) => id && equipo(id));
    if (favorito) elige.value = favorito;
    const pintar = () => { const e = equipo(elige.value); $('[data-escudo]').innerHTML = escudo(e, 64); $('[data-info]').textContent = `Nota ${nota3(e.nota)} · ${datos.mejores[e.id] ? `tu mejor racha: ${datos.mejores[e.id]}` : 'sin rachas todavía'}`; };
    pintar();
    elige.addEventListener('change', pintar);
    $('[data-empezar]').addEventListener('click', () => {
      if (almacen.guardar({ rachas: empezarRacha(almacen.datos.rachas, { equipo: elige.value, semilla: `racha|${nuevaSemilla()}`, fecha: new Date().toISOString() }) })) repintar();
      else avisar('No se ha podido guardar en este dispositivo.');
    });
  }
  $('[data-visto]')?.addEventListener('click', (ev) => {
    if (almacen.guardar({ rachas: verResultado(almacen.datos.rachas, ev.currentTarget.dataset.visto === 'true') })) repintar();
    else avisar('No se ha podido guardar en este dispositivo.');
  });
  raiz.querySelectorAll('[data-jugar]').forEach((x) => x.addEventListener('click', () => {
    if (!almacen.datos.rachas.actual) return;
    const directo = x.dataset.jugar === 'directo';
    const r = jugarRacha(almacen.datos.rachas, equipos, { fecha: new Date().toISOString(), directo });
    const cambios = { rachas: r.rachas };
    if (directo) cambios.directo = { racha: true, a: r.a.id, b: r.b.id, semilla: r.semilla, partido: r.partido, goles: r.goles, repetido: true, reloj: 0, velocidad: 1 };
    if (!almacen.guardar(cambios)) avisar('No se ha podido guardar en este dispositivo.');
    else if (directo) location.hash = '#/directo';
    else repintar();
  }));
}
