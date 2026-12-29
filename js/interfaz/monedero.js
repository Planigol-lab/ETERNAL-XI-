// Cobro de una apuesta acertada: las monedas vuelan hasta el saldo y el número sube.
import { sonarMonedas } from './efectos.js';
import { entero } from './util.js';

const MONEDAS = 16;

export function volarMonedas(cobro, saldo) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !document.body.animate) return;
  const capa = document.createElement('div');
  capa.className = 'cobro';
  capa.setAttribute('aria-hidden', 'true'); // el aviso de abajo ya lo dice con palabras
  capa.innerHTML = `<div class="monedero"><i class="moneda"></i><span>${entero(saldo - cobro)}</span><b>+${entero(cobro)}</b></div>`;
  document.body.append(capa);
  // Por encima de cualquier hoja abierta, si el navegador lo permite.
  if (capa.showPopover) { capa.popover = 'manual'; capa.showPopover(); }
  const bolsa = capa.querySelector('.monedero');
  const numero = bolsa.querySelector('span');
  const meta = bolsa.querySelector('.moneda').getBoundingClientRect();
  const [x0, y0] = [innerWidth / 2, innerHeight * 0.55];
  const [dx, dy] = [meta.x + meta.width / 2 - x0, meta.y + meta.height / 2 - y0];
  for (let n = 0; n < MONEDAS; n++) {
    const m = document.createElement('i');
    m.className = 'moneda vuela';
    m.style.left = `${x0}px`;
    m.style.top = `${y0}px`;
    capa.append(m);
    const angulo = (n / MONEDAS) * Math.PI * 2;
    const radio = 70 + ((n * 37) % 50);
    const [sx, sy] = [Math.cos(angulo) * radio, Math.sin(angulo) * radio * 0.8];
    const lugar = (x, y, tamano) => `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${tamano})`;
    m.animate([
      { transform: lugar(0, 0, 0.2), opacity: 0 },
      { transform: lugar(sx, sy, 1.15), opacity: 1, offset: 0.35, easing: 'cubic-bezier(.6, 0, .9, .5)' },
      { transform: lugar(dx, dy, 0.6), opacity: 1 },
    ], { duration: 1000, delay: n * 45, easing: 'cubic-bezier(.1, .8, .3, 1)', fill: 'both' }).finished.then(() => {
      m.remove();
      bolsa.animate([{ transform: 'scale(1.1)' }, { transform: 'scale(1)' }], 140);
    }).catch(() => {});
  }
  sonarMonedas(MONEDAS, 0.95, 0.045);
  const empieza = performance.now() + 950;
  const subir = (ahora) => {
    const u = Math.max(0, Math.min(1, (ahora - empieza) / 900));
    numero.textContent = entero(Math.round(saldo - cobro * (1 - u) ** 2));
    if (u < 1 && capa.isConnected) requestAnimationFrame(subir);
  };
  requestAnimationFrame(subir);
  setTimeout(() => { capa.classList.add('sale'); setTimeout(() => capa.remove(), 350); }, 3300);
}
