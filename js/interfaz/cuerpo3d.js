// Las piezas del cuerpo de los muñecos del 3D y sus telas. Cada pieza tiene su articulación en el origen y mide lo que
// mediría en alguien de 1,80 m. La cara es la misma para todos a propósito: nadie representa a una persona real.
// El peinado y la barba cambian (aspecto3d.js).
import { BufferAttribute, BufferGeometry, CanvasTexture, RepeatWrapping, SRGBColorSpace, SphereGeometry } from '../terceros/three.js';

const suave = (v) => { const q = Math.max(0, Math.min(1, v)); return q * q * (3 - 2 * q); };

// Tubo de anillos ovalados: [[altura, radio en x, radio en z, desplazamiento en z], ...]
export function tubo(anillos, lados = 14) {
  const [p, uv, idx] = [[], [], []];
  const filas = [[anillos[0][0], 0.001, 0.001, anillos[0][3] ?? 0], ...anillos, [anillos.at(-1)[0], 0.001, 0.001, anillos.at(-1)[3] ?? 0]];
  const [y0, y1] = [anillos[0][0], anillos.at(-1)[0]];
  filas.forEach(([y, rx, rz, dz = 0]) => {
    for (let k = 0; k <= lados; k++) {
      const a = (k / lados) * Math.PI * 2;
      p.push(Math.sin(a) * rx, y, Math.cos(a) * rz + dz);
      uv.push(k / lados, (y - y0) / (y1 - y0 || 1));
    }
  });
  const sube = y1 > y0;
  for (let f = 0; f < filas.length - 1; f++) for (let k = 0; k < lados; k++) {
    const [i, j] = [f * (lados + 1) + k, (f + 1) * (lados + 1) + k];
    idx.push(...(sube ? [i, i + 1, j, j, i + 1, j + 1] : [i, j, i + 1, j, j + 1, i + 1]));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // La costura del tubo, sin raya: misma normal en el primer y el último lado.
  const n = g.attributes.normal;
  for (let f = 0; f < filas.length; f++) {
    const [i, j] = [f * (lados + 1), f * (lados + 1) + lados];
    const [x, y, z] = [n.getX(i) + n.getX(j), n.getY(i) + n.getY(j), n.getZ(i) + n.getZ(j)];
    const d = Math.hypot(x, y, z) || 1;
    n.setXYZ(i, x / d, y / d, z / d); n.setXYZ(j, x / d, y / d, z / d);
  }
  return g;
}
function juntar(...geometrias) {
  const [p, n, uv, idx] = [[], [], [], []];
  for (const g of geometrias) {
    const base = p.length / 3;
    p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array);
    idx.push(...[...g.index.array].map((i) => i + base));
    g.dispose();
  }
  const r = new BufferGeometry();
  for (const [k, v, t] of [['position', p, 3], ['normal', n, 3], ['uv', uv, 2]]) r.setAttribute(k, new BufferAttribute(new Float32Array(v), t));
  r.setIndex(idx);
  return r;
}
const bola = (rx, ry, rz, x, y, z) => new SphereGeometry(1, 7, 5).scale(rx, ry, rz).translate(x, y, z);
const lisa = (g) => { g.attributes.uv.array.fill(0.75); return g; }; // sin rasgos de la cara

const TORSO = [[-0.1, 0.198, 0.147], [0, 0.184, 0.132], [0.13, 0.176, 0.122], [0.27, 0.19, 0.128, 0.006], [0.4, 0.212, 0.136, 0.008], [0.49, 0.212, 0.122, 0.002], [0.55, 0.168, 0.1, -0.004], [0.59, 0.095, 0.08, -0.004], [0.612, 0.07, 0.07]];
// Punto de la espalda (o del pecho) para pegar el dorsal justo encima de la tela.
export function enTorso(angulo, y, delante) {
  let k = 1;
  while (k < TORSO.length - 1 && TORSO[k][0] < y) k++;
  const [a, b] = [TORSO[k - 1], TORSO[k]];
  const u = (y - a[0]) / (b[0] - a[0]);
  const [rx, rz, dz] = [1, 2, 3].map((n) => (a[n] ?? 0) + ((b[n] ?? 0) - (a[n] ?? 0)) * u);
  const s = delante ? 1 : -1;
  return [s * Math.sin(angulo) * (rx + 0.006), y, s * Math.cos(angulo) * (rz + 0.006) + dz];
}

// Forma de la cabeza; "crece" separa cada punto de la piel (así se hace la barba).
function craneo(g, crece = () => 1) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = crece(x, y, z);
    const baja = suave(-y / 0.9); // mandíbula más estrecha, mentón hacia delante
    x *= 1 - 0.3 * baja; z = z * (1 - 0.18 * baja) + 0.1 * baja;
    if (z > 0) z *= 0.95;
    p.setXYZ(i, x * 0.106 * k, y * 0.142 * k, z * 0.125 * k);
  }
  g.computeVertexNormals();
  return g;
}
function cabeza() {
  const g = craneo(new SphereGeometry(1, 20, 14));
  return juntar(g, lisa(bola(0.013, 0.026, 0.017, 0, -0.012, 0.12)), lisa(bola(0.014, 0.034, 0.022, 0.106, -0.005, -0.005)), lisa(bola(0.014, 0.034, 0.022, -0.106, -0.005, -0.005))).translate(0, 0.815, 0.012);
}
// Mandíbula, mentón y patillas, con la boca libre.
const barba = () => craneo(new SphereGeometry(1, 32, 24), (x, y, z) => {
  const zona = suave((-0.16 - y - 0.35 * Math.max(0, z - 0.55)) / 0.12) * suave((z + 0.12) / 0.2);
  const boca = suave((0.34 - Math.abs(x)) / 0.1) * suave((0.13 - Math.abs(y + 0.5)) / 0.06) * (z > 0 ? 1 : 0);
  return 0.9 + 0.15 * zona * (1 - boca);
}).translate(0, 0.815, 0.012);
const PELO = {
  corto: {}, rapado: { grosor: 1.03, rizo: 0 }, rizado: { grosor: 1.27, rizo: 0.1 }, largo: { grosor: 1.09, largo: true }, cresta: { grosor: 1.03, rizo: 0, cresta: 0.24 }, mono: { grosor: 1.05, mono: true },
};
function pelo(estilo) {
  const { grosor = 1.065, rizo = 0.03, largo, cresta = 0, mono } = PELO[estilo];
  const g = new SphereGeometry(1, 26, 18);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const cara = suave((z + 0.02) / 0.22) * suave((0.6 - y) / 0.14); // la cara y las orejas, despejadas
    const nuca = largo ? 0 : suave((-0.32 - y) / 0.2);
    const tapa = Math.max(cara, nuca);
    const k = grosor - (grosor - 0.865) * tapa + (1 - tapa) * (rizo * Math.sin(x * 21) * Math.sin(z * 17 + y * 9) + cresta * suave((0.3 - Math.abs(x)) / 0.16) * suave((y - 0.1) / 0.4));
    // La melena cae por detrás hasta el cuello.
    const cae = largo ? suave(-y / 0.6) * suave((0.15 - z) / 0.3) : 0;
    p.setXYZ(i, x * 0.106 * k * (1 + 0.12 * cae), y * 0.142 * k * (1 + 0.5 * cae), z * 0.125 * k - 0.012 * cae);
  }
  g.computeVertexNormals();
  return (mono ? juntar(g, bola(0.042, 0.042, 0.042, 0, 0.07, -0.125)) : g).translate(0, 0.822, 0.006);
}
const bota = () => tubo([[-0.085, 0.022, 0.03], [-0.07, 0.036, 0.046], [0, 0.04, 0.05], [0.07, 0.045, 0.036, 0.008], [0.13, 0.044, 0.028, 0.014], [0.175, 0.03, 0.02, 0.018], [0.19, 0.012, 0.012, 0.02]], 10).rotateX(Math.PI / 2).translate(0, -0.435, 0);

// nombre: [cuántas por persona, geometría, tela]
export const PIEZAS = {
  pecho: [1, () => tubo(TORSO, 20), 'camiseta'],
  ribete: [1, () => tubo([[0.574, 0.138, 0.095, -0.004], [0.594, 0.1, 0.086, -0.003], [0.618, 0.074, 0.074]], 14), 'lisa'],
  cuello: [1, () => tubo([[0.57, 0.062, 0.064], [0.64, 0.054, 0.058, 0.004], [0.73, 0.052, 0.058, 0.008]], 10), 'piel'],
  cabeza: [1, cabeza, 'cara'],
  cadera: [1, () => tubo([[-0.15, 0.13, 0.11], [-0.09, 0.176, 0.126], [0, 0.168, 0.116], [0.06, 0.155, 0.105]], 16), 'pantalon'],
  pernera: [2, () => tubo([[0, 0.05, 0.06], [-0.05, 0.088, 0.098], [-0.16, 0.112, 0.12], [-0.27, 0.12, 0.128]], 14), 'pantalon'],
  bajo: [2, () => tubo([[-0.25, 0.1195, 0.1275], [-0.272, 0.1215, 0.1295]], 14), 'lisa'],
  muslo: [2, () => tubo([[-0.1, 0.08, 0.088], [-0.24, 0.074, 0.084, 0.004], [-0.36, 0.058, 0.066, 0.004], [-0.43, 0.051, 0.058, 0.004], [-0.48, 0.05, 0.054], [-0.52, 0.046, 0.05]], 12), 'piel'],
  media: [2, () => tubo([[-0.045, 0.053, 0.056], [-0.12, 0.058, 0.066, -0.01], [-0.19, 0.056, 0.064, -0.014], [-0.29, 0.043, 0.049, -0.006], [-0.37, 0.035, 0.041], [-0.42, 0.036, 0.046]], 12), 'media'],
  vuelta: [2, () => tubo([[-0.04, 0.056, 0.059], [-0.085, 0.0585, 0.063, -0.005]], 12), 'lisa'],
  bota: [2, bota, 'lisa'],
  suela: [2, () => bota().translate(0, 0.435, 0).scale(1.06, 0.34, 1.03).translate(0, -0.468, 0), 'lisa'],
  manga: [2, () => tubo([[0.06, 0.035, 0.045], [0.035, 0.066, 0.074], [-0.03, 0.074, 0.08], [-0.11, 0.068, 0.073], [-0.185, 0.068, 0.072]], 12), 'camiseta'],
  puno: [2, () => tubo([[-0.168, 0.0685, 0.0725], [-0.188, 0.0695, 0.0735]], 12), 'lisa'],
  biceps: [2, () => tubo([[-0.12, 0.046, 0.05], [-0.2, 0.043, 0.046], [-0.27, 0.036, 0.038]], 10), 'piel'],
  brazo: [2, () => tubo([[0.02, 0.036, 0.038], [-0.06, 0.041, 0.043], [-0.15, 0.034, 0.036], [-0.25, 0.023, 0.027]], 10), 'piel'],
  mano: [2, () => juntar(bola(0.021, 0.052, 0.036, 0, -0.29, 0), bola(0.013, 0.03, 0.013, 0, -0.275, 0.038), bola(0.017, 0.036, 0.03, 0, -0.335, 0.004)), 'piel'],
};

// Lo que no lleva todo el mundo: solo se dibuja en quien lo tiene. nombre: geometría
export const PELUQUERIA = { ...Object.fromEntries(Object.keys(PELO).map((x) => [x, () => pelo(x)])), barba };

function lienzo(w, h, pintar) {
  const c = document.createElement('canvas');
  [c.width, c.height] = [w, h];
  pintar(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
// Arrugas y sombras de la tela, en gris: el color lo pone cada jugador.
const tela = (pliegues, fuerza) => lienzo(256, 256, (g, w, h) => {
  g.fillStyle = '#f4f4f4';
  g.fillRect(0, 0, w, h);
  g.lineCap = 'round';
  g.filter = 'blur(3px)';
  for (let i = 0; i < pliegues; i++) {
    const [x, y, l] = [((i * 0.618) % 1) * w, ((i * 0.377) % 1) * h, 30 + ((i * 47) % 60)];
    for (const [dx, tono] of [[0, `rgba(0,0,0,${fuerza})`], [6, `rgba(255,255,255,${fuerza * 1.6})`]]) {
      g.strokeStyle = tono; g.lineWidth = 5;
      g.beginPath(); g.moveTo(x + dx, y); g.quadraticCurveTo(x + dx + 14, y + l / 2, x + dx + (i % 2 ? 22 : -16), y + l); g.stroke();
    }
  }
  g.filter = 'none';
});
export function telas() {
  return {
    camiseta: tela(26, 0.13),
    pantalon: tela(18, 0.15),
    media: lienzo(64, 128, (g, w, h) => { g.fillStyle = '#f6f6f6'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.07)'; for (let y = 0; y < h; y += 5) g.fillRect(0, y, w, 2); }),
    piel: lienzo(64, 64, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); const r = g.createLinearGradient(0, 0, w, 0); r.addColorStop(0, 'rgba(120,40,20,.1)'); r.addColorStop(0.25, 'rgba(120,40,20,0)'); r.addColorStop(0.75, 'rgba(60,20,10,.16)'); r.addColorStop(1, 'rgba(120,40,20,.1)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }),
    // Cara sencilla, igual para todos: cejas, ojos y boca. El centro de la cara cae en un cuarto del ancho.
    cara: lienzo(512, 256, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      const cx = w / 4;
      for (const s of [-1, 1]) {
        const x = cx + s * 27;
        g.fillStyle = 'rgba(90,30,15,.22)'; g.beginPath(); g.ellipse(x, 122, 16, 11, 0, 0, 7); g.fill();
        g.fillStyle = '#f7f3ee'; g.beginPath(); g.ellipse(x, 123, 10, 6, 0, 0, 7); g.fill();
        g.fillStyle = '#2a1d16'; g.beginPath(); g.arc(x, 123, 5, 0, 7); g.fill();
        g.strokeStyle = '#33231b'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - s * 11, 109); g.lineTo(x + s * 13, 107); g.stroke();
      }
      g.strokeStyle = 'rgba(120,45,35,.75)'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx - 16, 171); g.quadraticCurveTo(cx, 176, cx + 16, 171); g.stroke();
      g.fillStyle = 'rgba(40,25,20,.1)'; g.beginPath(); g.ellipse(cx, 178, 46, 26, 0, 0, 7); g.fill();
    }),
    pelo: lienzo(128, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,.2)' : 'rgba(255,255,255,.3)'; g.fillRect((i * 37) % w, (i * 53) % h, 1.5, 14); } }),
    lisa: null,
  };
}
