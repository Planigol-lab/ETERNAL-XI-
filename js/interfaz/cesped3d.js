// Césped con volumen para el 3D. El campo sigue siendo un plano: el relieve se calcula en cada punto de la pantalla
// siguiendo la mirada entre las briznas (como un hueco en una tela), con sombra al pie, puntas claras y las franjas del segado
// cambiando de tono según desde dónde se miren.
// Las medidas están en CONFIG.directo.campo3d.hierba.
//   ponerHierba(material, sol)  -> le añade el relieve a la tela del campo; devuelve { apagar() }, por si el dispositivo va lento
import { CONFIG } from '../config.js';
import { ANCHO, LARGO } from '../directo/index.js';
import { CanvasTexture, RepeatWrapping, Vector3 } from '../terceros/three.js';
import { crearAzar } from '../motor/index.js';

// Mosaico que se repite sin costuras. Rojo: altura de la brizna; verde: tono propio de cada una.
function mosaico() {
  const L = 512;
  const c = document.createElement('canvas');
  c.width = c.height = L;
  const g = c.getContext('2d');
  const azar = crearAzar('briznas');
  g.fillStyle = 'rgb(20,128,0)';
  g.fillRect(0, 0, L, L);
  g.lineCap = 'round';
  const TOTAL = 5200;
  for (let i = 0; i < TOTAL; i++) { // las últimas, más altas, quedan por encima
    const alto = 40 + (i / TOTAL) * 215;
    const [x, y] = [azar() * L, azar() * L];
    const giro = azar() * Math.PI * 2;
    const largo = 8 + azar() * 13;
    const [dx, dy] = [Math.cos(giro) * largo, Math.sin(giro) * largo];
    const tono = Math.round(70 + azar() * 150);
    for (const ox of [-L, 0, L]) for (const oy of [-L, 0, L]) {
      if (x + ox < -30 || x + ox > L + 30 || y + oy < -30 || y + oy > L + 30) continue;
      for (const [parte, ancho] of [[0.55, 4.2], [1, 2.4]]) { // de la base a la punta
        g.strokeStyle = `rgb(${Math.round(alto * parte)},${tono},0)`;
        g.lineWidth = ancho;
        g.beginPath();
        g.moveTo(x + ox + dx * (parte === 1 ? 0.35 : 0), y + oy + dy * (parte === 1 ? 0.35 : 0));
        g.lineTo(x + ox + dx * parte, y + oy + dy * parte);
        g.stroke();
      }
    }
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 2;
  return t;
}

const { alto, pasos: PASOS } = CONFIG.directo.campo3d.hierba;
export const FUERA = 9; // metros de césped alrededor del campo

export function ponerHierba(material, sol) {
  const u = { uHierba: { value: mosaico() }, uSol: { value: new Vector3(...sol).normalize() }, uHierbaPuesta: { value: 1 }, uAlto: { value: alto } };
  const antes = material.onBeforeCompile;
  material.onBeforeCompile = (s, pintor) => {
    antes.call(material, s, pintor);
    Object.assign(s.uniforms, u);
    s.vertexShader = `varying vec3 vSuelo;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSuelo = position;');
    s.fragmentShader = `varying vec3 vSuelo;
uniform sampler2D uHierba;
uniform vec3 uSol;
uniform float uHierbaPuesta;
uniform float uAlto;
${s.fragmentShader}`.replace('#include <map_fragment>', `
  float metros = length(fwidth(vSuelo.xz)); // las derivadas, fuera del "if"
  vec2 dx = dFdx(vSuelo.xz), dy = dFdy(vSuelo.xz);
  if (uHierbaPuesta < 0.5) {
    // Sin relieve: solo el dibujo de las briznas, con el mismo verde de conjunto.
    vec4 liso = texture2D(map, vMapUv);
    vec4 brizna = textureGrad(uHierba, vSuelo.zx * 0.13, dx.yx * 0.13, dy.yx * 0.13);
    liso.rgb *= mix(vec3(0.62, 0.72, 0.42) * (0.7 + brizna.r * 0.9), vec3(1.0), smoothstep(0.35, 0.6, min(liso.r, liso.b)));
    diffuseColor *= liso;
  } else {
  vec3 mira = normalize(vSuelo - cameraPosition);
  // Cuanto más lejos, matas más grandes: si no, a distancia solo se vería un verde liso.
  float lejos = smoothstep(0.012, 0.05, metros);
  float hondo = uAlto * mix(0.6, 1.5, lejos);
  vec2 p = vSuelo.xz;
  vec2 baja = mira.xz / max(0.3, -mira.y) * hondo / ${PASOS}.0;
  #define CERCA(v) textureGrad(uHierba, (v) * 0.42, dx * 0.42, dy * 0.42)
  #define LEJOS(v) textureGrad(uHierba, (v).yx * 0.13, dx.yx * 0.13, dy.yx * 0.13)
  float nivel = 1.0;
  vec2 q = p;
  #define ALTURA(v) (lejos < 0.02 ? CERCA(v).r : lejos > 0.98 ? LEJOS(v).r : mix(CERCA(v).r, LEJOS(v).r, lejos))
  float h = ALTURA(q);
  float previa = h;
  for (int i = 0; i < ${PASOS}; i++) {
    if (h >= nivel) break;
    previa = h;
    nivel -= 1.0 / ${PASOS}.0;
    q += baja;
    h = ALTURA(q);
  }
  // Punto exacto entre los dos últimos pasos, para que no se vean escalones.
  if (nivel < 1.0) {
    float pasado = h - nivel, faltaba = nivel + 1.0 / ${PASOS}.0 - previa;
    float vuelta = clamp(pasado / max(0.001, pasado + faltaba), 0.0, 1.0);
    q -= baja * vuelta;
    h = mix(h, previa, vuelta);
  }
  // Sombra que se dan unas briznas a otras.
  float tapa = ALTURA(q + uSol.xz / max(0.35, uSol.y) * hondo * 0.45);
  float sombraHierba = clamp(1.0 - (tapa - h) * 1.5, 0.45, 1.25);
  float tono = mix(CERCA(q).g, LEJOS(q).g, lejos);
  float manchas = textureGrad(uHierba, p * 0.0071, dx * 0.0071, dy * 0.0071).g + textureGrad(uHierba, p.yx * 0.0193 + 0.37, dx.yx * 0.0193, dy.yx * 0.0193).g - 1.14;
  vec2 borde = (q - p + (vec2(tono, h) - 0.5) * 0.07 * (1.0 - lejos * 0.35));
  #define A_CAMPO vec2(${(1 / (LARGO + 2 * FUERA)).toFixed(6)}, ${(1 / (ANCHO + 2 * FUERA)).toFixed(6)})
  vec4 colorCampo = textureGrad(map, vMapUv + vec2(borde.x, -borde.y) * A_CAMPO, vec2(dx.x, -dx.y) * A_CAMPO, vec2(dy.x, -dy.y) * A_CAMPO);
  float claro = mix(0.45, 1.6, h) * sombraHierba;
  colorCampo.rgb *= claro;
  // Puntas algo amarillas, raíces frías.
  float blanco = smoothstep(0.35, 0.6, min(colorCampo.r, colorCampo.b));
  colorCampo.rgb *= mix(vec3(1.0), mix(vec3(0.86, 0.95, 0.9), vec3(1.22, 1.03, 0.62), clamp(tono * 0.75 + h * 0.35 + manchas * 0.9, 0.0, 1.0)), 1.0 - blanco);
  colorCampo.rgb *= 1.0 + manchas * 0.5;
  diffuseColor *= colorCampo;
  }`);
  };
  return { apagar() { u.uHierbaPuesta.value = 0; } };
}
