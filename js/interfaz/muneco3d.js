// Los muñecos del visor 3D: figuras sencillas (22 jugadores, el árbitro y los jueces de línea) que corren, saltan y se tumban.
// Cada pieza del cuerpo se dibuja de una vez para todos, así que mover a todos cuesta muy poco.
// A propósito, misma cara y piel para todos: no representan a personas reales. Cambian la ropa, el nombre, el dorsal y,
// al azar, el peinado, la barba y la estatura (aspecto3d.js).
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from '../terceros/three.js';
import { DIBUJOS } from './aspecto3d.js';
import { PELUQUERIA, PIEZAS, enTorso, telas } from './cuerpo3d.js';
import { postura } from './posturas3d.js';

const PIEL = '#c98f68';
const PELO = '#2b211c';
const COLUMNAS = 6; // el dorsal se curva con la espalda
const limitar = (v, min, max) => Math.max(min, Math.min(max, v));
const mezclar = (x, y, p) => x + (y - x) * p;
const NADA = [0, 0, 0];
const suave = (v) => { const q = limitar(v, 0, 1); return q * q * (3 - 2 * q); };

// Nombre y dorsal de cada uno, en una sola imagen de 8 x 3 casillas.
function hojaDorsales(vestidos) {
  const c = document.createElement('canvas');
  [c.width, c.height] = [2048, 768];
  const g = c.getContext('2d');
  const fuente = getComputedStyle(document.body).fontFamily;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  vestidos.slice(0, 24).forEach((v, i) => {
    const [x, y] = [(i % 8) * 256 + 128, Math.floor(i / 8) * 256];
    g.fillStyle = v.tinta;
    g.strokeStyle = v.borde ?? v.tinta; // con rayas, un borde para que se lea
    g.lineJoin = 'round';
    const escribir = (t, alto, ancho, grueso) => { if (v.borde) { g.lineWidth = grueso; g.strokeText(t, x, alto, ancho); } g.fillText(t, x, alto, ancho); };
    g.font = `800 40px ${fuente}`;
    if (v.nombre) escribir(v.nombre, y + 32, 230, 12);
    g.font = `800 ${v.borde ? 176 : 196}px ${fuente}`;
    escribir(v.dorsal, y + 160, 210, 26);
  });
  const r = new CanvasTexture(c);
  r.colorSpace = SRGBColorSpace;
  r.anisotropy = 8;
  return r;
}

// El dibujo de la camiseta se pinta en la tarjeta gráfica: "u" da la vuelta al cuerpo (0 = centro del pecho) y "v" sube.
function estampar(malla, vestidos, veces, pares) {
  const N = vestidos.length;
  const Atributo = malla.instanceColor.constructor;
  const [cual, segundo] = [new Float32Array(N * veces), new Float32Array(N * veces * 3)];
  vestidos.forEach((v, i) => {
    const c = new Color(v.segundo ?? v.camiseta);
    for (let k = i * veces; k < (i + 1) * veces; k++) { cual[k] = Math.max(0, DIBUJOS.indexOf(v.dibujo)); segundo.set([c.r, c.g, c.b], k * 3); }
  });
  malla.geometry.setAttribute('aDibujo', new Atributo(cual, 1));
  malla.geometry.setAttribute('aSegundo', new Atributo(segundo, 3));
  malla.material.onBeforeCompile = (s) => {
    s.uniforms.uPares = { value: pares }; // rayas y aros por pieza
    s.vertexShader = `attribute float aDibujo;\nattribute vec3 aSegundo;\nvarying float vDibujo;\nvarying vec3 vSegundo;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDibujo = aDibujo; vSegundo = aSegundo;');
    s.fragmentShader = `varying float vDibujo;\nvarying vec3 vSegundo;\nuniform vec2 uPares;
      float raya(float x) { float d = abs(fract(x) - 0.5) - 0.25, f = min(fwidth(x), 0.5); return smoothstep(f, -f, d); }
      float tira(float x, float ancho) { float f = fwidth(x); return smoothstep(ancho + f, ancho - f, abs(x)); }
      ${s.fragmentShader}`.replace('#include <color_fragment>', `
      float u = vMapUv.x, v = vMapUv.y, m = 0.0;
      float rayas = raya(u * uPares.x), aros = raya(v * uPares.y);
      bool torso = uPares.x > 6.0;
      if (vDibujo > 5.5) m = torso ? 0.0 : 1.0;
      else if (vDibujo > 4.5) m = torso ? tira(v - 0.55, 0.1) : 0.0;
      else if (vDibujo > 3.5) m = torso ? tira(sin(u * 6.2832) * 0.62 * (cos(u * 6.2832) > 0.0 ? -1.0 : 1.0) + (v - 0.52), 0.12) : 0.0;
      else if (vDibujo > 2.5) m = rayas * (1.0 - aros) + aros * (1.0 - rayas);
      else if (vDibujo > 1.5) m = aros;
      else if (vDibujo > 0.5) m = rayas;
      diffuseColor.rgb *= mix(vColor.rgb, vSegundo, m);`);
  };
}

// vestidos: por persona { camiseta, detalle, pantalon, medias, dorsal, nombre, tinta, guantes, botas } y, si se quiere,
// { dibujo, segundo, borde } (camiseta) y { peinado, pelo, barba, alto, ancho } (aspecto)
export function crearMunecos(escenario, vestidos, escala) {
  const N = vestidos.length;
  const mallas = {};
  const mapas = telas();
  const RUDEZA = { piel: 0.62, cara: 0.62, pelo: 0.8, camiseta: 0.78, pantalon: 0.8, media: 0.9, lisa: 0.6 };
  for (const [nombre, [veces, forma, tejido]] of Object.entries(PIEZAS)) {
    const m = new InstancedMesh(forma(), new MeshStandardMaterial({ map: mapas[tejido], roughness: RUDEZA[tejido], side: tejido === 'pantalon' || tejido === 'camiseta' ? DoubleSide : 0 }), N * veces);
    m.frustumCulled = false;
    m.castShadow = !['ribete', 'cuello', 'bajo', 'vuelta', 'puno', 'suela', 'mano', 'cabeza'].includes(nombre); // estas no cambian la silueta
    vestidos.forEach((v, i) => {
      const color = new Color({
        pecho: v.camiseta, manga: v.camiseta, ribete: v.detalle, puno: v.detalle, cadera: v.pantalon, pernera: v.pantalon, bajo: v.detalle,
        media: v.medias, vuelta: v.detalle, bota: v.botas, suela: '#e9edf0', mano: v.guantes,
      }[nombre] ?? PIEL);
      for (let k = 0; k < veces; k++) m.setColorAt(i * veces + k, color);
    });
    if (tejido === 'camiseta') estampar(m, vestidos, veces, veces === 1 ? { x: 8, y: 5 } : { x: 3, y: 2.5 });
    escenario.add(m);
    mallas[nombre] = m;
  }
  // Peinados y barbas: una malla por tipo, solo con quien lo lleva.
  const cabezas = [];
  for (const [nombre, forma] of Object.entries(PELUQUERIA)) {
    const quien = vestidos.flatMap((v, i) => ((nombre === 'barba' ? v.barba : (v.peinado ?? 'corto') === nombre) ? [i] : []));
    if (!quien.length) continue;
    const m = new InstancedMesh(forma(), new MeshStandardMaterial({ map: mapas.pelo, roughness: RUDEZA.pelo }), quien.length);
    m.frustumCulled = false;
    m.castShadow = nombre !== 'barba';
    quien.forEach((i, k) => {
      const color = new Color(vestidos[i].pelo ?? PELO);
      m.setColorAt(k, nombre === 'barba' ? color.lerp(new Color(PIEL), 0.18) : color);
    });
    escenario.add(m);
    mallas[nombre] = m;
    quien.forEach((i, k) => (cabezas[i] ??= []).push([m, k]));
  }
  // Sombras de los cuatro focos: una redonda bajo los pies y cuatro alargadas muy suaves.
  const sombra = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: manchon(), transparent: true, depthWrite: false, color: '#04120a', opacity: 0.62 }), N * 5);
  sombra.frustumCulled = false;
  sombra.renderOrder = 1;
  escenario.add(sombra);

  // Dorsales: un parche curvo en la espalda (nombre y número) y otro pequeño en el pecho (número), por persona.
  const parche = [];
  for (const [delante, abre, y0, y1, v0, v1] of [[false, 0.95, 0.2, 0.51, 0, 1], [true, 0.36, 0.3, 0.42, 0, 0.76]]) {
    for (const [y, vv] of [[y1, v1], [(y0 + y1) / 2, (v0 + v1) / 2], [y0, v0]]) for (let k = 0; k <= COLUMNAS; k++) parche.push({ p: enTorso((1 - (2 * k) / COLUMNAS) * abre * -1, y, delante), u: k / COLUMNAS, v: vv });
  }
  const fila = COLUMNAS + 1;
  const dorsales = new BufferGeometry();
  const puntos = new Float32Array(N * parche.length * 3);
  const uv = new Float32Array(N * parche.length * 2);
  const indices = [];
  for (let i = 0; i < N; i++) {
    const casilla = Math.min(i, 23); // los jueces no llevan dorsal: comparten la última, vacía
    parche.forEach((q, k) => { uv[(i * parche.length + k) * 2] = ((casilla % 8) + q.u) / 8; uv[(i * parche.length + k) * 2 + 1] = 1 - (Math.floor(casilla / 8) + 1 - q.v) / 3; });
    for (const f of [0, 1, 3, 4]) for (let k = 0; k < COLUMNAS; k++) { const n = i * parche.length + f * fila + k; indices.push(n, n + fila, n + 1, n + 1, n + fila, n + fila + 1); }
  }
  dorsales.setAttribute('position', new BufferAttribute(puntos, 3));
  dorsales.setAttribute('uv', new BufferAttribute(uv, 2));
  dorsales.setIndex(indices);
  const numeros = new Mesh(dorsales, new MeshBasicMaterial({ map: hojaDorsales(vestidos), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  numeros.frustumCulled = false;
  numeros.renderOrder = 2;
  escenario.add(numeros);

  const estado = vestidos.map((_, i) => ({ giro: 0, zancada: i * 1.7 }));
  const [raiz, tronco, m, n, giro] = [new Matrix4(), new Matrix4(), new Matrix4(), new Matrix4(), new Matrix4()];
  const punto = new Vector3();
  const poner = (nombre, i, matriz) => mallas[nombre].setMatrixAt(i, matriz);

  // gente: por persona { x, z, vx, vz, haciaX, haciaZ, gesto }. dt: segundos desde el dibujo anterior.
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

      raiz.makeTranslation(q.x, 0, q.z).multiply(giro.makeRotationY(e.giro)).scale(punto.set(escala * (vestidos[i].alto ?? 1) * (vestidos[i].ancho ?? 1), escala * (vestidos[i].alto ?? 1), escala * (vestidos[i].alto ?? 1) * (vestidos[i].ancho ?? 1)));
      raiz.multiply(m.makeTranslation((g?.lado ?? 0) * peso, 0.93 + sube, 0));
      if (g) raiz.multiply(giro.makeRotationZ(g.giraZ * peso)).multiply(giro.makeRotationX(g.giraX * peso));
      poner('cadera', i, raiz);
      tronco.copy(raiz).multiply(giro.makeRotationX(mezclar(corre * 0.2, g?.troncoX ?? 0, peso)));
      for (const x of ['pecho', 'cuello', 'ribete']) poner(x, i, tronco);
      n.copy(tronco).multiply(m.makeTranslation(0, 0.66, 0)).multiply(giro.makeRotationX((g?.cabezaX ?? 0) * peso)).multiply(m.makeTranslation(0, -0.66, 0));
      poner('cabeza', i, n);
      for (const [malla, k] of cabezas[i] ?? []) malla.setMatrixAt(k, n);

      for (const lado of [0, 1]) {
        const s = lado ? 1 : -1;
        const k = i * 2 + lado;
        const fase = paso * s;
        const [px, pz, rodilla] = g?.piernas[lado] ?? NADA;
        const [bx, bz, codo] = g?.brazos[lado] ?? NADA;
        // Pierna: muslo desde la cadera y media desde la rodilla.
        n.copy(raiz).multiply(m.makeTranslation(0.105 * s, -0.03, 0)).multiply(giro.makeRotationZ(pz * piernasDe * s)).multiply(giro.makeRotationX(mezclar(-fase * 0.78 * corre - 0.12 * corre, px, piernasDe)));
        for (const x of ['pernera', 'bajo', 'muslo']) poner(x, k, n);
        n.multiply(m.makeTranslation(0, -0.45, 0)).multiply(giro.makeRotationX(mezclar(corre * (0.35 + 0.85 * Math.max(0, Math.cos(e.zancada) * s)), rodilla, piernasDe)));
        for (const x of ['media', 'vuelta', 'bota', 'suela']) poner(x, k, n);
        // Brazo: al correr, contrario a la pierna.
        n.copy(tronco).multiply(m.makeTranslation(0.225 * s, 0.485, 0)).multiply(giro.makeRotationZ(s * mezclar(0.16, bz, peso))).multiply(giro.makeRotationX(mezclar(fase * 0.85 * corre, bx, peso)));
        for (const x of ['manga', 'puno', 'biceps']) poner(x, k, n);
        n.multiply(m.makeTranslation(0, -0.24, 0)).multiply(giro.makeRotationX(mezclar(-corre * 1.25 - 0.15, codo, peso)));
        poner('brazo', k, n); poner('mano', k, n);
      }
      parche.forEach((r, k) => punto.set(r.p[0], r.p[1], r.p[2]).applyMatrix4(tronco).toArray(puntos, (i * parche.length + k) * 3));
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
  // Dónde está la mano derecha de alguien, para ponerle algo en ella.
  const mano = (i, destino) => mallas.mano.getMatrixAt(i * 2 + 1, destino);
  return { mover, mano };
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
