const pantalla = (titulo, texto) => (raiz) => {
  raiz.innerHTML = `<h1>${titulo}</h1><div class="vacio"><p>${texto}</p><a class="boton principal" href="#/cara-a-cara">Jugar un cara a cara</a></div>`;
};

export const torneos = pantalla('Torneos', 'Aquí crearás tus propias ligas, copas y torneos con grupos. Llegará en la fase 3.');
export const apuestas = pantalla('Apuestas', 'Aquí apostarás monedas ficticias, sin dinero real. Llegará en la fase 4.');
