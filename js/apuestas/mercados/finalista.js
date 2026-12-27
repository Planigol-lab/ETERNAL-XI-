import { eliminado, mercadoEquipos } from './ayudas.js';

export const finalista = mercadoEquipos({
  id: 'finalista', nombre: 'Finalista', texto: 'Finalista', cuenta: 'finalista', ayuda: 'Quién jugará la final. Aciertan los dos finalistas.',
  // Con dos equipos en el cuadro o en una liguilla no hay nada que adivinar.
  existe: (torneo, estado) => Boolean(estado.cuadro) && torneo.equipos.length > 2,
  resolver({ estado }, id) {
    const [final] = estado.cuadro.rondas.at(-1).cruces;
    if (final.a === id || final.b === id) return 'ganada';
    return eliminado(estado, id) ? 'perdida' : null;
  },
});
