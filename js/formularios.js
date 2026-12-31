/* Órbita · formularios.js
   Ventanas para agregar: tarea, gasto, pago o deuda, evento, clase y meta.
   Se usan desde Mi día (botón Anotar y bloques vacíos) y luego desde Agenda y Finanzas. */

window.Orbita = window.Orbita || {};

Orbita.formularios = {
  TIPOS: {
    tarea: {
      titulo: 'Nueva tarea', coleccion: 'tareas', icono: 'check',
      campos: [
        { id: 'titulo', texto: '¿Qué tienes que hacer?', tipo: 'texto', obligatorio: true, ejemplo: 'Trabajo de Animación 3D' },
        { id: 'fecha', texto: 'Para cuándo (opcional)', tipo: 'fecha' },
        { id: 'duracion', texto: '¿Cuánto crees que tarda?', tipo: 'elegir', numero: true, inicial: '60', opciones: [['30', '30 min'], ['60', '1 h'], ['120', '2 h'], ['180', '3 h'], ['240', '4 h'], ['360', '6 h']] }
      ]
    },
    gasto: {
      titulo: 'Nuevo gasto', coleccion: 'gastos', icono: 'moneda',
      campos: [
        { id: 'descripcion', texto: '¿En qué?', tipo: 'texto', obligatorio: true, ejemplo: 'Almuerzo' },
        { id: 'monto', texto: '¿Cuánto?', tipo: 'dinero', obligatorio: true },
        { id: 'categoria', texto: 'Categoría', tipo: 'elegir', opciones: () => Orbita.almacen.CATEGORIAS.map((c) => [c.id, c.nombre]) },
        { id: 'fecha', texto: 'Fecha', tipo: 'fecha', hoy: true }
      ]
    },
    pago: {
      titulo: 'Nueva deuda', coleccion: 'pagos', icono: 'reloj',
      // Las preguntas cambian según el tipo (si: en qué tipos sale · textos: la pregunta en cada tipo)
      campos: [
        { id: 'tipo', texto: '¿Qué tipo es?', tipo: 'elegir', inicial: 'otro', opciones: [['tarjeta', 'Tarjeta de crédito'], ['prestamo', 'Préstamo'], ['servicio', 'Servicio o factura'], ['suscripcion', 'Suscripción'], ['persona', 'A una persona'], ['otro', 'Otro']] },
        { id: 'nombre', texto: '¿Qué debes o tienes que pagar?', tipo: 'texto', obligatorio: true, ejemplo: 'Plan celular, matrícula…',
          textos: { tarjeta: '¿Qué tarjeta es?', prestamo: '¿Qué préstamo es?', servicio: '¿Qué servicio?', suscripcion: '¿Qué suscripción?', persona: '¿A quién le debes?' },
          ejemplos: { tarjeta: 'Nu, Bancolombia…', prestamo: 'Crédito de la moto', servicio: 'Luz, agua, internet…', suscripcion: 'Netflix, Spotify…', persona: 'Juan' } },
        { id: 'monto', texto: '¿Cuánto?', tipo: 'dinero', obligatorio: true, opcionalEn: ['tarjeta'],
          textos: { tarjeta: '¿Cuánto debes ahora? (si estás al día, déjalo vacío)', prestamo: '¿Cuánto es la cuota?', servicio: '¿Cuánto llega más o menos?', suscripcion: '¿Cuánto cuesta?', persona: '¿Cuánto le debes?' } },
        { id: 'fecha', texto: '¿Cuándo vence? (puede ser en meses)', tipo: 'fecha', obligatorio: true, opcionalEn: ['persona'], si: ['prestamo', 'servicio', 'suscripcion', 'persona', 'otro'],
          textos: { prestamo: '¿Cuándo es la próxima cuota?', servicio: '¿Cuándo vence?', suscripcion: '¿Cuándo te cobran?', persona: '¿Para cuándo? (opcional)' } },
        { id: 'corte', texto: '¿Qué día del mes es el corte?', tipo: 'dia', obligatorio: true, si: ['tarjeta'] },
        { id: 'limite', texto: '¿Qué día del mes es el pago límite?', tipo: 'dia', obligatorio: true, si: ['tarjeta'] },
        { id: 'minimo', texto: 'Pago mínimo (opcional)', tipo: 'dinero', si: ['tarjeta'] },
        { id: 'tasa', texto: 'Tasa de interés efectiva anual en % (opcional)', tipo: 'decimal', ejemplo: '28,5', si: ['tarjeta'] },
        { id: 'cuotas', texto: '¿Cuántas cuotas son en total?', tipo: 'numero', obligatorio: true, ejemplo: '12', si: ['prestamo'] },
        { id: 'pagadas', texto: '¿Cuántas llevas pagadas?', tipo: 'numero', ejemplo: '0', si: ['prestamo'] },
        { id: 'variable', texto: 'El monto cambia cada mes', tipo: 'si-no', si: ['servicio'] },
        { id: 'cada', texto: '¿Cada cuánto?', tipo: 'elegir', inicial: 'mes', opciones: [['mes', 'Cada mes'], ['ano', 'Cada año']], si: ['suscripcion'] },
        { id: 'mensual', texto: 'Se repite cada mes', tipo: 'si-no', si: ['otro'] }
      ]
    },
    evento: {
      titulo: 'Nuevo evento', coleccion: 'eventos', icono: 'calendario',
      campos: [
        { id: 'titulo', texto: '¿Qué es?', tipo: 'texto', obligatorio: true, ejemplo: 'Salida con amigos' },
        { id: 'tipo', texto: 'Tipo', tipo: 'elegir', opciones: [['salida', 'Salida'], ['cita', 'Cita'], ['reunion', 'Reunión'], ['trabajo', 'Trabajo'], ['otro', 'Otro']] },
        { id: 'fecha', texto: 'Día', tipo: 'fecha', obligatorio: true, hoy: true },
        { id: 'hora', texto: 'Hora (opcional)', tipo: 'hora' },
        { id: 'repite', texto: '¿Se repite?', tipo: 'elegir', opciones: [['no', 'Una vez'], ['semana', 'Cada semana'], ['mes', 'Cada mes']] }
      ]
    },
    clase: {
      titulo: 'Nueva clase', coleccion: 'clases', icono: 'clase',
      campos: [
        { id: 'nombre', texto: 'Materia', tipo: 'texto', obligatorio: true, ejemplo: 'Animación 3D' },
        { id: 'dias', texto: 'Días', tipo: 'dias', obligatorio: true },
        { id: 'horario', tipo: 'horario' } // mismo horario todos los días, o uno distinto por día
      ]
    },
    meta: {
      titulo: 'Nueva meta', coleccion: 'metas', icono: 'meta',
      campos: [
        { id: 'tipo', texto: '¿Qué es?', tipo: 'elegir', opciones: [['compra', 'Comprar algo'], ['ahorro', 'Ahorrar para algo']] },
        { id: 'nombre', texto: '¿Para qué?', tipo: 'texto', obligatorio: true, ejemplo: 'Audífonos, viaje, matrícula…' },
        { id: 'precio', texto: '¿Cuánto necesitas?', tipo: 'dinero', obligatorio: true },
        { id: 'fecha', texto: '¿Para cuándo? (opcional)', tipo: 'fecha' }
      ]
    }
  },

  // Ventana para elegir qué anotar
  abrirMenu() {
    const orden = ['tarea', 'gasto', 'pago', 'evento', 'clase', 'meta'];
    Orbita.app.abrirHoja('Anotar', () => `
      <div class="opciones" style="grid-template-columns: repeat(3, minmax(0, 1fr))">
        ${orden.map((t) => `<button class="opcion" type="button" data-tipo="${t}" style="min-height: 84px">
          <span style="font-size: var(--t-titulo-3); font-weight: 700; color: var(--acento)" aria-hidden="true">${Orbita.icono(this.TIPOS[t].icono, 22)}</span>
          ${this.TIPOS[t].titulo.replace(/^Nuev[oa] /, '').replace(/^./, (c) => c.toUpperCase())}
        </button>`).join('')}
      </div>`,
    (hoja) => hoja.querySelectorAll('[data-tipo]').forEach((b) => b.addEventListener('click', () => this.abrir(b.dataset.tipo))));
  },

  // Si el campo depende del tipo, va dentro de una caja que se muestra u oculta
  campo(c) {
    const html = this.campoSolo(c);
    return c.si ? `<div class="campo-si" data-si="${c.si.join(' ')}">${html}</div>` : html;
  },

  campoSolo(c) {
    const id = 'campo-' + c.id;
    const etiqueta = `<span class="campo__texto" data-texto="${c.id}">${c.texto}</span>`;
    switch (c.tipo) {
      case 'dinero':
        return `<label class="campo">${etiqueta}<input class="entrada" id="${id}" name="${c.id}" inputmode="numeric" data-dinero autocomplete="off" placeholder="$ 0" maxlength="17"></label>`;
      case 'dia':
        return `<label class="campo">${etiqueta}<input class="entrada" id="${id}" name="${c.id}" inputmode="numeric" autocomplete="off" placeholder="Del 1 al 31" maxlength="2"></label>`;
      case 'numero':
        return `<label class="campo">${etiqueta}<input class="entrada" id="${id}" name="${c.id}" inputmode="numeric" autocomplete="off" placeholder="${c.ejemplo || ''}" maxlength="3"></label>`;
      case 'decimal':
        return `<label class="campo">${etiqueta}<input class="entrada" id="${id}" name="${c.id}" inputmode="decimal" autocomplete="off" placeholder="${c.ejemplo || ''}" maxlength="5"></label>`;
      case 'fecha':
        return `<label class="campo">${etiqueta}<input class="entrada" id="${id}" name="${c.id}" type="date" value="${c.hoy ? Orbita.almacen.fecha() : ''}"></label>`;
      case 'hora':
        return `<label class="campo">${etiqueta}<input class="entrada" id="${id}" name="${c.id}" type="time"></label>`;
      case 'si-no':
        return `<label class="campo campo--fila"><input type="checkbox" name="${c.id}" class="casilla">${etiqueta}</label>`;
      case 'elegir': {
        const opciones = typeof c.opciones === 'function' ? c.opciones() : c.opciones;
        c = Object.assign({}, c, { opciones });
        return `<fieldset class="campo"><legend class="campo__texto">${c.texto}</legend>
          <div class="opciones" style="grid-template-columns: repeat(${c.opciones.length > 4 ? 3 : c.opciones.length}, minmax(0, 1fr))">
            ${c.opciones.map(([v, n], i) => `<button class="opcion" type="button" data-elegir="${c.id}" data-valor="${v}" aria-pressed="${c.inicial ? v === c.inicial : i === 0}" style="min-height: 44px">${n}</button>`).join('')}
          </div></fieldset>`;
      }
      case 'dias':
        return `<fieldset class="campo"><legend class="campo__texto">${c.texto}</legend>
          <div class="opciones" style="grid-template-columns: repeat(7, minmax(0, 1fr))">
            ${[1, 2, 3, 4, 5, 6, 0].map((d) => `<button class="opcion" type="button" data-dia="${d}" aria-pressed="false" aria-label="${Orbita.almacen.DIAS[d]}" style="min-height: 44px; padding: 0">${'LMXJVSD'[(d + 6) % 7]}</button>`).join('')}
          </div></fieldset>`;
      case 'horario':
        return `<label class="campo campo--fila horario__mismo"><input type="checkbox" class="casilla" data-mismo checked><span class="campo__texto">Mismo horario todos los días</span></label>
          <div class="horario-mismo">
            <div class="horario__horas">
              <label class="campo"><span class="campo__texto">Empieza</span><input class="entrada" name="inicio" type="time"></label>
              <label class="campo"><span class="campo__texto">Termina</span><input class="entrada" name="fin" type="time"></label>
            </div>
            <label class="campo"><span class="campo__texto">Aula (opcional)</span><input class="entrada" name="aula" autocomplete="off" maxlength="60" placeholder="Bloque B · 204"></label>
          </div>
          <div class="horario-dias" hidden></div>`;
      default:
        return `<label class="campo">${etiqueta}<input class="entrada" id="${id}" name="${c.id}" autocomplete="off" maxlength="60" placeholder="${c.ejemplo || ''}"></label>`;
    }
  },

  /* ---------- Horario de clases: igual todos los días o distinto por día ---------- */

  // Dibuja una fila por cada día marcado (si el horario no es el mismo), sin perder lo ya escrito
  filasHorario(form, valores) {
    const mismo = form.querySelector('[data-mismo]').checked;
    const caja = form.querySelector('.horario-dias');
    form.querySelector('.horario-mismo').hidden = !mismo;
    caja.hidden = mismo;
    if (mismo) return;
    const antes = valores || this.valoresFilas(form);
    const base = { inicio: form.elements.inicio.value, fin: form.elements.inicio ? form.elements.fin.value : '', aula: form.elements.aula.value };
    const dias = [...form.querySelectorAll('[data-dia][aria-pressed="true"]')].map((b) => Number(b.dataset.dia));
    if (!dias.length) { caja.innerHTML = '<p class="nota" style="margin: 0">Marca arriba los días de la clase.</p>'; return; }
    const esc = Orbita.esc;
    caja.innerHTML = dias.map((d) => {
      const v = antes[d] || base;
      return `<fieldset class="horario__dia" data-fila="${d}"><legend class="campo__texto">${Orbita.almacen.DIAS[d].replace(/^./, (x) => x.toUpperCase())}</legend>
        <div class="horario__horas">
          <label class="campo"><span class="campo__texto">Empieza</span><input class="entrada" data-h="inicio" type="time" value="${esc(v.inicio || '')}"></label>
          <label class="campo"><span class="campo__texto">Termina</span><input class="entrada" data-h="fin" type="time" value="${esc(v.fin || '')}"></label>
        </div>
        <label class="campo"><span class="campo__texto">Aula (opcional)</span><input class="entrada" data-h="aula" autocomplete="off" maxlength="60" value="${esc(v.aula || '')}"></label>
      </fieldset>`;
    }).join('');
  },

  valoresFilas(form) {
    const v = {};
    form.querySelectorAll('[data-fila]').forEach((f) => {
      v[f.dataset.fila] = { inicio: f.querySelector('[data-h="inicio"]').value, fin: f.querySelector('[data-h="fin"]').value, aula: f.querySelector('[data-h="aula"]').value.trim() };
    });
    return v;
  },

  llenarHorario(form, c) {
    ['inicio', 'fin', 'aula'].forEach((k) => { if (c[k] != null) form.elements[k].value = c[k]; });
    if (c.horarios && Object.keys(c.horarios).length) {
      form.querySelector('[data-mismo]').checked = false;
      // los días se marcan antes en el mismo llenado; se dibujan las filas después
      setTimeout(() => this.filasHorario(form, c.horarios), 0);
    }
  },

  leerHorario(form, datos, faltan) {
    if (form.querySelector('[data-mismo]').checked) {
      datos.inicio = form.elements.inicio.value;
      datos.fin = form.elements.fin.value;
      datos.aula = form.elements.aula.value.trim();
      datos.horarios = null;
      if (!datos.inicio) faltan.push('empieza');
      if (!datos.fin) faltan.push('termina');
      return;
    }
    const h = this.valoresFilas(form);
    Object.entries(h).forEach(([d, x]) => {
      const n = Orbita.almacen.DIAS[d];
      if (!x.inicio) faltan.push('empieza el ' + n);
      if (!x.fin) faltan.push('termina el ' + n);
    });
    datos.horarios = h;
    // La primera del horario queda como general (para listas y lo viejo)
    const primero = Object.values(h)[0] || {};
    datos.inicio = primero.inicio || '';
    datos.fin = primero.fin || '';
    datos.aula = primero.aula || '';
  },

  // tipo: tarea, gasto…  ·  alGuardar(nuevo): opcional  ·  existente: para editar algo ya guardado
  // opciones: { titulo, prefill (llena los campos), antes() (se hace justo antes de guardar) }
  abrir(tipo, alGuardar, existente, opciones = {}) {
    const def = this.TIPOS[tipo];
    const titulo = opciones.titulo || (existente ? 'Editar ' + def.titulo.replace(/^Nuev[oa] /, '') : def.titulo);
    const relleno = existente || opciones.prefill;
    Orbita.app.abrirHoja(titulo, () => `
      <form class="formulario" novalidate>
        ${def.campos.map((c) => this.campo(c)).join('')}
        <p class="formulario__error" role="alert" hidden></p>
        <button class="boton boton--principal" type="submit">Guardar</button>
        ${existente ? '<button class="boton boton--peligro" type="button" data-borrar>Quitar</button>' : ''}
      </form>`,
    (hoja) => {
      const form = hoja.querySelector('form');
      // Al editar: llena los campos con lo guardado
      if (relleno) {
        def.campos.forEach((c) => {
          if (c.tipo === 'horario') { this.llenarHorario(form, relleno); return; }
          const v = relleno[c.id];
          if (v == null) return;
          if (c.tipo === 'dias') form.querySelectorAll('[data-dia]').forEach((b) => b.setAttribute('aria-pressed', v.includes(Number(b.dataset.dia))));
          else if (c.tipo === 'elegir') form.querySelectorAll(`[data-elegir="${c.id}"]`).forEach((b) => b.setAttribute('aria-pressed', b.dataset.valor === String(v)));
          else if (c.tipo === 'si-no') form.elements[c.id].checked = Boolean(v);
          else if (c.tipo === 'dinero') form.elements[c.id].value = v ? Orbita.almacen.dineroCampo(v) : '';
          else if (c.tipo === 'fecha' && relleno.sinFecha) form.elements[c.id].value = '';
          else if (c.tipo === 'decimal') form.elements[c.id].value = String(v).replace('.', ',');
          else if (form.elements[c.id]) form.elements[c.id].value = v;
        });
      }
      if (existente) {
        form.querySelector('[data-borrar]').addEventListener('click', () => {
          Orbita.app.cerrarHoja();
          Orbita.almacen.quitar(def.coleccion, existente.id);
        });
      }
      // Preguntas según el tipo: muestra las que van y cambia sus textos
      const tipoElegido = () => (form.querySelector('[data-elegir="tipo"][aria-pressed="true"]') || {}).dataset?.valor;
      const ajustarTipo = () => {
        if (!def.campos.some((c) => c.si || c.textos)) return;
        const t = tipoElegido();
        form.querySelectorAll('[data-si]').forEach((caja) => { caja.hidden = !caja.dataset.si.split(' ').includes(t); });
        def.campos.forEach((c) => {
          const et = form.querySelector(`[data-texto="${c.id}"]`);
          if (et && c.textos) et.textContent = c.textos[t] || c.texto;
          if (c.ejemplos && form.elements[c.id]) form.elements[c.id].placeholder = c.ejemplos[t] || c.ejemplo || '';
        });
      };
      const visible = (c) => !c.si || c.si.includes(tipoElegido());
      if (tipo === 'pago' && relleno && !relleno.tipo) form.querySelectorAll('[data-elegir="tipo"]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.valor === 'otro'));
      ajustarTipo();
      // Botones de elegir y días
      form.querySelectorAll('[data-elegir]').forEach((b) => b.addEventListener('click', () => {
        form.querySelectorAll(`[data-elegir="${b.dataset.elegir}"]`).forEach((x) => x.setAttribute('aria-pressed', x === b));
        if (b.dataset.elegir === 'tipo') ajustarTipo();
      }));
      form.querySelectorAll('[data-dia]').forEach((b) => b.addEventListener('click', () => {
        b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
        if (form.querySelector('[data-mismo]')) this.filasHorario(form);
      }));
      const mismo = form.querySelector('[data-mismo]');
      if (mismo) mismo.addEventListener('change', () => this.filasHorario(form));
      // Dinero: muestra los puntos de mil mientras escribes
      form.querySelectorAll('[data-dinero]').forEach((input) => input.addEventListener('input', () => {
        const n = input.value.replace(/\D/g, '');
        input.value = n ? Orbita.almacen.dineroCampo(Number(n.slice(0, 12))) : ''; // máximo 12 cifras
      }));
      const primero = form.querySelector('input:not([type="checkbox"])');
      if (primero) setTimeout(() => primero.focus(), 50);

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const datos = {};
        const faltan = [];
        def.campos.forEach((c) => {
          if (c.tipo === 'horario') { this.leerHorario(form, datos, faltan); return; }
          if (!visible(c)) return; // esa pregunta no va con este tipo
          let valor;
          if (c.tipo === 'dias') valor = [...form.querySelectorAll('[data-dia][aria-pressed="true"]')].map((b) => Number(b.dataset.dia));
          else if (c.tipo === 'elegir') {
            valor = (form.querySelector(`[data-elegir="${c.id}"][aria-pressed="true"]`) || {}).dataset?.valor;
            if (c.numero) valor = Number(valor);
          }
          else if (c.tipo === 'si-no') valor = form.elements[c.id].checked;
          else if (c.tipo === 'dinero') valor = Number((form.elements[c.id].value || '').replace(/\D/g, '')) || 0;
          else if (c.tipo === 'dia' || c.tipo === 'numero') { const t = form.elements[c.id].value.replace(/\D/g, ''); valor = t === '' ? '' : Number(t); }
          else valor = form.elements[c.id] ? form.elements[c.id].value.trim() : '';
          const vacio = c.tipo === 'dias' ? !valor.length : c.tipo === 'dinero' ? !valor : valor === '' || valor == null;
          const pregunta = (c.textos && c.textos[tipoElegido()]) || c.texto;
          if (c.obligatorio && vacio && !(c.opcionalEn || []).includes(tipoElegido())) faltan.push(pregunta.replace(/\?|¿|\(.*\)/g, '').trim().toLowerCase());
          if (c.tipo === 'dia' && valor !== '' && (valor < 1 || valor > 31)) faltan.push(pregunta.replace(/\?|¿/g, '').toLowerCase() + ' (del 1 al 31)');
          datos[c.id] = valor;
        });
        const error = form.querySelector('.formulario__error');
        if (faltan.length) {
          error.textContent = 'Falta: ' + faltan.join(', ') + '.';
          error.hidden = false;
          return;
        }
        if (tipo === 'pago' && datos.tipo === 'prestamo' && datos.cuotas && (datos.pagadas || 0) >= datos.cuotas) {
          error.textContent = 'Si ya pagaste todas las cuotas, ese préstamo está terminado.';
          error.hidden = false;
          return;
        }
        if (tipo === 'clase' && (datos.horarios ? Object.values(datos.horarios).some((h) => h.fin <= h.inicio) : datos.fin <= datos.inicio)) {
          error.textContent = 'La hora de terminar debe ser después de la de empezar.';
          error.hidden = false;
          return;
        }
        Orbita.app.cerrarHoja();
        if (opciones.antes) opciones.antes();
        let nuevo;
        if (tipo === 'pago') Object.assign(datos, Orbita.almacen.normalizarPago(datos));
        if (existente) Orbita.almacen.actualizar(def.coleccion, existente.id, datos);
        else if (tipo === 'gasto') nuevo = Orbita.almacen.registrarGasto(datos); // le resta a su bolsillo
        else if (tipo === 'meta') nuevo = Orbita.almacen.agregar('metas', Object.assign(datos, { ahorrado: 0 }));
        else nuevo = Orbita.almacen.agregar(def.coleccion, datos);
        // Una deuda, pago o meta nueva: si tienes dinero libre, te ofrece apartar
        if (tipo === 'pago' && !existente && datos.monto > 0 && Orbita.finanzas) setTimeout(() => Orbita.finanzas.ofrecerApartar(), 60);
        if (tipo === 'meta' && !existente && Orbita.finanzas) setTimeout(() => Orbita.finanzas.ofrecerMeta(nuevo.id), 60);
        if (alGuardar) alGuardar(nuevo);
      });
    });
  }
};
