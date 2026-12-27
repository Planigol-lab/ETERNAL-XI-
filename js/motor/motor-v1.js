// Motor versión 1: solo usa la nota media de cada equipo.

const DIFERENCIA_MAXIMA = 9; // notas de 1 a 10

function esperado(d, r) {
  return 1 / (1 + 10 ** (-d / r.escala));
}

function formula(d, r) {
  const e = esperado(d, r);
  const empate = r.empateBase * Math.exp(-((d / r.empateAncho) ** 2));
  return { a: e - empate / 2, empate, b: 1 - e - empate / 2 };
}

// Devuelve una lista de errores. Vacía = configuración válida.
export function validarParametros(parametros) {
  const r = parametros.resultado;
  const errores = [];
  for (const [clave, nombre] of [['escala', 'La escala'], ['empateAncho', 'La amplitud del empate']]) {
    if (!Number.isFinite(r[clave]) || r[clave] <= 0) errores.push(`${nombre} debe ser un número mayor que 0.`);
  }
  if (!Number.isFinite(r.empateBase) || r.empateBase < 0 || r.empateBase > 1) {
    errores.push('El empate base debe estar entre 0 y 1.');
  }
  if (errores.length) return errores;
  const limite = DIFERENCIA_MAXIMA + Math.abs(parametros.ventajaCampo);
  for (let i = 0; i <= limite * 100; i++) {
    // Por simetría basta con mirar al equipo peor.
    if (formula(i / 100, r).b < 0) {
      return [`Con estos valores saldrían probabilidades negativas (por ejemplo, con ${(i / 100).toFixed(2).replace('.', ',')} puntos de diferencia). Baja el empate base o su amplitud, o sube la escala.`];
    }
  }
  return [];
}

function poisson(media, maximo) {
  const p = [Math.exp(-media)];
  for (let k = 1; k <= maximo; k++) p.push((p[k - 1] * media) / k);
  return p;
}

function elegir(opciones, total, azar) {
  let x = azar() * total;
  for (const o of opciones) {
    x -= o.peso;
    if (x < 0) return o;
  }
  return opciones[opciones.length - 1];
}

export function crearMotorV1(parametros) {
  const errores = validarParametros(parametros);
  if (errores.length) throw new Error(errores[0]);
  const tablas = new Map();

  const diferencia = (a, b, campo = 'neutral') =>
    a.nota - b.nota + (campo === 'a' ? parametros.ventajaCampo : campo === 'b' ? -parametros.ventajaCampo : 0);

  // Marcadores posibles para cada resultado, con su peso.
  function tablaMarcadores(d) {
    if (tablas.has(d)) return tablas.get(d);
    const m = parametros.marcador;
    const mitad = m.golesMedios / 2;
    const golesA = poisson(Math.max(m.golesMinimos, mitad * Math.exp(m.sesgo * d)), m.maximoGoles);
    const golesB = poisson(Math.max(m.golesMinimos, mitad * Math.exp(-m.sesgo * d)), m.maximoGoles);
    const tabla = { a: [], empate: [], b: [] };
    golesA.forEach((pa, a) => golesB.forEach((pb, b) => {
      tabla[a > b ? 'a' : a < b ? 'b' : 'empate'].push({ a, b, peso: pa * pb });
    }));
    for (const lista of Object.values(tabla)) lista.total = lista.reduce((s, o) => s + o.peso, 0);
    if (tablas.size > 5000) tablas.clear(); // caben todas las parejas de una liguilla de 64 equipos
    tablas.set(d, tabla);
    return tabla;
  }

  function ganadorConVentaja(d, peso, azar) {
    return azar() < 0.5 + (esperado(d, parametros.resultado) - 0.5) * peso ? 'a' : 'b';
  }

  function jugarProrroga(d, azar) {
    const p = parametros.prorroga;
    if (azar() >= p.probDecidida) {
      const goles = azar() < 0.2 ? 1 : 0; // alguna prórroga acaba 1-1
      return { a: goles, b: goles, ganador: null };
    }
    const ganador = ganadorConVentaja(d, p.pesoCalidad, azar);
    const extra = azar() < p.probSegundoGol;
    const recibe = extra && azar() < 0.4 ? 1 : 0; // 2-0 o 2-1
    const marca = extra ? 2 : 1;
    return ganador === 'a' ? { a: marca, b: recibe, ganador } : { a: recibe, b: marca, ganador };
  }

  // Una tanda lanzamiento a lanzamiento, que se corta cuando ya está decidida.
  function tanda(azar) {
    const { acierto, rondas } = parametros.penaltis;
    const goles = [0, 0];
    const lanzados = [0, 0];
    const primero = azar() < 0.5 ? 0 : 1;
    for (let i = 0; ; i++) {
      const turno = (i + primero) % 2;
      lanzados[turno]++;
      if (azar() < acierto) goles[turno]++;
      const muerteSubita = Math.min(...lanzados) >= rondas;
      if (muerteSubita) {
        if (lanzados[0] === lanzados[1] && goles[0] !== goles[1]) break;
      } else {
        const quedan = lanzados.map((n) => Math.max(0, rondas - n));
        if (goles[0] > goles[1] + quedan[1] || goles[1] > goles[0] + quedan[0]) break;
      }
    }
    return { a: goles[0], b: goles[1] };
  }

  function jugarPenaltis(d, azar) {
    const ganador = ganadorConVentaja(d, parametros.penaltis.pesoCalidad, azar);
    let t = tanda(azar);
    // Las tandas son simétricas: si ganó el otro, se intercambia el marcador.
    if ((t.a > t.b ? 'a' : 'b') !== ganador) t = { a: t.b, b: t.a };
    return { ...t, ganador };
  }

  // Desempate para eliminatorias. También servirá para eliminatorias a doble partido.
  function desempatar(a, b, { azar, campo }) {
    const d = diferencia(a, b, campo);
    const prorroga = jugarProrroga(d, azar);
    const penaltis = prorroga.ganador ? null : jugarPenaltis(d, azar);
    return { prorroga, penaltis, ganador: prorroga.ganador ?? penaltis.ganador };
  }

  return {
    id: 'v1',
    nombre: 'Motor v1 (nota media)',

    probabilidades(a, b, { campo } = {}) {
      return formula(diferencia(a, b, campo), parametros.resultado);
    },

    jugar(a, b, { azar, campo = 'neutral', eliminatoria = false }) {
      const d = diferencia(a, b, campo);
      const p = formula(d, parametros.resultado);
      const x = azar();
      const resultado = x < p.a ? 'a' : x < p.a + p.empate ? 'empate' : 'b';
      const lista = tablaMarcadores(d)[resultado];
      const { a: golesA, b: golesB } = elegir(lista, lista.total, azar);
      const partido = { resultado, golesA, golesB, prorroga: null, penaltis: null, ganador: resultado === 'empate' ? null : resultado };
      return eliminatoria && resultado === 'empate'
        ? { ...partido, ...desempatar(a, b, { azar, campo }) }
        : partido;
    },

    desempatar,
  };
}

