// Puerta de entrada al motor. El resto de la app SOLO importa este archivo.
//
// Contrato que debe cumplir cualquier motor nuevo:
//   probabilidades(equipoA, equipoB, { campo })            -> { a, empate, b }  (suman 1)
//   jugar(equipoA, equipoB, { azar, campo, eliminatoria }) -> { resultado, golesA, golesB, prorroga, penaltis, ganador }
//   desempatar(equipoA, equipoB, { azar, campo })          -> { prorroga, penaltis, ganador }
// Los goleadores se sortean aparte (goleadores.js) a partir del marcador, así que valen para cualquier motor.
// "campo" vale 'neutral', 'a' o 'b'. Los equipos llegan enteros (nota, once, plantilla...).
import { crearMotorV1, validarParametros as validarV1 } from './motor-v1.js';
import { crearAzar } from './aleatorio.js';

export { crearAzar, nuevaSemilla } from './aleatorio.js';
export { goleadoresPartido, goleadoresSimulacion } from './goleadores.js';

const MOTORES = { v1: { crear: crearMotorV1, validar: validarV1 } };

export function crearMotor(configMotor) {
  const motor = MOTORES[configMotor.activo];
  if (!motor) throw new Error(`Motor desconocido: ${configMotor.activo}`);
  return motor.crear(configMotor);
}

export function validarMotor(configMotor) {
  return MOTORES[configMotor.activo].validar(configMotor);
}

export function simularMuchos(motor, a, b, { veces, semilla, campo }) {
  const azar = crearAzar(semilla);
  const cuenta = { a: 0, empate: 0, b: 0 };
  const marcadores = new Map();
  let golesA = 0;
  let golesB = 0;
  for (let i = 0; i < veces; i++) {
    const p = motor.jugar(a, b, { azar, campo });
    cuenta[p.resultado]++;
    golesA += p.golesA;
    golesB += p.golesB;
    const clave = `${p.golesA}-${p.golesB}`;
    marcadores.set(clave, (marcadores.get(clave) ?? 0) + 1);
  }
  return {
    veces,
    cuenta,
    real: { a: cuenta.a / veces, empate: cuenta.empate / veces, b: cuenta.b / veces },
    teorico: motor.probabilidades(a, b, { campo }),
    totalGolesA: golesA,
    totalGolesB: golesB,
    mediaGolesA: golesA / veces,
    mediaGolesB: golesB / veces,
    marcadores: [...marcadores].map(([marcador, n]) => ({ marcador, frecuencia: n / veces }))
      .sort((x, y) => y.frecuencia - x.frecuencia).slice(0, 5),
  };
}
