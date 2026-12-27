// Uso: npm run validar   (revisa todos los equipos de datos/tandas)
import { leerTodos } from './leer-datos.js';
import { validarEquipos } from '../js/datos/validador.js';
import { prepararEquipo } from '../js/datos/equipos.js';

const equipos = leerTodos();
const errores = validarEquipos(equipos);
if (errores.length) {
  console.error(`✗ ${errores.length} errores:\n${errores.map((e) => `  - ${e}`).join('\n')}`);
  process.exit(1);
}
for (const e of equipos.map((e) => prepararEquipo(e))) console.log(`✓ ${e.nombre.padEnd(24)} ${e.nota.toFixed(3)}  ${e.verificacion.estado}`);
