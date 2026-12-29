// El estadio del visor 3D: césped, porterías con red, vallas, gradas con público y focos. Todo se dibuja aquí, sin archivos.
// Centro del campo en (0, 0): X a lo largo, Z a lo ancho (la cámara está en Z positiva), Y hacia arriba.
import { ANCHO, LARGO } from '../directo/index.js';
import { crearAzar } from '../motor/index.js';
import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CylinderGeometry, DoubleSide, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace } from '../terceros/three.js';

const [L2, A2] = [LARGO / 2, ANCHO / 2];
export const ALTO_PORTERIA = 3.3; // algo más alta que la real, como los muñecos

function lienzo(ancho, alto, pintar, repetir) {
  const c = document.createElement('canvas');
  [c.width, c.height] = [ancho, alto];
  pintar(c.getContext('2d'), ancho, alto);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  if (repetir) { t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(...repetir); }
  return t;
}

const FUERA = 9; // metros de césped alrededor del campo
function pintarCesped(g, w, h) {
  const k = w / (LARGO + 2 * FUERA);
  const X = (x) => (x + FUERA) * k;
  const azar = crearAzar('cesped');
  g.fillStyle = '#2c7a3f';
  g.fillRect(0, 0, w, h);
  for (let i = -2; i < 20; i++) {
    g.fillStyle = i % 2 ? '#2f8545' : '#3a9650';
    g.fillRect(X((i * LARGO) / 18), 0, (LARGO / 18) * k + 1, h);
  }
  // Los focos iluminan más el centro.
  const luz = g.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, w * 0.62);
  luz.addColorStop(0, 'rgba(255,255,220,.1)'); luz.addColorStop(0.6, 'rgba(255,255,220,0)'); luz.addColorStop(1, 'rgba(0,20,15,.32)');
  g.fillStyle = luz;
  g.fillRect(0, 0, w, h);
  for (const [x, y, rx, ry] of [[0.045, 0.5, 0.02, 0.05], [0.955, 0.5, 0.02, 0.05], [0.5, 0.5, 0.03, 0.03]]) { // zonas gastadas
    const m = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    m.addColorStop(0, 'rgba(120,110,60,.3)'); m.addColorStop(1, 'rgba(120,110,60,0)');
    g.save(); g.translate(x * w, y * h); g.scale(rx * w * 1.6, ry * h * 1.6); g.fillStyle = m; g.fillRect(-1, -1, 2, 2); g.restore();
  }
  for (let i = 0; i < 26000; i++) { // brizna a brizna, para que no parezca plástico
    g.fillStyle = azar() < 0.5 ? 'rgba(255,255,220,.05)' : 'rgba(0,30,10,.08)';
    g.fillRect(azar() * w, azar() * h, 2, 3 + azar() * 3);
  }
  g.strokeStyle = g.fillStyle = 'rgba(255,255,255,.92)';
  g.lineWidth = 0.2 * k;
  const caja = (x, y, dx, dy) => g.strokeRect(X(x), X(y), dx * k, dy * k);
  const arco = (x, y, r, a = 0, b = Math.PI * 2) => { g.beginPath(); g.arc(X(x), X(y), r * k, a, b); g.stroke(); };
  const punto = (x, y) => { g.beginPath(); g.arc(X(x), X(y), 0.3 * k, 0, 7); g.fill(); };
  caja(0, 0, LARGO, ANCHO);
  caja(L2, 0, 0, ANCHO);
  arco(L2, A2, 9.15);
  punto(L2, A2);
  const corte = Math.acos(5.5 / 9.15);
  for (const [x, s, giro] of [[0, 1, 0], [LARGO, -1, Math.PI]]) {
    caja(x, A2 - 20.16, 16.5 * s, 40.32);
    caja(x, A2 - 9.16, 5.5 * s, 18.32);
    punto(x + 11 * s, A2);
    arco(x + 11 * s, A2, 9.15, giro - corte, giro + corte);
    for (const y of [0, ANCHO]) { const a = Math.atan2(y ? -1 : 1, s) - Math.PI / 4; arco(x, y, 1, a, a + Math.PI / 2); }
  }
}

// Filas de asientos, vistas desde el campo.
const pintarAsientos = (color) => (g, w, h) => {
  g.fillStyle = '#161d22';
  g.fillRect(0, 0, w, h);
  for (let f = 0; f < FILAS; f++) for (let s = 0; s < 32; s++) {
    if (s % 32 < 2) { g.fillStyle = f % 2 ? '#59636a' : '#4a5359'; g.fillRect((s * w) / 32, (f * h) / FILAS, w / 32 + 1, h / FILAS); continue; } // escaleras
    g.fillStyle = color; g.globalAlpha = 0.42;
    g.fillRect(((s + 0.12) * w) / 32, ((f + 0.25) * h) / FILAS, (w / 32) * 0.76, (h / FILAS) * 0.6);
    g.globalAlpha = 1;
  }
};

// Público: 24 personas dibujadas (8 de cada equipo y 8 de calle) que se reparten por miles de asientos.
const FILAS = 16;
const ASIENTO = 0.86;
function hojaPublico(a, b) {
  return lienzo(1024, 768, (g) => {
    const azar = crearAzar('publico');
    const CALLE = ['#39424c', '#707b86', '#c9ced2', '#28323f', '#7a5a48', '#8a2f2f', '#2f4a7a', '#e2e4e0'];
    const [w, h] = [128, 256];
    for (let n = 0; n < 24; n++) {
      const equipo = n < 8 ? a : n < 16 ? b : null;
      const ropa = equipo ? equipo.colores[n % Math.min(2, equipo.colores.length)] : CALLE[n % 8];
      const [x, y] = [(n % 8) * w + w / 2, Math.floor(n / 8) * h];
      const piel = ['#c98f68', '#b07a55', '#e0ab86', '#8a5a3c'][n % 4];
      const alza = n % 8 === 2 || n % 8 === 5;
      g.lineCap = 'round';
      const brazo = (x1, y1, x2, y2) => { g.strokeStyle = ropa; g.lineWidth = 19; g.beginPath(); g.moveTo(x1, y1); g.lineTo((x1 + x2) / 2, (y1 + y2) / 2); g.stroke(); g.strokeStyle = piel; g.lineWidth = 14; g.beginPath(); g.moveTo((x1 + x2) / 2, (y1 + y2) / 2); g.lineTo(x2, y2); g.stroke(); };
      for (const s of [-1, 1]) if (alza) brazo(x + s * 30, y + 118, x + s * 44, y + 26); else brazo(x + s * 34, y + 120, x + s * 26, y + 196);
      g.fillStyle = ropa;
      g.beginPath(); g.moveTo(x - 38, y + 256); g.lineTo(x - 40, y + 126); g.quadraticCurveTo(x - 34, y + 100, x, y + 98); g.quadraticCurveTo(x + 34, y + 100, x + 40, y + 126); g.lineTo(x + 38, y + 256); g.fill();
      const sombra = g.createLinearGradient(x - 40, 0, x + 40, 0);
      sombra.addColorStop(0, 'rgba(0,0,0,.35)'); sombra.addColorStop(0.35, 'rgba(255,255,255,.08)'); sombra.addColorStop(1, 'rgba(0,0,0,.4)');
      g.fillStyle = sombra; g.fillRect(x - 40, y + 98, 80, 158);
      if (equipo && n % 3 === 0) { g.fillStyle = equipo.colores.at(-1); g.fillRect(x - 24, y + 98, 48, 16); g.fillRect(x + 6, y + 98, 15, 70); } // bufanda
      g.fillStyle = piel; g.fillRect(x - 9, y + 84, 18, 20);
      g.beginPath(); g.ellipse(x, y + 62, 22, 28, 0, 0, 7); g.fill();
      g.fillStyle = ['#2b211c', '#5a3b22', '#15110f', '#8c6a3c'][Math.floor(azar() * 4)];
      g.beginPath(); g.ellipse(x, y + 50, 24, 21, 0, Math.PI, 0); g.fill();
      if (n % 5 === 1) { g.fillStyle = ropa; g.beginPath(); g.ellipse(x, y + 48, 26, 19, 0, Math.PI, 0); g.fill(); g.fillRect(x - 28, y + 45, 56, 6); } // gorra
    }
  });
}
// Sienta a la gente en una grada y va guardando sus rectángulos, todos en una sola malla.
function sentarFila(gente, c0, c1, y, luz, reparto, azar) {
  const largo = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]);
  const [ux, uz] = [(c1[0] - c0[0]) / largo, (c1[1] - c0[1]) / largo];
  for (let d = ASIENTO / 2; d < largo; d += ASIENTO) {
    if ((largo > 40 && d % (32 * ASIENTO) < 2 * ASIENTO) || azar() < 0.08) continue; // escaleras y sitios vacíos
    const [x, z] = [c0[0] + ux * d, c0[1] + uz * d];
    const n = (azar() < reparto[0] ? 0 : azar() < reparto[1] ? 8 : 16) + Math.floor(azar() * 8);
    const [w, h] = [0.52, 1.75 + azar() * 0.25];
    const [u, v] = [(n % 8) / 8, 1 - Math.floor(n / 8) / 3];
    const base = gente.p.length / 3;
    gente.p.push(x - ux * w, y + h, z - uz * w, x + ux * w, y + h, z + uz * w, x - ux * w, y - 0.1, z - uz * w, x + ux * w, y - 0.1, z + uz * w);
    gente.uv.push(u + 0.004, v - 0.002, u + 0.121, v - 0.002, u + 0.004, v - 0.331, u + 0.121, v - 0.331);
    const t = 0.5 + 0.4 * luz + azar() * 0.12; // más luz cerca del campo
    for (let c = 0; c < 4; c++) gente.c.push(t, t, t * 1.03);
    gente.i.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }
}
function sentar(gente, p0, p1, [ox, oz], fondo, y0, y1, reparto, azar) {
  for (let f = 0; f < FILAS; f++) {
    const k = (f + 0.35) / FILAS;
    const mueve = (p) => [p[0] + ox * fondo * k, p[1] + oz * fondo * k];
    sentarFila(gente, mueve(p0), mueve(p1), y0 + (y1 - y0) * k, 1 - k, reparto, azar);
  }
}

// Grada inclinada: p0-p1 es el borde de abajo y (ox, oz) hacia dónde crece.
function grada(p0, p1, [ox, oz], fondo, y0, y1, material, metros = 32) {
  const largo = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const g = new BufferGeometry();
  const e = [[p0, 0, y0], [p1, 0, y0], [p0, fondo, y1], [p1, fondo, y1]];
  g.setAttribute('position', new BufferAttribute(new Float32Array(e.flatMap(([p, f, y]) => [p[0] + ox * f, y, p[1] + oz * f])), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, largo / metros, 0, 0, 1, largo / metros, 1]), 2));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  return new Mesh(g, material);
}

export function crearEstadio(escenario, { a, b }) {
  const cesped = new Mesh(new PlaneGeometry(LARGO + 2 * FUERA, ANCHO + 2 * FUERA).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map: lienzo(3072, Math.round((3072 * (ANCHO + 2 * FUERA)) / (LARGO + 2 * FUERA)), pintarCesped) }));
  cesped.receiveShadow = true;
  escenario.add(cesped);
  const suelo = new Mesh(new PlaneGeometry(320, 260).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: '#1c2a26' }));
  suelo.position.y = -0.06;
  escenario.add(suelo);

  // Porterías
  const blanco = new MeshLambertMaterial({ color: '#ffffff', emissive: '#8a8f94' });
  const red = lienzo(64, 64, (g) => { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 9; g.strokeRect(0, 0, 64, 64); }, [1, 1]);
  const tejido = new MeshBasicMaterial({ map: red, transparent: true, side: DoubleSide, depthWrite: false, opacity: 0.75 });
  for (const s of [-1, 1]) {
    const x = s * L2;
    const palo = (alto, dx, dy, dz, tumbado) => { const m = new Mesh(new CylinderGeometry(0.11, 0.11, alto, 10), blanco); if (tumbado) m.rotation.x = Math.PI / 2; m.position.set(dx, dy, dz); escenario.add(m); };
    for (const z of [-3.66, 3.66]) palo(ALTO_PORTERIA, x, ALTO_PORTERIA / 2, z);
    palo(7.54, x, ALTO_PORTERIA, 0, true);
    const [f1, f2] = [1.1 * s, 2.7 * s]; // la red cae hacia atrás
    const pano = (puntos, u, v) => {
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(puntos.flat()), 3));
      g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, u, 0, 0, v, u, v]), 2));
      g.setIndex([0, 1, 2, 2, 1, 3]);
      const m = new Mesh(g, tejido);
      m.renderOrder = 3;
      escenario.add(m);
    };
    const [H, W] = [ALTO_PORTERIA, 3.66];
    pano([[x + f1, H, -W], [x + f1, H, W], [x + f2, 0, -W], [x + f2, 0, W]], 18, 9);
    pano([[x, H, -W], [x, H, W], [x + f1, H, -W], [x + f1, H, W]], 18, 3);
    for (const z of [-W, W]) pano([[x, H, z], [x + f1, H, z], [x, 0, z], [x + f2, 0, z]], 5, 8);
  }

  // Banderines
  const tela = new MeshLambertMaterial({ color: '#e4ff3a', emissive: '#4c5510', side: DoubleSide });
  for (const x of [-L2, L2]) for (const z of [-A2, A2]) {
    const m = new Mesh(new CylinderGeometry(0.04, 0.04, 2, 6), blanco);
    m.position.set(x, 1, z);
    const t = new Mesh(new PlaneGeometry(0.8, 0.5), tela);
    t.position.set(x + 0.42, 1.72, z);
    escenario.add(m, t);
  }

  // Vallas luminosas con el nombre del juego y de los equipos.
  const textos = ['ETERNAL XI', a.nombre, 'ETERNAL XI', b.nombre];
  const valla = lienzo(2048, 64, (g, w, h) => {
    g.fillStyle = '#0a1712';
    g.fillRect(0, 0, w, h);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    textos.forEach((t, i) => {
      const x = (i * w) / 4;
      if (i % 2) { g.fillStyle = (i === 1 ? a : b).colores[0]; g.globalAlpha = 0.55; g.fillRect(x, 0, w / 4, h); g.globalAlpha = 1; }
      g.font = `800 40px ${getComputedStyle(document.body).fontFamily}`;
      g.fillStyle = i % 2 ? '#ffffff' : '#7dffa8';
      g.fillText(t, x + w / 8, h / 2 + 3, w / 4 - 40);
    });
  });
  const poner = (largo, x, z, giro) => {
    const t = valla.clone();
    t.wrapS = RepeatWrapping;
    t.repeat.set(largo / 52, 1);
    const m = new Mesh(new PlaneGeometry(largo, 1.5), new MeshBasicMaterial({ map: t }));
    m.position.set(x, 0.75, z);
    m.rotation.y = giro;
    escenario.add(m);
  };
  const [VX, VZ] = [L2 + 6.5, A2 + 5];
  poner(2 * VX, 0, -VZ, 0);
  poner(2 * VZ, -VX, 0, Math.PI / 2);
  poner(2 * VZ, VX, 0, -Math.PI / 2);

  // Banquillos, delante de la valla de enfrente.
  for (const [x, e] of [[-14, a], [14, b]]) {
    const techo = new Mesh(new BoxGeometry(11, 0.14, 2.6), new MeshLambertMaterial({ color: e.colores[0], emissive: '#101418' }));
    techo.position.set(x, 2.9, -A2 - 3.4); techo.rotation.x = 0.14;
    const fondo = new Mesh(new BoxGeometry(11, 2.8, 0.12), new MeshLambertMaterial({ color: '#28343b' }));
    fondo.position.set(x, 1.4, -A2 - 4.5);
    const banco = new Mesh(new BoxGeometry(10.4, 0.5, 0.8), new MeshLambertMaterial({ color: '#12181c' }));
    banco.position.set(x, 0.55, -A2 - 3.9);
    for (const m of [techo, fondo, banco]) { m.castShadow = true; escenario.add(m); }
  }

  // Gradas: el fondo de enfrente, los dos goles y las esquinas, en dos pisos. La del lado de la cámara no se dibuja.
  const asientos = new MeshBasicMaterial({ map: lienzo(1024, 512, pintarAsientos(a.colores[0]), [1, 1]), side: DoubleSide });
  const muro = new MeshLambertMaterial({ color: '#33434b', side: DoubleSide });
  const [GX, GZ] = [VX + 2.5, VZ + 2.5];
  const gente = { p: [], uv: [], c: [], i: [] };
  const azar = crearAzar('asientos');
  const FONDO = 17;
  const pisos = [[0, 1.6, 10], [15, 13, 21.4]]; // [retranqueo, altura abajo, altura arriba]
  const brillo = new MeshBasicMaterial({ map: resplandor(), blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false });
  const lados = [[[-GX, -GZ], [GX, -GZ], [0, -1], [0.4, 0.5]], [[-GX, GZ + 14], [-GX, -GZ], [-1, 0], [0.75, 0.1]], [[GX, -GZ], [GX, GZ + 14], [1, 0], [0.08, 0.78]]];
  for (const [p0, p1, hacia, reparto] of lados) {
    const mueve = (p, f) => [p[0] + hacia[0] * f, p[1] + hacia[1] * f];
    const pared = (f, y0, y1) => grada(mueve(p0, f), mueve(p1, f), hacia, 0.01, y0, y1, muro);
    escenario.add(pared(0, 0, 1.6), pared(FONDO, 10, 13));
    for (const [f, y0, y1] of pisos) {
      escenario.add(grada(mueve(p0, f), mueve(p1, f), hacia, FONDO, y0, y1, asientos, 32 * ASIENTO));
      sentar(gente, mueve(p0, f), mueve(p1, f), hacia, FONDO, y0, y1, reparto, azar);
    }
    // Cubierta
    const largo = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const techo = new Mesh(new BoxGeometry(hacia[0] ? 24 : largo + 40, 0.8, hacia[0] ? largo + 40 : 24), new MeshLambertMaterial({ color: '#1a252b' }));
    const [cx, cz] = [(p0[0] + p1[0]) / 2 + hacia[0] * 28, (p0[1] + p1[1]) / 2 + hacia[1] * 28];
    techo.position.set(cx, 29, cz);
    escenario.add(techo);
    // Focos en el borde de la cubierta, con su resplandor.
    const lampara = new MeshBasicMaterial({ color: '#ffffff' });
    for (let d = 8; d < largo; d += 14) {
      const u = d / largo - 0.5;
      const [lx, lz] = [cx - hacia[0] * 12.2 + (hacia[0] ? 0 : u * largo), cz - hacia[1] * 12.2 + (hacia[0] ? u * largo : 0)];
      const l = new Mesh(new BoxGeometry(hacia[0] ? 0.4 : 5, 1.1, hacia[0] ? 5 : 0.4), lampara);
      l.position.set(lx, 28.2, lz);
      const halo = new Mesh(new PlaneGeometry(17, 13), brillo);
      halo.position.set(lx - hacia[0] * 0.6, 28.2, lz - hacia[1] * 0.6);
      halo.rotation.y = hacia[0] ? -hacia[0] * Math.PI / 2 : 0;
      halo.renderOrder = 4;
      escenario.add(l, halo);
    }
  }
  // Esquinas: abanicos que cierran el estadio.
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) {
    const punta = (n, f) => { const g2 = (n / 6) * (Math.PI / 2); return [s * (GX + Math.sin(g2) * f), -GZ - Math.cos(g2) * f]; };
    for (const [f, y0, y1] of pisos) {
      const [q0, q1, q2, q3] = [punta(k, f), punta(k + 1, f), punta(k, f + FONDO), punta(k + 1, f + FONDO)];
      const g2 = new BufferGeometry();
      g2.setAttribute('position', new BufferAttribute(new Float32Array([q0[0], y0, q0[1], q1[0], y0, q1[1], q2[0], y1, q2[1], q3[0], y1, q3[1]]), 3));
      g2.setAttribute('uv', new BufferAttribute(new Float32Array([0.1, 0, 0.3, 0, 0.1, 1, 0.3, 1]), 2));
      g2.setIndex([0, 1, 2, 2, 1, 3]);
      escenario.add(new Mesh(g2, asientos));
      for (let fila = 0; fila < FILAS; fila++) {
        const kf = (fila + 0.35) / FILAS;
        const r = f + FONDO * kf;
        const [c0, c1] = [punta(k, r), punta(k + 1, r)];
        if (Math.hypot(c1[0] - c0[0], c1[1] - c0[1]) < ASIENTO) continue;
        const fila1 = { p: [], uv: [], c: [], i: [] };
        sentarFila(fila1, c0, c1, y0 + (y1 - y0) * kf, 1 - kf, s < 0 ? [0.6, 0.3] : [0.2, 0.7], azar);
        const base = gente.p.length / 3;
        gente.p.push(...fila1.p); gente.uv.push(...fila1.uv); gente.c.push(...fila1.c); gente.i.push(...fila1.i.map((n) => n + base));
      }
    }
    const [w0, w1] = [punta(k, FONDO), punta(k + 1, FONDO)];
    escenario.add(grada(w0, w1, [0, 0], 0, 10, 13, muro));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(gente.p), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(gente.uv), 2));
  g.setAttribute('color', new BufferAttribute(new Float32Array(gente.c), 3));
  g.setIndex(gente.i);
  escenario.add(new Mesh(g, new MeshBasicMaterial({ map: hojaPublico(a, b), vertexColors: true, alphaTest: 0.5, side: DoubleSide })));
}

function resplandor() {
  return lienzo(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(235,245,255,.95)'); r.addColorStop(0.18, 'rgba(200,225,255,.45)'); r.addColorStop(0.5, 'rgba(150,190,240,.12)'); r.addColorStop(1, 'rgba(120,170,230,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  });
}
