// Los muñecos del visor 3D: 23 figuras sencillas (22 jugadores y el árbitro) que corren, saltan y se tumban.
// Cada pieza del cuerpo se dibuja de una vez para todos, así que mover a los 23 cuesta muy poco.
// Nadie se parece a nadie a propósito: misma cara, piel y pelo para todos; solo cambian los colores y el dorsal.
import { BufferAttribute, BufferGeometry, CapsuleGeometry, Color, CylinderGeometry, CanvasTexture, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace, SphereGeometry, Vector3 } from '../terceros/three.js';
import { postura } from './posturas3d.js';

const PIEL = '#c98f68';
const PELO = '#2b211c';
const N = 23;
const limitar = (v, min, max) => Math.max(min, Math.min(max, v));
const mezclar = (x, y, p) => x + (y - x) * p;
const NADA = [0, 0, 0];
const suave = (v) => { const q = limitar(v, 0, 1); return q * q * (3 - 2 * q); };

// Piezas: geometría ya colocada para que su articulación quede en el origen. Medidas para una persona de 1,80 m.
const abajo = (g, y) => g.translate(0, y, 0);
const PIEZAS = {
  pecho: [1, () => abajo(new CapsuleGeometry(0.2, 0.3, 4, 12), 0.33).scale(1.08, 1, 0.68)],
  cadera: [1, () => new CapsuleGeometry(0.17, 0.08, 3, 12).scale(1.08, 1, 0.78)],
  cabeza: [1, () => abajo(new SphereGeometry(0.155, 14, 12).scale(0.92, 1.12, 1), 0.86)],
  pelo: [1, () => abajo(new SphereGeometry(0.168, 14, 8, 0, Math.PI * 2, 0, 1.32).scale(0.95, 1.1, 1.04).rotateX(-0.5), 0.885)],
  cuello: [1, () => abajo(new CylinderGeometry(0.065, 0.075, 0.14, 8), 0.7)],
  pernera: [2, () => abajo(new CylinderGeometry(0.105, 0.135, 0.3, 10), -0.13)],
  muslo: [2, () => abajo(new CapsuleGeometry(0.082, 0.3, 3, 8), -0.23)],
  media: [2, () => abajo(new CapsuleGeometry(0.066, 0.3, 3, 8), -0.2)],
  bota: [2, () => new CapsuleGeometry(0.06, 0.15, 3, 8).rotateX(Math.PI / 2).translate(0, -0.41, 0.06)],
  manga: [2, () => abajo(new CapsuleGeometry(0.068, 0.15, 3, 8), -0.1)],
  brazo: [2, () => abajo(new CapsuleGeometry(0.046, 0.34, 3, 8), -0.14)],
};

// Todos los dorsales en una sola imagen de 8 x 3 casillas.
function hojaDorsales(textos) {
  const c = document.createElement('canvas');
  [c.width, c.height] = [1024, 384];
  const g = c.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 104px ${getComputedStyle(document.body).fontFamily}`;
  textos.forEach(([t, color], i) => { g.fillStyle = color; g.fillText(t, (i % 8) * 128 + 64, Math.floor(i / 8) * 128 + 70, 120); });
  const r = new CanvasTexture(c);
  r.colorSpace = SRGBColorSpace;
  r.anisotropy = 4;
  return r;
}

// vestidos: 23 x { camiseta, pantalon, medias, dorsal, tinta }
export function crearMunecos(escenario, vestidos, escala) {
  const mallas = {};
  for (const [nombre, [veces, forma]] of Object.entries(PIEZAS)) {
    const m = new InstancedMesh(forma(), new MeshLambertMaterial(), N * veces);
    m.frustumCulled = false;
    vestidos.forEach((v, i) => {
      const color = new Color({ pecho: v.camiseta, manga: v.camiseta, cadera: v.pantalon, pernera: v.pantalon, media: v.medias, bota: '#15181b', pelo: PELO }[nombre] ?? PIEL);
      for (let k = 0; k < veces; k++) m.setColorAt(i * veces + k, color);
    });
    escenario.add(m);
    mallas[nombre] = m;
  }
  // Sombras de los cuatro focos: una redonda bajo los pies y cuatro alargadas muy suaves.
  const sombra = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: manchon(), transparent: true, depthWrite: false, color: '#04120a' }), N * 5);
  sombra.frustumCulled = false;
  sombra.renderOrder = 1;
  escenario.add(sombra);

  const dorsales = new BufferGeometry();
  const puntos = new Float32Array(N * 2 * 4 * 3);
  const uv = new Float32Array(N * 2 * 4 * 2);
  const indices = [];
  for (let q = 0; q < N * 2; q++) {
    const casilla = q >> 1;
    const [u, v] = [(casilla % 8) / 8, 1 - Math.floor(casilla / 8) / 3];
    uv.set([u, v, u + 1 / 8, v, u, v - 1 / 3, u + 1 / 8, v - 1 / 3], q * 8);
    indices.push(q * 4, q * 4 + 2, q * 4 + 1, q * 4 + 1, q * 4 + 2, q * 4 + 3);
  }
  dorsales.setAttribute('position', new BufferAttribute(puntos, 3));
  dorsales.setAttribute('uv', new BufferAttribute(uv, 2));
  dorsales.setIndex(indices);
  const numeros = new Mesh(dorsales, new MeshBasicMaterial({ map: hojaDorsales(vestidos.map((v) => [v.dorsal, v.tinta])), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  numeros.frustumCulled = false;
  numeros.renderOrder = 2;
  escenario.add(numeros);

  const estado = vestidos.map((_, i) => ({ giro: 0, zancada: i * 1.7 }));
  const [raiz, tronco, m, n, giro] = [new Matrix4(), new Matrix4(), new Matrix4(), new Matrix4(), new Matrix4()];
  const punto = new Vector3();
  const poner = (nombre, i, matriz) => mallas[nombre].setMatrixAt(i, matriz);

  // gente: 23 x { x, z, vx, vz, haciaX, haciaZ, gesto }. dt: segundos desde el dibujo anterior.
  // gesto.miraX/miraZ: hacia dónde se gira mientras lo hace. Las posturas están en posturas3d.js.
  function mover(gente, dt) {
    gente.forEach((q, i) => {
      const e = estado[i];
      const v = Math.hypot(q.vx, q.vz);
      const corre = suave((v - 0.4) / 5);
      // Mira hacia donde corre; si está parado, hacia el balón.
      const w = suave((v - 0.8) / 2.5);
      const lejos = Math.hypot(q.haciaX, q.haciaZ) || 1;
      let quiere = Math.atan2((q.vx / (v || 1)) * w + (q.haciaX / lejos) * (1 - w), (q.vz / (v || 1)) * w + (q.haciaZ / lejos) * (1 - w));
      const estira = q.gesto?.tipo === 'vuela'; // el portero vuela hacia un palo, de cara al campo
      if (estira) quiere = q.x > 0 ? -Math.PI / 2 : Math.PI / 2;
      else if (q.gesto?.miraX !== undefined) quiere = Math.atan2(q.gesto.miraX, q.gesto.miraZ);
      const falta = Math.atan2(Math.sin(quiere - e.giro), Math.cos(quiere - e.giro));
      e.giro += dt < 0 || dt > 0.5 || estira ? falta : falta * (1 - Math.exp(-dt * (q.gesto ? 14 : 9)));
      if (dt > 0 && dt < 0.5) e.zancada += Math.min((v * dt) / (1.1 * escala), dt * 2.7) * Math.PI * 2 * 0.5;

      // Elige palo al despegar y no cambia en el aire.
      if (!estira) e.palo = null;
      else if (q.gesto.hacia) e.palo = q.gesto.hacia;
      else if (!e.palo) e.palo = Math.abs(q.vz) > 0.3 ? q.vz : Math.abs(q.haciaZ) > 0.2 ? q.haciaZ : 1;
      const g = postura(estira ? { ...q.gesto, palo: Math.sign(-e.palo * Math.sin(e.giro)) || 1 } : q.gesto);
      const peso = g ? g.w : 0;
      const piernasDe = g?.soloArriba ? 0 : peso;
      const paso = Math.sin(e.zancada);
      const sube = mezclar(corre * (Math.abs(Math.cos(e.zancada)) * 0.07 - 0.03), g?.sube ?? 0, piernasDe);

      raiz.makeTranslation(q.x, 0, q.z).multiply(giro.makeRotationY(e.giro)).scale(punto.set(escala, escala, escala));
      raiz.multiply(m.makeTranslation((g?.lado ?? 0) * peso, 0.93 + sube, 0));
      if (g) raiz.multiply(giro.makeRotationZ(g.giraZ * peso)).multiply(giro.makeRotationX(g.giraX * peso));
      poner('cadera', i, raiz);
      tronco.copy(raiz).multiply(giro.makeRotationX(mezclar(corre * 0.2, g?.troncoX ?? 0, peso)));
      poner('pecho', i, tronco); poner('cuello', i, tronco);
      n.copy(tronco).multiply(m.makeTranslation(0, 0.7, 0)).multiply(giro.makeRotationX((g?.cabezaX ?? 0) * peso)).multiply(m.makeTranslation(0, -0.7, 0));
      poner('cabeza', i, n); poner('pelo', i, n);

      for (const lado of [0, 1]) {
        const s = lado ? 1 : -1;
        const k = i * 2 + lado;
        const fase = paso * s;
        const [px, pz, rodilla] = g?.piernas[lado] ?? NADA;
        const [bx, bz, codo] = g?.brazos[lado] ?? NADA;
        // Pierna: muslo desde la cadera y media desde la rodilla.
        n.copy(raiz).multiply(m.makeTranslation(0.105 * s, -0.03, 0)).multiply(giro.makeRotationZ(pz * piernasDe * s)).multiply(giro.makeRotationX(mezclar(-fase * 0.78 * corre - 0.12 * corre, px, piernasDe)));
        poner('pernera', k, n); poner('muslo', k, n);
        n.multiply(m.makeTranslation(0, -0.45, 0)).multiply(giro.makeRotationX(mezclar(corre * (0.35 + 0.85 * Math.max(0, Math.cos(e.zancada) * s)), rodilla, piernasDe)));
        poner('media', k, n); poner('bota', k, n);
        // Brazo: al correr, contrario a la pierna.
        n.copy(tronco).multiply(m.makeTranslation(0.255 * s, 0.53, 0)).multiply(giro.makeRotationZ(s * mezclar(0.16, bz, peso))).multiply(giro.makeRotationX(mezclar(fase * 0.85 * corre, bx, peso)));
        poner('manga', k, n);
        n.multiply(m.makeTranslation(0, -0.24, 0)).multiply(giro.makeRotationX(mezclar(-corre * 1.25 - 0.15, codo, peso)));
        poner('brazo', k, n);
      }
      // Dorsal en la espalda y, más pequeño, en el pecho.
      for (const [c, ancho, y, z] of [[0, 0.17, 0.4, -0.15], [1, -0.085, 0.42, 0.15]]) {
        const alto = Math.abs(ancho) * 0.95;
        [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sy], p) => {
          punto.set(sx * ancho, y + sy * alto, z).applyMatrix4(tronco).toArray(puntos, (i * 8 + c * 4 + p) * 3);
        });
      }
      // Sombras
      const alza = 1 + Math.max(0, sube) * 0.6;
      const tumbado = g ? Math.max(Math.abs(g.giraZ), Math.abs(g.giraX)) * peso * 0.8 : 0;
      sombra.setMatrixAt(i * 5, m.makeTranslation(q.x, 0.03, q.z).scale(punto.set(1.25 * escala * alza * (1 + tumbado), 1, 0.8 * escala * alza)));
      for (let f = 0; f < 4; f++) {
        const [fx, fz] = [f % 2 ? 1 : -1, f < 2 ? 1 : -1];
        const angulo = Math.atan2(q.x * 0.6 + fx * 60, q.z * 0.6 + fz * 50);
        m.makeTranslation(q.x, 0.02, q.z).multiply(giro.makeRotationY(angulo)).multiply(n.makeTranslation(0, 0, 0.75 * escala)).scale(punto.set(0.5 * escala, 1, 1.9 * escala));
        sombra.setMatrixAt(i * 5 + 1 + f, m);
      }
    });
    for (const x of Object.values(mallas)) x.instanceMatrix.needsUpdate = true;
    sombra.instanceMatrix.needsUpdate = true;
    dorsales.attributes.position.needsUpdate = true;
  }
  return { mover };
}

// Mancha redonda de bordes difusos, para las sombras.
export function manchon() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  r.addColorStop(0, 'rgba(255,255,255,.42)');
  r.addColorStop(0.55, 'rgba(255,255,255,.24)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}
