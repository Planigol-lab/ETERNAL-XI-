import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../js/config.js';
import { calcular, configInicial, crearTorneo, jugarJornada, jugarTodo, simularTorneo, validarConfig } from '../js/torneos/index.js';
import { prepararEquipo } from '../js/datos/equipos.js';
import { leerTodos } from '../herramientas/leer-datos.js';

const equipos = leerTodos().map((e) => prepararEquipo(e));
export const nuevo = (n, cambios, semilla = 's') => crearTorneo({ id: 't', nombre: 'x', creado: 'x', semilla, config: { ...configInicial(), ...cambios }, equipos: equipos.slice(0, n), configMotor: CONFIG.motor });

test('con el torneo terminado, el simulador coincide exactamente con la app', () => {
  const ordenes = [['diferencia', 'goles', 'directo', 'victorias'], ['directo', 'diferencia', 'goles', 'victorias'], ['victorias', 'directo', 'goles', 'diferencia']];
  let vistos = 0;
  for (let i = 0; i < 1200; i++) {
    const c = {
      formato: ['liga', 'copa', 'grupos'][i % 3], vueltasLiga: 1 + (i % 2), vueltasCopa: 1 + (Math.floor(i / 2) % 2), finalUnica: i % 5 > 1, tercerPuesto: i % 4 > 1,
      desempates: ordenes[Math.floor(i / 7) % 3], ventajaCampo: i % 6 > 2, grupos: 1 + (i % 5), clasificados: 1 + (Math.floor(i / 5) % 3), terceros: Math.floor(i / 3) % 3,
      ...(i % 11 === 0 && { puntos: { victoria: 1, empate: 0, derrota: 0 } }),
    };
    const n = 3 + (i % 14);
    if (validarConfig({ ...configInicial(), ...c }, n).length) continue;
    vistos++;
    const t = jugarTodo(nuevo(n, c, `x${i}`));
    const e = calcular(t);
    const s = simularTorneo(t, { veces: 1, semilla: 'z' });
    const quien = (k) => Object.keys(s[k]).filter((id) => s[k][id]).sort();
    assert.deepEqual(quien('campeon'), [e.podio.campeon], JSON.stringify(c));
    if (e.cuadro) assert.deepEqual(quien('finalista'), [e.podio.campeon, e.podio.subcampeon].sort());
    if (e.cuadro?.tercero) assert.deepEqual(quien('tercero'), e.podio.terceros);
    if (c.formato === 'grupos') assert.deepEqual(quien('clasificado'), e.grupos.flatMap((g) => g.tabla.filter((f) => f.pasa).map((f) => f.id)).sort());
  }
  assert.ok(vistos > 600, String(vistos));
});

test('las frecuencias del simulador se parecen a jugar el torneo entero muchas veces', () => {
  const t = jugarJornada(nuevo(8, { formato: 'grupos', vueltasCopa: 2, tercerPuesto: true }));
  const s = simularTorneo(t, { veces: 10000, semilla: 'z' });
  const real = { campeon: {}, tercero: {} };
  const N = 4000;
  for (let i = 0; i < N; i++) {
    const { podio } = calcular(jugarTodo({ ...t, semilla: `r${i}` }));
    real.campeon[podio.campeon] = (real.campeon[podio.campeon] ?? 0) + 1;
    real.tercero[podio.terceros[0]] = (real.tercero[podio.terceros[0]] ?? 0) + 1;
  }
  for (const k of ['campeon', 'tercero']) for (const e of t.equipos) {
    assert.ok(Math.abs(s[k][e.id] / s.veces - (real[k][e.id] ?? 0) / N) < 0.035, `${k} ${e.id}`);
  }
});

test('cada simulación reparte un campeón, dos finalistas, un tercero y los clasificados justos', () => {
  const s = simularTorneo(nuevo(16, { formato: 'grupos', grupos: 4, clasificados: 1, terceros: 2, tercerPuesto: true }), { veces: 500, semilla: 'z' });
  const suma = (k) => Object.values(s[k]).reduce((x, y) => x + y, 0);
  assert.deepEqual([suma('campeon'), suma('finalista'), suma('tercero'), suma('clasificado')], [500, 1000, 500, 3000]);
});
