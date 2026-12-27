import { esc } from '../util.js';
import { avatar } from '../componentes.js';

export function creditos(raiz, { equipos }) {
  const vistos = new Map();
  for (const e of equipos) for (const j of e.plantilla) if (j.foto && !j.imagen && !vistos.has(j.id)) vistos.set(j.id, [j, e]);
  const lista = [...vistos.values()].sort(([x], [y]) => x.nombre.localeCompare(y.nombre, 'es'));
  raiz.innerHTML = `<a class="volver" href="#/ajustes">‹ Ajustes</a><h1>Créditos de las fotos</h1>
    ${lista.length ? `<p>Fotos de licencia libre de Wikimedia Commons, recortadas y reducidas para la app. Pueden ser de otra época o de otro equipo. Los recortes conservan la licencia de su original.</p>
    <ul class="lista rejilla">${lista.map(([j, e]) => `<li class="credito">${avatar(j, e)}<span class="fila-texto"><b>${esc(j.nombre)}</b>
      <small>Autor: ${esc(j.foto.autor)}<br>Licencia: ${j.foto.licenciaUrl ? `<a href="${esc(j.foto.licenciaUrl)}" target="_blank" rel="noopener">${esc(j.foto.licencia)}</a>` : esc(j.foto.licencia)} · <a href="${esc(j.foto.origen)}" target="_blank" rel="noopener">Ver original</a></small></span></li>`).join('')}</ul>`
    : '<p class="vacio">Todavía no hay fotos.</p>'}`;
}
