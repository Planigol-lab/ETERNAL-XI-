// Fondo de Rachas y Cartas: un jugador de la portada, muy difuminado y teñido de naranja, detrás de todo.
// Sale uno distinto cada vez que se entra en el modo, siempre uno solo. En el partido en directo no sale.
import { PORTADA } from '../datos/portada.js';
import { crearAzar, nuevaSemilla } from '../motor/index.js';

let turno = -1;

export function fondoRachas(visible) {
  const { classList } = document.body;
  const entra = visible && !classList.contains('con-fondo');
  classList.toggle('con-fondo', visible);
  if (!entra) return;
  turno = turno < 0 ? Math.floor(crearAzar(nuevaSemilla())() * PORTADA.length) : (turno + 1) % PORTADA.length;
  const img = new Image(840, 1000);
  img.alt = '';
  img.dataset.jugador = PORTADA[turno].id;
  img.onload = () => img.classList.add('lista'); // sin foto, queda el fondo de siempre
  img.src = `imagenes/portada/${PORTADA[turno].archivo}`;
  document.getElementById('fondo').replaceChildren(img);
}
