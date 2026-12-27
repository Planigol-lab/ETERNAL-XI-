// Piezas comunes de los mercados de torneo.
export const nombreEquipo = (torneo, id) => torneo.equipos.find((e) => e.id === id)?.nombre ?? '';

// El equipo ya no puede seguir: no se clasificó o perdió una eliminatoria.
export function eliminado(estado, id) {
  if (estado.grupos.length && estado.grupos.every((g) => g.completo) && !estado.grupos.some((g) => g.tabla.some((f) => f.id === id && f.pasa))) return true;
  return estado.cuadro.rondas.some((r) => r.cruces.some((c) => c.perdedor === id));
}

// Mercado con una opción por equipo, cuya probabilidad sale de simular el torneo.
export function mercadoEquipos({ id, nombre, ayuda, cuenta, texto, existe, resolver }) {
  return {
    id, nombre, ayuda, existe, resolver, simulado: true,
    opciones: ({ torneo }) => torneo.equipos.map((e) => ({ seleccion: e.id, equipo: e.id, texto: `${texto}: ${e.nombre}` })),
    probabilidad: ({ simulacion }, { seleccion }) => simulacion[cuenta][seleccion] / simulacion.veces,
  };
}
