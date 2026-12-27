import { readFileSync, readdirSync } from 'node:fs';

const raiz = new URL('../', import.meta.url);
export const leerJson = (ruta) => JSON.parse(readFileSync(new URL(ruta, raiz), 'utf8'));

export function leerTodos() {
  const { tandas } = leerJson('datos/indice.json');
  const olvidadas = readdirSync(new URL('datos/tandas/', raiz)).filter((f) => f.endsWith('.json') && !tandas.includes(f));
  if (olvidadas.length) throw new Error(`Faltan en datos/indice.json: ${olvidadas.join(', ')}`);
  return tandas.flatMap((t) => leerJson(`datos/tandas/${t}`).equipos);
}
