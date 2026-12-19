/* Órbita · bienvenida.js
   La primera vez que abres la app (sin datos): tu nombre y atajos para empezar.
   Sale una sola vez. Si la cierras, no vuelve a salir. */

window.Orbita = window.Orbita || {};

Orbita.bienvenida = {
  // Solo si nunca se vio y la app está vacía
  mostrarSiHaceFalta() {
    if (Orbita.datos.leer('bienvenida', false) || (Orbita.inicio && Orbita.inicio.visible())) return;
    const A = Orbita.almacen;
    const vacia = !['ingresos', 'gastos', 'clases', 'eventos', 'tareas', 'pagos', 'recuerdos'].some((c) => A.todos(c).length);
    if (!vacia || document.getElementById('fondo-hoja')) return;
    this.mostrar();
  },

  mostrar() {
    Orbita.datos.guardar('bienvenida', true);
    const nombre = Orbita.ajustes.valores.nombre || '';
    Orbita.app.abrirHoja('¡Bienvenido a Órbita!', () => `
      <p style="margin: 0">Tu horario, tu dinero y tus recuerdos en un solo lugar. Empecemos con lo básico:</p>
      <label class="campo"><span class="campo__texto">¿Cómo te llamo?</span>
        <input class="entrada" id="bienvenida-nombre" autocomplete="given-name" maxlength="30" value="${Orbita.esc(nombre)}"></label>
      <div class="bienvenida">
        <button class="bienvenida__paso" type="button" data-paso="dinero"><span class="bienvenida__icono">${Orbita.icono('cartera')}</span><span><strong>Anotar el dinero que tengo</strong><small>La app lo reparte en bolsillos</small></span></button>
        <button class="bienvenida__paso" type="button" data-paso="clase"><span class="bienvenida__icono">${Orbita.icono('clase')}</span><span><strong>Agregar mis clases</strong><small>Para ver lo que sigue y tus horas libres</small></span></button>
        <button class="bienvenida__paso" type="button" data-paso="pago"><span class="bienvenida__icono">${Orbita.icono('reloj')}</span><span><strong>Anotar una deuda o pago</strong><small>Te ayuda a apartar a tiempo</small></span></button>
      </div>
      <p class="nota" style="margin: 0">Consejo: mantén presionado cualquier bloque para acomodarlo a tu gusto, como en el iPhone.</p>
      <button class="boton boton--principal" type="button" data-paso="listo">Empezar</button>`,
    (hoja) => {
      hoja.querySelectorAll('[data-paso]').forEach((b) => b.addEventListener('click', () => {
        const n = hoja.querySelector('#bienvenida-nombre').value.trim();
        if (n !== nombre) { Orbita.ajustes.cambiar('nombre', n); Orbita.app.dibujar(); }
        Orbita.app.cerrarHoja();
        const paso = b.dataset.paso;
        if (paso === 'dinero') { Orbita.app.irA('finanzas'); Orbita.finanzas.llegoDinero({ yaTenia: true }); }
        else if (paso === 'clase') { Orbita.app.irA('agenda'); Orbita.formularios.abrir('clase'); }
        else if (paso === 'pago') { Orbita.app.irA('finanzas'); Orbita.formularios.abrir('pago'); }
      }));
    });
  }
};
