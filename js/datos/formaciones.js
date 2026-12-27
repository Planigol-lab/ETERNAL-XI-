// Cada puesto: [demarcación, x, y] en % del campo. y = 0 es la portería rival.
// El primer puesto es siempre el portero. El orden es el mismo que el del "once".
const POR = ['POR', 50, 91];
const DEFENSA4 = [['LD', 87, 69], ['DFC', 63, 74], ['DFC', 37, 74], ['LI', 13, 69]];
const DEFENSA3 = [['DFC', 76, 73], ['DFC', 50, 76], ['DFC', 24, 73]];

export const FORMACIONES = {
  '4-3-3': [POR, ...DEFENSA4, ['MC', 74, 46], ['MCD', 50, 53], ['MC', 26, 46], ['ED', 83, 21], ['DC', 50, 13], ['EI', 17, 21]],
  '4-3-1-2': [POR, ...DEFENSA4, ['MC', 76, 48], ['MCD', 50, 54], ['MC', 24, 48], ['MCO', 50, 32], ['DC', 68, 14], ['DC', 32, 14]],
  '4-3-2-1': [POR, ...DEFENSA4, ['MC', 76, 50], ['MCD', 50, 55], ['MC', 24, 50], ['MCO', 67, 30], ['MCO', 33, 30], ['DC', 50, 12]],
  '4-4-2': [POR, ...DEFENSA4, ['MD', 86, 43], ['MC', 62, 48], ['MC', 38, 48], ['MI', 14, 43], ['DC', 66, 17], ['DC', 34, 17]],
  '4-2-3-1': [POR, ...DEFENSA4, ['MC', 65, 52], ['MC', 35, 52], ['ED', 84, 30], ['MCO', 50, 32], ['EI', 16, 30], ['DC', 50, 12]],
  '4-1-4-1': [POR, ...DEFENSA4, ['MCD', 50, 56], ['ED', 86, 34], ['MC', 62, 39], ['MC', 38, 39], ['EI', 14, 34], ['DC', 50, 13]],
  '3-2-4-1': [POR, ...DEFENSA3, ['MCD', 64, 55], ['MCD', 36, 55], ['ED', 87, 31], ['MCO', 62, 35], ['MCO', 38, 35], ['EI', 13, 31], ['DC', 50, 12]],
  '3-5-2': [POR, ...DEFENSA3, ['MD', 88, 43], ['MC', 69, 48], ['MCD', 50, 54], ['MC', 31, 48], ['MI', 12, 43], ['DC', 66, 16], ['DC', 34, 16]],
};

export const POSICIONES = {
  POR: 'Portero', LD: 'Lateral derecho', LI: 'Lateral izquierdo', DFC: 'Defensa central',
  MCD: 'Mediocentro defensivo', MC: 'Centrocampista', MCO: 'Mediapunta',
  MD: 'Centrocampista derecho', MI: 'Centrocampista izquierdo',
  ED: 'Extremo derecho', EI: 'Extremo izquierdo', DC: 'Delantero centro',
};
