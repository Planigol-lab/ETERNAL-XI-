import assert from 'node:assert/strict';
import test from 'node:test';
import { CONFIG } from '../js/config.js';
import { ANCHO, ESTILOS, LARGO, crearCamara, crearCampo, crearGuion, crearResumen, elegirAmbiente, estadoEn, figuraPartido } from '../js/directo/index.js';
import { crearAzar, crearMotor, goleadoresPartido } from '../js/motor/index.js';
import { prepararEquipo } from '../js/datos/equipos.js';
import { PEINADOS, aspecto, dibujoCamiseta } from '../js/interfaz/aspecto3d.js';
import { ALZA, GOLPEO, TIPOS, manosCopa, postura } from '../js/interfaz/posturas3d.js';
import { leerTodos } from '../herramientas/leer-datos.js';

const equipos = leerTodos().map((e) => prepararEquipo(e));
const motor = crearMotor(CONFIG.motor);
function jugar(i, extra = {}) {
  const a = equipos[i % equipos.length];
  const b = equipos[(i * 7 + 1 + (i % equipos.length)) % equipos.length === i % equipos.length ? (i + 1) % equipos.length : (i * 7 + 1 + (i % equipos.length)) % equipos.length];
  const semilla = `s${i}`;
  const partido = motor.jugar(a, b, { azar: crearAzar(semilla), eliminatoria: i % 2 === 0 });
  const goles = goleadoresPartido(partido, a, b, { semilla, parametros: CONFIG.motor.goleadores });
  const guion = crearGuion(partido, goles, a, b, { semilla, parametros: CONFIG.directo, pesos: CONFIG.motor.goleadores.pesoPosicion, penaltis: CONFIG.motor.penaltis, ...extra });
  return { a, b, semilla, partido, goles, guion };
}

test('el directo cuenta exactamente el resultado del motor, con sus goleadores y sus penaltis', () => {
  let conPenaltis = 0;
  for (let i = 0; i < 1500; i++) {
    const { partido, goles, guion } = jugar(i);
    const fin = estadoEn(guion, guion.duracion);
    assert.ok(fin.terminado);
    assert.equal(fin.datos.a.goles, partido.golesA + (partido.prorroga?.a ?? 0));
    assert.equal(fin.datos.b.goles, partido.golesB + (partido.prorroga?.b ?? 0));
    assert.deepEqual(fin.eventos.filter((e) => e.tipo === 'gol').map((e) => [e.lado, e.id, e.minuto]), goles.map((g) => [g.lado, g.id, g.minuto]));
    assert.deepEqual(fin.penaltis, partido.penaltis ? { a: partido.penaltis.a, b: partido.penaltis.b } : null);
    if (partido.penaltis) conPenaltis++;
    guion.eventos.forEach((e, k) => {
      assert.ok(!k || e.s >= guion.eventos[k - 1].s, 'en orden');
      assert.ok(!/[{}]|undefined|null/.test(e.texto), e.texto);
    });
    for (const l of ['a', 'b']) assert.ok(fin.datos[l].posesion >= 20 && fin.datos[l].posesion <= 80 && fin.datos[l].tiros >= fin.datos[l].puerta && fin.datos[l].puerta >= fin.datos[l].goles);
  }
  assert.ok(conPenaltis > 20);
});

test('dura tres minutos y no adelanta nada', () => {
  for (let i = 1; i < 60; i += 2) {
    const { guion } = jugar(i);
    assert.ok(guion.duracion > 178 && guion.duracion < 182, String(guion.duracion));
    let antes = 0;
    for (let s = 0; s <= guion.duracion; s += 7) {
      const e = estadoEn(guion, s);
      assert.ok(e.minuto >= antes && e.minuto <= 90);
      assert.ok(e.eventos.every((x) => x.s <= s));
      antes = e.minuto;
    }
  }
});

test('la misma semilla se narra igual y no cambia el azar del motor', () => {
  assert.deepEqual(jugar(8).guion, jugar(8).guion);
  assert.deepEqual(jugar(8).partido, jugar(8).partido);
});

test('en la vuelta de una eliminatoria dice quién pasa, aunque pierda el partido', () => {
  const [a, b] = equipos;
  const partido = { golesA: 1, golesB: 0, prorroga: null, penaltis: null, ganador: 'b' };
  const goles = goleadoresPartido(partido, a, b, { semilla: 'x', parametros: CONFIG.motor.goleadores });
  const g = crearGuion(partido, goles, a, b, { semilla: 'x', parametros: CONFIG.directo, pesos: CONFIG.motor.goleadores.pesoPosicion, penaltis: CONFIG.motor.penaltis, ida: { golesA: 3, golesB: 0 } });
  assert.match(g.eventos.at(-1).texto, /Pasa /);
  assert.ok(!/Gana /.test(g.eventos.at(-1).texto));
});

// En la segunda parte los equipos han cambiado de campo.
const aDerecha = (e) => e.penaltis || (e.lado === 'a') !== (e.minuto > 45 && e.minuto <= 90);
const crear = ({ guion, a, b, semilla }) => crearCampo(guion, a, b, { semilla, parametros: CONFIG.directo.campo });

test('el campo 2D enseña lo mismo que cuenta la narración', () => {
  let goles = 0;
  for (let i = 0; i < 40; i++) {
    const x = jugar(i);
    const campo = crear(x);
    for (const e of x.guion.eventos.filter((y) => y.lado)) {
      const { balon, gol } = campo.escena(e.s + 0.01);
      const porteria = aDerecha(e) ? LARGO : 0;
      const cerca = Math.abs(balon.x - porteria);
      if (e.tipo === 'gol' || e.tipo === 'penaltiGol') {
        assert.ok(cerca > 0 && (porteria ? balon.x > LARGO : balon.x < 0) && Math.abs(balon.y - ANCHO / 2) < 3.66, `${e.tipo} dentro`);
      }
      if (e.tipo === 'gol') { goles++; assert.equal(gol.id, e.id); }
      if (['fuera', 'penaltiFallo'].includes(e.tipo)) assert.ok(cerca < 3 && !(Math.abs(balon.y - ANCHO / 2) < 3.66 && (porteria ? balon.x > LARGO : balon.x < 0)), 'no entra');
      if (['parada', 'poste'].includes(e.tipo)) assert.ok(cerca < 3);
    }
  }
  assert.ok(goles > 60);
});

test('en el campo 2D nadie se sale ni da saltos, y siempre se ve igual', () => {
  for (let i = 0; i < 12; i++) {
    const x = jugar(i);
    const [campo, repetido] = [crear(x), crear(x)];
    assert.deepEqual(repetido.escena(150), campo.escena(150));
    let antes = null;
    for (let s = 0; s <= x.guion.duracion; s += 0.1) {
      const e = campo.escena(s);
      const gente = [...e.a, ...e.b, e.arbitro];
      assert.equal(gente.length, 23);
      gente.forEach((q, k) => {
        assert.ok(q.x > -3 && q.x < LARGO + 3 && q.y > -3 && q.y < ANCHO + 3, `jugador ${k} en ${s}`);
        if (antes) assert.ok(Math.hypot(q.x - antes[k].x, q.y - antes[k].y) < 10, `salto de ${k} en ${s}`);
      });
      assert.ok(e.balon.x >= -4 && e.balon.x <= LARGO + 4 && e.balon.y >= -4 && e.balon.y <= ANCHO + 4);
      antes = gente;
    }
  }
});

test('córners, faltas, celebraciones y penaltis del campo 2D', () => {
  const visto = { corner: 0, falta: 0, celebra: 0, tanda: 0 };
  const lejos = (q, x, y) => Math.hypot(q.x - x, q.y - y);
  for (let i = 0; i < 60; i++) {
    const x = jugar(i);
    const campo = crear(x);
    const jugadas = x.guion.eventos.filter((e) => e.tipo !== 'aviso');
    jugadas.forEach((e, n) => {
      const hueco = (jugadas[n + 1]?.s ?? Infinity) - e.s;
      const pasos = Array.from({ length: 45 }, (_, k) => campo.escena(e.s + k / 10));
      if (e.tipo === 'corner' && hueco > 6) {
        visto.corner++;
        const meta = aDerecha(e) ? LARGO : 0;
        assert.ok(pasos.some((p) => Math.min(lejos(p.balon, meta, 0), lejos(p.balon, meta, ANCHO)) < 1), 'se saca desde la esquina');
        assert.ok(pasos.some((p) => p.aviso?.texto === 'Córner' && p.aviso.lado === e.lado));
        assert.ok(pasos.every((p) => p.balon.x <= LARGO + 2 && p.balon.x >= -2 && !p.gol), 'no es gol');
      }
      if (e.tipo === 'falta' && hueco > 4.5) {
        visto.falta++;
        assert.ok(pasos.some((p) => p.gestos.some((g) => g.tipo === 'suelo' && g.lado === e.lado && x[e.lado].titulares[g.i].id === e.quien.j)));
      }
      if (e.tipo === 'gol' && hueco > 7.1) {
        visto.celebra++;
        const p = campo.escena(e.s + 2);
        assert.equal(x[e.lado].titulares[p.celebra.i].id, e.id);
        const suyo = p[e.lado][p.celebra.i];
        assert.ok(p[e.lado].filter((q) => lejos(q, suyo.x, suyo.y) < 9).length >= 5, 'le rodean los suyos');
      }
      if (e.penaltis) {
        visto.tanda++;
        const { tanda, camara } = campo.escena(e.s + 0.01);
        assert.equal(camara, 1);
        assert.deepEqual({ a: tanda.a.filter(Boolean).length, b: tanda.b.filter(Boolean).length }, e.penaltis);
        assert.equal(tanda.texto === '¡GOL!', e.tipo === 'penaltiGol');
      }
    });
  }
  for (const [k, n] of Object.entries(visto)) assert.ok(n > 5, `${k}: ${n}`);
});

test('en el descanso los equipos cambian de campo', () => {
  for (let i = 0; i < 30; i++) {
    const x = jugar(i);
    const campo = crear(x);
    const porteros = (s) => { const e = campo.escena(s); return [e.a[0].x < LARGO / 2, e.b[0].x > LARGO / 2, e.cambiados]; };
    for (const t of x.guion.tramos.filter((y) => y.hasta > y.desde)) for (const s of [t.s + 0.1, (t.s + t.fin) / 2, t.fin]) {
      const segunda = t.nombre === 'Segunda parte';
      assert.deepEqual(porteros(s), [!segunda, !segunda, segunda], `${t.nombre} en ${s}`);
    }
  }
});

test('el árbitro está siempre en el campo, sigue el juego y pita las faltas de cerca', () => {
  let [faltas, cerca] = [0, 0];
  for (let i = 0; i < 30; i++) {
    const x = jugar(i);
    const campo = crear(x);
    let [suma, n] = [0, 0];
    for (let s = 0; s < x.guion.duracion; s += 0.5) {
      const { arbitro, balon } = campo.escena(s);
      assert.ok(arbitro.x >= 0 && arbitro.x <= LARGO && arbitro.y >= 0 && arbitro.y <= ANCHO);
      suma += Math.hypot(arbitro.x - balon.x, arbitro.y - balon.y); n++;
    }
    assert.ok(suma / n < 25, `lejos del juego: ${suma / n}`);
    for (const e of x.guion.eventos.filter((y) => y.tipo === 'falta')) {
      const { arbitro, balon } = campo.escena(e.s + 0.3);
      assert.ok(arbitro.pita);
      if (Math.hypot(arbitro.x - balon.x, arbitro.y - balon.y) < 12) cerca++;
      faltas++;
    }
  }
  assert.ok(faltas > 40 && cerca / faltas > 0.9, `${cerca} de ${faltas}`);
});

test('nadie pasa el balón a un rival: cambia de equipo con un remate, un despeje o un robo de cerca', () => {
  let robos = 0;
  for (let i = 0; i < 60; i++) {
    const x = jugar(i);
    const campo = crear(x);
    const remates = x.guion.eventos.filter((e) => ['gol', 'parada', 'fuera', 'poste', 'bloqueo', 'corner'].includes(e.tipo) || e.penaltis);
    let previo = null;
    for (let s = 0; s < x.guion.duracion; s += 0.02) {
      const { dueno, balon } = campo.escena(s);
      if (!dueno) continue;
      if (previo && previo.lado !== dueno.lado && !remates.some((e) => e.s > previo.s - 5 && e.s < s + 0.1) && !x.guion.tramos.some((t) => t.s >= previo.s - 0.1 && t.s <= s)) {
        assert.ok(previo.i, `el portero la regala en ${s} (partido ${i})`);
        assert.ok(Math.hypot(balon.x - previo.x, balon.y - previo.y) < 8, `pase a un rival en ${s} (partido ${i})`);
        robos++;
      }
      previo = { ...dueno, s, x: balon.x, y: balon.y };
    }
  }
  assert.ok(robos > 200, String(robos));
});

test('al cruzar la línea, el gol va entre los palos y el tiro fuera no', () => {
  for (let i = 0; i < 25; i++) {
    const x = jugar(i);
    const campo = crear(x);
    for (const e of x.guion.eventos.filter((y) => y.tipo === 'gol' || y.tipo === 'fuera')) {
      const dentro = (q) => q.x > 0 && q.x < LARGO;
      for (let s = e.s - 0.35; s < e.s; s += 0.02) {
        const [p, q] = [campo.rastro(s), campo.rastro(s + 0.02)];
        if (!dentro(p) || dentro(q)) continue;
        const porDentro = Math.abs(q.y - ANCHO / 2) < 3.66;
        assert.equal(porDentro, e.tipo === 'gol', `${i} ${e.tipo} ${e.s}`);
      }
    }
  }
});

const resumir = (x, campo = crear(x)) => crearResumen(x.guion, campo, x.a, x.b, { semilla: x.semilla, parametros: CONFIG.directo.resumen });

test('el resumen del 3D enseña todos los goles y solo jugadas que acaban en remate', () => {
  for (let i = 0; i < 20; i++) {
    const x = jugar(i);
    const r = resumir(x);
    assert.deepEqual(r.jugadas.filter((j) => j.evento.tipo === 'gol').map((j) => j.evento), x.guion.eventos.filter((e) => e.tipo === 'gol'));
    assert.ok(r.jugadas.every((j) => ['gol', 'parada', 'fuera', 'poste', 'bloqueo'].includes(j.evento.tipo)));
    assert.ok(r.duracion <= x.guion.duracion + 1, `${r.duracion} de ${x.guion.duracion}`);
    for (const j of r.jugadas) {
      const e = j.evento;
      const tira = (e.lado === 'a' ? x.a : x.b).titulares.findIndex((y) => y.id === e.quien.j);
      assert.equal(j.toques.at(-1).i, tira);
      // El marcador cambia justo cuando el balón llega a su destino.
      assert.ok(r.reloj(j.contacto - 0.05) < e.s && r.reloj(j.contacto + 0.02) >= e.s - 1e-6);
    }
    let antes = 0;
    for (let s = 0; s <= r.duracion; s += 0.5) { assert.ok(r.reloj(s) >= antes); antes = r.reloj(s); }
    assert.equal(r.reloj(r.duracion), x.guion.duracion);
  }
});

test('en el resumen nadie pasa a un rival, nadie corre más que una persona y todo acaba como dice la narración', () => {
  for (let i = 0; i < 8; i++) {
    const x = jugar(i);
    const r = resumir(x);
    for (const j of r.jugadas) {
      const { lado, tipo } = j.evento;
      const rival = lado === 'a' ? 'b' : 'a';
      const donde = `${i} ${tipo} ${j.t0}`;
      let previa = null;
      for (let s = j.t0; s < j.t1 - 0.05; s += 0.05) {
        const e = r.escena(s);
        if (s < j.contacto - 0.01) assert.notEqual(e.dueno?.lado, rival, donde);
        if (previa) for (const l of ['a', 'b']) e[l].forEach((q, n) => assert.ok(Math.hypot(q.x - previa[l][n].x, q.y - previa[l][n].y) / 0.05 < 11, donde));
        previa = e;
      }
      for (const w of j.toques) { const e = r.escena(w.recibe + 0.001); assert.ok(Math.hypot(e[lado][w.i].x - e.balon.x, e[lado][w.i].y - e.balon.y) < 1.2, donde); }
      // Al llegar a la línea: dentro solo si es gol.
      const { balon } = r.escena(j.contacto);
      const dentro = Math.abs(balon.y - ANCHO / 2) < 3.6 && balon.alto * 5 < 3.2;
      if (tipo === 'gol') assert.ok(dentro && (balon.x < 0.1 || balon.x > LARGO - 0.1), donde);
      if (tipo === 'fuera' || tipo === 'poste') assert.ok(!dentro, donde);
      if (tipo === 'parada') assert.ok(Math.hypot(balon.x - r.escena(j.contacto)[rival][0].x, balon.y - r.escena(j.contacto)[rival][0].y) < 3, donde);
      // Cada equipo ataca hacia el lado que toca.
      const derecha = (lado === 'a') !== r.escena(j.t0).cambiados;
      assert.equal(balon.x > LARGO / 2, derecha, donde);
    }
  }
});

test('al pasar del 2D al 3D a mitad de partido no se repite ni se salta ningún gol', () => {
  const x = [0, 1, 2, 3, 4].map((i) => jugar(i)).find((y) => y.guion.eventos.filter((e) => e.tipo === 'gol').length > 1);
  const r = resumir(x);
  for (let s = 0; s <= x.guion.duracion; s += 3) {
    const t = r.desde(s);
    const quedan = x.guion.eventos.filter((e) => e.tipo === 'gol' && e.s > s).length;
    assert.equal(r.jugadas.filter((j) => j.evento.tipo === 'gol' && j.t0 >= t).length, quedan, `${s}`);
  }
});

test('la cámara del 3D siempre enseña el balón, sin tirones, y solo depende del reloj', () => {
  const p = CONFIG.directo.campo3d;
  for (let i = 0; i < 6; i++) {
    const x = jugar(i);
    const campo = resumir(x);
    const camara = crearCamara(campo, p);
    let antes = null;
    let toma = null;
    const pasos = [];
    for (let s = 0; s < campo.duracion; s += 0.1) {
      const c = camara(s, 360);
      const t = campo.toma(s);
      const b = t.tipo === 'oficial' ? t.foco : campo.rastro(s); // ahí se enseña al árbitro o al juez de línea
      if (t.tipo !== toma?.tipo || t.t0 !== toma.t0) { toma = t; antes = null; } // en los cortes sí salta
      if (t.tipo === 'panoramica') continue;
      assert.ok(c.desde.alto > 2 && c.ancho > 2);
      if (t.tipo === 'tele') {
        assert.ok(Math.abs(b.x - c.mira.x) <= c.ancho * 0.5, `${i} ${s}`);
        if (antes !== null) pasos.push(Math.abs(c.mira.x - antes) / c.ancho);
        antes = c.mira.x;
      } else if (s - t.t0 > 0.1) {
        // Las demás cámaras: el balón (o quien celebra), delante y dentro del cuadro a lo ancho.
        const [dx, dy] = [c.mira.x - c.desde.x, c.mira.y - c.desde.y];
        const d = Math.hypot(dx, dy);
        const [bx, by] = [b.x - c.desde.x, b.y - c.desde.y];
        const fondo = (bx * dx + by * dy) / d;
        const lado = (by * dx - bx * dy) / d;
        const cubre = c.ancho / 2 / Math.hypot(d, c.desde.alto - (c.mira.alto ?? 1));
        assert.ok(fondo > 1.5 && Math.abs(lado) / fondo < cubre * 0.98, `${i} ${t.tipo} ${(s - t.t0).toFixed(1)}`);
      }
    }
    pasos.sort((q, r) => q - r);
    const casiTodos = pasos[Math.floor(pasos.length * 0.95)]; // parte de la pantalla que se mueve en una décima
    assert.ok(casiTodos < 0.05, `cámara nerviosa en ${i}: ${casiTodos}`);
    assert.ok(pasos.at(-1) < 0.12, `tirón en ${i}: ${pasos.at(-1)}`);
    assert.deepEqual(camara(50, 360), crearCamara(resumir(x), p)(50, 360));
  }
});

test('los gestos del 3D: todos existen, son suaves y encajan con la jugada', () => {
  const vistos = new Set();
  for (let i = 0; i < 12; i++) {
    const x = jugar(i);
    const r = resumir(x);
    for (const j of r.jugadas) {
      for (let s = j.t0; s < j.t1; s += 0.1) for (const g of r.escena(s).gestos) { assert.ok(TIPOS.includes(g.tipo), g.tipo); vistos.add(g.tipo); }
      const { lado, i: tira } = j.toques.at(-1);
      const golpe = r.escena(j.remate).gestos.find((g) => g.lado === lado && g.i === tira);
      assert.ok(['chuta', 'cabecea', 'volea', 'chilena'].includes(golpe?.tipo) && Math.abs(golpe.t - GOLPEO) < 0.05, `${i} ${j.evento.tipo}`);
      if (j.evento.tipo === 'parada') assert.ok(r.escena(j.contacto).gestos.some((g) => g.tipo === 'vuela' && g.lado !== lado && g.i === 0));
    }
  }
  for (const t of ['chuta', 'cabecea', 'vuela', 'barre', 'suelo', 'rodillas', 'avion', 'puno', 'abraza', 'lamento']) assert.ok(vistos.has(t), `falta ${t}`);
  for (const tipo of TIPOS) {
    let antes = null;
    for (let t = 0; t < 3; t += 0.01) {
      const q = postura({ tipo, t });
      const plano = [q.w * q.sube, q.w * q.lado, q.w * q.giraX, q.w * q.giraZ, q.w * q.troncoX, ...q.piernas.flat().map((v) => v * q.w), ...q.brazos.flat().map((v) => v * q.w)];
      assert.ok(plano.every(Number.isFinite) && q.w >= 0 && q.w <= 1);
      if (antes) plano.forEach((v, n) => assert.ok(Math.abs(v - antes[n]) < 0.45, `${tipo} ${t.toFixed(2)} ${n}`));
      antes = plano;
    }
  }
});

test('cada gol se repite a cámara lenta sin mover el reloj ni el marcador', () => {
  const tipos = new Set();
  for (let i = 0; i < 20; i++) {
    const x = jugar(i);
    const r = resumir(x);
    let repetidos = 0;
    const goles = r.jugadas.filter((j) => j.evento.tipo === 'gol');
    for (const j of goles) {
      const e = r.escena(j.t1 + 1);
      if (!e.repeticion) continue;
      repetidos++;
      const m = r.toma(j.t1 + 1);
      tipos.add(m.tipo);
      assert.equal(m.t0, j.t1);
      assert.ok(m.t1 - m.t0 < 4.5, 'una repetición corta');
      assert.equal(r.reloj(m.t0), r.reloj(m.t1 - 0.01));
      assert.ok(r.reloj(m.t1) < x.guion.duracion || r.duracion > m.t1);
      // Se ve el remate y el balón dentro; sin carteles de gol nuevos.
      const fin = r.escena(m.t1 - 0.05);
      assert.ok(fin.enRed && !fin.gol && !fin.aviso && (fin.balon.x < 0 || fin.balon.x > LARGO));
      assert.ok(!r.escena(m.t0 + 0.2).enRed);
    }
    assert.ok(goles.length > 5 || repetidos === goles.length, `${i}: ${repetidos} de ${goles.length}`);
  }
  for (const t of ['porteria', 'tirador', 'contraria']) assert.ok(tipos.has(t), t);
});

test('la copa va en las manos: sube de golpe y nunca atraviesa la cabeza', () => {
  assert.ok(manosCopa(0).y < 1.5 && manosCopa(0).z > 0.3); // delante del pecho
  for (let t = ALZA; t < 12; t += 0.05) assert.ok(manosCopa(t).y > 1.85, String(t)); // por encima de la cabeza
  for (let t = 0; t < 12; t += 0.01) { const [p, q] = [manosCopa(t), manosCopa(t + 0.01)]; assert.ok(Math.hypot(p.y - q.y, p.z - q.z) < 0.12); }
});

test('el ambiente del 3D es siempre el mismo con la misma semilla y salen todos', () => {
  const pesos = CONFIG.directo.campo3d.ambiente;
  const vistos = new Map();
  for (let i = 0; i < 2000; i++) {
    const x = elegirAmbiente(`s${i}`, pesos);
    assert.deepEqual(x, elegirAmbiente(`s${i}`, pesos));
    const k = `${x.hora} ${x.tiempo}`;
    vistos.set(k, (vistos.get(k) ?? 0) + 1);
  }
  assert.deepEqual([...vistos.keys()].sort(), ['atardecer claro', 'dia claro', 'dia lluvia', 'dia nieve', 'noche claro', 'noche lluvia', 'noche nieve']);
  assert.ok([...vistos.values()].every((n) => n > 30));
});

test('cada muñeco tiene siempre el mismo aspecto y los peinados están repartidos', () => {
  const vistos = new Map();
  for (let i = 0; i < 1000; i++) {
    const x = aspecto(`jugador-${i}`);
    assert.deepEqual(x, aspecto(`jugador-${i}`));
    assert.ok(x.alto >= 0.95 && x.alto <= 1.06 && x.ancho >= 0.95 && x.ancho <= 1.07);
    vistos.set(x.peinado, (vistos.get(x.peinado) ?? 0) + 1);
  }
  assert.deepEqual([...vistos.keys()].sort(), Object.keys(PEINADOS).sort());
});

test('el dibujo de la camiseta usa los colores del club y va de liso si juega con otro color', () => {
  const e = { id: 'x', patron: 'rayas', colores: ['#a50044', '#004d98'] };
  assert.deepEqual(dibujoCamiseta(e, '#a50044'), { dibujo: 'rayas', segundo: '#004d98' });
  assert.equal(dibujoCamiseta(e, '#ffffff').dibujo, 'liso');
  assert.equal(dibujoCamiseta({ ...e, patron: 'liso' }, '#a50044').dibujo, 'liso');
  assert.equal(dibujoCamiseta({ ...e, id: 'river-plate-2018', patron: 'liso' }, '#a50044').dibujo, 'banda');
  assert.equal(dibujoCamiseta({ ...e, colores: ['#a50044'] }, '#a50044').dibujo, 'liso');
});

test('los remates son variados, encajan con la narración y se ven como toca', () => {
  const vistos = {};
  for (let i = 0; i < 40; i++) {
    const x = jugar(i);
    const r = resumir(x);
    for (const j of r.jugadas) {
      const { evento: { tipo, texto, lado }, estilo } = j;
      const rival = lado === 'a' ? 'b' : 'a';
      if (tipo === 'gol') vistos[estilo] = (vistos[estilo] ?? 0) + 1;
      if (/abezazo/.test(texto)) assert.equal(estilo, 'cabeza');
      if (/hilena/.test(texto)) assert.equal(estilo, 'chilena');
      if (/vaselina|pica el balón/.test(texto)) assert.equal(estilo, 'vaselina');
      if (/caza el rechace/.test(texto)) assert.equal(estilo, 'rebote');
      if (tipo === 'bloqueo') assert.notEqual(estilo, 'falta');
      const golpe = r.escena(j.remate);
      const meta = golpe[lado][0].x < LARGO / 2 ? LARGO : 0;
      const distancia = Math.abs(meta - golpe.balon.x);
      if (estilo === 'falta') {
        assert.ok(distancia > 20 && distancia < 29, `falta a ${distancia}`);
        const quietos = r.escena(j.remate - 0.3);
        assert.ok(quietos[rival].every((q) => Math.hypot(q.x - quietos.balon.x, q.y - quietos.balon.y) > 8), 'los rivales, a distancia');
        assert.equal(golpe.gestos.filter((g) => g.tipo === 'brinca').length + 0, golpe.gestos.filter((g) => g.lado === rival && g.tipo === 'brinca').length);
        assert.equal(r.escena(j.remate + 0.1).gestos.filter((g) => g.tipo === 'brinca').length, 4);
      }
      if (estilo === 'lejos') assert.ok(distancia > 20, `lejos a ${distancia}`);
      if (estilo === 'vaselina') { // pasa por encima del portero, que está adelantado
        const alta = Math.max(...[0.3, 0.4, 0.5, 0.6].map((u) => r.escena(j.remate + (j.contacto - j.remate) * u).balon.alto * 5));
        assert.ok(alta > 4.5 && Math.abs(meta - golpe[rival][0].x) > 5, `${alta}`);
      }
      if (estilo === 'chilena') assert.ok(golpe.balon.alto * 5 > 2.5);
      if (estilo === 'rebote') { // antes del gol, el portero para el primer tiro
        const antes = Array.from({ length: 30 }, (_, k) => r.escena(j.remate - k * 0.05));
        assert.ok(antes.some((e) => Math.abs(e.balon.x - meta) < 2.2 && e.gestos.some((g) => g.tipo === 'vuela' && g.lado === rival)));
      }
    }
  }
  for (const e of ESTILOS) assert.ok(vistos[e] >= 2, `${e}: ${vistos[e]}`);
});

test('el jugador del partido se lo merece', () => {
  let [ganan, conDecision] = [0, 0];
  for (let i = 0; i < 300; i++) {
    const { a, b, partido, goles, guion } = jugar(i);
    const f = figuraPartido(guion, partido, a, b, CONFIG.directo.figura);
    assert.equal(f.goles, goles.filter((g) => g.lado === f.lado && g.id === f.jugador.id).length);
    assert.ok((f.lado === 'a' ? a : b).titulares.includes(f.jugador));
    if (partido.ganador) { conDecision++; if (partido.ganador === f.lado) ganan++; }
    const triples = goles.filter((g) => goles.filter((h) => h.id === g.id && h.lado === g.lado).length >= 3);
    if (triples.length) assert.ok(f.goles >= 2 || f.paradas > 4);
  }
  assert.ok(ganan / conDecision > 0.85, `${ganan} de ${conDecision}`);
});

test('amarillas y fueras de juego son solo ambiente: nadie ve dos amarillas y el resto no cambia', () => {
  let [amarillas, fueras] = [0, 0];
  const sin = { ...CONFIG.directo, ambiente: { amarilla: 0, fuerajuego: 0 } };
  for (let i = 0; i < 300; i++) {
    const { guion, a, b } = jugar(i);
    const limpio = jugar(i, { parametros: sin }).guion;
    assert.deepEqual(guion.eventos.map((e) => [e.s, e.lado, e.quien]), limpio.eventos.map((e) => [e.s, e.lado, e.quien]));
    assert.deepEqual(guion.posesion, limpio.posesion);
    const vistas = new Set();
    guion.eventos.forEach((e, k) => {
      const antes = limpio.eventos[k];
      if (e.amarilla) {
        amarillas++;
        const clave = e.amarilla.lado + e.amarilla.id;
        assert.ok(e.tipo === 'falta' && !vistas.has(clave) && e.amarilla.lado !== e.lado);
        vistas.add(clave);
        assert.ok(e.texto.includes({ a, b }[e.amarilla.lado].titulares.find((j) => j.id === e.amarilla.id).nombre));
      } else if (e.tipo === 'fuerajuego') { fueras++; assert.equal(antes.tipo, 'dominio'); assert.ok(!/[{}]|undefined/.test(e.texto)); } else assert.deepEqual(e, antes);
    });
    const { datos } = estadoEn(guion, guion.duracion);
    assert.equal(datos.a.amarillas + datos.b.amarillas, vistas.size);
  }
  assert.ok(amarillas > 200 && amarillas < 900 && fueras > 150 && fueras < 700, `${amarillas} ${fueras}`);
});

test('la salida al campo, la amarilla y el fuera de juego del 3D se ven enteros y como toca', () => {
  const visto = { salida: 0, amarilla: 0, fuerajuego: 0 };
  for (let i = 0; i < 30; i++) {
    const x = jugar(i);
    const r = resumir(x);
    assert.ok(r.duracion <= x.guion.duracion + 1);
    if (r.toma(0).tipo === 'salida') {
      visto.salida++;
      assert.equal(r.reloj(CONFIG.directo.resumen.salida - 0.01), 0, 'el partido aún no ha empezado');
      assert.equal(r.desde(0.3), 0, 'al elegir el 3D nada más empezar también se ve');
      assert.ok(r.escena(2).a.length === 11 && r.escena(2).saliendo.texto);
    }
    for (const j of r.incidencias) {
      visto[j.tipo]++;
      const e = j.evento;
      const rival = e.lado === 'a' ? 'b' : 'a';
      const donde = `${i} ${j.tipo}`;
      assert.ok(x.guion.eventos.includes(e));
      let previa = null;
      for (let s = j.t0; s < j.t1 - 0.05; s += 0.05) {
        const q = r.escena(s);
        assert.notEqual(q.dueno?.lado, rival, donde);
        for (const g of [...q.gestos, q.arbitro.gesto, ...(q.liniers ?? []).map((w) => w?.gesto)].filter(Boolean)) assert.ok(TIPOS.includes(g.tipo), g.tipo);
        const gente = [...q.a, ...q.b, q.arbitro];
        if (previa) gente.forEach((w, n) => assert.ok(Math.hypot(w.x - previa[n].x, w.y - previa[n].y) / 0.05 < 11, `${donde} ${n}`));
        previa = gente;
      }
      const fin = r.escena(j.t1 - 0.5);
      if (j.tipo === 'amarilla') {
        assert.equal(fin.arbitro.gesto.tipo, 'tarjeta');
        const n = x[rival].titulares.findIndex((w) => w.id === e.amarilla.id);
        assert.ok(Math.hypot(fin[rival][n].x - fin.arbitro.x, fin[rival][n].y - fin.arbitro.y) < 5, 'se la saca a él');
        assert.ok(fin.aviso.texto.includes(x[rival].titulares[n].nombre));
      } else {
        // Cuando sale el pase, está por delante de todos los rivales menos el portero; ningún compañero más lo está.
        const q = r.escena(j.t0 + 1.12);
        const derecha = (e.lado === 'a') !== q.cambiados;
        const X = (w) => (derecha ? w.x : LARGO - w.x);
        const ultimo = Math.max(...q[rival].slice(1).map(X));
        const suyo = x[e.lado].titulares.findIndex((w) => w.id === e.quien.j);
        q[e.lado].forEach((w, n) => assert.equal(X(w) > ultimo, n === suyo, `${donde} ${n}`));
        assert.ok(fin.liniers.some((w) => w?.gesto?.tipo === 'bandera'));
      }
    }
  }
  for (const [k, n] of Object.entries(visto)) assert.ok(n > 8, `${k}: ${n}`);
});

test('solo deja estela el tiro, desde el golpeo', () => {
  const r = resumir(jugar(3));
  for (const j of r.jugadas) {
    assert.equal(r.estela(j.remate - 0.1).length, 0);
    if (!['vaselina', 'cabeza'].includes(j.estilo)) assert.ok(r.estela(j.contacto - 0.05).length > 3, j.estilo);
  }
});
