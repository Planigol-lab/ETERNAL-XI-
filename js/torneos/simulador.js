// Termina un torneo miles de veces desde como está ahora. Aplica las mismas reglas que calcular(), con números en vez de fichas para ir rápido.
import { crearAzar, crearMotor } from '../motor/index.js';
import { compararEntreGrupos } from './clasificacion.js';
import { equiposEnCuadro } from './formato.js';
import { calcular, crucesDesdeGrupos, lotesDesempate } from './torneo.js';

export function crearSimulador(torneo) {
  const { config, resultados } = torneo;
  const motor = crearMotor(torneo.motor);
  const eq = torneo.equipos;
  const n = eq.length;
  const indice = new Map(eq.map((e, i) => [e.id, i]));
  const loteReal = lotesDesempate(torneo);
  const lote = eq.map((e) => loteReal.get(e.id));
  const numeros = () => new Array(n).fill(0);

  // --- Grupos o liguilla ---
  const estado = calcular(torneo);
  const criterios = ['puntos', ...config.desempates];
  const grupos = estado.grupos.map((g) => ({
    equipos: g.equipos.map((id) => indice.get(id)),
    completo: g.completo,
    partidos: g.partidos.map((p) => ({ a: indice.get(p.a), b: indice.get(p.b), campo: p.campo, fijo: Boolean(p.resultado), ga: p.resultado?.golesA ?? 0, gb: p.resultado?.golesB ?? 0 })),
  }));
  // Partidos de cada pareja: el enfrentamiento directo los consulta sin recorrer el grupo entero.
  for (const g of grupos) {
    g.entre = new Map();
    for (const p of g.partidos) {
      const k = Math.min(p.a, p.b) * n + Math.max(p.a, p.b);
      if (g.entre.has(k)) g.entre.get(k).push(p);
      else g.entre.set(k, [p]);
    }
  }
  const todosCompletos = grupos.every((g) => g.completo);
  const t = { pj: numeros(), puntos: numeros(), diferencia: numeros(), goles: numeros(), victorias: numeros() };
  const mini = numeros();

  function ordenar(lista, k, g) {
    if (lista.length < 2) return lista;
    if (k === criterios.length) return lista.sort((x, y) => lote[x] - lote[y]);
    let v = t[criterios[k]];
    if (criterios[k] === 'directo') {
      v = mini;
      for (const x of lista) mini[x] = 0;
      const { victoria, empate, derrota } = config.puntos;
      for (let i = 1; i < lista.length; i++) for (let j = 0; j < i; j++) {
        for (const p of g.entre.get(Math.min(lista[i], lista[j]) * n + Math.max(lista[i], lista[j])) ?? []) {
          const d = p.ga - p.gb;
          mini[p.a] += (d > 0 ? victoria : d ? derrota : empate) * 1e6 + d * 1e3 + p.ga;
          mini[p.b] += (d < 0 ? victoria : d ? derrota : empate) * 1e6 - d * 1e3 + p.gb;
        }
      }
    }
    lista.sort((x, y) => v[y] - v[x]);
    // Los tramos iguales pasan al criterio siguiente. Se copian los cortes antes, porque "mini" se reutiliza.
    const cortes = [0];
    for (let i = 1; i < lista.length; i++) if (v[lista[i]] !== v[lista[i - 1]]) cortes.push(i);
    if (cortes.length === lista.length) return lista;
    cortes.push(lista.length);
    const salida = [];
    for (let i = 1; i < cortes.length; i++) salida.push(...ordenar(lista.slice(cortes[i - 1], cortes[i]), k + 1, g));
    return salida;
  }

  function jugarGrupo(g, azar) {
    const { victoria, empate, derrota } = config.puntos;
    for (const x of g.equipos) for (const c in t) t[c][x] = 0;
    for (const p of g.partidos) {
      if (!p.fijo) {
        const r = motor.jugar(eq[p.a], eq[p.b], { azar, campo: p.campo });
        p.ga = r.golesA;
        p.gb = r.golesB;
      }
      const { a, b } = p;
      const d = p.ga - p.gb;
      t.pj[a]++; t.pj[b]++;
      t.goles[a] += p.ga; t.goles[b] += p.gb;
      t.diferencia[a] += d; t.diferencia[b] -= d;
      if (d > 0) { t.puntos[a] += victoria; t.puntos[b] += derrota; t.victorias[a]++; }
      else if (d < 0) { t.puntos[b] += victoria; t.puntos[a] += derrota; t.victorias[b]++; }
      else { t.puntos[a] += empate; t.puntos[b] += empate; }
    }
    return ordenar([...g.equipos], 0, g);
  }

  const comparar = compararEntreGrupos((x) => lote[x]);
  function clasificados(tablas) {
    const puesto = (k) => tablas.flatMap((tabla, g) => (k < tabla.length ? [{ id: tabla[k], grupo: g, pj: t.pj[tabla[k]], puntos: t.puntos[tabla[k]], diferencia: t.diferencia[tabla[k]], goles: t.goles[tabla[k]] }] : [])).sort(comparar);
    const pasan = [];
    for (let k = 0; k < config.clasificados; k++) pasan.push(...puesto(k));
    if (config.terceros) pasan.push(...puesto(config.clasificados).slice(0, config.terceros));
    return pasan;
  }

  // --- Eliminatorias ---
  const casa = config.ventajaCampo ? 'a' : 'neutral';
  function ganador(clave, a, b, vueltas, azar) {
    const primero = resultados[`${clave}-1`];
    if (vueltas === 1) return (primero ?? motor.jugar(eq[a], eq[b], { azar, campo: 'neutral', eliminatoria: true })).ganador === 'a' ? a : b;
    const segundo = resultados[`${clave}-2`];
    if (segundo) return segundo.ganador === 'a' ? b : a;
    const ida = primero ?? motor.jugar(eq[a], eq[b], { azar, campo: casa });
    const vuelta = motor.jugar(eq[b], eq[a], { azar, campo: casa });
    const totalA = ida.golesA + vuelta.golesB;
    const totalB = ida.golesB + vuelta.golesA;
    if (totalA !== totalB) return totalA > totalB ? a : b;
    return motor.desempatar(eq[b], eq[a], { azar, campo: casa }).ganador === 'a' ? b : a;
  }

  const cuenta = { campeon: numeros(), finalista: numeros(), tercero: numeros(), clasificado: numeros() };
  const primerosCopa = config.formato === 'copa' ? torneo.sorteo.cruces.map(([a, b]) => ({ a: indice.get(a), b: indice.get(b), exento: b === null })) : null;

  function una(azar) {
    // El sorteo que deshace empates no se conoce hasta que acaba el grupo.
    if (!todosCompletos) for (const g of grupos) if (!g.completo) for (const x of g.equipos) lote[x] = azar();
    const tablas = grupos.map((g) => jugarGrupo(g, azar));
    if (config.formato === 'liga') {
      cuenta.campeon[tablas[0][0]]++;
      return;
    }
    let entradas = primerosCopa;
    if (!entradas) {
      const pasan = clasificados(tablas);
      for (const f of pasan) cuenta.clasificado[f.id]++;
      entradas = crucesDesdeGrupos(pasan, equiposEnCuadro(config, n));
    }
    for (;;) {
      const k = entradas.length;
      const vueltas = k === 1 && config.finalUnica ? 1 : config.vueltasCopa;
      if (k === 1) {
        cuenta.finalista[entradas[0].a]++;
        cuenta.finalista[entradas[0].b]++;
      }
      const ganan = entradas.map((x, i) => (x.exento ? x.a : ganador(`K${k}-${i}`, x.a, x.b, vueltas, azar)));
      if (k === 1) {
        cuenta.campeon[ganan[0]]++;
        return;
      }
      if (k === 2 && config.tercerPuesto) {
        const pierden = entradas.map((x, i) => (ganan[i] === x.a ? x.b : x.a));
        cuenta.tercero[ganador('T', pierden[0], pierden[1], 1, azar)]++;
      }
      const siguiente = [];
      for (let i = 0; i < k; i += 2) siguiente.push({ a: ganan[i], b: ganan[i + 1], exento: false });
      entradas = siguiente;
    }
  }

  let veces = 0;
  return {
    correr(cuantas, azar) {
      for (let i = 0; i < cuantas; i++) una(azar);
      veces += cuantas;
    },
    // { veces, campeon: { idEquipo: n }, finalista, tercero, clasificado }
    resultado: () => ({ veces, ...Object.fromEntries(Object.entries(cuenta).map(([k, l]) => [k, Object.fromEntries(l.map((x, i) => [eq[i].id, x]))])) }),
  };
}

export function simularTorneo(torneo, { veces, semilla }) {
  const s = crearSimulador(torneo);
  s.correr(veces, crearAzar(semilla));
  return s.resultado();
}
