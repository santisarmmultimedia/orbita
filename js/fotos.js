/* Órbita · fotos.js
   Guarda tus fotos dentro del iPhone (IndexedDB), comprimidas, y lee la fecha real en que las tomaste.
   Los datos de cada recuerdo (fecha, personas, etiquetas) van en almacen.js, colección "recuerdos". */

window.Orbita = window.Orbita || {};

Orbita.fotos = {
  GRANDE: 1600,   // lado mayor de la foto guardada (px)
  MINI: 360,      // lado mayor de la miniatura (px)
  db: null,
  memoria: new Map(), // por si el navegador no deja usar IndexedDB: se guardan solo mientras la app está abierta
  urls: new Map(),    // fotos ya cargadas, para no leerlas dos veces

  abrir() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((ok) => {
      try {
        const pedido = indexedDB.open('orbita-fotos', 1);
        pedido.onupgradeneeded = () => pedido.result.createObjectStore('fotos');
        pedido.onsuccess = () => { this.db = pedido.result; ok(this.db); };
        pedido.onerror = () => ok(null);
      } catch { ok(null); }
    });
  },

  async guardar(id, datos) {
    const db = await this.abrir();
    if (!db) { this.memoria.set(id, datos); return; }
    await new Promise((ok, mal) => {
      const t = db.transaction('fotos', 'readwrite');
      t.objectStore('fotos').put(datos, id);
      t.oncomplete = ok;
      t.onerror = () => mal(t.error);
    });
  },

  async leer(id) {
    const db = await this.abrir();
    if (!db) return this.memoria.get(id) || null;
    return new Promise((ok) => {
      const pedido = db.transaction('fotos').objectStore('fotos').get(id);
      pedido.onsuccess = () => ok(pedido.result || null);
      pedido.onerror = () => ok(null);
    });
  },

  async borrar(id) {
    ['mini', 'grande'].forEach((t) => { const u = this.urls.get(id + t); if (u) URL.revokeObjectURL(u); this.urls.delete(id + t); });
    const db = await this.abrir();
    if (!db) { this.memoria.delete(id); return; }
    db.transaction('fotos', 'readwrite').objectStore('fotos').delete(id);
  },

  // Borra todas las fotos de este celular (para Empezar de cero)
  async borrarTodas() {
    this.urls.forEach((u) => URL.revokeObjectURL(u));
    this.urls.clear();
    this.memoria.clear();
    const db = await this.abrir();
    if (!db) return;
    await new Promise((ok) => {
      const t = db.transaction('fotos', 'readwrite');
      t.objectStore('fotos').clear();
      t.oncomplete = ok;
      t.onerror = ok;
    });
  },

  // Todas las fotos guardadas: [{ id, grande, mini }] (para la copia de seguridad)
  async todas() {
    const db = await this.abrir();
    if (!db) return [...this.memoria.entries()].map(([id, d]) => Object.assign({ id }, d));
    return new Promise((ok) => {
      const lista = [];
      const pedido = db.transaction('fotos').objectStore('fotos').openCursor();
      pedido.onsuccess = () => {
        const c = pedido.result;
        if (c) { lista.push(Object.assign({ id: c.key }, c.value)); c.continue(); } else ok(lista);
      };
      pedido.onerror = () => ok(lista);
    });
  },

  // Dirección para mostrar la foto en un <img>; tipo: 'mini' o 'grande'
  async url(id, tipo = 'mini') {
    const clave = id + tipo;
    if (this.urls.has(clave)) return this.urls.get(clave);
    const datos = await this.leer(id);
    if (!datos) return '';
    const u = URL.createObjectURL(datos[tipo] || datos.mini);
    this.urls.set(clave, u);
    return u;
  },

  // Llena todas las <img data-foto="id"> que haya dentro de "raiz"
  llenar(raiz = document) {
    raiz.querySelectorAll('img[data-foto]:not([src])').forEach(async (img) => {
      const u = await this.url(img.dataset.foto, img.dataset.tipo || 'mini');
      if (u) img.src = u;
      else img.classList.add('foto--falta');
    });
  },

  /* ---------- Preparar una foto nueva ---------- */

  // Reduce la foto a un tamaño razonable (JPEG)
  async reducir(archivo, lado, calidad) {
    const url = URL.createObjectURL(archivo);
    try {
      const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = url; });
      const k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return await new Promise((ok) => c.toBlob(ok, 'image/jpeg', calidad));
    } finally {
      URL.revokeObjectURL(url);
    }
  },

  // Fecha en que se tomó la foto (EXIF de JPEG). Devuelve 'AAAA-MM-DD' o null.
  async fechaTomada(archivo) {
    try {
      const v = new DataView(await archivo.slice(0, 256 * 1024).arrayBuffer());
      if (v.getUint16(0) !== 0xFFD8) return null;
      let o = 2;
      while (o < v.byteLength - 10) {
        const marca = v.getUint16(o);
        if ((marca & 0xFF00) !== 0xFF00) return null;
        if (marca === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) return this.leerExif(v, o + 10);
        o += 2 + v.getUint16(o + 2);
      }
    } catch { /* sin fecha */ }
    return null;
  },

  leerExif(v, t) {
    const le = v.getUint16(t) === 0x4949;
    const u16 = (p) => v.getUint16(t + p, le);
    const u32 = (p) => v.getUint32(t + p, le);
    const buscar = (ifd, etiqueta) => {
      const n = u16(ifd);
      for (let i = 0; i < n; i++) {
        const e = ifd + 2 + i * 12;
        if (u16(e) === etiqueta) return { cuenta: u32(e + 4), valor: u32(e + 8) };
      }
      return null;
    };
    const texto = (x) => { let s = ''; for (let i = 0; i < x.cuenta - 1; i++) s += String.fromCharCode(v.getUint8(t + x.valor + i)); return s; };
    const ifd0 = u32(4);
    let fecha = null;
    const exif = buscar(ifd0, 0x8769);
    if (exif) { const d = buscar(exif.valor, 0x9003); if (d) fecha = texto(d); }   // DateTimeOriginal
    if (!fecha) { const d = buscar(ifd0, 0x0132); if (d) fecha = texto(d); }       // DateTime
    const m = fecha && fecha.match(/^(\d{4}):(\d{2}):(\d{2})/);
    return m && m[1] !== '0000' ? `${m[1]}-${m[2]}-${m[3]}` : null;
  },

  // Guarda una foto elegida y devuelve su recuerdo
  async agregar(archivo) {
    const fecha = (await this.fechaTomada(archivo)) || Orbita.almacen.fecha(new Date(archivo.lastModified || Date.now()));
    const [grande, mini] = await Promise.all([this.reducir(archivo, this.GRANDE, 0.8), this.reducir(archivo, this.MINI, 0.7)]);
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    await this.guardar(id, { grande, mini });
    return { id, fecha, titulo: '', personas: [], etiquetas: [] };
  },

  // Abre la galería del celular. alTerminar(recuerdos) recibe los recuerdos nuevos.
  elegir(alTerminar) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = true;
    input.addEventListener('change', async () => {
      const archivos = [...input.files];
      if (!archivos.length) return;
      const aviso = document.createElement('div');
      aviso.className = 'aviso';
      aviso.setAttribute('role', 'status');
      document.body.appendChild(aviso);
      const nuevos = [];
      for (let i = 0; i < archivos.length; i++) {
        aviso.textContent = `Guardando ${i + 1} de ${archivos.length}…`;
        try { nuevos.push(await this.agregar(archivos[i])); } catch (e) { console.warn('No se pudo guardar una foto', e); }
      }
      aviso.remove();
      if (alTerminar) alTerminar(nuevos);
    });
    input.click();
  }
};

// Cuando aparece una <img data-foto> en la pantalla, se le pone su foto
new MutationObserver((cambios) => {
  cambios.forEach((c) => c.addedNodes.forEach((n) => { if (n.nodeType === 1) Orbita.fotos.llenar(n.parentNode || n); }));
}).observe(document.documentElement, { childList: true, subtree: true });
