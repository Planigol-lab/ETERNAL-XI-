// Partículas de la entrega de cartas, en un lienzo a pantalla completa. Cada rareza lanza las suyas: brasas el bronce,
// esquirlas la plata, monedas el oro y gemas el diamante. Solo dibuja mientras queda alguna viva.
//
//   crearChispas(lienzo)               -> { estallar(x, y, rareza, cuantas, fuerza), atraer(x, y, rareza, cuantas, ms), llover(rareza, cuantas), cerrar() }
import { crearAzar } from '../motor/index.js';

const TIPOS = {
  bronce: { forma: 'brasa', colores: ['#ffd0a0', '#ff9a4a', '#d0672a'], peso: -60 },
  plata: { forma: 'esquirla', colores: ['#ffffff', '#dfe9f2', '#a9bccd'], peso: 180 },
  oro: { forma: 'moneda', colores: ['#fff3b0', '#ffc931', '#e09a10'], peso: 620 },
  diamante: { forma: 'gema', colores: ['#ffffff', '#bdefff', '#5cc3f7'], peso: 260 },
};
const FORMAS = {
  brasa(c, r) { c.beginPath(); c.arc(0, 0, r * 0.7, 0, 7); c.fill(); c.globalAlpha *= 0.3; c.beginPath(); c.arc(0, 0, r * 1.7, 0, 7); c.fill(); },
  esquirla(c, r) { c.beginPath(); c.moveTo(0, -r * 1.9); c.lineTo(r * 0.55, 0); c.lineTo(0, r * 1.9); c.lineTo(-r * 0.55, 0); c.fill(); },
  moneda(c, r, p) { c.scale(1, Math.max(0.12, Math.abs(Math.cos(p.giro * 1.7)))); c.beginPath(); c.arc(0, 0, r * 1.15, 0, 7); c.fill(); c.lineWidth = r * 0.25; c.strokeStyle = '#a86a00'; c.stroke(); },
  gema(c, r) { c.beginPath(); c.moveTo(-r * 1.2, -r * 0.3); c.lineTo(-r * 0.6, -r); c.lineTo(r * 0.6, -r); c.lineTo(r * 1.2, -r * 0.3); c.lineTo(0, r * 1.3); c.closePath(); c.fill(); c.lineWidth = 1; c.strokeStyle = '#2a7fd0'; c.stroke(); },
};
const MAXIMO = 420;

export function crearChispas(lienzo) {
  const c = lienzo.getContext('2d');
  const azar = crearAzar('chispas');
  const entre = (a, b) => a + azar() * (b - a);
  let vivas = [];
  let cuadro = 0;
  let antes = 0;

  function ajustar() {
    const d = Math.min(2, window.devicePixelRatio || 1);
    lienzo.width = innerWidth * d;
    lienzo.height = innerHeight * d;
    c.setTransform(d, 0, 0, d, 0, 0);
  }
  ajustar();
  window.addEventListener('resize', ajustar);

  function pintar(ahora) {
    const dt = Math.min(0.05, (ahora - antes) / 1000);
    antes = ahora;
    c.clearRect(0, 0, innerWidth, innerHeight);
    vivas = vivas.filter((p) => (p.edad += dt) < p.vida);
    for (const p of vivas) {
      if (p.edad < 0) continue;
      const k = p.edad / p.vida;
      if (p.hacia) { // va hacia la carta, cada vez más deprisa
        p.x = p.hacia.x + p.dx * (1 - k * k * k);
        p.y = p.hacia.y + p.dy * (1 - k * k * k);
      } else {
        const freno = Math.exp(-p.freno * dt);
        p.vx *= freno;
        p.vy = p.vy * freno + p.peso * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      p.giro += p.gira * dt;
      c.save();
      c.globalAlpha = p.hacia ? Math.min(1, k * 3) : Math.min(1, (1 - k) * 2.5);
      c.fillStyle = p.color;
      c.translate(p.x, p.y);
      c.rotate(p.giro);
      FORMAS[p.forma](c, p.hacia ? p.r * (1 - k * 0.6) : p.r, p);
      c.restore();
    }
    cuadro = vivas.length ? requestAnimationFrame(pintar) : 0;
    if (!cuadro) c.clearRect(0, 0, innerWidth, innerHeight);
  }
  function echar(rareza, p) {
    if (vivas.length >= MAXIMO) return;
    const { forma, colores, peso } = TIPOS[rareza];
    vivas.push({ forma, peso, freno: 2.2, edad: 0, r: entre(2.5, 6), giro: entre(0, 6), gira: entre(-7, 7), color: colores[Math.floor(azar() * colores.length)], ...p });
    if (!cuadro) { antes = performance.now(); cuadro = requestAnimationFrame(pintar); }
  }
  return {
    estallar(x, y, rareza, cuantas, fuerza = 1) {
      for (let n = 0; n < cuantas; n++) {
        const a = (n / cuantas) * Math.PI * 2 + entre(0, 0.5);
        const v = entre(160, 760) * fuerza;
        echar(rareza, { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90 * fuerza, vida: entre(0.7, 1.6) });
      }
    },
    atraer(x, y, rareza, cuantas, ms) {
      for (let n = 0; n < cuantas; n++) {
        const a = entre(0, Math.PI * 2);
        const lejos = entre(130, 300);
        const vida = entre(0.3, 0.55);
        echar(rareza, { hacia: { x, y }, dx: Math.cos(a) * lejos, dy: Math.sin(a) * lejos, vida, edad: -entre(0, Math.max(0, ms / 1000 - vida)) });
      }
    },
    llover(rareza, cuantas) {
      for (let n = 0; n < cuantas; n++) echar(rareza, { x: entre(0, innerWidth), y: -20, vx: entre(-40, 40), vy: entre(60, 220), peso: 160, freno: 0.5, vida: entre(1.8, 3.2), edad: -entre(0, 1.2) });
    },
    cerrar() { cancelAnimationFrame(cuadro); vivas = []; window.removeEventListener('resize', ajustar); },
  };
}
