// La base de datos del servidor, a través de la API REST de Supabase (sin dependencias). Tablas en esquema.sql.
export function crearBd({ url, clave, pedir = fetch }) {
  const cabeceras = { apikey: clave, 'content-type': 'application/json', ...(clave.startsWith('sb_') ? {} : { authorization: `Bearer ${clave}` }) };
  async function rest(ruta, { metodo = 'GET', datos, prefiere, admite = [] } = {}) {
    const r = await pedir(`${url}/rest/v1/${ruta}`, { method: metodo, headers: { ...cabeceras, ...(prefiere ? { prefer: prefiere } : {}) }, ...(datos ? { body: JSON.stringify(datos) } : {}) });
    if (!r.ok && !admite.includes(r.status)) throw new Error(`Base de datos: ${r.status} ${await r.text()}`);
    return r;
  }
  const q = encodeURIComponent;
  return {
    crear: async (fila) => (await rest('cuentas', { metodo: 'POST', datos: fila, prefiere: 'return=minimal', admite: [409] })).status !== 409,
    leer: async (codigo) => (await (await rest(`cuentas?codigo=eq.${q(codigo)}&select=*`)).json())[0] ?? null,
    guardar: async (id, paso, cambios) => (await (await rest(`cuentas?id=eq.${q(id)}&paso=eq.${paso}&select=id`, { metodo: 'PATCH', datos: { ...cambios, vista: new Date().toISOString() }, prefiere: 'return=representation' })).json()).length === 1,
    borrar: async (id) => { await rest(`cuentas?id=eq.${q(id)}`, { metodo: 'DELETE' }); },
    clasificacion: async (cuantos) => (await rest(`cuentas?tope=gt.0&select=apodo,tope,veces,equipo,fecha&order=tope.desc,veces.desc,fecha.asc&limit=${cuantos}`)).json(),
    delante: async ({ tope, veces, fecha }) => {
      const r = await rest(`cuentas?or=${q(`(tope.gt.${tope},and(tope.eq.${tope},veces.gt.${veces}),and(tope.eq.${tope},veces.eq.${veces},fecha.lt."${fecha}"))`)}&select=id`, { metodo: 'HEAD', prefiere: 'count=exact' });
      return Number(r.headers.get('content-range').split('/')[1]);
    },
    sumarLimite: async (huella) => (await rest('rpc/sumar_limite', { metodo: 'POST', datos: { huella } })).json(),
  };
}
