// Simula el torneo sin bloquear la pantalla: en un hilo aparte o, si el navegador no puede, a trocitos.
import { CONFIG } from '../config.js';
import { crearAzar } from '../motor/index.js';
import { calcular, crearSimulador } from '../torneos/index.js';

let ultimo = null; // { clave, promesa }
let hilo = null;

async function aTrozos(torneo, veces, semilla) {
  const s = crearSimulador(torneo);
  const azar = crearAzar(semilla);
  for (let hechas = 0; hechas < veces; hechas += 50) {
    s.correr(Math.min(50, veces - hechas), azar);
    await new Promise((sigue) => { setTimeout(sigue); });
  }
  return s.resultado();
}

function enHilo(torneo, veces, semilla) {
  return new Promise((ok, mal) => {
    const trabajador = new Worker(new URL('./trabajador.js', import.meta.url), { type: 'module' });
    hilo = trabajador;
    const acabar = () => { trabajador.terminate(); if (hilo === trabajador) hilo = null; };
    trabajador.onmessage = ({ data }) => { acabar(); if (data.error) mal(new Error(data.error)); else ok(data); };
    trabajador.onerror = () => { acabar(); mal(new Error('sin hilo')); };
    trabajador.postMessage({ torneo, veces, semilla });
  });
}

export function simulacionesPara(torneo) {
  const { simulaciones, simulacionesMinimas, maximoPartidos } = CONFIG.apuestas;
  const pendientes = calcular(torneo).grupos.reduce((s, g) => s + g.partidos.filter((p) => !p.resultado).length, torneo.equipos.length);
  return Math.max(simulacionesMinimas, Math.min(simulaciones, Math.floor(maximoPartidos / pendientes)));
}

// Mismo torneo y mismos resultados = mismas cuotas: volver a entrar no las cambia.
export function calcularCuotas(torneo) {
  const clave = `${torneo.id}|${Object.keys(torneo.resultados).sort().join()}`;
  if (ultimo?.clave === clave) return ultimo.promesa;
  hilo?.terminate(); // se abandona el cálculo anterior: ya no sirve
  hilo = null;
  const veces = simulacionesPara(torneo);
  const semilla = `cuotas|${clave}`;
  const promesa = (typeof Worker === 'undefined' ? aTrozos(torneo, veces, semilla) : enHilo(torneo, veces, semilla).catch(() => aTrozos(torneo, veces, semilla)));
  ultimo = { clave, promesa };
  promesa.catch(() => { if (ultimo?.clave === clave) ultimo = null; });
  return promesa;
}
