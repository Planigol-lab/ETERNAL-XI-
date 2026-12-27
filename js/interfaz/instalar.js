// App instalable y sin conexión: registra sw.js y avisa cuando hay una versión nueva.
export const instalada = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

const pedir = (sw, mensaje) => new Promise((ok) => {
  const canal = new MessageChannel();
  canal.port1.onmessage = ({ data }) => ok(data);
  sw.postMessage(mensaje, [canal.port2]);
});

function ofrecer(sw) {
  if (document.querySelector('.version-nueva')) return;
  const caja = document.createElement('div');
  caja.className = 'version-nueva';
  caja.setAttribute('role', 'status');
  caja.innerHTML = '<span>Hay una versión nueva.</span><button type="button" class="boton principal">Actualizar</button>';
  caja.querySelector('button').addEventListener('click', async () => {
    await pedir(sw, 'estrenar');
    location.reload();
  });
  document.body.append(caja);
}

export async function activarSinConexion() {
  if (!('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    const { active: sw } = await navigator.serviceWorker.ready;
    let ultima = 0;
    const revisar = async () => {
      if (document.hidden || Date.now() - ultima < 60000) return;
      ultima = Date.now();
      if ((await pedir(sw, 'revisar')).nueva) ofrecer(sw);
    };
    document.addEventListener('visibilitychange', revisar);
    await revisar();
  } catch { /* sin modo sin conexión, la app funciona igual */ }
}
