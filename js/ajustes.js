/* Órbita · ajustes.js
   Tema (automático, claro, oscuro), paleta, tamaño de letra y accesibilidad.
   Los cambios se aplican al instante y se guardan en el celular. */

window.Orbita = window.Orbita || {};

Orbita.ajustes = {
  PALETAS: [
    { id: 'medianoche', nombre: 'Medianoche', colores: ['#5B8DEF', '#3CCFAE', '#9D8CF8', '#F2B655'] },
    { id: 'bosque',     nombre: 'Bosque',     colores: ['#8FD694', '#4ADE9B', '#F2C46D', '#E8956B'] },
    { id: 'coral',      nombre: 'Coral',      colores: ['#FF9F7A', '#F7C95C', '#FF7AA8', '#B48CFF'] },
    { id: 'lavanda',    nombre: 'Lavanda',    colores: ['#8FB3FF', '#7FE3C4', '#F59ECF', '#FFD08A'] },
    { id: 'mono',       nombre: 'Monocromo',  colores: ['#D4D4D8', '#A1A1AA', '#E4E4E7', '#8A8A93'] }
  ],
  TAMANOS: [
    { id: 0, nombre: 'Normal',     escala: 1 },
    { id: 1, nombre: 'Grande',     escala: 1.12 },
    { id: 2, nombre: 'Muy grande', escala: 1.25 }
  ],
  POR_DEFECTO: { nombre: 'Santi', tema: 'auto', paleta: 'medianoche', tamano: 0, contraste: false, reducir: false, ocultarMontos: false, avisosPagos: false },

  valores: null,

  cargar() {
    this.valores = Object.assign({}, this.POR_DEFECTO, Orbita.datos.leer('ajustes', {}));
    this.aplicar();
    // Si el tema es automático, seguir los cambios del celular
    const consulta = window.matchMedia('(prefers-color-scheme: dark)');
    consulta.addEventListener('change', () => { if (this.valores.tema === 'auto') this.aplicar(); });
  },

  cambiar(clave, valor) {
    this.valores[clave] = valor;
    Orbita.datos.guardar('ajustes', this.valores);
    this.aplicar();
  },

  restablecer() {
    this.valores = Object.assign({}, this.POR_DEFECTO);
    Orbita.datos.guardar('ajustes', this.valores);
    this.aplicar();
  },

  modoActual() {
    if (this.valores.tema === 'auto') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro';
    }
    return this.valores.tema;
  },

  aplicar() {
    const raiz = document.documentElement;
    const modo = this.modoActual();
    const tamano = this.TAMANOS[this.valores.tamano] || this.TAMANOS[0];
    raiz.dataset.paleta = this.valores.paleta;
    raiz.dataset.modo = modo;
    raiz.dataset.contraste = this.valores.contraste ? 'alto' : 'normal';
    raiz.dataset.animaciones = this.valores.reducir ? 'reducidas' : 'normales';
    raiz.style.setProperty('--escala', tamano.escala);
    // Color de la barra de estado del celular
    const fondo = getComputedStyle(raiz).getPropertyValue('--fondo').trim();
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta && fondo) meta.setAttribute('content', fondo);
  }
};
