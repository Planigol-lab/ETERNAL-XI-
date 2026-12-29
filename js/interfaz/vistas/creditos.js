import { PORTADA } from '../../datos/portada.js';
import { esc } from '../util.js';
import { avatar, escudo } from '../componentes.js';

export function creditos(raiz, { equipos }) {
  const vistos = new Map();
  for (const e of equipos) for (const j of e.plantilla) if (j.foto && !j.imagen && !vistos.has(j.id)) vistos.set(j.id, [j, e]);
  const lista = [...vistos.values()].sort(([x], [y]) => x.nombre.localeCompare(y.nombre, 'es'));
  const escudos = [...new Map(equipos.filter((e) => e.escudo && !e.imagen).map((e) => [e.escudo.archivo, e])).values()].sort((a, b) => a.club.localeCompare(b.club, 'es'));
  const licencia = (f) => `Autor: ${esc(f.autor)}<br>Licencia: ${f.licenciaUrl ? `<a href="${esc(f.licenciaUrl)}" target="_blank" rel="noopener">${esc(f.licencia)}</a>` : esc(f.licencia)}${f.origen ? ` · <a href="${esc(f.origen)}" target="_blank" rel="noopener">Ver original</a>` : ''}`;
  raiz.innerHTML = `<a class="volver" href="#/ajustes">‹ Ajustes</a><h1>Créditos</h1>
    <h2>Visor 3D</h2><p>El 3D del partido en directo usa <a href="https://threejs.org" target="_blank" rel="noopener">three.js</a>, de sus autores, con <a href="js/terceros/three-LICENCIA.txt" target="_blank" rel="noopener">licencia MIT</a>. El estadio y los muñecos son propios y no representan a personas reales.</p>
    <h2>Portada</h2><p>Fotos de licencia libre a las que se ha quitado el fondo. El humo, la luz y el rótulo son propios. Los recortes conservan la licencia de su original.</p>
    <ul class="lista rejilla">${PORTADA.map((p) => `<li class="credito"><img src="imagenes/portada/${p.archivo}" width="42" height="48" alt="" style="object-fit:contain"><span class="fila-texto"><b>${esc(p.nombre)}</b><small>${licencia(p)}</small></span></li>`).join('')}</ul>
    ${escudos.length ? `<h2>Escudos</h2><p>Los escudos son marcas de sus dueños. Aquí solo sirven para identificar a cada equipo: esta app no es oficial ni tiene relación con ellos.</p>
    <ul class="lista rejilla">${escudos.map((e) => `<li class="credito">${escudo(e, 42)}<span class="fila-texto"><b>${esc(e.club)}</b><small>${e.escudo.nota ? `${esc(e.escudo.nota)}<br>` : ''}${licencia(e.escudo)}</small></span></li>`).join('')}</ul><h2>Fotos</h2>` : ''}
    ${lista.length ? `<p>Fotos de licencia libre de Wikimedia Commons, recortadas y reducidas para la app; en el campo se ven sin el fondo original. Pueden ser de otra época o de otro equipo. Los recortes conservan la licencia de su original.</p>
    <ul class="lista rejilla">${lista.map(([j, e]) => `<li class="credito">${avatar(j, e)}<span class="fila-texto"><b>${esc(j.nombre)}</b>
      <small>${licencia(j.foto)}</small></span></li>`).join('')}</ul>`
    : '<p class="vacio">Todavía no hay fotos.</p>'}`;
}
