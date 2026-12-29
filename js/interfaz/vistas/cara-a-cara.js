import { CONFIG } from '../../config.js';
import { crearAzar, goleadoresPartido, goleadoresSimulacion, nuevaSemilla, simularMuchos } from '../../motor/index.js';
import { apuntarCara, calcularRanking, claveDirecto, construirRanking } from '../../ranking/index.js';
import { esc, nota3, decimal, porcentaje, entero, avisar } from '../util.js';
import { apuntarActividad } from '../../cartas/index.js';
import { fechaReto } from '../../reto/index.js';
import { cobrarCartas, htmlAvanceCara, htmlPremios } from '../cartas.js';
import { entregar } from '../entrega.js';
import { avatar, escudo, listaGoles, marcador } from '../componentes.js';
import { avisoDirecto } from './directo.js';
import { htmlNovedades } from './ranking.js';

export function caraACara(raiz, contexto) {
  const { equipos, almacen, motor } = contexto;
  const porNota = [...equipos].sort((x, y) => y.nota - x.nota);
  const existe = (id) => equipos.some((e) => e.id === id);
  const previo = almacen.datos.caraACara;
  const estado = {
    a: existe(previo.a) ? previo.a : porNota[0].id,
    b: existe(previo.b) ? previo.b : null,
    campo: ['neutral', 'a', 'b'].includes(previo.campo) ? previo.campo : 'neutral',
    eliminatoria: previo.eliminatoria === true,
    veces: CONFIG.caraACara.simulaciones.includes(previo.veces) ? previo.veces : CONFIG.caraACara.simulacionesPorDefecto,
  };
  if (!estado.b || estado.b === estado.a) estado.b = porNota.find((e) => e.id !== estado.a).id;
  const equipo = (lado) => equipos.find((e) => e.id === estado[lado]);

  const seleccion = new Set(equipos.filter((e) => e.tipo === 'seleccion').map((e) => e.club));
  const clubes = [...new Set(equipos.map((e) => e.club))].sort((x, y) => seleccion.has(x) - seleccion.has(y) || x.localeCompare(y, 'es'));
  const opciones = clubes.map((c) => `<optgroup label="${esc(c)}">${equipos.filter((e) => e.club === c).sort((x, y) => x.anio - y.anio)
    .map((e) => `<option value="${esc(e.id)}">${esc(e.nombre)}</option>`).join('')}</optgroup>`).join('');

  raiz.innerHTML = `
    <a class="volver" href="#/libre">‹ Modo libre</a><h1>Cara a cara</h1>${avisoDirecto(contexto)}
    <div class="columnas">
      <section class="panel">
        <div class="selector">
          <label class="lado-a"><span data-escudo="a"></span><span class="elegido" data-nombre="a"></span><select name="a" aria-label="Primer equipo">${opciones}</select><b data-nota="a"></b></label>
          <button class="boton-icono" data-cambiar aria-label="Intercambiar equipos"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h14l-4-4M21 16H7l4 4"/></svg></button>
          <label class="lado-b"><span data-escudo="b"></span><span class="elegido" data-nombre="b"></span><select name="b" aria-label="Segundo equipo">${opciones}</select><b data-nota="b"></b></label>
        </div>
        <div id="probabilidades" aria-live="polite"></div>
        <label class="campo-form">Campo<select name="campo"></select></label>
        <label class="interruptor"><span>Si empatan, prórroga y penaltis</span><input type="checkbox" name="eliminatoria" role="switch"></label>
        <button class="boton principal" data-jugar="directo">Jugar en directo</button>
        <button class="boton" data-jugar="rapido">Ver solo el resultado</button>
        <div id="avance-carta">${htmlAvanceCara(contexto)}</div>
        <details><summary>Semilla</summary>
          <p class="ayuda">La semilla fija el azar: con los mismos equipos y la misma semilla sale siempre lo mismo. Déjala vacía para un partido nuevo cada vez.</p>
          <input name="semilla" aria-label="Semilla" placeholder="Al azar" autocomplete="off" maxlength="40">
        </details>
      </section>
      <div>
        <section id="partido" aria-live="polite"></section>
        <section class="panel">
          <h2>Simular muchos partidos</h2>
          <div class="segmentos" role="group" aria-label="Número de partidos">${CONFIG.caraACara.simulaciones.map((n) => `<button data-veces="${n}">${entero(n)}</button>`).join('')}</div>
          <button class="boton" data-simular>Simular</button>
          <p class="ayuda">Cuenta los resultados a los 90 minutos.</p>
          <div id="simulacion" aria-live="polite"></div>
        </section>
      </div>
    </div>`;

  const $ = (s) => raiz.querySelector(s);
  const partido = $('#partido');
  const simulacion = $('#simulacion');
  const campoSemilla = $('[name=semilla]');
  const leerSemilla = () => campoSemilla.value.trim() || nuevaSemilla();

  function pintar() {
    const [a, b] = [equipo('a'), equipo('b')];
    for (const [lado, e] of [['a', a], ['b', b]]) {
      $(`[name=${lado}]`).value = e.id;
      $(`[data-escudo=${lado}]`).innerHTML = escudo(e, 56);
      $(`[data-nombre=${lado}]`).innerHTML = `<strong>${esc(e.nombreCorto)}</strong><small>${esc(e.temporada)} ▾</small>`;
      $(`[data-nota=${lado}]`).textContent = nota3(e.nota);
    }
    $('[name=campo]').innerHTML = [['neutral', 'Neutral'], ['a', `En casa de ${a.nombre}`], ['b', `En casa de ${b.nombre}`]]
      .map(([v, t]) => `<option value="${v}"${v === estado.campo ? ' selected' : ''}>${esc(t)}</option>`).join('');
    $('[name=eliminatoria]').checked = estado.eliminatoria;
    raiz.querySelectorAll('[data-veces]').forEach((x) => x.setAttribute('aria-pressed', Number(x.dataset.veces) === estado.veces));
    const p = motor().probabilidades(a, b, { campo: estado.campo });
    $('#probabilidades').innerHTML = `
      <div class="barra-1x2" aria-hidden="true"><i class="a" style="flex:${p.a}"></i><i class="x" style="flex:${p.empate}"></i><i class="b" style="flex:${p.b}"></i></div>
      <dl class="valores-1x2"><div class="a"><dt>Gana ${esc(a.nombre)}</dt><dd>${porcentaje(p.a)}</dd></div><div class="x"><dt>Empate</dt><dd>${porcentaje(p.empate)}</dd></div><div class="b"><dt>Gana ${esc(b.nombre)}</dt><dd>${porcentaje(p.b)}</dd></div></dl>`;
  }

  function cambiar(cambios) {
    Object.assign(estado, cambios);
    almacen.guardar({ caraACara: { ...estado } });
    partido.innerHTML = '';
    simulacion.innerHTML = '';
    pintar();
  }

  for (const lado of ['a', 'b']) {
    $(`[name=${lado}]`).addEventListener('change', (ev) => {
      const otro = lado === 'a' ? 'b' : 'a';
      // Si eliges el mismo equipo en los dos lados, se intercambian.
      cambiar(ev.target.value === estado[otro] ? { a: estado.b, b: estado.a } : { [lado]: ev.target.value });
    });
  }
  $('[data-cambiar]').addEventListener('click', () => cambiar({ a: estado.b, b: estado.a, campo: { neutral: 'neutral', a: 'b', b: 'a' }[estado.campo] }));
  $('[name=campo]').addEventListener('change', (ev) => cambiar({ campo: ev.target.value }));
  $('[name=eliminatoria]').addEventListener('change', (ev) => cambiar({ eliminatoria: ev.target.checked }));
  raiz.querySelectorAll('[data-veces]').forEach((x) => x.addEventListener('click', () => cambiar({ veces: Number(x.dataset.veces) })));

  const jugar = (enDirecto) => {
    const [a, b] = [equipo('a'), equipo('b')];
    const semilla = leerSemilla();
    const p = motor().jugar(a, b, { azar: crearAzar(semilla), campo: estado.campo, eliminatoria: estado.eliminatoria });
    const goles = goleadoresPartido(p, a, b, { semilla, parametros: CONFIG.motor.goleadores });
    if (!enDirecto) partido.innerHTML = `${marcador(p, a, b)}${listaGoles(goles, a, b)}<p class="ayuda">Semilla: ${esc(semilla)}</p>`;
    const registro = { fecha: new Date().toISOString(), a: a.id, b: b.id, golesA: p.golesA, golesB: p.golesB, prorroga: p.prorroga, penaltis: p.penaltis, campo: estado.campo, semilla };
    const cambios = { historial: [registro, ...almacen.datos.historial].slice(0, CONFIG.caraACara.historialMaximo) };
    const previo = almacen.datos.ranking ?? construirRanking(almacen.datos, equipos, contexto.configMotor());
    cambios.ranking = apuntarCara(previo, registro, a, b, goles);
    // Repetir una semilla ya jugada no cuenta para las cartas, igual que en el ranking.
    if (cambios.ranking !== previo) cambios.cartas = apuntarActividad(almacen.datos.cartas, 'caras', fechaReto());
    if (enDirecto) cambios.directo = { a: a.id, b: b.id, semilla, partido: p, goles, repetido: cambios.ranking === previo, reloj: 0, velocidad: 1 };
    const guardado = almacen.guardar(cambios);
    if (enDirecto && guardado) {
      location.hash = '#/directo';
      return;
    }
    if (!guardado) {
      avisar('No se ha podido guardar el partido en este dispositivo.');
    } else {
      const oculto = claveDirecto(almacen.datos.directo);
      const nuevas = cobrarCartas(contexto);
      partido.insertAdjacentHTML('beforeend', htmlPremios(nuevas));
      entregar(nuevas, contexto);
      $('#avance-carta').innerHTML = htmlAvanceCara(contexto);
      partido.insertAdjacentHTML('beforeend', htmlNovedades(contexto, calcularRanking(previo, oculto), calcularRanking(cambios.ranking, oculto), [a.id, b.id]));
    }
    partido.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  raiz.querySelectorAll('[data-jugar]').forEach((x) => x.addEventListener('click', () => jugar(x.dataset.jugar === 'directo')));

  $('[data-simular]').addEventListener('click', () => {
    const [a, b] = [equipo('a'), equipo('b')];
    const semilla = leerSemilla();
    const r = simularMuchos(motor(), a, b, { veces: estado.veces, semilla, campo: estado.campo });
    const maximos = goleadoresSimulacion(r, a, b, { semilla, parametros: CONFIG.motor.goleadores, cuantos: CONFIG.caraACara.maximosGoleadores });
    const filaGoleador = (g) => {
      const e = g.lado === 'a' ? a : b;
      const j = e.plantilla.find((x) => x.id === g.id);
      return `<li>${avatar(j, e)}<span class="fila-texto"><b>${esc(j.nombre)}</b><small>${esc(e.nombre)}</small></span><span class="goles"><b>${entero(g.goles)}</b><small>${decimal(g.media)} por partido</small></span></li>`;
    };
    const signo = (x) => `${x >= 0 ? '+' : '−'}${decimal(Math.abs(x) * 100, 1)}`;
    simulacion.innerHTML = `
      <table><thead><tr><th scope="col">Resultado</th><th scope="col">Real</th><th scope="col">Teórico</th><th scope="col">Dif.</th></tr></thead><tbody>
      ${[['a', a.nombre], ['empate', 'Empate'], ['b', b.nombre]].map(([k, t]) => `<tr><th scope="row">${esc(t)}<small>${entero(r.cuenta[k])} ${r.cuenta[k] === 1 ? 'vez' : 'veces'}</small></th><td>${porcentaje(r.real[k])}</td><td>${porcentaje(r.teorico[k])}</td><td>${signo(r.real[k] - r.teorico[k])}</td></tr>`).join('')}
      </tbody></table>
      <p>Media de goles: <b>${decimal(r.mediaGolesA)}</b> a <b>${decimal(r.mediaGolesB)}</b></p>
      <h3>Marcadores más repetidos</h3>
      <ul class="marcadores">${r.marcadores.map((m) => `<li><b>${m.marcador}</b><small>${porcentaje(m.frecuencia)}</small></li>`).join('')}</ul>
      <h3>Máximos goleadores</h3>
      <ol class="goleadores">${maximos.map(filaGoleador).join('')}</ol>
      <p class="ayuda">Semilla: ${esc(semilla)}. Cuantos más partidos simules, más se acerca lo real a lo teórico.</p>`;
  });

  pintar();
}
