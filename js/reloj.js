// La hora de la app. Con conexión se comprueba con la fecha que manda la propia web, para que cambiar la del móvil no sirva
// para cobrar otra vez los premios del día. Sin conexión, vale la del dispositivo.
//
//   ahora()               -> Date
//   ponerEnHora(leer)     -> mide la diferencia; "leer" devuelve (promesa) el texto de la cabecera Date. No falla nunca.
import { CONFIG } from './config.js';

let desfase = 0;
export const ahora = () => new Date(Date.now() + desfase);

export async function ponerEnHora(leer) {
  try {
    const diferencia = Date.parse(await leer()) - Date.now();
    // Las diferencias pequeñas son normales: relojes un poco adelantados o una respuesta guardada unos minutos.
    if (Number.isFinite(diferencia)) desfase = Math.abs(diferencia) > CONFIG.copias.tolerancia * 60000 ? diferencia : 0;
  } catch { /* sin conexión */ }
}
