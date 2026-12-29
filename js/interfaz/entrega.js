// Entrega de cartas: se reparten boca abajo desde un mazo y se van girando, de la menos a la más rara. Cuanto más rara, más
// espectacular: las buenas (y siempre la última) saltan al centro, se cargan de luz, dan varias vueltas y estallan.
// Un toque las gira todas de golpe. Con "Reducir movimiento" salen ya giradas, sin efectos.
// Solo enseña cartas ya guardadas: cerrar o salir a mitad no pierde nada.
import { CONFIG } from '../config.js';
import { RAREZAS } from '../cartas/index.js';
import { cuantasSon, htmlCarta, motivosCartas, textoCartas } from './cartas.js';
import { crearChispas } from './chispas.js';
import { activarSonido, sonarCarta, temblar, vibrar } from './efectos.js';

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
  hoja.innerHTML = `<div class="luz" aria-hidden="true"></div><div class="entrega-dentro"><p>${motivosCartas(nuevas)}</p><h2>${lista.length === 1 ? '¡Una carta nueva!' : `¡${lista.length} cartas nuevas!`}</h2>
    <ul class="mazo">${lista.map((r) => `<li class="${r}"><div class="giro"><span class="dorso" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M13 2c1 4-1 5.500-3 8-.800-1-1.200-2-1.200-3C6 9.500 4.500 12 4.500 15a7.500 7.500 0 0 0 15 0C19.500 9.500 16 6 13 2z"/></svg></span>${htmlCarta(r)}</div><s class="onda" aria-hidden="true"></s></li>`).join('')}</ul>
    <p class="entrega-total" role="status"></p>
    <button class="boton principal" autofocus>Girar ${lista.length === 1 ? 'la carta' : 'todas'}</button></div><div class="fogonazo" aria-hidden="true"></div><canvas aria-hidden="true"></canvas>`;
  document.body.append(hoja);
  abierta = hoja;
  const cerrar = () => hoja.close();
  let chispas = null;
  window.addEventListener('hashchange', cerrar);
  const cerrada = new Promise((listo) => {
    hoja.addEventListener('close', () => {
      window.removeEventListener('hashchange', cerrar);
      if (abierta === hoja) abierta = null;
      chispas?.cerrar();
      hoja.remove();
      listo();
    }, { once: true });
  });
  hoja.showModal();
  if (!calma) chispas = crearChispas(hoja.querySelector('canvas'));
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
  const luz = hoja.querySelector('.luz');
  const centro = (nodo) => { const q = nodo.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; };
  const [cx, cy] = [innerWidth / 2, innerHeight * 0.46];
  if (!calma) {
    cartas.forEach((li, i) => {
      const [x, y] = centro(li);
      li.animate?.([{ translate: `${cx - x}px ${cy - y}px`, rotate: `${(i % 5) * 5 - 10}deg`, opacity: 1 }, { translate: '0px 0px', rotate: '0deg', opacity: 1 }], { duration: P.vuelo, delay: P.monton + i * P.reparto * ritmo, easing: 'cubic-bezier(.2, .9, .3, 1)', fill: 'backwards' });
    });
    await pausa(P.monton + P.vuelo + cartas.length * P.reparto * ritmo);
  }
  await pausa(P.primera);
  for (const [i, li] of cartas.entries()) {
    if (!hoja.open) return cerrada;
    const rareza = lista[i];
    const ultima = i === cartas.length - 1;
    const { pausa: despues, chispas: cuantas, carga, gira } = P.efectos[rareza];
    // Si son muchas, solo va al centro la última de cada rareza buena, para que no se haga largo.
    const estrella = !prisa && (ultima || Boolean(carga && (lista.length <= 6 || lista[i + 1] !== rareza)));
    li.style.setProperty('--gira', `${gira}ms`);
    luz.style.setProperty('--luz', `var(--luz-${rareza})`);
    if (estrella) {
      const [x, y] = centro(li);
      const grande = Math.min(P.grande, innerWidth * 0.52, innerHeight * 0.34) / li.offsetWidth;
      li.style.translate = `${cx - x}px ${cy - y}px`;
      li.style.scale = Math.max(1, grande);
      li.classList.add('estrella');
      hoja.classList.add('foco');
      await pausa(P.salto);
      const espera = Math.max(carga ?? 0, P.cargaMinima) * ritmo;
      li.classList.add('tiembla');
      if (!prisa) chispas?.atraer(cx, cy, rareza, cuantas, espera);
      await pausa(espera);
      li.classList.remove('tiembla');
    }
    li.classList.add('vuelta');
    await pausa(gira * 0.4);
    // Al girarlas todas de golpe solo estallan la última y las que ya lo habían hecho.
    if (hoja.open && !calma && (!prisa || ultima)) {
      const [x, y] = centro(li);
      li.classList.add('abierta');
      chispas.estallar(x, y, rareza, cuantas, estrella ? 1 : 0.6);
      sonarCarta(RAREZAS.indexOf(rareza));
      if (carga && (estrella || prisa)) {
        hoja.querySelector('.fogonazo').animate?.([{ opacity: rareza === 'diamante' ? 0.75 : 0.35 }, { opacity: 0 }], { duration: 650, easing: 'ease-out' });
        temblar(hoja.querySelector('.entrega-dentro'), rareza === 'diamante' ? 1 : 0.5);
        vibrar([40, 40, 80]);
      }
    }
    await pausa(gira * 0.6 + despues * ritmo);
    li.style.translate = '';
    li.style.scale = '';
    hoja.classList.remove('foco');
    if (estrella) await pausa(P.salto * 0.7);
    li.classList.remove('estrella');
  }
  if (!hoja.open) return cerrada;
  if (!calma) {
    chispas.llover(lista.at(-1), P.lluvia[lista.at(-1)]);
    cartas.forEach((li, i) => li.animate?.([{ translate: '0 0' }, { translate: '0 -14px' }, { translate: '0 0' }], { duration: 420, delay: i * 60, easing: 'ease-out' }));
  }
  acabado = true;
  hoja.classList.add('acabada');
  hoja.querySelector('.entrega-total').textContent = lista.length === 1 ? `Has ganado ${cuantasSon(lista)}` : textoCartas([...lista].reverse());
  if (nuevas.some((c) => c.origen === 'regalo')) hoja.querySelector('.entrega-total').insertAdjacentHTML('beforeend', '<small>Suben la nota de tus jugadores en el modo Rachas. Cada una dura 5 partidos.</small>'.replace('5', CONFIG.cartas.usos));
  hoja.querySelector('button').textContent = 'Seguir';
  return cerrada;
}
