// ÚNICO archivo de configuración: todos los parámetros ajustables están aquí.
// Los de "motor.resultado" también se pueden cambiar desde Ajustes en la app.
export const CONFIG = {
  app: { nombre: 'Eternal XI', version: '0.1.0' },

  notas: {
    minima: 1,
    maxima: 10,
    decimales: 3,
    // Peso de cada criterio. Deben sumar 1.
    pesos: { rendimiento: 0.40, importancia: 0.25, comparacion: 0.20, titulos: 0.15 },
  },

  equipos: { titulares: 11, minimoSuplentes: 5, primerAnio: 2000 },

  motor: {
    activo: 'v1',
    // Fórmula de probabilidades 1X2.
    resultado: {
      escala: 3,        // cuanto mayor, menos pesa la diferencia de nota
      empateBase: 0.27, // probabilidad de empate entre equipos iguales
      empateAncho: 2,   // cuanto mayor, más empates entre equipos distintos
    },
    ventajaCampo: 0.35, // puntos de nota que suma jugar en casa
    marcador: {
      golesMedios: 2.7,  // goles por partido entre equipos iguales
      sesgo: 0.22,       // cuánto desplaza los goles la diferencia de nota
      golesMinimos: 0.3, // media mínima de goles de un equipo
      maximoGoles: 9,
    },
    prorroga: {
      probDecidida: 0.45, // prórrogas que no llegan a penaltis
      pesoCalidad: 0.6,   // 0 = moneda al aire, 1 = toda la ventaja del mejor
      probSegundoGol: 0.25,
    },
    penaltis: { acierto: 0.76, pesoCalidad: 0.3, rondas: 5 },
  },

  caraACara: { simulaciones: [100, 1000, 10000], simulacionesPorDefecto: 1000, historialMaximo: 20 },
};
