// Visor 3D del directo: estadio, futbolistas, balón y las cámaras de js/directo/camara.js.
// Igual que el 2D, NO decide nada: dibuja lo que calcula js/directo/. Se carga solo si el usuario elige el 3D.
// Enseña el resumen (js/directo/resumen.js): solo jugadas que acaban en remate, y cada gol repetido a cámara lenta.
//   crearVisor3d(lienzo, recreo, a, b, { colores, parametros, alPerder }) -> { pintar(segundo), enPantalla, cerrar }
import { ANCHO, LARGO, crearCamara } from '../directo/index.js';
import { CanvasTexture, Color, DirectionalLight, Fog, HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, SRGBColorSpace, Scene, SphereGeometry, Vector3, WebGLRenderer } from '../terceros/three.js';
import { distancia, texto } from './campo2d.js';
import { nombreEnCampo } from './componentes.js';
import { crearEstadio } from './estadio3d.js';
import { crearMunecos, manchon } from './muneco3d.js';

const [L2, A2] = [LARGO / 2, ANCHO / 2];
const BOTAS = ['#15181b', '#f2f4f5', '#15181b', '#e8562f', '#1f8fe0', '#d8e639'];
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
  // Luz de noche con focos: ambiente frío, un foco principal con sombras de verdad y dos a contraluz que recortan las figuras.
  escenario.add(new HemisphereLight('#dcecff', '#4d7a52', 1.7));
  const foco = new DirectionalLight('#fff8ea', 2.3);
  foco.castShadow = true;
  foco.shadow.mapSize.set(1536, 1536);
  Object.assign(foco.shadow.camera, { left: -38, right: 38, top: 30, bottom: -30, near: 10, far: 140 });
  foco.shadow.bias = -0.0008;
  foco.shadow.normalBias = 0.03;
  foco.shadow.intensity = 0.6;
  escenario.add(foco, foco.target);
  for (const [x, luz] of [[-60, 1.3], [60, 1.1]]) { const c = new DirectionalLight('#cfe4ff', luz); c.position.set(x, 34, -70); escenario.add(c); }
  pintor.shadowMap.enabled = true;
  const estadio = crearEstadio(escenario, { a, b });

  // El pantalón, con otro color del club si no se confunde con el césped.
  const equipar = (e, lado) => {
    const camiseta = colores[lado];
    const pantalon = [...e.colores, '#ffffff', '#15151a'].find((c) => distancia(c, camiseta) > 60 && distancia(c, '#2f8545') > 60) ?? '#ffffff';
    return e.titulares.map((j, i) => {
      const c = i ? camiseta : colores.porteros[lado];
      const detalle = [...e.colores, '#ffffff', '#15151a'].find((x) => distancia(x, c) > 60) ?? '#ffffff';
      return { camiseta: c, detalle, pantalon: i ? pantalon : '#15181b', medias: c, dorsal: String(j.dorsal ?? ''), nombre: nombreEnCampo(j).toLocaleUpperCase('es'), tinta: texto(c), guantes: i ? undefined : '#eef2f4', botas: BOTAS[(i * 5 + (lado === 'a' ? 0 : 2)) % BOTAS.length] };
    });
  };
  const munecos = crearMunecos(escenario, [...equipar(a, 'a'), ...equipar(b, 'b'), { camiseta: colores.arbitro, detalle: '#e9edf0', pantalon: '#15181b', medias: '#15181b', dorsal: '', nombre: '', tinta: '#fff', botas: '#15181b' }], p.escala);

  const RADIO = 0.2 * p.escala;
  const balon = new Mesh(new SphereGeometry(RADIO, 18, 14), new MeshStandardMaterial({ map: texturaBalon(), roughness: 0.45, emissive: '#2c2f31' }));
  const sombra = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: manchon(), color: '#04120a', transparent: true, depthWrite: false }));
  sombra.renderOrder = 1;
  // Aro bajo quien lleva el balón, como en el 2D.
  const aro = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: anillo(), transparent: true, depthWrite: false }));
  aro.renderOrder = 1;
  balon.castShadow = true;
  escenario.add(balon, sombra, aro);

  const camara = new PerspectiveCamera(20, 1.5, 1, 400);
  const tele = crearCamara(recreo, p);
  const eje = new Vector3();
  const v = new Vector3();
  let antes = null;
  let plano = null;
  let tamano = '';
  let cuadro = null;
  let gana = null; // quién ha marcado el último gol visto
  // Si el dispositivo no llega a unos 30 dibujos por segundo, se baja la calidad: primero la nitidez, luego las sombras.
  const rebajas = [() => pintor.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1)), () => { foco.castShadow = false; }, () => pintor.setPixelRatio(1)];
  let [anterior, lentos, total] = [0, 0, 0];
  function vigilar() {
    const ahora = performance.now();
    const paso = ahora - anterior;
    anterior = ahora;
    if (paso > 400 || !rebajas.length) return; // pausa o cambio de pestaña
    total++;
    if (paso > 36) lentos++;
    if (total < 60) return;
    if (lentos > 36) { rebajas.shift()(); tamano = ''; }
    [lentos, total] = [0, 0];
  }

  function pintar(s, { calma = false } = {}) {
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
    if (rueda > 0.05) balon.rotateOnWorldAxis(eje.set(bz / rueda, 0, -bx / rueda), Math.min(0.22, rueda * 0.12));
    sombra.position.set(balon.position.x, 0.035, balon.position.z);
    sombra.scale.setScalar(RADIO * 4 * (1 + e.balon.alto * 0.7));
    const q = e.dueno ?? e.celebra ?? e.tanda?.tira;
    aro.visible = Boolean(q);
    if (q) { aro.position.set(e[q.lado][q.i].x - L2, 0.04, e[q.lado][q.i].y - A2); aro.scale.setScalar(p.escala * 1.7); }

    const c = tele(s, w);
    camara.position.set(c.desde.x - L2, c.desde.alto, c.desde.y - A2);
    const lejos = Math.hypot(c.desde.x - c.mira.x, c.desde.alto - (c.mira.alto ?? 0), c.desde.y - c.mira.y);
    camara.fov = (2 * Math.atan(c.ancho / 2 / camara.aspect / lejos) * 180) / Math.PI;
    camara.updateProjectionMatrix();
    camara.lookAt(c.mira.x - L2, c.mira.alto ?? 1, c.mira.y - A2);
    const toma = recreo.toma?.(s).tipo;
    const fiesta = e.gol ?? null;
    estadio.animar(s, {
      salta: fiesta?.lado ?? (e.enRed ? gana : null), fuerza: fiesta ? Math.min(1, e.desdeGol * 3) : 0.8,
      brillan: Boolean(e.enRed || fiesta || toma === 'panoramica'), balon: e.enRed ? balon.position : null,
      quieto: calma, dentro: c.desde.y - A2 < estadio.dentroDe, camara,
    });
    if (fiesta) gana = fiesta.lado;
    foco.target.position.set(c.mira.x - L2, 0, c.mira.y - A2 + 4);
    foco.position.copy(foco.target.position).add(v.set(-26, 62, 34));
    pintor.render(escenario, camara);
    vigilar();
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
