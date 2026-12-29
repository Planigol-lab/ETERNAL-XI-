// Mis cartas: las que se tienen, los usos que les quedan y cómo ganar más.
import { CONFIG } from '../../config.js';
import { RAREZAS, ordenadas, puestasEn } from '../../cartas/index.js';
import { nombreEnCampo } from '../componentes.js';
import { NIVELES, equiposDelGrupo, grupoDe } from '../../rachas/index.js';
import { FECHA_ATRASADA, avanceHoy, htmlCarta, htmlPremiosGrupo, mejoraCarta, nombreCarta, quedan } from '../cartas.js';
import { entero, esc } from '../util.js';

const { reto, usos, cara, torneo } = CONFIG.cartas;

export function cartas(raiz, contexto) {
  const { cartas: datos, rachas } = contexto.almacen.datos;
  const originales = contexto.equiposOriginales();
  const mio = rachas.actual ? grupoDe(rachas.actual.equipo) : 1;
  const equipo = rachas.actual && originales.find((e) => e.id === rachas.actual.equipo);
  const de = new Map(equipo ? [...puestasEn(datos, equipo)].map(([j, c]) => [c.id, equipo.titulares.find((x) => x.id === j)]) : []);
  const grupo = (rareza) => {
    const suyas = ordenadas(datos.lista).filter((c) => c.rareza === rareza);
    return `<section class="grupo-cartas"><h2>${nombreCarta(rareza)} <small>${mejoraCarta(rareza)} · tienes ${entero(suyas.length)}</small></h2>
      ${suyas.length ? `<ul>${suyas.map((c) => `<li>${htmlCarta(rareza, c.usos)}<small>${quedan(c.usos)}</small>${de.has(c.id) ? `<small><b>En ${esc(nombreEnCampo(de.get(c.id)))}</b></small>` : ''}</li>`).join('')}</ul>` : ''}</section>`;
  };
  const { caras, dados, atrasada } = avanceHoy(contexto);
  const premio = (rareza, texto, clave, falta = '') => `<li>${htmlCarta(rareza)}<span>${texto}${dados.includes(clave) ? '<small class="hecho">✓ Conseguida hoy</small>' : falta ? `<small>${falta}</small>` : ''}</span></li>`;
  raiz.innerHTML = `<a class="volver" href="#/rachas">‹ Rachas</a><header class="cabeza-rachas"><h1>Mis cartas</h1></header>
    <div class="columnas"><div><section class="panel cartas-mias">${datos.lista.length ? [...RAREZAS].reverse().map(grupo).join('') : '<p>Todavía no tienes cartas. Juega el reto del día y te llevas una seguro.</p><a class="boton principal" href="#/reto">Ir al reto del día</a>'}</section></div>
    <div><section class="panel"><h2>Cómo funcionan</h2><p>Pon cada carta a un jugador de tu once antes de un partido de Rachas: le sube la nota. Dura ${usos} partidos, ganes o pierdas, y puedes cambiarla de jugador entre partidos.</p><p class="ayuda">Si acaba la racha, conservas los partidos que le queden. Solo cuentan en Rachas.</p></section>
    <section class="panel"><h2>Con el reto del día</h2><ul class="premios-cartas">${premio(reto.jugar, 'Jugar el reto del día')}${premio(reto.signo, 'Acertar quién gana')}${premio(reto.goleador, 'Acertar quién gana y el goleador')}${premio(reto.exacto, 'Clavar el marcador')}</ul><p class="ayuda">Un reto da una carta: la mejor de las que consigas.</p></section>
    <section class="panel"><h2>Jugando</h2><ul class="premios-cartas">${premio(cara.rareza, `Jugar ${cara.partidos} cara a cara`, 'cara', `Llevas ${caras} de ${cara.partidos}`)}${premio(torneo.rareza, `Acabar un torneo de ${torneo.equipos} equipos o más`, 'torneo')}</ul><p class="ayuda">${atrasada ? FECHA_ATRASADA : 'Una vez al día cada una. Vuelven a medianoche, hora de España.'}</p></section>
    <section class="panel premios-rachas"><h2>En Rachas</h2><p>Dependen del equipo que elijas: cuanto más flojo, mejores cartas por llegar a los mismos niveles.</p>${NIVELES.map((_, i) => i + 1).map((g) => `<details${g === mio ? ' open' : ''}><summary>Grupo ${g}${g === 1 ? ' · los mejores' : g === NIVELES.length ? ' · los más flojos' : ''}${rachas.actual && g === mio ? ' · el tuyo' : ''}</summary><p class="ayuda">${equiposDelGrupo(g).map((id) => originales.find((e) => e.id === id)).filter(Boolean).map((e) => esc(e.nombre)).join(', ')}.</p>${htmlPremiosGrupo(g)}</details>`).join('')}<p class="ayuda">Los ganas cada vez que llegas al nivel, sin límite.</p></section></div></div>`;
}
