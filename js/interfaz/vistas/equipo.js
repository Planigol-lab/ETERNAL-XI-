import { CONFIG } from '../../config.js';
import { POSICIONES } from '../../datos/formaciones.js';
import { esc, nota3, decimal } from '../util.js';
import { avatar, campo, escudo, filaJugador } from '../componentes.js';
import { historialEquipo } from './ranking.js';

export const CRITERIOS = { rendimiento: 'Rendimiento individual', importancia: 'Importancia en el equipo', comparacion: 'Nivel frente a los mejores', titulos: 'Títulos y premios' };

export function equipo(raiz, contexto, id) {
  const { equipos, almacen } = contexto;
  const e = equipos.find((x) => x.id === id);
  if (!e) {
    raiz.innerHTML = '<div class="vacio"><p>Ese equipo no existe.</p><a class="boton" href="#/equipos">Ver todos los equipos</a></div>';
    return;
  }
  const v = e.verificacion;
  const enlaces = v.fuentes.map((f) => `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.nombre)}</a>`).join(', ');
  raiz.innerHTML = `
    <a class="volver" href="#/equipos">‹ Equipos</a>
    <section class="ficha-equipo">
      ${escudo(e, 72)}
      <div><h1>${esc(e.nombreCorto)}</h1><p>${esc(e.temporada)} · ${esc(e.pais)}<br>Entrenador: ${esc(e.entrenador)}</p></div>
      <div class="nota-grande"><strong>${nota3(e.nota)}</strong><small>nota media del 11</small></div>
    </section>
    <p class="verificacion ${v.estado}"><b>${{ verificado: 'Datos verificados', pendiente: 'Pendiente de verificar', propio: e.origen === 'editado' ? 'Editado por ti' : 'Creado por ti' }[v.estado]}.</b> ${esc(v.nota)}${enlaces ? ` Fuentes: ${enlaces}.` : ''}</p>
    <a class="boton principal" href="#/cara-a-cara" data-enfrentar>Enfrentar a este equipo</a>
    <a class="boton editar" href="#/editar/${esc(e.id)}">Editar equipo</a>
    <div class="columnas">
      <section><h2>Once ideal <small>${esc(e.formacion)}</small></h2>${campo(e)}<p class="ayuda">Toca a un jugador para ver su nota explicada. <a href="#/creditos">Créditos de las imágenes</a></p></section>
      <div>
        <section><h2>${e.tipo === 'seleccion' ? 'Títulos del año' : 'Títulos de la temporada'}</h2>${e.titulos.length ? `<ul class="titulos">${e.titulos.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="vacio">Sin títulos ese año.</p>'}</section>
        ${historialEquipo(contexto, e.id)}
        <section><h2>Suplentes</h2><ul class="lista">${e.suplentes.map((j) => filaJugador(j, e)).join('')}</ul></section>
      </div>
    </div>
    <dialog class="hoja" aria-labelledby="nombre-jugador"></dialog>`;

  const hoja = raiz.querySelector('dialog');
  raiz.querySelector('[data-enfrentar]').addEventListener('click', () => {
    const c = almacen.datos.caraACara;
    almacen.guardar({ caraACara: { ...c, a: e.id, b: c.b === e.id ? undefined : c.b } });
  });
  raiz.querySelectorAll('[data-jugador]').forEach((boton) => boton.addEventListener('click', () => {
    const j = e.plantilla.find((x) => x.id === boton.dataset.jugador);
    hoja.innerHTML = `<div class="hoja-cabecera">${avatar(j, e)}<div><h2 id="nombre-jugador">${esc(j.nombre)}</h2>
        <p>${j.dorsal ? `Dorsal ${j.dorsal} · ` : ''}${POSICIONES[j.posicion]} · ${esc(j.nacionalidad)}</p></div><strong>${nota3(j.nota)}</strong></div>
      <p>${esc(j.justificacion)}</p>
      ${j.valoracion ? `<dl class="criterios">${Object.entries(CONFIG.notas.pesos).map(([c, peso]) => `<div><dt>${CRITERIOS[c]} <small>${Math.round(peso * 100)} %</small></dt><dd>${decimal(j.valoracion[c], 1)}</dd><span class="barra"><i style="width:${j.valoracion[c] * 10}%"></i></span></div>`).join('')}</dl>` : ''}
      <form method="dialog"><button class="boton principal">Cerrar</button></form>`;
    hoja.showModal();
  }));
  hoja.addEventListener('click', (ev) => { if (ev.target === hoja) hoja.close(); });
}
