// Prepara una imagen del dispositivo: la reduce y, si es de un jugador, deja encuadrar la cara.
const LADO = 256;

async function leer(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } catch {
    throw new Error('No se ha podido abrir esa imagen. Prueba con otra foto.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Escudo: la imagen entera, conservando la transparencia.
export async function prepararEscudo(archivo) {
  const img = await leer(archivo);
  const escala = Math.min(1, 200 / Math.max(img.naturalWidth, img.naturalHeight));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.max(1, Math.round(img.naturalWidth * escala));
  lienzo.height = Math.max(1, Math.round(img.naturalHeight * escala));
  lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
  return lienzo.toDataURL('image/png');
}

// Devuelve la imagen recortada, o null si se cancela.
export async function recortarFoto(archivo) {
  const img = await leer(archivo);
  const { naturalWidth: ancho, naturalHeight: alto } = img;
  const hoja = document.createElement('dialog');
  hoja.className = 'hoja';
  hoja.setAttribute('aria-label', 'Encuadrar la foto');
  hoja.innerHTML = `<h2>Encuadra la cara</h2><canvas class="recorte" width="${LADO}" height="${LADO}"></canvas>
    <label class="campo-form">Zoom<input type="range" min="1" max="5" step="0.01" value="1"></label>
    <p class="ayuda">Arrastra la foto para moverla.</p>
    <button class="boton principal" data-usar>Usar esta foto</button><button class="boton" data-cancelar>Cancelar</button>`;
  document.body.append(hoja);
  const lienzo = hoja.querySelector('canvas');
  const dibujo = lienzo.getContext('2d');
  const zoom = hoja.querySelector('input');
  const base = LADO / Math.min(ancho, alto);
  let centroX = ancho / 2;
  let centroY = Math.min(alto / 2, ancho / 2);

  function pintar() {
    const lado = LADO / (base * zoom.value);
    centroX = Math.min(Math.max(centroX, lado / 2), ancho - lado / 2);
    centroY = Math.min(Math.max(centroY, lado / 2), alto - lado / 2);
    dibujo.fillStyle = '#fff';
    dibujo.fillRect(0, 0, LADO, LADO);
    dibujo.drawImage(img, centroX - lado / 2, centroY - lado / 2, lado, lado, 0, 0, LADO, LADO);
  }
  zoom.addEventListener('input', pintar);
  let ultimo = null;
  lienzo.addEventListener('pointerdown', (ev) => { ultimo = ev; lienzo.setPointerCapture(ev.pointerId); });
  lienzo.addEventListener('pointermove', (ev) => {
    if (!ultimo || ev.pointerId !== ultimo.pointerId) return;
    const porPixel = LADO / (base * zoom.value) / lienzo.clientWidth;
    centroX -= (ev.clientX - ultimo.clientX) * porPixel;
    centroY -= (ev.clientY - ultimo.clientY) * porPixel;
    ultimo = ev;
    pintar();
  });
  for (const fin of ['pointerup', 'pointercancel']) lienzo.addEventListener(fin, () => { ultimo = null; });
  pintar();
  hoja.showModal();

  return new Promise((resolver) => {
    let resultado = null;
    hoja.querySelector('[data-usar]').addEventListener('click', () => { resultado = lienzo.toDataURL('image/jpeg', 0.85); hoja.close(); });
    hoja.querySelector('[data-cancelar]').addEventListener('click', () => hoja.close());
    hoja.addEventListener('close', () => { hoja.remove(); resolver(resultado); });
  });
}
