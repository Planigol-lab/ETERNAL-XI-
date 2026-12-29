// El estadio del visor 3D: césped, porterías con red, vallas, gradas con público y focos. Todo se dibuja aquí, sin archivos.
// Centro del campo en (0, 0): X a lo largo, Z a lo ancho (la cámara está en Z positiva), Y hacia arriba.
import { ANCHO, LARGO } from '../directo/index.js';
import { crearAzar } from '../motor/index.js';
import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CylinderGeometry, DoubleSide, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace } from '../terceros/three.js';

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

// Público: filas de personas con los colores de los dos equipos y ropa de calle.
function pintarPublico(colores, semilla) {
  return (g, w, h) => {
    const azar = crearAzar(semilla);
    g.fillStyle = '#10161c';
    g.fillRect(0, 0, w, h);
    const [filas, sitios] = [14, 32];
    const [dx, dy] = [w / sitios, h / filas];
    for (let f = 0; f < filas; f++) {
      g.fillStyle = 'rgba(255,255,255,.07)';
      g.fillRect(0, f * dy, w, 2);
      for (let s = 0; s < sitios; s++) {
        if (azar() < 0.07) continue;
        const x = (s + 0.5 + (azar() - 0.5) * 0.35) * dx;
        const y = (f + 0.42 + (azar() - 0.5) * 0.18) * dy;
        const ropa = azar() < 0.62 ? colores[Math.floor(azar() * colores.length)] : ['#39424c', '#707b86', '#c9ced2', '#28323f', '#7a5a48'][Math.floor(azar() * 5)];
        g.globalAlpha = 0.62 + azar() * 0.38;
        g.fillStyle = ropa;
        g.beginPath(); g.ellipse(x, y + dy * 0.42, dx * 0.4, dy * 0.4, 0, 0, 7); g.fill();
        g.fillStyle = '#b98564';
        g.beginPath(); g.arc(x, y, dx * 0.23, 0, 7); g.fill();
        g.fillStyle = '#2b211c';
        g.beginPath(); g.arc(x, y - dx * 0.05, dx * 0.24, Math.PI, 0); g.fill();
        g.globalAlpha = 1;
      }
    }
  };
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
  const cesped = new Mesh(new PlaneGeometry(LARGO + 2 * FUERA, ANCHO + 2 * FUERA).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map: lienzo(2048, Math.round((2048 * (ANCHO + 2 * FUERA)) / (LARGO + 2 * FUERA)), pintarCesped) }));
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

  // Gradas: fondo de enfrente y los dos goles, en dos pisos. La del lado de la cámara no se dibuja.
  const publico = (colores, n) => new MeshBasicMaterial({ map: lienzo(1024, 616, pintarPublico(colores, `grada${n}`), [1, 1]), color: '#a9b4b8', side: DoubleSide });
  const mezcla = publico([...a.colores, ...b.colores], 0);
  const deA = publico(a.colores, 1);
  const deB = publico(b.colores, 2);
  const muro = new MeshLambertMaterial({ color: '#26343a', side: DoubleSide });
  const [GX, GZ] = [VX + 2.5, VZ + 2.5];
  for (const [p0, p1, hacia, m] of [[[-GX, -GZ], [GX, -GZ], [0, -1], mezcla], [[-GX, GZ + 14], [-GX, -GZ], [-1, 0], deA], [[GX, -GZ], [GX, GZ + 14], [1, 0], deB]]) {
    const largo = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const pared = (f, y0, y1) => grada(p0, p1, hacia, 0.01, y0, y1, muro).translateX(hacia[0] * f).translateZ(hacia[1] * f);
    escenario.add(pared(0, 0, 1.6), grada(p0, p1, hacia, 17, 1.6, 10, m), pared(17, 10, 13), grada(p0, p1, hacia, 17, 1.6, 10, m).translateX(hacia[0] * 15).translateZ(hacia[1] * 15).translateY(11.4));
    // Cubierta con una línea de focos en el borde.
    const techo = new Mesh(new BoxGeometry(hacia[0] ? 22 : largo + 30, 0.8, hacia[0] ? largo + 30 : 22), new MeshLambertMaterial({ color: '#1a252b' }));
    const [cx, cz] = [(p0[0] + p1[0]) / 2 + hacia[0] * 27, (p0[1] + p1[1]) / 2 + hacia[1] * 27];
    techo.position.set(cx, 27, cz);
    const luces = new Mesh(new BoxGeometry(hacia[0] ? 0.3 : largo, 0.7, hacia[0] ? largo : 0.3), new MeshBasicMaterial({ color: '#f4fbff' }));
    luces.position.set(cx - hacia[0] * 11, 26.4, cz - hacia[1] * 11);
    escenario.add(techo, luces);
  }
}
