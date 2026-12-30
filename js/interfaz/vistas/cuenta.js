// Cuenta de Rachas online: crearla con un apodo, entrar con el código, verlo, salir y borrarla. Y su recuadro en Rachas.
import { CONFIG } from '../../config.js';
import { LARGO_CODIGO, errorApodo, escribirCodigo, limpiarApodo, limpiarCodigo } from '../../online/apodo.js';
import { abrirCuenta, disponible, pedir, sinCuenta } from '../../online/index.js';
import { NIVELES } from '../../rachas/index.js';
import { entregar } from '../entrega.js';
import { avisar, entero, esc } from '../util.js';

const MUNDO = '<svg class="mundo" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.500"/><path d="M2.500 12h19M12 2.500c3.500 3 4 6.500 4 9.500s-.500 6.500-4 9.500c-3.500-3-4-6.500-4-9.500s.500-6.500 4-9.500z"/></svg>';
export function htmlOnline({ almacen }) {
  if (!disponible()) return '';
  const { cuenta: c } = almacen.datos;
  return c ? `<nav class="tira-online" aria-label="Rachas online"><a href="#/mundial">${MUNDO}<b>Ranking mundial</b></a><a href="#/cuenta">${esc(c.apodo)}</a></nav>`
    : `<a class="invita-online" href="#/cuenta">${MUNDO}<span><b>Juega en el ranking mundial</b><small>Crea tu cuenta gratis: solo un apodo</small></span></a>`;
}

const nivelMaximo = ({ veces }) => { const v = veces.findLastIndex((n) => n > 0); return v < 0 ? null : `Nivel ${Math.min(v + 1, NIVELES.length)}${v === NIVELES.length ? ' superado' : ''}, ${entero(veces[v])} ${veces[v] === 1 ? 'vez' : 'veces'}`; };

export function cuenta(raiz, contexto) {
  const { almacen } = contexto;
  const { cuenta: mia } = almacen.datos;
  const repintar = () => { cuenta(raiz, contexto); window.scrollTo(0, 0); };
  const volver = '<a class="volver" href="#/rachas">‹ Rachas</a>';
  if (!disponible()) { raiz.innerHTML = `${volver}<h1>Rachas online</h1><section class="panel"><p>Todavía no está abierto.</p></section>`; return; }
  const $ = (s) => raiz.querySelector(s);

  if (mia) {
    const antes = nivelMaximo(mia.antes.rachas);
    raiz.innerHTML = `${volver}<header class="cabeza-rachas breve"><h1>${esc(mia.apodo)}</h1></header>
      <div class="columnas"><div><section class="panel codigo-cuenta"><h2>Tu código</h2><output>${escribirCodigo(mia.codigo)}</output>
        <p>Guárdalo: es la única forma de entrar en tu cuenta desde otro móvil o si se borran los datos de este. Si lo pierdes, no se puede recuperar.</p>
        <button class="boton principal" data-copiar>Copiar el código</button><p class="ayuda">No se lo des a nadie: quien lo tenga puede jugar con tu cuenta.</p></section>
      <a class="boton" href="#/mundial">Ver el ranking mundial</a><a class="boton" href="#/rachas">Ir a Rachas</a></div>
      <div>${antes ? `<section class="panel"><h2>Antes del online</h2><p>${antes}.</p><p class="ayuda">Tus rachas y cartas de antes están guardadas en este dispositivo. Vuelven si sales de la cuenta.</p></section>` : ''}
      <section class="panel"><h2>Salir o borrar</h2><button class="boton" data-salir>Salir de la cuenta</button><button class="boton peligro" data-eliminar>Borrar mi cuenta</button>
        <p class="ayuda">Al salir, tu cuenta sigue en el servidor y puedes volver con el código. Al borrarla, desaparece para siempre. <a href="#/privacidad">Privacidad</a></p></section></div></div>`;
    $('[data-copiar]').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(`Eternal XI, cuenta ${mia.apodo}: ${escribirCodigo(mia.codigo)}`); avisar('Copiado. Pégalo en tus Notas.'); } catch { avisar('No se ha podido copiar. Apúntalo a mano.'); }
    });
    const dejar = () => { const d = sinCuenta(almacen.datos); return almacen.guardar({ cuenta: null, rachas: d.rachas, cartas: d.cartas, directo: d.directo }); };
    $('[data-salir]').addEventListener('click', () => { if (confirm('Para volver a entrar necesitarás el código. ¿Lo tienes guardado?') && dejar()) { avisar('Has salido de la cuenta.'); repintar(); } });
    $('[data-eliminar]').addEventListener('click', async (ev) => {
      if (!confirm('Se borrarán del servidor tu apodo, tus rachas y tus cartas online, y saldrás del ranking. No se puede deshacer. ¿Borrar?')) return;
      ev.target.disabled = true;
      try { await pedir('borrar', {}, mia.codigo); dejar(); avisar('Cuenta borrada.'); repintar(); } catch (e) { ev.target.disabled = false; avisar(e.message); }
    });
    return;
  }

  raiz.innerHTML = `${volver}<header class="cabeza-rachas largo"><h1>Rachas online</h1><p>Un ranking para todo el mundo, con partidos que juega el servidor.</p></header>
    <div class="columnas"><section class="panel"><h2>Crear cuenta</h2><form data-crear novalidate>
        <label class="campo-form">Tu apodo<input name="apodo" maxlength="${CONFIG.online.apodo.maximo}" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="go"><small>Lo verá todo el mundo: mejor que no sea tu nombre completo.</small></label>
        <p class="error" role="alert" hidden></p><button class="boton principal">Crear mi cuenta</button></form>
      <ul class="puntos-online"><li>Sin correo ni contraseña: te damos un código.</li><li>Empiezas de cero, como todos, con 8 cartas de regalo.</li><li>Tus rachas y cartas de ahora se quedan guardadas aparte.</li><li>Con cuenta, Rachas necesita internet. Lo demás funciona igual.</li></ul>
      <p class="ayuda"><a href="#/privacidad">Qué guardamos y qué no</a></p></section>
    <section class="panel"><h2>Ya tengo cuenta</h2><form data-entrar novalidate>
        <label class="campo-form">Tu código<input name="codigo" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX" enterkeyhint="go"></label>
        <p class="error" role="alert" hidden></p><button class="boton">Entrar</button></form></section></div>
    <a class="boton" href="#/mundial">Ver el ranking mundial</a>`;

  function activar(cual, tarea) {
    const form = $(`[data-${cual}]`);
    const boton = form.querySelector('button');
    const error = form.querySelector('.error');
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (boton.disabled) return;
      error.hidden = true;
      boton.disabled = true;
      try { await tarea(form.elements); } catch (e) { error.textContent = e.message; error.hidden = false; }
      boton.disabled = false;
    });
  }
  activar('crear', async ({ apodo }) => {
    const mal = errorApodo(apodo.value);
    if (mal) throw new Error(mal);
    const r = await pedir('crear', { apodo: limpiarApodo(apodo.value) });
    if (!almacen.guardar(abrirCuenta(almacen.datos, r, r.codigo))) throw new Error(`No se ha podido guardar en este dispositivo. Apunta tu código: ${escribirCodigo(r.codigo)}`);
    repintar();
    entregar(r.nuevas, contexto);
  });
  activar('entrar', async ({ codigo }) => {
    const limpio = limpiarCodigo((codigo.value.match(/[^\s:]+$/) ?? [''])[0]) ?? limpiarCodigo(codigo.value);
    if (!limpio) throw new Error(`El código tiene ${LARGO_CODIGO} letras y números.`);
    const r = await pedir('ver', {}, limpio);
    if (!almacen.guardar(abrirCuenta(almacen.datos, r, limpio))) throw new Error('No se ha podido guardar en este dispositivo.');
    avisar(`Hola de nuevo, ${r.apodo}.`);
    location.hash = '#/rachas';
  });
}
