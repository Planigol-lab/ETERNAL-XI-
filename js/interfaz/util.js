const ENTIDADES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ENTIDADES[c]);

export const nota3 = (n) => n.toFixed(3).replace('.', ',');
export const decimal = (n, d = 2) => n.toFixed(d).replace('.', ',');
export const porcentaje = (p) => `${(p * 100).toFixed(1).replace('.', ',')} %`;
// Número tal cual, con coma y sin decimales de sobra.
export const comoNumero = (n) => String(Math.round(n * 1000) / 1000).replace('.', ',');
export const entero = (n) => n.toLocaleString('es-ES', { useGrouping: 'always' });

let temporizador;
export function avisar(mensaje) {
  const caja = document.getElementById('aviso');
  caja.textContent = mensaje;
  caja.hidden = false;
  clearTimeout(temporizador);
  temporizador = setTimeout(() => { caja.hidden = true; }, 3500);
}
