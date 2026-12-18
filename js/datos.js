/* Órbita · datos.js
   Guarda y lee información en el celular (localStorage).
   Todo se guarda bajo el nombre "orbita:<clave>". */

window.Orbita = window.Orbita || {};

Orbita.datos = {
  leer(clave, porDefecto) {
    try {
      const texto = localStorage.getItem('orbita:' + clave);
      return texto === null ? porDefecto : JSON.parse(texto);
    } catch (error) {
      return porDefecto;
    }
  },

  guardar(clave, valor) {
    try {
      localStorage.setItem('orbita:' + clave, JSON.stringify(valor));
    } catch (error) {
      console.warn('No se pudo guardar', clave, error);
    }
  },

  borrar(clave) {
    try { localStorage.removeItem('orbita:' + clave); } catch (error) { /* nada */ }
  }
};
