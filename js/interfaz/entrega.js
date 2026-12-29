// Entrega de cartas: salen boca abajo y se van girando, de la menos a la más rara. Cuanto más rara, más espectacular.
// Un toque las gira todas de golpe. Con "Reducir movimiento" salen ya giradas, sin efectos.
// Solo enseña cartas ya guardadas: cerrar o salir a mitad no pierde nada.
import { CONFIG } from '../config.js';
import { RAREZAS } from '../cartas/index.js';
import { cuantasSon, htmlCarta, motivosCartas, textoCartas } from './cartas.js';
import { activarSonido, sonarCarta, vibrar } from './efectos.js';

const P = CONFIG.cartas.entrega;
let abierta = null;

// "nuevas": lo que devuelve cobrarCartas(). Se cumple al cerrarse; si no hay cartas, enseguida.
export async function entregar(nuevas, { almacen }, espera = P.espera) {
  if (!nuevas.length) return;
  // Primero se ve la pantalla que las ha dado, con su resultado.
  await new Promise((listo) => { setTimeout(listo, espera); });
  if (location.hash === '#/directo' && almacen.datos.directo) return; // ya está viendo otro partido
  abierta?.close();
  const lista = nuevas.map((c) => c.rareza).sort((x, y) => RAREZAS.indexOf(x) - RAREZAS.indexOf(y));
  const calma = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hoja = document.createElement('dialog');
  hoja.className = 'entrega';
  hoja.setAttribute('aria-label', 'Cartas ganadas');
  hoja.dataset.tamano = lista.length === 1 ? 'una' : lista.length <= 4 ? 'pocas' : lista.length <= 6 ? 'medias' : 'muchas';
  hoja.innerHTML = `<div class="entrega-dentro"><p>${motivosCartas(nuevas)}</p><h2>${lista.length === 1 ? '¡Una carta nueva!' : `¡${lista.length} cartas nuevas!`}</h2>
    <ul class="mazo">${lista.map((r) => `<li class="${r}"><div class="giro"><span class="dorso" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M13 2c1 4-1 5.500-3 8-.800-1-1.200-2-1.200-3C6 9.500 4.500 12 4.500 15a7.500 7.500 0 0 0 15 0C19.500 9.500 16 6 13 2z"/></svg></span>${htmlCarta(r)}</div></li>`).join('')}</ul>
    <p class="entrega-total" role="status"></p>
    <button class="boton principal" autofocus>Girar ${lista.length === 1 ? 'la carta' : 'todas'}</button></div><div class="fogonazo" aria-hidden="true"></div>`;
  document.body.append(hoja);
  abierta = hoja;
  const cerrar = () => hoja.close();
  window.addEventListener('hashchange', cerrar);
  const cerrada = new Promise((listo) => {
    hoja.addEventListener('close', () => {
      window.removeEventListener('hashchange', cerrar);
      if (abierta === hoja) abierta = null;
      hoja.remove();
      listo();
    }, { once: true });
  });
  hoja.showModal();
  activarSonido(Boolean(almacen.datos.ajustes.sonido));

  let prisa = calma;
  let acabado = false;
  let seguir = () => {};
  const pausa = (ms) => (prisa ? null : new Promise((listo) => { const t = setTimeout(listo, ms); seguir = () => { clearTimeout(t); listo(); }; }));
  hoja.addEventListener('click', (ev) => {
    if (acabado) { if (ev.target.closest('button')) cerrar(); return; }
    prisa = true;
    seguir();
  });

  const ritmo = lista.length > 6 ? 0.7 : 1;
  const cartas = [...hoja.querySelectorAll('.mazo li')];
  await pausa(P.primera);
  for (const [i, li] of cartas.entries()) {
    if (!hoja.open) return cerrada;
    const { pausa: despues, chispas, tiembla } = P.efectos[lista[i]];
    if (tiembla && !prisa) { li.classList.add('tiembla'); await pausa(tiembla * ritmo); li.classList.remove('tiembla'); }
    li.classList.add('vuelta');
    // Al girarlas todas de golpe solo estallan la última y las que ya lo habían hecho.
    if (!calma && (!prisa || i === cartas.length - 1)) {
      if (lista[i] === 'diamante') hoja.querySelector('.fogonazo').animate?.([{ opacity: 0.6 }, { opacity: 0 }], { duration: 650, easing: 'ease-out' });
      estallar(li, chispas);
      sonarCarta(RAREZAS.indexOf(lista[i]));
      if (tiembla) vibrar([40, 40, 80]);
    }
    await pausa(despues * ritmo);
  }
  acabado = true;
  hoja.classList.add('acabada');
  hoja.querySelector('.entrega-total').textContent = lista.length === 1 ? `Has ganado ${cuantasSon(lista)}` : textoCartas([...lista].reverse());
  if (nuevas.some((c) => c.origen === 'regalo')) hoja.querySelector('.entrega-total').insertAdjacentHTML('beforeend', '<small>Suben la nota de tus jugadores en el modo Rachas. Cada una dura 5 partidos.</small>'.replace('5', CONFIG.cartas.usos));
  hoja.querySelector('button').textContent = 'Seguir';
  return cerrada;
}

// Chispas del color de la carta, que salen hacia todos los lados y se apagan.
function estallar(li, cuantas) {
  for (let n = 0; n < cuantas; n++) {
    const s = document.createElement('s');
    const giro = (n / cuantas) * Math.PI * 2 + Math.random() * 0.4;
    const lejos = li.clientWidth * (0.8 + Math.random() * 1.1);
    s.style.setProperty('--tam', `${4 + Math.random() * 6}px`);
    li.append(s);
    const a = s.animate?.([{ transform: 'translate(-50%, -50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(giro) * lejos}px), calc(-50% + ${Math.sin(giro) * lejos + 24}px)) scale(.2) rotate(200deg)`, opacity: 0 }], { duration: 700 + Math.random() * 600, easing: 'cubic-bezier(.1, .7, .3, 1)', fill: 'forwards' });
    if (a) a.onfinish = () => s.remove(); else s.remove();
  }
}
