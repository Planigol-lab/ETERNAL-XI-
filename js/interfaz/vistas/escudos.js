import { claveClub } from '../../datos/equipos.js';
import { escudo } from '../componentes.js';
import { prepararEscudo } from '../recortar.js';
import { avisar, esc } from '../util.js';

// Un escudo por club, que vale para todas sus temporadas.
export function escudos(raiz, contexto) {
  const { imagenes } = contexto;
  raiz.innerHTML = `<a class="volver" href="#/equipos">‹ Equipos</a><h1>Escudos de los equipos</h1>
    <p>Pon la imagen una vez y la llevarán todas las temporadas de ese club o selección. Se queda solo en este dispositivo.</p>
    <ul class="lista rejilla" id="clubes"></ul>`;
  const lista = raiz.querySelector('#clubes');

  function pintar() {
    const clubes = [...new Set(contexto.equipos.map((e) => e.club))].sort((a, b) => a.localeCompare(b, 'es'));
    lista.innerHTML = clubes.map((club) => {
      const suyos = contexto.equipos.filter((e) => e.club === club);
      const mia = imagenes.mapa.get(claveClub(club));
      const aparte = suyos.filter((e) => imagenes.mapa.has(e.id)).length;
      return `<li class="credito" data-club="${esc(club)}">${escudo({ ...suyos[0], imagen: mia ?? null }, 46)}<div class="fila-texto"><b>${esc(club)}</b>
        <small>${suyos.length} ${suyos.length === 1 ? 'equipo' : 'equipos'}${aparte ? ` · ${aparte} con escudo propio` : ''}</small>
        <div class="acciones"><label class="boton">${mia ? 'Cambiar' : 'Poner escudo'}<input type="file" accept="image/*" class="oculto" aria-label="Escudo de ${esc(club)}"></label>
        ${mia ? `<button class="boton" data-quitar aria-label="Quitar escudo de ${esc(club)}">Quitar</button>` : ''}</div></div></li>`;
    }).join('');
  }
  async function guardar(elemento, preparar, mensaje) {
    const { club } = elemento.closest('[data-club]').dataset;
    try {
      await imagenes.aplicar({ [claveClub(club)]: await preparar() });
      contexto.actualizarEquipos();
      pintar();
      avisar(mensaje);
    } catch (e) {
      avisar(e.message);
    }
  }
  lista.addEventListener('change', (ev) => {
    const [archivo] = ev.target.files ?? [];
    if (archivo) guardar(ev.target, () => prepararEscudo(archivo), 'Escudo guardado.');
  });
  lista.addEventListener('click', (ev) => {
    if (ev.target.matches('[data-quitar]')) guardar(ev.target, () => null, 'Escudo quitado.');
  });
  pintar();
}
