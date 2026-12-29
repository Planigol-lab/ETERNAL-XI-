// El campeón levanta la copa: pantalla completa, después del partido, y se cierra cuando se quiera.
// En 3D si el dispositivo puede; si no, o con "Reducir movimiento", una tarjeta quieta con la copa.
import { activarSonido, murmurar, sonarGrada, sonarPetardo } from './efectos.js';
import { escudo } from './componentes.js';
import { esc } from './util.js';

// Copa de diseño propio: no imita a ninguna oficial.
const COPA = '<svg class="copa" viewBox="0 0 120 150" aria-hidden="true"><defs><linearGradient id="oro" x1="0" x2="1"><stop offset="0" stop-color="#a86a08"/><stop offset=".35" stop-color="#ffe58a"/><stop offset=".6" stop-color="#f0b429"/><stop offset="1" stop-color="#8f5604"/></linearGradient></defs><g fill="none" stroke="url(#oro)" stroke-width="7"><path d="M33 30C6 28 10 68 42 72M87 30c27-2 23 38-9 42"/></g><path fill="url(#oro)" d="M28 14h64c0 40-8 66-25 74v18c0 8 8 10 14 16H39c6-6 14-8 14-16V88C36 80 28 54 28 14z"/><path fill="#18231e" d="M34 122h52v20H34z"/><path fill="url(#oro)" d="m60 32 5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z"/></svg>';

let abierta = null;

// Se cumple al cerrar la ceremonia.
export function celebrarCampeon({ almacen }, campeon, segundo, nombreTorneo) {
  abierta?.close();
  const hoja = document.createElement('dialog');
  hoja.className = 'ceremonia';
  hoja.setAttribute('aria-label', `${campeon.nombre}, campeón`);
  hoja.style.setProperty('--club', campeon.colores[0]);
  hoja.innerHTML = `<div class="quieta">${COPA}${escudo(campeon, 84)}</div><canvas aria-hidden="true"></canvas>
    <div class="titular"><small>${esc(nombreTorneo)}</small><b>¡Campeón!</b><h2>${esc(campeon.nombre)}</h2></div>
    <button class="boton principal">Seguir</button>`;
  document.body.append(hoja);
  abierta = hoja;
  hoja.showModal();
  let escena = null;
  const cerrar = () => hoja.close();
  hoja.querySelector('button').addEventListener('click', cerrar);
  window.addEventListener('hashchange', cerrar, { once: true });
  activarSonido(Boolean(almacen.datos.ajustes.sonido));
  const calma = matchMedia('(prefers-reduced-motion: reduce)').matches;

  async function animar() {
    if (calma) { sonarGrada(1); return; }
    try {
      const { ALZA, crearCeremonia3d } = await import('./ceremonia3d.js');
      if (!hoja.open) return;
      escena = crearCeremonia3d(hoja.querySelector('canvas'), campeon, segundo);
      hoja.classList.add('en-3d');
      let [t, antes, estallidos] = [0, performance.now(), 0];
      const paso = (ahora) => {
        if (!hoja.open) return;
        const dt = Math.min(0.1, Math.max(0, ahora - antes) / 1000);
        antes = ahora;
        if (t < ALZA && t + dt >= ALZA) { sonarGrada(1); hoja.classList.add('alzada'); }
        t += dt;
        const van = escena.pintar(t);
        if (van > estallidos) { estallidos = van; sonarPetardo(); }
        murmurar(!document.hidden);
        requestAnimationFrame(paso);
      };
      requestAnimationFrame(paso);
    } catch {
      escena?.cerrar();
      escena = null;
      hoja.classList.remove('en-3d');
      sonarGrada(1);
    }
  }
  animar();
  return new Promise((listo) => {
    hoja.addEventListener('close', () => {
      window.removeEventListener('hashchange', cerrar);
      escena?.cerrar();
      murmurar(false);
      if (abierta === hoja) abierta = null;
      hoja.remove();
      listo();
    }, { once: true });
  });
}
