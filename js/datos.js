/* Órbita · datos.js
   Guarda y lee información en el celular (localStorage).
   Todo se guarda bajo el nombre "orbita:<clave>". */

window.Orbita = window.Orbita || {};
Orbita.VERSION = '1.0';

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
      this.avisarLleno();
    }
  },

  // Si el celular ya no deja guardar más, avisa (máximo una vez cada minuto)
  avisarLleno() {
    const ahora = Date.now();
    if (this.ultimoAviso && ahora - this.ultimoAviso < 60000) return;
    this.ultimoAviso = ahora;
    const texto = 'No se pudo guardar: el espacio de Órbita en este celular está lleno. Descarga una copia en Ajustes → Datos y borra lo que no necesites.';
    if (Orbita.app && Orbita.app.avisar) Orbita.app.avisar(texto);
  },

  borrar(clave) {
    try {
      localStorage.removeItem('orbita:' + clave);
      if (Orbita.nube) Orbita.nube.marcar(clave);
    } catch { /* nada */ }
  }
};
