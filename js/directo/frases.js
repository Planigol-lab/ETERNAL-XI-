// Frases de la narración. {j} quien actúa, {c} un compañero, {p} portero rival, {d} defensa rival, {e} equipo, {r} equipo rival.
export const FRASES = {
  aviso: [
    'Atención, que llega {e}…', 'Balón al área de {r}…', 'Sale rápido {e} a la contra…', '{c} levanta la cabeza y busca el pase…', 'Peligro cerca del área de {r}…',
    '{e} acelera por la banda…', 'Se abre un hueco en la defensa de {r}…', '{c} conduce y se va de su marca…', 'Gran pase entre líneas de {c}…', 'Balón al espacio, puede ser peligroso…',
    '{c} recibe entre líneas y se gira…', 'Pared en la frontal, qué bien juega {e}…', 'Centro medido de {c}…', '{e} roba arriba y sale con ventaja…',
  ],
  gol: [
    '{j} define con calma ante {p}.', '{j} la pone junto al palo, imposible para {p}.', '{j} remata de primeras y la manda a la red.', 'Disparo seco de {j} desde la frontal.',
    'Pase de {c} y {j} no perdona.', 'Centro de {c} y {j} se adelanta a todos.', '{j} aparece en el segundo palo y empuja el balón.', '{j} se va de {d} y bate a {p}.',
    'Cabezazo de {j} a la escuadra.', 'Gran jugada con {c} que termina {j}.', '{j} caza el rechace y marca.', '{j} pica el balón por encima de {p}. ¡Qué clase!',
    '{j} la clava arriba, lejos de {p}.', '{j} gana la espalda a {d} y marca.', 'Contra de libro de {e} y {j} la acaba.', '{p} llega a tocarla, pero el tiro de {j} acaba dentro.',
    '¡De chilena! {j} firma un golazo.', '{j} engancha una volea y la manda a la red.', 'Zapatazo de {j} desde fuera del área. ¡Qué gol!', '{j} ve adelantado a {p} y marca de vaselina.',
  ],
  parada: [
    'Tira {j} y responde {p} con una gran parada.', '¡Paradón de {p} al disparo de {j}!', '{j} busca el palo largo y {p} llega con la punta de los dedos.', 'Cabezazo de {j}, seguro {p}.',
    '{j} prueba desde lejos y {p} la atrapa.', 'Mano a mano de {j} con {p}, y gana el portero.', '{p} saca abajo el tiro de {j}.', 'Remate de {j} a las manos de {p}.',
    'Combina con {c}, tira {j} y {p} la envía a un lado.', '{j} sorprende con un tiro raso, atento {p}.', '{p} aguanta de pie y le quita el gol a {j}.', 'Volea de {j} y buenos reflejos de {p}.',
  ],
  fuera: [
    '{j} tira fuera por poco.', 'Disparo de {j} que se va alto.', 'La tuvo {j}, pero su remate sale desviado.', 'Cabezazo de {j} rozando el palo.', '{j} se precipita y la manda a la grada.',
    'Se anima {j} desde fuera del área: fuera.', 'Buen centro de {c}, pero {j} no la coge bien.', '{j} cruza demasiado el tiro.', 'Remate de {j} al lateral de la red. Algunos ya cantaban el gol.',
    '{j} se queda sin ángulo y la echa fuera.', 'Qué cerca {j}. El balón sale lamiendo el poste.', 'Volea de {j} muy por encima.',
  ],
  poste: ['¡Al palo! El tiro de {j} se estrella en la madera.', '¡Larguero de {j}! {p} ya estaba batido.', '¡Poste! {j} se lleva las manos a la cabeza.', 'La madera salva a {r} tras el disparo de {j}.'],
  bloqueo: [
    'Tira {j}, pero se cruza {d}.', '{d} se lanza al suelo y tapa el disparo de {j}.', 'El remate de {j} pega en {d}.', '{d} llega justo a tiempo ante {j}.', 'Bosque de piernas: {d} frena a {j}.',
    '{j} arma la pierna y {d} se la quita.', 'Bien colocado {d}, que bloquea a {j}.', '{d} saca el tiro de {j} casi en la línea.',
  ],
  corner: [
    'Córner para {e}.', '{d} despeja a córner.', 'Saque de esquina para {e}. Lo prepara {c}.', 'Centro de {c} y {d} la manda a córner.', 'Córner de {e} que despeja la defensa.', '{e} fuerza un córner.',
    'Córner cerrado de {c}, y sale {p} con los puños.', 'Insiste {e}: otro balón que acaba en la esquina.',
  ],
  falta: [
    'Falta de {d} a {j}.', '{d} frena a {j} en el medio.', 'Falta para {e}. El balón es de {c}.', 'Choque entre {d} y {j}: el árbitro pita falta.', '{j} se iba y {d} lo para con falta.',
    'Falta lejana a favor de {e}.', '{j} protege bien el balón y saca la falta.', 'Corta el juego {d} con una falta.',
  ],
  fuerajuego: [
    'Fuera de juego de {j}.', '{j} se escapa, pero estaba adelantado. Fuera de juego.', 'Pase de {c} y levanta la bandera el asistente: fuera de juego de {j}.', 'La defensa de {r} da un paso adelante y deja a {j} en fuera de juego.',
    'Buscaba la espalda {j}. Fuera de juego claro.',
  ],
  amarilla: ['Amarilla para {d}.', '{d} ve la tarjeta amarilla.', 'El árbitro le saca la amarilla a {d}.', 'Le cuesta la amarilla a {d}.'],
  robo: [
    '{j} roba y calma el partido.', 'Buen corte de {j}.', '{j} lee el pase y se queda el balón.', 'Presión alta de {e}, que recupera.', '{j} gana el duelo en el medio.', 'Error en la salida de {r} que {e} no aprovecha.',
    '{j} se anticipa y corta la jugada.', 'Balón dividido que se lleva {j}.',
  ],
  dominio: [
    '{e} mueve el balón de lado a lado.', '{e} tiene la pelota y {r} espera atrás.', 'Larga posesión de {e}.', '{j} pide calma y ordena a los suyos.', '{e} no encuentra huecos.', 'Partido trabado en el centro del campo.',
    '{j} toca con {c}, buscando la entrada.', '{e} da un paso adelante.', 'Aprieta {e} en este tramo.', '{r} se cierra bien y {e} vuelve a empezar.',
  ],
  penaltiGol: ['{j} engaña a {p}. Dentro.', '{j}, ajustado al palo. ¡Gol!', 'Tira {j} al centro y marca.', '{p} adivina el lado, pero el tiro de {j} entra.', '{j} la coloca arriba. Imparable.', 'Seguro {j}. Gol.'],
  penaltiFallo: ['¡Para {p}! Falla {j}.', '{j} la manda fuera.', '¡Al larguero! No marca {j}.', '{p} vuela y detiene el tiro de {j}.', '{j} resbala al golpear y la echa arriba.'],
};
