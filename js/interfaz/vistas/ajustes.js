import { CONFIG } from '../../config.js';
import { validarMotor } from '../../motor/index.js';
import { instalada } from '../instalar.js';
import { esc, avisar, porcentaje } from '../util.js';

const PARAMETROS = [
  ['escala', 'Escala', 'Más alta: la diferencia de nota pesa menos.'],
  ['empateBase', 'Empate base', 'Probabilidad de empate entre dos equipos iguales.'],
  ['empateAncho', 'Amplitud del empate', 'Más alta: más empates entre equipos de distinto nivel.'],
];
const comoTexto = (n) => String(n).replace('.', ',');

export function ajustes(raiz, contexto) {
  const { almacen, imagenes, configMotor, aplicarTema, recargar } = contexto;
  const valores = configMotor().resultado;
  const { tema } = almacen.datos.ajustes;
  raiz.innerHTML = `
    <h1>Ajustes</h1>
    <div class="columnas"><div>
    <section class="panel"><h2>Aspecto</h2>
      <div class="segmentos" role="group" aria-label="Aspecto">${[['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']].map(([v, t]) => `<button data-tema-elegido="${v}" aria-pressed="${v === tema}">${t}</button>`).join('')}</div>
    </section>
    ${instalada() ? '' : `<section class="panel" id="instalar"><h2>Instalar en el iPhone o iPad</h2>
      <p>Tendrás el icono en la pantalla de inicio, a pantalla completa y sin necesitar internet.</p>
      <ol class="pasos"><li>Si ya tienes torneos o equipos tuyos, toca antes <b>Exportar copia</b> (aquí abajo) y elige <b>Guardar en Archivos</b>.</li>
        <li>En Safari, toca <b>Compartir</b> (el cuadrado con la flecha hacia arriba; puede estar dentro del botón <b>···</b>).</li>
        <li>Elige <b>Añadir a pantalla de inicio</b> y toca <b>Añadir</b>.</li>
        <li>Abre la app desde su icono y, si guardaste una copia, ve a Ajustes y toca <b>Importar copia</b>.</li></ol>
      <p class="ayuda">La app instalada empieza vacía: el iPhone guarda sus datos aparte de los de Safari.</p></section>`}
    <section class="panel"><h2>Copia de seguridad</h2>
      <p>Tus equipos, imágenes, torneos, apuestas, partidos, rachas, cartas, Salón de la fama y ajustes se guardan solo en este dispositivo${instalada() ? '' : ', y Safari puede borrarlos si pasas muchos días sin entrar'}. Guarda una copia después de editar.</p>
      <p class="ayuda">Para que no se pueda hacer trampa en Rachas, una copia no recupera la racha que esté en juego ni las cartas ya gastadas.</p>
      <button class="boton" data-exportar>Exportar copia</button>
      <label class="boton">Importar copia<input type="file" accept="application/json,.json" data-importar class="oculto"></label>
      <button class="boton peligro" data-borrar>Borrar mis datos</button>
    </section></div>
    <section class="panel"><h2>Motor de partidos</h2>
      <form id="motor" novalidate>
        ${PARAMETROS.map(([k, t, ayuda]) => `<label class="campo-form">${t}<input name="${k}" inputmode="decimal" autocomplete="off" value="${comoTexto(valores[k])}"><small>${ayuda} Original: ${comoTexto(CONFIG.motor.resultado[k])}.</small></label>`).join('')}
        <p class="error" role="alert" hidden></p>
        <p class="ayuda" data-ejemplo></p>
        <button class="boton principal">Guardar valores</button>
        <button type="button" class="boton" data-restaurar>Restaurar originales</button>
      </form>
    </section></div>
    <a class="boton" href="#/escudos">Escudos de los equipos</a>
    <a class="boton" href="#/creditos">Créditos</a>
    <a class="boton" href="#/privacidad">Privacidad</a>
    <p class="ayuda">${esc(CONFIG.app.nombre)} ${esc(CONFIG.app.version)}. App de aficionado, sin relación con ningún club ni federación. Las notas son opiniones. Los escudos son marcas de sus dueños.</p>`;

  raiz.querySelectorAll('[data-tema-elegido]').forEach((x) => x.addEventListener('click', () => {
    almacen.guardar({ ajustes: { ...almacen.datos.ajustes, tema: x.dataset.temaElegido } });
    aplicarTema();
    raiz.querySelectorAll('[data-tema-elegido]').forEach((y) => y.setAttribute('aria-pressed', y === x));
  }));

  const formulario = raiz.querySelector('#motor');
  const error = formulario.querySelector('.error');
  function leer() {
    const resultado = {};
    for (const [k] of PARAMETROS) {
      const t = formulario.elements[k].value.trim().replace(',', '.');
      resultado[k] = t === '' ? NaN : Number(t);
    }
    return resultado;
  }
  function comprobar() {
    const resultado = leer();
    const errores = validarMotor({ ...configMotor(), resultado });
    error.hidden = !errores.length;
    error.textContent = errores.join(' ');
    const ejemplo = formulario.querySelector('[data-ejemplo]');
    ejemplo.hidden = errores.length > 0;
    if (!errores.length) {
      const p = contexto.crearMotorCon({ resultado }).probabilidades({ nota: 9.75 }, { nota: 9.25 });
      ejemplo.textContent = `Ejemplo, 9,750 contra 9,250: gana ${porcentaje(p.a)}, empata ${porcentaje(p.empate)}, pierde ${porcentaje(p.b)}.`;
    }
    return errores.length ? null : resultado;
  }
  const guardarMotor = (motor) => almacen.guardar({ ajustes: { ...almacen.datos.ajustes, motor } });
  formulario.addEventListener('input', comprobar);
  formulario.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const resultado = comprobar();
    if (resultado) avisar(guardarMotor({ resultado }) ? 'Valores guardados.' : 'No se han podido guardar los valores.');
  });
  raiz.querySelector('[data-restaurar]').addEventListener('click', () => {
    guardarMotor({});
    ajustes(raiz, contexto);
    avisar('Valores originales restaurados.');
  });
  comprobar();

  raiz.querySelector('[data-exportar]').addEventListener('click', async () => {
    const nombre = `eternal-xi-${new Date().toISOString().slice(0, 10)}.json`;
    const archivo = new File([almacen.exportar(Object.fromEntries(imagenes.mapa))], nombre, { type: 'application/json' });
    // En iPhone se abre el menú Compartir, desde donde se puede guardar en Archivos.
    if (navigator.canShare?.({ files: [archivo] })) {
      try {
        await navigator.share({ files: [archivo] });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(archivo);
    enlace.download = nombre;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 10000);
  });
  raiz.querySelector('[data-importar]').addEventListener('change', async (ev) => {
    const [archivo] = ev.target.files;
    ev.target.value = '';
    if (!archivo || !confirm(`La copia sustituirá los datos actuales de este dispositivo.${almacen.datos.cuenta ? ' Tu cuenta online no cambia.' : almacen.datos.rachas.actual ? ' Tu racha en juego se conserva solo si la copia es de este mismo dispositivo.' : ''} ¿Continuar?`)) return;
    try {
      const copia = almacen.leerCopia(await archivo.text());
      const antes = almacen.datos;
      if (!almacen.guardar(copia.datos)) throw new Error('No hay espacio para guardar la copia en este dispositivo.');
      try {
        await imagenes.sustituir(copia.imagenes);
      } catch (e) {
        almacen.guardar(antes);
        throw e;
      }
      recargar();
      avisar(copia.progreso === 'modificada' ? 'El archivo se ha modificado: se ha cargado todo menos rachas, cartas y retos.'
        : copia.progreso === 'aqui' ? 'Copia importada. Tus rachas, cartas y retos siguen como estaban aquí.'
          : copia.rachaPerdida ? 'Copia importada, sin la racha que estaba en juego.' : 'Copia importada.');
    } catch (e) {
      avisar(e.message);
    }
  });
  raiz.querySelector('[data-borrar]').addEventListener('click', async () => {
    if (!confirm(`${almacen.datos.cuenta ? 'También saldrás de tu cuenta online: para volver necesitarás tu código, que está en Rachas, en tu apodo. ' : ''}Se borrarán tus equipos, imágenes, torneos, apuestas, partidos, rachas, cartas, Salón de la fama y ajustes de este dispositivo. No se puede deshacer. El regalo de cartas de bienvenida no se da otra vez. Para evitar trampas, la app recordará por dónde ibas en Rachas. ¿Borrar?`)) return;
    try {
      await imagenes.sustituir({});
      avisar(almacen.borrar() ? 'Datos borrados.' : 'No se han podido borrar los datos.');
    } catch {
      avisar('No se han podido borrar los datos.');
    }
    recargar();
  });
}
