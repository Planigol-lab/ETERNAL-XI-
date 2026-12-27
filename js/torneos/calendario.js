// Todos contra todos: devuelve jornadas con parejas [local, visitante].
export function todosContraTodos(ids, vueltas) {
  const l = ids.length % 2 ? [...ids, null] : [...ids]; // con null descansa su rival
  const n = l.length;
  const indice = new Map(ids.map((id, i) => [id, i]));
  // Reparto exacto de partidos en casa: como mucho uno de diferencia por equipo.
  const local = (a, b) => {
    const [i, j] = [indice.get(a), indice.get(b)];
    if (ids.length % 2 === 0 && i === 0) return j % 2 === 0;
    if (ids.length % 2 === 0 && j === 0) return i % 2 === 1;
    const impar = n - 1;
    return (j - i + impar) % impar <= (impar - 1) / 2;
  };
  const ida = [];
  for (let r = 0; r < n - 1; r++) {
    const jornada = [];
    for (let i = 0; i < n / 2; i++) {
      const pareja = [l[i], l[n - 1 - i]];
      if (pareja.includes(null)) continue;
      jornada.push(local(...pareja) ? pareja : pareja.reverse());
    }
    ida.push(jornada);
    l.splice(1, 0, l.pop());
  }
  return vueltas === 2 ? [...ida, ...ida.map((j) => j.map(([a, b]) => [b, a]))] : ida;
}
