import { CONFIG } from '../../config.js';
import { anular, balance, calcularCuotas, crearContexto, liquidar, mercadosDe, ofrecer, reiniciar } from '../../apuestas/index.js';
import { abrirBoleto, botonCuota, monedas } from '../boleto.js';
import { escudo } from '../componentes.js';
import { avisar, comoNumero, decimal, entero, esc } from '../util.js';
import { equipoTorneo, estaTerminado, filaTorneo } from './torneos.js';

let filtro = 'abierta';
const abiertos = new Set(['resultado', 'campeon']); // mercados desplegados
const ESTADOS = { abierta: 'En juego', ganada: 'Ganada', perdida: 'Perdida', anulada: 'Devuelta' };

export function apuestas(raiz, contexto, idTorneo) {
  if (idTorneo) mercados(raiz, contexto, idTorneo);
  else portada(raiz, contexto);
}

// Por si una copia importada trae apuestas ya decididas o de torneos que no están.
function ponerAlDia(almacen) {
  let actuales = almacen.datos.apuestas;
  for (const id of new Set(actuales.lista.filter((a) => a.estado === 'abierta').map((a) => a.torneo))) {
    const torneo = almacen.datos.torneos.find((t) => t.id === id);
    try {
      actuales = torneo ? liquidar(actuales, crearContexto(torneo)).apuestas : anular(actuales, id);
    } catch { /* torneo dañado: se queda como está hasta que se elimine */ }
  }
  if (actuales !== almacen.datos.apuestas) almacen.guardar({ apuestas: actuales });
}

function portada(raiz, contexto) {
  const { almacen, equipos } = contexto;
  ponerAlDia(almacen);
  const { apuestas: ap, torneos } = almacen.datos;
  const b = balance(ap);
  const vivos = torneos.filter((t) => !estaTerminado(t));
  const lista = ap.lista.filter((a) => (filtro === 'abierta') === (a.estado === 'abierta'));
  const fila = (a) => `<li class="apuesta ${a.estado}"><div><b>${esc(a.texto)}</b><small>${esc(a.nombreTorneo ?? '')}</small><small>${monedas(a.importe)} a ${decimal(a.cuota)}</small></div>
    <span><b>${a.estado === 'ganada' ? `+${entero(a.pago)}` : a.estado === 'perdida' ? `−${entero(a.importe)}` : a.estado === 'anulada' ? entero(a.pago) : ''}</b><small>${ESTADOS[a.estado]}</small></span></li>`;
  raiz.innerHTML = `<h1>Apuestas</h1>
    <section class="saldo"><p>Tu saldo</p><strong>${entero(b.saldo)}</strong><p>monedas ficticias${b.enJuego ? ` · ${entero(b.enJuego)} en juego` : ''}</p></section>
    <dl class="boleto panel"><div><dt>Balance</dt><dd class="${b.ganancia < 0 ? 'menos' : b.ganancia ? 'mas' : ''}">${b.ganancia > 0 ? '+' : b.ganancia < 0 ? '−' : ''}${entero(Math.abs(b.ganancia))}</dd></div><div><dt>Ganadas</dt><dd>${b.ganadas}</dd></div><div><dt>Perdidas</dt><dd>${b.perdidas}</dd></div></dl>
    <section><h2>Elige un torneo</h2>${vivos.length ? `<ul class="lista rejilla">${vivos.map((t) => filaTorneo(t, equipos, `#/apuestas/${t.id}`)).join('')}</ul>`
    : '<div class="vacio"><p>Se apuesta en torneos en juego, y ahora no tienes ninguno.</p><a class="boton principal" href="#/crear-torneo">Crear torneo</a></div>'}</section>
    <section><h2>Tus apuestas</h2><div class="segmentos pestanas" role="group" aria-label="Qué apuestas ver">${[['abierta', `En juego (${b.abiertas})`], ['cerrada', `Historial (${ap.lista.length - b.abiertas})`]].map(([v, t]) => `<button data-filtro="${v}" aria-pressed="${v === filtro}">${t}</button>`).join('')}</div>
      ${lista.length ? `<ul class="lista">${lista.map(fila).join('')}</ul>` : `<p class="vacio">${filtro === 'abierta' ? 'No tienes apuestas en juego.' : 'Todavía no se ha cerrado ninguna apuesta.'}</p>`}</section>
    <details class="panel"><summary>Ajustes de apuestas</summary>
      <form novalidate><label class="campo-form">Margen de la casa (%)<input name="margen" inputmode="decimal" autocomplete="off" value="${comoNumero(ap.margen * 100)}"><small>Cuanto más alto, peores cuotas. Original: ${comoNumero(CONFIG.apuestas.margen * 100)}. No cambia las apuestas ya hechas.</small></label><p class="error" role="alert" hidden></p><button class="boton">Guardar margen</button></form>
      <button class="boton peligro" data-reiniciar>Volver a ${entero(CONFIG.apuestas.saldoInicial)} monedas</button></details>
    <p class="ayuda">Es solo un juego: las monedas no son dinero, no se compran ni se cambian por nada.</p>`;

  raiz.querySelectorAll('[data-filtro]').forEach((x) => x.addEventListener('click', () => {
    filtro = x.dataset.filtro;
    portada(raiz, contexto);
    raiz.querySelector(`[data-filtro="${filtro}"]`).focus({ preventScroll: true });
  }));
  const f = raiz.querySelector('form');
  f.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const texto = f.margen.value.trim().replace(',', '.');
    const margen = Number(texto) / 100;
    const caja = f.querySelector('.error');
    caja.hidden = texto !== '' && margen >= 0 && margen <= CONFIG.apuestas.margenMaximo;
    caja.textContent = `El margen debe estar entre 0 y ${CONFIG.apuestas.margenMaximo * 100}.`;
    if (caja.hidden) avisar(almacen.guardar({ apuestas: { ...almacen.datos.apuestas, margen } }) ? 'Margen guardado.' : 'No se ha podido guardar.');
  });
  raiz.querySelector('[data-reiniciar]').addEventListener('click', () => {
    if (!confirm(`Volverás a tener ${entero(CONFIG.apuestas.saldoInicial)} monedas y se borrarán todas tus apuestas, también las que están en juego. ¿Seguir?`)) return;
    avisar(almacen.guardar({ apuestas: reiniciar(almacen.datos.apuestas) }) ? 'Saldo reiniciado.' : 'No se ha podido reiniciar.');
    portada(raiz, contexto);
  });
}

function mercados(raiz, contexto, id) {
  const { almacen, equipos } = contexto;
  const torneo = almacen.datos.torneos.find((t) => t.id === id);
  let ctx;
  try { ctx = torneo && crearContexto(torneo); } catch { ctx = null; }
  if (!ctx || ctx.estado.terminado) {
    raiz.innerHTML = `<a class="volver" href="#/apuestas">‹ Apuestas</a><div class="vacio"><p>${ctx ? 'Este torneo ya ha terminado.' : 'Ese torneo no se puede abrir.'}</p><a class="boton" href="#/apuestas">Ver otros torneos</a></div>`;
    return;
  }
  const mapa = new Map(torneo.equipos.map((e) => [e.id, equipoTorneo(torneo, e.id, equipos)]));
  let fallo = false;
  raiz.innerHTML = `<a class="volver" href="#/apuestas">‹ Apuestas</a><h1>${esc(torneo.nombre)}</h1><p id="saldo" class="cuenta"></p><div id="mercados"></div>
    <a class="boton" href="#/torneo/${esc(id)}">Ir al torneo</a>`;
  const caja = raiz.querySelector('#mercados');
  const nombre = (e) => `${esc(e.nombreCorto)} <small>${esc(e.temporada.slice(2))}</small>`;

  function cuerpo(m) {
    const { margen, lista } = almacen.datos.apuestas;
    const opciones = m.opciones(ctx).map((o) => ({ ...o, oferta: ofrecer(ctx, m, o, margen) }));
    const mias = new Set(lista.filter((a) => a.estado === 'abierta' && a.torneo === id && a.mercado === m.id).map((a) => a.seleccion));
    const atributos = (o) => `data-mercado="${m.id}" data-seleccion="${esc(o.seleccion)}"${mias.has(o.seleccion) ? ' data-mia' : ''}`;
    if (!m.simulado) {
      // Solo la jornada actual: los demás partidos se pueden abrir desde el torneo.
      const deAhora = opciones.filter((o) => o.jornada === ctx.estado.actual);
      const partidos = [];
      for (let i = 0; i < deAhora.length; i += 3) partidos.push(deAhora.slice(i, i + 3));
      const datos = new Map(ctx.estado.jornadas[ctx.estado.actual].partidos.map((p) => [p.id, p]));
      return `<p class="ayuda">${esc(ctx.estado.jornadas[ctx.estado.actual].titulo)}. ${esc(m.ayuda)}</p><ul class="lista rejilla">${partidos.map((trio) => {
        const p = datos.get(trio[0].partido);
        const [a, b] = [mapa.get(p.a), mapa.get(p.b)];
        return `<li class="partido-cuotas"><p>${escudo(a, 22)}<b>${nombre(a)}</b><span>-</span><b>${nombre(b)}</b>${escudo(b, 22)}</p><div class="trio">${trio.map((o, i) => botonCuota(o.oferta, atributos(o), ['1', 'X', '2'][i], o.texto)).join('')}</div></li>`;
      }).join('')}</ul>`;
    }
    if (fallo) return '<p class="error">No se han podido calcular las cuotas. Vuelve a entrar para intentarlo otra vez.</p>';
    if (!ctx.simulacion) return '<p class="calculando">Calculando cuotas…</p>';
    const filas = (l) => `<ul class="opciones">${l.map((o) => `<li>${escudo(mapa.get(o.equipo), 28)}<span>${nombre(mapa.get(o.equipo))}</span>${botonCuota(o.oferta, atributos(o), '', o.texto)}</li>`).join('')}</ul>`;
    const orden = opciones.filter((o) => o.oferta).sort((x, y) => x.oferta.cuota - y.oferta.cuota || y.oferta.probabilidad - x.oferta.probabilidad);
    if (!orden.length) return '<p class="ayuda">Ya está decidido.</p>';
    if (m.id === 'clasificado') return `<p class="ayuda">${esc(m.ayuda)}</p>${ctx.estado.grupos.map((g) => [g.nombre, orden.filter((o) => g.equipos.includes(o.equipo))]).filter(([, l]) => l.length).map(([n, l]) => `<h3>${n}</h3>${filas(l)}`).join('')}`;
    return `<p class="ayuda">${esc(m.ayuda)}${orden.length < opciones.length ? ' Solo salen los equipos con opciones.' : ''}</p>${filas(orden)}`;
  }
  function pintar() {
    raiz.querySelector('#saldo').textContent = `Tienes ${monedas(balance(almacen.datos.apuestas).saldo)}`;
    caja.innerHTML = mercadosDe(ctx).map((m) => `<details class="panel mercado" data-id="${m.id}"${abiertos.has(m.id) ? ' open' : ''}><summary><h2>${m.nombre}</h2></summary>${cuerpo(m)}</details>`).join('');
  }
  caja.addEventListener('toggle', (ev) => { abiertos[ev.target.open ? 'add' : 'delete'](ev.target.dataset.id); }, true);
  caja.addEventListener('click', (ev) => {
    const boton = ev.target.closest('.cuota');
    if (!boton) return;
    const m = mercadosDe(ctx).find((x) => x.id === boton.dataset.mercado);
    const o = m.opciones(ctx).find((x) => x.seleccion === boton.dataset.seleccion);
    const oferta = ofrecer(ctx, m, o, almacen.datos.apuestas.margen);
    if (oferta) abrirBoleto(contexto, ctx, m, o, oferta, pintar);
  });
  pintar();
  calcularCuotas(torneo).then((simulacion) => { ctx = crearContexto(torneo, simulacion, ctx.estado); }, () => { fallo = true; })
    .then(() => { if (caja.isConnected) pintar(); });
}
