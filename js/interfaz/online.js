// Une la cuenta online con las pantallas: pide al servidor de uno en uno, guarda lo que responde y enseña las cartas que lleguen.
//   prepararOnline(contexto, mostrar) -> { hacer(accion, datos, opciones), cobrar(), refrescar() }
//   hacer(): empezar o jugar. Lanza ErrorOnline; si la racha había avanzado en otro sitio, antes la pone al día.
import { CONFIG } from '../config.js';
import { adoptar, apuntarCobro, pedir, porCobrar } from '../online/index.js';
import { fechaReto } from '../reto/index.js';
import { entregar } from './entrega.js';
import { avisar } from './util.js';

const en = (...pantallas) => pantallas.includes(location.hash.split('/')[1]);
const sinVentanas = () => new Promise((listo) => {
  const mirar = () => (document.querySelector('dialog[open]') ? setTimeout(mirar, 400) : listo());
  mirar();
});

export function prepararOnline(contexto, mostrar) {
  const { almacen } = contexto;
  let cola = Promise.resolve();
  let cobrando = false;
  let visto = 0;
  // Una petición detrás de otra: así cada una sale ya con el "paso" que dejó la anterior.
  const enCola = (tarea) => { const suya = cola.then(tarea); cola = suya.catch(() => {}); return suya; };

  const hacer = (accion, datos, extra = () => ({})) => enCola(async () => {
    const { codigo, paso } = almacen.datos.cuenta;
    try {
      const r = await pedir(accion, { ...datos, paso }, codigo);
      visto = Date.now();
      const cambios = { ...adoptar(almacen.datos, r, { ocultar: accion === 'jugar' ? r.nuevas : null, suPuesto: true }), ...extra(r) };
      if (!almacen.guardar(cambios)) avisar('No se ha podido guardar en este dispositivo.');
      return r;
    } catch (e) {
      if (e.datos?.rachas) almacen.guardar(adoptar(almacen.datos, e.datos));
      throw e;
    }
  });

  // Retos y actividad. Si no hay conexión, se intenta otra vez al cambiar de pantalla.
  async function cobrar() {
    if (cobrando || !almacen.datos.cuenta || !porCobrar(almacen.datos, fechaReto())) return;
    cobrando = true;
    try {
      const nuevas = await enCola(async () => {
        const { cuenta } = almacen.datos;
        const pendiente = cuenta && porCobrar(almacen.datos, fechaReto());
        if (!pendiente) return [];
        const r = await pedir('cobrar', pendiente, cuenta.codigo);
        return almacen.datos.cuenta?.codigo === cuenta.codigo && almacen.guardar(apuntarCobro(almacen.datos, r)) ? r.nuevas : [];
      });
      await sinVentanas();
      if (en('reto', 'rachas', 'cartas')) mostrar();
      await entregar(nuevas, contexto, 300);
    } catch { /* se volverá a intentar */ } finally {
      cobrando = false;
    }
  }

  // Por si se ha jugado con la misma cuenta en otro dispositivo.
  async function refrescar() {
    if (!almacen.datos.cuenta || Date.now() - visto < CONFIG.online.refresco) return;
    visto = Date.now();
    try {
      const cambia = await enCola(async () => {
        const { cuenta } = almacen.datos;
        if (!cuenta) return false;
        const r = await pedir('ver', {}, cuenta.codigo);
        return almacen.datos.cuenta?.codigo === cuenta.codigo && r.paso !== cuenta.paso && almacen.guardar(adoptar(almacen.datos, r));
      });
      if (cambia && en('rachas', 'cartas') && !document.querySelector('dialog[open]')) mostrar();
    } catch (e) {
      if (e.codigo === 'cuenta') avisar('Tu cuenta online ya no existe en el servidor.');
    }
  }
  return { hacer, cobrar, refrescar };
}
