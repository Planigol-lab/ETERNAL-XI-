import { FORMATOS, calcular } from '../../torneos/index.js';
import { FORMACIONES } from '../../datos/formaciones.js';
import { escudo } from '../componentes.js';
import { esc } from '../util.js';

const fecha = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }); };

// Los torneos creados antes de la 0.12 no guardaban la formación: la del equipo si no ha cambiado su once, o la que mejor encaje.
function formacionDe(e, vivo) {
  if (e.formacion) return e.formacion;
  if (vivo && e.titulares.every((j, i) => vivo.titulares[i]?.id === j.id)) return vivo.formacion;
  const encajan = (f) => FORMACIONES[f].filter(([puesto], i) => puesto === e.titulares[i]?.posicion).length;
  return Object.keys(FORMACIONES).reduce((mejor, f) => (encajan(f) > encajan(mejor) ? f : mejor));
}

// Equipo tal como empezó el torneo, con la foto, el escudo y las imágenes que tenga ahora.
export function equipoTorneo(torneo, id, equipos) {
  const e = torneo.equipos.find((x) => x.id === id);
  const vivo = equipos.find((x) => x.id === id);
  const titulares = e.titulares.map((j) => {
    const ahora = vivo?.plantilla.find((x) => x.id === j.id);
    return { ...j, foto: ahora?.foto ?? null, imagen: ahora?.imagen ?? null };
  });
  return { ...e, formacion: formacionDe(e, vivo), titulares, plantilla: titulares, escudo: vivo?.escudo ?? null, imagen: vivo?.imagen ?? null };
}

export function filaTorneo(t, equipos, enlace = `#/torneo/${t.id}`) {
  let detalle;
  let lado = '';
  try {
    const e = calcular(t);
    if (e.terminado) {
      const campeon = equipoTorneo(t, e.podio.campeon, equipos);
      detalle = `Campeón: ${campeon.nombre}`;
      lado = escudo(campeon, 38);
    } else {
      detalle = `${e.jornadas[e.actual].titulo} · ${e.jugados} de ${e.total} partidos`;
      lado = `<progress value="${e.jugados}" max="${e.total}" aria-hidden="true"></progress>`;
    }
    detalle = `${FORMATOS[t.config.formato]}, ${t.equipos.length} equipos · ${fecha(t.creado)}<br><b>${esc(detalle)}</b>`;
  } catch {
    detalle = 'No se puede leer. Entra para eliminarlo.';
  }
  return `<li><a class="fila fila-torneo" href="${esc(enlace)}"><span class="fila-texto"><b>${esc(t.nombre)}</b><small>${detalle}</small></span>${lado}</a></li>`;
}

export const estaTerminado = (t) => { try { return calcular(t).terminado; } catch { return true; } };

export function torneos(raiz, { almacen, equipos }) {
  const todos = almacen.datos.torneos;
  const terminados = todos.filter(estaTerminado);
  const vivos = todos.filter((t) => !terminados.includes(t));
  const lista = (l) => `<ul class="lista rejilla">${l.map((t) => filaTorneo(t, equipos)).join('')}</ul>`;
  raiz.innerHTML = todos.length ? `
    <a class="volver" href="#/libre">‹ Modo libre</a><div class="titulo-accion"><h1>Torneos</h1><a class="boton principal" href="#/crear-torneo">Crear torneo</a></div>
    ${vivos.length ? `<section><h2>En juego</h2>${lista(vivos)}</section>` : ''}
    ${terminados.length ? `<section><h2>Historial</h2>${lista(terminados)}</section>` : ''}`
    : `<a class="volver" href="#/libre">‹ Modo libre</a><h1>Torneos</h1><div class="vacio"><p>Todavía no tienes torneos. Monta una liguilla, unas eliminatorias o un torneo con grupos, con los equipos que quieras.</p><a class="boton principal" href="#/crear-torneo">Crear torneo</a></div>`;
}
