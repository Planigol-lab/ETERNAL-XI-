import { CONFIG } from '../../config.js';
import { crearMotor } from '../../motor/index.js';
import { DESEMPATES, FORMATOS, SORTEOS, calcular, explicar, goleadoresTorneo, golesPartido, jugarJornada, jugarPartido, jugarTodo, ordinal } from '../../torneos/index.js';
import { avatar, escudo, listaGoles, marcador } from '../componentes.js';
import { avisar, esc, nota3, porcentaje } from '../util.js';
import { equipoTorneo } from './torneos.js';

// Pestaña y jornada que se estaban viendo en cada torneo.
const vistos = new Map();

export function torneo(raiz, contexto, id) {
  const { almacen, equipos } = contexto;
  const leer = () => almacen.datos.torneos.find((t) => t.id === id);
  if (!leer()) {
    raiz.innerHTML = '<div class="vacio"><p>Ese torneo no existe.</p><a class="boton" href="#/torneos">Ver mis torneos</a></div>';
    return;
  }
  const eliminar = () => {
    if (!confirm('Se borrará este torneo con todos sus resultados. No se puede deshacer. ¿Eliminar?')) return;
    if (almacen.guardar({ torneos: almacen.datos.torneos.filter((t) => t.id !== id) })) location.hash = '#/torneos';
    else avisar('No se ha podido eliminar.');
  };
  let t = leer();
  let e;
  let mapa;
  try {
    e = calcular(t);
    mapa = new Map(t.equipos.map((x) => [x.id, equipoTorneo(t, x.id, equipos)]));
  } catch {
    raiz.innerHTML = `<a class="volver" href="#/torneos">‹ Torneos</a><h1>${esc(t.nombre)}</h1><div class="vacio"><p>Los datos de este torneo están dañados y no se puede abrir.</p><button class="boton peligro">Eliminar torneo</button></div>`;
    raiz.querySelector('button').addEventListener('click', eliminar);
    return;
  }
  const { formato } = t.config;
  const pestanas = [['partidos', 'Partidos'], ...(formato === 'copa' ? [] : [['tabla', formato === 'liga' ? 'Tabla' : 'Grupos']]), ...(formato === 'liga' ? [] : [['cuadro', 'Cuadro']]), ['goles', 'Goleadores']];
  const visto = vistos.get(id) ?? { pestana: 'partidos', jornada: Math.max(0, e.actual < 0 ? e.jornadas.length - 1 : e.actual), ultimo: null };
  vistos.set(id, visto);

  raiz.innerHTML = `<a class="volver" href="#/torneos">‹ Torneos</a><h1>${esc(t.nombre)}</h1>
    <div id="cabecera"></div><div id="ultimo" aria-live="polite"></div>
    <div class="segmentos pestanas" role="group" aria-label="Partes del torneo">${pestanas.map(([v, n]) => `<button data-pestana="${v}">${n}</button>`).join('')}</div>
    <div id="contenido"></div>
    <details class="normas"><summary>Normas y sorteo</summary><div id="normas"></div></details>
    <a class="boton" href="#/crear-torneo/${esc(id)}">Duplicar torneo</a>
    <button class="boton peligro" data-eliminar>Eliminar torneo</button>
    <dialog class="hoja" aria-label="Partido"></dialog>`;
  const $ = (s) => raiz.querySelector(s);
  const hoja = $('dialog');
  hoja.addEventListener('click', (ev) => { if (ev.target === hoja) hoja.close(); });

  const corto = (idEquipo) => {
    if (!idEquipo) return '<span class="por-decidir">Por decidir</span>';
    const x = mapa.get(idEquipo);
    return `<span class="nombre-equipo">${esc(x.nombreCorto)} <small>${esc(x.temporada.slice(2))}</small></span>`;
  };
  const escudoDe = (idEquipo, n) => (idEquipo ? escudo(mapa.get(idEquipo), n) : `<span class="hueco" style="width:${n}px;height:${n}px"></span>`);

  // --- Cabecera: podio o botones para avanzar ---
  function pintarCabecera() {
    if (e.terminado) {
      const { campeon, subcampeon, terceros } = e.podio;
      const puesto = (ids, n, texto) => (ids.length ? `<li class="p${n}">${ids.map((x) => `<div>${escudo(mapa.get(x), n === 1 ? 60 : 44)}<b>${esc(mapa.get(x).nombreCorto)}</b><small>${esc(mapa.get(x).temporada)}</small></div>`).join('')}<span>${texto}</span></li>` : '');
      $('#cabecera').innerHTML = `<ol class="podio" aria-label="Podio">${puesto([subcampeon], 2, 'Subcampeón')}${puesto([campeon], 1, 'Campeón')}${puesto(terceros, 3, terceros.length > 1 ? 'Semifinalistas' : 'Tercero')}</ol>`;
      return;
    }
    const j = e.jornadas[e.actual];
    const quedan = j.partidos.filter((p) => !p.resultado).length;
    $('#cabecera').innerHTML = `<p class="cuenta">${esc(FORMATOS[formato])} · ${esc(j.titulo)} · ${e.jugados} de ${e.total} partidos</p><progress value="${e.jugados}" max="${e.total}" aria-label="Partidos jugados"></progress>
      <button class="boton principal" data-avanzar="partido">Jugar siguiente partido</button>
      <div class="dos avanzar">${quedan > 1 ? `<button class="boton" data-avanzar="jornada">Jugar ${/^Jornada/.test(j.titulo) ? 'la jornada' : 'la ronda'}</button>` : ''}<button class="boton" data-avanzar="todo">Hasta el final</button></div>`;
  }

  // --- Partidos ---
  function filaPartido(p) {
    const r = p.resultado;
    const suma = (lado, goles) => goles + (r.prorroga?.[lado] ?? 0);
    const extra = r?.penaltis ? `Penaltis ${r.penaltis.a}-${r.penaltis.b}` : r?.prorroga ? 'Tras la prórroga' : '';
    const abajo = [/^Jornada/.test(e.jornadas[visto.jornada].titulo) ? p.titulo : '', extra].filter(Boolean).join(' · ');
    return `<li><button class="partido" data-partido="${p.id}"${p.a && p.b ? '' : ' disabled'}>${corto(p.a)}${escudoDe(p.a, 26)}<b>${r ? `${suma('a', r.golesA)}-${suma('b', r.golesB)}` : '–'}</b>${escudoDe(p.b, 26)}${corto(p.b)}${abajo ? `<small>${esc(abajo)}</small>` : ''}</button></li>`;
  }
  function pintarPartidos() {
    const j = e.jornadas[visto.jornada];
    const descansan = formato === 'liga' && t.equipos.length % 2 ? t.equipos.find((x) => !j.partidos.some((p) => p.a === x.id || p.b === x.id)) : null;
    const flecha = (paso, texto, d) => `<button class="boton-icono" data-paso="${paso}" aria-label="${texto}"${e.jornadas[visto.jornada + paso] ? '' : ' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></button>`;
    $('#contenido').innerHTML = `<div class="jornada">${flecha(-1, 'Anterior', 'M15 5l-7 7 7 7')}<select aria-label="Jornada">${e.jornadas.map((x, i) => `<option value="${i}"${i === visto.jornada ? ' selected' : ''}>${esc(x.titulo)}${x.partidos.every((p) => p.resultado) ? ' ✓' : ''}</option>`).join('')}</select>${flecha(1, 'Siguiente', 'M9 5l7 7-7 7')}</div>
      <ul class="lista rejilla">${j.partidos.map(filaPartido).join('')}</ul>${descansan ? `<p class="ayuda">Descansa ${esc(descansan.nombre)}.</p>` : ''}`;
  }

  // --- Clasificación ---
  const filaTabla = (f, i, marcar) => `<tr${marcar && f.pasa ? ' class="pasa"' : ''}><td>${i + 1}</td><th scope="row"><span class="equipo-tabla">${escudoDe(f.id, 24)}${corto(f.id)}${f.porSorteo ? '<abbr title="Decidido por sorteo">*</abbr>' : ''}</span></th><td>${f.pj}</td><td class="ancho">${f.victorias}</td><td class="ancho">${f.empates}</td><td class="ancho">${f.derrotas}</td><td class="ancho">${f.goles}-${f.encajados}</td><td>${f.diferencia > 0 ? '+' : f.diferencia < 0 ? '−' : ''}${Math.abs(f.diferencia)}</td><td><b>${f.puntos}</b></td></tr>`;
  const tabla = (filas, marcar) => `<table class="clasificacion"><thead><tr><th scope="col">N.º</th><th scope="col">Equipo</th><th scope="col"><abbr title="Partidos jugados">PJ</abbr></th><th scope="col" class="ancho">G</th><th scope="col" class="ancho">E</th><th scope="col" class="ancho">P</th><th scope="col" class="ancho">Goles</th><th scope="col"><abbr title="Diferencia de goles">Dif</abbr></th><th scope="col">Pts</th></tr></thead><tbody>${filas.map((f, i) => filaTabla(f, i, marcar)).join('')}</tbody></table>`;
  function pintarTabla() {
    const conGrupos = formato === 'grupos';
    const sorteo = e.grupos.some((g) => g.tabla.some((f) => f.porSorteo));
    $('#contenido').innerHTML = `<div class="${conGrupos ? 'grupos' : ''}">${e.grupos.map((g) => `<section class="panel">${conGrupos ? `<h2>${g.nombre}</h2>` : ''}${tabla(g.tabla, conGrupos)}</section>`).join('')}</div>
      ${e.siguientes ? `<section class="panel"><h2>Mejores ${ordinal(t.config.clasificados + 1)}</h2>${tabla(e.siguientes, true)}<p class="ayuda">Ordenados por media de puntos y goles por partido.</p></section>` : ''}
      ${conGrupos ? `<p class="ayuda">En verde, los que ${e.grupos.every((g) => g.completo) ? 'han pasado' : 'pasarían ahora mismo'} a las eliminatorias.</p>` : ''}${sorteo ? '<p class="ayuda">* Igualados en todo: decidido por sorteo.</p>' : ''}`;
  }

  // --- Cuadro ---
  function cruceHtml(c) {
    const lado = (x, i) => `<div class="${c.ganador && x === c.ganador ? 'gana' : c.ganador ? 'pierde' : ''}">${escudoDe(x, 24)}${corto(x)}<b>${c.global ? c.global[i] : ''}</b></div>`;
    if (c.exento) return `<div class="cruce">${lado(c.a, 0)}<small>${c.a ? 'Pasa' : 'Pasará'} sin jugar</small></div>`;
    const ultimo = c.partidos.at(-1);
    const r = ultimo.resultado;
    const pen = r?.penaltis && (c.partidos.length === 2 ? [r.penaltis.b, r.penaltis.a] : [r.penaltis.a, r.penaltis.b]);
    const notas = [c.partidos.length === 2 && c.global ? (c.ganador ? 'Global' : 'Tras la ida') : '', pen ? `Penaltis ${pen[0]}-${pen[1]}` : r?.prorroga ? 'Prórroga' : ''].filter(Boolean).join(' · ');
    const abre = c.partidos.findLast?.((p) => p.resultado) ?? c.partidos[0];
    return `<button class="cruce" data-partido="${abre.id}"${c.a && c.b ? '' : ' disabled'}>${lado(c.a, 0)}${lado(c.b, 1)}${notas ? `<small>${notas}</small>` : ''}</button>`;
  }
  function pintarCuadro() {
    $('#contenido').innerHTML = `<div class="cuadro" tabindex="0" role="region" aria-label="Cuadro de eliminatorias">${e.cuadro.rondas.map((r) => `<section><h2>${r.titulo}</h2><div>${r.cruces.map(cruceHtml).join('')}</div></section>`).join('')}</div>
      ${e.cuadro.rondas.length > 2 ? '<p class="ayuda">Desliza hacia los lados para ver todas las rondas.</p>' : ''}
      ${e.cuadro.tercero ? `<section class="tercero"><h2>Tercer puesto</h2>${cruceHtml(e.cuadro.tercero)}</section>` : ''}`;
  }

  function pintarGoleadores() {
    const lista = goleadoresTorneo(t, e).slice(0, CONFIG.torneos.maximosGoleadores);
    $('#contenido').innerHTML = lista.length ? `<section class="panel"><ol class="goleadores">${lista.map((g) => {
      const x = mapa.get(g.equipo);
      const j = x.titulares.find((y) => y.id === g.id);
      return `<li>${avatar(j, x)}<span class="fila-texto"><b>${esc(j.nombre)}</b><small>${esc(x.nombre)}</small></span><span class="goles"><b>${g.goles}</b><small>${g.goles === 1 ? 'gol' : 'goles'}</small></span></li>`;
    }).join('')}</ol></section>` : '<p class="vacio">Todavía no hay goles.</p>';
  }

  function pintarNormas() {
    const c = t.config;
    const frases = explicar(c, t.equipos);
    if (formato !== 'copa') frases.push(`Puntos: ${c.puntos.victoria} por ganar, ${c.puntos.empate} por empatar y ${c.puntos.derrota} por perder. Desempates: ${c.desempates.map((d) => DESEMPATES[d].toLowerCase()).join(', ')} y sorteo.`);
    if (formato !== 'liga') {
      frases.push(`Sorteo: ${SORTEOS[c.sorteo].toLowerCase()}. Eliminatorias ${c.vueltasCopa === 2 ? `a ida y vuelta${c.finalUnica ? ', con final a partido único' : ''}. Los goles fuera de casa no valen doble` : 'a partido único'}. Si hay empate, prórroga y penaltis.`);
    }
    frases.push(c.ventajaCampo ? 'Hay ventaja para el equipo de casa.' : 'Todos los partidos son en campo neutral.');
    frases.push('Las notas y los ajustes del motor son los que había al crear el torneo, aunque después los cambies.');
    const equiposTxt = [...t.equipos].sort((x, y) => y.nota - x.nota).map((x) => `<li>${esc(x.nombre)} <b>${nota3(x.nota)}</b></li>`).join('');
    $('#normas').innerHTML = `${frases.map((f) => `<p>${esc(f)}</p>`).join('')}<ul class="notas-torneo">${equiposTxt}</ul><p class="ayuda">Semilla: ${esc(t.semilla)}</p>`;
  }

  // --- Ficha de un partido ---
  const buscar = (idPartido) => {
    const jornada = e.jornadas.findIndex((j) => j.partidos.some((p) => p.id === idPartido));
    return { jornada, partido: e.jornadas[jornada].partidos.find((p) => p.id === idPartido) };
  };
  function acta(p) {
    const [a, b] = [mapa.get(p.a), mapa.get(p.b)];
    const otro = p.vuelta && p.idaResultado ? `<p class="desenlace">Ida: ${esc(b.nombre)} ${p.idaResultado.golesA}-${p.idaResultado.golesB} ${esc(a.nombre)}${p.resultado && !p.resultado.prorroga ? `<br>Pasa ${esc((p.resultado.ganador === 'a' ? a : b).nombre)}` : ''}</p>` : '';
    return `${marcador(p.resultado, a, b)}${otro}${listaGoles(golesPartido(t, p), a, b)}`;
  }
  function abrirPartido(idPartido) {
    const { partido: p, jornada } = buscar(idPartido);
    if (!p.a || !p.b) return;
    const titulo = e.jornadas[jornada].titulo;
    if (p.resultado) hoja.innerHTML = `<h2>${esc(titulo)}</h2>${acta(p)}`;
    else {
      const [a, b] = [mapa.get(p.a), mapa.get(p.b)];
      const x = crearMotor(t.motor).probabilidades(a, b, { campo: p.campo });
      hoja.innerHTML = `<h2>${esc(titulo)}</h2><div class="previa"><div>${escudo(a, 56)}<b>${esc(a.nombre)}</b><small>${nota3(a.nota)}</small></div><span>contra</span><div>${escudo(b, 56)}<b>${esc(b.nombre)}</b><small>${nota3(b.nota)}</small></div></div>
        ${p.vuelta && p.idaResultado ? `<p class="desenlace">Ida: ${esc(b.nombre)} ${p.idaResultado.golesA}-${p.idaResultado.golesB} ${esc(a.nombre)}</p>` : ''}
        <div class="barra-1x2" aria-hidden="true"><i class="a" style="flex:${x.a}"></i><i class="x" style="flex:${x.empate}"></i><i class="b" style="flex:${x.b}"></i></div>
        <dl class="valores-1x2"><div class="a"><dt>Gana</dt><dd>${porcentaje(x.a)}</dd></div><div class="x"><dt>Empate</dt><dd>${porcentaje(x.empate)}</dd></div><div class="b"><dt>Gana</dt><dd>${porcentaje(x.b)}</dd></div></dl>
        ${jornada === e.actual ? '<button class="boton principal" data-jugar-este>Jugar este partido</button>' : '<p class="ayuda">Antes hay que terminar la jornada anterior.</p>'}`;
    }
    hoja.insertAdjacentHTML('beforeend', '<button class="boton" data-cerrar>Cerrar</button>');
    hoja.querySelector('[data-cerrar]').addEventListener('click', () => hoja.close());
    hoja.querySelector('[data-jugar-este]')?.addEventListener('click', () => {
      if (avanzar(jugarPartido(t, idPartido), idPartido)) abrirPartido(idPartido);
    });
    if (!hoja.open) hoja.showModal();
    hoja.scrollTop = 0;
  }

  // --- Avanzar ---
  function avanzar(nuevo, unPartido = null) {
    const jornada = e.actual;
    if (!almacen.guardar({ torneos: almacen.datos.torneos.map((x) => (x.id === id ? nuevo : x)) })) {
      avisar('No hay espacio para guardar el resultado en este dispositivo.');
      return false;
    }
    t = nuevo;
    e = calcular(t);
    visto.jornada = e.terminado && !unPartido ? e.jornadas.length - 1 : jornada;
    visto.ultimo = unPartido;
    pintar();
    return true;
  }

  function pintarContenido() {
    raiz.querySelectorAll('[data-pestana]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.pestana === visto.pestana));
    ({ partidos: pintarPartidos, tabla: pintarTabla, cuadro: pintarCuadro, goles: pintarGoleadores })[visto.pestana]();
  }
  function pintar() {
    pintarCabecera();
    $('#ultimo').innerHTML = visto.ultimo ? acta(buscar(visto.ultimo).partido) : '';
    pintarContenido();
  }

  $('#cabecera').addEventListener('click', (ev) => {
    const que = ev.target.closest('[data-avanzar]')?.dataset.avanzar;
    if (que === 'partido') {
      const p = e.jornadas[e.actual].partidos.find((x) => !x.resultado);
      avanzar(jugarPartido(t, p.id), p.id);
    } else if (que === 'jornada') avanzar(jugarJornada(t));
    else if (que === 'todo' && confirm(`Se jugarán los ${e.total - e.jugados} partidos que faltan. ¿Seguir?`)) avanzar(jugarTodo(t));
    // El botón se vuelve a pintar: se recupera el foco para seguir con teclado o VoiceOver.
    if (que) $(`[data-avanzar="${que}"]`)?.focus({ preventScroll: true });
  });
  raiz.querySelector('.pestanas').addEventListener('click', (ev) => {
    const boton = ev.target.closest('[data-pestana]');
    if (!boton) return;
    visto.pestana = boton.dataset.pestana;
    pintarContenido();
  });
  $('#contenido').addEventListener('click', (ev) => {
    const paso = ev.target.closest('[data-paso]');
    const partido = ev.target.closest('[data-partido]');
    if (paso) {
      visto.jornada += Number(paso.dataset.paso);
      pintarPartidos();
    } else if (partido) abrirPartido(partido.dataset.partido);
  });
  $('#contenido').addEventListener('change', (ev) => {
    if (!ev.target.matches('.jornada select')) return;
    visto.jornada = Number(ev.target.value);
    pintarPartidos();
  });
  $('[data-eliminar]').addEventListener('click', eliminar);
  pintarNormas();
  pintar();
}
