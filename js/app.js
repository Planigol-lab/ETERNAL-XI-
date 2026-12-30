import { CONFIG } from './config.js';
import { cargarOriginales, montarEquipos } from './datos/equipos.js';
import { crearAlmacen } from './guardado/almacen.js';
import { abrirImagenes } from './guardado/imagenes.js';
import { construirRanking } from './ranking/index.js';
import { ponerEnHora } from './reloj.js';
import { crearMotor, validarMotor } from './motor/index.js';
import { activarSinConexion } from './interfaz/instalar.js';
import { avisar, esc } from './interfaz/util.js';
import { inicio } from './interfaz/vistas/inicio.js';
import { equipos } from './interfaz/vistas/equipos.js';
import { equipo } from './interfaz/vistas/equipo.js';
import { caraACara } from './interfaz/vistas/cara-a-cara.js';
import { directo } from './interfaz/vistas/directo.js';
import { torneos } from './interfaz/vistas/torneos.js';
import { torneo } from './interfaz/vistas/torneo.js';
import { crearTorneoVista } from './interfaz/vistas/crear-torneo.js';
import { apuestas } from './interfaz/vistas/apuestas.js';
import { ranking } from './interfaz/vistas/ranking.js';
import { reto } from './interfaz/vistas/reto.js';
import { libre } from './interfaz/vistas/libre.js';
import { cuenta } from './interfaz/vistas/cuenta.js';
import { mundial } from './interfaz/vistas/mundial.js';
import { privacidad } from './interfaz/vistas/privacidad.js';
import { prepararOnline } from './interfaz/online.js';
import { rachas } from './interfaz/vistas/rachas.js';
import { fechaReto } from './reto/index.js';
import { cartas } from './interfaz/vistas/cartas.js';
import { cobrarCartas } from './interfaz/cartas.js';
import { entregar } from './interfaz/entrega.js';
import { fondoRachas } from './interfaz/fondo.js';
import { creditos } from './interfaz/vistas/creditos.js';
import { crear, editar } from './interfaz/vistas/editor.js';
import { escudos } from './interfaz/vistas/escudos.js';
import { ajustes } from './interfaz/vistas/ajustes.js';

const VISTAS = { inicio, equipos, equipo, libre, 'cara-a-cara': caraACara, directo, torneos, torneo, 'crear-torneo': crearTorneoVista, apuestas, ranking, reto, rachas, cartas, cuenta, mundial, privacidad, ajustes, creditos, crear, editar, escudos };
const raiz = document.getElementById('vista');

// Si el navegador bloquea el almacenamiento, la app funciona sin guardar.
function soporte() {
  try {
    localStorage.getItem('prueba');
    return localStorage;
  } catch {
    return { getItem: () => null, setItem: () => { throw new Error('sin almacenamiento'); } };
  }
}
const almacen = crearAlmacen(soporte());

const mezclar = (cambios) => ({ ...CONFIG.motor, resultado: { ...CONFIG.motor.resultado, ...cambios?.resultado } });
function configMotor() {
  const propia = mezclar(almacen.datos.ajustes.motor);
  return validarMotor(propia).length ? CONFIG.motor : propia;
}

const contexto = {
  almacen,
  configMotor,
  motor: () => crearMotor(configMotor()),
  crearMotorCon: (cambios) => crearMotor(mezclar(cambios)),
  aplicarTema: () => { document.documentElement.dataset.tema = almacen.datos.ajustes.tema; },
  // Sin nada de lo editado por el usuario: el reto del día y las rachas deben ser iguales para todos.
  equiposOriginales: () => montarEquipos(contexto.originales, {}, contexto.imagenes.mapa),
  // Tras guardar equipos o imágenes, rehace la lista que ven todas las pantallas.
  actualizarEquipos: () => { contexto.equipos = montarEquipos(contexto.originales, almacen.datos.misEquipos, contexto.imagenes.mapa); },
  // La primera vez (o con una copia antigua) el Salón de la fama se llena con los partidos que ya había.
  prepararRanking: () => { if (!almacen.datos.ranking) almacen.guardar({ ranking: construirRanking(almacen.datos, contexto.equipos, configMotor()) }); },
  recargar: () => { contexto.actualizarEquipos(); contexto.prepararRanking(); contexto.aplicarTema(); mostrar(); },
};

const online = prepararOnline(contexto, mostrar);
contexto.cobrarOnline = online.cobrar;
contexto.hacerOnline = online.hacer;

function mostrar() {
  raiz.onclick = null;
  raiz.onchange = null;
  const [, nombre = 'inicio', parametro] = location.hash.split('/');
  const clave = Object.hasOwn(VISTAS, nombre) ? nombre : 'inicio';
  const enVivo = almacen.datos.directo;
  const seccion = ['equipo', 'crear', 'editar', 'escudos'].includes(clave) ? 'equipos'
    : ['cara-a-cara', 'torneos', 'torneo', 'crear-torneo'].includes(clave) ? 'libre'
      : clave === 'directo' ? (enVivo?.reto ? 'inicio' : enVivo?.racha ? 'rachas' : 'libre')
        : ['cartas', 'cuenta', 'mundial'].includes(clave) ? 'rachas' : clave === 'reto' ? 'inicio' : clave;
  document.querySelectorAll('.navegacion a').forEach((a) => {
    if (a.hash === `#/${seccion}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.body.classList.toggle('en-portada', clave === 'inicio');
  const enRachas = ['rachas', 'cartas', 'cuenta', 'mundial'].includes(clave) || (clave === 'directo' && Boolean(almacen.datos.directo?.racha)); // el modo Rachas tiene sus propios colores
  document.body.classList.toggle('en-rachas', enRachas);
  fondoRachas(enRachas && clave !== 'directo');
  document.querySelectorAll('meta[name=theme-color]').forEach((m) => {
    m.dataset.color ??= m.content;
    m.content = clave === 'inicio' ? '#060a08' : enRachas ? '#150907' : m.dataset.color;
  });
  const nuevas = clave === 'directo' ? [] : cobrarCartas(contexto); // en el directo, al acabar
  VISTAS[clave](raiz, contexto, parametro);
  entregar(nuevas, contexto);
  if (['rachas', 'cartas'].includes(clave)) online.refrescar();
  document.title = `${raiz.querySelector('h1')?.textContent ?? ''} · ${CONFIG.app.nombre}`;
}

async function leerJson(ruta) {
  // Pregunta siempre si hay versión nueva: GitHub Pages deja usar la guardada durante 10 minutos.
  const r = await fetch(ruta, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`No se ha podido descargar ${ruta}.`);
  return r.json();
}

// La fecha buena es la de la web, no la del dispositivo. HEAD no pasa por el modo sin conexión.
async function enHora() {
  const antes = fechaReto();
  await ponerEnHora(async () => (await fetch('archivos.json', { method: 'HEAD', cache: 'no-store' })).headers.get('date'));
  if (fechaReto() !== antes && !location.hash.startsWith('#/directo')) mostrar();
}

// Si una foto no carga, se quita y quedan las iniciales.
document.addEventListener('error', (ev) => { if (ev.target.matches?.('.avatar img')) ev.target.remove(); }, true);

async function arrancar() {
  contexto.aplicarTema();
  try {
    [contexto.originales, contexto.imagenes] = await Promise.all([cargarOriginales(leerJson), abrirImagenes()]);
    contexto.actualizarEquipos();
    contexto.prepararRanking();
  } catch (e) {
    raiz.innerHTML = `<div class="vacio"><h1>No se han podido cargar los equipos</h1><p>Comprueba la conexión y vuelve a intentarlo.</p><p class="ayuda">${esc(e.message)}</p><button class="boton principal">Reintentar</button></div>`;
    raiz.querySelector('button').addEventListener('click', arrancar);
    return;
  }
  mostrar();
  enHora();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { enHora(); online.refrescar(); } });
  window.addEventListener('hashchange', () => { mostrar(); window.scrollTo(0, 0); raiz.focus({ preventScroll: true }); });
  if (almacen.aviso) avisar(almacen.aviso);
  activarSinConexion();
}
arrancar();
