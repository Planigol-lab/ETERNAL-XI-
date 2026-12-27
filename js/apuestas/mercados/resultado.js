// 1X2 de un partido del torneo, a los 90 minutos. Su probabilidad es exacta: no necesita simular.
import { nombreEquipo } from './ayudas.js';

const buscar = (estado, id) => {
  for (const j of estado.jornadas) for (const p of j.partidos) if (p.id === id) return p;
  return null;
};
const LADOS = ['a', 'empate', 'b'];

export const resultado = {
  id: 'resultado',
  nombre: 'Resultado del partido',
  ayuda: 'Cuenta el marcador a los 90 minutos, sin prórroga ni penaltis.',
  simulado: false,
  existe: () => true,
  // Partidos sin jugar con los dos equipos ya conocidos.
  opciones: ({ torneo, estado }) => estado.jornadas.flatMap((j, i) => j.partidos.filter((p) => p.a && p.b && !p.resultado).flatMap((p) => {
    const [a, b] = [nombreEquipo(torneo, p.a), nombreEquipo(torneo, p.b)];
    return LADOS.map((lado) => ({ seleccion: `${p.id}:${lado}`, partido: p.id, jornada: i, lado, texto: lado === 'empate' ? `Empate: ${a} - ${b}` : lado === 'a' ? `Gana ${a} a ${b}` : `Gana ${b} a ${a}` }));
  })),
  probabilidad({ torneo, estado, motor }, { partido, lado }) {
    const p = buscar(estado, partido);
    const equipo = (id) => torneo.equipos.find((e) => e.id === id);
    return motor.probabilidades(equipo(p.a), equipo(p.b), { campo: p.campo })[lado];
  },
  resolver({ estado }, seleccion) {
    const [id, lado] = seleccion.split(':');
    const r = buscar(estado, id)?.resultado;
    if (!r) return null;
    const salio = r.golesA > r.golesB ? 'a' : r.golesA < r.golesB ? 'b' : 'empate';
    return salio === lado ? 'ganada' : 'perdida';
  },
};
