// Luz volumétrica del 3D: haces que se ven en el aire desde los focos, el sol, el túnel y los cañones de la ceremonia.
// No se calcula la luz de verdad (un iPhone no podría): son conos transparentes con los bordes difuminados y algo de polvo,
// pintados en la tarjeta gráfica. Es solo decorado.
//   crearHaces(escenario, { luces, tiempo, ceremonia }) -> { animar(segundo, { fuerza, tunel, quieto }), penumbra(fuerza), apagar() }
import { ANCHO, LARGO } from '../directo/index.js';
import { AdditiveBlending, CylinderGeometry, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from '../terceros/three.js';
import { resplandor } from './estadio3d.js';

const [L2, A2] = [LARGO / 2, ANCHO / 2];
const ARRIBA = new Vector3(0, 1, 0);

function tela(color, opacidad) {
  const u = { uTiempo: { value: 0 }, uFuerza: { value: 0 } };
  const material = new MeshBasicMaterial({ color, opacity: opacidad, blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = `varying vec3 vMundo;\nvarying vec3 vNormalHaz;\nvarying vec3 vEje;\nvarying float vLargo;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      vMundo = (modelMatrix * vec4(position, 1.0)).xyz;
      vNormalHaz = mat3(modelMatrix) * vec3(normal.x, normal.y / dot(modelMatrix[1].xyz, modelMatrix[1].xyz), normal.z); // el cono va estirado
      vEje = normalize(modelMatrix[1].xyz);
      vLargo = uv.y;`);
    s.fragmentShader = `varying vec3 vMundo;\nvarying vec3 vNormalHaz;\nvarying vec3 vEje;\nvarying float vLargo;\nuniform float uTiempo;\nuniform float uFuerza;\n${s.fragmentShader}`.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 aCamara = cameraPosition - vMundo;
      float cerca = length(aCamara);
      vec3 mira = aCamara / cerca;
      vec3 deLado = mira - vEje * dot(mira, vEje); // así se ve igual desde cualquier ángulo
      float cruza = length(deLado);
      float borde = pow(max(dot(normalize(vNormalHaz), deLado / max(cruza, 0.001)), 0.0), 2.4) * smoothstep(0.05, 0.4, cruza); // más denso por el centro
      float baja = mix(0.5, 1.0, vLargo) * smoothstep(0.0, 0.22, vLargo); // se apaga al llegar al suelo
      float polvo = 0.84 + 0.16 * sin(vMundo.x * 0.55 + uTiempo * 0.5 + sin(vMundo.y * 0.7 - uTiempo * 0.35) * 1.6) * sin(vMundo.z * 0.4 + vMundo.y * 0.5 + uTiempo * 0.3);
      diffuseColor.a *= borde * baja * polvo * uFuerza * smoothstep(1.5, 9.0, cerca);`);
  };
  return { material, u };
}

export function crearHaces(escenario, { luces, tiempo = 'claro', ceremonia = false }) {
  const grupos = [];
  function grupo(color, opacidad, conos) {
    const { material, u } = tela(color, opacidad);
    const mallas = conos.map(([desde, hasta, r0, r1]) => {
      const m = new Mesh(new CylinderGeometry(r0, r1, 1, 24, 1, true), material);
      m.renderOrder = 4;
      apuntar(m, desde, hasta);
      escenario.add(m);
      return m;
    });
    const g = { mallas, u };
    grupos.push(g);
    return g;
  }
  const [de, a] = [new Vector3(), new Vector3()];
  function apuntar(m, desde, hasta) {
    de.set(...desde); a.set(...hasta);
    m.position.copy(de).add(a).multiplyScalar(0.5);
    a.sub(de).multiplyScalar(-1);
    m.scale.y = a.length();
    m.quaternion.setFromUnitVectors(ARRIBA, a.normalize());
  }

  const niebla = tiempo === 'claro' ? 1 : 1.35; // con el aire mojado se ven más
  // Focos: del borde de la cubierta al césped, cruzándose un poco.
  // Estrechos y separados: si se juntan, parecen niebla en vez de haces.
  const focos = luces.focos ? grupo('#dcebff', Math.min(1, 0.95 * luces.focos * niebla), [
    ...[-50, -30, -10, 10, 30, 50].map((x, n) => [[x, 28.2, -A2 - 23], [x + (n % 2 ? -9 : 9), -2, -12 + (n % 3) * 6], 0.35, 2.9]),
    ...[-1, 1].flatMap((s) => [-20, 0, 20].map((z, n) => [[s * (L2 + 24.5), 28.2, z], [s * (24 - n * 5), -2, z * 0.7 + 4], 0.35, 2.9])),
  ]) : null;
  // Sol: rayos paralelos que entran por encima de la cubierta.
  const [sx, sy, sz] = luces.sol;
  const sol = tiempo === 'claro' && luces.focos < 1 ? grupo(luces.foco[0], luces.focos ? 0.5 : 0.24, [[-34, -20], [-14, -4], [4, -24], [20, 2], [40, -16]].map(([x, z], n) => [[x + sx * 1.3, sy * 1.3, z + sz * 1.3], [x - sx * 0.12, -sy * 0.12, z - sz * 0.12], 1.3 + (n % 3) * 0.5, 2 + (n % 3) * 0.6])) : null;
  // Túnel: contraluz detrás de los equipos cuando salen.
  const boca = ceremonia ? null : grupo('#fff1d2', 0.5, [-2.8, 0, 2.8].map((x) => [[x, 3.9, -A2 - 7.2], [x * 1.9, -0.4, -A2 + 3.5], 0.6, 2.1]));
  const fondo = boca && new Mesh(new PlaneGeometry(13, 7), new MeshBasicMaterial({ map: resplandor(), color: '#ffe9c0', blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  if (fondo) { fondo.position.set(0, 2.1, -A2 - 6.6); fondo.renderOrder = 3; escenario.add(fondo); }
  // Ceremonia: cuatro cañones detrás del campeón, que se mecen despacio.
  const CANONES = [[-15, -1], [-7, 1], [7, -1], [15, 1]];
  const canones = ceremonia ? grupo('#ffe2a0', 0.5, CANONES.map(([x]) => [[x, 0, -16], [x, 30, -16], 0.35, 3.4])) : null;

  let encendidos = true;
  function animar(s, { fuerza = 1, tunel = 0, quieto = false } = {}) {
    const t = quieto ? 0 : s;
    for (const [g, cuanto] of [[focos, fuerza], [sol, fuerza], [boca, tunel], [canones, fuerza]]) {
      if (!g) continue;
      const luz = encendidos ? cuanto : 0;
      g.u.uTiempo.value = t;
      g.u.uFuerza.value = luz;
      for (const m of g.mallas) m.visible = luz > 0.01;
    }
    if (fondo) { fondo.visible = encendidos && tunel > 0; fondo.material.opacity = tunel * 0.9; }
    canones?.mallas.forEach((m, n) => { const [x, signo] = CANONES[n]; apuntar(m, [x, 0, -16], [x * 0.35 + Math.sin(t * 0.7 + n * 1.3) * 9 * signo, 27, -13], 0.35, 3.4); });
  }
  return { animar, penumbra: (fuerza) => (encendidos ? fuerza * luces.focos : 0), apagar() { encendidos = false; } };
}
