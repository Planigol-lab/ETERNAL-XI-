import { CONFIG } from '../../config.js';
import { DESEMPATES, SORTEOS, configInicial, crearTorneo, equiposEnCuadro, explicar, ordinal, sortear, validarConfig } from '../../torneos/index.js';
import { crearAzar, nuevaSemilla } from '../../motor/index.js';
import { escudo } from '../componentes.js';
import { avisar, esc, nota3 } from '../util.js';

// Se conserva mientras la app siga abierta, por si sales a mirar un equipo.
let borrador = null;

const NOMBRES = { liga: 'Mi liguilla', copa: 'Mi copa', grupos: 'Mi torneo' };
const opciones = (pares, elegida) => pares.map(([v, t]) => `<option value="${v}"${v === elegida ? ' selected' : ''}>${esc(t)}</option>`).join('');
const numeros = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => [a + i, String(a + i)]);
const segmentos = (nombre, pares, elegida, etiqueta) => `<div class="segmentos" role="group" aria-label="${etiqueta}">${pares.map(([v, t]) => `<button type="button" data-elegir="${nombre}" data-valor="${v}" aria-pressed="${v === elegida}">${t}</button>`).join('')}</div>`;

export function crearTorneoVista(raiz, contexto, idDuplicado) {
  const { equipos: todos, almacen, configMotor } = contexto;
  const base = idDuplicado && almacen.datos.torneos.find((t) => t.id === idDuplicado);
  if (base) {
    borrador = { nombre: `${base.nombre} (otra vez)`.slice(0, 40), ids: base.equipos.map((e) => e.id), config: structuredClone(base.config), sorteo: null, tocado: true };
    history.replaceState(null, '', '#/crear-torneo'); // al recargar no se vuelve a duplicar
    const faltan = borrador.ids.filter((id) => !todos.some((e) => e.id === id)).length;
    if (faltan) avisar(`${faltan === 1 ? 'Un equipo ya no existe' : `${faltan} equipos ya no existen`} y no se ha copiado.`);
  }
  const porNota = [...todos].sort((a, b) => b.nota - a.nota);
  borrador ??= { nombre: '', ids: porNota.slice(0, 8).map((e) => e.id), config: configInicial(), sorteo: null, tocado: false };
  const b = borrador;
  b.ids = b.ids.filter((id) => todos.some((e) => e.id === id));
  const elegidos = () => porNota.filter((e) => b.ids.includes(e.id));
  const porId = new Map(todos.map((e) => [e.id, e]));

  raiz.innerHTML = `<a class="volver" href="#/torneos">‹ Torneos</a><h1>Crear torneo</h1>
    <div class="columnas"><div>
      <section class="panel"><label class="campo-form">Nombre<input id="nombre" maxlength="40" autocomplete="off" value="${esc(b.nombre)}"></label>
        <h2>Formato</h2><div id="formato"></div></section>
      <section class="panel"><h2>Equipos <small id="cuantos"></small></h2>
        <div class="acciones">${[['todos', 'Todos'], ['ninguno', 'Ninguno'], ...(todos.some((e) => e.tipo === 'seleccion') ? [['clubes', 'Solo clubes'], ['selecciones', 'Solo selecciones']] : [])].map(([v, t]) => `<button type="button" class="boton" data-grupo="${v}">${t}</button>`).join('')}</div>
        <ul class="lista elegir" id="equipos"></ul></section>
    </div><div>
      <section class="panel" id="opciones"></section>
      <section class="panel" id="sorteo"></section>
      <section class="panel resumen" id="resumen" aria-live="polite"></section>
      <button class="boton principal" data-crear>Crear torneo</button>
    </div></div>`;
  const $ = (s) => raiz.querySelector(s);

  function pintarEquipos() {
    $('#equipos').innerHTML = porNota.map((e) => `<li><label class="fila">${escudo(e, 36)}<span class="fila-texto"><b>${esc(e.nombreCorto)}</b><small>${esc(e.temporada)} · ${nota3(e.nota)}</small></span><input type="checkbox" value="${esc(e.id)}"${b.ids.includes(e.id) ? ' checked' : ''}></label></li>`).join('');
  }

  function pintarOpciones() {
    const c = b.config;
    const interruptor = (nombre, texto, ayuda) => `<label class="interruptor"><span>${texto}${ayuda ? `<small>${ayuda}</small>` : ''}</span><input type="checkbox" role="switch" data-interruptor="${nombre}"${c[nombre] ? ' checked' : ''}></label>`;
    const lista = (nombre, texto, pares, valor) => `<label class="campo-form">${texto}<select data-numero="${nombre}">${opciones(pares, valor)}</select></label>`;
    const vueltas = [[1, 'Ida'], [2, 'Ida y vuelta']];
    const enCuadro = equiposEnCuadro(c, b.ids.length);
    $('#opciones').innerHTML = `
      ${c.formato === 'grupos' ? `<h2>Grupos</h2>
        <div class="dos">${lista('grupos', 'Número de grupos', numeros(1, 16), c.grupos)}${lista('clasificados', 'Pasan por grupo', numeros(1, 8), c.clasificados)}</div>
        ${lista('terceros', `Mejores ${ordinal(c.clasificados + 1)} que pasan`, [[0, 'Ninguno'], ...numeros(1, 15)], c.terceros)}` : ''}
      ${c.formato !== 'copa' ? `${c.formato === 'liga' ? '<h2>Liguilla</h2>' : ''}<p class="rotulo">Partidos ${c.formato === 'liga' ? 'entre cada pareja' : 'en los grupos'}</p>${segmentos('vueltasLiga', vueltas, c.vueltasLiga, 'Partidos de liguilla')}
        <details${b.abierto ? ' open' : ''} data-normas><summary>Puntos y desempates</summary>
          <div class="tres">${[['victoria', 'Ganar'], ['empate', 'Empatar'], ['derrota', 'Perder']].map(([k, t]) => lista(`puntos.${k}`, t, numeros(0, 10), c.puntos[k])).join('')}</div>
          <p class="rotulo">Si empatan a puntos, decide:</p>
          <ol class="orden">${c.desempates.map((d, i) => `<li><span>${i + 1}. ${DESEMPATES[d]}</span><button type="button" class="boton-icono" data-subir="${i}" aria-label="Subir ${DESEMPATES[d]}"${i ? '' : ' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></li>`).join('')}</ol>
          <p class="ayuda">Si siguen igual en todo, se decide por sorteo.</p></details>` : ''}
      ${c.formato !== 'liga' ? `<h2>Eliminatorias</h2>${segmentos('vueltasCopa', [[1, 'Partido único'], vueltas[1]], c.vueltasCopa, 'Partidos de cada eliminatoria')}
        ${c.vueltasCopa === 2 ? interruptor('finalUnica', 'Final a partido único') : ''}
        ${enCuadro >= 4 || c.tercerPuesto ? interruptor('tercerPuesto', 'Partido por el tercer puesto') : ''}` : ''}
      ${interruptor('ventajaCampo', 'Ventaja de campo', 'El equipo de casa juega algo mejor. Las eliminatorias a partido único son siempre en campo neutral.')}`;
  }

  // Sorteo manual: parte de uno al azar y se cambian equipos de sitio.
  function sorteoManual() {
    const lista = elegidos();
    const clave = JSON.stringify([b.config.formato, b.config.formato === 'grupos' && b.config.grupos, lista.map((e) => e.id)]);
    if (b.sorteo?.clave !== clave) b.sorteo = { clave, reparto: sortear({ ...b.config, sorteo: 'bombos' }, lista, crearAzar(nuevaSemilla())) };
    return b.sorteo.reparto;
  }
  function pintarSorteo() {
    const caja = $('#sorteo');
    const c = b.config;
    caja.hidden = c.formato === 'liga';
    if (caja.hidden) return;
    const errores = validarConfig(c, b.ids.length);
    let manual = '';
    if (c.sorteo === 'manual' && !errores.length) {
      const r = sorteoManual();
      const exentos = (r.cruces ?? []).filter((x) => x[1] === null).map((x) => x[0]);
      const selector = (id, sitio) => {
        // Un exento solo se cambia por otro exento.
        const pares = elegidos().filter((e) => exentos.includes(e.id) === exentos.includes(id)).map((e) => [e.id, e.nombre]);
        return `<select data-hueco="${sitio}" aria-label="Equipo">${pares.map(([v, t]) => `<option value="${esc(v)}"${v === id ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
      };
      manual = `<p class="ayuda">Al elegir un equipo, se cambia de sitio con el que estaba.</p>${r.grupos
        ? r.grupos.map((g, i) => `<fieldset><legend>Grupo ${String.fromCharCode(65 + i)}</legend>${g.map((id, k) => selector(id, `${i}.${k}`)).join('')}</fieldset>`).join('')
        : r.cruces.map(([x, y], i) => `<fieldset><legend>Cruce ${i + 1}</legend>${selector(x, `${i}.0`)}${y ? selector(y, `${i}.1`) : '<p class="ayuda">Pasa sin jugar</p>'}</fieldset>`).join('')}`;
    }
    const ayuda = { azar: 'Puede tocar cualquiera con cualquiera.', bombos: 'Los equipos se separan por nota para que los mejores no se crucen al principio.', manual: '' }[c.sorteo];
    caja.innerHTML = `<h2>Sorteo</h2>${segmentos('sorteo', Object.entries(SORTEOS), c.sorteo, 'Tipo de sorteo')}${ayuda ? `<p class="ayuda">${ayuda}</p>` : ''}${manual}`;
  }

  function pintar() {
    const c = b.config;
    if (!b.tocado) c.grupos = Math.max(2, Math.min(16, Math.round(b.ids.length / 4)));
    $('#formato').innerHTML = segmentos('formato', [['liga', 'Liguilla'], ['copa', 'Copa'], ['grupos', 'Grupos + copa']], c.formato, 'Formato');
    $('#nombre').placeholder = NOMBRES[c.formato];
    $('#cuantos').textContent = b.ids.length === 1 ? '1 elegido' : `${b.ids.length} elegidos`;
    pintarOpciones();
    pintarSorteo();
    const errores = validarConfig(c, b.ids.length);
    $('#resumen').innerHTML = errores.length
      ? `<h2>No se puede jugar así</h2><ul class="error">${errores.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>`
      : `<h2>Así será</h2>${explicar(c, elegidos()).map((f) => `<p>${esc(f)}</p>`).join('') || ''}${c.formato === 'copa' ? '<p>Si hay empate, prórroga y penaltis.</p>' : ''}`;
    $('[data-crear]').disabled = errores.length > 0;
  }

  $('#nombre').addEventListener('input', (ev) => { b.nombre = ev.target.value; });
  $('#equipos').addEventListener('change', (ev) => {
    const { value, checked } = ev.target;
    b.ids = checked ? [...b.ids, value] : b.ids.filter((id) => id !== value);
    pintar();
  });
  const elegirTodos = (ids) => { b.ids = ids; pintarEquipos(); pintar(); };
  const GRUPOS = { todos: () => true, ninguno: () => false, clubes: (e) => e.tipo !== 'seleccion', selecciones: (e) => e.tipo === 'seleccion' };
  raiz.querySelectorAll('[data-grupo]').forEach((x) => x.addEventListener('click', () => elegirTodos(porNota.filter(GRUPOS[x.dataset.grupo]).slice(0, CONFIG.torneos.maximoEquipos).map((e) => e.id))));

  const cambios = raiz.querySelector('.columnas');
  cambios.addEventListener('click', (ev) => {
    const elegir = ev.target.closest('[data-elegir]');
    const subir = ev.target.closest('[data-subir]');
    if (elegir) {
      const { elegir: nombre, valor } = elegir.dataset;
      b.config[nombre] = nombre.startsWith('vueltas') ? Number(valor) : valor;
      if (nombre === 'formato' && valor === 'copa' && b.ids.length < 4) b.config.tercerPuesto = false;
      pintar();
      raiz.querySelector(`[data-elegir="${nombre}"][data-valor="${valor}"]`)?.focus({ preventScroll: true });
    } else if (subir) {
      const i = Number(subir.dataset.subir);
      const d = b.config.desempates;
      [d[i - 1], d[i]] = [d[i], d[i - 1]];
      pintar();
    }
  });
  cambios.addEventListener('change', (ev) => {
    const { numero, interruptor, hueco } = ev.target.dataset;
    if (numero) {
      const [clave, sub] = numero.split('.');
      if (sub) b.config[clave][sub] = Number(ev.target.value);
      else b.config[clave] = Number(ev.target.value);
      if (clave === 'grupos') b.tocado = true;
      pintar();
      raiz.querySelector(`[data-numero="${numero}"]`)?.focus({ preventScroll: true });
    } else if (interruptor) {
      b.config[interruptor] = ev.target.checked;
      pintar();
      raiz.querySelector(`[data-interruptor="${interruptor}"]`)?.focus({ preventScroll: true });
    } else if (hueco) {
      const filas = b.sorteo.reparto.grupos ?? b.sorteo.reparto.cruces;
      const [i, k] = hueco.split('.').map(Number);
      const antes = filas[i][k];
      const nuevo = ev.target.value;
      for (const f of filas) f.forEach((id, n) => { if (id === nuevo) f[n] = antes; });
      filas[i][k] = nuevo;
      pintar();
    }
  });
  cambios.addEventListener('toggle', (ev) => { if (ev.target.matches?.('[data-normas]')) b.abierto = ev.target.open; }, true);

  $('[data-crear]').addEventListener('click', () => {
    try {
      const torneo = crearTorneo({
        id: `t${Date.now().toString(36)}`, nombre: b.nombre.trim() || NOMBRES[b.config.formato], creado: new Date().toISOString(), semilla: nuevaSemilla(),
        config: b.config, equipos: b.ids.map((id) => porId.get(id)), configMotor: configMotor(), sorteo: b.config.sorteo === 'manual' && b.config.formato !== 'liga' ? sorteoManual() : null,
      });
      if (!almacen.guardar({ torneos: [torneo, ...almacen.datos.torneos] })) throw new Error('No hay espacio para guardar el torneo en este dispositivo.');
      borrador = null;
      location.replace(`#/torneo/${torneo.id}`);
    } catch (e) {
      avisar(e.message);
    }
  });

  pintarEquipos();
  pintar();
}
