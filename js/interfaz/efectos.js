// Efectos de gol: grada (sonido fabricado aquí mismo, sin archivos), vibración y temblor del campo.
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
  else audio?.suspend().catch(() => {});
}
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
