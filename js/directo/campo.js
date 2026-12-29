// Campo 2D del directo. NO decide nada: recrea en el campo lo que ya cuenta el guion.
//   crearCampo(guion, a, b, { semilla, parametros }) -> { escena(segundos), rastro(segundos) }
//   rastro(s) -> { x, y } del balón
//   escena(s) -> { a: [{ x, y } x11], b: [...], balon: { x, y, alto }, dueno: { lado, i } | null,
//     gol: evento | null, desdeGol: segundos, cartelAbajo, celebra: { lado, i } | null,
//     aviso: { texto, lado, abajo } | null  (córner, falta o cambio de campo),
//     gestos: [{ lado, i, tipo: 'vuela' | 'suelo' | 'salta' | 'chuta', t }],
//     arbitro: { x, y, pita }, cambiados: true si los equipos han cambiado de campo,
//     camara: 0..1 (1 = de cerca, en los penaltis), tanda: { a: [marcó], b: [...], tira, texto, lado } | null }
// Medidas en metros: campo de 105 x 68, el equipo A ataca hacia la derecha en la primera parte. En la segunda cambian
// de campo: por dentro todo se calcula como si A atacara siempre a la derecha y `escena` le da la vuelta al final.
// El balón solo cambia de equipo con un remate, un despeje o un rival que va a quitarlo (`quitar`), nunca con un pase.
// La escena depende solo del segundo, así que pausar, acelerar o volver más tarde enseña siempre lo mismo.
import { crearAzar } from '../motor/index.js';
import { FORMACIONES } from '../datos/formaciones.js';

export const LARGO = 105;
export const ANCHO = 68;
const MEDIO = ANCHO / 2;
const otro = { a: 'b', b: 'a' };
const LADOS = ['a', 'b'];
const REMATES = ['gol', 'parada', 'fuera', 'poste', 'bloqueo', 'corner'];
const limitar = (v, min, max) => Math.max(min, Math.min(max, v));
const mezclar = (x, y, p) => x + (y - x) * p;
const suave = (p) => { const q = limitar(p, 0, 1); return q * q * (3 - 2 * q); };
// De "metros hacia la portería rival" a metros del campo.
const situar = (lado, x, y) => (lado === 'a' ? { x, y } : { x: LARGO - x, y: ANCHO - y });
// Una orden sube de s0 a s1, se mantiene hasta s2 y se suelta en s3.
const fuerza = (o, s) => (s <= o.s0 || s >= o.s3 ? 0 : s < o.s1 ? suave((s - o.s0) / (o.s1 - o.s0)) : s <= o.s2 ? 1 : 1 - suave((s - o.s2) / (o.s3 - o.s2)));

export function crearCampo(guion, a, b, { semilla, parametros: p }) {
  const azar = crearAzar(`${semilla}|campo`);
  const entre = (min, max) => min + azar() * (max - min);
  const equipos = { a, b };
  const indice = Object.fromEntries(LADOS.map((l) => [l, new Map(equipos[l].titulares.map((j, i) => [j.id, i]))]));
  const puestos = Object.fromEntries(LADOS.map((l) => [l, FORMACIONES[equipos[l].formacion]]));
  const ritmo = Object.fromEntries(LADOS.map((l) => [l, puestos[l].map(() => [entre(0, 6.3), entre(0, 6.3), entre(0.5, 0.9)])]));

  const foco = [];     // por dónde va el juego: { s, x, y, tiene } (tiene: 1 = la tiene A, -1 = B)
  const ordenes = { a: puestos.a.map(() => []), b: puestos.b.map(() => []) }; // carreras concretas de un jugador
  const saques = [];   // ratos en los que todos vuelven a su campo
  const bola = [];     // tramos del balón, uno detrás de otro
  // El cartel de gol se quita si llega antes la jugada siguiente.
  const deJuego = guion.eventos.filter((e) => e.lado && e.tipo !== 'aviso');
  const goles = deJuego.map((e, n) => ({ ...e, hasta: Math.min(e.s + p.festejo, deJuego[n + 1]?.s ?? Infinity) })).filter((e) => e.tipo === 'gol');
  const gestos = [];   // { s0, s1, lado, i, tipo }
  const avisos = [];   // { s0, s1, texto, lado, abajo }
  const apartarse = []; // faltas: los rivales, a distancia del balón
  const festejos = new Map(); // gol -> { q, abajo, s1 }
  const gesto = (q, tipo, s0, s1) => gestos.push({ ...q, tipo, s0, s1 });
  const inicioTanda = guion.tramos.find((t) => t.nombre === 'Penaltis')?.s ?? Infinity;

  const apuntar = (s, lado, x, y) => foco.push({ s, ...situar(lado, x, y), tiene: lado === 'a' ? 1 : -1 });
  const mandar = (q, s0, s1, s2, s3, x, y) => ordenes[q.lado][q.i].push({ s0, s1, s2, s3, x, y });

  function focoEn(s) {
    let i = 0;
    let j = foco.length - 1;
    if (s <= foco[0].s) return foco[0];
    if (s >= foco[j].s) return foco[j];
    while (j - i > 1) { const m = (i + j) >> 1; if (foco[m].s <= s) i = m; else j = m; }
    const parte = suave((s - foco[i].s) / (foco[j].s - foco[i].s || 1));
    return { x: mezclar(foco[i].x, foco[j].x, parte), y: mezclar(foco[i].y, foco[j].y, parte), tiene: mezclar(foco[i].tiene, foco[j].tiene, parte) };
  }

  // Sitio de cada uno según su formación: el bloque sube, baja y bascula con el balón.
  function bloque(lado, f) {
    const propio = situar(lado, f.x, f.y);
    const ataque = (1 + (lado === 'a' ? f.tiene : -f.tiene)) / 2;
    return { propio, ataque, linea: 10 + 0.45 * propio.x + mezclar(-3, 4, ataque), fondo: mezclar(28, 40, ataque) };
  }
  function sitio(lado, i, s, f, mio, rival) {
    const [, px, py] = puestos[lado][i];
    if (!i) return situar(lado, 3 + 0.08 * mio.propio.x, MEDIO + (mio.propio.y - MEDIO) * 0.15);
    const [r1, r2, v] = ritmo[lado][i];
    const x = mio.linea + ((71 - py) / 60) * mio.fondo + 1.4 * Math.sin(s * v + r1);
    const y = MEDIO + ((px / 100) * ANCHO - MEDIO) * mezclar(0.8, 1, mio.ataque) + (mio.propio.y - MEDIO) * 0.28 + 1.4 * Math.sin(s * v * 0.8 + r2);
    return situar(lado, limitar(x, 3, Math.max(LARGO / 2, LARGO - rival.linea) - 0.5), limitar(y, 2, ANCHO - 2)); // sin fuera de juego
  }
  function sitioSaque(lado, i, saca) {
    const [, px, py] = puestos[lado][i];
    if (!i) return situar(lado, 4, MEDIO);
    if (lado === saca && i === 10) return situar(lado, LARGO / 2 - 1, MEDIO);
    const y = (px / 100) * ANCHO;
    const x = 20 + ((71 - py) / 60) * 28;
    return situar(lado, lado !== saca && Math.abs(y - MEDIO) < 11 ? Math.min(x, 41) : x, y);
  }

  function colocar(s) {
    const f = focoEn(s);
    const bloques = { a: bloque('a', f), b: bloque('b', f) };
    const saque = saques.filter((o) => s > o.s0 && s < o.s3);
    const r = Object.fromEntries(LADOS.map((lado) => [lado, puestos[lado].map((_, i) => {
      const q = sitio(lado, i, s, f, bloques[lado], bloques[otro[lado]]);
      const ir = (d, w) => { q.x = mezclar(q.x, d.x, w); q.y = mezclar(q.y, d.y, w); };
      for (const o of saque) ir(sitioSaque(lado, i, o.saca), fuerza(o, s));
      for (const o of ordenes[lado][i]) if (s > o.s0 && s < o.s3) ir(o, fuerza(o, s));
      return q;
    })]));
    for (const o of apartarse) if (s > o.s0 && s < o.s3) for (const [i, q] of r[o.lado].entries()) {
      const d = Math.hypot(q.x - o.x, q.y - o.y);
      if (!i || d >= 9.15 || d < 0.01) continue;
      const w = (fuerza(o, s) * (9.15 - d)) / d;
      q.x += (q.x - o.x) * w; q.y += (q.y - o.y) * w;
    }
    // Que no se tapen unas fichas a otras.
    const separacion = mezclar(p.separacion, p.separacionPenaltis, limitar((s - inicioTanda) / 3, 0, 1));
    const todos = [...r.a, ...r.b];
    for (let vez = 0; vez < 2; vez++) for (let i = 0; i < 22; i++) for (let j = i + 1; j < 22; j++) {
      const [q, w] = [todos[i], todos[j]];
      const [dx, dy] = [w.x - q.x, w.y - q.y];
      const d = Math.hypot(dx, dy);
      if (d >= separacion || d < 0.01) continue;
      const k = (separacion - d) / 2 / d;
      q.x -= dx * k; q.y -= dy * k; w.x += dx * k; w.y += dy * k;
    }
    return r;
  }

  // Todas las posiciones del partido, muestreadas y suavizadas para que nadie dé saltos.
  const PASO = 0.1;
  let tabla = null;
  function suavizar() {
    const n = Math.ceil((guion.duracion + 2) / PASO) + 1;
    tabla = new Float32Array(n * 44);
    for (let k = 0; k < n; k++) {
      const r = colocar(k * PASO);
      LADOS.forEach((l, m) => r[l].forEach((q, i) => { tabla[k * 44 + m * 22 + i * 2] = q.x; tabla[k * 44 + m * 22 + i * 2 + 1] = q.y; }));
    }
    const radio = p.suavizado;
    for (let vez = 0; vez < 2; vez++) {
      const previa = tabla.slice();
      for (let c = 0; c < 44; c++) for (let k = 0; k < n; k++) {
        let suma = 0;
        for (let v = -radio; v <= radio; v++) suma += previa[limitar(k + v, 0, n - 1) * 44 + c];
        tabla[k * 44 + c] = suma / (radio * 2 + 1);
      }
    }
  }
  function jugadores(s) {
    if (!tabla) return colocar(s);
    const k = limitar(s / PASO, 0, tabla.length / 44 - 1.001);
    const n = Math.floor(k);
    const leer = (c) => mezclar(tabla[n * 44 + c], tabla[(n + 1) * 44 + c], k - n);
    const r = {};
    LADOS.forEach((l, m) => { r[l] = puestos[l].map((_, i) => ({ x: leer(m * 22 + i * 2), y: leer(m * 22 + i * 2 + 1) })); });
    return r;
  }

  // --- El balón: quién lo tiene y a dónde va ---
  let ahora = 0;
  let en = { x: LARGO / 2, y: MEDIO };
  const donde = (q, s) => {
    if (!q.lado) return q;
    const j = jugadores(s)[q.lado][q.i];
    return { x: j.x + (q.lado === 'a' ? 1.7 : -1.7), y: j.y + 0.9 };
  };
  const ultima = new Map(); // hasta cuándo ha tenido el balón cada uno
  const apuntado = () => { if (en.lado) ultima.set(en.lado + en.i, ahora); };
  const tener = (hasta) => { if (hasta > ahora) bola.push({ s0: ahora, s1: hasta, de: en, a: en }); ahora = Math.max(ahora, hasta); apuntado(); };
  const enviar = (a2, hasta, alto = 0) => { apuntado(); bola.push({ s0: ahora, s1: Math.max(ahora, hasta), de: en, a: a2, alto }); ahora = Math.max(ahora, hasta); en = a2; apuntado(); };
  const vuelo = (a2) => { const [q, w] = [donde(en, ahora), donde(a2, ahora)]; return limitar(Math.hypot(q.x - w.x, q.y - w.y) / p.velocidadPase, 0.28, 0.8); };
  const igual = (q, w) => q.lado === w.lado && q.i === w.i;

  function companero(lado, s) {
    const aqui = donde(en, s);
    const lista = jugadores(s)[lado].map((j, i) => ({ i, d: Math.hypot(j.x - aqui.x, j.y - aqui.y) })).filter((x) => x.i && !(en.lado === lado && en.i === x.i));
    const peso = (x) => 1 / (1 + (Math.max(0, Math.abs(x.d - 15) - 5) / 4) ** 2);
    let x = azar() * lista.reduce((t, y) => t + peso(y), 0);
    return { lado, i: (lista.find((y) => (x -= peso(y)) < 0) ?? lista[0]).i };
  }

  const masCerca = (lado, q, s, menos = []) => jugadores(s)[lado].map((j, i) => ({ lado, i, d: Math.hypot(j.x - q.x, j.y - q.y) }))
    .filter((x) => x.i && !menos.some((w) => w && igual(x, w))).sort((x, y) => x.d - y.d)[0];

  // Una carrera de última hora, cuando las posiciones ya están calculadas.
  function acercar(q, o) {
    const c = (q.lado === 'a' ? 0 : 22) + q.i * 2;
    for (let k = Math.max(0, Math.ceil(o.s0 / PASO)); k < tabla.length / 44 && k * PASO < o.s3; k++) {
      const w = fuerza(o, k * PASO);
      tabla[k * 44 + c] = mezclar(tabla[k * 44 + c], o.x, w);
      tabla[k * 44 + c + 1] = mezclar(tabla[k * 44 + c + 1], o.y, w);
    }
  }
  // Un rival va a por quien lleva el balón, se le pone delante y se lo quita en el segundo t.
  function quitar(ladron, t) {
    const sentido = en.lado === 'a' ? 1 : -1;
    const h = jugadores(t)[en.lado][en.i];
    const s0 = Math.min(t - 0.25, Math.max(t - p.presion, (ultima.get(ladron.lado + ladron.i) ?? -9) + 0.05));
    acercar(ladron, { s0, s1: t, s2: t + 0.25, s3: t + 1.3, x: limitar(h.x + 4.2 * sentido, 1, LARGO - 1), y: limitar(h.y + 0.9, 1, ANCHO - 1) });
    tener(t);
    enviar({ lado: ladron.lado, i: ladron.i }, t + 0.15);
    tener(t + 0.25);
  }
  // `lado` recupera el balón antes de `hasta`. Con prisa lo hace directamente `destino`.
  function recuperar(lado, hasta, destino, prisa) {
    const cerca = prisa ? donde(destino, hasta) : null;
    if (!en.i) { // el portero siempre la juega con uno de los suyos
      const suyo = cerca ? masCerca(en.lado, cerca, hasta) : companero(en.lado, ahora);
      tener(ahora + Math.min(prisa ? 0.1 : 0.4, Math.max(0, hasta - ahora - 0.7)));
      enviar({ lado: en.lado, i: suyo.i }, Math.max(ahora + 0.25, Math.min(ahora + vuelo(suyo), hasta - 0.35)), 0.6);
    }
    const t = Math.max(ahora + 0.15, Math.min(hasta - 0.15, ahora + entre(0.4, 0.75)));
    const libre = (q) => t - (ultima.get(q.lado + q.i) ?? -9) > 0.9;
    let ladron = destino;
    if (!prisa) {
      const aqui = donde(en, t);
      const ocupados = puestos[lado].map((_, i) => ({ lado, i })).filter((q) => !libre(q));
      ladron = masCerca(lado, aqui, t, [destino, ...ocupados]);
    }
    quitar(ladron, t);
  }

  // Juego de ambiente hasta que el balón le llega a `destino` en el segundo `hasta`: pases entre los de un equipo y robos.
  function rellenar(hasta, destino, turnos) {
    for (let n = 0; n < 400; n++) {
      if (en.suelto) enviar(masCerca(destino.lado, donde(en, ahora), ahora), ahora + 0.4, 0.5); // rechace del portero
      if (en.lado && igual(en, destino)) return tener(hasta);
      const deOtro = Boolean(en.lado) && en.lado !== destino.lado;
      const quedan = hasta - ahora;
      const ultimo = vuelo(destino);
      const espera = entre(0.35, 0.95);
      if (quedan < espera + ultimo + 1 + (deOtro ? (en.i ? 1.1 : 1.8) : 0)) {
        if (deOtro) {
          const prisa = destino.i > 0 && quedan < ultimo + (en.i ? 0.9 : 1.4);
          recuperar(destino.lado, prisa ? Math.max(hasta, ahora + 0.3) : hasta - ultimo - 0.2, destino, prisa);
          if (igual(en, destino)) return tener(hasta);
        }
        tener(hasta - ultimo);
        return enviar(destino, Math.max(hasta, ahora + 0.2));
      }
      const lado = turnos.find((t) => ahora < t.hasta)?.lado ?? destino.lado;
      if (en.lado && lado !== en.lado) { recuperar(lado, ahora + 2, destino, false); continue; }
      tener(ahora + espera);
      const q = companero(lado, ahora);
      enviar(q, ahora + vuelo(q));
    }
    return undefined;
  }

  // Igual, pero si no da tiempo a llegar en `hasta`, el pase puede retrasarse hasta `tope`.
  const primero = (hasta, tope, destino, turnos) => rellenar(Math.max(hasta, Math.min(tope, ahora + vuelo(destino) + (en.lado && en.lado !== destino.lado ? (en.i ? 0.7 : 1.2) : 0))), destino, turnos);

  // --- Guion de jugadas ---
  const quien = (lado, id, reserva = 5) => ({ lado, i: indice[lado].get(id) ?? reserva });
  const portero = (lado) => ({ lado, i: 0 });
  const ANTES = { robo: 0.7, dominio: 1, falta: 1.2, fuerajuego: 1.5 };
  const DESPUES = { gol: 6.2, parada: 0.9, fuera: 1.3, poste: 0.6, bloqueo: 0.6, corner: 4.6, falta: 2.6, fuerajuego: 2.4, robo: 0.3, dominio: 0.2, saque: 0.6 };
  const LARGAS = ['gol', 'corner', 'falta'];
  const trasJugada = (tipo, hueco) => Math.min(DESPUES[tipo] * (LARGAS.includes(tipo) ? p.prisa : 1), Math.max(hueco * 0.55, hueco - 2.4));
  const jugadas = [];
  guion.tramos.filter((t) => t.hasta > t.desde).forEach((t, n) => {
    const saca = n % 2 ? 'b' : 'a';
    jugadas.push({ tipo: 'saque', T: t.s, lado: saca, tramo: t });
    const suyos = guion.eventos.filter((e) => e.lado && !e.penaltis && e.s > t.s && e.s <= t.fin);
    suyos.forEach((e, k) => {
      if (e.tipo === 'aviso') return;
      const previo = suyos[k - 1];
      jugadas.push({ tipo: e.tipo, T: e.s, lado: e.lado, texto: e.texto, amarilla: Boolean(e.amarilla), j: quien(e.lado, e.quien.j, 9), c: quien(e.lado, e.quien.c, 7), d: quien(otro[e.lado], e.quien.d, 2), inicia: previo?.tipo === 'aviso' ? quien(e.lado, previo.quien.c, 6) : null });
    });
    jugadas.push({ tipo: 'fin', T: t.fin, lado: saca });
  });

  // 1. Cuánto dura cada cosa y por dónde va el juego.
  const parteA = guion.posesion.final / 100;
  apuntar(0, 'a', LARGO / 2, MEDIO);
  jugadas.forEach((k, n) => {
    const antes = jugadas[n - 1];
    if (k.tipo === 'saque') return;
    const hueco = k.T - antes.T;
    antes.despues = trasJugada(antes.tipo, hueco);
    k.antes = k.tipo === 'fin' ? 0 : Math.min(ANTES[k.tipo] ?? (k.inicia ? 3 : 2.4), hueco - antes.despues);
    const [desde, hasta] = [antes.T + antes.despues, k.T - k.antes];
    k.empieza = k.tipo === 'robo' ? otro[k.lado] : k.lado;
    k.turnos = [];
    if (antes.tipo === 'gol' || antes.tipo === 'saque') apuntar(desde, antes.tipo === 'gol' ? otro[antes.lado] : antes.lado, LARGO / 2, MEDIO);
    const trozos = Math.floor((hasta - desde) / p.turno);
    for (let i = 0; i < trozos; i++) {
      const lado = i === trozos - 1 && k.tipo !== 'fin' ? k.empieza : azar() < parteA ? 'a' : 'b';
      const fin = desde + ((i + 1) * (hasta - desde)) / trozos;
      k.turnos.push({ lado, hasta: fin });
      apuntar(fin - (hasta - desde) / trozos / 2, lado, entre(42, 68), entre(14, 54));
    }
    if (k.tipo === 'fin') return;
    k.x = REMATES.includes(k.tipo) ? 90 : k.tipo === 'fuerajuego' ? 72 : k.tipo === 'robo' ? 46 : entre(50, 66);
    k.y = entre(20, 48);
    apuntar(k.T - k.antes * 0.4, k.lado, k.x, k.y);
    apuntar(k.T + 0.05, k.lado, k.x, k.y);
    if (['corner', 'falta'].includes(k.tipo)) {
      k.despues = trasJugada(k.tipo, jugadas[n + 1].T - k.T);
      apuntar(k.T + k.despues * 0.8, k.lado, k.x, k.y);
    }
  });
  foco.sort((x, y) => x.s - y.s);

  // El goleador corre a festejarlo y los suyos van a por él.
  function celebrar(k, f) {
    if (f < 0.5) return;
    const aqui = situar(k.lado, ...Object.values(jugadores(k.T)[k.lado][k.j.i]));
    const lado = aqui.y < MEDIO ? -1 : 1;
    const [x, y] = [[LARGO - 4, MEDIO + lado * 30], [entre(76, 88), MEDIO + lado * 30], [entre(82, 88), MEDIO + lado * entre(8, 16)]][Math.floor(azar() * 3)];
    const meta = situar(k.lado, x, y);
    mandar(k.j, k.T + 0.25, k.T + 1.7 * f, k.T + 3.1 * f, k.T + 4.6 * f, meta.x, meta.y);
    const cerca = jugadores(k.T)[k.lado].map((q, i) => ({ i, d: Math.hypot(q.x - meta.x, q.y - meta.y) })).filter((q) => q.i && q.i !== k.j.i).sort((q, w) => q.d - w.d).slice(0, 6);
    const hacia = Math.atan2(MEDIO - y, 70 - x); // la piña se forma por el lado de dentro del campo
    cerca.forEach(({ i }, n) => {
      const giro = hacia + (n - 2.5) * 0.62;
      const q = situar(k.lado, limitar(x + Math.cos(giro) * 5.2, 2, LARGO - 2), limitar(y + Math.sin(giro) * 5.2, 2, ANCHO - 2));
      mandar({ lado: k.lado, i }, k.T + 0.45, k.T + 2.1 * f, k.T + 3 * f, k.T + 4.5 * f, q.x, q.y);
      gesto({ lado: k.lado, i }, 'salta', k.T + 1.9 * f, k.T + 3 * f);
    });
    apartarse.push({ s0: k.T + 0.8 * f, s1: k.T + 2 * f, s2: k.T + 3 * f, s3: k.T + 4.4 * f, x: meta.x, y: meta.y, lado: otro[k.lado] });
    gesto(k.j, 'salta', k.T + 1.5 * f, k.T + 3.1 * f);
    festejos.set(k.T, { q: k.j, abajo: meta.y < MEDIO, s1: k.T + 3.2 * f });
  }

  // Córner: uno lo saca y los demás se juntan en el área.
  function prepararCorner(k, f, signo) {
    const ir = (q, x, y, s0, s1, s2) => { const m = situar(k.lado, x, y); mandar(q, k.T + s0 * f, k.T + s1 * f, k.T + s2 * f, k.T + s2 * f + 2.4, m.x, m.y); };
    const rival = otro[k.lado];
    const saca = igual(k.c, k.j) ? k.j : k.c;
    ir(saca, LARGO + 0.6, signo < 0 ? -0.8 : ANCHO + 0.8, -0.1, 2.1, 2.9);
    const suyos = [10, 9, 8, 7, 3, 2, 6, 5].filter((i) => i !== saca.i).slice(0, 6);
    [[98, 6], [95.5, -1], [98.5, -6], [92.5, 5], [91.5, -6], [84, 1]].forEach(([x, y], n) => ir({ lado: k.lado, i: suyos[n] }, x, MEDIO + signo * y, 0.3 + n * 0.05, 2.2, 3.4));
    k.punos = /puños/.test(k.texto);
    k.salta = k.punos ? portero(rival) : k.d;
    const defienden = [2, 3, 1, 4, 5, 6, 7, 8].filter((i) => i !== k.d.i).slice(0, 6);
    [[101.5, 4], [97.5, -4], [101, -4], [94.5, 8.5], [93, -1.5], [89, 2.5]].forEach(([x, y], n) => ir({ lado: rival, i: defienden[n] }, x, MEDIO + signo * y, 0.2 + n * 0.05, 2.2, 3.4));
    ir(k.d, 98.5, MEDIO + signo * 1.5, 0.2, k.punos ? 2.2 : 3, 3.6);
    if (k.punos) ir(portero(rival), 99, MEDIO + signo * 2.5, 2.7, 3.3, 3.7);
    gesto(k.salta, 'salta', k.T + 3.1 * f, k.T + 3.7 * f);
    avisos.push({ s0: k.T + 0.2, s1: k.T + 3 * f, texto: 'Córner', lado: k.lado, abajo: k.esquina.y < MEDIO });
  }

  // 2. Las carreras: quien remata llega a su sitio, el defensa se cruza, el portero va a por el balón...
  for (const k of jugadas) {
    const f = k.despues / DESPUES[k.tipo];
    if (k.tipo === 'gol') {
      celebrar(k, f);
      saques.push({ s0: k.T + 3.1 * f, s1: k.T + 5 * f, s2: k.T + k.despues, s3: k.T + k.despues + 1.6, saca: otro[k.lado] });
    }
    if (k.tipo === 'fuerajuego') { // espera el pase por delante del último defensa
      const linea = Math.max(...jugadores(k.T)[otro[k.lado]].slice(1).map((q) => situar(k.lado, q.x, q.y).x));
      const q = jugadores(k.T)[k.lado][k.j.i];
      const meta = situar(k.lado, limitar(linea + 5, LARGO / 2 + 3, 98), limitar(situar(k.lado, q.x, q.y).y, 12, 56));
      mandar(k.j, k.T - k.antes, k.T - 0.2, k.T + 1.1 * f, k.T + k.despues + 1, meta.x, meta.y);
      avisos.push({ s0: k.T + 0.1, s1: k.T + 2.1 * f, texto: 'Fuera de juego', lado: k.lado, abajo: meta.y < MEDIO });
      continue;
    }
    if (!REMATES.includes(k.tipo)) {
      if (k.tipo !== 'falta') continue;
      const q = jugadores(k.T)[k.lado][k.j.i];
      const adelante = k.lado === 'a' ? 1 : -1;
      k.punto = { x: q.x, y: q.y };
      const saca = igual(k.c, k.j) ? k.j : k.c;
      if (saca !== k.j) {
        mandar(k.j, k.T - 0.3, k.T, k.T + 0.9 * f, k.T + 2 * f, q.x, q.y);
        mandar(k.j, k.T + 1 * f, k.T + 1.7 * f, k.T + 2.3 * f, k.T + k.despues + 1, q.x + 7 * adelante, q.y + (q.y < MEDIO ? 6 : -6));
      } else mandar(k.j, k.T - 0.3, k.T, k.T + 1.9 * f, k.T + k.despues + 0.5, q.x, q.y);
      mandar(k.d, k.T - Math.max(0.3, k.antes), k.T, k.T + 0.7 * f, k.T + 1.6 * f, q.x + 2.8 * adelante, q.y + 1);
      if (saca !== k.j) mandar(saca, k.T + 0.2 * f, k.T + 1.5 * f, k.T + 2.1 * f, k.T + k.despues + 1, q.x - 1.9 * adelante, q.y - 0.8);
      apartarse.push({ s0: k.T + 0.7 * f, s1: k.T + 1.5 * f, s2: k.T + 2.1 * f, s3: k.T + 3 * f, x: q.x, y: q.y, lado: otro[k.lado] });
      gesto(k.j, 'suelo', k.T, k.T + 1.1 * f);
      avisos.push({ s0: k.T, s1: k.T + 2.1 * f, texto: k.amarilla ? 'Falta y amarilla' : 'Falta', tarjeta: k.amarilla, lado: k.lado, abajo: q.y < MEDIO });
      continue;
    }
    const suSitio = situar(k.lado, ...Object.values(jugadores(k.T)[k.lado][k.j.i])); // situar dos veces vuelve al origen
    const banda = k.tipo === 'corner';
    const signo = suSitio.y < MEDIO ? -1 : 1;
    const tiro = situar(k.lado, banda ? entre(88, 96) : entre(84, 96), banda ? MEDIO + signo * entre(14, 24) : limitar(MEDIO + (suSitio.y - MEDIO) * 0.6 + entre(-4, 4), 19, 49));
    const llega = k.T - k.antes * 0.32;
    mandar(k.j, k.T - Math.max(k.antes, 0.4) - 0.7, llega, k.T + 0.25, k.T + 1.9, tiro.x, tiro.y);
    // A dónde va el balón, en metros hacia la portería rival.
    const palo = azar() < 0.5 ? -1 : 1;
    const final = { gol: [LARGO + 1.5, MEDIO + palo * entre(0.8, 3)], parada: [LARGO - 2, MEDIO + palo * entre(0.5, 3.2)], fuera: [LARGO + 2.2, MEDIO + palo * entre(5, 9)], poste: [LARGO, MEDIO + palo * 3.8], corner: [LARGO + 1.5, MEDIO + signo * entre(8, 14)] }[k.tipo];
    k.fin = final && situar(k.lado, ...final);
    const guarda = portero(otro[k.lado]);
    const tapa = situar(k.lado, LARGO - 1.6, { gol: MEDIO - palo * 0.8, parada: final?.[1] }[k.tipo] ?? MEDIO + (final ? limitar(final[1] - MEDIO, -2.6, 2.6) : 0));
    mandar(guarda, k.T - 0.9, k.T - (k.tipo === 'gol' ? 0.1 : 0), k.T + k.despues * 0.6, k.T + k.despues + 1, tapa.x, tapa.y);
    if (k.tipo === 'parada') gesto(guarda, 'vuela', k.T - 0.25, k.T + 0.35);
    if (k.tipo === 'gol') gesto(guarda, 'vuela', k.T - 0.2, k.T + 0.6);
    if (k.tipo === 'bloqueo') {
      const meta = situar(k.lado, LARGO, MEDIO);
      const d = Math.hypot(meta.x - tiro.x, meta.y - tiro.y);
      mandar(k.d, k.T - Math.max(k.antes, 0.4) - 0.3, k.T - 0.15, k.T + 0.3, k.T + 1.8, tiro.x + ((meta.x - tiro.x) * 5.5) / d, tiro.y + ((meta.y - tiro.y) * 5.5) / d);
    }
    if (banda) {
      k.esquina = situar(k.lado, LARGO - 0.4, signo < 0 ? 0.4 : ANCHO - 0.4);
      k.completo = k.despues > 2; // con otra jugada encima no da tiempo a sacarlo
      if (k.completo) prepararCorner(k, f, signo);
    }
  }
  // En los descansos y antes de cada tiempo, cada uno a su campo.
  guion.tramos.forEach((t, n) => {
    if (t.hasta <= t.desde) return;
    const saca = jugadas.find((k) => k.tramo === t).lado;
    const previo = guion.tramos[n - 1];
    saques.push({ s0: previo ? previo.s + 0.5 : -2, s1: previo ? previo.s + 4 : -1, s2: t.s + 0.3, s3: t.s + 2.2, saca });
  });

  // Penaltis: todos en el centro menos quien tira y el portero rival. Se tira siempre a la portería derecha.
  const tanda = guion.tramos.find((t) => t.nombre === 'Penaltis');
  const lanzamientos = guion.eventos.filter((e) => e.penaltis);
  if (tanda) {
    const s0 = tanda.s + 0.5;
    LADOS.forEach((lado) => puestos[lado].forEach((_, i) => mandar({ lado, i }, s0, tanda.s + 4, tanda.fin + 5, tanda.fin + 6, i ? 52 + (i % 4) * 3.9 : 101, i ? MEDIO + (lado === 'a' ? -1 : 1) * (1.5 + Math.ceil(i / 4) * 3.9) : MEDIO + (lado === 'a' ? -12 : 12))));
    lanzamientos.forEach((e, n) => {
      const j = quien(e.lado, e.quien.j, 10);
      const desde = n ? lanzamientos[n - 1].s + 0.5 : tanda.s + 4;
      const palo = azar() < 0.5 ? -1 : 1;
      e = { ...e, fallo: e.tipo === 'penaltiFallo' && (/fuera|arriba/.test(e.texto) ? 'fuera' : /larguero/.test(e.texto) ? 'palo' : 'para') };
      const y = MEDIO + palo * (e.fallo === 'fuera' ? 5.5 : e.fallo === 'palo' ? 3.8 : 2.4);
      lanzamientos[n] = { ...e, y, x: e.fallo === 'para' ? LARGO - 2 : e.fallo === 'palo' ? LARGO : LARGO + 1.5 };
      mandar(j, desde, e.s - 1.4, e.s - 1.3, e.s - 0.7, 88, MEDIO + 2.5); // carrerilla
      mandar(j, e.s - 1.35, e.s - 0.62, e.s + 0.6, e.s + 2.4, 93, MEDIO - 0.3);
      const g = portero(otro[e.lado]);
      mandar(g, desde - 0.2, desde + 1.1, e.s + 0.7, e.s + 1.8, LARGO - 1, MEDIO);
      // Si el texto dice que adivina el lado, el portero va hacia el balón y no llega.
      const adivina = e.fallo === 'para' || /adivina/.test(e.texto);
      mandar(g, e.s - 0.45, e.s, e.s + 0.5, e.s + 1.1, LARGO - 1.6, !adivina ? MEDIO - palo * 2.4 : e.fallo ? y : MEDIO + palo * 1.2);
      gesto(j, 'chuta', e.s - 0.8, e.s + 0.05); // golpea a los 0,35 s
      gesto(g, 'vuela', e.s - 0.3, e.s + 0.6);
      gesto(e.fallo ? (e.fallo === 'para' ? g : j) : j, e.fallo && e.fallo !== 'para' ? 'suelo' : 'salta', e.s + 0.6, e.s + 1.5);
      lanzamientos[n].j = j;
    });
    // Quien gana la tanda lo celebra todo el equipo junto.
    const fin = lanzamientos.at(-1);
    const gana = fin.penaltis.a > fin.penaltis.b ? 'a' : 'b';
    puestos[gana].forEach((_, i) => {
      const [giro, r] = i < 4 ? [(i * Math.PI) / 2, i ? 3 : 0] : [((i - 4) * Math.PI * 2) / 7, 6.2];
      mandar({ lado: gana, i }, fin.s + 0.7, fin.s + 2.6, tanda.fin + 5, tanda.fin + 6, 80 + Math.cos(giro) * r, MEDIO + Math.sin(giro) * r);
      gesto({ lado: gana, i }, 'salta', fin.s + 1.8, tanda.fin + 5);
    });
  }

  // 3. El balón, jugada a jugada.
  suavizar();
  const centro = { x: LARGO / 2, y: MEDIO };
  jugadas.forEach((k, n) => {
    const T = k.T;
    if (k.tipo === 'saque') {
      if (T > ahora) { enviar(centro, Math.min(T, ahora + 2)); tener(T); }
      en = centro;
      const s = T + k.despues;
      tener(T + k.despues * 0.4);
      enviar({ lado: k.lado, i: 6 }, s);
      return;
    }
    if (k.tipo === 'fin') {
      const q = companero(k.turnos.at(-1)?.lado ?? en.lado ?? k.lado, ahora);
      if (T - ahora > 2.4 || (T - ahora > 1.2 && q.lado === en.lado)) rellenar(T, q, k.turnos); else tener(T);
      return;
    }
    const f = k.despues / DESPUES[k.tipo];
    const L = k.antes;
    const rival = otro[k.lado];
    if (REMATES.includes(k.tipo)) {
      const cadena = [k.inicia, k.c, k.j].filter((q, n, l) => q && !l.slice(n + 1).some((w) => igual(q, w)));
      while (cadena.length > 1 && T - ahora < cadena.length * 0.75 + 0.3) cadena.shift(); // con prisa, menos pases
      if (T - ahora < 0.6) enviar(k.j, (ahora + T) / 2); // dos jugadas casi a la vez
      else primero(T - L, T - 0.45, cadena[0], k.turnos);
      const libre = T - 0.45 - ahora;
      const [salida, pases] = [ahora, cadena.length - 1];
      cadena.slice(1).forEach((q, n) => {
        const llega = salida + (libre * (n + 1)) / pases;
        tener(Math.max(ahora, llega - Math.max(vuelo(q), 0.3)));
        enviar(q, llega);
      });
      tener(T - 0.4);
      if (k.tipo === 'gol' || k.tipo === 'fuera') {
        // Que cruce la línea por donde debe: el gol entre los palos y el tiro fuera, por fuera, también desde muy escorado.
        const [desde, fin] = [donde(k.j, ahora), k.fin].map((q) => situar(k.lado, q.x, q.y));
        const cruza = mezclar(desde.y, fin.y, limitar((LARGO - desde.x) / (fin.x - desde.x), 0, 1)) - MEDIO;
        const palo = Math.sign(fin.y - MEDIO);
        const corrige = k.tipo === 'gol' ? limitar(cruza, -3.2, 3.2) - cruza : palo * Math.max(0, 4.6 - cruza * palo);
        k.fin = situar(k.lado, fin.x, fin.y + corrige * 1.15);
      }
      if (k.tipo === 'bloqueo') enviar(k.d, T); else enviar(k.fin, T, k.tipo === 'corner' ? 0 : 0.5);
      if (k.tipo === 'gol') {
        if (k.despues < 1.5) { tener(T + 0.15); return; } // otra jugada encima: el balón sigue en la red
        tener(T + 2.8 * f);
        enviar(centro, T + 4.4 * f);
        tener(T + 5.5 * f);
        enviar({ lado: rival, i: 6 }, T + k.despues);
      } else if (k.tipo === 'parada' || k.tipo === 'fuera') {
        if (k.tipo === 'fuera') tener(T + 0.4 * f);
        enviar(portero(rival), T + (k.tipo === 'fuera' ? 0.9 : 0.1) * f);
        // Si el mismo equipo vuelve a rematar enseguida, el portero no la ha blocado: es un rechace.
        const sigue = jugadas[n + 1];
        if (k.tipo === 'parada' && sigue.lado === k.lado && sigue.tipo !== 'robo' && sigue.T - T < 3 && !/atrapa|manos|[Ss]eguro/.test(k.texto)) en = { ...en, suelto: true };
        else tener(T + k.despues);
      } else if (k.tipo === 'poste') {
        enviar(k.d, T + k.despues);
      } else if (k.tipo === 'corner') {
        tener(T + 0.35 * f);
        enviar(k.esquina, T + (k.completo ? 1.3 * f : k.despues));
        if (!k.completo) return;
        tener(T + 2.6 * f);
        enviar(k.salta, T + 3.4 * f, 1);
        // El despeje: con los puños o de cabeza, lejos del área.
        const lejos = jugadores(T + 4.2 * f)[rival].map((q, i) => ({ i, x: situar(rival, q.x, q.y).x })).filter((q) => q.i && q.i !== k.salta.i).sort((q, w) => w.x - q.x)[0];
        enviar({ lado: rival, i: lejos.i }, T + 4.2 * f, 0.9);
        tener(T + k.despues);
      }
      return;
    }
    if (k.tipo === 'robo') {
      const { i } = masCerca(rival, jugadores(T)[k.lado][k.j.i], T);
      if (en.lado !== rival || T - ahora > 1.2) primero(T - L * 0.7, T - 0.45, { lado: rival, i }, k.turnos);
      if (en.lado === rival && !en.i) enviar({ lado: rival, i }, Math.max(ahora + 0.2, T - 0.4), 0.6);
      if (!igual(en, k.j)) quitar(k.j, Math.max(ahora + 0.05, T - 0.15));
      return;
    }
    const directo = igual(k.c, k.j) || T - ahora < 1.2;
    primero(T - L, directo ? T : T - 0.5, directo ? k.j : k.c, k.turnos);
    if (!directo) { tener(T - 0.5); enviar(k.j, T); }
    if (k.tipo === 'fuerajuego') { // saca el rival, que viene a por el balón parado
      tener(T + 1.3 * f);
      quitar(masCerca(rival, donde(k.j, ahora), ahora), Math.max(ahora, T + 1.6 * f));
      tener(T + k.despues);
      return;
    }
    if (k.tipo === 'falta') {
      enviar(k.punto, T + 0.25 * f);
      tener(T + 2 * f);
      const q = companero(k.lado, ahora);
      enviar(q, T + k.despues);
      return;
    }
    tener(T + k.despues);
  });
  if (tanda) {
    const punto = { x: 94, y: MEDIO };
    lanzamientos.forEach((e, n) => {
      if (n) tener(lanzamientos[n - 1].s + 0.6);
      enviar(punto, Math.min(e.s - 1.4, ahora + 1));
      tener(e.s - 0.45);
      enviar({ x: e.x, y: e.y }, e.s, 0.4);
    });
  }
  tener(guion.duracion + 1);

  // --- Cambio de campo: en el descanso todos cruzan al otro lado, cada uno por su calle para no chocar ---
  const giros = []; // { s0, s1, de, a } (0 = A ataca a la derecha, 1 = a la izquierda)
  let sentido = 0;
  guion.tramos.forEach((t, n) => {
    if (t.nombre !== 'Penaltis' && t.hasta <= t.desde) return;
    const toca = t.nombre === 'Segunda parte' ? 1 : 0;
    if (toca === sentido) return;
    const previo = guion.tramos[n - 1];
    const s0 = previo.fin === t.s && previo.hasta > previo.desde ? t.s : previo.s;
    giros.push({ s0: s0 + 0.3, s1: s0 + p.cruce, de: sentido, a: toca });
    sentido = toca;
    avisos.push({ s0: s0 + 0.3, s1: s0 + p.cruce, texto: 'Cambio de campo', lado: null, abajo: false });
  });
  for (const o of giros) {
    const r = jugadores((o.s0 + o.s1) / 2);
    const orden = LADOS.flatMap((l) => r[l].map((q, i) => ({ k: l + i, y: q.y }))).concat({ k: 'arbitro', y: MEDIO }).sort((x, y) => x.y - y.y);
    // Calles y salidas repartidas, para que no crucen todos a la vez ni por el mismo sitio.
    o.paso = new Map(orden.map(({ k }, n) => [k, { calle: (((n * 9) % 23) - 11) * 2.4, sale: k === 'arbitro' ? 0.5 : ((n * 5) % 23) / 22 }]));
  }
  const giroEn = (t) => giros.findLast((o) => t >= o.s0);
  const vuelta = (q) => ({ x: LARGO - q.x, y: ANCHO - q.y });
  const cambiadosEn = (t) => { const o = giroEn(t); return Boolean(o && (t < (o.s0 + o.s1) / 2 ? o.de : o.a)); };
  function girar(q, k, t) {
    const o = giroEn(t);
    if (!o) return q;
    if (t >= o.s1) return o.a ? vuelta(q) : q;
    const { calle, sale } = o.paso.get(k);
    const dura = (o.s1 - o.s0) * 0.68;
    const parte = suave((t - o.s0 - sale * (o.s1 - o.s0 - dura)) / dura);
    const w = mezclar(o.de, o.a, parte);
    const v = vuelta(q);
    return { x: mezclar(q.x, v.x, w), y: limitar(mezclar(q.y, v.y, w) + calle * Math.sin(Math.PI * parte), 1, ANCHO - 1) };
  }

  // --- El balón en el segundo t ---
  function balonEn(t) {
    let i = 0;
    let j = bola.length - 1;
    while (i < j) { const m = (i + j + 1) >> 1; if (bola[m].s0 <= t) i = m; else j = m - 1; }
    const k = bola[i];
    if (k.de === k.a) return { ...donde(k.a, t), alto: 0, dueno: k.a.lado ? k.a : null };
    k.p ??= donde(k.de, k.s0); // salida y llegada no cambian: se calculan una vez
    k.q ??= donde(k.a, k.s1);
    const parte = k.s1 > k.s0 ? limitar((t - k.s0) / (k.s1 - k.s0), 0, 1) : 1;
    return { x: mezclar(k.p.x, k.q.x, parte), y: mezclar(k.p.y, k.q.y, parte), alto: 4 * parte * (1 - parte) * (k.alto ?? 0), dueno: null };
  }

  // --- El árbitro: sigue la jugada de cerca, sin estorbar, y va al sitio de cada falta ---
  const pitidos = [...jugadas.filter((k) => ['saque', 'fin', 'falta', 'fuerajuego'].includes(k.tipo)).map((k) => k.T), ...goles.map((e) => e.s + 0.3), ...lanzamientos.map((e) => e.s - 1.5)];
  const juez = (() => {
    const pasos = tabla.length / 44;
    const balones = Array.from({ length: pasos }, (_, k) => balonEn(Math.min(k * PASO, guion.duracion)));
    let camino = balones.map((_, k) => {
      const t = k * PASO;
      if (tanda && t > tanda.s + 2) return { x: 96, y: MEDIO - 9 };
      const b1 = balones[k];
      const q = { x: LARGO / 2 + (b1.x - LARGO / 2) * 0.82, y: limitar(MEDIO + (b1.y - MEDIO) * 0.7 + 8, 4, ANCHO - 4) };
      for (const f of jugadas) if (f.tipo === 'falta' && t > f.T - 1.2 && t < f.T + 1.8) { q.x = f.punto.x - 3.5; q.y = f.punto.y + (f.punto.y > MEDIO ? -5 : 5); }
      return q;
    });
    const alisar = (radio) => {
      for (let vez = 0; vez < 2; vez++) {
        let [sx, sy] = [0, 0];
        const en2 = (k) => camino[limitar(k, 0, pasos - 1)];
        for (let v = -radio; v <= radio; v++) { sx += en2(v).x; sy += en2(v).y; }
        camino = camino.map((_, k) => { const q = { x: sx / (2 * radio + 1), y: sy / (2 * radio + 1) }; sx += en2(k + radio + 1).x - en2(k - radio).x; sy += en2(k + radio + 1).y - en2(k - radio).y; return q; });
      }
    };
    alisar(8);
    camino.forEach((q, k) => { // se aparta del balón y de los jugadores
      const estorban = [{ ...balones[k], r: 6 }];
      for (let c = 0; c < 44; c += 2) estorban.push({ x: tabla[k * 44 + c], y: tabla[k * 44 + c + 1], r: 5.2 });
      for (let vez = 0; vez < 3; vez++) for (const o of estorban) {
        const d = Math.hypot(q.x - o.x, q.y - o.y);
        if (d >= o.r) continue;
        const [ux, uy] = d > 0.01 ? [(q.x - o.x) / d, (q.y - o.y) / d] : [0, 1];
        q.x = limitar(o.x + ux * o.r, 1, LARGO - 1); q.y = limitar(o.y + uy * o.r, 1, ANCHO - 1);
      }
    });
    alisar(2);
    return (t) => { const k = limitar(t / PASO, 0, pasos - 1.001); const n = Math.floor(k); return { x: mezclar(camino[n].x, camino[n + 1].x, k - n), y: mezclar(camino[n].y, camino[n + 1].y, k - n) }; };
  })();

  const FALLOS = { para: '¡PARADA!', fuera: 'FUERA', palo: '¡AL LARGUERO!' };
  function marcadorTanda(t) {
    const hechos = lanzamientos.filter((e) => e.s <= t);
    const ultimo = hechos.at(-1);
    const turno = lanzamientos.find((e) => t < e.s + 0.9);
    return {
      a: hechos.filter((e) => e.lado === 'a').map((e) => !e.fallo),
      b: hechos.filter((e) => e.lado === 'b').map((e) => !e.fallo),
      tira: turno && t > turno.s - 2.4 ? turno.j : null,
      texto: ultimo && t < ultimo.s + 1.3 ? FALLOS[ultimo.fallo] ?? '¡GOL!' : '',
      lado: ultimo?.lado ?? null,
    };
  }

  function escena(s) {
    const t = limitar(s, 0, guion.duracion);
    const gente = jugadores(t);
    for (const lado of LADOS) gente[lado] = gente[lado].map((q, i) => girar(q, lado + i, t));
    const cambiados = cambiadosEn(t); // a mitad del cruce el balón está en el centro, que es igual para los dos lados
    const { dueno, ...suelto } = balonEn(t);
    const balon = cambiados ? { ...suelto, ...vuelta(suelto) } : suelto;
    const gol = goles.findLast((e) => e.s <= t && t < e.hasta) ?? null;
    const aviso = avisos.find((x) => x.s0 <= t && t < x.s1);
    const festejo = gol && festejos.get(gol.s);
    return {
      ...gente,
      balon,
      dueno: dueno && { lado: dueno.lado, i: dueno.i },
      arbitro: { ...girar(juez(t), 'arbitro', t), pita: pitidos.some((x) => t >= x && t < x + 0.9) },
      cambiados,
      gol,
      desdeGol: gol ? t - gol.s : 0,
      cartelAbajo: Boolean(festejo) && festejo.abajo !== cambiados,
      celebra: festejo && t < festejo.s1 ? festejo.q : null,
      aviso: aviso ? { ...aviso, abajo: aviso.lado ? aviso.abajo !== cambiados : false } : null,
      gestos: gestos.filter((x) => x.s0 <= t && t < x.s1).map(({ lado, i: n, tipo, s0 }) => ({ lado, i: n, tipo, t: t - s0 })),
      camara: tanda ? suave((t - tanda.s - 1.5) / 3) : 0,
      tanda: tanda && t > tanda.s + 3 ? marcadorTanda(t) : null,
    };
  }
  // Solo el balón, sin calcular lo demás (para la cámara del 3D).
  function rastro(s) {
    const t = limitar(s, 0, guion.duracion);
    const { x, y } = balonEn(t);
    return cambiadosEn(t) ? vuelta({ x, y }) : { x, y };
  }
  return { escena, rastro };
}
