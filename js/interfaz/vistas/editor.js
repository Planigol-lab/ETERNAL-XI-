import { CONFIG } from '../../config.js';
import { FORMACIONES, POSICIONES } from '../../datos/formaciones.js';
import { cambiarFormacion, cambiarTitular, copiarEquipo, equipoEnBlanco, idNuevo, jugadorNuevo, PROPIO, puedeOcupar } from '../../datos/mis-equipos.js';
import { prepararEquipo } from '../../datos/equipos.js';
import { notaDesdeValoracion } from '../../datos/notas.js';
import { errorNota, validarEquipo } from '../../datos/validador.js';
import { avatar, campo, escudo, filaJugador } from '../componentes.js';
import { prepararEscudo, recortarFoto } from '../recortar.js';
import { avisar, decimal, esc, nota3 } from '../util.js';
import { CRITERIOS } from './equipo.js';

// Cambios sin guardar de cada equipo. Se conservan mientras la app siga abierta.
const borradores = new Map();

const PATRONES = { liso: 'Liso', rayas: 'Rayas', mangas: 'Bandas a los lados' };
const temporadas = Array.from({ length: 28 }, (_, i) => {
  const inicio = CONFIG.equipos.primerAnio - 1 + i;
  return `${inicio}-${String((inicio + 1) % 100).padStart(2, '0')}`;
}).reverse();
const ultimoAnio = Number(temporadas[0].slice(0, 4)) + 1;
const anios = Array.from({ length: ultimoAnio - CONFIG.equipos.primerAnioSelecciones + 1 }, (_, i) => String(ultimoAnio - i));
// Un club lleva temporada (2009-10) o un solo año (2019, como en Sudamérica); una selección, un año.
const fechas = (e) => (e.tipo ? anios : [...temporadas, ...anios.filter((a) => a >= CONFIG.equipos.primerAnio)]);
const opciones = (lista, elegida) => lista.map(([v, t]) => `<option value="${esc(v)}"${v === elegida ? ' selected' : ''}>${esc(t)}</option>`).join('');

const original = (contexto, id) => contexto.originales.crudos.find((e) => e.id === id);
const guardado = (contexto, id) => {
  const e = contexto.equipos.find((x) => x.id === id);
  return !e || e.origen === 'original' ? original(contexto, id) : contexto.almacen.datos.misEquipos[id];
};

export function crear(raiz, contexto) {
  const lista = [...contexto.equipos].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  raiz.innerHTML = `<a class="volver" href="#/equipos">‹ Equipos</a><h1>Crear equipo</h1>
    <section class="panel"><h2>Copiar un equipo</h2><p>Lo más rápido: parte de un equipo que ya existe y cambia lo que quieras. El original no se toca.</p>
      <select aria-label="Equipo que copiar">${opciones(lista.map((e) => [e.id, e.nombre]))}</select><button class="boton principal" data-copiar>Copiar este equipo</button></section>
    <section class="panel"><h2>Empezar de cero</h2><p>Un equipo con 16 jugadores de ejemplo para que pongas los tuyos.</p><button class="boton" data-blanco>Crear equipo en blanco</button></section>`;
  const empezar = (hacer) => {
    const id = idNuevo('propio-equipo', new Set([...contexto.equipos.map((e) => e.id), ...borradores.keys(), ...Object.keys(contexto.almacen.datos.misEquipos)]));
    borradores.set(id, { equipo: hacer(id), imagenes: {}, nuevo: true });
    location.hash = `#/editar/${id}`;
  };
  raiz.querySelector('[data-copiar]').addEventListener('click', () => {
    const origen = raiz.querySelector('select').value;
    empezar((id) => copiarEquipo(guardado(contexto, origen), id));
    // La copia se lleva también las imágenes propias.
    const borrador = [...borradores.values()].at(-1);
    for (const [clave, imagen] of contexto.imagenes.mapa) {
      if (clave === origen || clave.startsWith(`${origen}/`)) borrador.imagenes[borrador.equipo.id + clave.slice(origen.length)] = imagen;
    }
  });
  raiz.querySelector('[data-blanco]').addEventListener('click', () => empezar(equipoEnBlanco));
}

export function editar(raiz, contexto, id) {
  if (!borradores.has(id)) {
    const partida = guardado(contexto, id);
    if (!partida) {
      raiz.innerHTML = '<div class="vacio"><p>Ese equipo no existe.</p><a class="boton" href="#/equipos">Ver todos los equipos</a></div>';
      return;
    }
    borradores.set(id, { equipo: structuredClone(partida), imagenes: {}, nuevo: false });
  }
  const borrador = borradores.get(id);
  const { almacen, imagenes, originales } = contexto;
  const esOriginal = Boolean(original(contexto, id));
  const tieneCambiosGuardados = esOriginal && Object.hasOwn(almacen.datos.misEquipos, id);

  const verImagenes = () => new Map([...imagenes.mapa, ...Object.entries(borrador.imagenes)]);
  const preparado = () => prepararEquipo(borrador.equipo, originales.fotos, verImagenes(), originales.escudos);

  raiz.innerHTML = `
    <a class="volver" href="${borrador.nuevo ? '#/equipos' : `#/equipo/${esc(id)}`}">‹ Volver</a>
    <h1>${borrador.nuevo ? 'Equipo nuevo' : 'Editar equipo'}</h1>
    <div id="resumen"></div>
    <div class="columnas"><div>
      <section><label class="campo-form">Formación<select name="formacion">${opciones(Object.keys(FORMACIONES).map((f) => [f, f]), borrador.equipo.formacion)}</select></label>
        <div id="once"></div><p class="ayuda">Toca a un jugador para cambiarlo por otro o editar su nota.</p></section>
      <section><h2>Suplentes</h2><ul class="lista" id="suplentes"></ul><button class="boton" data-anadir>Añadir jugador</button></section>
    </div><div>
      <section class="panel"><h2>Datos del equipo</h2><form id="datos" autocomplete="off"></form></section>
    </div></div>
    <div class="error" id="errores" role="alert" hidden></div>
    <button class="boton principal" data-guardar>Guardar equipo</button>
    <button class="boton" data-descartar>Descartar cambios</button>
    ${tieneCambiosGuardados ? '<button class="boton peligro" data-restaurar>Restaurar valores originales</button>' : ''}
    ${!esOriginal && !borrador.nuevo ? '<button class="boton peligro" data-eliminar>Eliminar este equipo</button>' : ''}
    <dialog class="hoja" aria-label="Jugador"></dialog>`;
  const $ = (s) => raiz.querySelector(s);
  const hoja = $('dialog');
  hoja.addEventListener('click', (ev) => { if (ev.target === hoja) hoja.close(); });

  function pintar() {
    const e = preparado();
    $('#resumen').innerHTML = `<div class="ficha-equipo">${escudo(e, 56)}<div><b>${esc(e.nombre)}</b></div><div class="nota-grande"><strong>${nota3(e.nota)}</strong><small>nota media del 11</small></div></div>`;
    $('#once').innerHTML = campo(e, 'Once');
    $('#suplentes').innerHTML = e.suplentes.map((j) => filaJugador(j, e)).join('');
  }
  const cambiar = (equipo) => { borrador.equipo = equipo; pintar(); };

  // --- Datos del equipo ---
  function pintarDatos() {
    const e = borrador.equipo;
    const entrada = (nombre, etiqueta, maximo) => `<label class="campo-form">${etiqueta}<input name="${nombre}" value="${esc(e[nombre])}" maxlength="${maximo}"></label>`;
    $('#datos').innerHTML = `<label class="campo-form">Tipo<select name="tipo">${opciones([['club', 'Club'], ['seleccion', 'Selección']], e.tipo ?? 'club')}</select></label>
      ${entrada('club', e.tipo ? 'Selección' : 'Club', 40)}${entrada('nombreCorto', 'Nombre corto', 24)}${entrada('siglas', 'Siglas del escudo', 4)}
      <label class="campo-form">${e.tipo ? 'Año' : 'Temporada'}<select name="temporada">${opciones(fechas(e).map((t) => [t, t]), e.temporada)}</select></label>
      ${entrada('pais', 'País', 30)}${entrada('entrenador', 'Entrenador', 40)}
      <div class="dos"><label class="campo-form">Color 1<input type="color" name="color0" value="${esc(e.colores[0])}"></label><label class="campo-form">Color 2<input type="color" name="color1" value="${esc(e.colores[1])}"></label></div>
      <label class="campo-form">Dibujo del escudo<select name="patron">${opciones(Object.entries(PATRONES), e.patron)}</select></label>
      <label class="campo-form">Títulos<textarea name="titulos" rows="4" maxlength="600">${esc(e.titulos.join('\n'))}</textarea><small>Uno por línea.</small></label>
      <label class="boton">Poner escudo solo a este equipo<input type="file" accept="image/*" class="oculto" data-escudo></label>
      ${verImagenes().get(id) ? '<button type="button" class="boton" data-quitar-escudo>Quitar escudo de este equipo</button>' : ''}
      <a class="boton" href="#/escudos">Poner escudo a todas sus temporadas</a>`;
  }
  $('#datos').addEventListener('submit', (ev) => ev.preventDefault());
  $('#datos').addEventListener('input', (ev) => {
    const { name, value } = ev.target;
    if (!name) return;
    const e = { ...borrador.equipo };
    if (name === 'titulos') e.titulos = value.split('\n').map((t) => t.trim()).filter(Boolean);
    else if (name.startsWith('color')) e.colores = e.colores.map((c, i) => (i === Number(name.at(-1)) ? value : c));
    else if (name === 'tipo') {
      const anio = Number(e.temporada.slice(0, 4)) + (e.temporada.includes('-') ? 1 : 0); // el año en que termina
      if (value === 'seleccion') e.tipo = value;
      else delete e.tipo;
      const i = Math.max(0, anios.indexOf(String(anio)));
      e.temporada = (e.tipo ? anios : temporadas)[i] ?? temporadas.at(-1);
    } else e[name] = value.trimStart();
    cambiar(e);
    if (name === 'tipo') { pintarDatos(); $('[name=tipo]').focus({ preventScroll: true }); }
  });
  $('#datos').addEventListener('change', async (ev) => {
    if (!ev.target.matches('[data-escudo]') || !ev.target.files[0]) return;
    try {
      borrador.imagenes[id] = await prepararEscudo(ev.target.files[0]);
    } catch (e) {
      avisar(e.message);
    }
    pintarDatos();
    pintar();
  });
  $('#datos').addEventListener('click', (ev) => {
    if (!ev.target.matches('[data-quitar-escudo]')) return;
    borrador.imagenes[id] = null;
    pintarDatos();
    pintar();
  });
  $('[name=formacion]').addEventListener('change', (ev) => cambiar(cambiarFormacion(borrador.equipo, ev.target.value)));

  // --- Once: cambiar a un titular ---
  function abrirPuesto(puesto) {
    const e = preparado();
    const actual = e.titulares[puesto];
    const otros = [...e.suplentes, ...e.titulares].filter((j) => j.id !== actual.id && puedeOcupar(e, puesto, j.id));
    hoja.innerHTML = `<div class="hoja-cabecera">${avatar(actual, e)}<div><h2>${esc(actual.nombre)}</h2><p>Juega de ${POSICIONES[FORMACIONES[e.formacion][puesto][0]].toLowerCase()}</p></div><strong>${nota3(actual.nota)}</strong></div>
      <button class="boton principal" data-editar>Editar jugador</button>
      <h3>Cambiar por</h3>${otros.length ? `<ul class="lista">${otros.map((j) => filaJugador(j, e).replace('<small>', `<small>${e.once.includes(j.id) ? 'Titular · ' : ''}`)).join('')}</ul>` : '<p class="ayuda">No hay otro portero. Añade uno desde Suplentes.</p>'}
      <button class="boton" data-cerrar>Cerrar</button>`;
    hoja.querySelector('[data-editar]').addEventListener('click', () => abrirJugador(actual.id));
    hoja.querySelector('[data-cerrar]').addEventListener('click', () => hoja.close());
    hoja.querySelectorAll('[data-jugador]').forEach((b) => b.addEventListener('click', () => {
      cambiar(cambiarTitular(borrador.equipo, puesto, b.dataset.jugador));
      hoja.close();
    }));
    if (!hoja.open) hoja.showModal();
    hoja.scrollTop = 0;
  }

  // --- Ficha editable de un jugador ---
  function abrirJugador(idJugador) {
    const j = borrador.equipo.plantilla.find((x) => x.id === idJugador);
    const puesto = borrador.equipo.once.indexOf(idJugador);
    const clave = `${id}/${idJugador}`;
    let foto; // sin definir = no cambia; null = quitar
    let directa = !j.valoracion || j.nota != null;
    const v = { ...(j.valoracion ?? Object.fromEntries(Object.keys(CONFIG.notas.pesos).map((c) => [c, Math.round(j.nota * 10) / 10]))) };
    const notaInicial = j.nota ?? notaDesdeValoracion(v);
    hoja.innerHTML = `<form autocomplete="off" novalidate><div class="hoja-cabecera"><span data-avatar></span><div><h2>Editar jugador</h2></div><strong data-nota></strong></div>
      <div class="dos"><label class="boton">Poner foto<input type="file" accept="image/*" class="oculto" data-foto></label><button type="button" class="boton" data-quitar-foto>Quitar mi foto</button></div>
      <label class="campo-form">Nombre<input name="nombre" maxlength="40" value="${esc(j.nombre)}"></label>
      <div class="dos"><label class="campo-form">Dorsal<input name="dorsal" inputmode="numeric" maxlength="2" value="${esc(j.dorsal)}"></label>
      <label class="campo-form">Nacionalidad<input name="nacionalidad" maxlength="30" value="${esc(j.nacionalidad)}"></label></div>
      <label class="campo-form">Posición<select name="posicion">${opciones(Object.entries(POSICIONES), j.posicion)}</select></label>
      <div class="segmentos" role="group" aria-label="Forma de poner la nota"><button type="button" data-modo="criterios">Por criterios</button><button type="button" data-modo="directa">Nota directa</button></div>
      <div data-criterios>${Object.entries(CONFIG.notas.pesos).map(([c, peso]) => `<label class="deslizador"><span>${CRITERIOS[c]} <small>${Math.round(peso * 100)} %</small></span><output>${decimal(v[c], 1)}</output><input type="range" name="${c}" min="${CONFIG.notas.minima}" max="${CONFIG.notas.maxima}" step="0.1" value="${v[c]}"></label>`).join('')}</div>
      <label class="campo-form" data-directa>Nota de 1 a 10<input name="nota" inputmode="decimal" value="${nota3(notaInicial)}"><small>Hasta 3 decimales.</small></label>
      <label class="campo-form">Comentario de la nota<textarea name="justificacion" rows="3" maxlength="240">${esc(j.justificacion)}</textarea></label>
      <p class="error" role="alert" hidden></p>
      <button class="boton principal">Aceptar</button><button type="button" class="boton" data-cerrar>Cancelar</button>
      ${puesto < 0 ? '<button type="button" class="boton peligro" data-fuera>Quitar de la plantilla</button>' : ''}</form>`;
    const f = hoja.querySelector('form');
    const h = (s) => hoja.querySelector(s);
    const notaActual = () => (directa ? Number(f.nota.value.trim().replace(',', '.') || NaN) : notaDesdeValoracion(v));
    const imagenActual = () => (foto === undefined ? verImagenes().get(clave) ?? null : foto);
    const falla = (m) => { const p = h('.error'); p.textContent = m; p.hidden = !m; if (m) p.scrollIntoView({ block: 'center' }); };
    function refrescar() {
      const n = notaActual();
      h('[data-nota]').textContent = errorNota(n) ? '–' : nota3(n);
      h('[data-criterios]').hidden = directa;
      h('[data-directa]').hidden = !directa;
      hoja.querySelectorAll('[data-modo]').forEach((b) => b.setAttribute('aria-pressed', (b.dataset.modo === 'directa') === directa));
      h('[data-avatar]').innerHTML = avatar({ nombre: f.nombre.value.trim() || '?', foto: originales.fotos[j.id], imagen: imagenActual() }, borrador.equipo);
      h('[data-quitar-foto]').hidden = !imagenActual();
    }
    f.addEventListener('input', (ev) => {
      if (ev.target.type === 'range') {
        v[ev.target.name] = Number(ev.target.value);
        ev.target.previousElementSibling.textContent = decimal(v[ev.target.name], 1);
      }
      if (ev.target.type !== 'file') refrescar();
    });
    hoja.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => {
      const pasaADirecta = b.dataset.modo === 'directa';
      if (pasaADirecta && !directa) f.nota.value = nota3(notaDesdeValoracion(v));
      directa = pasaADirecta;
      refrescar();
    }));
    h('[data-foto]').addEventListener('change', async (ev) => {
      const [archivo] = ev.target.files;
      ev.target.value = '';
      if (!archivo) return;
      try {
        foto = (await recortarFoto(archivo)) ?? foto;
        refrescar();
      } catch (e) {
        avisar(e.message);
      }
    });
    h('[data-quitar-foto]').addEventListener('click', () => { foto = null; refrescar(); });
    h('[data-cerrar]').addEventListener('click', () => hoja.close());
    h('[data-fuera]')?.addEventListener('click', () => {
      cambiar({ ...borrador.equipo, plantilla: borrador.equipo.plantilla.filter((x) => x.id !== idJugador) });
      borrador.imagenes[clave] = null;
      hoja.close();
    });
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const nombre = f.nombre.value.trim();
      const dorsal = Number(f.dorsal.value.trim());
      const posicion = f.posicion.value;
      const nota = notaActual();
      const { plantilla } = borrador.equipo;
      if (!nombre) return falla('Escribe el nombre del jugador.');
      if (!Number.isInteger(dorsal) || dorsal < 1 || dorsal > 99) return falla('El dorsal debe ser un número del 1 al 99.');
      const mismo = plantilla.find((x) => x.id !== idJugador && x.dorsal === dorsal);
      if (mismo) return falla(`El dorsal ${dorsal} ya lo lleva ${mismo.nombre}.`);
      if (puesto === 0 && posicion !== 'POR') return falla('Es el portero titular. Pon antes a otro portero en su lugar.');
      if (puesto > 0 && posicion === 'POR') return falla('Es titular fuera de la portería. Pásalo antes a suplente.');
      const malaNota = errorNota(nota);
      if (malaNota) return falla(`${malaNota[0].toUpperCase()}${malaNota.slice(1)}.`.replace('NaN', ''));

      // Si pasa a ser otra persona, estrena id para no heredar la foto de la anterior.
      const palabras = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[\s-]+/);
      const esOtro = !palabras(nombre).some((p) => palabras(j.nombre).includes(p));
      const nuevoId = esOtro ? idNuevo(`propio-${nombre}`, new Set(plantilla.map((x) => x.id))) : idJugador;
      const { valoracion: _v, nota: _n, nombreCampo, ...resto } = j;
      const editado = {
        ...resto, id: nuevoId, nombre, ...(nombreCampo && nombre === j.nombre && { nombreCampo }), posicion, dorsal,
        nacionalidad: f.nacionalidad.value.trim() || 'Sin indicar',
        ...(directa ? { nota } : { valoracion: v }),
        justificacion: f.justificacion.value.trim() || 'Nota puesta por ti.',
      };
      // Mismo orden de campos que el original, para reconocer cuándo no ha cambiado nada.
      const orden = Object.keys(j);
      const ordenado = Object.fromEntries(Object.entries(editado).sort(([a], [b]) => (orden.indexOf(a) + 99) % 99 - (orden.indexOf(b) + 99) % 99));
      const imagen = imagenActual();
      if (esOtro) {
        borrador.imagenes[clave] = null;
        if (foto) borrador.imagenes[`${id}/${nuevoId}`] = foto;
      } else if (foto !== undefined) borrador.imagenes[clave] = imagen;
      cambiar({
        ...borrador.equipo,
        plantilla: plantilla.map((x) => (x.id === idJugador ? ordenado : x)),
        once: borrador.equipo.once.map((x) => (x === idJugador ? nuevoId : x)),
      });
      hoja.close();
    });
    refrescar();
    if (!hoja.open) hoja.showModal();
    hoja.scrollTop = 0;
  }

  // --- Añadir jugador: nuevo o de otro equipo ---
  function abrirAnadir() {
    const ocupados = new Set(borrador.equipo.plantilla.map((j) => j.id));
    const dorsales = new Set(borrador.equipo.plantilla.map((j) => j.dorsal));
    const libre = (preferido) => (preferido && !dorsales.has(preferido) ? preferido : Array.from({ length: 99 }, (_, i) => i + 1).find((d) => !dorsales.has(d)));
    if (borrador.equipo.plantilla.length >= 40) {
      avisar('La plantilla ya tiene 40 jugadores.');
      return;
    }
    hoja.innerHTML = `<h2>Añadir jugador</h2><button class="boton principal" data-nuevo>Crear jugador nuevo</button>
      <h3>O traerlo de otro equipo</h3><input type="search" placeholder="Busca por nombre" aria-label="Buscar jugador" autocomplete="off"><ul class="lista" id="encontrados"></ul><button class="boton" data-cerrar>Cerrar</button>`;
    const normal = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const lista = hoja.querySelector('#encontrados');
    hoja.querySelector('[type=search]').addEventListener('input', (ev) => {
      const t = normal(ev.target.value.trim());
      const encontrados = t.length < 2 ? [] : contexto.equipos.filter((e) => e.id !== id).flatMap((e) => e.plantilla.filter((j) => !ocupados.has(j.id) && normal(j.nombre).includes(t)).map((j) => [j, e])).slice(0, 20);
      lista.innerHTML = encontrados.map(([j, e]) => filaJugador(j, e).replace('data-jugador', `data-equipo="${esc(e.id)}" data-jugador`).replace(/<small>[^<]*/, `<small>${esc(e.nombre)}`)).join('')
        || (t.length < 2 ? '' : '<li class="ayuda">Nadie con ese nombre.</li>');
    });
    lista.addEventListener('click', (ev) => {
      const boton = ev.target.closest('[data-jugador]');
      if (!boton) return;
      const { equipo: deEquipo, jugador } = boton.dataset;
      const j = structuredClone(guardado(contexto, deEquipo).plantilla.find((x) => x.id === jugador));
      const imagen = imagenes.mapa.get(`${deEquipo}/${jugador}`);
      if (imagen) borrador.imagenes[`${id}/${jugador}`] = imagen;
      cambiar({ ...borrador.equipo, plantilla: [...borrador.equipo.plantilla, { ...j, dorsal: libre(j.dorsal) }] });
      avisar(`${j.nombre} está en Suplentes.`);
      hoja.close();
    });
    hoja.querySelector('[data-nuevo]').addEventListener('click', () => {
      const j = jugadorNuevo('MC', libre(), ocupados);
      cambiar({ ...borrador.equipo, plantilla: [...borrador.equipo.plantilla, j] });
      abrirJugador(j.id);
    });
    hoja.querySelector('[data-cerrar]').addEventListener('click', () => hoja.close());
    hoja.showModal();
  }

  $('#once').addEventListener('click', (ev) => {
    const boton = ev.target.closest('[data-puesto]');
    if (boton) abrirPuesto(Number(boton.dataset.puesto));
  });
  $('#suplentes').addEventListener('click', (ev) => {
    const boton = ev.target.closest('[data-jugador]');
    if (boton) abrirJugador(boton.dataset.jugador);
  });
  $('[data-anadir]').addEventListener('click', abrirAnadir);

  // --- Guardar, descartar, restaurar y eliminar ---
  const prefijo = (clave) => clave === id || clave.startsWith(`${id}/`);
  // Guarda datos e imágenes a la vez: si falla lo segundo, se deshace lo primero.
  async function aplicar(misEquipos, cambiosImagenes) {
    const antes = almacen.datos.misEquipos;
    if (!almacen.guardar({ misEquipos })) throw new Error('No hay espacio para guardar en este dispositivo.');
    try {
      await imagenes.aplicar(cambiosImagenes);
    } catch (e) {
      almacen.guardar({ misEquipos: antes });
      throw e;
    }
    contexto.actualizarEquipos();
    borradores.delete(id);
  }
  const sin = (objeto, clave) => Object.fromEntries(Object.entries(objeto).filter(([k]) => k !== clave));

  $('[data-guardar]').addEventListener('click', async (ev) => {
    const boton = ev.currentTarget;
    const equipo = { ...borrador.equipo, ...Object.fromEntries(['club', 'nombreCorto', 'siglas', 'pais', 'entrenador'].map((c) => [c, borrador.equipo[c].trim()])) };
    const fallos = validarEquipo(equipo).map((m) => m.slice(equipo.id.length + 2));
    const repetido = contexto.equipos.find((e) => e.id !== id && e.nombre === `${equipo.nombreCorto} ${equipo.temporada}`);
    if (repetido) fallos.push(`ya hay otro equipo llamado ${repetido.nombre}; cambia el nombre corto`);
    const caja = $('#errores');
    caja.hidden = !fallos.length;
    caja.innerHTML = fallos.length ? `Antes de guardar, corrige esto:<ul>${fallos.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : '';
    if (fallos.length) return;
    const base = original(contexto, id);
    const igual = base && JSON.stringify(base) === JSON.stringify({ ...equipo, verificacion: base.verificacion });
    const mios = sin(almacen.datos.misEquipos, id);
    boton.disabled = true;
    try {
      await aplicar(igual ? mios : { ...mios, [id]: { ...equipo, verificacion: PROPIO } }, borrador.imagenes);
      location.hash = `#/equipo/${id}`;
      avisar('Equipo guardado.');
    } catch (e) {
      avisar(e.message);
      boton.disabled = false;
    }
  });
  $('[data-descartar]').addEventListener('click', () => {
    if (!confirm('¿Descartar los cambios que no has guardado?')) return;
    const { nuevo } = borrador;
    borradores.delete(id);
    location.hash = nuevo ? '#/equipos' : `#/equipo/${id}`;
  });
  async function quitar(pregunta, destino, mensaje) {
    if (!confirm(pregunta)) return;
    try {
      await aplicar(sin(almacen.datos.misEquipos, id), Object.fromEntries([...imagenes.mapa.keys()].filter(prefijo).filter((c) => !esOriginal || !original(contexto, id).plantilla.some((j) => c === `${id}/${j.id}`) && c !== id).map((c) => [c, null])));
      location.hash = destino;
      avisar(mensaje);
    } catch (e) {
      avisar(e.message);
    }
  }
  $('[data-restaurar]')?.addEventListener('click', () => quitar('Se perderán tus cambios de notas, once y datos de este equipo. Tus fotos se conservan. ¿Restaurar?', `#/equipo/${id}`, 'Valores originales restaurados.'));
  $('[data-eliminar]')?.addEventListener('click', () => quitar('Se borrará este equipo y sus fotos. No se puede deshacer. ¿Eliminar?', '#/equipos', 'Equipo eliminado.'));

  pintarDatos();
  pintar();
}
