/* Órbita · datos.js
   Guarda y lee información en el celular (localStorage).
   Todo se guarda bajo el nombre "orbita:<clave>". */

window.Orbita = window.Orbita || {};

Orbita.datos = {
  leer(clave, porDefecto) {
    try {
      const texto = localStorage.getItem('orbita:' + clave);
      return texto === null ? porDefecto : JSON.parse(texto);
    } catch {
      return porDefecto;
    }
  },

  guardar(clave, valor) {
    try {
      localStorage.setItem('orbita:' + clave, JSON.stringify(valor));
      if (Orbita.nube) Orbita.nube.marcar(clave); // se sube a la nube si hay sesión
    } catch (error) {
      console.warn('No se pudo guardar', clave, error);
    }
  },

  borrar(clave) {
    try {
      localStorage.removeItem('orbita:' + clave);
      if (Orbita.nube) Orbita.nube.marcar(clave);
    } catch { /* nada */ }
  }
};
