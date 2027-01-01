/* Órbita · bloques.js
   La cuadrícula de 4 columnas, como la pantalla de inicio del iPhone:
   - Mantener presionado un bloque (o tocar "Personalizar") entra al modo editar.
   - Arrastrar mueve el bloque; la esquina lo estira; tocarlo abre el menú de tamaño.
   - "−" lo quita y "+" abre la galería.
   - El orden y los tamaños se guardan en el celular por cada sección. */

window.Orbita = window.Orbita || {};

Orbita.bloques = {
  // Tamaños: [columnas, filas]
  TAMANOS: {
    s: { cols: 2, filas: 2, nombre: 'Pequeño' },
    m: { cols: 4, filas: 2, nombre: 'Mediano' },
    l: { cols: 4, filas: 4, nombre: 'Grande' },
    d: { cols: 4, filas: 1, nombre: 'Delgado' }
  },
  ESPACIO: 12,          // separación entre casillas (px)
  catalogos: {},        // bloques disponibles por sección
  editando: null,       // sección que se está editando

  /* ---------- Registro y guardado ---------- */

  // Cada sección registra sus bloques: { id: { nombre, descripcion, inicial, tamano, dibujar(tamano) } }
  // El catálogo también puede ser una función: así aparecen bloques que dependen de tus datos (una tarjeta por meta o por pago)
  registrar(seccion, catalogo) {
    this.catalogos[seccion] = catalogo;
  },
  catalogo(seccion) {
    const c = this.catalogos[seccion];
    return (typeof c === 'function' ? c() : c) || {};
  },

  leerOrden(seccion) {
    const guardado = Orbita.datos.leer('bloques:' + seccion, null);
    const catalogo = this.catalogo(seccion);
    if (guardado) return this.compactar(guardado.filter((b) => catalogo[b.id] && this.TAMANOS[b.tam]));
    // Primera vez: los bloques marcados como "inicial", acomodados en orden
    const lista = Object.entries(catalogo)
      .filter(([, def]) => def.inicial)
      .map(([id, def]) => ({ id, tam: def.tamano || 's', col: 0, fila: 0 }));
    return this.acomodar(lista);
  },

  guardarOrden(seccion, lista) {
    Orbita.datos.guardar('bloques:' + seccion, this.compactar(lista));
  },

  // Sin huecos, como en el iPhone: en orden de lectura, cada bloque sube y se corre
  // a la izquierda hasta el primer lugar libre.
  compactar(lista) {
    const puestos = [];
    const orden = lista.slice().sort((a, b) => a.fila - b.fila || a.col - b.col);
    const nuevos = {};
    orden.forEach((b) => {
      const t = this.TAMANOS[b.tam];
      for (let fila = 0; ; fila++) {
        let puesto = null;
        for (let col = 0; col + t.cols <= 4; col += t.cols) {
          const r = this.rect(Object.assign({}, b, { col, fila }));
          if (!puestos.some((p) => this.choca(p, r))) { puesto = r; break; }
        }
        if (puesto) { puestos.push(puesto); nuevos[b.id] = { col: puesto.col, fila }; break; }
      }
    });
    return lista.map((b) => Object.assign({}, b, nuevos[b.id]));
  },

  /* ---------- Geometría ---------- */

  rect(b) {
    const t = this.TAMANOS[b.tam];
    return { col: b.col, fila: b.fila, cols: t.cols, filas: t.filas };
  },

  choca(a, b) {
    return a.col < b.col + b.cols && b.col < a.col + a.cols && a.fila < b.fila + b.filas && b.fila < a.fila + a.filas;
  },

  // Pone cada bloque en el primer hueco libre (de arriba a abajo)
  acomodar(lista) {
    const puestos = [];
    return lista.map((b) => {
      const t = this.TAMANOS[b.tam];
      for (let fila = 0; ; fila++) {
        for (let col = 0; col + t.cols <= 4; col++) {
          const r = { col, fila, cols: t.cols, filas: t.filas };
          if (!puestos.some((p) => this.choca(p, r))) { puestos.push(r); return Object.assign({}, b, { col, fila }); }
        }
      }
    });
  },

  // Deja fijo un bloque y baja los demás que choquen con él (se permiten huecos)
  resolver(lista, idFijo) {
    const fijo = lista.find((b) => b.id === idFijo);
    const puestos = fijo ? [this.rect(fijo)] : [];
    const otros = lista.filter((b) => b.id !== idFijo).sort((a, b) => a.fila - b.fila || a.col - b.col);
    const nuevos = {};
    otros.forEach((b) => {
      const r = this.rect(b);
      while (puestos.some((p) => this.choca(p, r))) r.fila++;
      puestos.push(r);
      nuevos[b.id] = r.fila;
    });
    return lista.map((b) => (nuevos[b.id] !== undefined ? Object.assign({}, b, { fila: nuevos[b.id] }) : b));
  },

  // En el computador (pantalla ancha) la cuadrícula tiene 8 columnas; al editar vuelve a 4 (como en el celular)
  esAncho() { return window.matchMedia('(min-width: 1024px)').matches && this.editando !== this.seccion; },
  columnas() { return this.esAncho() ? 8 : 4; },

  medidas(zona) {
    const cols = this.columnas();
    const ancho = zona.querySelector('.cuadricula').clientWidth;
    const casilla = (ancho - (cols - 1) * this.ESPACIO) / cols;
    return { casilla, paso: casilla + this.ESPACIO };
  },

  // Computador: acomoda los bloques en su orden (de arriba a abajo) en el primer hueco de 8 columnas
  empacar(lista, cols) {
    const puestos = [];
    const pos = {};
    lista.slice().sort((a, b) => a.fila - b.fila || a.col - b.col).forEach((b) => {
      const t = this.TAMANOS[b.tam];
      for (let fila = 0; ; fila++) {
        let listo = false;
        for (let col = 0; col + t.cols <= cols; col++) {
          const r = { col, fila, cols: t.cols, filas: t.filas };
          if (!puestos.some((p) => this.choca(p, r))) { puestos.push(r); pos[b.id] = { col, fila }; listo = true; break; }
        }
        if (listo) break;
      }
    });
    return pos;
  },

  tamanoMasCercano(cols, filas) {
    let mejor = 's', distancia = 99;
    Object.entries(this.TAMANOS).forEach(([id, t]) => {
      const d = Math.abs(t.cols - cols) + Math.abs(t.filas - filas) * 1.01;
      if (d < distancia) { distancia = d; mejor = id; }
    });
    return mejor;
  },

  /* ---------- Dibujar la zona de bloques de una sección ---------- */

  montar(seccion, contenedor) {
    this.contenedor = contenedor;
    this.seccion = seccion;
    this.dibujar();
    if (!this.alCambiarTamano) {
      this.alCambiarTamano = () => { if (this.contenedor && document.body.contains(this.contenedor)) this.dibujar(); };
      window.addEventListener('resize', this.alCambiarTamano);
    }
  },

  dibujar() {
    if (Orbita.app && Orbita.app.quieto && this.contenedor) Orbita.app.quieto(this.contenedor, () => this.dibujarYa());
    else this.dibujarYa();
  },

  dibujarYa() {
    const seccion = this.seccion;
    const catalogo = this.catalogo(seccion);
    const lista = this.leerOrden(seccion);
    const editando = this.editando === seccion;
    const nombreSeccion = Orbita.secciones[seccion] ? Orbita.secciones[seccion].nombre : '';

    this.contenedor.innerHTML = `
      <div class="zona-bloques ${editando ? 'editando' : ''}">
        ${editando ? `
          <div class="zona__barra">
            <button class="boton boton--redondo" type="button" data-accion="galeria" aria-label="Agregar bloque">+</button>
            <span class="nota">Mantén presionado para mover. Toca un bloque para opciones.</span>
            <button class="boton boton--principal boton--pastilla" type="button" data-accion="listo">Listo</button>
          </div>` : ''}
        <div class="cuadricula" role="list">
          <div class="fantasma" hidden></div>
          ${lista.map((b, i) => {
            const def = catalogo[b.id];
            return `
            <div class="bloque ${i % 2 ? 'bloque--par' : ''}" role="listitem" data-id="${b.id}" data-tam="${b.tam}" aria-label="${def.nombre}, ${this.TAMANOS[b.tam].nombre}">
              <div class="bloque__contenido">${def.dibujar(b.tam, b.graf)}</div>
              ${editando ? `
                <button class="bloque__quitar" type="button" data-accion="quitar" aria-label="Quitar ${def.nombre}">−</button>
                <button class="bloque__estirar" type="button" data-accion="estirar" aria-label="Cambiar tamaño de ${def.nombre}: arrastra o toca">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4h5v5M9 20H4v-5M20 4l-7 7M4 20l7-7"/></svg>
                </button>
                <span class="bloque__etiqueta" hidden></span>` : ''}
            </div>`;
          }).join('')}
        </div>
        ${lista.length === 0 ? `<div class="zona__vacia">Aquí no hay bloques. Toca Personalizar y luego + para elegir qué quieres ver.</div>` : ''}
        ${editando ? '' : `
          <button class="boton boton--punteado" type="button" data-accion="editar">Personalizar ${nombreSeccion}</button>
          <span class="nota" style="text-align: center; margin-top: -8px">o mantén presionado cualquier bloque</span>`}
      </div>`;

    this.ubicar(lista);
    this.conectar(lista);
  },

  // Pone cada bloque en su lugar (en píxeles) según el ancho de la pantalla
  ubicar(lista) {
    const zona = this.contenedor;
    const { casilla, paso } = this.medidas(zona);
    const ancho = this.esAncho() ? this.empacar(lista, 8) : null;
    let filas = 0;
    lista.forEach((b0) => {
      const b = ancho ? Object.assign({}, b0, ancho[b0.id]) : b0;
      const t = this.TAMANOS[b.tam];
      const el = zona.querySelector(`.bloque[data-id="${b.id}"]`);
      el.style.left = b.col * paso + 'px';
      el.style.top = b.fila * paso + 'px';
      el.style.width = t.cols * casilla + (t.cols - 1) * this.ESPACIO + 'px';
      el.style.height = t.filas * casilla + (t.filas - 1) * this.ESPACIO + 'px';
      filas = Math.max(filas, b.fila + t.filas);
    });
    if (this.editando === this.seccion) filas += 2; // espacio extra para arrastrar hacia abajo
    zona.querySelector('.cuadricula').style.height = Math.max(0, filas * paso - this.ESPACIO) + 'px';
  },

  /* ---------- Toques, arrastrar y estirar ---------- */

  conectar(lista) {
    const zona = this.contenedor;
    const seccion = this.seccion;

    zona.querySelectorAll('[data-accion="editar"]').forEach((b) => b.addEventListener('click', () => this.entrarEdicion()));
    zona.querySelectorAll('[data-accion="listo"]').forEach((b) => b.addEventListener('click', () => this.salirEdicion()));
    zona.querySelectorAll('[data-accion="galeria"]').forEach((b) => b.addEventListener('click', () => this.abrirGaleria()));

    zona.querySelectorAll('.bloque').forEach((el) => {
      const id = el.dataset.id;

      // Quitar
      const quitar = el.querySelector('[data-accion="quitar"]');
      if (quitar) {
        quitar.addEventListener('pointerdown', (e) => e.stopPropagation());
        quitar.addEventListener('click', () => {
          this.guardarOrden(seccion, this.leerOrden(seccion).filter((b) => b.id !== id));
          this.dibujar();
        });
      }

      // Estirar desde la esquina
      const estirar = el.querySelector('[data-accion="estirar"]');
      if (estirar) this.conectarEstirar(el, estirar, id);

      // Mantener presionado: fuera de edición entra a editar; en edición agarra el bloque para moverlo.
      // Si el dedo se mueve antes (estás bajando la pantalla), no hace nada y la pantalla se mueve normal.
      el.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        const editando = this.editando === seccion;
        const toque = e.pointerType === 'touch' || e.pointerType === 'pen';
        if (editando && !toque) { this.empezarArrastre(el, id, e); return; } // con mouse: arrastra de una
        const inicio = { x: e.clientX, y: e.clientY };
        const scrollInicio = window.scrollY;
        const espera = editando ? 280 : 650;
        let listo = false;
        const timer = setTimeout(() => {
          if (Math.abs(window.scrollY - scrollInicio) > 4) { limpiar(); return; } // la pantalla se movió
          listo = true;
          limpiar();
          if (navigator.vibrate) navigator.vibrate(12);
          if (editando) this.empezarArrastre(el, id, e); else this.entrarEdicion();
        }, espera);
        const mover = (ev) => { if (Math.abs(ev.clientX - inicio.x) + Math.abs(ev.clientY - inicio.y) > 8) limpiar(); };
        const soltar = () => { const fue = !listo; limpiar(); if (editando && fue && Math.abs(window.scrollY - scrollInicio) < 4) this.abrirMenu(id); };
        const limpiar = () => { clearTimeout(timer); el.removeEventListener('pointermove', mover); el.removeEventListener('pointerup', soltar); el.removeEventListener('pointercancel', limpiar); };
        el.addEventListener('pointermove', mover);
        el.addEventListener('pointerup', soltar);
        el.addEventListener('pointercancel', limpiar);
      });
      // Mientras arrastras un bloque, el dedo mueve el bloque y no la pantalla
      el.addEventListener('touchmove', (ev) => { if (el.classList.contains('agarrado')) ev.preventDefault(); }, { passive: false });

      // Evita el menú del navegador al mantener presionado
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  },

  empezarArrastre(el, id, e) {
    const zona = this.contenedor;
    const seccion = this.seccion;
    const fantasma = zona.querySelector('.fantasma');
    const { paso } = this.medidas(zona);
    const lista = this.leerOrden(seccion);
    const b = lista.find((x) => x.id === id);
    const t = this.TAMANOS[b.tam];
    const inicio = { x: e.clientX, y: e.clientY };
    let moviendo = false;
    let destino = null;
    el.classList.add('agarrado');
    try { el.setPointerCapture(e.pointerId); } catch { /* nada */ }

    const mover = (ev) => {
      const dx = ev.clientX - inicio.x, dy = ev.clientY - inicio.y;
      if (!moviendo && Math.abs(dx) + Math.abs(dy) < 6) return;
      moviendo = true;
      el.classList.add('arrastrando');
      el.style.transform = `translate(${dx}px, ${dy}px) scale(1.04)`;
      const col = Math.max(0, Math.min(4 - t.cols, Math.round((b.col * paso + dx) / paso)));
      const fila = Math.max(0, Math.round((b.fila * paso + dy) / paso));
      destino = { col, fila };
      fantasma.hidden = false;
      fantasma.style.left = col * paso + 'px';
      fantasma.style.top = fila * paso + 'px';
      fantasma.style.width = el.style.width;
      fantasma.style.height = el.style.height;
    };

    const soltar = () => {
      el.classList.remove('agarrado');
      el.removeEventListener('pointermove', mover);
      el.removeEventListener('pointerup', soltar);
      el.removeEventListener('pointercancel', cancelar);
      if (!moviendo) { this.abrirMenu(id); return; }
      const movido = { col: destino.col, fila: destino.fila, cols: t.cols, filas: t.filas };
      const choques = lista.filter((x) => x.id !== id && this.choca(this.rect(x), movido));
      let nueva;
      if (choques.length === 1 && choques[0].tam === b.tam) {
        // Mismo tamaño: cambian de lugar
        nueva = lista.map((x) => (x.id === id ? Object.assign({}, x, destino) : x.id === choques[0].id ? Object.assign({}, x, { col: b.col, fila: b.fila }) : x));
      } else {
        nueva = this.resolver(lista.map((x) => (x.id === id ? Object.assign({}, x, destino) : x)), id);
      }
      this.guardarOrden(seccion, nueva);
      this.dibujar();
    };

    const cancelar = () => {
      el.classList.remove('agarrado');
      el.removeEventListener('pointermove', mover);
      el.removeEventListener('pointerup', soltar);
      el.removeEventListener('pointercancel', cancelar);
      this.dibujar();
    };

    el.addEventListener('pointermove', mover);
    el.addEventListener('pointerup', soltar);
    el.addEventListener('pointercancel', cancelar);
  },

  conectarEstirar(el, boton, id) {
    const seccion = this.seccion;
    boton.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      const zona = this.contenedor;
      const { casilla, paso } = this.medidas(zona);
      const lista = this.leerOrden(seccion);
      const b = lista.find((x) => x.id === id);
      const t0 = this.TAMANOS[b.tam];
      const ancho0 = t0.cols * casilla + (t0.cols - 1) * this.ESPACIO;
      const alto0 = t0.filas * casilla + (t0.filas - 1) * this.ESPACIO;
      const etiqueta = el.querySelector('.bloque__etiqueta');
      const inicio = { x: e.clientX, y: e.clientY };
      let nuevoTam = null;
      try { boton.setPointerCapture(e.pointerId); } catch { /* nada */ }

      const mover = (ev) => {
        const dx = ev.clientX - inicio.x, dy = ev.clientY - inicio.y;
        if (nuevoTam === null && Math.abs(dx) + Math.abs(dy) < 5) return;
        const cols = Math.max(1, Math.min(4, Math.round((ancho0 + dx + this.ESPACIO) / paso)));
        const filas = Math.max(1, Math.min(4, Math.round((alto0 + dy + this.ESPACIO) / paso)));
        nuevoTam = this.tamanoMasCercano(cols, filas);
        const t = this.TAMANOS[nuevoTam];
        const col = Math.min(b.col, 4 - t.cols);
        el.classList.add('estirando');
        el.style.left = col * paso + 'px';
        el.style.width = t.cols * casilla + (t.cols - 1) * this.ESPACIO + 'px';
        el.style.height = t.filas * casilla + (t.filas - 1) * this.ESPACIO + 'px';
        el.querySelector('.bloque__contenido').innerHTML = this.catalogo(seccion)[id].dibujar(nuevoTam, b.graf);
        etiqueta.hidden = false;
        etiqueta.textContent = `${t.nombre} ${t.cols}×${t.filas}`;
        // Los demás bloques se apartan en vivo
        const prueba = this.resolver(lista.map((x) => (x.id === id ? Object.assign({}, x, { tam: nuevoTam, col }) : x)), id);
        prueba.forEach((x) => {
          if (x.id === id) return;
          const otro = zona.querySelector(`.bloque[data-id="${x.id}"]`);
          if (otro) { otro.style.left = x.col * paso + 'px'; otro.style.top = x.fila * paso + 'px'; }
        });
        let filasTotal = 0;
        prueba.forEach((x) => { filasTotal = Math.max(filasTotal, x.fila + this.TAMANOS[x.tam].filas); });
        zona.querySelector('.cuadricula').style.height = (filasTotal + 2) * paso - this.ESPACIO + 'px';
      };

      const soltar = (ev) => {
        ev.stopPropagation();
        boton.removeEventListener('pointermove', mover);
        boton.removeEventListener('pointerup', soltar);
        if (nuevoTam === null) { this.abrirMenu(id); return; }
        this.cambiarTamano(id, nuevoTam);
      };

      boton.addEventListener('pointermove', mover);
      boton.addEventListener('pointerup', soltar);
    });
    // El clic lo maneja "soltar"; esto evita que el teclado se quede sin opción
    boton.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.abrirMenu(id); } });
  },

  /* ---------- Acciones ---------- */

  entrarEdicion() {
    this.editando = this.seccion;
    this.dibujar();
  },

  salirEdicion() {
    this.editando = null;
    this.dibujar();
  },

  cambiarTamano(id, tam) {
    const seccion = this.seccion;
    const t = this.TAMANOS[tam];
    const lista = this.leerOrden(seccion).map((b) => (b.id === id ? Object.assign({}, b, { tam, col: Math.min(b.col, 4 - t.cols) }) : b));
    this.guardarOrden(seccion, this.resolver(lista, id));
    this.dibujar();
  },

  moverFila(id, cambio) {
    const seccion = this.seccion;
    const lista = this.leerOrden(seccion).map((b) => (b.id === id ? Object.assign({}, b, { fila: Math.max(0, b.fila + cambio) }) : b));
    this.guardarOrden(seccion, this.resolver(lista, id));
    this.dibujar();
  },

  // Guarda el tipo de gráfica elegido ('' = automática según el tamaño)
  cambiarGrafica(id, tipo) {
    const seccion = this.seccion;
    const lista = this.leerOrden(seccion).map((b) => {
      if (b.id !== id) return b;
      const nuevo = Object.assign({}, b);
      if (tipo) nuevo.graf = tipo; else delete nuevo.graf;
      return nuevo;
    });
    this.guardarOrden(seccion, lista);
    this.dibujar();
  },

  // Menú de un bloque: tamaños, subir, bajar, quitar
  abrirMenu(id) {
    const seccion = this.seccion;
    const def = this.catalogo(seccion)[id];
    const actual = this.leerOrden(seccion).find((b) => b.id === id);
    Orbita.app.abrirHoja(def.nombre, () => `
      <span class="etiqueta" style="color: var(--acento)">Tamaño</span>
      <div class="opciones" style="grid-template-columns: repeat(2, minmax(0, 1fr))">
        ${Object.entries(this.TAMANOS).map(([k, t]) => `
          <button class="opcion" type="button" data-tam="${k}" aria-pressed="${actual.tam === k}" style="min-height: 84px">
            <span style="width: ${t.cols * 10}px; height: ${t.filas * 10}px; border-radius: 4px; background: ${actual.tam === k ? 'var(--acento)' : 'var(--texto-suave)'}"></span>
            ${t.nombre} ${t.cols}×${t.filas}
          </button>`).join('')}
      </div>
      <p class="nota" style="margin: -4px 0 0">La gráfica cambia sola según el tamaño.</p>
      <div class="opciones" style="grid-template-columns: repeat(2, minmax(0, 1fr))">
        <button class="boton" type="button" data-mover="-1">Subir una fila</button>
        <button class="boton" type="button" data-mover="1">Bajar una fila</button>
      </div>
      <button class="boton boton--peligro" type="button" data-quitar>Quitar bloque</button>`,
    (hoja) => {
      hoja.querySelectorAll('[data-tam]').forEach((b) => b.addEventListener('click', () => { Orbita.app.cerrarHoja(); this.cambiarTamano(id, b.dataset.tam); }));
      hoja.querySelectorAll('[data-mover]').forEach((b) => b.addEventListener('click', () => { Orbita.app.cerrarHoja(); this.moverFila(id, Number(b.dataset.mover)); }));
      hoja.querySelector('[data-quitar]').addEventListener('click', () => {
        Orbita.app.cerrarHoja();
        this.guardarOrden(seccion, this.leerOrden(seccion).filter((b) => b.id !== id));
        this.dibujar();
      });
    });
  },

  // Galería: los bloques que no están puestos, con vista previa y tamaño a elegir
  abrirGaleria() {
    const seccion = this.seccion;
    const catalogo = this.catalogo(seccion);
    const puestos = this.leerOrden(seccion).map((b) => b.id);
    const libres = Object.keys(catalogo).filter((id) => !puestos.includes(id));
    const elegido = {};
    libres.forEach((id) => { elegido[id] = catalogo[id].tamano || 's'; });

    // Vista previa a la mitad del tamaño real
    const vista = (id) => {
      const t = this.TAMANOS[elegido[id]];
      const casilla = 78, k = 0.5;
      const w = t.cols * casilla + (t.cols - 1) * 12;
      const h = t.filas * casilla + (t.filas - 1) * 12;
      return `<div class="galeria__vista" style="height: ${h * k + 20}px">
        <div class="galeria__mini" style="width: ${w * k}px; height: ${h * k}px">
          <div class="bloque__contenido" style="width: ${w}px; height: ${h}px; transform: scale(${k}); transform-origin: top left">${catalogo[id].dibujar(elegido[id])}</div>
        </div></div>`;
    };

    Orbita.app.abrirHoja('Agregar bloque', () => libres.length === 0
      ? '<p class="nota">Ya tienes todos los bloques de esta sección.</p>'
      : `<p class="nota" style="margin: 0">Elige el tamaño y toca Agregar. El bloque aparece abajo y luego lo arrastras a donde quieras.</p>
        ${libres.map((id) => `
          <div class="galeria__item" data-item="${id}">
            <div style="display: flex; justify-content: space-between; align-items: baseline; gap: 8px">
              <strong>${catalogo[id].nombre}</strong><span class="nota">${catalogo[id].descripcion || ''}</span>
            </div>
            <div data-vista>${vista(id)}</div>
            <div class="opciones" style="grid-template-columns: repeat(4, minmax(0, 1fr))">
              ${Object.entries(this.TAMANOS).map(([k, t]) => `<button class="opcion" type="button" data-elegir="${k}" aria-pressed="${elegido[id] === k}" style="min-height: 40px; font-size: var(--t-etiqueta)">${t.nombre}</button>`).join('')}
            </div>
            <button class="boton boton--principal" type="button" data-agregar>Agregar</button>
          </div>`).join('')}`,
    (hoja) => {
      hoja.querySelectorAll('[data-item]').forEach((item) => {
        const id = item.dataset.item;
        item.querySelectorAll('[data-elegir]').forEach((b) => b.addEventListener('click', () => {
          elegido[id] = b.dataset.elegir;
          item.querySelectorAll('[data-elegir]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.elegir === elegido[id]));
          item.querySelector('[data-vista]').innerHTML = vista(id);
        }));
        item.querySelector('[data-agregar]').addEventListener('click', () => {
          const lista = this.leerOrden(seccion);
          let filas = 0;
          lista.forEach((b) => { filas = Math.max(filas, b.fila + this.TAMANOS[b.tam].filas); });
          lista.push({ id, tam: elegido[id], col: 0, fila: filas });
          this.guardarOrden(seccion, lista);
          Orbita.app.cerrarHoja();
          this.dibujar();
        });
      });
    });
  },

  /* ---------- Ayuda para dibujar el contenido de un bloque ---------- */

  // datos: { color: 'agenda|finanzas|musica|recuerdos|suave|normal', etiqueta, valor, valorCorto, sub, lista: [[texto, dato]] }
  // datos.grafica (opcional): ver graficas.js. graf = tipo elegido por ti ('' = automático)
  // datos.vacio: { texto, boton, hacer } → bloque sin datos con un botón para agregarlos
  // datos.acciones: [{ texto, hacer }] → botones abajo · lista: [texto, dato, hacer] → hacer pone un chulo para marcar
  tarjeta(datos, tam, graf) {
    const color = datos.color || 'normal';
    const boton = (a, extra = '') => `<button class="b__accion ${extra}" type="button" data-hacer="${a.hacer}">${a.texto}</button>`;
    if (datos.vacio) {
      const v = datos.vacio;
      if (tam === 'd') {
        return `<div class="b b--${color} b--delgado"><span class="etiqueta">${datos.etiqueta}</span>${boton({ texto: v.boton, hacer: v.hacer }, 'b__accion--fin')}</div>`;
      }
      return `<div class="b b--${color} b--${tam} b--vacio">
        <span class="etiqueta">${datos.etiqueta}</span>
        <span class="b__sub">${v.texto}</span>
        ${boton({ texto: '+ ' + v.boton, hacer: v.hacer })}
      </div>`;
    }
    const valor = (tam === 's' || tam === 'd') && datos.valorCorto ? datos.valorCorto : datos.valor;
    const acciones = (datos.acciones || []).slice(0, tam === 's' || tam === 'd' ? 1 : 2);
    const g = datos.grafica
      ? `<div class="b__graf">${Orbita.graficas.dibujar(datos.grafica, Orbita.graficas.elegir(tam, graf, datos.grafica.auto, datos.grafica), tam)}</div>`
      : '';
    if (tam === 'd') {
      return `<div class="b b--${color} b--delgado">
        <span class="etiqueta">${datos.etiqueta}</span><span class="b__valor">${valor}</span>${g}${acciones.map((a) => boton(a, 'b__accion--fin')).join('')}
      </div>`;
    }
    const filas = tam === 'l' ? (g ? 3 : 4) - (acciones.length ? 1 : 0) : tam === 'm' ? (acciones.length ? 1 : 2) : 0;
    const lista = (datos.lista || []).slice(0, filas);
    const texto = `
      <span class="etiqueta">${datos.etiqueta}</span>
      <span class="b__valor">${valor}</span>
      ${datos.sub && !(tam === 's' && acciones.length && g) ? `<span class="b__sub">${datos.sub}</span>` : ''}`;
    const ul = lista.length ? `<ul class="b__lista">${lista.map(([a, b2, hacer]) => `<li>${hacer ? `<button class="b__check" type="button" data-hacer="${hacer}" aria-label="Marcar como hecha: ${a}"></button>` : ''}<span>${a}</span><strong>${b2 || ''}</strong></li>`).join('')}</ul>` : '';
    const fila = acciones.length ? `<div class="b__acciones">${acciones.map((a) => boton(a)).join('')}</div>` : '';
    // Mediano con gráfica: texto a la izquierda y gráfica a la derecha
    if (g && tam === 'm') {
      return `<div class="b b--${color} b--m b--con-graf"><div class="b__texto">${texto}${ul}${fila}</div>${g}</div>`;
    }
    return `<div class="b b--${color} b--${tam} ${g ? 'b--con-graf' : ''}">${texto}${g}${ul}${fila}</div>`;
  }
};
