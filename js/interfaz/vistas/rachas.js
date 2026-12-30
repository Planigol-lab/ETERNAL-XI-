// Pantalla del modo Rachas, con aspecto propio (clase en-rachas en <body>). Y su enlace en la portada.
import { CONFIG } from '../../config.js';
import { nuevaSemilla } from '../../motor/index.js';
import { NIVELES, empezarRacha, grupoDe, jugarRacha, mejorRacha, motorRachas, nivelDe, rachasVistas, siguientePartido, verResultado } from '../../rachas/index.js';
import { conCartas, notaCon, ordenadas, premiosGrupo, poner, ponerMejores, puestasEn, quitarTodas } from '../../cartas/index.js';
import { avatar, campo, escudo, listaGoles, marcador, nombreEnCampo } from '../componentes.js';
import { cobrarCartas, htmlCarta, htmlExistencias, htmlPremio, htmlPremiosGrupo, htmlTiraPremios, mejoraCarta, nombreCarta, quedan, textoCartas } from '../cartas.js';
import { entregar } from '../entrega.js';
import { htmlOnline } from './cuenta.js';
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
  const { cartas } = almacen.datos;
  const enPartido = !enDirecto && !resultado && actual ? siguientePartido(actual, equipos) : null;
  const ganas = (cs) => motorRachas().probabilidades(conCartas(enPartido.a, cs), enPartido.b, { campo: 'neutral' }).a;

  const misCartas = `<a class="boton mis-cartas" href="#/cartas">Ver mis cartas una a una</a>`;
  // Los niveles que dan carta llevan su color debajo.
  const suGrupo = enJuego ? premiosGrupo(grupoDe(enDirecto ? ultimo.equipo : actual.equipo)) : resultado ? premiosGrupo(grupoDe(ultimo.equipo)) : [];
  const conPremio = (n) => { const p = suGrupo.find((x) => x.nivel === n); return p ? ` premio ${p.cartas[0]}` : ''; };
  const torre = `<ol class="torre" aria-label="Niveles">${NIVELES.map((_, i) => `<li class="${i + 1 < nivel ? 'hecho' : i + 1 === nivel ? 'ahora' : ''}${conPremio(i + 1)}"${i + 1 === nivel ? ' aria-current="step"' : ''}>${i + 1}</li>`).join('')}</ol>`;
  const lado = (e) => `<div>${escudo(e, 72)}<strong>${sinCorte(e.nombreCorto)}</strong><small>${sinCorte(e.temporada)} · nota ${nota3(e.nota)}</small></div>`;
  const cartel = (a, b) => `<div class="duelo-racha" style="--a:${esc(a.colores[0])};--b:${esc(b.colores[0])}">${lado(a)}<span aria-hidden="true">vs</span>${lado(b)}</div>`;

  // El partido recién jugado, con su marcador y sus goleadores, hasta que se pulsa avanzar.
  function htmlResultado() {
    const u = ultimo;
    const [a, b] = [equipo(u.equipo), equipo(u.rival)];
    const record = (u.gana ? u.previas + 1 : u.previas) > (u.mejorAntes ?? 0);
    return `<div class="ultimo-racha ${u.gana ? 'gana' : 'pierde'}" role="status"><strong>${u.gana ? `¡Nivel ${u.nivel} superado!` : 'Fin de la racha'}</strong>
      ${u.gana ? '' : `<p class="total">${LLAMA}${u.previas ? victoriasSeguidas(u.previas) : 'Sin victorias esta vez'}</p>`}${record ? '<em>Tu mejor racha con este equipo</em>' : ''}${u.premio?.length ? `<em>Ganas ${u.premio.length === 1 ? 'una carta' : 'cartas'}: ${textoCartas(u.premio)}</em>` : ''}</div>
      ${marcador(u, a, b)}${u.goles ? listaGoles(u.goles, a, b) : ''}
      ${u.premio?.length ? htmlPremio(u.premio, u.nivel === NIVELES.length ? 'cima' : `nivel${u.nivel + 1}`) : ''}
      <button class="boton principal" data-visto="true">${u.gana ? `Avanzar al nivel ${nivelDe(u.previas + 1)}` : 'Empezar otra racha'}</button>`;
  }

  function htmlJuego() {
    if (enDirecto) return `${cartel(equipo(ultimo.equipo), equipo(ultimo.rival))}${avisoDirecto(contexto, 'racha')}<p class="ayuda">El resultado sale al acabar el partido.</p>`;
    const { a: original, b } = enPartido;
    const a = conCartas(original, cartas);
    const n = puestasEn(cartas, original).size;
    const p = motorRachas().probabilidades(a, b, { campo: 'neutral' });
    return `${cartel(a, b)}
      <div class="barra-1x2" aria-hidden="true"><i class="a" style="flex:${p.a}"></i><i class="x" style="flex:${p.empate}"></i><i class="b" style="flex:${p.b}"></i></div>
      <dl class="valores-1x2"><div class="a"><dt>Ganas</dt><dd>${porcentaje(p.a)}</dd></div><div class="x"><dt>Prórroga</dt><dd>${porcentaje(p.empate)}</dd></div><div class="b"><dt>Pierdes</dt><dd>${porcentaje(p.b)}</dd></div></dl>
      <div class="tus-cartas"><h3>Tus cartas</h3><button data-ir-once>Poner en el once ›</button>${htmlExistencias(cartas, puestasEn(cartas, original))}
        <p class="ayuda">${n ? `Llevas ${n} ${n === 1 ? 'puesta: gasta' : 'puestas: cada una gasta'} 1 partido al jugar.` : cartas.lista.length ? 'Ahora no llevas ninguna puesta.' : 'Todavía no tienes. <a href="#/reto">Gánalas en el reto del día</a>'}</p></div>
      <button class="boton principal" data-jugar="directo">Jugar el nivel ${nivel}</button>
      <button class="boton" data-jugar="rapido">Ver solo el resultado</button>
      <p class="ayuda">Si empatas, hay prórroga y penaltis. El resultado se guarda al empezar: salir a mitad no lo cambia.</p>`;
  }

  function htmlOnce() {
    const { a } = enPartido;
    const puestas = puestasEn(cartas, a);
    const [antes, ahora] = [ganas(quitarTodas(cartas)), ganas(cartas)];
    return `<section class="panel once-cartas" id="once-cartas"><h2>Tu once y tus cartas</h2>
      <p class="efecto-cartas">Ganas: ${puestas.size ? `<s>${porcentaje(antes)}</s> <b>${porcentaje(ahora)}</b>` : `<b>${porcentaje(ahora)}</b>`}</p>
      ${cartas.lista.length ? `<div class="mandos-cartas"><button class="boton" data-mejores>Poner las mejores</button><button class="boton" data-quitar-todas${puestas.size ? '' : ' disabled'}>Quitar todas</button></div>` : ''}
      ${htmlExistencias(cartas, puestas)}
      ${campo(conCartas(a, cartas), 'Tu once', new Map(), new Map([...puestas].map(([j, c]) => [j, c.rareza])), new Map([...puestas].map(([j, c]) => [j, c.usos])))}
      <p class="ayuda">Toca a un jugador para ponerle una carta.${puestas.size ? ' El número de arriba son los partidos que le quedan.' : ''}</p>${misCartas}</section>`;
  }

  function htmlEmpezar() {
    const seleccion = new Set(equipos.filter((e) => e.tipo === 'seleccion').map((e) => e.club));
    const clubes = [...new Set(equipos.map((e) => e.club))].sort((x, y) => seleccion.has(x) - seleccion.has(y) || x.localeCompare(y, 'es'));
    return `<h2>Elige tu equipo</h2>
      <div class="elige-racha"><span data-escudo></span><label><span class="oculto">Equipo</span><select name="equipo">${clubes.map((c) => `<optgroup label="${esc(c)}">${equipos.filter((e) => e.club === c).sort((x, y) => x.anio - y.anio).map((e) => `<option value="${esc(e.id)}">${esc(e.nombre)}</option>`).join('')}</optgroup>`).join('')}</select><small data-info></small></label></div>
      <button class="boton principal" data-empezar>Empezar la racha</button>
      <p class="ayuda">Jugarás siempre con él: no podrás cambiarlo hasta que la racha se acabe.</p>
      <div class="premios-equipo"><h3 data-grupo></h3><div data-premios></div><p class="ayuda">Cuanto más flojo es tu equipo, mejores son las cartas. Las ganas cada vez que llegas al nivel.</p></div>`;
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
    <header class="cabeza-rachas${resultado ? ' breve' : enPartido ? ' breve con-cuenta' : ''}"><h1>Rachas</h1><p>${enJuego || resultado ? '' : 'Gana todos los partidos que puedas con el mismo equipo. Cada victoria sube un nivel.'}</p>
      ${enJuego && !resultado ? `<div class="cuenta-racha">${LLAMA}<strong>${entero(victorias)}</strong><span>${victorias === 1 ? 'victoria' : 'victorias'}<br>Nivel ${nivel} de ${NIVELES.length}</span></div>` : ''}</header>
    ${htmlOnline(contexto)}${torre}${enPartido ? htmlTiraPremios(grupoDe(actual.equipo), nivel) : ''}
    ${resultado || enPartido ? '' : `<section class="panel tus-cartas sueltas"><h2>Tus cartas</h2>${htmlExistencias(cartas)}${misCartas}</section>`}
    <div class="columnas"><div><section class="panel">${resultado ? htmlResultado() : enJuego ? htmlJuego() : htmlEmpezar()}</section>${hayUltimo && ultimo.visto ? '<button class="boton anterior-racha" data-visto="false">Ver el partido anterior</button>' : ''}${enPartido ? htmlOnce() : ''}</div>
    <div><section class="panel"><h2>Niveles alcanzados</h2>${htmlContador()}</section>
    <section class="panel"><h2>Tus mejores rachas</h2>${mejor ? `<ol class="mejores-rachas">${suyas.map(([id, n]) => `<li>${escudo(equipo(id), 32)}<span>${sinCorte(equipo(id).nombre)}</span><b>${LLAMA}${entero(n)}</b></li>`).join('')}</ol>` : '<p class="ayuda">Todavía no has ganado ningún partido en este modo.</p>'}
      ${datos.jugadas ? `<p class="ayuda">Rachas terminadas: ${entero(datos.jugadas)}</p>` : ''}</section>
    <section class="panel niveles-rachas"><h2>Rivales de cada nivel</h2>${NIVELES.map((ids, i) => `<details><summary>Nivel ${i + 1}</summary>${primera(i) ? `<p class="ayuda">${primera(i)}</p>` : ''}<ul>${ids.map(equipo).filter(Boolean).map((e) => `<li>${escudo(e, 26)}${sinCorte(e.nombre)}<small>${nota3(e.nota)}</small></li>`).join('')}</ul></details>`).join('')}</section></div></div>${enPartido ? '<dialog class="hoja" aria-labelledby="nombre-carta"></dialog>' : ''}`;

  const $ = (s) => raiz.querySelector(s);
  const repintar = () => { rachas(raiz, contexto); window.scrollTo(0, 0); };
  const elige = $('[name=equipo]');
  if (elige) {
    const favorito = [ultimo?.equipo, almacen.datos.caraACara.a].find((id) => id && equipo(id));
    if (favorito) elige.value = favorito;
    const pintar = () => { const e = equipo(elige.value); $('[data-escudo]').innerHTML = escudo(e, 64); $('[data-info]').textContent = `Nota ${nota3(e.nota)} · grupo ${grupoDe(e.id)} · ${datos.mejores[e.id] ? `tu mejor racha: ${datos.mejores[e.id]}` : 'sin rachas todavía'}`; const g = grupoDe(e.id); $('[data-grupo]').textContent = `Premios con el grupo ${g}${g === 1 ? ' (los mejores equipos)' : g === NIVELES.length ? ' (los más flojos)' : ''}`; $('[data-premios]').innerHTML = htmlPremiosGrupo(g); };
    pintar();
    elige.addEventListener('change', pintar);
    $('[data-empezar]').addEventListener('click', async (ev) => {
      if (almacen.datos.cuenta) {
        const boton = ev.currentTarget;
        boton.disabled = true;
        try { await contexto.hacerOnline('empezar', { equipo: elige.value }); } catch (e) { avisar(e.message); if (e.codigo !== 'atrasado') { boton.disabled = false; return; } }
        if (boton.isConnected) repintar();
        return;
      }
      if (almacen.guardar({ rachas: empezarRacha(almacen.datos.rachas, { equipo: elige.value, semilla: `racha|${nuevaSemilla()}`, fecha: new Date().toISOString() }), cartas: quitarTodas(cartas) })) repintar();
      else avisar('No se ha podido guardar en este dispositivo.');
    });
  }
  if (enPartido) activarOnce();
  function activarOnce() {
    const { a } = enPartido;
    const hoja = $('dialog');
    const cambiar = (nuevas) => {
      if (!almacen.guardar({ cartas: nuevas })) { avisar('No se ha podido guardar en este dispositivo.'); return; }
      const alto = window.scrollY;
      if (hoja.open) hoja.close();
      rachas(raiz, contexto);
      window.scrollTo(0, alto);
    };
    $('[data-ir-once]').addEventListener('click', () => $('#once-cartas').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
    $('[data-mejores]')?.addEventListener('click', () => cambiar(ponerMejores(cartas, a)));
    $('[data-quitar-todas]')?.addEventListener('click', () => cambiar(quitarTodas(cartas)));
    $('.once-cartas').querySelectorAll('[data-jugador]').forEach((x) => x.addEventListener('click', () => {
      const j = a.titulares.find((y) => y.id === x.dataset.jugador);
      const puestas = puestasEn(cartas, a);
      const suya = puestas.get(j.id);
      const ocupadas = new Set([...puestas.values()].map((c) => c.id));
      // Las cartas iguales (misma rareza y usos) salen una sola vez, con cuántas hay.
      const grupos = new Map();
      for (const c of ordenadas(cartas.lista)) if (!ocupadas.has(c.id)) grupos.set(`${c.rareza}${c.usos}`, [...(grupos.get(`${c.rareza}${c.usos}`) ?? []), c]);
      hoja.innerHTML = `<div class="hoja-cabecera">${avatar(j, a)}<div><h2 id="nombre-carta">${esc(j.nombre)}</h2><p>${suya ? `Lleva una carta ${nombreCarta(suya.rareza).toLowerCase()} (${mejoraCarta(suya.rareza)}). ${quedan(suya.usos)}.` : 'Sin carta'}</p></div><strong>${nota3(suya ? notaCon(j.nota, suya.rareza) : j.nota)}</strong></div>
        ${grupos.size ? `<ul class="elige-carta">${[...grupos.values()].map(([c, ...mas]) => `<li><button data-carta="${esc(c.id)}">${htmlCarta(c.rareza, c.usos)}<span><b>Nota ${nota3(j.nota)} → ${nota3(notaCon(j.nota, c.rareza))}</b><small>Ganas: ${porcentaje(ganas(poner(cartas, j.id, c.id)))}</small><small>${quedan(c.usos)}${mas.length ? ` · tienes ${mas.length + 1}` : ''}</small></span></button></li>`).join('')}</ul>`
          : `<p>${cartas.lista.length ? 'Ya tienes todas tus cartas puestas. Quita una a otro jugador para dársela a ' + esc(nombreEnCampo(j)) + '.' : 'Todavía no tienes cartas. Juega el reto del día y te llevas una seguro.'}</p>${cartas.lista.length ? '' : '<a class="boton principal" href="#/reto">Ir al reto del día</a>'}`}
        ${suya ? '<button class="boton" data-quitar>Quitar la carta</button>' : ''}<form method="dialog"><button class="boton">Cerrar</button></form>`;
      hoja.querySelectorAll('[data-carta]').forEach((y) => y.addEventListener('click', () => cambiar(poner(cartas, j.id, y.dataset.carta))));
      hoja.querySelector('[data-quitar]')?.addEventListener('click', () => cambiar(poner(cartas, j.id, null)));
      hoja.showModal();
    }));
    hoja.addEventListener('click', (ev) => { if (ev.target === hoja) hoja.close(); });
  }

  $('[data-visto]')?.addEventListener('click', (ev) => {
    if (almacen.guardar({ rachas: verResultado(almacen.datos.rachas, ev.currentTarget.dataset.visto === 'true') })) repintar();
    else avisar('No se ha podido guardar en este dispositivo.');
  });
  // Con cuenta, el partido lo juega el servidor y aquí llega ya jugado.
  async function jugarOnline(boton, directo) {
    const { puestas: puestasAntes, lista } = almacen.datos.cartas;
    const suyas = [...puestasEn({ lista, puestas: puestasAntes }, enPartido.a)];
    const botones = raiz.querySelectorAll('[data-jugar]');
    const texto = boton.textContent;
    botones.forEach((y) => { y.disabled = true; });
    boton.textContent = 'Preparando el partido…';
    try {
      await contexto.hacerOnline('jugar', { directo, puestas: Object.fromEntries(suyas.map(([j, c]) => [j, c.id])) }, ({ jugado }) => (directo ? { directo: paraDirecto(jugado, suyas) } : {}));
    } catch (e) {
      avisar(e.message);
      if (!boton.isConnected) return;
      if (e.codigo === 'atrasado') repintar();
      else { botones.forEach((y) => { y.disabled = false; }); boton.textContent = texto; }
      return;
    }
    if (!boton.isConnected) return; // ha cambiado de pantalla: el resultado le espera en Rachas
    if (directo) location.hash = '#/directo';
    else { const nuevas = cobrarCartas(contexto); repintar(); entregar(nuevas, contexto); }
  }
  // Las cartas puestas se enseñan en el directo, aunque ya se han gastado al empezar.
  const paraDirecto = ({ a, b, semilla, partido, goles }, suyas) => ({ racha: true, a, b, semilla, partido, goles, repetido: true, reloj: 0, velocidad: 1, cartas: Object.fromEntries(suyas.map(([j, x]) => [j, x.rareza])), usos: Object.fromEntries(suyas.map(([j, x]) => [j, x.usos])) });
  raiz.querySelectorAll('[data-jugar]').forEach((x) => x.addEventListener('click', () => {
    if (!almacen.datos.rachas.actual) return;
    const directo = x.dataset.jugar === 'directo';
    if (almacen.datos.cuenta) { jugarOnline(x, directo); return; }
    const r = jugarRacha(almacen.datos.rachas, equipos, { fecha: new Date().toISOString(), directo, cartas: almacen.datos.cartas });
    const suyas = [...puestasEn(almacen.datos.cartas, r.a)];
    const cambios = { rachas: r.rachas, cartas: r.cartas };
    if (directo) cambios.directo = paraDirecto({ ...r, a: r.a.id, b: r.b.id }, suyas);
    if (!almacen.guardar(cambios)) avisar('No se ha podido guardar en este dispositivo.');
    else if (directo) location.hash = '#/directo';
    else { const nuevas = cobrarCartas(contexto); repintar(); entregar(nuevas, contexto); }
  }));
}
