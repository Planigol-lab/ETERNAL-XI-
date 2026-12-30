import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../js/config.js';
import { prepararEquipo } from '../js/datos/equipos.js';
import { crearAlmacen } from '../js/guardado/almacen.js';
import { crearMotor, crearAzar, goleadoresPartido } from '../js/motor/index.js';
import { claveApodo, errorApodo, escribirCodigo, limpiarCodigo } from '../js/online/apodo.js';
import { abrirCuenta, adoptar, apuntarCobro, entregarPendiente, porCobrar, sinCuenta } from '../js/online/index.js';
import { fechaReto, jugarReto, retoDe } from '../js/reto/index.js';
import { archivosServidor } from '../herramientas/servidor.js';
import { leerTodos } from '../herramientas/leer-datos.js';
import { crearServidor } from '../servidor/atender.js';

const equipos = leerTodos().map((e) => prepararEquipo(e));
const copia = (x) => JSON.parse(JSON.stringify(x));

function bdFalsa() {
  const filas = [];
  const limites = {};
  const mejor = (x, y) => y.tope - x.tope || y.veces - x.veces || (x.fecha < y.fecha ? -1 : 1);
  return {
    filas,
    crear: async (f) => { if (filas.some((x) => x.clave === f.clave)) return false; filas.push(copia({ ...f, id: String(filas.length + 1) })); return true; },
    leer: async (codigo) => copia(filas.find((f) => f.codigo === codigo) ?? null),
    guardar: async (id, paso, cambios) => { const f = filas.find((x) => x.id === id && x.paso === paso); if (f) Object.assign(f, copia(cambios)); return Boolean(f); },
    borrar: async (id) => { filas.splice(filas.findIndex((f) => f.id === id), 1); },
    clasificacion: async (n) => filas.filter((f) => f.tope).sort(mejor).slice(0, n),
    delante: async (f) => filas.filter((x) => x.id !== f.id && mejor(x, f) < 0).length,
    sumarLimite: async (k) => (limites[k] = (limites[k] ?? 0) + 1),
  };
}
function montar() {
  const bd = bdFalsa();
  const reloj = { t: Date.parse('2027-01-10T10:00:00Z') };
  const servidor = crearServidor({ bd, equipos, sal: 'sal', hora: () => new Date(reloj.t) });
  const pedir = async (accion, datos = {}, codigo = null, ip = '1.1.1.1') => {
    reloj.t += 5000;
    const r = await servidor(new Request('http://x/', { method: 'POST', body: JSON.stringify({ ...datos, accion }), headers: { 'x-forwarded-for': ip, ...(codigo ? { 'x-codigo': codigo } : {}) } }));
    return { estado: r.status, ...(await r.json()) };
  };
  return { bd, reloj, pedir };
}

test('apodos: iguales aunque se escriban distinto, sin insultos; y códigos', () => {
  assert.equal(claveApodo('  P3pé_10 '), claveApodo('pepeio'));
  assert.equal(errorApodo('Iñaki 10'), null);
  for (const mal of ['ab', 'x'.repeat(17), '<b>hola</b>', '...', 'h1tl3r', 'P.u.t.a', undefined]) assert.ok(errorApodo(mal), String(mal));
  assert.equal(limpiarCodigo('abcd-efgh-jkmn-pqrs'), 'ABCDEFGHJKMNPQRS');
  assert.equal(limpiarCodigo('ABCD'), null);
  assert.equal(escribirCodigo('ABCDEFGHJKMNPQRS'), 'ABCD-EFGH-JKMN-PQRS');
});

test('el servidor tiene los mismos equipos y reglas que la app', async () => {
  const archivos = archivosServidor();
  const { EQUIPOS } = await import(`data:text/javascript,${encodeURIComponent(archivos.get('servidor/equipos.js'))}`);
  const suyos = EQUIPOS.map((e) => prepararEquipo(e));
  assert.deepEqual(suyos.map((e) => [e.id, e.nombre, e.nota, e.titulares.map((j) => [j.id, j.nota])]), equipos.map((e) => [e.id, e.nombre, e.nota, e.titulares.map((j) => [j.id, j.nota])]));
  const partido = (l, i) => { const [a, b] = [l[i], l[(i * 7 + 3) % l.length]]; const p = crearMotor(CONFIG.motor).jugar(a, b, { azar: crearAzar(`s${i}`), campo: 'neutral', eliminatoria: true }); return [p, goleadoresPartido(p, a, b, { semilla: `s${i}`, parametros: CONFIG.motor.goleadores })]; };
  for (let i = 0; i < equipos.length; i++) assert.deepEqual(partido(suyos, i), partido(equipos, i));
  for (const d of ['2027-01-10', '2027-02-14']) { const [x, y] = [suyos, equipos].map((l) => retoDe(d, l)); assert.deepEqual([x.a.id, x.b.id, jugarReto(x)], [y.a.id, y.b.id, jugarReto(y)]); }
  assert.ok(![...archivos.keys()].some((r) => r.includes('interfaz')));
});

test('crear, entrar y borrar una cuenta', async () => {
  const { bd, pedir } = montar();
  const r = await pedir('crear', { apodo: 'Ana  Gol' });
  assert.equal(r.apodo, 'Ana Gol');
  assert.equal(r.nuevas.length, 8);
  assert.equal(r.cartas.lista.length, 8);
  assert.ok(!JSON.stringify(bd.filas).includes(r.codigo), 'el código no se guarda');
  assert.equal((await pedir('crear', { apodo: 'anagol' })).error, 'cogido');
  assert.equal((await pedir('crear', { apodo: '<x>' })).error, 'apodo');
  assert.equal((await pedir('ver', {}, r.codigo)).paso, 1);
  assert.equal((await pedir('ver', {}, 'ABCDEFGHJKMNPQRS')).estado, 401);
  assert.equal((await pedir('ver')).error, 'cuenta');
  await pedir('borrar', {}, r.codigo);
  assert.equal(bd.filas.length, 0);
  for (let i = 0; i < CONFIG.online.cuentasDia; i++) await pedir('crear', { apodo: `grupo${'abcdefghijklmnopqrstuvwxyz'[i]}` }, null, '9.9.9.9');
  assert.equal((await pedir('crear', { apodo: 'otromas' }, null, '9.9.9.9')).error, 'cuentas');
  for (let i = 0; i < CONFIG.online.cuentasDia; i++) await pedir('crear', { apodo: `movil${'abcdefghijklmnopqrstuvwxyz'[i]}` }, null, `2a02:9130:1:2:${i}::1`);
  assert.equal((await pedir('crear', { apodo: 'otromovil' }, null, '2a02:9130:1:2:ff::9')).error, 'cuentas');
  assert.equal((await pedir('crear', { apodo: 'otrared' }, null, '2a02:9130:1:3::9')).apodo, 'otrared');
});

test('jugar: la semilla no sale nunca antes, no se juega dos veces y solo valen las cartas que se tienen', async () => {
  const { bd, reloj, pedir } = montar();
  const c = await pedir('crear', { apodo: 'Jugador' });
  let r = await pedir('empezar', { paso: 1, equipo: 'barcelona-2010-11' }, c.codigo);
  assert.equal(r.rachas.actual.semilla, 'online');
  assert.ok(equipos.some((e) => e.id === r.rachas.actual.sorteado));
  assert.equal((await pedir('empezar', { paso: r.paso, equipo: 'barcelona-2010-11' }, c.codigo)).error, 'atrasado');
  const once = equipos.find((e) => e.id === 'barcelona-2010-11').titulares.map((j) => j.id);
  const secreta = bd.filas[0].estado.rachas.actual.semilla;
  const buena = r.cartas.lista.find((x) => x.rareza === 'diamante').id;
  const antes = r;
  r = await pedir('jugar', { paso: r.paso, directo: true, puestas: { [once[1]]: buena, [once[2]]: buena, [once[3]]: 'inventada', nadie: r.cartas.lista[0].id } }, c.codigo);
  assert.equal(r.jugado.b, antes.rachas.actual.sorteado);
  assert.deepEqual(r.cartas.lista.filter((x) => x.usos < 5).map((x) => x.id), [buena]);
  assert.ok(r.jugado.semilla.startsWith(secreta));
  if (r.rachas.actual) assert.notEqual(bd.filas[0].estado.rachas.actual.semilla, secreta);
  assert.ok(!JSON.stringify(r).includes(bd.filas[0].estado.rachas.actual?.semilla ?? 'nada-que-buscar'));
  const repetido = await pedir('jugar', { paso: antes.paso, puestas: {} }, c.codigo);
  assert.equal(repetido.error, 'atrasado');
  assert.equal(repetido.rachas.ultimo.fecha, r.rachas.ultimo.fecha);
  // Dos peticiones a la vez con el mismo paso: solo cuenta una.
  if (!r.rachas.actual) r = await pedir('empezar', { paso: r.paso, equipo: 'barcelona-2010-11' }, c.codigo);
  const dos = await Promise.all([1, 2].map(() => pedir('jugar', { paso: r.paso }, c.codigo)));
  assert.equal(dos.filter((x) => !x.error).length, 1);
  // Sin esperar.
  let v = await pedir('ver', {}, c.codigo);
  if (!v.rachas.actual) v = await pedir('empezar', { paso: v.paso, equipo: 'barcelona-2010-11' }, c.codigo);
  bd.filas[0].estado.ritmo.ultimo = reloj.t + 4900;
  assert.equal((await pedir('jugar', { paso: v.paso }, c.codigo)).error, 'deprisa');
});

test('ranking: manda el nivel, luego las veces y luego la fecha', async () => {
  const { pedir } = montar();
  const cuentas = [];
  for (const [i, apodo] of ['uno', 'dos', 'tres', 'cuatro'].entries()) {
    const c = await pedir('crear', { apodo });
    let e = c;
    for (let k = 0; k < 12 + i; k++) {
      if (!e.rachas.actual) e = await pedir('empezar', { paso: e.paso, equipo: 'real-madrid-2016-17' }, c.codigo);
      e = await pedir('jugar', { paso: e.paso }, c.codigo);
      assert.ok(!e.error, e.error);
    }
    cuentas.push(c);
  }
  const r = await pedir('ranking', {}, cuentas[2].codigo);
  for (let i = 1; i < r.lista.length; i++) assert.ok(r.lista[i - 1].tope > r.lista[i].tope || (r.lista[i - 1].tope === r.lista[i].tope && r.lista[i - 1].veces >= r.lista[i].veces));
  assert.equal(r.lista[r.yo.puesto - 1].apodo, 'tres');
  assert.deepEqual(Object.keys(r.lista[0]).sort(), ['apodo', 'equipo', 'fecha', 'tope', 'veces']);
  assert.equal((await pedir('ranking')).yo, null);
});

test('retos y actividad: una vez, desde el día de la cuenta y con el pronóstico comprobado', async () => {
  const { reloj, pedir } = montar();
  const c = await pedir('crear', { apodo: 'Retos' });
  const { partido } = jugarReto(retoDe('2027-01-10', equipos));
  const clavado = { fecha: '2027-01-10', pronostico: { a: partido.golesA, b: partido.golesB, goleador: null }, carta: 'nada', exacto: false };
  let r = await pedir('cobrar', { retos: [{ ...clavado, fecha: '2027-01-08' }, { ...clavado, fecha: '2027-01-12' }, clavado, clavado], caras: true, torneos: true }, c.codigo);
  assert.deepEqual(r.nuevas.map((x) => [x.origen, x.rareza]).sort(), [['cara', 'bronce'], ['reto', 'diamante'], ['torneo', 'plata']]);
  assert.deepEqual(r.retos.map((x) => x.carta), [null, null, 'diamante', 'diamante']);
  r = await pedir('cobrar', { retos: [clavado], caras: true, torneos: true }, c.codigo);
  assert.equal(r.nuevas.length, 0);
  reloj.t += 86400000;
  assert.equal((await pedir('cobrar', { caras: true }, c.codigo)).nuevas.length, 1);
});

test('la app: lo de antes se aparta y vuelve, y el premio no se ve hasta el final', async () => {
  const { pedir } = montar();
  const caja = {};
  const almacen = crearAlmacen({ getItem: (k) => caja[k] ?? null, setItem: (k, v) => { caja[k] = v; } });
  const antes = copia(almacen.datos.cartas);
  const c = await pedir('crear', { apodo: 'App' });
  almacen.guardar(abrirCuenta(almacen.datos, c, c.codigo));
  // Hasta ganar un partido con premio.
  let premio = null;
  for (let k = 0; k < 400 && !premio; k++) {
    if (!almacen.datos.rachas.actual) almacen.guardar(adoptar(almacen.datos, await pedir('empezar', { paso: almacen.datos.cuenta.paso, equipo: 'barcelona-2008-09' }, c.codigo), { suPuesto: true }));
    const r = await pedir('jugar', { paso: almacen.datos.cuenta.paso, directo: true }, c.codigo);
    almacen.guardar({ ...adoptar(almacen.datos, r, { ocultar: r.nuevas, suPuesto: true }), directo: { racha: true } });
    assert.equal(almacen.datos.rachas.ultimo.premio, null);
    assert.equal(entregarPendiente(almacen.datos), null, 'mientras se ve, no');
    // Preguntar mientras tanto tampoco lo destripa.
    almacen.guardar(adoptar(almacen.datos, await pedir('ver', {}, c.codigo)));
    assert.equal(almacen.datos.rachas.ultimo.premio, null);
    assert.ok(almacen.datos.directo);
    if (r.nuevas.length) { premio = r.nuevas; assert.ok(!almacen.datos.cartas.lista.some((x) => x.id === premio[0].id)); }
    almacen.guardar({ directo: null });
    almacen.guardar(entregarPendiente(almacen.datos).cambios);
    assert.deepEqual(almacen.datos.cartas.lista.map((x) => x.id), r.cartas.lista.map((x) => x.id));
  }
  assert.ok(premio);
  // Guardar y volver a leer.
  assert.equal(crearAlmacen({ getItem: (k) => caja[k] ?? null, setItem() {} }).datos.cuenta.codigo, c.codigo);
  // La copia no lleva la cuenta, e importarla no la quita.
  const texto = almacen.exportar();
  assert.ok(!texto.includes(c.codigo));
  assert.deepEqual(JSON.parse(texto).datos.cartas, antes);
  const { datos } = almacen.leerCopia(texto);
  assert.equal(datos.cuenta.codigo, c.codigo);
  assert.deepEqual(datos.rachas, almacen.datos.rachas);
  assert.deepEqual(sinCuenta(almacen.datos).cartas, antes);
  almacen.borrar();
  assert.equal(almacen.datos.cuenta, null);
});

test('la app: cobra una vez los retos y la actividad de hoy', async () => {
  const { pedir } = montar();
  const caja = {};
  const almacen = crearAlmacen({ getItem: (k) => caja[k] ?? null, setItem: (k, v) => { caja[k] = v; } });
  const c = await pedir('crear', { apodo: 'Cobro' });
  almacen.guardar(abrirCuenta(almacen.datos, c, c.codigo));
  const hoy = '2027-01-10';
  assert.equal(porCobrar(almacen.datos, hoy), null);
  const { a, b } = retoDe(hoy, equipos);
  almacen.guardar({ reto: [{ fecha: hoy, a: a.id, b: b.id, pronostico: { a: 9, b: 9, goleador: null }, golesA: 0, golesB: 1, signo: false, exacto: false, goleador: false }], cartas: { ...almacen.datos.cartas, hoy: { dia: hoy, caras: 3, torneos: 0, dados: [] } } });
  const pide = porCobrar(almacen.datos, hoy);
  assert.deepEqual([pide.retos.length, pide.caras, pide.torneos], [1, true, false]);
  const r = await pedir('cobrar', pide, c.codigo);
  assert.equal(r.nuevas.length, 2);
  almacen.guardar(apuntarCobro(almacen.datos, r));
  assert.ok(almacen.datos.reto[0].carta);
  assert.equal(porCobrar(almacen.datos, hoy), null);
  assert.equal(fechaReto(new Date('2027-01-10T23:30:00Z')), '2027-01-11');
});
