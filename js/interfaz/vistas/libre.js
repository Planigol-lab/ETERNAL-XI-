// Modo libre: elegir entre un partido suelto (cara a cara) y un torneo. Es el único sitio del menú para los dos.
import { avisoDirecto } from './directo.js';
import { estaTerminado } from './torneos.js';

const ICONOS = {
  cara: 'M3 8h14l-4-4M21 16H7l4 4',
  torneo: 'M7 4h10v6a5 5 0 01-10 0zM7 6H3c0 4 2 5 4.500 5M17 6h4c0 4-2 5-4.500 5M12 15v5M8 20h8',
};

export function libre(raiz, contexto) {
  const vivos = contexto.almacen.datos.torneos.filter((t) => !estaTerminado(t)).length;
  const modo = (clase, ruta, icono, titulo, texto, nota = '') => `<li><a class="modo-libre ${clase}" href="${ruta}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icono}"/></svg>
    <span><b>${titulo}</b><span>${texto}</span>${nota ? `<small>${nota}</small>` : ''}</span></a></li>`;
  raiz.innerHTML = `<h1>Modo libre</h1><p class="entrada-libre">Tú eliges los equipos y las reglas.</p>${avisoDirecto(contexto)}
    <ul class="modos-libres">
      ${modo('uno', '#/cara-a-cara', ICONOS.cara, 'Cara a cara', 'Un partido entre los dos equipos que quieras.')}
      ${modo('varios', '#/torneos', ICONOS.torneo, 'Torneos', 'Liguilla, eliminatorias o grupos, con apuestas de monedas ficticias.', vivos ? `${vivos} en juego` : '')}
    </ul>`;
}
