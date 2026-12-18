/* Órbita · app.js
   Arranque de la app: dibuja la sección actual, la barra de abajo y la ventana de Ajustes. */

window.Orbita = window.Orbita || {};

Orbita.app = {
  ORDEN: [
    { id: 'miDia',     punto: 'var(--acento)' },
    { id: 'agenda',    punto: 'var(--agenda)' },
    { id: 'finanzas',  punto: 'var(--finanzas)' },
    { id: 'musica',    punto: 'var(--musica)' },
    { id: 'recuerdos', punto: 'var(--recuerdos)' }
  ],
  actual: 'miDia',

  iniciar() {
    Orbita.ajustes.cargar();
    this.actual = Orbita.datos.leer('seccion', 'miDia');
    if (!Orbita.secciones[this.actual]) this.actual = 'miDia';
    this.dibujar();
    this.registrarServiceWorker();
  },

  fechaDeHoy() {
    const texto = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  },

  dibujar() {
    const seccion = Orbita.secciones[this.actual];
    document.getElementById('app').innerHTML = `
      <header class="encabezado">
        <div>
          <div class="fecha">${this.fechaDeHoy()}</div>
          <h1 class="titulo-pantalla">${seccion.titulo}</h1>
        </div>
        <button class="boton boton--redondo boton--principal" type="button" id="abrir-ajustes" aria-label="Abrir ajustes">${Orbita.esc((Orbita.ajustes.valores.nombre || 'S').charAt(0).toUpperCase())}</button>
      </header>
      ${seccion.dibujar()}`;
    document.getElementById('abrir-ajustes').addEventListener('click', () => this.abrirAjustes());
    if (seccion.montar) seccion.montar(); // la sección conecta sus bloques
    this.dibujarBarra();
  },

  dibujarBarra() {
    const barra = document.getElementById('barra');
    barra.innerHTML = this.ORDEN.map(({ id, punto }) => {
      const activa = id === this.actual;
      return `<button type="button" data-seccion="${id}" ${activa ? 'aria-current="page"' : ''}>
        <span class="punto" style="background: ${activa ? punto : 'transparent'}"></span>${Orbita.secciones[id].nombre}
      </button>`;
    }).join('');
    barra.querySelectorAll('button').forEach((boton) => {
      boton.addEventListener('click', () => this.irA(boton.dataset.seccion));
    });
  },

  irA(id) {
    this.actual = id;
    Orbita.datos.guardar('seccion', id);
    this.dibujar();
    window.scrollTo(0, 0);
  },

  /* ---------- Ventanas que suben (hojas) ---------- */
  // titulo: texto; contenido: función que devuelve el HTML; alAbrir(hoja): conecta los botones
  abrirHoja(titulo, contenido, alAbrir) {
    this.ultimoFoco = document.activeElement;
    document.getElementById('ventanas').innerHTML = `
      <div class="fondo-hoja" id="fondo-hoja">
        <section class="hoja" role="dialog" aria-modal="true" aria-labelledby="titulo-hoja">
          <div class="hoja__titulo">
            <h2 id="titulo-hoja">${titulo}</h2>
            <button class="boton boton--redondo" type="button" id="cerrar-hoja" aria-label="Cerrar">✕</button>
          </div>
          <div class="hoja__contenido" id="contenido-hoja">${contenido()}</div>
        </section>
      </div>`;
    document.getElementById('cerrar-hoja').addEventListener('click', () => this.cerrarHoja());
    document.getElementById('fondo-hoja').addEventListener('click', (evento) => {
      if (evento.target.id === 'fondo-hoja') this.cerrarHoja(); // tocar fuera cierra
    });
    if (alAbrir) alAbrir(document.getElementById('contenido-hoja'));
    document.getElementById('cerrar-hoja').focus();
  },

  cerrarHoja() {
    document.getElementById('ventanas').innerHTML = '';
    if (this.ultimoFoco && document.body.contains(this.ultimoFoco)) this.ultimoFoco.focus();
  },

  /* ---------- Ventana de Ajustes ---------- */
  abrirAjustes() {
    this.abrirHoja('Ajustes', () => '<div id="contenido-ajustes"></div>');
    this.dibujarAjustes();
  },

  // Ajustes por apartados: Perfil, Configuración, Datos y Sesión
  dibujarAjustes() {
    const a = Orbita.ajustes;
    const v = a.valores;
    const temas = [['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']];
    const A = Orbita.almacen;
    const movimientos = A.todos('ingresos').length + A.todos('gastos').length + A.todos('pagos').length + A.todos('metas').length;
    document.getElementById('contenido-ajustes').innerHTML = `
      <div class="ajustes">
        <section class="ajustes__apartado" aria-labelledby="ap-perfil">
          <h3 class="ajustes__titulo" id="ap-perfil">Perfil</h3>
          <div class="perfil">
            <span class="perfil__foto" aria-hidden="true">${Orbita.esc((v.nombre || 'S').charAt(0).toUpperCase())}</span>
            <label class="campo" style="flex: 1">
              <span class="campo__texto">Tu nombre</span>
              <input class="entrada" id="ajuste-nombre" autocomplete="given-name" value="${Orbita.esc(v.nombre)}" placeholder="¿Cómo te saludo?">
            </label>
          </div>
          <p class="nota ajustes__pronto">Foto, correo y copia en la nube llegan con el inicio de sesión.</p>
        </section>

        <section class="ajustes__apartado" aria-labelledby="ap-config">
          <h3 class="ajustes__titulo" id="ap-config">Configuración</h3>
          <span class="etiqueta">Tema</span>
          <div class="opciones">
            ${temas.map(([id, nombre]) => `<button class="opcion" type="button" data-tema="${id}" aria-pressed="${v.tema === id}">${nombre}</button>`).join('')}
          </div>
          <span class="etiqueta">Colores</span>
          <div class="opciones" style="grid-template-columns: repeat(2, minmax(0, 1fr))">
            ${a.PALETAS.map((p) => `<button class="opcion" type="button" data-paleta="${p.id}" aria-pressed="${v.paleta === p.id}">
                <span class="puntos">${p.colores.map((c) => `<span style="background: ${c}"></span>`).join('')}</span>${p.nombre}
              </button>`).join('')}
          </div>
          <span class="etiqueta">Tamaño de letra</span>
          <div class="opciones">
            ${a.TAMANOS.map((t) => `<button class="opcion" type="button" data-tamano="${t.id}" aria-pressed="${v.tamano === t.id}">
                <span style="font-size: ${16 + t.id * 4}px; font-weight: 800">Aa</span>${t.nombre}
              </button>`).join('')}
          </div>
          <span class="etiqueta">Accesibilidad</span>
          <div class="fila">
            <div class="fila__texto"><strong>Alto contraste</strong><span class="nota">Textos y bordes más marcados</span></div>
            <button class="interruptor" type="button" role="switch" data-ajuste="contraste" aria-checked="${v.contraste}" aria-label="Alto contraste"></button>
          </div>
          <div class="fila">
            <div class="fila__texto"><strong>Reducir animaciones</strong><span class="nota">Si tu celular ya lo tiene activado, se respeta</span></div>
            <button class="interruptor" type="button" role="switch" data-ajuste="reducir" aria-checked="${v.reducir}" aria-label="Reducir animaciones"></button>
          </div>
          <button class="boton" type="button" id="restablecer">Restablecer apariencia</button>
        </section>

        <section class="ajustes__apartado" aria-labelledby="ap-datos">
          <h3 class="ajustes__titulo" id="ap-datos">Datos</h3>
          <div class="fila__texto"><strong>Empezar Finanzas de cero</strong>
            <span class="nota">Borra dinero, bolsillos, gastos, ingresos, pagos, deudas y metas${movimientos ? ` (${movimientos} registros)` : ''}. No toca tu Agenda, tus tareas ni tus Recuerdos.</span></div>
          <button class="boton boton--peligro" type="button" id="reiniciar-finanzas" ${movimientos || A.totalCuentas() ? '' : 'disabled'}>Empezar Finanzas de cero</button>
        </section>

        <section class="ajustes__apartado" aria-labelledby="ap-sesion">
          <h3 class="ajustes__titulo" id="ap-sesion">Sesión</h3>
          <button class="boton" type="button" disabled>Cerrar sesión</button>
          <p class="nota ajustes__pronto">Llega con el inicio de sesión. Por ahora todo se guarda solo en este celular.</p>
        </section>
      </div>`;

    const zona = document.getElementById('contenido-ajustes');
    document.getElementById('ajuste-nombre').addEventListener('change', (e) => {
      Orbita.ajustes.cambiar('nombre', e.target.value.trim());
      this.dibujar(); // el saludo de arriba cambia
      zona.querySelector('.perfil__foto').textContent = (e.target.value.trim() || 'S').charAt(0).toUpperCase();
    });
    zona.querySelectorAll('[data-tema]').forEach((b) => b.addEventListener('click', () => this.cambiarAjuste('tema', b.dataset.tema)));
    zona.querySelectorAll('[data-paleta]').forEach((b) => b.addEventListener('click', () => this.cambiarAjuste('paleta', b.dataset.paleta)));
    zona.querySelectorAll('[data-tamano]').forEach((b) => b.addEventListener('click', () => this.cambiarAjuste('tamano', Number(b.dataset.tamano))));
    zona.querySelectorAll('[data-ajuste]').forEach((b) => b.addEventListener('click', () => this.cambiarAjuste(b.dataset.ajuste, !v[b.dataset.ajuste])));
    document.getElementById('restablecer').addEventListener('click', () => {
      if (window.confirm('¿Volver el tema, los colores y la letra a como venían?')) {
        const nombre = Orbita.ajustes.valores.nombre; // el nombre no se borra
        Orbita.ajustes.restablecer();
        Orbita.ajustes.cambiar('nombre', nombre);
        this.dibujarAjustes();
      }
    });
    // Borrar Finanzas: hay que tocar dos veces
    const reiniciar = document.getElementById('reiniciar-finanzas');
    reiniciar.addEventListener('click', () => {
      if (!reiniciar.dataset.seguro) {
        reiniciar.dataset.seguro = '1';
        reiniciar.textContent = 'Toca otra vez para borrar todo lo de Finanzas';
        return;
      }
      Orbita.almacen.reiniciarFinanzas();
      this.dibujar();
      this.dibujarAjustes();
      this.avisar('Finanzas quedó en cero');
    });
  },

  // Mensaje corto abajo de la pantalla que se va solo
  // accion (opcional): { texto: 'Deshacer', alTocar() {...} }
  avisar(texto, accion) {
    const viejo = document.getElementById('aviso-app');
    if (viejo) viejo.remove();
    const aviso = document.createElement('div');
    aviso.className = 'aviso' + (accion ? ' aviso--accion' : '');
    aviso.id = 'aviso-app';
    aviso.setAttribute('role', 'status');
    const span = document.createElement('span');
    span.textContent = texto;
    aviso.appendChild(span);
    if (accion) {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.textContent = accion.texto;
      boton.addEventListener('click', () => { aviso.remove(); accion.alTocar(); });
      aviso.appendChild(boton);
    }
    document.body.appendChild(aviso);
    setTimeout(() => aviso.remove(), Math.max(accion ? 7000 : 4000, texto.length * 70)); // más tiempo si el texto es largo
  },

  cambiarAjuste(clave, valor) {
    Orbita.ajustes.cambiar(clave, valor);
    this.dibujarAjustes();
  },

  /* ---------- Para que funcione sin internet ---------- */
  registrarServiceWorker() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('service-worker.js').catch((error) => console.warn('Service worker:', error));
    }
  }
};

document.addEventListener('DOMContentLoaded', () => Orbita.app.iniciar());
