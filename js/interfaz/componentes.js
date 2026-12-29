import { esc, nota3 } from './util.js';
import { FORMACIONES, POSICIONES } from '../datos/formaciones.js';

// Blanco o negro, el que mejor se lea sobre el color dado.
function colorTexto(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? '#10181f' : '#ffffff';
}

let contador = 0;
// Imagen del usuario, escudo real de uso libre o, si no hay, uno genérico.
export function escudo(equipo, tamano = 48) {
  const imagen = equipo.imagen ?? (equipo.escudo && `imagenes/escudos/${equipo.escudo.archivo}`);
  if (imagen) return `<img class="escudo propio" src="${esc(imagen)}" width="${tamano}" height="${Math.round(tamano * 1.15)}" alt="">`;
  const [c1, c2] = equipo.colores;
  const id = `recorte${contador++}`;
  const dibujos = {
    rayas: `<path d="M14 0h9v70h-9zM32 0h9v70h-9z" fill="${c2}"/>`,
    mangas: `<path d="M0 0h10v70H0zM46 0h10v70H46z" fill="${c2}"/>`,
    liso: `<path d="M0 0h56v7H0z" fill="${c2}"/>`,
  };
  return `<svg class="escudo" width="${tamano}" height="${tamano * 1.15}" viewBox="0 0 56 64" aria-hidden="true">
    <clipPath id="${id}"><path d="M4 4h48v28c0 14-10 23-24 29C14 55 4 46 4 32z"/></clipPath>
    <g clip-path="url(#${id})"><path fill="${c1}" d="M0 0h56v70H0z"/>${dibujos[equipo.patron] ?? dibujos.liso}
    <path d="M0 21h56v19H0z" fill="${colorTexto(c1) === '#ffffff' ? '#10181f' : c2}"/></g>
    <text x="28" y="35.500" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">${esc(equipo.siglas)}</text>
    <path d="M4 4h48v28c0 14-10 23-24 29C14 55 4 46 4 32z" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="2"/></svg>`;
}

function iniciales(nombre) {
  const partes = nombre.split(/[\s-]+/);
  return (partes.length > 1 ? partes[0][0] + partes.at(-1)[0] : nombre.slice(0, 2)).toUpperCase();
}

// Foto si la hay; si no (o si no carga), se ven las iniciales de debajo.
export function avatar(jugador, equipo) {
  const [c1, c2] = equipo.colores;
  return `<span class="avatar" style="background:${c1};color:${colorTexto(c1)};border-color:${c2}" aria-hidden="true">${esc(iniciales(jugador.nombre))}${jugador.imagen || jugador.foto ? `<img src="${esc(jugador.imagen ?? `imagenes/jugadores/${jugador.foto.archivo}`)}" alt="" loading="lazy">` : ''}</span>`;
}

// En el campo: cabeza y hombros sin fondo. Con imagen del usuario o sin foto, el círculo de siempre.
const figura = (j, equipo) => (j.foto && !j.imagen
  ? `<img class="figura" src="imagenes/figuras/${esc(j.foto.archivo.replace(/\.\w+$/, '.webp'))}" width="240" height="264" alt="">`
  : avatar(j, equipo));

export const nombreEnCampo = (j) => {
  if (j.nombreCampo) return j.nombreCampo;
  const partes = j.nombre.split(' ');
  if (partes.length === 1) return j.nombre;
  // Conserva apellidos compuestos: "ter Stegen".
  return /^[a-z]/.test(partes.at(-2)) ? partes.slice(-2).join(' ') : partes.at(-1);
};

// "goles": Map de id a goles, para señalar a quien ha marcado en un partido. "cartas": Map de id a rareza, para su fondo.
// "usos": Map de id a los partidos que le quedan a su carta, arriba a la derecha.
export function campo(equipo, etiqueta = 'Once ideal', goles = new Map(), cartas = new Map(), usos = new Map()) {
  const puestos = FORMACIONES[equipo.formacion];
  return `<div class="campo" style="--club:${esc(equipo.colores[0])}" role="group" aria-label="${etiqueta}, ${esc(equipo.formacion)}">
    <svg class="lineas" viewBox="0 0 100 170" aria-hidden="true"><path d="M3 3h94v164H3zM3 85h94M22 3v27h56V3M22 167v-27h56v27M37 3v10h26V3M37 167v-10h26v10M41 30a10 10 0 0 0 18 0M41 140a10 10 0 0 1 18 0M3 6a3 3 0 0 0 3-3M94 3a3 3 0 0 0 3 3M97 164a3 3 0 0 0-3 3M6 167a3 3 0 0 0-3-3"/><circle cx="50" cy="85" r="14"/><path class="punto" d="M50 85h0M50 22h0M50 148h0"/></svg>
    ${equipo.titulares.map((j, i) => `<button class="ficha-campo${cartas.has(j.id) ? ` con-carta ${cartas.get(j.id)}` : ''}" data-jugador="${esc(j.id)}" data-puesto="${i}" style="left:${puestos[i][1]}%;top:${puestos[i][2]}%"
      aria-label="${esc(j.nombre)}, ${POSICIONES[puestos[i][0]]}, nota ${nota3(j.nota)}${cartas.has(j.id) ? `, carta ${cartas.get(j.id)}` : ''}${usos.has(j.id) ? `, ${usos.get(j.id) === 1 ? 'queda 1 partido' : `quedan ${usos.get(j.id)} partidos`}` : ''}${goles.has(j.id) ? `, ${goles.get(j.id)} ${goles.get(j.id) === 1 ? 'gol' : 'goles'}` : ''}">
      <span class="retrato">${figura(j, equipo)}<i>${nota3(j.nota)}</i>${goles.has(j.id) ? `<em>${goles.get(j.id) > 1 ? `${goles.get(j.id)} ` : ''}⚽</em>` : ''}${usos.has(j.id) ? `<u>${usos.get(j.id)}</u>` : ''}</span><b${nombreEnCampo(j).length > 9 ? ' class="largo"' : ''}>${esc(nombreEnCampo(j))}</b></button>`).join('')}
  </div>`;
}

export function filaJugador(j, equipo) {
  return `<li><button class="fila" data-jugador="${esc(j.id)}">${avatar(j, equipo)}
    <span class="fila-texto"><b>${esc(j.nombre)}</b><small>${j.dorsal ? `${j.dorsal} · ` : ''}${POSICIONES[j.posicion]}</small></span>
    <span class="nota">${nota3(j.nota)}</span></button></li>`;
}

export function filaEquipo(e) {
  return `<li><a class="fila" href="#/equipo/${esc(e.id)}">${escudo(e, 42)}
    <span class="fila-texto"><b>${esc(e.nombreCorto)}</b><small>${esc(e.temporada)} · ${e.origen === 'original' ? esc(e.entrenador) : e.origen === 'editado' ? 'Editado por ti' : 'Creado por ti'}</small></span>
    <span class="nota">${nota3(e.nota)}</span></a></li>`;
}

// Goles de un partido, cada equipo en su lado, agrupados por jugador: "Messi 12', 70'".
export function listaGoles(goles, a, b) {
  if (!goles.length) return '';
  const columna = (lado, equipo) => {
    const porJugador = new Map();
    for (const g of goles) if (g.lado === lado) porJugador.set(g.id, [...(porJugador.get(g.id) ?? []), g]);
    return `<ul class="${lado}" aria-label="Goles de ${esc(equipo.nombre)}">${[...porJugador].map(([id, suyos]) => {
      const j = equipo.plantilla.find((x) => x.id === id);
      return `<li>${avatar(j, equipo)}<span><b>${esc(nombreEnCampo(j))}</b><small>${suyos.map((g) => `${g.minuto}'`).join(', ')}</small></span></li>`;
    }).join('')}</ul>`;
  };
  return `<div class="goles-partido">${columna('a', a)}${columna('b', b)}</div>`;
}

// Con guion que no se parte, para que "2009-10" no quede en dos líneas.
const sinCorte = (nombre) => esc(nombre.replaceAll('-', '\u2011'));

export function marcador(partido, a, b) {
  const extra = [];
  if (partido.prorroga) {
    const { prorroga: p } = partido;
    extra.push(`Tras la prórroga: ${partido.golesA + p.a}-${partido.golesB + p.b}`);
  }
  if (partido.penaltis) extra.push(`Penaltis: ${partido.penaltis.a}-${partido.penaltis.b}`);
  if (extra.length && partido.ganador) extra.push(`Pasa ${(partido.ganador === 'a' ? a : b).nombre}`);
  return `<div class="marcador"><div>${escudo(a, 44)}<span>${sinCorte(a.nombre)}</span></div>
    <strong>${partido.golesA}<span aria-hidden="true">-</span>${partido.golesB}</strong>
    <div>${escudo(b, 44)}<span>${sinCorte(b.nombre)}</span></div></div>
    ${extra.length ? `<p class="desenlace">${extra.map(esc).join('<br>')}</p>` : ''}`;
}
