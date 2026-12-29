// Tono de color del 3D («color grading»), como en el cine o en la tele: contraste, saturación, un tinte para las sombras y
// otro para las luces, y los bordes algo oscuros en las tomas de cine. Es solo decorado.
// Se retoca cada color a la vez que se dibuja, sin una segunda pasada sobre la imagen, para que el iPhone no lo note.
//   crearColor(escenario, tono) -> { ajustar(fuerza, bordes), apagar() }   Llamar cuando ya esté todo en el escenario.
//   retocar([r, g, b], tono, fuerza) -> [r, g, b]                         La misma cuenta, de 0 a 1 (para el cielo).
import { AdditiveBlending, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from '../terceros/three.js';

// sombras: lo que se suma a lo oscuro; luces: por cuánto se multiplica lo claro. Suaves: una camiseta blanca sigue blanca.
export const TONOS = {
  noche: { contraste: 0.42, saturacion: 0.9, sombras: [-0.012, 0.006, 0.05], luces: [1.03, 1, 0.95] },
  dia: { contraste: 0.2, saturacion: 0.96, sombras: [0, 0.004, 0.014], luces: [1.02, 1, 0.97] },
  atardecer: { contraste: 0.24, saturacion: 0.9, sombras: [0.014, 0, 0.055], luces: [1.01, 1.01, 0.97] },
  cubierto: { contraste: 0.26, saturacion: 0.86, sombras: [-0.008, 0.008, 0.03], luces: [0.96, 1, 1.03] }, // lluvia y nieve
  ceremonia: { contraste: 0.42, saturacion: 0.98, sombras: [0.014, 0, 0.034], luces: [1.08, 1.01, 0.86] },
};

const LUMA = [0.2126, 0.7152, 0.0722];
const limitar = (v) => Math.max(0, Math.min(1, v));
const hacia = (x, y, p) => x + (y - x) * p;

export function retocar(color, t, fuerza = 1) {
  const l = color.reduce((n, v, i) => n + v * LUMA[i], 0);
  return color.map((v, i) => {
    let c = limitar(hacia(l, v, hacia(1, t.saturacion, fuerza)));
    c = hacia(c, c * c * (3 - 2 * c), t.contraste * fuerza);
    return limitar(c * hacia(1, t.luces[i], l * fuerza) + t.sombras[i] * fuerza * (1 - l) ** 2);
  });
}
const FORMULA = `
  {
    vec3 c = gl_FragColor.rgb;
    float l = clamp(dot(c, vec3(${LUMA.join(', ')})), 0.0, 1.0);
    c = clamp(mix(vec3(l), c, uSatCon.x), 0.0, 1.0);
    c = mix(c, c * c * (3.0 - 2.0 * c), uSatCon.y);
    gl_FragColor.rgb = clamp(c * mix(vec3(1.0), uLuces, l) + uSombras * (1.0 - l) * (1.0 - l), 0.0, 1.0);
  }`;

export function crearColor(escenario, tono) {
  const u = { uSatCon: { value: new Vector3(1, 0, 0) }, uSombras: { value: new Vector3() }, uLuces: { value: new Vector3(1, 1, 1) } };
  const materiales = new Set();
  escenario.traverse((o) => { if (o.material) materiales.add(o.material); });
  for (const m of materiales) {
    if (m.blending === AdditiveBlending) continue; // los brillos se suman a lo ya retocado
    const antes = m.onBeforeCompile;
    m.onBeforeCompile = (s, pintor) => {
      antes.call(m, s, pintor);
      Object.assign(s.uniforms, u);
      s.fragmentShader = `uniform vec3 uSatCon;\nuniform vec3 uSombras;\nuniform vec3 uLuces;\n${s.fragmentShader}`.replace('#include <dithering_fragment>', `#include <dithering_fragment>${FORMULA}`);
    };
    m.customProgramCacheKey = () => `color|${antes}`; // cada arreglo previo necesita su propio programa
  }

  // Bordes oscuros: un velo delante de la cámara.
  const tela = new MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false });
  tela.onBeforeCompile = (s) => {
    s.vertexShader = `varying vec2 vSitio;\n${s.vertexShader}`.replace('#include <project_vertex>', '#include <project_vertex>\nvSitio = position.xy;\ngl_Position = vec4(position.xy, 0.0, 1.0);');
    s.fragmentShader = `varying vec2 vSitio;\n${s.fragmentShader}`.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= smoothstep(0.55, 1.42, length(vSitio));');
  };
  const velo = new Mesh(new PlaneGeometry(2, 2), tela);
  velo.frustumCulled = false;
  velo.renderOrder = 20;
  escenario.add(velo);

  let encendido = true;
  function ajustar(fuerza, bordes = 0) {
    const f = encendido ? fuerza : 0;
    u.uSatCon.value.set(hacia(1, tono.saturacion, f), tono.contraste * f, 0);
    u.uSombras.value.set(...tono.sombras).multiplyScalar(f);
    u.uLuces.value.set(...tono.luces.map((v) => hacia(1, v, f)));
    tela.opacity = encendido ? bordes : 0;
    velo.visible = tela.opacity > 0.01;
  }
  ajustar(0);
  return { ajustar, apagar() { encendido = false; } };
}
