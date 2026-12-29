// Portada animada: un jugador cada vez, alternando modernos y clásicos.
import { CONFIG } from '../config.js';
import { PORTADA } from '../datos/portada.js';
import { esc } from './util.js';

const PAUSA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';
const SEGUIR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>';
let siguienteVisita = 0; // al volver a Inicio sigue por donde iba
let parado = null; // lo decide el usuario; si no, según el ajuste "Reducir movimiento"
let reloj;

// extra: un enlace más, encima de los botones.
export const htmlPortada = (extra = '') => `
    <section class="portada" style="--turno:${CONFIG.portada.turno}ms">
      <div class="humo"></div>
      <div class="elenco" aria-hidden="true">${PORTADA.map(() => '<img alt="" width="840" height="1000">').join('')}</div>
      <div class="destello"></div>
      <div class="portada-texto">
        <div class="quien"><div><small></small><b></b></div><button type="button"></button></div>
        <div class="ritmo" aria-hidden="true">${PORTADA.map(() => '<i></i>').join('')}</div>
        <h1>¿Quién ganaría?</h1>
        <p>Los mejores equipos de la historia, por fin en el mismo campo.</p>
        ${extra}<div class="acciones"><a class="boton principal" href="#/cara-a-cara">Jugar un cara a cara</a><a class="boton" href="#/torneos">Torneos</a></div>
      </div>
    </section>`;

export function moverPortada(caja) {
  clearTimeout(reloj);
  const fotos = [...caja.querySelectorAll('.elenco img')];
  const barras = [...caja.querySelectorAll('.ritmo i')];
  const boton = caja.querySelector('.quien button');
  const total = PORTADA.length;
  let actual = -1;
  let pedido = 0;
  parado ??= matchMedia('(prefers-reduced-motion: reduce)').matches;

  const cargar = (i) => {
    fotos[i].src ||= `imagenes/portada/${PORTADA[i].archivo}`;
    return fotos[i].decode().catch(() => {}); // sin foto, queda el nombre
  };
  const programar = () => {
    clearTimeout(reloj);
    caja.classList.remove('girando');
    if (parado || document.hidden) return;
    void caja.offsetWidth; // reinicia la barra
    caja.classList.add('girando');
    reloj = setTimeout(() => mostrar(actual + 1), CONFIG.portada.turno);
  };
  async function mostrar(n) {
    const i = (n + total) % total;
    const turno = ++pedido;
    await cargar(i);
    if (turno !== pedido || !caja.isConnected) return;
    fotos.forEach((f, k) => { f.classList.toggle('sale', k === actual && k !== i); f.classList.toggle('activo', k === i); });
    barras.forEach((b, k) => b.classList.toggle('activo', k === i));
    const { nombre, clasico } = PORTADA[i];
    caja.classList.toggle('clasico', clasico);
    caja.querySelector('.quien small').textContent = clasico ? 'Clásico' : 'Moderno';
    caja.querySelector('.quien b').innerHTML = esc(nombre);
    caja.classList.remove('cambia');
    void caja.offsetWidth;
    if (actual >= 0) caja.classList.add('cambia');
    actual = i;
    siguienteVisita = i + 1;
    programar();
    cargar((i + 1) % total);
  }
  const pintarBoton = () => {
    boton.innerHTML = parado ? SEGUIR : PAUSA;
    boton.setAttribute('aria-label', parado ? 'Seguir cambiando de jugador' : 'Parar el cambio de jugadores');
  };
  boton.addEventListener('click', () => { parado = !parado; pintarBoton(); programar(); });

  // Deslizar el dedo cambia de jugador.
  let x0 = null;
  caja.addEventListener('pointerdown', (ev) => { x0 = ev.clientX; });
  caja.addEventListener('pointerup', (ev) => {
    const salto = x0 === null ? 0 : ev.clientX - x0;
    x0 = null;
    if (Math.abs(salto) > CONFIG.portada.deslizar) mostrar(actual + (salto < 0 ? 1 : -1));
  });
  const alVolver = () => {
    if (!caja.isConnected) document.removeEventListener('visibilitychange', alVolver);
    else programar();
  };
  document.addEventListener('visibilitychange', alVolver);

  pintarBoton();
  mostrar(siguienteVisita);
}
