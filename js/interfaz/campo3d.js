// Visor 3D del directo: estadio, futbolistas, balón y las cámaras de js/directo/camara.js.
// Igual que el 2D, NO decide nada: dibuja lo que calcula js/directo/. Se carga solo si el usuario elige el 3D.
// Enseña el resumen (js/directo/resumen.js): solo jugadas que acaban en remate, y cada gol repetido a cámara lenta.
//   crearVisor3d(lienzo, recreo, a, b, { colores, parametros, semilla, alPerder }) -> { pintar(segundo), enPantalla, cerrar }
import { ANCHO, LARGO, crearCamara, elegirAmbiente } from '../directo/index.js';
import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Fog, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, SRGBColorSpace, Scene, SphereGeometry, Vector3, WebGLRenderer } from '../terceros/three.js';
import { aspecto, dibujoCamiseta } from './aspecto3d.js';
import { distancia, texto } from './campo2d.js';
import { nombreEnCampo } from './componentes.js';
import { TONOS, crearColor, retocar } from './color3d.js';
import { LUCES, crearCielo, crearEstadio, crearLuces, crearTiempo } from './estadio3d.js';
import { crearHaces } from './haces3d.js';
import { crearMunecos, manchon } from './muneco3d.js';

const [L2, A2] = [LARGO / 2, ANCHO / 2];
const BOTAS = ['#15181b', '#f2f4f5', '#15181b', '#e8562f', '#1f8fe0', '#d8e639'];
const PASO = 0.12; // segundos para medir la velocidad de cada uno

function texturaBalon(fondo) {
  const c = document.createElement('canvas');
  [c.width, c.height] = [128, 64];
  const g = c.getContext('2d');
  g.fillStyle = fondo;
  g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#1a2024';
  for (const [x, y] of [[0, 32], [43, 32], [85, 32], [128, 32], [21, 14], [64, 14], [107, 14], [21, 50], [64, 50], [107, 50]]) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

// Qué lleva puesto cada titular. El pantalón, con otro color del club si no se confunde con el césped.
// liso: sin dibujo en la camiseta.
export function vestir(e, lado, colores, liso = false) {
  const camiseta = colores[lado];
  const pantalon = [...e.colores, '#ffffff', '#15151a'].find((c) => distancia(c, camiseta) > 60 && distancia(c, '#2f8545') > 60) ?? '#ffffff';
  const estampado = (i, c) => {
    const d = i && !liso ? dibujoCamiseta(e, c) : { dibujo: 'liso' };
    return { ...d, ...(!['liso', 'mangas'].includes(d.dibujo) && { borde: texto(c) === '#ffffff' ? '#10181f' : '#ffffff' }) };
  };
  return e.titulares.map((j, i) => {
    const c = i ? camiseta : colores.porteros[lado];
    const detalle = [...e.colores, '#ffffff', '#15151a'].find((x) => distancia(x, c) > 60) ?? '#ffffff';
    return { camiseta: c, detalle, pantalon: i ? pantalon : '#15181b', medias: c, dorsal: String(j.dorsal ?? ''), nombre: nombreEnCampo(j).toLocaleUpperCase('es'), tinta: texto(c), ...estampado(i, c), ...aspecto(j.id ?? j.nombre, !i), guantes: i ? undefined : '#eef2f4', botas: BOTAS[(i * 5 + (lado === 'a' ? 0 : 2)) % BOTAS.length] };
  });
}

// Si los dos llevan los mismos colores al revés (rojo y blanco contra blanco y rojo), quien va a rayas, aros o cuadros juega de liso.
export function vestirPartido(a, b, colores) {
  const [x, y] = [dibujoCamiseta(a, colores.a), dibujoCamiseta(b, colores.b)];
  const cruzados = [x, y].every((d) => d.dibujo !== 'liso') && distancia(x.segundo, colores.b) < 60 && distancia(y.segundo, colores.a) < 60;
  const liso = (d) => cruzados && ['rayas', 'aros', 'cuadros'].includes(d.dibujo);
  return [...vestir(a, 'a', colores, liso(x)), ...vestir(b, 'b', colores, liso(y))];
}

export function crearVisor3d(lienzo, recreo, a, b, { colores, parametros: p, semilla = '', cartas = [], alPerder }) {
  const ambiente = elegirAmbiente(semilla, p.ambiente);
  const luces = LUCES[ambiente.tiempo === 'claro' ? ambiente.hora : `${ambiente.hora}Cubierto`];
  const pintor = new WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' });
  pintor.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const escenario = new Scene();
  const tono = TONOS[ambiente.tiempo === 'claro' ? ambiente.hora : 'cubierto'];
  escenario.background = crearCielo({ cielo: luces.cielo.map((c) => `rgb(${retocar([1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16) / 255), tono, p.color.juego).map((n) => Math.round(n * 255))})`) });
  escenario.fog = new Fog(luces.niebla, 120, 260);
  const foco = crearLuces(escenario, luces);
  pintor.shadowMap.enabled = true;
  const estadio = crearEstadio(escenario, { a, b, luces, tiempo: ambiente.tiempo });
  const tiempo = crearTiempo(escenario, ambiente.tiempo);
  const haces = crearHaces(escenario, { luces, tiempo: ambiente.tiempo });

  const munecos = crearMunecos(escenario, [...vestirPartido(a, b, colores), ...Array.from({ length: 3 }, () => ({ camiseta: colores.arbitro, detalle: '#e9edf0', pantalon: '#15181b', medias: '#15181b', dorsal: '', nombre: '', tinta: '#fff', botas: '#15181b' }))], p.escala);
  // Lo que llevan en la mano: la tarjeta del árbitro y las banderas de los jueces de línea.
  const enMano = (forma, color) => { const m = new Mesh(forma, new MeshBasicMaterial({ color, side: DoubleSide })); m.matrixAutoUpdate = false; m.frustumCulled = false; escenario.add(m); return m; };
  const tarjeta = enMano(new BoxGeometry(0.17, 0.24, 0.012).translate(0, -0.44, 0), '#ffd400');
  const banderas = [0, 1].map(() => [enMano(new BoxGeometry(0.022, 0.62, 0.022).translate(0, -0.55, 0), '#f2f4f5'), enMano(new PlaneGeometry(0.42, 0.32).translate(0.21, -0.7, 0), '#ff5a1f')]);
  const estela = crearEstela(escenario);
  // La línea del fuera de juego, como en la televisión.
  const raya = new Mesh(new PlaneGeometry(0.22, ANCHO).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#e4ff3a', transparent: true, opacity: 0.85, depthWrite: false }));
  raya.position.y = 0.03;
  raya.renderOrder = 1;
  escenario.add(raya);

  const RADIO = 0.2 * p.escala;
  const balon = new Mesh(new SphereGeometry(RADIO, 18, 14), new MeshStandardMaterial({ map: texturaBalon(ambiente.tiempo === 'nieve' ? '#ff8a2b' : '#ffffff'), roughness: ambiente.tiempo === 'lluvia' ? 0.18 : 0.45, emissive: '#2c2f31' }));
  const sombra = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: manchon(), color: '#04120a', transparent: true, depthWrite: false }));
  sombra.renderOrder = 1;
  // Aro bajo quien lleva el balón, como en el 2D.
  const aro = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: anillo(), transparent: true, depthWrite: false }));
  aro.renderOrder = 1;
  balon.castShadow = true;
  escenario.add(balon, sombra, aro);
  // Aro del color de su carta bajo cada jugador que lleva una (modo Rachas); el de diamante late.
  const aros = cartas.map(({ i, color: tinta, brilla }) => {
    const malla = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: anillo('#ffffff'), color: tinta, transparent: true, depthWrite: false }));
    malla.renderOrder = 1;
    escenario.add(malla);
    return { i, brilla, malla };
  });

  const camara = new PerspectiveCamera(20, 1.5, 1, 400);
  const tele = crearCamara(recreo, p);
  const eje = new Vector3();
  const v = new Vector3();
  const manos = new Matrix4();
  // Cada juez de línea, a la altura del penúltimo rival en su medio campo: el de enfrente, el derecho; el de aquí, el izquierdo.
  const ultimos = (e, derecha) => {
    const suyo = (e.a[0].x > e.b[0].x) === derecha ? e.a : e.b;
    const x = suyo.map((q) => (derecha ? q.x : LARGO - q.x)).sort((q, w) => w - q)[1];
    const y = Math.max(L2 + 0.5, Math.min(LARGO - 1, x));
    return derecha ? y : LARGO - y;
  };
  const linier = (e, n) => e.liniers?.[n] ?? { x: ultimos(e, !n), y: n ? ANCHO + 1.2 : -1.2 };
  let antes = null;
  let plano = null;
  const color = crearColor(escenario, tono); // con todo ya en el escenario
  let tamano = '';
  let cuadro = null;
  let gana = null; // quién ha marcado el último gol visto
  // Si el dispositivo no llega a unos 30 dibujos por segundo, se baja la calidad: primero los haces de luz y el tono de color, luego el relieve del césped, la nitidez y las sombras.
  const rebajas = [() => haces.apagar(), () => color.apagar(), () => estadio.hierba.apagar(), () => pintor.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1)), () => { foco.castShadow = false; }, () => pintor.setPixelRatio(1)];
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
    anadir(e.arbitro, atras.arbitro, delante.arbitro, e.arbitro.gesto ?? null);
    for (const n of [0, 1]) { const q = linier(e, n); anadir(q, linier(atras, n), linier(delante, n), q.gesto ?? null); }
    munecos.mover(gente, antes === null ? -1 : s - antes);
    antes = s;
    tarjeta.visible = e.arbitro.gesto?.tipo === 'tarjeta' && e.arbitro.gesto.t > 0.2;
    if (tarjeta.visible) { munecos.mano(22, tarjeta.matrix); tarjeta.matrixWorldNeedsUpdate = true; }
    banderas.forEach((piezas, n) => { munecos.mano(23 + n, manos); for (const m of piezas) { m.matrix.copy(manos); m.matrixWorldNeedsUpdate = true; } });
    raya.visible = Number.isFinite(e.lineaFuera);
    if (raya.visible) raya.position.x = e.lineaFuera - L2;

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

    for (const { i, brilla, malla } of aros) { malla.position.set(e.a[i].x - L2, 0.045, e.a[i].y - A2); malla.scale.setScalar(p.escala * (brilla && !calma ? 2.35 + Math.sin(s * 5) * 0.2 : 2.3)); }

    const c = tele(s, w);
    camara.position.set(c.desde.x - L2, c.desde.alto, c.desde.y - A2);
    const lejos = Math.hypot(c.desde.x - c.mira.x, c.desde.alto - (c.mira.alto ?? 0), c.desde.y - c.mira.y);
    camara.fov = (2 * Math.atan(c.ancho / 2 / camara.aspect / lejos) * 180) / Math.PI;
    camara.updateProjectionMatrix();
    camara.lookAt(c.mira.x - L2, c.mira.alto ?? 1, c.mira.y - A2);
    estela.pintar(calma ? [] : recreo.estela?.(s) ?? [], RADIO, camara);
    const toma = recreo.toma?.(s).tipo;
    const fiesta = e.gol ?? null;
    const luz = p.haces[{ tele: 'juego', salida: 'cine', panoramica: 'cine' }[toma] ?? 'cerca'];
    color.ajustar(toma && toma !== 'tele' ? p.color.cine : p.color.juego, toma && toma !== 'tele' ? p.color.bordes : 0);
    haces.animar(s, { fuerza: luz, tunel: toma === 'salida' ? 1 : 0, quieto: calma });
    estadio.animar(s, { penumbra: haces.penumbra(luz) * p.haces.penumbra,
      salta: fiesta?.lado ?? (e.enRed ? gana : e.saliendo ? 'todos' : null), fuerza: fiesta ? Math.min(1, e.desdeGol * 3) : e.saliendo ? 0.45 : 0.8,
      brillan: Boolean(e.enRed || fiesta || ['panoramica', 'salida'].includes(toma)), balon: e.enRed ? balon.position : null,
      quieto: calma, dentro: c.desde.y - A2 < estadio.dentroDe, camara,
    });
    if (fiesta) gana = fiesta.lado;
    foco.target.position.set(c.mira.x - L2, 0, c.mira.y - A2 + 4);
    foco.position.copy(foco.target.position).add(v.set(...luces.sol));
    tiempo?.mover(s, c.mira.x - L2, c.mira.y - A2, calma);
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
    escenario.background.dispose();
    lienzo.removeEventListener('webglcontextlost', perdido);
    escenario.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
    pintor.dispose();
    pintor.forceContextLoss(); // el iPhone solo deja unos pocos visores abiertos a la vez
  }
  return { pintar, enPantalla, cerrar };
}

// Cinta de luz detrás del balón en los tiros fuertes: ancha y clara junto al balón, y se apaga hacia atrás.
function crearEstela(escenario) {
  const MAX = 11;
  const g = new BufferGeometry();
  const [pos, col] = [new Float32Array(MAX * 6), new Float32Array(MAX * 6)];
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('color', new BufferAttribute(col, 3));
  const idx = [];
  for (let k = 0; k < MAX - 1; k++) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 2, k * 2 + 1, k * 2 + 3);
  g.setIndex(idx);
  const malla = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, blending: AdditiveBlending, transparent: true, depthWrite: false, side: DoubleSide, fog: false }));
  malla.frustumCulled = false;
  malla.renderOrder = 5;
  escenario.add(malla);
  const [sigue, mira, ancho] = [new Vector3(), new Vector3(), new Vector3()];
  const tono = new Color('#dfefff');
  return {
    pintar(puntos, radio, camara) {
      malla.visible = puntos.length > 1;
      if (!malla.visible) return;
      const q = puntos.map((w) => [w.x - L2, radio + w.alto * 5, w.y - A2]);
      for (let k = 0; k < MAX; k++) {
        const n = Math.min(k, q.length - 1);
        const [p0, p1] = [q[Math.max(0, n - 1)], q[Math.min(q.length - 1, n + 1)]];
        sigue.set(p0[0] - p1[0], p0[1] - p1[1], p0[2] - p1[2]);
        mira.set(camara.position.x - q[n][0], camara.position.y - q[n][1], camara.position.z - q[n][2]);
        const queda = 1 - n / (q.length - 1);
        ancho.crossVectors(sigue, mira).normalize().multiplyScalar(radio * (0.25 + 0.65 * queda));
        const luz = 0.5 * queda ** 1.4;
        for (const [m, signo] of [[k * 6, 1], [k * 6 + 3, -1]]) {
          pos[m] = q[n][0] + ancho.x * signo; pos[m + 1] = q[n][1] + ancho.y * signo; pos[m + 2] = q[n][2] + ancho.z * signo;
          col[m] = tono.r * luz; col[m + 1] = tono.g * luz; col[m + 2] = tono.b * luz;
        }
      }
      g.attributes.position.needsUpdate = true;
      g.attributes.color.needsUpdate = true;
    },
  };
}

function anillo(color = '#e4ff3a') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.strokeStyle = color;
  g.lineWidth = 11;
  g.beginPath(); g.arc(64, 64, 55, 0, 7); g.stroke();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
