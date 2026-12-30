// La ceremonia en 3D: el once del campeón en el centro del campo, la copa arriba, confeti y fuegos artificiales.
//   crearCeremonia3d(lienzo, campeon, segundo) -> { pintar(segundos) -> cuántos cohetes han estallado, cerrar }
// Usa el mismo estadio y los mismos muñecos que el partido. Quien levanta la copa es el jugador con mejor nota.
import { AdditiveBlending, Color, CylinderGeometry, DoubleSide, Fog, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, SphereGeometry, Vector3, WebGLRenderer } from '../terceros/three.js';
import { CONFIG } from '../config.js';
import { crearAzar } from '../motor/index.js';
import { coloresPartido } from './campo2d.js';
import { vestir } from './campo3d.js';
import { TONOS, crearColor } from './color3d.js';
import { tubo } from './cuerpo3d.js';
import { LUCES, crearEstadio, crearLuces, lienzo as pintarLienzo, resplandor } from './estadio3d.js';
import { crearHaces } from './haces3d.js';
import { crearMunecos } from './muneco3d.js';
import { ALZA, manosCopa } from './posturas3d.js';

export { ALZA };
const ESCALA = CONFIG.directo.campo3d.escala;
const [CONFETI, COHETES, CHISPAS, CADA] = [420, 8, 40, 0.8];
const suave = (v) => { const q = Math.max(0, Math.min(1, v)); return q * q * (3 - 2 * q); };
const mezclar = (x, y, p) => x + (y - x) * p;

// Copa de diseño propio, con la base en el origen.
function crearCopa() {
  const oro = new MeshStandardMaterial({ color: '#ffc73d', emissive: '#7a4a00', roughness: 0.24, metalness: 0.45, side: DoubleSide });
  const partes = [];
  const anadir = (g, m = oro) => { const x = new Mesh(g, m); x.castShadow = true; partes.push(x); return x; };
  anadir(new CylinderGeometry(0.1, 0.115, 0.08, 24), new MeshStandardMaterial({ color: '#14201b', roughness: 0.5 })).geometry.translate(0, 0.04, 0);
  anadir(tubo([[0.08, 0.085, 0.085], [0.105, 0.075, 0.075], [0.13, 0.034, 0.034], [0.19, 0.026, 0.026], [0.215, 0.044, 0.044], [0.235, 0.03, 0.03], [0.27, 0.075, 0.075], [0.34, 0.125, 0.125], [0.43, 0.15, 0.15], [0.52, 0.158, 0.158], [0.535, 0.17, 0.17]], 28));
  for (const s of [-1, 1]) for (let k = 0; k <= 12; k++) { // asas
    const a = -1.25 + (k / 12) * 2.6;
    anadir(new SphereGeometry(0.02, 8, 6)).geometry.translate(s * (0.13 + Math.cos(a) * 0.105), 0.41 + Math.sin(a) * 0.1, 0);
  }
  return partes;
}

export function crearCeremonia3d(lienzo, campeon, segundo) {
  const pintor = new WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' });
  pintor.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  pintor.shadowMap.enabled = true;
  const escenario = new Scene();
  const cielo = new Color('#081019');
  escenario.background = cielo;
  escenario.fog = new Fog(cielo, 120, 280);
  const foco = crearLuces(escenario);
  foco.target.position.set(0, 0, 0);
  foco.position.set(-18, 46, 40);
  const estadio = crearEstadio(escenario, { a: campeon, b: segundo });
  const haces = crearHaces(escenario, { luces: LUCES.noche, ceremonia: true });
  const colores = coloresPartido(campeon, segundo);
  const negro = { camiseta: colores.arbitro, detalle: '#e9edf0', pantalon: '#15181b', medias: '#15181b', dorsal: '', nombre: '', tinta: '#fff', botas: '#15181b' };
  const vestidos = vestir(campeon, 'a', colores);
  const munecos = crearMunecos(escenario, [...vestidos, ...vestir(segundo, 'b', colores), negro], ESCALA);
  const copa = crearCopa();
  escenario.add(...copa);

  // Cartel detrás del equipo, con las letras por encima de la copa.
  const cartel = new Mesh(new PlaneGeometry(9.6, 3.6), new MeshBasicMaterial({ map: pintarLienzo(1024, 384, (g, w, h) => {
    g.fillStyle = '#0a1712'; g.fillRect(0, 0, w, h);
    campeon.colores.slice(0, 3).forEach((c, i, l) => { g.fillStyle = c; g.fillRect((i * w) / l.length, h - 22, w / l.length + 1, 22); });
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd35a';
    g.font = `800 126px ${getComputedStyle(document.body).fontFamily}`;
    g.fillText('CAMPEÓN', w / 2, 84, w - 60);
  }) }));
  cartel.position.set(0, 4.5, -3.4);
  escenario.add(cartel);
  for (const x of [-4.6, 4.6]) { const pie = new Mesh(new CylinderGeometry(0.07, 0.07, 4, 8), new MeshStandardMaterial({ color: '#28343b' })); pie.position.set(x, 2, -3.45); escenario.add(pie); }

  // Sitios: el que levanta la copa delante, los demás en dos filas; los rivales, detrás de la cámara.
  const azar = crearAzar('ceremonia');
  const mejor = campeon.titulares.reduce((m, j, i, l) => (j.nota > l[m].nota ? i : m), 0);
  const FIESTA = ['salta', 'puno', 'salta', 'brazos'];
  let lugar = 0;
  const gente = Array.from({ length: 23 }, (_, i) => {
    const quieto = { vx: 0, vz: 0, haciaX: 0, haciaZ: 1 };
    if (i === mejor) return { ...quieto, x: 0, z: 1.5, tipo: 'copa', fase: 0 };
    if (i > 10) return { ...quieto, x: (i - 16) * 2, z: 31, tipo: null };
    const [fila, n] = [lugar % 2, Math.floor(lugar / 2)];
    lugar++;
    return { ...quieto, x: (n - 2) * 1.6 + (fila ? 0.45 : -0.45), z: fila ? -1.7 : 0, tipo: FIESTA[n % 4], fase: azar() * 1.2 };
  });

  // Confeti
  const tonos = [...campeon.colores, '#ffd35a', '#ffffff'];
  const confeti = new InstancedMesh(new PlaneGeometry(0.13, 0.075), new MeshBasicMaterial({ side: DoubleSide }), CONFETI);
  const papeles = Array.from({ length: CONFETI }, (_, n) => { confeti.setColorAt(n, new Color(tonos[n % tonos.length])); return { x: (azar() - 0.5) * 15, z: (azar() - 0.5) * 13 + 2, retraso: azar() * 5, cae: 1.5 + azar() * 1.1, giro: 2 + azar() * 5, fase: azar() * 6 }; });
  // Fuegos artificiales, por encima de la cubierta.
  const chispas = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: resplandor(), blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false }), COHETES * CHISPAS);
  const cohetes = Array.from({ length: COHETES }, (_, n) => {
    const color = new Color(n % 3 === 2 ? '#ffd35a' : n % 3 ? '#ffffff' : campeon.colores.find((c) => { const k = new Color(c); return k.r + k.g + k.b > 0.25; }) ?? '#ffd35a');
    const rayos = Array.from({ length: CHISPAS }, (_x, k) => {
      chispas.setColorAt(n * CHISPAS + k, color);
      const [u, a] = [azar() * 2 - 1, azar() * Math.PI * 2];
      const r = Math.sqrt(1 - u * u);
      const v = 9 + azar() * 3;
      return [Math.cos(a) * r * v, u * v, Math.sin(a) * r * v];
    });
    return { x: ((n * 0.618) % 1 - 0.5) * 44, y: 43 + ((n * 0.377) % 1) * 17, z: -56, rayos };
  });
  for (const m of [confeti, chispas]) { m.frustumCulled = false; escenario.add(m); }
  chispas.renderOrder = 5;

  const color = crearColor(escenario, TONOS.ceremonia); // con todo ya en el escenario
  const camara = new PerspectiveCamera(45, 1, 0.5, 400);
  const [matriz, giro] = [new Matrix4(), new Matrix4()];
  const v = new Vector3();
  const nada = new Vector3(0, 0, 0);
  let [tamano, antes, reloj, cuadros, lentos] = ['', -1, performance.now(), 0, 0];

  function pintar(t) {
    const [w, h] = [lienzo.clientWidth, lienzo.clientHeight];
    if (!w || !h || pintor.getContext().isContextLost()) return 0;
    if (tamano !== `${w}x${h}`) { tamano = `${w}x${h}`; pintor.setSize(w, h, false); camara.aspect = w / h; }
    const alzada = suave((t - ALZA + 0.3) / 0.8);
    const fiesta = t - ALZA;
    munecos.mover(gente.map((q) => ({
      ...q,
      gesto: q.tipo === 'copa' ? { tipo: 'copa', t, miraX: 0, miraZ: 1 }
        : q.tipo && fiesta > q.fase * 0.25 ? { tipo: q.tipo, t: fiesta + q.fase, miraX: 0, miraZ: 1 }
          : { tipo: 'alerta', t: t * 2.2 + (q.fase ?? 0) * 3, miraX: 0, miraZ: 1 },
    })), antes < 0 ? -1 : t - antes);
    antes = t;
    const m = manosCopa(t);
    const alto = ESCALA * vestidos[mejor].alto;
    const quien = gente[mejor];
    for (const x of copa) { x.position.set(quien.x, m.y * alto, quien.z + m.z * alto); x.scale.setScalar(ESCALA); x.rotation.y = fiesta > 0 ? Math.sin(fiesta * 0.9) * 0.4 : 0; }

    // La cámara espera cerca de la copa y se abre cuando sube, siempre moviéndose despacio.
    const lejos = mezclar(5.6, 11.5, suave((t - ALZA) / 1.8));
    const angulo = mezclar(0.32 - t * 0.12, Math.sin(fiesta * 0.22) * 0.42, suave((t - ALZA) / 1.8));
    const ancho = mezclar(4.4, 8.8, suave((t - ALZA) / 1.8));
    camara.fov = Math.max(34, (2 * Math.atan(ancho / 2 / camara.aspect / lejos) * 180) / Math.PI);
    camara.position.set(Math.sin(angulo) * lejos, mezclar(2.3, 1.9, alzada), 1.5 + Math.cos(angulo) * lejos);
    camara.lookAt(0, mezclar(2.1, 3.4, alzada), 0);
    camara.updateProjectionMatrix();
    camara.updateMatrixWorld();

    papeles.forEach((q, n) => {
      const pasa = fiesta - q.retraso * 0.35;
      if (pasa < 0) matriz.makeTranslation(0, -5, 0).scale(nada);
      else {
        const y = 8.5 - (((pasa + q.retraso) * q.cae) % 8.5);
        matriz.makeTranslation(q.x + Math.sin(pasa * 1.6 + q.fase) * 0.5, y, q.z).multiply(giro.makeRotationY(pasa * q.giro)).multiply(giro.makeRotationX(pasa * q.giro * 0.8 + q.fase));
      }
      confeti.setMatrixAt(n, matriz);
    });
    confeti.instanceMatrix.needsUpdate = true;
    cohetes.forEach((q, n) => {
      const ciclo = COHETES * CADA;
      const desde = fiesta - 0.5 - n * CADA;
      const pasa = desde < 0 ? -1 : desde % ciclo;
      const u = pasa / 1.9;
      q.rayos.forEach(([x, y, z], k) => {
        if (pasa < 0 || u >= 1) matriz.makeTranslation(0, -50, 0).scale(nada);
        else {
          const abre = 1 - (1 - u) ** 3; // sale disparado y se frena
          const brilla = (1 - u) * 2.6 + 0.2;
          matriz.makeRotationFromQuaternion(camara.quaternion).setPosition(q.x + x * abre, q.y + y * abre - 5 * u * u, q.z + z * abre).scale(v.set(brilla, brilla, brilla));
        }
        chispas.setMatrixAt(n * CHISPAS + k, matriz);
      });
    });
    chispas.instanceMatrix.needsUpdate = true;
    estadio.animar(t, { penumbra: haces.penumbra(alzada) * 0.35, salta: fiesta > 0 ? 'a' : null, fuerza: suave(fiesta / 0.5), brillan: true, dentro: true, camara });
    color.ajustar(1, CONFIG.directo.campo3d.color.bordes * 0.7);
    haces.animar(t, { fuerza: mezclar(0.35, 1, alzada) }); // se encienden al subir la copa
    pintor.render(escenario, camara);

    // Si va a tirones, menos nitidez y sin sombras.
    const ahora = performance.now();
    if (ahora - reloj < 400) { cuadros++; if (ahora - reloj > 36) lentos++; }
    reloj = ahora;
    if (cuadros === 12 && lentos > 8) estadio.hierba.apagar(); // el relieve del césped, lo primero
    if (cuadros === 50 && lentos > 28) { estadio.hierba.apagar(); haces.apagar(); color.apagar(); pintor.setPixelRatio(1); foco.castShadow = false; tamano = ''; }
    return Math.max(0, Math.floor((fiesta - 0.5) / CADA) + 1);
  }
  function cerrar() {
    escenario.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
    pintor.dispose();
    pintor.forceContextLoss();
  }
  return { pintar, cerrar };
}
