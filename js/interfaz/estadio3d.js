// El estadio del visor 3D: césped, porterías con red, vallas, gradas con público y focos. Todo se dibuja aquí, sin archivos.
// Centro del campo en (0, 0): X a lo largo, Z a lo ancho (la cámara está en Z positiva), Y hacia arriba.
import { ANCHO, LARGO } from '../directo/index.js';
import { crearAzar } from '../motor/index.js';
import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace, Vector3 } from '../terceros/three.js';

const [L2, A2] = [LARGO / 2, ANCHO / 2];
export const ALTO_PORTERIA = 3.3; // algo más alta que la real, como los muñecos

export function lienzo(ancho, alto, pintar, repetir) {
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
const pintarCesped = (tiempo) => (g, w, h) => {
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
  if (tiempo === 'nieve') { // una capa fina, a manchas: se tiene que ver el balón y las líneas
    g.fillStyle = 'rgba(232,242,248,.26)';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const [x, y, r] = [azar() * w, azar() * h, 30 + azar() * 120];
      const m = g.createRadialGradient(x, y, 0, x, y, r);
      m.addColorStop(0, 'rgba(240,247,252,.2)'); m.addColorStop(1, 'rgba(240,247,252,0)');
      g.fillStyle = m; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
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
};

// Dónde está más mojado: cuanto más oscuro, más brilla.
function pintarCharcos(g, w, h) {
  const azar = crearAzar('charcos');
  g.fillStyle = '#d0d0d0';
  g.fillRect(0, 0, w, h);
  for (let n = 0; n < 420; n++) {
    const [x, y, r] = [azar() * w, azar() * h, 6 + azar() * 34];
    const m = g.createRadialGradient(x, y, 0, x, y, r);
    const t = azar() < 0.6 ? '45,45,45' : '235,235,235';
    m.addColorStop(0, `rgba(${t},.4)`); m.addColorStop(1, `rgba(${t},0)`);
    g.fillStyle = m; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}

// El brillo tiene tope: visto a ras de suelo, el reflejo de un foco taparía la jugada.
function mojado(datos) {
  const m = new MeshStandardMaterial(datos);
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = 0.2 * (1.0 - exp(-reflectedLight.directSpecular * 5.0));'); };
  return m;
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
    const fase = azar() * 6.28;
    for (let c = 0; c < 4; c++) gente.f.push(fase, Math.floor(n / 8)); // cuándo salta y de quién es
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

// Las luces según la hora. general: [cielo, suelo, fuerza]; foco: [color, fuerza]; sol: de dónde viene; contra: luces que
// recortan las figuras; focos: cuánto brillan los del estadio; publico: cuánta luz le da a la gente.
export const LUCES = {
  noche: { cielo: ['#050b12', '#12303c'], niebla: '#0b1a22', general: ['#dcecff', '#4d7a52', 1.7], foco: ['#fff8ea', 2.3], sol: [-26, 62, 34], sombra: 0.6, contra: 1, focos: 1, publico: 1, cesped: '#ffffff' },
  dia: { cielo: ['#3f8fd6', '#cfe8f7'], niebla: '#b5d6ea', general: ['#f2f8ff', '#7f9a6c', 1.9], foco: ['#fff4dc', 3.1], sol: [-30, 60, 26], sombra: 0.72, contra: 0.35, focos: 0, publico: 1.3, cesped: '#e4e6cc' },
  atardecer: { cielo: ['#4a4d86', '#ff9a4d'], niebla: '#c98a68', general: ['#ffd2b0', '#5f6d4c', 1.85], foco: ['#ffab5e', 3.2], sol: [-62, 34, 16], sombra: 0.7, contra: 0.8, focos: 0.45, publico: 1.08, cesped: '#fff0d8' },
  diaCubierto: { cielo: ['#74818c', '#b9c4cb'], niebla: '#a3afb7', general: ['#e6eef4', '#6d8a6c', 2.3], foco: ['#eef3f7', 1.4], sol: [-20, 66, 24], sombra: 0.35, contra: 0.4, focos: 0.35, publico: 1.05, cesped: '#dfe9e4' },
  nocheCubierto: { cielo: ['#070c12', '#1b2b36'], niebla: '#14222b', general: ['#d3e2f2', '#46684e', 1.6], foco: ['#f2f6ff', 2], sol: [-26, 62, 34], sombra: 0.5, contra: 1.1, focos: 1, publico: 0.9, cesped: '#d8e4e4' },
};
export function crearCielo({ cielo: [arriba, abajo] }) {
  return lienzo(8, 256, (g, w, h) => { const r = g.createLinearGradient(0, 0, 0, h * 0.6); r.addColorStop(0, arriba); r.addColorStop(1, abajo); g.fillStyle = r; g.fillRect(0, 0, w, h); });
}

// Un foco (o el sol) con sombras de verdad y dos luces a contraluz que recortan las figuras.
export function crearLuces(escenario, luces = LUCES.noche) {
  escenario.add(new HemisphereLight(...luces.general));
  const foco = new DirectionalLight(...luces.foco);
  foco.castShadow = true;
  foco.shadow.mapSize.set(1536, 1536);
  Object.assign(foco.shadow.camera, { left: -38, right: 38, top: 30, bottom: -30, near: 10, far: 140 });
  foco.shadow.bias = -0.0008;
  foco.shadow.normalBias = 0.03;
  foco.shadow.intensity = luces.sombra;
  escenario.add(foco, foco.target);
  for (const [x, luz] of [[-60, 1.3], [60, 1.1]]) { const c = new DirectionalLight('#cfe4ff', luz * luces.contra); c.position.set(x, 34, -70); escenario.add(c); }
  return foco;
}

// Lluvia o nieve alrededor de lo que mira la cámara. Cae sola en la tarjeta gráfica: la misma gota vuelve a salir por arriba.
const CAIDA = {
  lluvia: { cuantas: 1500, vel: 21, viento: 2.6, ancho: 0.0011, largo: 1.25, color: '#dcebf5', opacidad: 0.34 },
  nieve: { cuantas: 2200, vel: 2.6, viento: 0.7, ancho: 0.0085, largo: 0, color: '#ffffff', opacidad: 0.95 },
};
export function crearTiempo(escenario, tiempo) {
  const c = CAIDA[tiempo];
  if (!c) return null;
  const azar = crearAzar(tiempo);
  const [p, uv, idx] = [[], [], []];
  for (let n = 0; n < c.cuantas; n++) {
    const [x, y, z] = [azar() * 76, azar() * 26, azar() * 72];
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { p.push(x, y, z); uv.push(u, v); }
    idx.push(n * 4, n * 4 + 1, n * 4 + 2, n * 4 + 2, n * 4 + 1, n * 4 + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  const u = { uTiempo: { value: 0 }, uCentro: { value: new Vector3() } };
  const material = new MeshBasicMaterial({ color: c.color, map: tiempo === 'nieve' ? resplandor() : null, transparent: true, opacity: c.opacidad, depthWrite: false, side: DoubleSide, fog: false });
  const n = (x) => x.toFixed(4);
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = `uniform float uTiempo;\nuniform vec3 uCentro;\n${s.vertexShader}`.replace('#include <begin_vertex>', `
      vec3 caja = vec3(76.0, 26.0, 72.0), q = position;
      float azar = fract(position.x * 7.31);
      q.y -= uTiempo * ${n(c.vel)} * (0.85 + 0.3 * azar);
      q.x += uTiempo * ${n(c.viento)} ${tiempo === 'nieve' ? '+ sin(uTiempo * 1.1 + position.z) * 0.8' : ''};
      vec3 esquina = uCentro - caja * vec3(0.5, 0.0, 0.5);
      q = mod(q - esquina, caja) + esquina;
      float lejos = distance(q, cameraPosition);
      float ancho = lejos * ${n(c.ancho)} * (0.7 + 0.6 * azar);
      vec3 derecha = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
      vec3 arriba = ${tiempo === 'nieve' ? 'vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * ancho' : `normalize(vec3(${n(-c.viento)}, ${n(c.vel)}, 0.0)) * ${n(c.largo)}`};
      vec3 transformed = q + derecha * (uv.x - 0.5) * ancho + arriba * (uv.y - 0.5);`);
  };
  const malla = new Mesh(g, material);
  malla.frustumCulled = false;
  malla.renderOrder = 6;
  escenario.add(malla);
  return { mover(s, x, z, quieto) { malla.visible = !quieto; u.uTiempo.value = s; u.uCentro.value.set(x, 0, z); } };
}

export function crearEstadio(escenario, { a, b, luces = LUCES.noche, tiempo = 'claro' }) {
  // Con lluvia el césped brilla a contraluz y a manchas, como mojado; en seco, mate.
  const telaCesped = tiempo === 'lluvia' ? (mas) => mojado({ ...mas, color: '#c4dcc4', roughness: 1, metalness: 0, roughnessMap: lienzo(512, 512, pintarCharcos) }) : (mas) => new MeshLambertMaterial(mas);
  const cesped = new Mesh(new PlaneGeometry(LARGO + 2 * FUERA, ANCHO + 2 * FUERA).rotateX(-Math.PI / 2), telaCesped({ map: lienzo(3072, Math.round((3072 * (ANCHO + 2 * FUERA)) / (LARGO + 2 * FUERA)), pintarCesped(tiempo)), color: luces.cesped }));
  cesped.receiveShadow = true;
  escenario.add(cesped);
  const suelo = new Mesh(new PlaneGeometry(320, 260).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: tiempo === 'nieve' ? '#8b9a9f' : '#1c2a26' }));
  suelo.position.y = -0.06;
  escenario.add(suelo);

  // Porterías
  const blanco = new MeshLambertMaterial({ color: '#ffffff', emissive: '#8a8f94' });
  const red = lienzo(64, 64, (g) => { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 9; g.strokeRect(0, 0, 64, 64); }, [1, 1]);
  const tejido = new MeshBasicMaterial({ map: red, transparent: true, side: DoubleSide, depthWrite: false, opacity: 0.75 });
  // El fondo de la red, con malla fina para que se hinche donde entra el balón.
  const redes = {};
  function fondoRed(s, [p0, p1, p2, p3], u, v) {
    const [nx, ny] = [24, 10];
    const g = new BufferGeometry();
    const [pos, uv, idx] = [[], [], []];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const [q, r] = [i / nx, j / ny];
      pos.push(...[0, 1, 2].map((k) => (p0[k] * (1 - q) + p1[k] * q) * (1 - r) + (p2[k] * (1 - q) + p3[k] * q) * r));
      uv.push(q * u, r * v);
      if (i < nx && j < ny) { const n = j * (nx + 1) + i; idx.push(n, n + 1, n + nx + 1, n + nx + 1, n + 1, n + nx + 2); }
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    g.setIndex(idx);
    const m = new Mesh(g, tejido);
    m.renderOrder = 3;
    m.frustumCulled = false;
    escenario.add(m);
    redes[s] = { g, base: pos, hinchada: false };
  }
  for (const s of [-1, 1]) {
    const x = s * L2;
    const palo = (alto, dx, dy, dz, tumbado) => { const m = new Mesh(new CylinderGeometry(0.11, 0.11, alto, 10), blanco); if (tumbado) m.rotation.x = Math.PI / 2; m.position.set(dx, dy, dz); escenario.add(m); };
    for (const z of [-3.66, 3.66]) palo(ALTO_PORTERIA, x, ALTO_PORTERIA / 2, z);
    palo(7.54, x, ALTO_PORTERIA, 0, true);
    const [f1, f2] = [1.1 * s, 2.7 * s]; // la red cae hacia atrás
    const pano = (puntos, u, v, malla) => {
      if (malla) return fondoRed(s, puntos, u, v);
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(puntos.flat()), 3));
      g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, u, 0, 0, v, u, v]), 2));
      g.setIndex([0, 1, 2, 2, 1, 3]);
      const m = new Mesh(g, tejido);
      m.renderOrder = 3;
      escenario.add(m);
    };
    const [H, W] = [ALTO_PORTERIA, 3.66];
    pano([[x + f1, H, -W], [x + f1, H, W], [x + f2, 0, -W], [x + f2, 0, W]], 18, 9, true);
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
  const PASILLO = 4.2; // la mitad de su ancho
  // Enfrente, con un hueco en el centro: por ahí salen los equipos del túnel.
  for (const s of [-1, 1]) poner(VX - PASILLO, (s * (VX + PASILLO)) / 2, -VZ, 0);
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

  // El túnel de vestuarios: una boca oscura bajo la grada, con su marco.
  const boca = new Mesh(new PlaneGeometry(2 * PASILLO, 4.4), new MeshBasicMaterial({ color: '#05080a' }));
  boca.position.set(0, 2.2, -VZ - 2.42);
  escenario.add(boca);
  const marco = new MeshLambertMaterial({ color: '#dfe5e8', emissive: '#30383d' });
  for (const [ancho, alto, x, y] of [[0.4, 4.8, -PASILLO, 2.4], [0.4, 4.8, PASILLO, 2.4], [2 * PASILLO + 0.4, 0.5, 0, 4.6]]) {
    const m = new Mesh(new BoxGeometry(ancho, alto, 1.6), marco);
    m.position.set(x, y, -VZ - 1.9);
    escenario.add(m);
  }

  // Gradas: el fondo de enfrente, los dos goles y las esquinas, en dos pisos. La del lado de la cámara no se dibuja.
  const asientos = new MeshBasicMaterial({ map: lienzo(1024, 512, pintarAsientos(a.colores[0]), [1, 1]), side: DoubleSide });
  const muro = new MeshLambertMaterial({ color: '#33434b', side: DoubleSide });
  const [GX, GZ] = [VX + 2.5, VZ + 2.5];
  const gente = { p: [], uv: [], c: [], i: [], f: [] };
  const azar = crearAzar('asientos');
  const FONDO = 17;
  const pisos = [[0, 1.6, 10], [15, 13, 21.4]]; // [retranqueo, altura abajo, altura arriba]
  const brillo = new MeshBasicMaterial({ map: resplandor(), blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: luces.focos });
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
      escenario.add(l);
      if (luces.focos) escenario.add(halo);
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
        const fila1 = { p: [], uv: [], c: [], i: [], f: [] };
        sentarFila(fila1, c0, c1, y0 + (y1 - y0) * kf, 1 - kf, s < 0 ? [0.6, 0.3] : [0.2, 0.7], azar);
        const base = gente.p.length / 3;
        gente.p.push(...fila1.p); gente.uv.push(...fila1.uv); gente.c.push(...fila1.c); gente.f.push(...fila1.f); gente.i.push(...fila1.i.map((n) => n + base));
      }
    }
    const [w0, w1] = [punta(k, FONDO), punta(k + 1, FONDO)];
    escenario.add(grada(w0, w1, [0, 0], 0, 10, 13, muro));
  }
  // La grada de la cámara: solo se ve cuando la cámara está dentro del campo.
  const cerca = [];
  const vecinos = { p: [], uv: [], c: [], i: [], f: [] };
  for (const [f, y0, y1] of pisos) {
    const [p0, p1] = [[GX, GZ + f], [-GX, GZ + f]];
    cerca.push(grada(p0, p1, [0, 1], FONDO, y0, y1, asientos, 32 * ASIENTO));
    sentar(vecinos, p0, p1, [0, 1], FONDO, y0, y1, [0.45, 0.5], azar);
  }
  cerca.push(grada([GX, GZ], [-GX, GZ], [0, 1], 0.01, 0, 1.6, muro), grada([GX, GZ + FONDO], [-GX, GZ + FONDO], [0, 1], 0.01, 10, 13, muro));

  // La gente respira, y salta cuando marca su equipo. Se mueve en la tarjeta gráfica: no cuesta nada.
  const animo = { uTiempo: { value: 0 }, uSalto: { value: new Vector3() } };
  const publico = new MeshBasicMaterial({ map: hojaPublico(a, b), vertexColors: true, alphaTest: 0.5, side: DoubleSide });
  publico.color.multiplyScalar(luces.publico);
  publico.onBeforeCompile = (sombreador) => {
    Object.assign(sombreador.uniforms, animo);
    sombreador.vertexShader = `attribute vec2 aFase;\nuniform float uTiempo;\nuniform vec3 uSalto;\n${sombreador.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      float salto = aFase.y < 0.5 ? uSalto.x : aFase.y < 1.5 ? uSalto.y : uSalto.z;
      transformed.y += abs(sin(uTiempo * (5.0 + fract(aFase.x) * 1.5) + aFase.x)) * salto * 0.6 + sin(uTiempo * 1.3 + aFase.x) * 0.035;`);
  };
  const sentados = (q) => {
    const g = new BufferGeometry();
    for (const [nombre, v, n] of [['position', q.p, 3], ['uv', q.uv, 2], ['color', q.c, 3], ['aFase', q.f, 2]]) g.setAttribute(nombre, new BufferAttribute(new Float32Array(v), n));
    g.setIndex(q.i);
    return new Mesh(g, publico);
  };
  escenario.add(sentados(gente));
  cerca.push(sentados(vecinos));
  escenario.add(...cerca);

  // Banderas grandes entre la gente, de los colores de cada equipo.
  const banderas = { p: [], c: [], i: [], f: [] };
  const color = new Color();
  for (let n = 0; n < 34; n++) {
    const equipo = n % 2 ? b : a;
    const fila = 2 + Math.floor(azar() * 11);
    const [y, retira] = [1.6 + (8.4 * fila) / FILAS, (FONDO * fila) / FILAS];
    // A los dos lados del fondo de enfrente y detrás de cada portería.
    const fondo = n % 3 === 0;
    const lado = n % 2 ? 1 : -1;
    const [x, z] = fondo ? [lado * (GX + retira), -GZ + 8 + azar() * (2 * GZ - 12)] : [lado * (6 + azar() * (GX - 10)), -GZ - retira];
    const [ux, uz] = fondo ? [0, 1] : [1, 0];
    const [w, h] = [2.6 + azar(), 1.7 + azar() * 0.5];
    const fase = azar() * 6.28;
    for (let k = 0; k < 6; k++) for (const [v, t] of [[0, 0], [0.5, 0], [0.5, 1], [1, 1]]) {
      const u = k / 5;
      banderas.p.push(x + ux * u * w, y + 2.4 + v * h, z + uz * u * w);
      color.set(equipo.colores[t % equipo.colores.length]);
      banderas.c.push(color.r, color.g, color.b);
      banderas.f.push(fase, u);
    }
    for (let k = 0; k < 5; k++) for (const v of [0, 2]) { const m = n * 24 + k * 4 + v; banderas.i.push(m, m + 4, m + 1, m + 1, m + 4, m + 5); }
  }
  const telaBandera = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
  telaBandera.onBeforeCompile = (sombreador) => {
    sombreador.uniforms.uTiempo = animo.uTiempo;
    sombreador.vertexShader = `attribute vec2 aFase;\nuniform float uTiempo;\n${sombreador.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      float onda = sin(uTiempo * 5.0 + aFase.x - aFase.y * 4.5) * aFase.y;
      transformed.y += onda * 0.3 + sin(uTiempo * 1.7 + aFase.x) * 0.35;
      transformed.z += onda * 0.35; vColor.rgb *= 0.82 + onda * 0.18;`);
  };
  const g = new BufferGeometry();
  for (const [nombre, v, n] of [['position', banderas.p, 3], ['color', banderas.c, 3], ['aFase', banderas.f, 2]]) g.setAttribute(nombre, new BufferAttribute(new Float32Array(v), n));
  g.setIndex(banderas.i);
  escenario.add(new Mesh(g, telaBandera));

  // Flashes de cámaras entre el público.
  const flashes = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: resplandor(), blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false }), 40);
  flashes.frustumCulled = false;
  flashes.renderOrder = 4;
  escenario.add(flashes);
  const sitios = Array.from({ length: 40 }, () => { const n = Math.floor(azar() * (gente.p.length / 12)) * 12; return [gente.p[n], gente.p[n + 1] - 0.3, gente.p[n + 2], azar()]; });
  const matriz = new Matrix4();

  // s: segundo de película. salta: 'a', 'b', 'todos' o null. balon: dónde está si ha entrado en la red. quieto: sin movimiento ni flashes.
  const claros = [[publico, publico.color.clone()], [asientos, asientos.color.clone()]];
  // penumbra: cuánto se oscurece la grada (0 a 1) para que resalten los haces de luz y las figuras.
  function animar(s, { penumbra = 0, salta = null, fuerza = 1, brillan = false, balon = null, quieto = false, dentro = false, camara }) {
    for (const [m, c] of claros) m.color.copy(c).multiplyScalar(1 - penumbra);
    animo.uTiempo.value = quieto ? 0 : s;
    const saltan = (l) => (!quieto && (salta === l || salta === 'todos') ? fuerza : 0);
    animo.uSalto.value.set(saltan('a'), saltan('b'), 0);
    for (const m of cerca) m.visible = dentro;
    sitios.forEach(([x, y, z, r], n) => {
      const ciclo = (s * (0.5 + r) + r * 9) % 1;
      const luce = !quieto && brillan && ciclo < 0.1;
      matriz.makeRotationFromQuaternion(camara.quaternion).setPosition(x, y, z);
      if (luce) matriz.scale(tamanoFlash); else matriz.scale(NADA);
      flashes.setMatrixAt(n, matriz);
    });
    flashes.instanceMatrix.needsUpdate = true;
    for (const s2 of [-1, 1]) {
      const r = redes[s2];
      const toca = balon && balon.x * s2 > L2;
      if (!toca && !r.hinchada) continue;
      r.hinchada = Boolean(toca);
      const p = r.g.attributes.position;
      for (let n = 0; n < p.count; n++) {
        const [x, y, z] = [r.base[n * 3], r.base[n * 3 + 1], r.base[n * 3 + 2]];
        const d2 = toca ? (y - balon.y) ** 2 + (z - balon.z) ** 2 : 99;
        const empuja = toca ? Math.exp(-d2 / 1.1) * 0.75 * Math.min(1, (balon.x * s2 - L2) / 1.2) : 0;
        p.setXYZ(n, x + s2 * empuja, y, z);
      }
      p.needsUpdate = true;
    }
  }
  return { animar, dentroDe: GZ - 1 };
}
const tamanoFlash = new Vector3(2.6, 2.6, 2.6);
const NADA = new Vector3(0, 0, 0);

export function resplandor() {
  return lienzo(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(235,245,255,.95)'); r.addColorStop(0.18, 'rgba(200,225,255,.45)'); r.addColorStop(0.5, 'rgba(150,190,240,.12)'); r.addColorStop(1, 'rgba(120,170,230,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  });
}
