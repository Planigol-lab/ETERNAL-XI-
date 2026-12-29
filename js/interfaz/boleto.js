// Hoja para confirmar una apuesta. La usan la pantalla de Apuestas y la ficha de un partido.
import { CONFIG } from '../config.js';
import { apostar, balance, premio } from '../apuestas/index.js';
import { activarSonido } from './efectos.js';
import { volarMonedas } from './monedero.js';
import { avisar, decimal, entero, esc, porcentaje } from './util.js';

export const monedas = (n) => `${entero(n)} ${Math.abs(n) === 1 ? 'moneda' : 'monedas'}`;

export const botonCuota = (oferta, atributos, texto = '', etiqueta = texto) => `<button class="cuota" ${atributos} ${oferta ? `aria-label="${esc(etiqueta)}, cuota ${decimal(oferta.cuota)}"` : 'disabled'}>${texto ? `<small>${esc(texto)}</small>` : ''}<b>${oferta ? decimal(oferta.cuota) : '–'}</b></button>`;

export function abrirBoleto({ almacen }, contexto, mercado, opcion, oferta, alApostar) {
  const { saldo } = balance(almacen.datos.apuestas);
  const hoja = document.createElement('dialog');
  hoja.className = 'hoja';
  hoja.setAttribute('aria-label', 'Hacer una apuesta');
  hoja.innerHTML = `<h2>${esc(opcion.texto)}</h2><p>${esc(mercado.ayuda)}</p>
    <dl class="boleto"><div><dt>Cuota</dt><dd>${decimal(oferta.cuota)}</dd></div><div><dt>Probabilidad</dt><dd>${porcentaje(oferta.probabilidad)}</dd></div><div><dt>Tu saldo</dt><dd>${entero(saldo)}</dd></div></dl>
    ${saldo ? `<form novalidate autocomplete="off"><label class="campo-form">Monedas<input name="importe" inputmode="numeric" maxlength="9" value="${Math.min(CONFIG.apuestas.importesRapidos[0], saldo)}"></label>
      <div class="acciones">${CONFIG.apuestas.importesRapidos.filter((n) => n <= saldo).map((n) => `<button type="button" class="boton" data-importe="${n}">${n}</button>`).join('')}<button type="button" class="boton" data-importe="${saldo}">Todo</button></div>
      <p class="premio" aria-live="polite"></p><p class="error" role="alert" hidden></p>
      <button class="boton principal">Apostar</button></form>` : '<p class="error">No te quedan monedas. Puedes reiniciar tu saldo en Apuestas.</p>'}
    <button type="button" class="boton" data-cerrar>Cancelar</button>`;
  document.body.append(hoja);
  hoja.addEventListener('close', () => hoja.remove());
  hoja.addEventListener('click', (ev) => { if (ev.target === hoja) hoja.close(); });
  hoja.querySelector('[data-cerrar]').addEventListener('click', () => hoja.close());
  // Si se cambia de pantalla con la hoja abierta, se cierra.
  window.addEventListener('hashchange', () => hoja.close(), { once: true });
  const f = hoja.querySelector('form');
  if (f) {
    const leer = () => (/^\d+$/.test(f.importe.value.trim()) ? Number(f.importe.value.trim()) : NaN);
    const pintar = () => {
      const n = leer();
      hoja.querySelector('.premio').innerHTML = n >= 1 && n <= saldo ? `Si aciertas, recibes <b>${monedas(premio(n, oferta.cuota))}</b>` : `Escribe de 1 a ${entero(saldo)} monedas.`;
      hoja.querySelector('.error').hidden = true;
    };
    f.importe.addEventListener('input', pintar);
    f.addEventListener('click', (ev) => {
      const boton = ev.target.closest('[data-importe]');
      if (boton) { f.importe.value = boton.dataset.importe; pintar(); }
    });
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      try {
        const importe = leer();
        const apuestas = apostar(almacen.datos.apuestas, contexto, {
          id: `a${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`, fecha: new Date().toISOString(),
          mercado: mercado.id, seleccion: opcion.seleccion, importe, cuota: oferta.cuota,
        });
        if (!almacen.guardar({ apuestas })) throw new Error('No hay espacio para guardar la apuesta en este dispositivo.');
        hoja.close();
        avisar(`Apuesta hecha: ${monedas(importe)} a ${decimal(oferta.cuota)}.`);
        alApostar();
      } catch (e) {
        const caja = hoja.querySelector('.error');
        caja.textContent = e.message;
        caja.hidden = false;
      }
    });
    pintar();
  }
  hoja.showModal();
}

// Resumen de lo que se ha cerrado al jugar.
export function avisarCierre(cerradas, { almacen }) {
  if (!cerradas.length) return;
  const ganadas = cerradas.filter((a) => a.estado === 'ganada');
  const cobro = ganadas.reduce((s, a) => s + a.pago, 0);
  const falladas = cerradas.length - ganadas.length;
  if (cobro) { activarSonido(Boolean(almacen.datos.ajustes.sonido)); volarMonedas(cobro, balance(almacen.datos.apuestas).saldo); }
  avisar(ganadas.length
    ? `¡Has acertado ${ganadas.length === 1 ? 'una apuesta' : `${ganadas.length} apuestas`}! Cobras ${monedas(cobro)}.${falladas ? ` Fallas ${falladas}.` : ''}`
    : `${falladas === 1 ? 'Has fallado una apuesta' : `Has fallado ${falladas} apuestas`}.`);
}
