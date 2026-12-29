// Visor 3D del directo (fase 1): estadio, muñecos que corren, balón y cámara de televisión.
// Igual que el 2D, NO decide nada: dibuja lo que calcula js/directo/. Se carga solo si el usuario elige el 3D.
// Enseña el resumen (js/directo/resumen.js): solo jugadas que acaban en remate, a velocidad real.
//   crearVisor3d(lienzo, recreo, a, b, { colores, parametros, alPerder }) -> { pintar(segundo), enPantalla, cerrar }
import { ANCHO, LARGO, crearCamara } from '../directo/index.js';
import { CanvasTexture, Color, DirectionalLight, Fog, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial, PerspectiveCamera, PlaneGeometry, SRGBColorSpace, Scene, SphereGeometry, Vector3, WebGLRenderer } from '../terceros/three.js';
import { distancia, texto } from './campo2d.js';
import { crearEstadio } from './estadio3d.js';
import { crearMunecos, manchon } from './muneco3d.js';

const [L2, A2] = [LARGO / 2, ANCHO / 2];
const PASO = 0.12; // segundos para medir la velocidad de cada uno

function texturaBalon() {
  const c = document.createElement('canvas');
  [c.width, c.height] = [128, 64];
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#1a2024';
  for (const [x, y] of [[0, 32], [43, 32], [85, 32], [128, 32], [21, 14], [64, 14], [107, 14], [21, 50], [64, 50], [107, 50]]) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export function crearVisor3d(lienzo, recreo, a, b, { colores, parametros: p, alPerder }) {
  const pintor = new WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' });
  pintor.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const cielo = new Color('#0b1a22');
  const escenario = new Scene();
  escenario.background = cielo;
  escenario.fog = new Fog(cielo, 120, 260);
  escenario.add(new HemisphereLight('#eaf6ff', '#4a7a55', 2.1));
  const foco = new DirectionalLight('#ffffff', 1.9);
  foco.position.set(-30, 60, 50);
  escenario.add(foco);
  crearEstadio(escenario, { a, b });

  // El pantalón, con otro color del club si no se confunde con el césped.
  const equipar = (e, lado) => {
    const camiseta = colores[lado];
    const pantalon = [...e.colores, '#ffffff', '#15151a'].find((c) => distancia(c, camiseta) > 60 && distancia(c, '#2f8545') > 60) ?? '#ffffff';
    return e.titulares.map((j, i) => {
      const c = i ? camiseta : colores.porteros[lado];
      return { camiseta: c, pantalon: i ? pantalon : '#15181b', medias: c, dorsal: String(j.dorsal ?? ''), tinta: texto(c) };
    });
  };
  const munecos = crearMunecos(escenario, [...equipar(a, 'a'), ...equipar(b, 'b'), { camiseta: colores.arbitro, pantalon: '#15181b', medias: '#15181b', dorsal: '', tinta: '#fff' }], p.escala);

  const RADIO = 0.2 * p.escala;
  const balon = new Mesh(new SphereGeometry(RADIO, 18, 14), new MeshLambertMaterial({ map: texturaBalon(), emissive: '#55595c' }));
  const sombra = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: manchon(), color: '#04120a', transparent: true, depthWrite: false }));
  sombra.renderOrder = 1;
  // Aro bajo quien lleva el balón, como en el 2D.
  const aro = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: anillo(), transparent: true, depthWrite: false }));
  aro.renderOrder = 1;
  escenario.add(balon, sombra, aro);

  const camara = new PerspectiveCamera(20, 1.5, 5, 400);
  const tele = crearCamara(recreo, p);
  const eje = new Vector3();
  const v = new Vector3();
  let antes = null;
  let plano = null;
  let tamano = '';
  let cuadro = null;

  function pintar(s) {
    const [w, h] = [lienzo.clientWidth, lienzo.clientHeight];
    if (!w || !h || pintor.getContext().isContextLost()) return null;
    if (tamano !== `${w}x${h}`) { tamano = `${w}x${h}`; pintor.setSize(w, h, false); camara.aspect = w / h; }
    const e = recreo.escena(s);
    const corte = recreo.tramo(s);
    if (corte.t0 !== plano) { plano = corte.t0; antes = null; } // al cambiar de plano, cada uno mira ya a su sitio
    const [atras, delante] = [recreo.escena(Math.max(s - PASO, corte.t0)), recreo.escena(Math.min(s + PASO, corte.t1 - 0.001))];
    const gestos = new Map(e.gestos.map((q) => [q.lado + q.i, q]));
    const gente = [];
    const anadir = (q, q0, q1, gesto) => gente.push({ x: q.x - L2, z: q.y - A2, vx: (q1.x - q0.x) / (2 * PASO), vz: (q1.y - q0.y) / (2 * PASO), haciaX: e.balon.x - q.x, haciaZ: e.balon.y - q.y, gesto });
    for (const lado of ['a', 'b']) e[lado].forEach((q, i) => anadir(q, atras[lado][i], delante[lado][i], gestos.get(lado + i) ?? (i || Math.abs(e.balon.x - q.x) > 45 ? null : { tipo: 'alerta', t: s }))); // el portero, atento si el balón anda cerca
    anadir(e.arbitro, atras.arbitro, delante.arbitro, null);
    munecos.mover(gente, antes === null ? -1 : s - antes);
    antes = s;

    const alto = RADIO + e.balon.alto * 5;
    balon.position.set(e.balon.x - L2, alto, e.balon.y - A2);
    const [bx, bz] = [delante.balon.x - atras.balon.x, delante.balon.y - atras.balon.y];
    const rueda = Math.hypot(bx, bz);
    if (rueda > 0.05) balon.rotateOnWorldAxis(eje.set(bz / rueda, 0, -bx / rueda), 0.22);
    sombra.position.set(balon.position.x, 0.035, balon.position.z);
    sombra.scale.setScalar(RADIO * 4 * (1 + e.balon.alto * 0.7));
    const q = e.dueno ?? e.celebra ?? e.tanda?.tira;
    aro.visible = Boolean(q);
    if (q) { aro.position.set(e[q.lado][q.i].x - L2, 0.04, e[q.lado][q.i].y - A2); aro.scale.setScalar(p.escala * 1.7); }

    const c = tele(s, w);
    camara.position.set(c.desde.x - L2, c.desde.alto, c.desde.y - A2);
    const lejos = Math.hypot(c.desde.x - c.mira.x, c.desde.alto, c.desde.y - c.mira.y);
    camara.fov = (2 * Math.atan(c.ancho / 2 / camara.aspect / lejos) * 180) / Math.PI;
    camara.updateProjectionMatrix();
    camara.lookAt(c.mira.x - L2, 1, c.mira.y - A2);
    pintor.render(escenario, camara);
    cuadro = { w, h };
    return e;
  }

  // Dónde cae en pantalla un punto del campo (para poner el nombre encima del muñeco).
  function enPantalla(x, y, alto) {
    v.set(x - L2, alto * p.escala, y - A2).project(camara);
    return { x: ((v.x + 1) / 2) * cuadro.w, y: ((1 - v.y) / 2) * cuadro.h };
  }

  const perdido = (ev) => { ev.preventDefault(); alPerder?.(); };
  lienzo.addEventListener('webglcontextlost', perdido);
  function cerrar() {
    lienzo.removeEventListener('webglcontextlost', perdido);
    escenario.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
    pintor.dispose();
    pintor.forceContextLoss(); // el iPhone solo deja unos pocos visores abiertos a la vez
  }
  return { pintar, enPantalla, cerrar };
}

function anillo() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.strokeStyle = '#e4ff3a';
  g.lineWidth = 11;
  g.beginPath(); g.arc(64, 64, 55, 0, 7); g.stroke();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
