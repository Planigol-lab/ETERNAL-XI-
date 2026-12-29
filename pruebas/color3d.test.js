import assert from 'node:assert/strict';
import test from 'node:test';
import { TONOS, retocar } from '../js/interfaz/color3d.js';

const tinte = ([r, g, b]) => { const [x, n] = [Math.max(r, g, b), Math.min(r, g, b)]; const d = x - n; return ((x === r ? (g - b) / d + 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4) % 6) * 60; };

test('el tono de color no cambia el color de las camisetas', () => {
  const ropa = { rojo: [0.8, 0.06, 0.18], azul: [0, 0.3, 0.6], amarillo: [1, 0.85, 0.1], verde: [0, 0.5, 0.25], celeste: [0.42, 0.68, 0.87], granate: [0.55, 0.12, 0.2] };
  for (const [nombre, tono] of Object.entries(TONOS)) {
    for (const [c, v] of Object.entries(ropa)) {
      const d = Math.abs(tinte(v) - tinte(retocar(v, tono)));
      assert.ok(Math.min(d, 360 - d) < 14, `${c} de ${nombre}: gira ${d}`);
    }
    const blanco = retocar([0.96, 0.96, 0.96], tono);
    assert.ok(Math.min(...blanco) > 0.8, `blanco de ${nombre}: ${blanco}`);
    assert.ok(Math.max(...retocar([0.05, 0.05, 0.05], tono)) < 0.14, `negro de ${nombre}`);
    assert.deepEqual(retocar([0.2, 0.4, 0.6], tono, 0), [0.2, 0.4, 0.6]);
  }
});
