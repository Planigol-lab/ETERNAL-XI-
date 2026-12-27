import { eliminado, mercadoEquipos } from './ayudas.js';

export const tercero = mercadoEquipos({
  id: 'tercero', nombre: 'Tercer puesto', texto: 'Tercer puesto', cuenta: 'tercero', ayuda: 'Quién ganará el partido por el tercer puesto.',
  existe: (torneo, estado) => Boolean(estado.cuadro?.tercero),
  resolver({ estado }, id) {
    const { tercero: cruce, rondas } = estado.cuadro;
    if (cruce.ganador) return cruce.ganador === id ? 'ganada' : 'perdida';
    if (cruce.a === id || cruce.b === id) return null;
    const [final] = rondas.at(-1).cruces;
    if (final.a === id || final.b === id) return 'perdida'; // ya es finalista
    // Perder la semifinal no elimina: lleva justo a este partido.
    return eliminado({ ...estado, cuadro: { rondas: rondas.slice(0, -2) } }, id) ? 'perdida' : null;
  },
});
