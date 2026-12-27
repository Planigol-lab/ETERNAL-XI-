// Todo lo que se guarda en el dispositivo pasa por aquí.
const CLAVE = 'eternal-xi';
export const VERSION_DATOS = 1;

const inicial = () => ({ version: VERSION_DATOS, ajustes: { tema: 'auto', motor: {} }, caraACara: {}, historial: [] });

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function esValido(d) {
  return esObjeto(d) && d.version === VERSION_DATOS && esObjeto(d.ajustes) && esObjeto(d.ajustes.motor)
    && ['auto', 'claro', 'oscuro'].includes(d.ajustes.tema)
    && esObjeto(d.caraACara) && Array.isArray(d.historial) && d.historial.every(esPartido);
}

const esPartido = (p) => esObjeto(p) && [p.fecha, p.a, p.b, p.semilla].every((v) => typeof v === 'string')
  && Number.isInteger(p.golesA) && Number.isInteger(p.golesB)
  && [p.prorroga, p.penaltis].every((x) => x === null || (esObjeto(x) && Number.isInteger(x.a) && Number.isInteger(x.b)));

export function crearAlmacen(soporte) {
  let datos = inicial();
  let aviso = null;
  try {
    const texto = soporte.getItem(CLAVE);
    if (texto) {
      const leido = JSON.parse(texto);
      if (esValido(leido)) datos = leido;
      else throw new Error('formato no reconocido');
    }
  } catch {
    aviso = 'No se pudieron leer los datos guardados y se ha empezado de cero.';
  }

  function guardar(cambios) {
    datos = { ...datos, ...cambios };
    try {
      soporte.setItem(CLAVE, JSON.stringify(datos));
      return true;
    } catch {
      return false; // sin espacio o navegación privada
    }
  }

  return {
    get datos() { return datos; },
    aviso,
    guardar,
    exportar: () => JSON.stringify({ app: 'eternal-xi', exportado: new Date().toISOString(), datos }, null, 2),
    importar(texto) {
      let copia;
      try { copia = JSON.parse(texto); } catch { throw new Error('El archivo no es una copia válida.'); }
      if (copia?.app !== 'eternal-xi' || !esValido(copia.datos)) throw new Error('El archivo no es una copia de Eternal XI o está dañado.');
      if (!guardar(copia.datos)) throw new Error('No hay espacio para guardar la copia en este dispositivo.');
    },
    borrar: () => guardar(inicial()),
  };
}
