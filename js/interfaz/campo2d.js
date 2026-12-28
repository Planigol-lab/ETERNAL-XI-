// Dibuja en un <canvas> la escena que calcula js/directo/campo.js.
import { ANCHO, LARGO } from '../directo/index.js';
import { nombreEnCampo } from './componentes.js';

const MARGEN_X = 4.5; // metros alrededor del campo, con sitio para las porterías
const MARGEN_Y = 3;
export const PROPORCION = (LARGO + 2 * MARGEN_X) / (ANCHO + 2 * MARGEN_Y);
const CESPED = '#1f7a45';
const RESERVA = ['#ffffff', '#10181f', '#f4d13d', '#2f6fe0', '#e5484d'];
const PORTEROS = ['#f4d13d', '#ff8a3d', '#b06cf0', '#35c9d6', '#10181f'];

const rgb = (c) => { const h = c.replace('#', ''); const t = h.length === 3 ? [...h].map((x) => x + x).join('') : h; return [0, 2, 4].map((i) => parseInt(t.slice(i, i + 2), 16) || 0); };
const distancia = (x, y) => { const [p, q] = [rgb(x), rgb(y)]; return Math.hypot((p[0] - q[0]) * 0.8, (p[1] - q[1]) * 1.1, (p[2] - q[2]) * 0.7); };
const texto = (c) => { const [r, g, b] = rgb(c); return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? '#10181f' : '#ffffff'; };

// Colores que no se confundan: ni entre los equipos ni con el césped.
export function coloresPartido(a, b) {
  const distinto = (c, otros, minimo) => otros.every((o) => distancia(c, o) >= minimo);
  const elegir = (lista, otros) => [130, 95, 60].map((m) => lista.find((c) => distinto(c, otros, m))).find(Boolean) ?? lista[0];
  const propio = a.colores.find((c) => distancia(c, CESPED) > 60) ?? '#ffffff';
  const rival = elegir([...b.colores, ...RESERVA], [propio, CESPED]);
  const guardaA = elegir(PORTEROS, [propio, rival, CESPED]);
  const guardaB = elegir(PORTEROS, [propio, rival, CESPED, guardaA]);
  return { a: propio, b: rival, porteros: { a: guardaA, b: guardaB } };
}

export function crearDibujo(lienzo, a, b) {
  const equipos = { a, b };
  const colores = coloresPartido(a, b);
  const fuente = getComputedStyle(document.body).fontFamily;
  const g = lienzo.getContext('2d');
  let ancho = 0;
  let escala = 1;
  let fondo = null;
  const X = (x) => (x + MARGEN_X) * escala;
  const Y = (y) => (y + MARGEN_Y) * escala;

  function medir() {
    const w = lienzo.clientWidth;
    if (!w) return false;
    const densidad = Math.min(3, window.devicePixelRatio || 1);
    if (w === ancho && fondo) return true;
    ancho = w;
    escala = w / (LARGO + 2 * MARGEN_X);
    const alto = w / PROPORCION;
    fondo = document.createElement('canvas');
    for (const c of [lienzo, fondo]) { c.width = Math.round(w * densidad); c.height = Math.round(alto * densidad); }
    g.setTransform(densidad, 0, 0, densidad, 0, 0);
    const f = fondo.getContext('2d');
    f.scale(densidad, densidad);
    pintarCesped(f, w, alto);
    return true;
  }

  function pintarCesped(f, w, alto) {
    f.fillStyle = '#17603a';
    f.fillRect(0, 0, w, alto);
    for (let i = 0; i < 14; i++) {
      f.fillStyle = i % 2 ? CESPED : '#24874e';
      f.fillRect(X((i * LARGO) / 14), Y(0), (LARGO / 14) * escala + 0.5, ANCHO * escala);
    }
    f.strokeStyle = 'rgba(255,255,255,.75)';
    f.fillStyle = 'rgba(255,255,255,.75)';
    f.lineWidth = Math.max(1, escala * 0.25);
    const caja = (x, y, dx, dy) => f.strokeRect(X(x), Y(y), dx * escala, dy * escala);
    const circulo = (x, y, r, desde = 0, hasta = 7) => { f.beginPath(); f.arc(X(x), Y(y), r * escala, desde, Math.min(hasta, desde + Math.PI * 2)); f.stroke(); };
    const punto = (x, y) => { f.beginPath(); f.arc(X(x), Y(y), Math.max(1.3, 0.4 * escala), 0, 7); f.fill(); };
    caja(0, 0, LARGO, ANCHO);
    f.beginPath(); f.moveTo(X(LARGO / 2), Y(0)); f.lineTo(X(LARGO / 2), Y(ANCHO)); f.stroke();
    circulo(LARGO / 2, ANCHO / 2, 9.15);
    punto(LARGO / 2, ANCHO / 2);
    const arco = Math.acos(5.5 / 9.15);
    for (const [x, s, giro] of [[0, 1, 0], [LARGO, -1, Math.PI]]) {
      caja(x, ANCHO / 2 - 20.16, 16.5 * s, 40.32);
      caja(x, ANCHO / 2 - 9.16, 5.5 * s, 18.32);
      punto(x + 11 * s, ANCHO / 2);
      circulo(x + 11 * s, ANCHO / 2, 9.15, giro - arco, giro + arco);
    }
    for (const x of [0, LARGO]) porteria(f, x, 'rgba(255,255,255,.28)', 'rgba(255,255,255,.95)');
  }

  function porteria(f, x, relleno, borde) {
    const x0 = x ? LARGO : -2.6;
    f.fillStyle = relleno;
    f.fillRect(X(x0), Y(ANCHO / 2 - 3.66), 2.6 * escala, 7.32 * escala);
    f.strokeStyle = borde;
    f.lineWidth = Math.max(1.5, escala * 0.35);
    f.strokeRect(X(x0), Y(ANCHO / 2 - 3.66), 2.6 * escala, 7.32 * escala);
  }

  function rotulo(t, x, y, tamano, color, borde = 'rgba(8,20,14,.85)') {
    g.font = `700 ${tamano}px ${fuente}`;
    g.lineWidth = tamano * 0.28;
    g.lineJoin = 'round';
    g.strokeStyle = borde;
    g.strokeText(t, x, y);
    g.fillStyle = color;
    g.fillText(t, x, y);
  }

  function pintar(e, { calma = false } = {}) {
    if (!medir()) return;
    const alto = ancho / PROPORCION;
    const radio = Math.max(7.2, escala * 1.75);
    g.drawImage(fondo, 0, 0, ancho, alto);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // La portería se enciende con el gol.
    if (e.gol && !calma) porteria(g, e.balon.x > LARGO / 2 || e.gol.lado === 'a' ? LARGO : 0, colores[e.gol.lado], '#e4ff3a');

    for (const lado of ['a', 'b']) e[lado].forEach((q, i) => {
      const color = i ? colores[lado] : colores.porteros[lado];
      const [x, y] = [X(q.x), Y(q.y)];
      const conBalon = e.dueno?.lado === lado && e.dueno.i === i;
      g.beginPath(); g.ellipse(x, y + radio * 0.85, radio * 0.9, radio * 0.35, 0, 0, 7); g.fillStyle = 'rgba(0,0,0,.25)'; g.fill();
      g.beginPath(); g.arc(x, y, radio, 0, 7); g.fillStyle = color; g.fill();
      g.lineWidth = conBalon ? 2.4 : 1.3;
      g.strokeStyle = conBalon ? '#e4ff3a' : texto(color) === '#ffffff' ? 'rgba(255,255,255,.9)' : 'rgba(16,24,31,.85)';
      g.stroke();
      g.font = `800 ${radio * 1.2}px ${fuente}`;
      g.fillStyle = texto(color);
      g.fillText(String(equipos[lado].titulares[i].dorsal ?? ''), x, y + radio * 0.07);
    });
    // En el iPhone de pie solo cabe el nombre de quien lleva el balón; con más ancho, el de todos.
    const todos = ancho >= 600;
    for (const lado of ['a', 'b']) e[lado].forEach((q, i) => {
      const conBalon = e.dueno?.lado === lado && e.dueno.i === i;
      if (!todos && !conBalon) return;
      const nombre = nombreEnCampo(equipos[lado].titulares[i]);
      const tamano = conBalon ? Math.max(12, escala * 2.1) : Math.max(9.5, escala * 1.5);
      g.font = `700 ${tamano}px ${fuente}`;
      const medio = g.measureText(nombre).width / 2 + 3;
      const y = Y(q.y) + (Y(q.y) > alto - radio * 3.4 ? -1 : 1) * (radio + tamano * 0.75);
      rotulo(nombre, Math.max(medio, Math.min(ancho - medio, X(q.x))), y, tamano, '#fff');
    });

    const [bx, by] = [X(e.balon.x), Y(e.balon.y)];
    const sube = e.balon.alto * radio * 1.6;
    const rb = Math.max(4.2, escala * 0.85) * (1 + e.balon.alto * 0.35);
    g.beginPath(); g.ellipse(bx, by + rb * 0.8, rb, rb * 0.45, 0, 0, 7); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill();
    g.beginPath(); g.arc(bx, by - sube, rb, 0, 7); g.fillStyle = '#fff'; g.fill();
    g.lineWidth = 1.2; g.strokeStyle = '#10181f'; g.stroke();
    g.beginPath(); g.arc(bx, by - sube, rb * 0.38, 0, 7); g.fillStyle = '#10181f'; g.fill();

    if (e.gol) {
      const j = equipos[e.gol.lado].titulares.find((y) => y.id === e.gol.id);
      const grande = Math.min(48, ancho * 0.085); // arriba, para no tapar la portería
      g.fillStyle = 'rgba(8,20,14,.78)';
      g.fillRect(0, 0, ancho, grande * 1.9);
      rotulo('¡GOL!', ancho / 2, grande * 0.62, grande, '#e4ff3a');
      rotulo(`${j?.nombre ?? ''} · ${e.gol.a}-${e.gol.b}`, ancho / 2, grande * 1.45, grande * 0.55, '#fff');
    }
  }
  return { pintar, colores };
}
