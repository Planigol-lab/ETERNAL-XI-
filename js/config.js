// ÚNICO archivo de configuración: todos los parámetros ajustables están aquí.
// Los de "motor.resultado" también se pueden cambiar desde Ajustes en la app.
export const CONFIG = {
  app: { nombre: 'Eternal XI', version: '0.54.1' },
  // Contra las trampas en Rachas (js/guardado/copias.js y js/reloj.js). memoria: progresos anteriores que recuerda el dispositivo;
  // tolerancia: minutos que puede ir mal el reloj del dispositivo sin corregirlo.
  copias: { memoria: 20, tolerancia: 15 },

  // Portada: milisegundos que sale cada jugador y píxeles que hay que deslizar para cambiarlo.
  portada: { turno: 5000, deslizar: 40 },

  notas: {
    minima: 1,
    maxima: 10,
    decimales: 3,
    // Peso de cada criterio. Deben sumar 1.
    pesos: { rendimiento: 0.40, importancia: 0.25, comparacion: 0.20, titulos: 0.15 },
  },

  equipos: { titulares: 11, minimoSuplentes: 5, primerAnio: 2000, primerAnioSelecciones: 1930 },

  motor: {
    activo: 'v1',
    // Fórmula de probabilidades 1X2.
    resultado: {
      escala: 3,        // cuanto mayor, menos pesa la diferencia de nota
      empateBase: 0.27, // probabilidad de empate entre equipos iguales
      empateAncho: 2,   // cuanto mayor, más empates entre equipos distintos
    },
    ventajaCampo: 0.35, // puntos de nota que suma jugar en casa
    marcador: {
      golesMedios: 2.7,  // goles por partido entre equipos iguales
      sesgo: 0.22,       // cuánto desplaza los goles la diferencia de nota
      golesMinimos: 0.3, // media mínima de goles de un equipo
      maximoGoles: 9,
    },
    prorroga: {
      probDecidida: 0.45, // prórrogas que no llegan a penaltis
      pesoCalidad: 0.6,   // 0 = moneda al aire, 1 = toda la ventaja del mejor
      probSegundoGol: 0.25,
    },
    goleadores: {
      // Facilidad para marcar según el puesto. 0 = nunca marca.
      pesoPosicion: { POR: 0, DFC: 0.9, LD: 0.8, LI: 0.8, MCD: 1.2, MC: 2.5, MD: 4, MI: 4, MCO: 5, ED: 7.5, EI: 7.5, DC: 10 },
      pesoNota: 0.35, // cuánto ayuda a marcar tener mejor nota
    },
    penaltis: { acierto: 0.76, pesoCalidad: 0.3, rondas: 5 },
  },

  caraACara: { simulaciones: [100, 1000, 10000], simulacionesPorDefecto: 1000, historialMaximo: 20, maximosGoleadores: 6 },

  // Salón de la fama. Puntos Eternal: con qué empieza cada equipo según su nota y cuánto se juega en cada partido.
  // minimoRecords: partidos que tiene que haber para avisar de un récord (si no, al principio lo sería todo).
  ranking: { puntosBase: 1000, notaBase: 8.5, puntosPorNota: 133, reparto: 40, minimoPartidos: 5, primeros: 20, minimoRecords: 10, rivalidades: 5, enfrentamientos: 10 },

  // Partido en directo: 90 minutos y el descanso duran 3 minutos en total (lo pidió el usuario). La narración no influye en el resultado.
  directo: {
    segundosPorMinuto: 1.94,
    descanso: 5,          // segundos
    ambiente: { amarilla: 0.4, fuerajuego: 0.45 }, // parte de las faltas con amarilla, y del juego sin remate que acaba en fuera de juego; no cuentan para nada
    penalti: 3.5,         // segundos entre lanzamientos
    velocidades: [1, 2],
    ritmo: 0.36,          // probabilidad de que se cuente algo en un minuto sin goles
    probAviso: 0.55,      // jugadas de ataque que se anuncian antes de saber cómo acaban
    pesoNota: 0.5,        // cuánto domina el equipo con mejor nota
    posesionMaxima: 40,
    jugadas: { parada: 5, fuera: 6, poste: 0.5, bloqueo: 3.5, corner: 4, falta: 4, robo: 3, dominio: 3 },
    // Campo 2D: solo dibujo, en metros y segundos.
    campo: { separacion: 5, separacionPenaltis: 3.6, velocidadPase: 34, turno: 3.4, suavizado: 3, festejo: 2.6, presion: 1.3, cruce: 4.4, zoomPenaltis: 1.9, prisa: 0.75 }, // prisa: cuánto se acortan córners, faltas y celebraciones; presion: cuánto antes sale quien va a robar; cruce: lo que tarda el cambio de campo
    // Visor 3D: solo dibujo. escala: tamaño de los muñecos; altura y lejos: dónde está la cámara; ancho: metros de campo a la vista.
    campo3d: { escala: 1.5, altura: 20, lejos: 32, suavidad: 1.5, abre: 8, pixelesPorMetro: 14, anchoMinimo: 27, anchoMaximo: 58, baja: 0.3, anchoPenaltis: 27,
      hierba: { alto: 0.13, pasos: 7 }, // relieve del césped (cesped3d.js): metros de alto de las briznas y pasos de la mirada entre ellas
      color: { juego: 0.55, cine: 1, bordes: 0.5 }, // tono de color: cuánto se nota con la cámara de televisión y en las demás tomas, y cuánto se oscurecen los bordes en estas
      haces: { juego: 0.3, cerca: 0.85, cine: 1, penumbra: 0.55 }, // penumbra: cuánto se oscurece la grada con ellos; el resto, cuánto se ven los haces: con la cámara de televisión, en repeticiones y celebraciones, y en la salida y las vistas aéreas
      ambiente: { hora: { dia: 30, atardecer: 25, noche: 45 }, tiempo: { claro: 68, lluvia: 20, nieve: 12 } } }, // cada cuánto sale cada uno, en peso
    // Resumen que enseña el 3D, en segundos. jugada*: lo que dura hasta el remate; porToque: cada control y pase; vuelo: lo que tarda el tiro en llegar (vuelos: los que tardan otra cosa); faltaMaxima: lo que dura como mucho una falta directa hasta el tiro; ritmo: cuánto se acelera la jugada (1 = velocidad real).
    esperaCeremonia: 1600, // milisegundos entre el final del partido y la ceremonia de la copa
    resumen: { salida: 5.2, carta: 1.8, cartaLarga: 2.2, corte: 0.7, fundido: 0.25, ritmo: 1.3, jugadaNormal: 4.8, jugadaMinima: 3.6, jugadaMaxima: 7, porToque: 1.65, vuelo: 0.48, vuelos: { vaselina: 0.78, lejos: 0.6, falta: 0.62 }, faltaMaxima: 4.2, festejo: 2.8, velocidadMaxima: 7.8,
      // Repetición del gol: segundos antes y después del remate y a qué velocidad; cercaTras: cuándo entra el plano de la celebración.
      repite: { antes: 0.7, despues: 0.55, ritmo: 0.85, lento: 0.45 }, cercaTras: 1.3, velo: 0.5 },
    // Puntos para elegir al jugador del partido.
    figura: { gol: 3, asistencia: 1.5, parada: 0.6, ganar: 1.5, nota: 0.3, aCeroPortero: 1.5, aCeroDefensa: 0.8 },
    vibracion: { gol: [220, 90, 220, 90, 420], penalti: [160] }, // milisegundos; solo Android
  },

  // Monedas ficticias: ni dinero real, ni pagos, ni premios.
  apuestas: {
    saldoInicial: 1000,
    margen: 0.05,        // valor inicial; se cambia desde la pantalla de Apuestas
    margenMaximo: 0.5,
    cuotaMinima: 1.01,
    simulaciones: 10000, // torneos simulados para calcular las cuotas
    simulacionesMinimas: 1000,
    maximoPartidos: 5e6, // en torneos enormes se simulan menos torneos para no pasar de estos partidos
    importesRapidos: [10, 50, 100],
  },

  // Reto del día. Si se cambia algo de aquí, del motor o de las notas, cambian los partidos de los días siguientes para todos.
  reto: {
    zona: 'Europe/Madrid', // el reto cambia a medianoche en España, a la vez en todo el mundo
    diferencia: 0.45,      // nota que se llevan como mucho los dos equipos
    descanso: 6,           // días que un equipo tarda como mínimo en poder repetir
    bloque: 28,            // los días se reparten en bloques, para no repetir equipo dentro de cada uno
    golesMaximos: 9,
    ultimos: 10,           // retos que se enseñan en la lista
  },

  // Modo Rachas. Los rivales de cada nivel están en js/rachas/niveles.js.
  rachas: { mejores: 10 }, // equipos que salen en la lista de mejores rachas

  // Rachas online: cuentas y ranking mundial (js/online/ en la app y servidor/ en el servidor).
  online: {
    url: 'https://rtftonlsggasdrkmybsf.supabase.co/functions/v1/rachas', // dirección del servidor; vacía, la app funciona como si el online no existiera
    espera: 15000,         // milisegundos que se espera su respuesta
    refresco: 60000,       // milisegundos hasta volver a preguntar por la cuenta o el ranking
    apodo: { minimo: 3, maximo: 16 },
    ranking: 100,          // puestos que se enseñan
    // Límites del servidor, para que nadie juegue con un programa: milisegundos entre partidos, partidos al día,
    // cuentas nuevas al día desde una misma conexión y días que se puede tardar en cobrar un reto.
    entrePartidos: 1000, partidosDia: 500, cuentasDia: 20, diasReto: 7,
  },

  // Cartas de Rachas (porcentajes y premios decididos por el usuario).
  cartas: {
    usos: 5, // partidos que dura cada una
    rarezas: { // de menos a más
      bronce: { nombre: 'Bronce', mejora: 0.04 },
      plata: { nombre: 'Plata', mejora: 0.06 },
      oro: { nombre: 'Oro', mejora: 0.08 },
      diamante: { nombre: 'Diamante', mejora: 0.12 },
    },
    // Reto del día: solo se da el mejor. "goleador" exige acertar también quién gana.
    reto: { jugar: 'bronce', signo: 'plata', goleador: 'oro', exacto: 'diamante' },
    // Premios por usar la app. Los de cara a cara y torneo, como mucho una vez al día (el de España, como el reto); los de
    // los niveles de Rachas, cada vez que se llega (lo pidió el usuario).
    cara: { partidos: 3, rareza: 'bronce' },
    torneo: { equipos: 8, rareza: 'plata' },
    regalo: { bronce: 2, plata: 2, oro: 2, diamante: 2 }, // stock inicial, una sola vez por usuario
    // Animación al ganarlas, en milisegundos. espera: lo que se deja ver el resultado antes; monton, reparto y vuelo: el mazo,
    // el hueco entre carta y carta y lo que tarda cada una en llegar a su sitio; salto: lo que tarda una buena en ir al centro,
    // donde mide "grande" píxeles. En cada rareza: carga (se llena de luz antes de girar; con ella, siempre va al centro), gira,
    // pausa tras girar y cuántas chispas saltan. lluvia: las que caen al acabar, según la mejor carta.
    entrega: {
      espera: 1100, primera: 200, monton: 350, reparto: 90, vuelo: 420, salto: 360, cargaMinima: 450, grande: 230,
      efectos: {
        bronce: { gira: 550, pausa: 160, chispas: 26 },
        plata: { gira: 600, pausa: 200, chispas: 36 },
        oro: { carga: 650, gira: 850, pausa: 450, chispas: 60 },
        diamante: { carga: 1100, gira: 1150, pausa: 700, chispas: 110 },
      },
      lluvia: { bronce: 24, plata: 40, oro: 80, diamante: 110 },
    },
    // Premios de Rachas según el grupo del equipo elegido, del 1 (los mejores) al 10 (los más flojos): cuanto peor es el
    // equipo, mejor es el premio (lo pidió el usuario). Cada letra es una carta: B bronce, P plata, O oro, D diamante.
    // Se reparten las cuatro rarezas (también lo pidió): el diamante es escaso a propósito.
    niveles: { // al llegar a ese nivel
      3: ['B', 'P', 'BB', 'PB', 'PBB', 'PPB', 'OPB', 'OPBB', 'OPPB', 'OPPBB'],
      5: ['P', 'PB', 'OB', 'OBB', 'OPB', 'OPBB', 'OPPB', 'OOPB', 'OOPBB', 'DOPBB'],
      7: ['O', 'OB', 'OP', 'OPB', 'OOP', 'DOB', 'DOP', 'DOPB', 'DOPBB', 'DOOPB'],
      9: ['D', 'DB', 'DP', 'DO', 'DOP', 'DOPB', 'DOPBB', 'DOOPB', 'DOOPBB', 'DDOPPBB'],
    },
    cima: ['DOPB', 'DOPPB', 'DOPPBB', 'DOOPPB', 'DOOPPBB', 'DDOOPPB', 'DDOOPPBB', 'DDOOOPPBB', 'DDOOOPPPBBB', 'DDDOOOPPPBBB'], // al superar el último nivel
  },

  torneos: {
    minimoEquipos: 2,
    maximoEquipos: 64,
    maximosGoleadores: 20,
    maximosPorteros: 10,
    zamoraMinimo: 0.6, // parte de los partidos del equipo que más ha jugado que hace falta para optar al Zamora
    // Valores con los que empieza un torneo nuevo.
    porDefecto: {
      vueltasLiga: 1, vueltasCopa: 1, finalUnica: true, tercerPuesto: false, ventajaCampo: false, sorteo: 'azar',
      puntos: { victoria: 3, empate: 1, derrota: 0 },
      desempates: ['diferencia', 'goles', 'directo', 'victorias'],
      grupos: 2, clasificados: 2, terceros: 0,
    },
  },
};
