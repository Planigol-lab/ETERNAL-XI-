import { esc } from '../util.js';
import { filaEquipo } from '../componentes.js';
import { filtrarEquipos } from '../../datos/equipos.js';

// Se conserva mientras la app está abierta, para volver de una ficha sin perder la búsqueda.
const filtros = { texto: '', tipo: '', club: '', temporada: '', pais: '', notaMinima: 0, orden: 'nota' };

export function equipos(raiz, { equipos: todos }) {
  const unicos = (campo) => [...new Set(todos.map((e) => e[campo]))].sort((a, b) => a.localeCompare(b, 'es'));
  const opciones = (campo, vacio) => `<option value="">${vacio}</option>${unicos(campo).map((v) => `<option${filtros[campo] === v ? ' selected' : ''}>${esc(v)}</option>`).join('')}`;
  const elegida = (v, actual) => `value="${v}"${v === actual ? ' selected' : ''}`;
  // Los originales son clubes; solo hay selecciones si las ha hecho el usuario.
  const haySelecciones = todos.some((e) => e.tipo === 'seleccion');
  if (!haySelecciones) filtros.tipo = '';
  raiz.innerHTML = `
    <div class="titulo-accion"><h1>Equipos</h1><a class="boton" href="#/crear">Crear equipo</a></div>
    <form class="filtros" role="search">
      <input type="search" name="texto" value="${esc(filtros.texto)}" placeholder="Barcelona 2009, Henry…" aria-label="Buscar equipo o jugador" autocomplete="off" enterkeyhint="search">
      ${haySelecciones ? `<select name="tipo" aria-label="Clubes o selecciones">${[['', 'Clubes y selecciones'], ['club', 'Solo clubes'], ['seleccion', 'Solo selecciones']].map(([v, t]) => `<option ${elegida(v, filtros.tipo)}>${t}</option>`).join('')}</select>` : ''}
      <select name="club" aria-label="Equipo">${opciones('club', 'Equipo')}</select>
      <select name="temporada" aria-label="Temporada">${opciones('temporada', 'Temporada')}</select>
      <select name="pais" aria-label="País">${opciones('pais', 'País')}</select>
      <select name="notaMinima" aria-label="Nota mínima">${[0, 7, 8, 8.5, 9, 9.5].map((n) => `<option ${elegida(n, filtros.notaMinima)}>${n ? `Nota ${String(n).replace('.', ',')} o más` : 'Nota'}</option>`).join('')}</select>
      <select name="orden" aria-label="Ordenar">${[['nota', 'Mejor nota primero'], ['temporada', 'Más recientes primero'], ['club', 'Por club']].map(([v, t]) => `<option ${elegida(v, filtros.orden)}>${t}</option>`).join('')}</select>
    </form>
    <div id="resultados" aria-live="polite"></div>
    <a class="boton" href="#/escudos">Escudos de los equipos</a>`;
  const formulario = raiz.querySelector('form');
  const caja = raiz.querySelector('#resultados');

  function pintar() {
    const lista = filtrarEquipos(todos, filtros);
    caja.innerHTML = lista.length
      ? `<p class="cuenta">${lista.length} ${lista.length === 1 ? 'equipo' : 'equipos'}</p><ul class="lista rejilla">${lista.map(filaEquipo).join('')}</ul>`
      : '<div class="vacio"><p>Ningún equipo cumple esos filtros.</p><button class="boton" data-limpiar>Quitar filtros</button></div>';
  }
  formulario.addEventListener('input', () => {
    Object.assign(filtros, Object.fromEntries(new FormData(formulario)));
    filtros.notaMinima = Number(filtros.notaMinima);
    pintar();
  });
  formulario.addEventListener('submit', (ev) => { ev.preventDefault(); document.activeElement.blur(); });
  caja.addEventListener('click', (ev) => {
    if (!ev.target.closest('[data-limpiar]')) return;
    Object.assign(filtros, { texto: '', tipo: '', club: '', temporada: '', pais: '', notaMinima: 0 });
    equipos(raiz, { equipos: todos });
  });
  pintar();
}
