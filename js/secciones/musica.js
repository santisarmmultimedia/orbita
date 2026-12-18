/* Órbita · secciones/musica.js
   Sección Música. Por ahora muestra un aviso; se construye en la Fase 3 del plan. */

window.Orbita = window.Orbita || {};
Orbita.secciones = Orbita.secciones || {};

Orbita.secciones.musica = {
  nombre: 'Música',
  titulo: 'Música',
  color: 'musica',
  dibujar() {
    return `
      <section class="tarjeta tarjeta--musica">
        <span class="etiqueta">Próximamente</span>
        <span class="titulo-tarjeta">Música</span>
        <span>Aquí verás tu música de Spotify y el Wrapped vivo.</span>
      </section>
      <p class="nota">Esta sección se construye en la Fase 3.</p>`;
  }
};
