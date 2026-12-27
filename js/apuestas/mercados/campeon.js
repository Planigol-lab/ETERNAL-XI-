import { eliminado, mercadoEquipos } from './ayudas.js';

export const campeon = mercadoEquipos({
  id: 'campeon', nombre: 'Campeón', texto: 'Campeón', cuenta: 'campeon', ayuda: 'Quién ganará el torneo.',
  existe: () => true,
  resolver({ estado }, id) {
    if (estado.terminado) return estado.podio.campeon === id ? 'ganada' : 'perdida';
    return estado.cuadro && eliminado(estado, id) ? 'perdida' : null;
  },
});
