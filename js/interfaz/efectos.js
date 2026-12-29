// Efectos del directo: grada, murmullo, «uy» y silbato (sonido fabricado aquí mismo, sin archivos), vibración y temblor del campo.
import { crearAzar } from '../motor/index.js';

const DURA = 2.8; // segundos de grada
let audio = null;
let pedido = false;

// Monta el rugido de la grada en un AudioContext (también vale uno sin altavoz, para las pruebas).
export function montarGrada(ctx, cuando = ctx.currentTime, volumen = 1) {
  const azar = crearAzar('grada');
  const salida = ctx.createGain();
  salida.gain.setValueAtTime(0.0001, cuando);
  salida.gain.exponentialRampToValueAtTime(0.5 * volumen, cuando + 0.12);
  salida.gain.setValueAtTime(0.5 * volumen, cuando + 0.12 + DURA * 0.3);
  salida.gain.exponentialRampToValueAtTime(0.0001, cuando + DURA);
  const freno = ctx.createDynamicsCompressor(); // que nunca sature
  salida.connect(freno).connect(ctx.destination);
  const filtro = (frecuencia, q, ganancia) => {
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = frecuencia;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = ganancia;
    f.connect(g).connect(salida);
    return f;
  };
  // El murmullo de miles de personas: ruido filtrado.
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * DURA), ctx.sampleRate);
  const datos = buffer.getChannelData(0);
  for (let i = 0; i < datos.length; i++) datos[i] = azar() * 2 - 1;
  const ruido = ctx.createBufferSource();
  ruido.buffer = buffer;
  for (const [f, q, g] of [[520, 0.8, 0.9], [1100, 0.9, 0.7], [2300, 0.8, 0.22]]) ruido.connect(filtro(f, q, g));
  ruido.start(cuando);
  // El "gooool": muchas voces desafinadas pasando por la forma de la vocal "o".
  const boca = [filtro(480, 5, 0.5), filtro(860, 6, 0.35)];
  for (let i = 0; i < 16; i++) {
    const voz = ctx.createOscillator();
    voz.type = 'sawtooth';
    const tono = 150 + azar() * 210;
    const entra = cuando + azar() * 0.25;
    voz.frequency.setValueAtTime(tono * 0.82, entra);
    voz.frequency.linearRampToValueAtTime(tono, entra + 0.3);
    voz.frequency.linearRampToValueAtTime(tono * 0.9, cuando + DURA);
    const g = ctx.createGain();
    g.gain.value = 0.11;
    voz.connect(g);
    boca.forEach((f) => g.connect(f));
    voz.start(entra);
    voz.stop(cuando + DURA);
  }
}

// El navegador solo deja sonar si el audio nace o se reanuda con un toque del usuario.
function despertar() {
  if (!pedido) return;
  try {
    audio ??= new (window.AudioContext ?? window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch { audio = null; }
}

export function activarSonido(si) {
  pedido = si;
  if (si) despertar();
  else { murmurar(false); audio?.suspend().catch(() => {}); }
}

// Ruido de miles de personas, para el murmullo y el «uy».
function ruidoDe(ctx, segundos, semilla) {
  const azar = crearAzar(semilla);
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * segundos), ctx.sampleRate);
  const datos = buffer.getChannelData(0);
  for (let i = 0; i < datos.length; i++) datos[i] = azar() * 2 - 1;
  // El final se funde con el principio, para que al repetirse no se note el corte.
  const n = Math.floor(ctx.sampleRate * 0.3);
  for (let i = 0; i < n; i++) { const u = i / n; datos[i] = datos[i] * u + datos[datos.length - n + i] * (1 - u); }
  const f = ctx.createBufferSource();
  f.buffer = buffer;
  f.loop = true;
  f.loopEnd = segundos - 0.3;
  return f;
}
export function montarMurmullo(ctx) {
  const salida = ctx.createGain();
  salida.gain.setValueAtTime(0.0001, ctx.currentTime);
  salida.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + 1);
  const ruido = ruidoDe(ctx, 4, 'murmullo');
  for (const [hz, q, g] of [[330, 0.7, 1], [720, 0.9, 0.55]]) {
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = q;
    const v = ctx.createGain();
    v.gain.value = g;
    ruido.connect(f).connect(v).connect(salida);
  }
  // Va y viene, como la grada.
  const ola = ctx.createOscillator();
  ola.frequency.value = 0.13;
  const cuanto = ctx.createGain();
  cuanto.gain.value = 0.02;
  ola.connect(cuanto).connect(salida.gain);
  salida.connect(ctx.destination);
  ruido.start(); ola.start();
  return { parar() { salida.gain.cancelScheduledValues(ctx.currentTime); salida.gain.setTargetAtTime(0, ctx.currentTime, 0.15); ruido.stop(ctx.currentTime + 0.8); ola.stop(ctx.currentTime + 0.8); } };
}
let murmullo = null;
// Se puede llamar a menudo: solo cambia algo si hace falta.
export function murmurar(si) {
  try {
    if (si && pedido && audio?.state === 'running') murmullo ??= montarMurmullo(audio);
    else if (murmullo) { murmullo.parar(); murmullo = null; }
  } catch { murmullo = null; }
}

// El «uy» de una ocasión fallada: sube y se desinfla.
export function montarUy(ctx, cuando = ctx.currentTime) {
  const salida = ctx.createGain();
  salida.gain.setValueAtTime(0.0001, cuando);
  salida.gain.exponentialRampToValueAtTime(1, cuando + 0.18);
  salida.gain.exponentialRampToValueAtTime(0.0001, cuando + 1.3);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass'; f.Q.value = 2.2;
  f.frequency.setValueAtTime(420, cuando);
  f.frequency.linearRampToValueAtTime(760, cuando + 0.25);
  f.frequency.linearRampToValueAtTime(330, cuando + 1.2);
  const ruido = ruidoDe(ctx, 1.6, 'uy');
  ruido.connect(f).connect(salida).connect(ctx.destination);
  ruido.start(cuando);
  ruido.stop(cuando + 1.35);
}
// Silbato del árbitro: `veces` pitidos cortos y el último largo.
export function montarSilbato(ctx, veces = 1, cuando = ctx.currentTime) {
  for (let n = 0; n < veces; n++) {
    const [t, dura] = [cuando + n * 0.34, n === veces - 1 ? 0.55 : 0.2];
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.02);
    g.gain.setValueAtTime(0.07, t + dura - 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    g.connect(ctx.destination);
    const bolita = ctx.createOscillator(); // el temblor de la bolita
    bolita.frequency.value = 38;
    const vibra = ctx.createGain();
    vibra.gain.value = 130;
    bolita.connect(vibra);
    for (const hz of [2850, 3080]) { const o = ctx.createOscillator(); o.frequency.value = hz; vibra.connect(o.frequency); o.connect(g); o.start(t); o.stop(t + dura); }
    bolita.start(t); bolita.stop(t + dura);
  }
}
// Monedas que caen una tras otra: campanitas cada vez más agudas.
export function montarMonedas(ctx, cuantas, espera, cada, cuando = ctx.currentTime) {
  for (let n = 0; n < cuantas; n++) {
    const t = cuando + espera + n * cada;
    for (const [veces, fuerza] of [[1, 0.09], [2.76, 0.04]]) {
      const o = ctx.createOscillator();
      o.frequency.value = (1150 + n * 55) * veces;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(fuerza, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      o.connect(g).connect(ctx.destination);
      o.start(t); o.stop(t + 0.3);
    }
  }
}
// Una carta que se gira: un acorde más largo y con más notas cuanto más rara (0 a 3).
export function montarCarta(ctx, rareza, cuando = ctx.currentTime) {
  [523, 659, 784, 1047, 1319, 1568, 2093].slice(0, [2, 3, 5, 7][rareza]).forEach((hz, n) => {
    const t = cuando + n * 0.07;
    const dura = 0.35 + rareza * 0.25;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = hz;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + dura + 0.02);
  });
}
// Un cohete que estalla a lo lejos.
export function montarPetardo(ctx, cuando = ctx.currentTime) {
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(900, cuando);
  f.frequency.exponentialRampToValueAtTime(110, cuando + 0.5);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, cuando);
  g.gain.exponentialRampToValueAtTime(0.5, cuando + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, cuando + 0.7);
  const ruido = ruidoDe(ctx, 1, 'petardo');
  ruido.connect(f).connect(g).connect(ctx.destination);
  ruido.start(cuando); ruido.stop(cuando + 0.75);
}
const sonar = (montar, ...mas) => { if (!pedido || audio?.state !== 'running') return; try { montar(audio, ...mas); } catch { /* sin sonido, el partido sigue */ } };
export const sonarMonedas = (...mas) => sonar(montarMonedas, ...mas);
export const sonarCarta = (rareza) => sonar(montarCarta, rareza);
export const sonarPetardo = () => sonar(montarPetardo);
export const sonarUy = () => sonar(montarUy);
export const sonarSilbato = (veces) => sonar(montarSilbato, veces);
if (typeof document !== 'undefined') document.addEventListener('click', despertar, true);

export function sonarGrada(volumen = 1) {
  if (!pedido || audio?.state !== 'running') return;
  try { montarGrada(audio, audio.currentTime, volumen); } catch { /* sin sonido, el partido sigue */ }
}

// En el iPhone no existe la vibración web: no hace nada.
export function vibrar(patron) {
  try { navigator.vibrate?.(patron); } catch { /* no disponible */ }
}

export function temblar(nodo, fuerza = 1) {
  const d = 7 * fuerza;
  const paso = (x, y, luz) => ({ transform: `translate(${x * d}px, ${y * d}px)`, filter: `brightness(${1 + luz * fuerza})` });
  nodo.animate?.([paso(0, 0, 1.4), paso(-1, 0.5, 0.9), paso(1, -0.6, 0.5), paso(-0.8, -0.4, 0.3), paso(0.6, 0.5, 0.15), paso(-0.3, 0.2, 0.05), paso(0, 0, 0)], { duration: 600, easing: 'ease-out' });
}
