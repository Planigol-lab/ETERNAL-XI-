// A qué hora y con qué tiempo se juega el partido que se ve en 3D. Es solo decorado: no cambia nada del partido.
//   elegirAmbiente(semilla, pesos) -> { hora: 'dia' | 'atardecer' | 'noche', tiempo: 'claro' | 'lluvia' | 'nieve' }
import { crearAzar } from '../motor/index.js';

export function elegirAmbiente(semilla, pesos) {
  const azar = crearAzar(`${semilla}|ambiente`);
  const sortear = (opciones) => {
    let x = azar() * Object.values(opciones).reduce((s, p) => s + p, 0);
    return Object.keys(opciones).find((k) => (x -= opciones[k]) < 0) ?? Object.keys(opciones)[0];
  };
  const [hora, tiempo] = [sortear(pesos.hora), sortear(pesos.tiempo)];
  // Con lluvia o nieve no hay sol que se ponga.
  return { hora: hora === 'atardecer' && tiempo !== 'claro' ? 'noche' : hora, tiempo };
}
