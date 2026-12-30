// Atiende las peticiones de la app: POST con { accion, ... } y el código de la cuenta en la cabecera "x-codigo".
// Del código solo se guarda su huella: ni mirando la base de datos se puede entrar en la cuenta de otro.
//
//   crearServidor({ bd, equipos, sal, hora }) -> (Request) => Promise<Response>
//   bd: crear(fila) (false si el apodo está cogido), leer(codigo), guardar(id, paso, cambios) (false si ya no va por ese paso),
//       borrar(id), clasificacion(cuantos), delante(fila), sumarLimite(clave) (cuántas veces hoy)
// Acciones: crear, ver, empezar, jugar, cobrar, borrar y ranking (esta, también sin cuenta).
import { CONFIG } from '../js/config.js';
import { LARGO_CODIGO, LETRAS_CODIGO, claveApodo, errorApodo, limpiarApodo, limpiarCodigo } from '../js/online/apodo.js';
import * as partida from './partida.js';

const P = CONFIG.online;
const CABECERAS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, x-codigo', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-max-age': '86400', 'cache-control': 'no-store' };
const TAMANO = 20000; // letras que puede tener una petición
const ESTADOS = { cuenta: 401, apodo: 400, cogido: 409, atrasado: 409, deprisa: 429, muchos: 429, cuentas: 429, equipo: 400, peticion: 400, servidor: 500 };

const responder = (datos, estado = 200) => new Response(JSON.stringify(datos), { status: estado, headers: { ...CABECERAS, 'content-type': 'application/json' } });
const fallo = (error, mas = {}) => responder({ error, ...mas }, ESTADOS[error] ?? 400);
const huella = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
// Con IPv6 un mismo móvil cambia de dirección cuando quiere, pero no de red: cuentan solo los cuatro primeros grupos.
const red = (ip) => (ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip);
const semillaNueva = () => `online|${crypto.randomUUID()}`;

function codigoNuevo() {
  const letras = [];
  while (letras.length < LARGO_CODIGO) {
    // Se descartan los valores que harían salir más unas letras que otras.
    for (const n of crypto.getRandomValues(new Uint8Array(LARGO_CODIGO))) if (n < 256 - (256 % LETRAS_CODIGO.length) && letras.length < LARGO_CODIGO) letras.push(LETRAS_CODIGO[n % LETRAS_CODIGO.length]);
  }
  return letras.join('');
}

export function crearServidor({ bd, equipos, sal, hora = () => new Date() }) {
  const paraApp = (fila) => ({ apodo: fila.apodo, paso: fila.paso, ...partida.paraApp(fila.estado) });

  async function crear({ apodo }, conexion) {
    const error = errorApodo(apodo);
    if (error) return fallo('apodo', { mensaje: error });
    // La dirección de internet no se guarda: solo una huella que cambia cada día.
    const dia = hora().toISOString().slice(0, 10);
    if (await bd.sumarLimite(await huella(`${sal}|${dia}|${red(conexion)}`)) > P.cuentasDia) return fallo('cuentas');
    const codigo = codigoNuevo();
    const { estado, nuevas } = partida.nueva({ ahora: hora() });
    const fila = { codigo: await huella(codigo), apodo: limpiarApodo(apodo), clave: claveApodo(apodo), estado, paso: 1, ...partida.puesto(estado.rachas) };
    return await bd.crear(fila) ? responder({ codigo, nuevas, ...paraApp(fila) }) : fallo('cogido');
  }

  async function ranking(cuenta) {
    const lista = await bd.clasificacion(P.ranking);
    const yo = cuenta && { apodo: cuenta.apodo, tope: cuenta.tope, veces: cuenta.veces, equipo: cuenta.equipo, puesto: cuenta.tope ? await bd.delante(cuenta) + 1 : null };
    return responder({ lista: lista.map(({ apodo, tope, veces, equipo, fecha }) => ({ apodo, tope, veces, equipo, fecha })), yo: yo || null });
  }

  // Empezar, jugar y cobrar. "paso" evita jugar dos veces si la respuesta anterior se perdió o hay otro dispositivo.
  async function cambiar(accion, peticion, cuenta) {
    let fila = cuenta;
    for (let intento = 0; intento < 3; intento++) {
      if (accion !== 'cobrar' && peticion.paso !== fila.paso) return fallo('atrasado', paraApp(fila));
      const r = partida[accion](fila.estado, peticion, { equipos, ahora: hora(), semilla: semillaNueva() });
      if (r.error) return fallo(r.error, paraApp(fila));
      const cambios = { estado: r.estado, paso: fila.paso + 1, ...partida.puesto(r.estado.rachas) };
      if (await bd.guardar(fila.id, fila.paso, cambios)) {
        const { estado, ...mas } = r;
        return responder({ ...mas, ...paraApp({ ...fila, ...cambios }) });
      }
      fila = await bd.leer(fila.codigo);
      if (!fila) return fallo('cuenta');
    }
    return fallo('servidor');
  }

  async function atender(peticion) {
    const texto = await peticion.text();
    if (texto.length > TAMANO) return fallo('peticion');
    let datos;
    try { datos = JSON.parse(texto); } catch { return fallo('peticion'); }
    if (datos === null || typeof datos !== 'object') return fallo('peticion');
    const { accion } = datos;
    if (accion === 'crear') return crear(datos, peticion.headers.get('cf-connecting-ip') ?? (peticion.headers.get('x-forwarded-for') ?? '').split(',')[0].trim());
    const codigo = limpiarCodigo(peticion.headers.get('x-codigo'));
    const cuenta = codigo && await bd.leer(await huella(codigo));
    if (accion === 'ranking') return ranking(cuenta);
    if (!cuenta) return fallo('cuenta');
    if (accion === 'ver') return responder(paraApp(cuenta));
    if (accion === 'borrar') { await bd.borrar(cuenta.id); return responder({ borrada: true }); }
    if (['empezar', 'jugar', 'cobrar'].includes(accion)) return cambiar(accion, datos, cuenta);
    return fallo('peticion');
  }

  return async (peticion) => {
    if (peticion.method === 'OPTIONS') return new Response(null, { status: 204, headers: CABECERAS });
    if (peticion.method !== 'POST') return fallo('peticion');
    try {
      return await atender(peticion);
    } catch (e) {
      console.error(e);
      return fallo('servidor');
    }
  };
}
