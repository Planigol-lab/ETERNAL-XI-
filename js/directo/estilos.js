// Cómo se remata en el 3D: vaselina, chilena, falta directa... Es solo la forma de contarlo: quién marca, cuándo y si entra
// ya viene decidido. Manda lo que dice la narración; si no dice nada concreto, se sortea entre lo que no la contradice.
//   estiloRemate(evento, azar) -> 'normal' | 'cabeza' | 'lejos' | 'vaselina' | 'chilena' | 'volea' | 'rebote' | 'falta'
export const ESTILOS = ['normal', 'cabeza', 'lejos', 'vaselina', 'chilena', 'volea', 'rebote', 'falta'];

// Lo que se lee debajo del «¡GOL!».
export const ROTULOS = {
  cabeza: 'De cabeza', lejos: 'Desde fuera del área', vaselina: 'De vaselina', chilena: 'De chilena', volea: 'De volea', rebote: 'Tras un rechace', falta: 'De falta directa',
};

// La chilena es rara a propósito: solo en algunos goles.
const DICE = [
  [/pica el balón|vaselina/, 'vaselina'], [/hilena/, 'chilena'], [/caza el rechace/, 'rebote'], [/olea de|una volea/, 'volea'],
  [/abezazo|entro de|entro,/, 'cabeza'], [/desde lejos|desde fuera del área/, 'lejos'],
];
const SORTEOS = [
  [/junto al palo, imposible|la clava arriba|gran parada|¡Paradón|punta de los dedos|¡Al palo|¡Larguero|¡Poste|La madera/, [['falta', 0.34], ['lejos', 0.24]]],
  [/desde la frontal/, [['falta', 0.35]]],
  [/de primeras/, [['volea', 0.5], ['chilena', 0.12]]],
];

export function estiloRemate({ tipo, texto }, azar) {
  const dicho = DICE.find(([frase]) => frase.test(texto))?.[1];
  if (dicho) return dicho;
  if (tipo === 'bloqueo') return 'normal'; // el defensa llega a tapar: ni barrera ni tiro lejano
  let x = azar();
  for (const [estilo, peso] of SORTEOS.find(([frase]) => frase.test(texto))?.[1] ?? []) if ((x -= peso) < 0) return estilo;
  return 'normal';
}
