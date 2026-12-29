import { instalada } from '../instalar.js';
import { esc } from '../util.js';
import { filaEquipo } from '../componentes.js';
import { htmlPortada, moverPortada } from '../portada.js';
import { enlaceRachas } from './rachas.js';
import { enlaceReto, tarjetaReto } from './reto.js';
import { estaTerminado, filaTorneo } from './torneos.js';

export function inicio(raiz, contexto) {
  const { equipos, almacen } = contexto;
  const mejores = [...equipos].sort((x, y) => y.nota - x.nota);
  const recientes = almacen.datos.historial.slice(0, 5);
  const porId = new Map(equipos.map((e) => [e.id, e]));
  const enJuego = almacen.datos.torneos.filter((t) => !estaTerminado(t)).slice(0, 3);
  raiz.innerHTML = `
    ${htmlPortada(`${enlaceRachas(contexto)}<div class="modos"><a class="enlace-modo" href="#/libre"><b>Modo libre</b><span>Cara a cara y torneos</span></a>${enlaceReto(contexto)}</div>`)}
    ${tarjetaReto(contexto)}
    ${enJuego.length ? `<section><h2>Torneos en juego</h2><ul class="lista">${enJuego.map((t) => filaTorneo(t, equipos)).join('')}</ul></section>` : ''}
    <section><h2>Últimos partidos</h2>
      ${recientes.length ? `<ul class="lista">${recientes.map((p) => {
        const [x, y] = [porId.get(p.a), porId.get(p.b)];
        const extra = p.penaltis ? ` (pen. ${p.penaltis.a}-${p.penaltis.b})` : p.prorroga ? ' (prórroga)' : '';
        const golesA = p.golesA + (p.prorroga?.a ?? 0);
        const golesB = p.golesB + (p.prorroga?.b ?? 0);
        return `<li class="resultado"><span>${esc(x?.nombre ?? 'Equipo eliminado')}</span><b>${golesA}-${golesB}</b><span>${esc(y?.nombre ?? 'Equipo eliminado')}</span>${extra ? `<small>${esc(extra.trim())}</small>` : ''}</li>`;
      }).join('')}</ul>` : '<p class="vacio">Todavía no has jugado ningún partido.</p>'}
    </section>
    <section><h2>Mejores equipos</h2><ul class="lista">${mejores.slice(0, 5).map(filaEquipo).join('')}</ul></section>
    ${instalada() ? '' : '<p class="ayuda"><a href="#/ajustes">Instala Eternal XI en tu pantalla de inicio</a> y juega sin internet.</p>'}`;
  moverPortada(raiz.querySelector('.portada'));
}
