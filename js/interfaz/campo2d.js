// Dibuja en un <canvas> la escena que calcula js/directo/campo.js.
import { ANCHO, LARGO } from '../directo/index.js';
import { nombreEnCampo } from './componentes.js';
import { COLOR_CARTA, mejoraCarta } from './cartas.js';

const MARGEN_X = 4.5; // metros alrededor del campo, con sitio para las porterías
const MARGEN_Y = 3;
export const PROPORCION = (LARGO + 2 * MARGEN_X) / (ANCHO + 2 * MARGEN_Y);
const CESPED = '#1f7a45';
const RESERVA = ['#ffffff', '#10181f', '#f4d13d', '#2f6fe0', '#e5484d'];
const ARBITROS = ['#10181f', '#f4d13d', '#ff5fa8', '#35c9d6', '#ff8a3d']; // nunca blanco: parecería el balón
const PORTEROS = ['#f4d13d', '#ff8a3d', '#b06cf0', '#35c9d6', '#10181f'];

const rgb = (c) => { const h = c.replace('#', ''); const t = h.length === 3 ? [...h].map((x) => x + x).join('') : h; return [0, 2, 4].map((i) => parseInt(t.slice(i, i + 2), 16) || 0); };
export const distancia = (x, y) => { const [p, q] = [rgb(x), rgb(y)]; return Math.hypot((p[0] - q[0]) * 0.8, (p[1] - q[1]) * 1.1, (p[2] - q[2]) * 0.7); };
export const texto = (c) => { const [r, g, b] = rgb(c); return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? '#10181f' : '#ffffff'; };

// Colores que no se confundan: ni entre los equipos ni con el césped.
export function coloresPartido(a, b) {
  const distinto = (c, otros, minimo) => otros.every((o) => distancia(c, o) >= minimo);
  const elegir = (lista, otros) => [130, 95, 60].map((m) => lista.find((c) => distinto(c, otros, m))).find(Boolean) ?? lista[0];
  const propio = a.colores.find((c) => distancia(c, CESPED) > 60) ?? '#ffffff';
  const rival = elegir([...b.colores, ...RESERVA], [propio, CESPED]);
  const guardaA = elegir(PORTEROS, [propio, rival, CESPED]);
  const guardaB = elegir(PORTEROS, [propio, rival, CESPED, guardaA]);
  const arbitro = elegir(ARBITROS, [propio, rival, CESPED, guardaA, guardaB]);
  return { a: propio, b: rival, arbitro, porteros: { a: guardaA, b: guardaB } };
}

// zoom: cuánto se acerca la cámara a la portería derecha en los penaltis (1 = nada).
export function crearDibujo(lienzo, a, b, zoom = 1, cartas = new Map()) {
  // cartas: Map de id a rareza de los jugadores del equipo a que llevan una (modo Rachas).
  const cartaDe = (lado, i) => (lado === 'a' ? cartas.get(equipos.a.titulares[i].id) : undefined);
  const nombreCon = (lado, i) => { const r = cartaDe(lado, i); return `${nombreEnCampo(equipos[lado].titulares[i])}${r ? ` ${mejoraCarta(r)}` : ''}`; };
  const equipos = { a, b };
  const colores = coloresPartido(a, b);
  const fuente = getComputedStyle(document.body).fontFamily;
  const g = lienzo.getContext('2d');
  let ancho = 0;
  let escala = 1;
  let fondo = null;
  let vista = { x: 0, y: 0 }; // esquina de lo que se ve, en metros desde el borde del dibujo
  const X = (x) => (x + MARGEN_X - vista.x) * escala;
  const Y = (y) => (y + MARGEN_Y - vista.y) * escala;

  function medir() {
    const w = lienzo.clientWidth;
    if (!w) return false;
    const densidad = Math.min(3, window.devicePixelRatio || 1);
    if (w === ancho && fondo) return true;
    ancho = w;
    escala = w / (LARGO + 2 * MARGEN_X);
    vista = { x: 0, y: 0 };
    const alto = w / PROPORCION;
    fondo = document.createElement('canvas');
    for (const [c, k] of [[lienzo, 1], [fondo, zoom]]) { c.width = Math.round(w * densidad * k); c.height = Math.round(alto * densidad * k); }
    g.setTransform(densidad, 0, 0, densidad, 0, 0);
    const f = fondo.getContext('2d');
    f.scale(densidad * zoom, densidad * zoom);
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
    for (const x of [0, LARGO]) for (const y of [0, ANCHO]) {
      const giro = Math.atan2(y ? -1 : 1, x ? -1 : 1) - Math.PI / 4;
      circulo(x, y, 1.6, giro, giro + Math.PI / 2);
      f.fillStyle = '#e4ff3a';
      f.beginPath(); f.moveTo(X(x), Y(y) - escala * 3); f.lineTo(X(x) + escala * 1.9, Y(y) - escala * 2.2); f.lineTo(X(x), Y(y) - escala * 1.4); f.fill();
      f.beginPath(); f.moveTo(X(x), Y(y)); f.lineTo(X(x), Y(y) - escala * 3); f.stroke();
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
    // Cámara: en los penaltis se acerca a la portería.
    const [totalX, totalY] = [LARGO + 2 * MARGEN_X, ANCHO + 2 * MARGEN_Y];
    const z = 1 + (zoom - 1) * e.camara;
    escala = (ancho / totalX) * z;
    vista = { x: totalX - totalX / z, y: (totalY - totalY / z) / 2 };
    const radio = Math.max(7.2, escala * 1.75);
    const [fx, fy] = [fondo.width / totalX, fondo.height / totalY];
    g.drawImage(fondo, vista.x * fx, vista.y * fy, fondo.width / z, fondo.height / z, 0, 0, ancho, alto);
    const gestos = new Map(e.gestos.map((q) => [q.lado + q.i, q]));
    const destaca = e.celebra ?? e.tanda?.tira ?? null;
    const senalado = (lado, i) => [e.dueno, destaca].some((q) => q?.lado === lado && q.i === i);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // La portería se enciende con el gol.
    if (e.gol && !calma) porteria(g, (e.gol.lado === 'a') !== e.cambiados ? LARGO : 0, colores[e.gol.lado], '#e4ff3a');

    for (const lado of ['a', 'b']) e[lado].forEach((q, i) => {
      const color = i ? colores[lado] : colores.porteros[lado];
      const [x, y] = [0, 0];
      const conBalon = senalado(lado, i);
      const gesto = gestos.get(lado + i);
      const salto = gesto?.tipo === 'salta' && !calma ? Math.abs(Math.sin(gesto.t * 8 + i)) * radio * 0.7 : 0;
      g.save();
      g.translate(X(q.x), Y(q.y));
      g.beginPath(); g.ellipse(x, y + radio * 0.85, radio * 0.9, radio * 0.35, 0, 0, 7); g.fillStyle = 'rgba(0,0,0,.25)'; g.fill();
      g.translate(0, -salto);
      const carta = cartaDe(lado, i);
      if (carta) pintarCarta(carta, radio, calma);
      if (gesto?.tipo === 'vuela') g.scale(0.82, 1.4); // el portero se estira
      if (gesto?.tipo === 'suelo') { g.rotate(-0.5); g.scale(1.25, 0.72); } // en el suelo
      g.beginPath(); g.arc(x, y, radio, 0, 7); g.fillStyle = color; g.fill();
      g.lineWidth = conBalon ? 2.4 : 1.3;
      g.strokeStyle = conBalon ? '#e4ff3a' : texto(color) === '#ffffff' ? 'rgba(255,255,255,.9)' : 'rgba(16,24,31,.85)';
      g.stroke();
      g.font = `800 ${radio * 1.2}px ${fuente}`;
      g.fillStyle = texto(color);
      g.fillText(String(equipos[lado].titulares[i].dorsal ?? ''), x, y + radio * 0.07);
      g.restore();
    });
    pintarArbitro(e.arbitro, radio);
    // En el iPhone de pie solo cabe el nombre de quien lleva el balón; con más ancho, el de todos.
    const todos = ancho >= 600 && e.camara < 0.5;
    for (const lado of ['a', 'b']) e[lado].forEach((q, i) => {
      const conBalon = senalado(lado, i);
      if (!todos && !conBalon) return;
      const carta = cartaDe(lado, i);
      const nombre = conBalon ? nombreCon(lado, i) : nombreEnCampo(equipos[lado].titulares[i]);
      const tamano = conBalon ? Math.max(12, Math.min(18, escala * 2.1)) : Math.max(9.5, escala * 1.5);
      g.font = `700 ${tamano}px ${fuente}`;
      const medio = g.measureText(nombre).width / 2 + 3;
      const y = Y(q.y) + (Y(q.y) > alto - radio * 3.4 ? -1 : 1) * (radio + tamano * 0.75);
      rotulo(nombre, Math.max(medio, Math.min(ancho - medio, X(q.x))), y, tamano, carta ? COLOR_CARTA[carta][0] : '#fff');
    });

    const [bx, by] = [X(e.balon.x), Y(e.balon.y)];
    const sube = e.balon.alto * radio * 1.6;
    const rb = Math.max(4.2, escala * 0.85) * (1 + e.balon.alto * 0.35);
    g.beginPath(); g.ellipse(bx, by + rb * 0.8, rb, rb * 0.45, 0, 0, 7); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill();
    g.beginPath(); g.arc(bx, by - sube, rb, 0, 7); g.fillStyle = '#fff'; g.fill();
    g.lineWidth = 1.2; g.strokeStyle = '#10181f'; g.stroke();
    g.beginPath(); g.arc(bx, by - sube, rb * 0.38, 0, 7); g.fillStyle = '#10181f'; g.fill();

    pintarCarteles(e, alto, calma);
  }

  // Lo que va por encima del campo, igual en 2D y en 3D: gol, avisos y tanda de penaltis.
  function pintarCarteles(e, alto, calma) {
    if (e.gol) {
      const j = equipos[e.gol.lado].titulares.find((y) => y.id === e.gol.id);
      const grande = Math.min(48, ancho * 0.085);
      const caja = grande * (e.estilo ? 2.45 : 1.9);
      const y0 = e.cartelAbajo ? alto - caja : 0; // al lado contrario de la celebración
      if (!calma) confeti(e, alto);
      g.fillStyle = 'rgba(8,20,14,.78)';
      g.fillRect(0, y0, ancho, caja);
      rotulo('¡GOL!', ancho / 2, y0 + grande * 0.62, grande, '#e4ff3a');
      rotulo(`${j?.nombre ?? ''} · ${e.gol.a}-${e.gol.b}`, ancho / 2, y0 + grande * 1.45, grande * 0.55, '#fff');
      if (e.estilo) rotulo(e.estilo, ancho / 2, y0 + grande * 2.05, grande * 0.42, '#e4ff3a'); // solo en el 3D
    } else if (e.aviso) cartelito(e.aviso, alto);
    if (e.tanda) pintarTanda(e.tanda, alto);
  }
  // Para el visor 3D, este lienzo va encima, transparente, con el nombre de quien lleva el balón y los carteles.
  function rotular(e, { calma = false, nombre = null } = {}) {
    if (!medir()) return;
    const alto = ancho / PROPORCION;
    g.clearRect(0, 0, ancho, alto);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (nombre && !(e.carta?.alfa > 0.5)) {
      const tamano = Math.max(12, Math.min(18, ancho * 0.026));
      const t = nombreCon(nombre.lado, nombre.i);
      const carta = cartaDe(nombre.lado, nombre.i);
      g.font = `700 ${tamano}px ${fuente}`;
      const medio = g.measureText(t).width / 2 + 3;
      rotulo(t, Math.max(medio, Math.min(ancho - medio, nombre.x)), Math.max(tamano, nombre.y - tamano * 0.6), tamano, carta ? COLOR_CARTA[carta][0] : '#fff');
    }
    pintarCarteles(e, alto, calma);
    if (e.saliendo) pintarSalida(e.saliendo, alto);
    if (e.repeticion) pintarRepeticion();
    if (!e.carta) return;
    // Corte entre jugadas del resumen.
    g.globalAlpha = Math.max(0, Math.min(1, e.carta.alfa));
    g.fillStyle = '#0b1712';
    if (e.carta.velo < 1) g.globalAlpha *= e.carta.velo;
    g.fillRect(0, 0, ancho, alto);
    g.globalAlpha = Math.max(0, Math.min(1, e.carta.alfa));
    const grande = Math.min(54, ancho * 0.09);
    rotulo(e.carta.titulo, ancho / 2, alto * 0.45, grande, '#e4ff3a');
    rotulo(e.carta.texto, ancho / 2, alto * 0.45 + grande * 1.15, grande * 0.5, '#fff');
    g.globalAlpha = 1;
  }

  // Rótulo de la salida al campo, abajo como en la tele.
  function pintarSalida({ alfa, texto: t }, alto) {
    const grande = Math.min(40, ancho * 0.068);
    g.globalAlpha = alfa;
    g.fillStyle = 'rgba(8,20,14,.8)';
    g.fillRect(0, alto - grande * 2.35, ancho, grande * 2.35);
    g.font = `700 ${grande}px ${fuente}`;
    const cabe = Math.min(1, (ancho * 0.94) / g.measureText(t).width);
    rotulo('Saltan al campo', ancho / 2, alto - grande * 1.85, grande * 0.48, '#e4ff3a');
    rotulo(t, ancho / 2, alto - grande * 0.9, grande * cabe, '#fff');
    g.globalAlpha = 1;
  }

  function pintarRepeticion() {
    const t = Math.max(12, Math.min(18, ancho * 0.03));
    g.font = `800 ${t}px ${fuente}`;
    const w = g.measureText('REPETICIÓN').width + t * 2.6;
    g.fillStyle = 'rgba(8,20,14,.85)';
    g.fillRect(10, 10, w, t * 1.9);
    g.fillStyle = '#e4ff3a';
    g.beginPath(); g.moveTo(10 + t * 0.7, 10 + t * 0.5); g.lineTo(10 + t * 1.5, 10 + t * 0.95); g.lineTo(10 + t * 0.7, 10 + t * 1.4); g.fill();
    g.fillStyle = '#fff';
    g.fillText('REPETICIÓN', 10 + t * 0.95 + w / 2, 10 + t * 1);
  }

  // Aro del color de la carta alrededor de la ficha; en las de diamante, además, destellos.
  function pintarCarta(carta, radio, calma) {
    const [claro, fuerte] = COLOR_CARTA[carta];
    const r = radio + Math.max(2.4, radio * 0.26);
    g.beginPath(); g.arc(0, 0, r + 1.4, 0, 7); g.fillStyle = 'rgba(8,20,14,.7)'; g.fill();
    g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = fuerte; g.fill();
    if (carta !== 'diamante') return;
    const t = calma ? 0.8 : performance.now() / 700;
    g.fillStyle = claro;
    for (let n = 0; n < 3; n++) {
      const brillo = Math.abs(Math.sin(t + n * 1.1)) * radio * 0.55;
      const giro = -0.9 + n * 2.1;
      const [x, y] = [Math.cos(giro) * r, Math.sin(giro) * r];
      g.beginPath(); g.moveTo(x, y - brillo); g.lineTo(x + brillo * 0.22, y - brillo * 0.22); g.lineTo(x + brillo, y); g.lineTo(x + brillo * 0.22, y + brillo * 0.22); g.lineTo(x, y + brillo); g.lineTo(x - brillo * 0.22, y + brillo * 0.22); g.lineTo(x - brillo, y); g.lineTo(x - brillo * 0.22, y - brillo * 0.22); g.fill();
    }
  }

  // El árbitro: más pequeño que los jugadores, sin dorsal, con un silbato, y unas ondas cuando pita.
  function pintarArbitro({ x, y, pita }, radio) {
    const r = radio * 0.78;
    const tinta = texto(colores.arbitro);
    g.save();
    g.translate(X(x), Y(y));
    g.beginPath(); g.ellipse(0, r * 0.85, r * 0.9, r * 0.35, 0, 0, 7); g.fillStyle = 'rgba(0,0,0,.25)'; g.fill();
    g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = colores.arbitro; g.fill();
    g.lineWidth = 1.6; g.strokeStyle = tinta; g.stroke();
    g.fillStyle = tinta;
    g.beginPath(); g.arc(-r * 0.12, r * 0.12, r * 0.38, 0, 7); g.fill();
    g.fillRect(-r * 0.12, -r * 0.26, r * 0.72, r * 0.3);
    if (pita) {
      g.strokeStyle = '#e4ff3a'; g.lineWidth = 2;
      for (const k of [1.5, 2]) { g.beginPath(); g.arc(0, 0, r * k, -1, 0.35); g.stroke(); }
    }
    g.restore();
  }

  // Papelitos con los colores del equipo; dependen solo del tiempo desde el gol.
  function confeti(e, alto) {
    const tonos = [...equipos[e.gol.lado].colores, '#e4ff3a', '#ffffff'];
    const t = e.desdeGol;
    g.globalAlpha = Math.max(0, Math.min(1, 3 - t));
    for (let n = 0; n < 60; n++) {
      const [r1, r2, r3] = [(n * 0.618) % 1, (n * 0.377) % 1, (n * 0.171) % 1];
      const y = ((t * (0.35 + r2 * 0.35) - r3 * 0.8) * alto);
      if (y < 0) continue;
      g.save();
      g.translate(r1 * ancho + Math.sin(t * 3 + n) * 8, y);
      g.rotate(t * 4 + n);
      g.fillStyle = tonos[n % tonos.length];
      g.fillRect(-3, -1.6, 6, 3.2);
      g.restore();
    }
    g.globalAlpha = 1;
  }

  function cartelito(aviso, alto) {
    const tamano = Math.max(13, Math.min(20, ancho * 0.036));
    g.font = `800 ${tamano}px ${fuente}`;
    const dentro = g.measureText(aviso.texto).width;
    const punto = aviso.lado || aviso.tarjeta ? tamano * 0.9 : 0; // el color del equipo, si el aviso es de uno
    const [w, h] = [dentro + tamano * 1.7 + punto, tamano * 1.9];
    const [x, y] = [(ancho - w) / 2, aviso.abajo ? alto - h - 8 : 8];
    g.fillStyle = 'rgba(8,20,14,.85)';
    g.beginPath(); g.moveTo(x + h / 2, y); g.arcTo(x + w, y, x + w, y + h, h / 2); g.arcTo(x + w, y + h, x, y + h, h / 2); g.arcTo(x, y + h, x, y, h / 2); g.arcTo(x, y, x + w, y, h / 2); g.fill();
    if (aviso.tarjeta) {
      g.save(); g.translate(x + tamano * 1.1, y + h / 2); g.rotate(0.14);
      g.fillStyle = '#ffd400'; g.fillRect(-tamano * 0.33, -tamano * 0.48, tamano * 0.66, tamano * 0.96);
      g.restore();
    } else if (punto) {
      g.beginPath(); g.arc(x + tamano * 1.1, y + h / 2, tamano * 0.36, 0, 7); g.fillStyle = colores[aviso.lado]; g.fill();
      g.lineWidth = 1.2; g.strokeStyle = '#fff'; g.stroke();
    }
    g.fillStyle = '#fff';
    g.fillText(aviso.texto, x + tamano * 0.9 + punto + dentro / 2, y + h / 2 + 1);
  }

  // Tanda: un punto por gol y un aspa por fallo, cada equipo a su lado.
  function pintarTanda(tanda, alto) {
    const paso = Math.max(15, Math.min(26, ancho * 0.043));
    const h = paso * 1.7;
    g.fillStyle = 'rgba(8,20,14,.85)';
    g.fillRect(0, 0, ancho, h);
    for (const lado of ['a', 'b']) {
      const signo = lado === 'a' ? 1 : -1;
      const x0 = lado === 'a' ? paso : ancho - paso;
      g.beginPath(); g.arc(x0, h / 2, paso * 0.4, 0, 7); g.fillStyle = colores[lado]; g.fill();
      g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke();
      const lista = tanda[lado].slice(-8);
      for (let n = 0; n < Math.max(5, lista.length); n++) {
        const x = x0 + signo * paso * (n + 1.5);
        const r = paso * 0.27;
        g.lineWidth = 2;
        if (lista[n] === false) {
          g.strokeStyle = '#ff7b7b';
          g.beginPath(); g.moveTo(x - r, h / 2 - r); g.lineTo(x + r, h / 2 + r); g.moveTo(x + r, h / 2 - r); g.lineTo(x - r, h / 2 + r); g.stroke();
        } else {
          g.beginPath(); g.arc(x, h / 2, r, 0, 7);
          g.fillStyle = '#4fe08f'; g.strokeStyle = 'rgba(255,255,255,.45)';
          if (lista[n]) g.fill(); else g.stroke();
        }
      }
    }
    if (tanda.texto) rotulo(tanda.texto, ancho / 2, alto - paso * 1.4, Math.min(40, ancho * 0.075), tanda.texto === '¡GOL!' ? '#e4ff3a' : '#fff');
  }
  return { pintar, rotular, colores };
}
