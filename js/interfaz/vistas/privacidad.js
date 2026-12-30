// Qué se guarda y dónde. Si cambia lo que hace el servidor (servidor/), hay que cambiar esta página.
export function privacidad(raiz) {
  raiz.innerHTML = `<a class="volver" href="#/ajustes">‹ Ajustes</a><h1>Privacidad</h1>
    <section class="panel"><h2>Sin cuenta</h2><p>Todo se guarda solo en tu dispositivo: equipos, imágenes, torneos, apuestas, rachas y cartas. No hay publicidad ni programas que te sigan.</p></section>
    <section class="panel"><h2>Con cuenta de Rachas online</h2><p>En nuestro servidor se guarda:</p>
      <ul><li>Tu apodo.</li><li>Tus rachas, tus cartas y el nivel al que has llegado.</li><li>La fecha en que creaste la cuenta y la de tu último cambio.</li><li>Una huella de tu código. El código entero solo lo tienes tú.</li></ul>
      <p>No pedimos nombre, correo, teléfono ni edad. En el ranking, cualquiera ve tu apodo, tu nivel, las veces que has llegado y el equipo con el que lo hiciste.</p>
      <p>Para evitar que alguien cree miles de cuentas, se guarda durante un día una huella de tu conexión a internet, no la dirección.</p></section>
    <section class="panel"><h2>Quién lo guarda</h2><p>La web está en GitHub Pages y el servidor en Supabase. Como cualquier empresa de internet, pueden anotar la dirección desde la que te conectas, por seguridad.</p></section>
    <section class="panel"><h2>Borrarlo todo</h2><p>En <a href="#/cuenta">tu cuenta</a>, el botón «Borrar mi cuenta» quita tus datos del servidor al momento y para siempre. Lo de tu dispositivo se borra en <a href="#/ajustes">Ajustes</a>.</p></section>`;
}
