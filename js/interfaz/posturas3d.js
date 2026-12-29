// Posturas de los muñecos del 3D: qué hace el cuerpo en cada gesto y en cada instante. Solo números, sin dibujar nada.
//   postura(gesto) -> { w, sube, lado, giraX, giraZ, troncoX, cabezaX, piernas: [izquierda, derecha], brazos: [izquierda, derecha] }
// gesto: { tipo, t (segundos desde que empieza), y según el tipo: fuerza, zurdo, h, llega, palo }
// w: 0 = como si corriera sin más, 1 = manda el gesto. Ángulos en radianes: positivo en X echa el tronco hacia delante y las
// piernas y los brazos hacia atrás. Pierna: [x, z, rodilla]; brazo: [x, z, codo]. z positivo = hacia fuera.
export const GOLPEO = 0.35; // en 'chuta', 'volea', 'cabecea' y 'chilena', segundo en el que se toca el balón

const limitar = (v, min, max) => Math.max(min, Math.min(max, v));
const suave = (v) => { const q = limitar(v, 0, 1); return q * q * (3 - 2 * q); };
// Valor en el segundo t entre puntos [segundo, valor], sin tirones.
function claves(t, ...puntos) {
  if (t <= puntos[0][0]) return puntos[0][1];
  for (let i = 1; i < puntos.length; i++) {
    const [t1, v1] = puntos[i];
    const [t0, v0] = puntos[i - 1];
    if (t < t1) return v0 + (v1 - v0) * suave((t - t0) / (t1 - t0));
  }
  return puntos.at(-1)[1];
}
const nueva = (w, mas) => ({ w, sube: 0, lado: 0, giraX: 0, giraZ: 0, troncoX: 0, cabezaX: 0, piernas: [[0, 0.04, 0.05], [0, 0.04, 0.05]], brazos: [[0, 0.16, -0.15], [0, 0.16, -0.15]], ...mas });
const ALTO_CADERA = 0.93;

// Levantar la copa: brazos por delante, a la altura del pecho, y arriba del todo a los ALZA segundos.
export const ALZA = 2;
const brazoCopa = (t) => [claves(t, [0, -0.55], [ALZA - 0.45, -0.35], [ALZA, -2.95]), claves(t, [ALZA - 0.45, -0.3], [ALZA, 0.24]), claves(t, [0, -1.05], [ALZA - 0.45, -1.3], [ALZA, -0.12])];
const botaCopa = (t) => claves(t, [ALZA - 0.45, -0.12], [ALZA, 0.1], [ALZA + 0.3, 0]) + (t > ALZA + 0.3 ? Math.abs(Math.sin((t - ALZA - 0.3) * 4)) * 0.12 : 0);
// Dónde quedan las manos (alto y hacia delante, para alguien de 1,80 m), que es donde va la copa.
export function manosCopa(t) {
  const [hombro, , codo] = brazoCopa(t);
  const antebrazo = hombro + codo;
  return { y: ALTO_CADERA + botaCopa(t) + 0.485 - 0.24 * Math.cos(hombro) - 0.29 * Math.cos(antebrazo), z: -0.24 * Math.sin(hombro) - 0.29 * Math.sin(antebrazo) };
}

const GESTOS = {
  copa({ t }) {
    const bota = botaCopa(t);
    const pierna = [-Math.max(0, -bota) * 3, 0.1, 0.08 + Math.max(0, -bota) * 6 + Math.max(0, bota) * 2.5];
    return nueva(1, { sube: bota, cabezaX: claves(t, [ALZA - 0.6, 0.3], [ALZA, -0.35]), piernas: [pierna, pierna], brazos: [brazoCopa(t), brazoCopa(t)] });
  },
  // Pierna atrás, golpeo y acompañamiento; el brazo contrario equilibra.
  chuta({ t, fuerza = 1, zurdo = false }) {
    const f = 0.45 + 0.55 * fuerza;
    const golpea = [claves(t, [0, 0], [0.24, 0.95 * f], [GOLPEO, -0.45], [0.52, -1.5 * f], [0.85, 0]), 0.1, claves(t, [0, 0.1], [0.24, 1.5 * f], [GOLPEO, 0.15], [0.52, 0.1], [0.85, 0.05])];
    const apoya = [claves(t, [0, 0], [0.24, -0.25], [0.52, 0.15], [0.85, 0]), 0.05, 0.3];
    const contrario = [claves(t, [0, 0], [0.24, -0.9 * f], [0.52, 0.7 * f], [0.85, 0]), claves(t, [0, 0.2], [0.24, 1.1 * f], [0.85, 0.2]), -0.3];
    const mismo = [claves(t, [0, 0], [0.24, 0.8 * f], [0.52, -0.6 * f], [0.85, 0]), 0.35 * f, -0.5];
    return nueva(claves(t, [0, 0], [0.12, 1], [0.6, 1], [0.85, 0]), {
      troncoX: claves(t, [0, 0], [0.24, -0.12 * f], [GOLPEO, 0.2 * f], [0.52, 0.32 * f], [0.85, 0]),
      sube: claves(t, [0.3, 0], [0.5, 0.06 * fuerza], [0.7, 0]),
      piernas: zurdo ? [golpea, apoya] : [apoya, golpea], brazos: zurdo ? [mismo, contrario] : [contrario, mismo],
    });
  },
  // La pierna sube de lado y el cuerpo se tumba al contrario.
  volea({ t, zurdo = false }) {
    const g = GESTOS.chuta({ t, fuerza: 1, zurdo });
    const abre = claves(t, [0.05, 0], [0.3, 1], [0.5, 1], [0.8, 0]);
    const k = zurdo ? 0 : 1;
    const piernas = g.piernas.map((x, i) => (i === k ? [x[0] * 0.8, 0.1 + 0.95 * abre, x[2]] : x));
    return { ...g, piernas, giraZ: (zurdo ? -1 : 1) * 0.42 * abre };
  },
  // De espaldas a la portería: salta, se tumba en el aire, tijera, cae sobre la espalda y se levanta.
  chilena({ t, zurdo = false }) {
    const gira = claves(t, [0.05, 0], [GOLPEO, -1.45], [0.6, -1.62], [0.95, -1.5], [1.4, 0]);
    const cuerpo = ALTO_CADERA * Math.cos(gira) - ALTO_CADERA - 0.17 * Math.sin(gira); // tumbado, la espalda toca el suelo
    const golpea = [claves(t, [0, 0], [0.2, 0.3], [GOLPEO, -1.75], [0.5, -1.9], [0.8, -0.5], [1.4, 0]), 0.08, claves(t, [0, 0.3], [0.2, 1.3], [GOLPEO, 0.1], [0.6, 0.3], [0.95, 0.9], [1.4, 0.1])];
    const otra = [claves(t, [0, 0], [0.2, -1.3], [GOLPEO, -0.5], [0.8, -0.4], [1.4, 0]), 0.12, claves(t, [0, 0.3], [0.2, 1.2], [0.6, 0.7], [0.95, 1], [1.4, 0.1])];
    const brazo = [claves(t, [0, 0], [0.3, 0.7], [0.65, 0.9], [1.4, 0]), claves(t, [0, 0.2], [0.3, 1.3], [0.95, 1.1], [1.4, 0.2]), -0.3];
    return nueva(claves(t, [0, 0], [0.1, 1], [1.25, 1], [1.45, 0]), {
      giraX: gira, sube: cuerpo + claves(t, [0, 0], [GOLPEO, 0.72], [0.68, 0]), cabezaX: claves(t, [0.1, 0], [GOLPEO, 0.35], [1.2, 0]),
      piernas: zurdo ? [golpea, otra] : [otra, golpea], brazos: [brazo, brazo],
    });
  },
  // El portero, superado por una vaselina: salta con los brazos arriba y no llega.
  alza({ t }) {
    const alto = claves(t, [0, 0], [0.12, -0.12], [0.36, 0.42], [0.62, 0]);
    const brazo = [claves(t, [0, -0.4], [0.3, -0.35], [1, 0]), claves(t, [0, 0.4], [0.3, 2.75], [0.6, 2.6], [1.1, 0.3]), -0.15];
    return nueva(claves(t, [0, 0], [0.12, 1], [0.8, 1], [1.3, 0]), { sube: alto, cabezaX: claves(t, [0, 0], [0.3, -0.5], [1, 0]), piernas: [[0.1, 0.1, 0.2 + Math.max(0, alto)], [0, 0.1, 0.2 + Math.max(0, alto) * 0.6]], brazos: [brazo, brazo] });
  },
  // La barrera: salto corto con los brazos pegados al cuerpo.
  brinca({ t }) {
    const alto = claves(t, [0, 0], [0.1, -0.08], [0.34, 0.34], [0.6, 0]);
    return nueva(claves(t, [0, 0], [0.1, 1], [0.6, 1], [0.8, 0]), { sube: alto, cabezaX: -0.1, piernas: [[0.05, 0.05, 0.15 + Math.max(0, alto) * 0.8], [0, 0.05, 0.15 + Math.max(0, alto) * 0.6]], brazos: [[-0.45, 0.02, -0.55], [-0.45, 0.02, -0.55]] });
  },
  cabecea({ t }) {
    const pierna = [claves(t, [0, 0], [0.25, 0.45], [0.5, -0.25], [0.8, 0]), 0.12, claves(t, [0, 0.7], [0.25, 1], [0.6, 0.3], [0.8, 0.1])];
    const brazo = [claves(t, [0.15, -0.6], [0.45, 0.7], [0.8, 0]), 0.9, -0.9];
    return nueva(claves(t, [0, 0], [0.1, 1], [0.65, 1], [0.85, 0]), {
      sube: claves(t, [0, -0.1], [0.32, 0.5], [0.45, 0.45], [0.7, 0]),
      troncoX: claves(t, [0.05, 0], [0.24, -0.4], [0.45, 0.5], [0.8, 0]), cabezaX: claves(t, [0.24, -0.35], [0.42, 0.45], [0.8, 0]),
      piernas: [pierna, pierna], brazos: [brazo, brazo],
    });
  },
  // Estirada: se agacha, vuela hacia su palo con las manos a la altura del balón, cae y, si lo tiene, lo abraza.
  vuela({ t, llega = 0.28, h = 1.2, palo = 1, sujeta = false }) {
    const salta = claves(t, [llega * 0.3, 0], [llega, 0.3], [llega + 0.32, 0]);
    const tumbo = Math.acos(limitar((h / 1.5 - 0.3) / 2.05, 0.05, 0.85));
    const gira = claves(t, [llega * 0.3, 0], [llega, tumbo], [llega + 0.3, 1.5]);
    const encoge = claves(t, [0, 0], [llega * 0.35, 0.16], [llega * 0.8, 0]);
    const abraza = sujeta ? claves(t, [llega + 0.2, 0], [llega + 0.55, 1]) : 0;
    const brazo = [-1.25 * abraza, claves(t, [0, 0.4], [llega * 0.9, 2.85]) * (1 - abraza) + 0.35 * abraza, -0.1 - 1.5 * abraza];
    const lejana = [-claves(t, [llega, 0.2], [llega + 0.4, 0.75]) - 0.4 * abraza, 0.25, claves(t, [0, 0.5], [llega, 0.5], [llega + 0.4, 1.3])];
    const cercana = [claves(t, [0, -0.3], [llega, 0.15]) - 0.6 * abraza, 0.05, claves(t, [0, 0.6], [llega, 0.15]) + 0.9 * abraza];
    return nueva(suave(t / 0.08), {
      // La cadera se va de lado y baja, como si girara sobre los pies, hasta quedar tumbado.
      lado: palo * ALTO_CADERA * Math.sin(gira), sube: ALTO_CADERA * Math.cos(gira) - ALTO_CADERA + 0.19 * Math.sin(gira) + salta - encoge,
      giraZ: -palo * gira, piernas: palo > 0 ? [lejana, cercana] : [cercana, lejana], brazos: [brazo, brazo],
    });
  },
  // Entrada al suelo: se desliza con una pierna por delante y luego se levanta.
  barre({ t }) {
    const w = claves(t, [0, 0], [0.22, 1], [1.25, 1], [1.8, 0]);
    return nueva(w, {
      sube: -0.68, giraX: -0.95, troncoX: 0.25, cabezaX: 0.45,
      piernas: [[-0.35, 0.15, 1.7], [-0.62, 0.05, 0.08]], brazos: [[0.95, 0.5, -0.2], [0.2, 1.1, -0.4]],
    });
  },
  // Cae de bruces y se levanta.
  suelo({ t }) {
    const g = claves(t, [0, 0], [0.35, 1.5], [1.1, 1.5], [1.7, 0]);
    return nueva(claves(t, [0, 0], [0.1, 1], [1.4, 1], [1.8, 0]), {
      giraX: g, sube: ALTO_CADERA * Math.cos(g) - ALTO_CADERA + 0.17 * Math.sin(g),
      troncoX: claves(t, [0.3, 0], [0.45, -0.18], [1.1, -0.3], [1.5, 0.2]), cabezaX: -0.4,
      piernas: [[0.05, 0.12, claves(t, [0, 0.2], [0.4, 1.1], [0.8, 0.3])], [0, 0.12, claves(t, [0, 0.2], [0.4, 0.7], [0.8, 0.2])]],
      brazos: [[-2.3, 0.5, -0.7], [-2.3, 0.5, -0.7]],
    });
  },
  // Celebraciones
  salta({ t }) {
    const bote = Math.abs(Math.sin(t * 6));
    return nueva(suave(t / 0.15), { sube: bote * 0.42, piernas: [[0.15, 0.1, 0.25 + bote * 0.7], [0.05, 0.1, 0.25 + bote * 0.4]], brazos: [[0, 2.6 + Math.sin(t * 9) * 0.2, -0.2], [0, 2.6 - Math.sin(t * 9) * 0.2, -0.2]] });
  },
  puno({ t }) { // salta y golpea el aire con el puño
    const ciclo = (t % 1.1) / 1.1;
    const alto = Math.sin(limitar(ciclo / 0.6, 0, 1) * Math.PI);
    return nueva(suave(t / 0.15), { sube: alto * 0.6 - 0.08 * (1 - alto), troncoX: -0.12 * alto, cabezaX: -0.2, piernas: [[0.35 * alto, 0.05, 0.3 + alto], [-0.5 * alto, 0.05, 0.3 + alto * 1.1]], brazos: [[0.4, 0.4, -1.4], [-0.4 - 2.4 * alto, 0.15, -1.3 * (1 - alto)]] });
  },
  rodillas({ t }) { // se tira de rodillas con los brazos abiertos
    const w = suave(t / 0.28);
    return nueva(w, { sube: -0.42, troncoX: -0.38, cabezaX: -0.25, piernas: [[0.05, 0.14, 1.55], [0.05, 0.14, 1.55]], brazos: [[-0.15, 1.75 + Math.sin(t * 5) * 0.12, -0.15], [-0.15, 1.75 + Math.sin(t * 5) * 0.12, -0.15]] });
  },
  avion({ t }) { // corre con los brazos en cruz; las piernas, las de la carrera
    return nueva(suave(t / 0.25), { soloArriba: true, troncoX: 0.22, giraZ: Math.sin(t * 3.2) * 0.2, brazos: [[0, 1.5, -0.05], [0, 1.5, -0.05]] });
  },
  brazos({ t }) { // corre con los brazos en alto
    return nueva(suave(t / 0.2), { soloArriba: true, troncoX: 0.05, cabezaX: -0.15, brazos: [[0, 2.5, -0.2], [0, 2.5, -0.2]] });
  },
  abraza({ t }) { // rodea al goleador
    const bote = Math.abs(Math.sin(t * 5)) * 0.16;
    return nueva(suave(t / 0.25), { sube: bote, troncoX: 0.18, piernas: [[0, 0.1, 0.2 + bote * 2], [0, 0.1, 0.2 + bote * 2]], brazos: [[-1.5, 0.25, -0.5], [-1.75, 0.25, -0.4]] });
  },
  lamento({ t }) { // manos a la cabeza
    return nueva(claves(t, [0, 0], [0.35, 1]), { troncoX: claves(t, [0.3, -0.12], [1.2, 0.3]), cabezaX: claves(t, [0.3, -0.25], [1.2, 0.4]), brazos: [[-2.35, 0.55, -2], [-2.35, 0.55, -2]] });
  },
  // Árbitro con la tarjeta en alto, juez de línea con la bandera y defensa que reclama: un brazo arriba.
  tarjeta({ t }) {
    const sube = claves(t, [0.1, 0], [0.5, 1]);
    return nueva(suave(t / 0.2), { brazos: [[0, 0.16, -0.15], [claves(t, [0, 0], [0.2, -0.5], [0.55, -2.95]), 0.1, claves(t, [0, -0.2], [0.2, -1.6], [0.55, -0.1])]], cabezaX: -0.05 * sube });
  },
  bandera({ t }) {
    return nueva(suave(t / 0.2), { brazos: [[0, 0.16, -0.15], [claves(t, [0, 0], [0.35, -3.05]), 0.06, -0.05]] });
  },
  reclama({ t }) {
    return nueva(claves(t, [0, 0], [0.3, 1], [2, 1], [2.6, 0]), { soloArriba: true, brazos: [[0, 0.16, -0.15], [-2.9, 0.12, -0.15]] });
  },
  // Brazos abiertos: «¡pero si no le he tocado!».
  protesta({ t }) {
    const m = Math.sin(t * 5) * 0.16;
    return nueva(suave(t / 0.3), { troncoX: 0.08, cabezaX: -0.12, brazos: [[-0.55 + m, 0.7, -0.75], [-0.55 - m, 0.7, -0.75]] });
  },
  // Salida al campo: el árbitro lleva el balón delante y alguno saluda a la grada.
  lleva({ t }) {
    return nueva(suave(t / 0.2), { soloArriba: true, brazos: [[-0.35, 0.02, -0.75], [-0.35, 0.02, -0.75]] });
  },
  saluda({ t }) {
    const w = claves(t, [0, 0], [0.35, 1], [1.4, 1], [1.8, 0]);
    return nueva(w, { soloArriba: true, cabezaX: -0.2, brazos: [[0, 2.55 + Math.sin(t * 9) * 0.22, -0.25], [0, 2.55 - Math.sin(t * 9) * 0.22, -0.25]] });
  },
  // Portero preparado: piernas flexionadas y brazos abiertos.
  alerta({ t }) {
    return nueva(0.85, { sube: -0.09 + Math.sin(t * 6) * 0.012, troncoX: 0.3, cabezaX: -0.2, piernas: [[-0.45, 0.2, 0.8], [-0.45, 0.2, 0.8]], brazos: [[-0.45, 0.6, -0.7], [-0.45, 0.6, -0.7]] });
  },
};

export const TIPOS = Object.keys(GESTOS);
export const postura = (gesto) => (GESTOS[gesto?.tipo] ? GESTOS[gesto.tipo](gesto) : null);
