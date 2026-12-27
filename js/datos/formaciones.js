// Cada puesto: [demarcación, x, y] en % del campo. y = 0 es la portería rival.
// El primer puesto es siempre el portero. El orden es el mismo que el del "once".
const POR = ['POR', 50, 89];
const DEFENSA4 = [['LD', 87, 66], ['DFC', 63, 71], ['DFC', 37, 71], ['LI', 13, 66]];
const DEFENSA3 = [['DFC', 77, 69], ['DFC', 50, 70], ['DFC', 23, 69]];

export const FORMACIONES = {
  '4-3-3': [POR, ...DEFENSA4, ['MC', 74, 43], ['MCD', 50, 50], ['MC', 26, 43], ['ED', 83, 20], ['DC', 50, 12], ['EI', 17, 20]],
  '4-2-4': [POR, ...DEFENSA4, ['MC', 66, 46], ['MC', 34, 46], ['ED', 85, 21], ['DC', 62, 13], ['DC', 38, 13], ['EI', 15, 21]],
  '4-3-1-2': [POR, ...DEFENSA4, ['MC', 76, 45], ['MCD', 50, 51], ['MC', 24, 45], ['MCO', 50, 30], ['DC', 68, 13], ['DC', 32, 13]],
  '4-3-2-1': [POR, ...DEFENSA4, ['MC', 76, 47], ['MCD', 50, 52], ['MC', 24, 47], ['MCO', 67, 28], ['MCO', 33, 28], ['DC', 50, 11]],
  '4-4-2': [POR, ...DEFENSA4, ['MD', 86, 40], ['MC', 62, 45], ['MC', 38, 45], ['MI', 14, 40], ['DC', 66, 16], ['DC', 34, 16]],
  '4-2-3-1': [POR, ...DEFENSA4, ['MC', 65, 49], ['MC', 35, 49], ['ED', 84, 28], ['MCO', 50, 30], ['EI', 16, 28], ['DC', 50, 11]],
  '4-1-4-1': [POR, ...DEFENSA4, ['MCD', 50, 53], ['ED', 86, 32], ['MC', 62, 37], ['MC', 38, 37], ['EI', 14, 32], ['DC', 50, 12]],
  '3-2-4-1': [POR, ...DEFENSA3, ['MCD', 64, 48], ['MCD', 36, 48], ['ED', 87, 26], ['MCO', 62, 30], ['MCO', 38, 30], ['EI', 13, 26], ['DC', 50, 11]],
  '3-4-1-2': [POR, ...DEFENSA3, ['MD', 87, 45], ['MC', 62, 49], ['MC', 38, 49], ['MI', 13, 45], ['MCO', 50, 31], ['DC', 67, 13], ['DC', 33, 13]],
  '3-5-2': [POR, ...DEFENSA3, ['MD', 87, 47], ['MC', 70, 34], ['MCD', 50, 49], ['MC', 30, 34], ['MI', 13, 47], ['DC', 65, 12], ['DC', 35, 12]],
};

export const POSICIONES = {
  POR: 'Portero', LD: 'Lateral derecho', LI: 'Lateral izquierdo', DFC: 'Defensa central',
  MCD: 'Mediocentro defensivo', MC: 'Centrocampista', MCO: 'Mediapunta',
  MD: 'Centrocampista derecho', MI: 'Centrocampista izquierdo',
  ED: 'Extremo derecho', EI: 'Extremo izquierdo', DC: 'Delantero centro',
};
