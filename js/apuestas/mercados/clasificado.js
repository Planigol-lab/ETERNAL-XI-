import { mercadoEquipos } from './ayudas.js';

export const clasificado = mercadoEquipos({
  id: 'clasificado', nombre: 'Clasificado de grupo', texto: 'Pasa de grupo', cuenta: 'clasificado', ayuda: 'Quién pasará la fase de grupos.',
  existe: (torneo) => torneo.config.formato === 'grupos',
  resolver({ torneo, estado }, id) {
    const grupo = estado.grupos.find((g) => g.equipos.includes(id));
    if (!grupo?.completo) return null;
    const { puesto, pasa } = grupo.tabla.find((f) => f.id === id);
    const { clasificados, terceros } = torneo.config;
    if (puesto <= clasificados) return 'ganada';
    // Los mejores terceros no se saben hasta que acaban todos los grupos.
    if (terceros && puesto === clasificados + 1 && !estado.grupos.every((g) => g.completo)) return null;
    return pasa ? 'ganada' : 'perdida';
  },
});
