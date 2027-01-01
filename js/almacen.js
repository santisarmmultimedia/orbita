/* Órbita · almacen.js
   Un solo lugar para tus datos: clases, eventos, tareas, pagos, gastos, bolsillos y cronómetro.
   Ya no hay cuentas de banco: tu dinero es la suma de tus bolsillos y los movimientos los haces tú en tu banco.
   Mi día, Agenda y Finanzas leen y escriben aquí. Todo se guarda en el celular. */

window.Orbita = window.Orbita || {};

// Evita que un texto escrito por ti rompa la página (por ejemplo si tiene < o >)
Orbita.esc = (texto) => String(texto == null ? '' : texto)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

Orbita.almacen = {
  COLECCIONES: ['clases', 'eventos', 'tareas', 'pagos', 'gastos', 'ingresos', 'metas', 'sesiones', 'planes', 'tareasBanco', 'movimientos', 'pagados'],

  // Bolsillos: partes de tu dinero con un uso (el dinero real está en tu banco; tú lo mueves)
  BOLSILLOS_BASE: [
    { id: 'ahorro', nombre: 'Ahorro' },
    { id: 'pagos', nombre: 'Pagos y deudas' },
    { id: 'transporte', nombre: 'Transporte' },
    { id: 'salidas', nombre: 'Salidas' },
    { id: 'metas', nombre: 'Metas' },
    { id: 'libre', nombre: 'Libre' }
  ],
  // Tus bolsillos: los de siempre + los que tú crees (van antes de Libre)
  // Quita símbolos que podrían romper la página (seguridad) y deja nombres cortos
  limpiarNombre(t) {
    return String(t == null ? '' : t).replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  },

  get BOLSILLOS() {
    const extra = Orbita.datos.leer('bolsillos-extra', []).map((e) => ({ id: e.id, nombre: this.limpiarNombre(e.nombre), pct: e.pct, semana: e.semana, propio: true }));
    const ocultos = this.ocultos_();
    const base = this.BOLSILLOS_BASE.filter((x) => x.id !== 'libre' && !ocultos.includes(x.id));
    return base.concat(extra, this.BOLSILLOS_BASE.filter((x) => x.id === 'libre'));
  },

  // Transporte y Salidas son sugeridos: cada persona decide si los quiere
  OCULTABLES: ['transporte', 'salidas'],
  ocultos_() { return Orbita.datos.leer('bolsillos-ocultos', []).filter((id) => this.OCULTABLES.includes(id)); },
  tieneBolsillo(id) { return this.BOLSILLOS.some((x) => x.id === id); },

  // Quitar (su dinero pasa a Libre) o volver a poner un bolsillo sugerido
  ocultarBolsillo(id, ocultar) {
    if (!this.OCULTABLES.includes(id)) return;
    const lista = this.ocultos_().filter((x) => x !== id);
    if (ocultar) {
      const b = Orbita.datos.leer('bolsillos', {});
      const tenia = Number(b[id]) || 0;
      if (tenia) {
        b.libre = (Number(b.libre) || 0) + tenia;
        b[id] = 0;
        Orbita.datos.guardar('bolsillos', b);
        this.anotar('movio', 'Bolsillo quitado: su dinero pasó a Libre', tenia, { [id]: -tenia, libre: tenia });
      }
      lista.push(id);
    }
    Orbita.datos.guardar('bolsillos-ocultos', lista);
    window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: { coleccion: 'bolsillos' } }));
  },

  // Categorías de gasto y de qué bolsillo se descuentan.
  // Si creas un bolsillo con el nombre de una categoría (ej. Comida), esos gastos salen de él.
  get CATEGORIAS() {
    const extra = Orbita.datos.leer('bolsillos-extra', []).map((e) => Object.assign({}, e, { nombre: this.limpiarNombre(e.nombre) }));
    const igual = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
    const base = this.CATEGORIAS_BASE.map((c) => {
      const e = extra.find((x) => igual(x.nombre, c.nombre));
      return e ? Object.assign({}, c, { bolsillo: e.id }) : c;
    });
    const nuevas = extra.filter((e) => !base.some((c) => igual(c.nombre, e.nombre))).map((e) => ({ id: e.id, nombre: e.nombre, bolsillo: e.id }));
    const ocultos = this.ocultos_();
    return base.slice(0, 5).concat(nuevas, base.slice(5)).map((c) => (ocultos.includes(c.bolsillo) ? Object.assign({}, c, { bolsillo: 'libre' }) : c));
  },

  CATEGORIAS_BASE: [
    { id: 'comida', nombre: 'Comida', bolsillo: 'libre' },
    { id: 'transporte', nombre: 'Transporte', bolsillo: 'transporte' },
    { id: 'salidas', nombre: 'Salidas', bolsillo: 'salidas' },
    { id: 'pagos', nombre: 'Pagos', bolsillo: 'pagos' },
    { id: 'compras', nombre: 'Compras', bolsillo: 'libre' },
    { id: 'otro', nombre: 'Otro', bolsillo: 'libre' }
  ],
  DIAS_CORTOS: ['D', 'L', 'M', 'M', 'J', 'V', 'S'],
  DIAS: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],

  /* ---------- Leer y guardar ---------- */

  todos(coleccion) {
    return Orbita.datos.leer('c:' + coleccion, []);
  },

  guardarTodos(coleccion, lista) {
    Orbita.datos.guardar('c:' + coleccion, lista);
    // Avisa a la pantalla para que se vuelva a dibujar
    window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: { coleccion } }));
  },

  agregar(coleccion, objeto) {
    const nuevo = Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }, objeto);
    this.guardarTodos(coleccion, this.todos(coleccion).concat(nuevo));
    return nuevo;
  },

  actualizar(coleccion, id, cambios) {
    this.guardarTodos(coleccion, this.todos(coleccion).map((x) => (x.id === id ? Object.assign({}, x, cambios) : x)));
  },

  quitar(coleccion, id) {
    const meta = coleccion === 'metas' ? this.todos('metas').find((x) => x.id === id) : null;
    this.guardarTodos(coleccion, this.todos(coleccion).filter((x) => x.id !== id));
    if (meta) this.devolverMeta(meta);
  },

  /* ---------- Fechas y formatos ---------- */

  // 'AAAA-MM-DD' en la hora de tu celular
  fecha(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },

  aFecha(texto, hora = '00:00') {
    const [a, m, d] = texto.split('-').map(Number);
    const [h, min] = hora.split(':').map(Number);
    return new Date(a, m - 1, d, h, min);
  },

  diasEntre(desde, hasta) {
    return Math.round((this.aFecha(hasta) - this.aFecha(desde)) / 86400000);
  },

  // Los últimos 7 días (del más viejo a hoy)
  semana() {
    const dias = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      dias.push({ fecha: this.fecha(d), letra: this.DIAS_CORTOS[d.getDay()] });
    }
    return dias;
  },

  // '14:30' → '2:30 p. m.'  ·  '14:00' → '2 p. m.'
  hora(texto) {
    if (!texto) return '';
    const [h, m] = texto.split(':').map(Number);
    const h12 = h % 12 || 12;
    return `${h12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'a. m.' : 'p. m.'}`;
  },

  // '2026-12-20' → '20 dic'
  fechaCorta(texto) {
    return this.aFecha(texto).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }).replace('.', '');
  },

  // Cuándo es, en palabras: hoy, mañana, en 3 días, hace 2 días
  cuando(texto) {
    const dias = this.diasEntre(this.fecha(), texto);
    if (dias === 0) return 'hoy';
    if (dias === 1) return 'mañana';
    if (dias === -1) return 'ayer';
    return dias > 0 ? `en ${dias} días` : `hace ${-dias} días`;
  },

  // ¿Están ocultos los montos? (botón del ojo)
  ocultos() {
    return Boolean(Orbita.ajustes && Orbita.ajustes.valores && Orbita.ajustes.valores.ocultarMontos);
  },

  dinero(n) {
    if (this.ocultos()) return '$\u00a0•••••';
    return this.dineroCampo(n);
  },

  // Para los campos donde escribes: nunca se oculta
  dineroCampo(n) {
    return '$\u00a0' + Math.round(n).toLocaleString('es-CO'); // espacio que no se parte: el $ no queda solo en una línea
  },

  dineroCorto(n) {
    if (this.ocultos()) return '$\u00a0•••';
    const a = Math.abs(n);
    if (a >= 1e9) return '$\u00a0' + Math.round(n / 1e6).toLocaleString('es-CO') + '\u00a0M'; // ej. $ 1.250 M
    if (a >= 1e6) return '$\u00a0' + (n / 1e6).toFixed(2).replace(/\.?0+$/, '').replace('.', ',') + '\u00a0M';
    if (a >= 1e4) return '$\u00a0' + Math.round(n / 1000) + '\u00a0mil';
    return this.dinero(n);
  },

  minutos(n) {
    n = Math.round(n);
    if (n < 60) return `${n} min`;
    const h = Math.floor(n / 60), m = n % 60;
    return m ? `${h} h ${m} min` : `${h} h`;
  },

  /* ---------- Agenda ---------- */

  /* ---------- Semestre: las clases solo salen entre estas fechas ---------- */

  semestre() { return Orbita.datos.leer('semestre', null); },

  guardarSemestre(s) {
    Orbita.datos.guardar('semestre', s);
    window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: { coleccion: 'semestre' } }));
  },

  // Nuevo semestre: las clases de ahora pasan a "Semestres anteriores" (no se borran)
  nuevoSemestre(nuevo) {
    const viejo = this.semestre() || { nombre: 'Semestre anterior', inicio: '', fin: this.fecha() };
    const archivo = this.todos('clasesArchivo').concat(this.todos('clases').map((c) => Object.assign({}, c, { semestre: viejo })));
    Orbita.datos.guardar('c:clasesArchivo', archivo);
    Orbita.datos.guardar('semestre', nuevo);
    this.guardarTodos('clases', []);
  },

  // Vuelve a usar una clase de un semestre anterior
  reusarClase(id) {
    const c = this.todos('clasesArchivo').find((x) => x.id === id);
    if (!c) return;
    const copia = Object.assign({}, c);
    delete copia.id; delete copia.semestre;
    return this.agregar('clases', copia);
  },

  // ¿Cuántos días faltan para que termine el semestre? (null si no hay fechas)
  diasFinSemestre() {
    const s = this.semestre();
    return s && s.fin ? this.diasEntre(this.fecha(), s.fin) : null;
  },

  // Horario de una clase para un día (puede ser distinto cada día)
  horarioDe(c, dia) {
    const h = c.horarios && c.horarios[dia];
    return h ? { inicio: h.inicio, fin: h.fin, aula: h.aula || '' } : { inicio: c.inicio, fin: c.fin, aula: c.aula };
  },

  // Minutos de clase a la semana (sumando el horario de cada día)
  minutosClase(c) {
    return (c.dias || []).reduce((a, d) => { const h = this.horarioDe(c, d); return a + Math.max(0, this.aMinutos(h.fin) - this.aMinutos(h.inicio)); }, 0);
  },

  // Clases, eventos y tareas planeadas de un día, ordenados por hora
  delDia(fechaTexto) {
    const dia = this.aFecha(fechaTexto).getDay();
    const sem = this.semestre();
    const enSemestre = !sem || (fechaTexto >= sem.inicio && fechaTexto <= sem.fin); // en vacaciones no hay clases
    const clases = (enSemestre ? this.todos('clases') : [])
      .filter((c) => (c.dias || []).includes(dia))
      .map((c) => { const h = this.horarioDe(c, dia); return { tipo: 'clase', coleccion: 'clases', id: c.id, titulo: c.nombre, inicio: h.inicio, fin: h.fin, lugar: h.aula, fecha: fechaTexto }; });
    const eventos = this.todos('eventos')
      .filter((e) => this.ocurreEl(e, fechaTexto))
      .map((e) => ({ tipo: e.tipo || 'otro', coleccion: 'eventos', id: e.id, titulo: e.titulo, inicio: e.hora || '', fin: e.hora ? this.sumarMinutos(e.hora, 60) : '', fecha: fechaTexto }));
    const tareas = this.todos('tareas');
    const planes = this.todos('planes')
      .filter((p) => p.fecha === fechaTexto)
      .map((p) => ({ p, t: tareas.find((t) => t.id === p.tareaId) }))
      .filter(({ t }) => t)
      .map(({ p, t }) => ({ tipo: 'tarea', coleccion: 'planes', id: p.id, tareaId: t.id, hecha: t.hecha, titulo: t.titulo, inicio: p.inicio, fin: p.fin, fecha: fechaTexto }));
    const google = Orbita.calendario ? Orbita.calendario.delDia(fechaTexto) : []; // tu Google Calendar
    return clases.concat(eventos, planes, google).sort((a, b) => (a.inicio || '99').localeCompare(b.inicio || '99'));
  },

  // ¿Este evento pasa este día? (una vez, cada semana o cada mes)
  ocurreEl(e, fechaTexto) {
    if (e.fecha === fechaTexto) return true;
    if (!e.repite || e.repite === 'no' || fechaTexto < e.fecha) return false;
    const a = this.aFecha(e.fecha), b = this.aFecha(fechaTexto);
    if (e.repite === 'semana') return a.getDay() === b.getDay();
    if (e.repite === 'mes') return a.getDate() === b.getDate();
    return false;
  },

  // Próxima vez que pasa un evento (desde hoy), o null
  proximaVez(e) {
    const hoy = this.fecha();
    if (!e.repite || e.repite === 'no') return e.fecha >= hoy ? e.fecha : null;
    for (let i = 0; i <= 62; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const f = this.fecha(d);
      if (this.ocurreEl(e, f)) return f;
    }
    return null;
  },

  // '14:30' + 90 → '16:00'
  sumarMinutos(hora, minutos) {
    const [h, m] = hora.split(':').map(Number);
    const t = Math.min(23 * 60 + 59, h * 60 + m + minutos);
    return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  },

  aMinutos(hora) {
    const [h, m] = hora.split(':').map(Number);
    return h * 60 + m;
  },

  // Huecos libres de un día entre 7 a. m. y 10 p. m. (hoy: desde ahora). [{ inicio, fin, minutos }]
  libres(fechaTexto, minimo = 30) {
    const DIA_INICIO = 7 * 60, DIA_FIN = 22 * 60;
    let desde = DIA_INICIO;
    if (fechaTexto === this.fecha()) {
      const ahora = new Date();
      desde = Math.max(desde, Math.ceil((ahora.getHours() * 60 + ahora.getMinutes()) / 15) * 15);
    }
    if (fechaTexto < this.fecha()) return [];
    const ocupado = this.delDia(fechaTexto).filter((x) => x.inicio && x.fin)
      .map((x) => [this.aMinutos(x.inicio), this.aMinutos(x.fin)]).sort((a, b) => a[0] - b[0]);
    const huecos = [];
    let cursor = desde;
    ocupado.forEach(([i, f]) => {
      if (i - cursor >= minimo && cursor < DIA_FIN) huecos.push([cursor, Math.min(i, DIA_FIN)]);
      cursor = Math.max(cursor, f);
    });
    if (DIA_FIN - cursor >= minimo) huecos.push([cursor, DIA_FIN]);
    const texto = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
    return huecos.filter(([i, f]) => f - i >= minimo).map(([i, f]) => ({ inicio: texto(i), fin: texto(f), minutos: f - i }));
  },

  // Cuánto tardas de verdad comparado con lo que calculas (1 = justo, 1.5 = te demoras más)
  factorTiempo() {
    const sesiones = this.todos('sesiones');
    let estimado = 0, real = 0, cuantas = 0;
    this.todos('tareas').filter((t) => t.hecha && t.duracion).forEach((t) => {
      const minutos = sesiones.filter((s) => s.tareaId === t.id).reduce((a, s) => a + (s.fin - s.inicio) / 60000, 0);
      if (minutos > 0) { estimado += t.duracion; real += minutos; cuantas++; }
    });
    return { factor: cuantas ? Math.max(0.5, Math.min(3, real / estimado)) : 1, cuantas };
  },

  // Propone huecos para hacer una tarea antes de su fecha (o en los próximos 7 días)
  sugerirHuecos(tarea, cuantos = 3) {
    const minutos = Math.round(((tarea.duracion || 60) * this.factorTiempo().factor) / 15) * 15;
    const ideas = [];
    for (let i = 0; i <= 14 && ideas.length < cuantos; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const fecha = this.fecha(d);
      if (tarea.fecha && fecha > tarea.fecha) break;
      const hueco = this.libres(fecha, minutos)[0];
      if (hueco) ideas.push({ fecha, inicio: hueco.inicio, fin: this.sumarMinutos(hueco.inicio, minutos), minutos });
      if (!tarea.fecha && i >= 7) break;
    }
    return ideas;
  },

  // Lo que viene desde ahora (clases y eventos), hasta 7 días adelante
  proximos(cuantos = 3) {
    const ahora = new Date();
    const lista = [];
    for (let i = 0; i <= 7 && lista.length < cuantos; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      this.delDia(this.fecha(d)).forEach((x) => {
        const empieza = this.aFecha(x.fecha, x.inicio || '23:59');
        const termina = x.fin ? this.aFecha(x.fecha, x.fin) : empieza;
        if (termina >= ahora) lista.push(Object.assign({ empieza, termina, dentro: i, enCurso: empieza <= ahora }, x));
      });
    }
    return lista.slice(0, cuantos);
  },

  /* ---------- Finanzas ---------- */

  // Todo tu dinero = la suma de tus bolsillos
  totalCuentas() {
    return Object.values(this.bolsillos()).reduce((a, n) => a + n, 0);
  },

  // Antes había cuentas de banco: su dinero pasa al bolsillo Libre (una sola vez)
  migrarCuentas() {
    const cuentas = Orbita.datos.leer('c:cuentas', null);
    if (!cuentas) return;
    const b = this.bolsillos();
    const antes = cuentas.reduce((a, c) => a + (Number(c.saldo) || 0), 0);
    const repartido = Object.values(b).reduce((a, n) => a + n, 0);
    if (antes > repartido) { b.libre += antes - repartido; this.guardarBolsillos(b); }
    Orbita.datos.borrar('c:cuentas');
  },

  // Guarda el total de cada día para la gráfica de "Dinero total"
  anotarTotal() {
    const historial = Orbita.datos.leer('historial-dinero', {});
    historial[this.fecha()] = this.totalCuentas();
    Orbita.datos.guardar('historial-dinero', historial);
  },

  totalesSemana() {
    const historial = Orbita.datos.leer('historial-dinero', {});
    const fechas = Object.keys(historial).sort();
    return this.semana().map(({ fecha }) => {
      const antes = fechas.filter((f) => f <= fecha);
      return antes.length ? historial[antes[antes.length - 1]] : 0;
    });
  },

  /* ---------- Tipos de pago ---------- */

  TIPOS_PAGO: {
    tarjeta: { nombre: 'Tarjeta de crédito', icono: 'tarjeta' },
    prestamo: { nombre: 'Préstamo o crédito', icono: 'banco' },
    servicio: { nombre: 'Servicio o factura', icono: 'rayo' },
    suscripcion: { nombre: 'Suscripción', icono: 'play' },
    persona: { nombre: 'Deuda con una persona', icono: 'persona' },
    otro: { nombre: 'Otro', icono: 'reloj' }
  },
  tipoPago(p) { return this.TIPOS_PAGO[p && p.tipo] ? p.tipo : 'otro'; },

  // La próxima vez que llega un día del mes (si el mes no lo tiene, su último día), desde una fecha
  proximoDiaMes(dia, desde, incluirHoy = true) {
    const d = this.aFecha(desde || this.fecha());
    const ultimo = (x) => new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
    const enMes = (x) => Math.min(dia, ultimo(x));
    if (d.getDate() < enMes(d) || (incluirHoy && d.getDate() === enMes(d))) { d.setDate(enMes(d)); return this.fecha(d); }
    d.setDate(1); d.setMonth(d.getMonth() + 1); d.setDate(enMes(d));
    return this.fecha(d);
  },

  // Tarjeta: si compras hoy, ¿cuándo lo pagas? (en el límite que sigue al próximo corte)
  compraHoyPaga(p, hoy) {
    if (!p.corte || !p.limite) return null;
    const corte = this.proximoDiaMes(p.corte, hoy || this.fecha(), true);
    return this.proximoDiaMes(p.limite, corte, false);
  },
  proximoCorte(p) { return p.corte ? this.proximoDiaMes(p.corte) : null; },

  // Tarjeta: intereses aproximados de un mes si pagas solo el mínimo (tasa efectiva anual)
  interesMinimo(p) {
    if (!p.tasa || !p.minimo || p.monto <= p.minimo) return 0;
    const mensual = Math.pow(1 + p.tasa / 100, 1 / 12) - 1;
    return Math.round((p.monto - p.minimo) * mensual / 100) * 100;
  },

  // Deja un pago listo según su tipo: fechas, si se repite, cuotas
  normalizarPago(d) {
    const p = Object.assign({}, d);
    p.tipo = this.TIPOS_PAGO[p.tipo] ? p.tipo : 'otro';
    p.monto = Math.max(0, Math.round(Number(p.monto) || 0));
    const num = (v, min, max) => { const n = Math.round(Number(v)); return n >= min && n <= max ? n : null; };
    const limpiar = (...campos) => campos.forEach((c) => { p[c] = undefined; }); // undefined: al guardar se borra
    if (p.tipo === 'tarjeta') {
      p.corte = num(p.corte, 1, 31);
      p.limite = num(p.limite, 1, 31);
      p.minimo = Math.max(0, Math.round(Number(p.minimo) || 0)) || null;
      p.tasa = Number(String(p.tasa || '').replace(',', '.')) || null;
      p.mensual = true;
      if (p.limite) { p.fecha = this.proximoDiaMes(p.limite); p.diaMes = p.limite; }
      limpiar('cuotas', 'pagadas', 'variable', 'cada', 'sinFecha');
    } else if (p.tipo === 'prestamo') {
      p.cuotas = num(p.cuotas, 1, 600);
      p.pagadas = Math.min(num(p.pagadas, 0, 600) || 0, (p.cuotas || 1) - 1);
      p.mensual = true;
      limpiar('corte', 'limite', 'minimo', 'tasa', 'variable', 'cada', 'sinFecha');
    } else if (p.tipo === 'servicio') {
      p.variable = Boolean(p.variable);
      p.mensual = true;
      limpiar('corte', 'limite', 'minimo', 'tasa', 'cuotas', 'pagadas', 'cada', 'sinFecha');
    } else if (p.tipo === 'suscripcion') {
      p.cada = p.cada === 'ano' ? 'ano' : 'mes';
      p.mensual = p.cada === 'mes';
      if (!p.revisada) p.revisada = this.fecha();
      limpiar('corte', 'limite', 'minimo', 'tasa', 'cuotas', 'pagadas', 'variable', 'sinFecha');
    } else if (p.tipo === 'persona') {
      // Sin fecha fija: se reparte en unos 6 meses, sin afán
      p.sinFecha = !p.fecha;
      if (p.sinFecha) { const f = this.aFecha(this.fecha()); f.setMonth(f.getMonth() + 6); p.fecha = this.fecha(f); }
      p.mensual = false;
      limpiar('corte', 'limite', 'minimo', 'tasa', 'cuotas', 'pagadas', 'variable', 'cada');
    } else {
      limpiar('corte', 'limite', 'minimo', 'tasa', 'cuotas', 'pagadas', 'variable', 'cada', 'sinFecha');
    }
    return p;
  },

  // Detalle corto de un pago según su tipo (para listas)
  detallePago(p) {
    const t = this.tipoPago(p);
    if (t === 'tarjeta') {
      const partes = [];
      if (p.corte) partes.push(`Corte el ${p.corte}`);
      if (p.limite) partes.push(`pagar antes del ${this.fechaCorta(p.fecha)}`);
      return partes.join(' · ') || 'Tarjeta de crédito';
    }
    if (t === 'prestamo') return p.cuotas ? `Cuota ${Math.min(p.cuotas, (p.pagadas || 0) + 1)} de ${p.cuotas} · terminas en ${this.mesAno(this.finPrestamo(p))}` : 'Préstamo · cada mes';
    if (t === 'servicio') return p.variable ? 'Aproximado · el monto cambia cada mes' : 'Cada mes';
    if (t === 'suscripcion') return `Te cuesta ${this.dineroCorto(p.cada === 'ano' ? p.monto : p.monto * 12)} al año`;
    if (t === 'persona') return 'Puedes abonar de a poquito';
    return p.mensual ? 'Cada mes' : '';
  },
  finPrestamo(p) {
    const d = this.aFecha(p.fecha);
    d.setMonth(d.getMonth() + Math.max(0, (p.cuotas || 1) - (p.pagadas || 0) - 1));
    return this.fecha(d);
  },
  mesAno(f) { const d = this.aFecha(f); return ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][d.getMonth()] + ' ' + d.getFullYear(); },

  // Lo que hay que pagar (una tarjeta al día, en $ 0, no cuenta)
  pagosPendientes() {
    return this.todos('pagos').filter((p) => p.monto > 0).sort((a, b) => a.fecha.localeCompare(b.fecha));
  },

  // El mismo día el mes (o el año) que sigue; si ese mes no lo tiene, el último día
  siguienteFecha(pago, meses = 1) {
    const d = this.aFecha(pago.fecha);
    const ultimoDe = (x) => new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
    // diaMes solo vale si la fecha actual salió de él (si cambiaste la fecha a mano, manda la nueva)
    const dia = pago.diaMes && d.getDate() === Math.min(pago.diaMes, ultimoDe(d)) ? pago.diaMes : d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + meses);
    d.setDate(Math.min(dia, ultimoDe(d)));
    return { fecha: this.fecha(d), diaMes: dia };
  },

  // "Ya pagué": cada tipo sigue a su manera. Queda anotado como gasto y se puede deshacer.
  // cuanto: para la tarjeta, 'minimo' si pagaste solo el mínimo
  marcarPagado(id, cuanto) {
    const pago = this.todos('pagos').find((p) => p.id === id);
    if (!pago) return null;
    const t = this.tipoPago(pago);
    const pagaste = t === 'tarjeta' && cuanto === 'minimo' && pago.minimo ? Math.min(pago.minimo, pago.monto) : pago.monto;
    Orbita.datos.guardar('c:pagados', this.todos('pagados').concat({ id: Date.now().toString(36), nombre: pago.nombre, monto: pagaste, vencia: pago.fecha, fecha: this.fecha(), antes: pago }));
    this.registrarGasto({ descripcion: pago.nombre, monto: pagaste, categoria: 'pagos', fecha: this.fecha(), deUnPago: true });
    let resultado = 'listo';
    if (t === 'tarjeta') {
      // Pagaste todo: queda al día hasta el próximo extracto. El mínimo: queda lo que falta para el otro mes.
      const sig = pago.limite ? { fecha: this.proximoDiaMes(pago.limite, pago.fecha, false), diaMes: pago.limite } : this.siguienteFecha(pago);
      this.actualizar('pagos', id, Object.assign({ monto: pago.monto - pagaste }, sig));
      resultado = pago.monto - pagaste > 0 ? 'queda' : 'al-dia';
    } else if (t === 'prestamo' && pago.cuotas) {
      const pagadas = (pago.pagadas || 0) + 1;
      if (pagadas >= pago.cuotas) { this.quitar('pagos', id); resultado = 'terminado'; }
      else { this.actualizar('pagos', id, Object.assign({ pagadas }, this.siguienteFecha(pago))); resultado = 'otro-mes'; }
    } else if (t === 'suscripcion' && pago.cada === 'ano') {
      this.actualizar('pagos', id, this.siguienteFecha(pago, 12));
      resultado = 'otro-ano';
    } else if (pago.mensual) {
      this.actualizar('pagos', id, this.siguienteFecha(pago));
      resultado = 'otro-mes';
    } else {
      this.quitar('pagos', id);
    }
    if (resultado === 'otro-mes' || resultado === 'otro-ano') this.actualizar('pagos', id, { pagadoEl: this.fecha() });
    this.bajarApartado(id, pagaste);
    return resultado;
  },

  // Pago que se repite y ya pagaste: el botón Pagué vuelve cuando falten 10 días o menos
  recienPagado(p) {
    return !!(p && p.pagadoEl && !p.sinFecha && p.fecha && this.diasEntre(this.fecha(), p.fecha) > 10);
  },

  bajarApartado(id, monto) {
    const p = this.todos('pagos').find((x) => x.id === id);
    if (p && p.apartado) this.actualizar('pagos', id, { apartado: Math.max(0, p.apartado - monto) });
  },

  // Abonar una parte (deudas con personas, tarjetas, otras): baja lo que debes
  abonar(id, monto) {
    const pago = this.todos('pagos').find((p) => p.id === id);
    monto = Math.round(Number(monto) || 0);
    if (!pago || monto <= 0) return null;
    monto = Math.min(monto, pago.monto);
    Orbita.datos.guardar('c:pagados', this.todos('pagados').concat({ id: Date.now().toString(36), nombre: pago.nombre, monto, vencia: pago.fecha, fecha: this.fecha(), antes: pago }));
    this.registrarGasto({ descripcion: 'Abono: ' + pago.nombre, monto, categoria: 'pagos', fecha: this.fecha(), deUnPago: true });
    const queda = pago.monto - monto;
    if (queda <= 0 && this.tipoPago(pago) !== 'tarjeta') { this.quitar('pagos', id); return 0; }
    this.actualizar('pagos', id, { monto: queda, apartado: Math.max(0, (pago.apartado || 0) - monto) });
    return queda;
  },

  /* ---------- Bolsillos, gastos e ingresos ---------- */

  bolsillos() {
    const guardado = Orbita.datos.leer('bolsillos', {});
    const b = {};
    this.BOLSILLOS.forEach((x) => { b[x.id] = Number(guardado[x.id]) || 0; });
    return b;
  },

  guardarBolsillos(b) {
    Orbita.datos.guardar('bolsillos', b);
    this.anotarTotal();
  },

  // Un gasto: le resta a su bolsillo
  registrarGasto(datos) {
    const categoria = this.CATEGORIAS.find((c) => c.id === datos.categoria) || this.CATEGORIAS[5];
    let bolsillo = datos.bolsillo || categoria.bolsillo;
    if (!this.tieneBolsillo(bolsillo)) bolsillo = 'libre'; // ese bolsillo ya no existe
    const b = this.bolsillos();
    const r = this.sacar(b, bolsillo, datos.monto);
    this.guardarBolsillos(b);
    this.avisarFalta(r, bolsillo);
    const gasto = this.agregar('gastos', Object.assign({ fecha: this.fecha() }, datos, { categoria: categoria.id, bolsillo, falto: r.falta }));
    const cambios = {};
    Object.entries(r.usados).forEach(([id, m]) => { cambios[id] = -m; });
    this.anotar(datos.deUnPago ? 'pago' : 'salio', datos.descripcion, datos.monto, cambios, { refId: gasto.id, categoria: categoria.id, fecha: gasto.fecha });
    return gasto;
  },

  /* ---------- Reparto que tú ajustas y bolsillos propios ---------- */

  reparto() {
    return Object.assign({ transporte: 15, salidas: 15, metas: 10 }, Orbita.datos.leer('reparto', {}));
  },

  guardarReparto(r) {
    Orbita.datos.guardar('reparto', r);
    window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: { coleccion: 'reparto' } }));
  },

  agregarBolsillo(nombre, pct, semana) {
    const extra = Orbita.datos.leer('bolsillos-extra', []);
    nombre = this.limpiarNombre(nombre);
    if (!nombre) return;
    const nuevo = { id: 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), nombre, pct: Number(pct) || 0 };
    if (semana > 0) nuevo.semana = Math.round(semana);
    extra.push(nuevo);
    Orbita.datos.guardar('bolsillos-extra', extra);
    window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: { coleccion: 'bolsillos' } }));
  },

  cambiarPctBolsillo(id, pct) {
    // Si lo cambias a %, deja de usar el monto por semana del test
    Orbita.datos.guardar('bolsillos-extra', Orbita.datos.leer('bolsillos-extra', []).map((e) => {
      if (e.id !== id) return e;
      const n = Object.assign({}, e, { pct: Number(pct) || 0 });
      if (Number(pct) !== Number(e.pct)) delete n.semana;
      return n;
    }));
  },

  // Quitar un bolsillo propio: su dinero pasa a Libre
  quitarBolsillo(id) {
    const b = Orbita.datos.leer('bolsillos', {});
    const tenia = Number(b[id]) || 0;
    b.libre = (Number(b.libre) || 0) + tenia;
    delete b[id];
    Orbita.datos.guardar('bolsillos', b);
    Orbita.datos.guardar('bolsillos-extra', Orbita.datos.leer('bolsillos-extra', []).filter((e) => e.id !== id));
    if (tenia) this.anotar('movio', 'Bolsillo quitado: su dinero pasó a Libre', tenia, { [id]: -tenia, libre: tenia });
    window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: { coleccion: 'bolsillos' } }));
  },

  /* ---------- Colchón del ahorro ---------- */
  // El colchón es lo mínimo que no se toca (por defecto: lo que gastas en un mes).
  // Lo que sobra del colchón se puede usar para metas o deudas.

  colchon() {
    const fijo = Orbita.datos.leer('colchon', null);
    if (fijo !== null) return { monto: fijo, auto: false };
    const d = new Date();
    d.setDate(d.getDate() - 30);
    const desde = this.fecha(d);
    const mes = this.todos('gastos').filter((g) => g.fecha >= desde).reduce((a, g) => a + g.monto, 0);
    return { monto: Math.round(mes / 1000) * 1000, auto: true, sinDatos: mes === 0 };
  },

  guardarColchon(monto) {
    if (monto === null) Orbita.datos.borrar('colchon');
    else Orbita.datos.guardar('colchon', monto);
    window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: { coleccion: 'colchon' } }));
  },

  // ¿Hay ahorro de más (por encima del colchón) que sirva para una deuda o una meta? Una vez al mes.
  sugerenciaAhorro() {
    const mes = this.fecha().slice(0, 7);
    if (Orbita.datos.leer('ahorro-sugerido', '') === mes) return null;
    const c = this.colchon();
    if (c.sinDatos) return null; // aún no sé cuánto gastas
    const extra = Math.max(0, this.bolsillos().ahorro) - c.monto;
    if (extra < 1000) return null;
    const deuda = this.cobertura().find((p) => p.falta > 0);
    const meta = this.todos('metas').find((m) => m.ahorrado < m.precio);
    const destino = deuda ? { tipo: 'deuda', id: deuda.id, nombre: deuda.nombre, falta: deuda.falta }
      : meta ? { tipo: 'meta', id: meta.id, nombre: meta.nombre, falta: meta.precio - meta.ahorrado } : null;
    if (!destino) return null;
    const monto = Math.min(destino.falta, Math.max(1000, Math.round((extra * 0.5) / 1000) * 1000));
    return { destino, monto, extra, colchon: c, maximo: Math.min(extra, destino.falta) };
  },

  noUsarAhorroEsteMes() {
    Orbita.datos.guardar('ahorro-sugerido', this.fecha().slice(0, 7));
  },

  // Pasa del Ahorro a una deuda (bolsillo Pagos) o a una meta
  usarAhorro(destino, monto) {
    const b = this.bolsillos();
    monto = Math.min(monto, Math.max(0, b.ahorro));
    if (monto <= 0) return;
    b.ahorro -= monto;
    const a = destino.tipo === 'deuda' ? 'pagos' : 'metas';
    b[a] += monto;
    this.guardarBolsillos(b);
    if (a === 'metas') Orbita.datos.guardar('c:metas', this.todos('metas').map((m) => (m.id === destino.id ? this.sumarAMeta(m, monto) : m)));
    this.noUsarAhorroEsteMes();
    this.anotar('movio', `Del ahorro para ${destino.nombre}`, monto, { ahorro: -monto, [a]: monto }, a === 'metas' ? { metaId: destino.id } : {});
    this.agregar('tareasBanco', { texto: `Saca ${this.dinero(monto)} de tu ahorro para ${destino.nombre}`, hecho: false, fecha: this.fecha(), de: 'De tu ahorro extra' });
  },

  /* ---------- Borrar un movimiento del historial ---------- */
  // Devuelve todo como si no hubiera pasado: bolsillos, el gasto o ingreso, y si era un pago, la deuda vuelve.
  borrarMovimiento(id) {
    const m = this.historial().find((x) => x.id === id);
    if (!m) return;
    const b = this.bolsillos();
    Object.entries(m.cambios || {}).forEach(([k, v]) => { b[k] = (b[k] || 0) - v; });
    // Si algo queda en negativo (ya lo gastaste), se cubre con Libre y luego con los demás
    Object.keys(b).forEach((k) => {
      if (b[k] < 0) { const falta = -b[k]; b[k] = 0; this.sacar(b, 'libre', falta); }
    });
    Orbita.datos.guardar('bolsillos', b);
    this.anotarTotal();
    if (m.cambios && m.cambios.metas > 0) {
      if (m.metaId) Orbita.datos.guardar('c:metas', this.todos('metas').map((x) => (x.id === m.metaId ? Object.assign({}, x, { ahorrado: Math.max(0, x.ahorrado - m.cambios.metas) }) : x)));
      else this.bajarMetas(m.cambios.metas);
    }
    const ref = m.refId || (m.id.length > 1 && /^[ig]/.test(m.id) ? m.id.slice(1) : null);
    if (m.tipo === 'entro' && ref) Orbita.datos.guardar('c:ingresos', this.todos('ingresos').filter((x) => x.id !== ref));
    if ((m.tipo === 'salio' || m.tipo === 'pago') && ref) Orbita.datos.guardar('c:gastos', this.todos('gastos').filter((x) => x.id !== ref));
    if (m.tipo === 'pago') {
      const pagados = this.todos('pagados');
      const nombreM = m.texto.replace(/^Abono: /, '');
      const i = pagados.map((p) => p.nombre === nombreM && p.monto === m.monto).lastIndexOf(true);
      const pagado = i >= 0 ? pagados[i] : null;
      if (pagado) {
        Orbita.datos.guardar('c:pagados', pagados.filter((_, j) => j !== i));
        if (pagado.antes) {
          const otros = this.todos('pagos').filter((p) => p.id !== pagado.antes.id);
          Orbita.datos.guardar('c:pagos', otros.concat(pagado.antes));
          this.guardarTodos('movimientos', this.todos('movimientos').filter((x) => x.id !== id));
          return;
        }
        const mensual = this.todos('pagos').find((p) => p.nombre === pagado.nombre && p.mensual);
        if (mensual) Orbita.datos.guardar('c:pagos', this.todos('pagos').map((p) => (p.id === mensual.id ? Object.assign({}, p, { fecha: pagado.vencia }) : p)));
        else Orbita.datos.guardar('c:pagos', this.todos('pagos').concat({ id: 'p' + Date.now().toString(36), nombre: pagado.nombre, monto: pagado.monto, fecha: pagado.vencia }));
      }
    }
    this.guardarTodos('movimientos', this.todos('movimientos').filter((x) => x.id !== id));
  },

  /* ---------- Resumen del mes ---------- */

  resumenMes(atras = 0) {
    const c = this.cuenta('mes', atras);
    const antes = this.cuenta('mes', atras + 1);
    const porCategoria = this.CATEGORIAS.map((x) => [x.nombre, c.gastos.filter((g) => g.categoria === x.id).reduce((a, g) => a + g.monto, 0)])
      .filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
    const d = this.aFecha(c.desde);
    return { c, antes, porCategoria, nombre: d.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' }) };
  },

  /* ---------- Historial de movimientos ---------- */
  // tipo: entro · salio · pago · movio   ·   cambios: { bolsillo: +monto / -monto }

  anotar(tipo, texto, monto, cambios, extra = {}) {
    const lista = this.todos('movimientos');
    lista.push(Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), tipo, texto, monto, cambios, fecha: this.fecha(), hora: Date.now() }, extra));
    Orbita.datos.guardar('c:movimientos', lista); // sin avisar: quien llama ya avisa
  },

  // Todo el historial, del más nuevo al más viejo (incluye ingresos y gastos de antes del historial)
  historial() {
    const lista = this.todos('movimientos').slice();
    const conRef = new Set(lista.map((m) => m.refId).filter(Boolean));
    this.todos('ingresos').filter((i) => !conRef.has(i.id))
      .forEach((i) => lista.push({ id: 'i' + i.id, tipo: 'entro', texto: i.de || 'Llegó dinero', monto: i.monto, cambios: i.reparto || {}, fecha: i.fecha, hora: 0 }));
    this.todos('gastos').filter((g) => !conRef.has(g.id))
      .forEach((g) => lista.push({ id: 'g' + g.id, tipo: g.deUnPago ? 'pago' : 'salio', texto: g.descripcion, monto: g.monto, cambios: { [g.bolsillo || 'libre']: -g.monto }, categoria: g.categoria, fecha: g.fecha, hora: 0 }));
    return lista.sort((a, b) => b.fecha.localeCompare(a.fecha) || b.hora - a.hora);
  },

  // Pasa dinero de un bolsillo a otro (nunca más de lo que hay)
  moverBolsillo(de, a, monto) {
    const b = this.bolsillos();
    monto = Math.min(monto, Math.max(0, b[de]));
    if (monto <= 0 || de === a) return 0;
    b[de] -= monto;
    b[a] += monto;
    if (de === 'metas') this.bajarMetas(monto);
    this.guardarBolsillos(b);
    const nombre = (id) => this.BOLSILLOS.find((x) => x.id === id).nombre;
    this.anotar('movio', `De ${nombre(de)} a ${nombre(a)}`, monto, { [de]: -monto, [a]: monto });
    this.agregar('tareasBanco', { texto: `Mueve ${this.dinero(monto)} de ${nombre(de)} a ${nombre(a)}`, hecho: false, fecha: this.fecha(), de: 'Movimiento entre bolsillos' });
    return monto;
  },

  /* ---------- Deshacer ---------- */
  // Guarda cómo estaba todo lo de Finanzas para poder volver atrás
  CLAVES_FINANZAS: ['bolsillos', 'c:pagos', 'c:gastos', 'c:ingresos', 'c:metas', 'c:tareasBanco', 'c:movimientos', 'c:pagados', 'historial-dinero', 'ahorro-sugerido'],

  foto() {
    const f = {};
    this.CLAVES_FINANZAS.forEach((k) => { f[k] = Orbita.datos.leer(k, null); });
    return f;
  },

  restaurar(f) {
    Object.entries(f).forEach(([k, v]) => (v === null ? Orbita.datos.borrar(k) : Orbita.datos.guardar(k, v)));
    window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: { coleccion: 'finanzas' } }));
  },

  // Saca dinero sin dejar ningún bolsillo en negativo. Si el bolsillo no alcanza, sigue con los demás
  // en este orden (el Ahorro de último). Así el total de arriba siempre baja lo que gastaste.
  // Devuelve { usados: { bolsillo: monto }, falta } (falta = lo que no alcanzó con nada)
  get ORDEN_SACAR() {
    const propios = Orbita.datos.leer('bolsillos-extra', []).map((e) => e.id);
    return ['libre'].concat(propios, ['salidas', 'transporte', 'metas', 'pagos', 'ahorro']);
  },

  sacar(b, bolsillo, monto) {
    const usados = {};
    let resto = monto;
    [bolsillo].concat(this.ORDEN_SACAR.filter((x) => x !== bolsillo)).forEach((id) => {
      const sale = Math.min(Math.max(0, b[id]), resto);
      if (sale > 0) { b[id] -= sale; usados[id] = sale; resto -= sale; }
    });
    if (usados.metas) this.bajarMetas(usados.metas);
    return { usados, falta: resto };
  },

  // Si se usó dinero del bolsillo Metas, lo ahorrado en cada meta baja en proporción
  bajarMetas(monto) {
    const metas = this.todos('metas');
    const total = metas.reduce((a, m) => a + m.ahorrado, 0);
    if (!total) return;
    Orbita.datos.guardar('c:metas', metas.map((m) => Object.assign({}, m, { ahorrado: Math.max(0, m.ahorrado - (monto * m.ahorrado) / total) })));
  },

  avisarFalta(r, bolsillo) {
    if (!Orbita.app || !Orbita.app.avisar) return;
    const otros = Object.keys(r.usados).filter((id) => id !== bolsillo);
    const nombre = (id) => (this.BOLSILLOS.find((x) => x.id === id) || {}).nombre || id;
    let texto = '';
    if (otros.length) texto = 'Salió de ' + Object.entries(r.usados).map(([id, m]) => `${nombre(id)} ${this.dinero(m)}`).join(', ').replace(/, ([^,]*)$/, ' y $1') + '.';
    if (r.falta > 0) texto += ` Gastaste ${this.dinero(r.falta)} más de lo que tenías anotado.`;
    if (texto) Orbita.app.avisar(texto.trim());
  },

  // Arregla bolsillos que quedaron en negativo (versión anterior): los cubre con Libre
  arreglarNegativos() {
    const b = this.bolsillos();
    let cambio = false;
    this.BOLSILLOS.forEach(({ id }) => {
      if (id !== 'libre' && b[id] < 0) { b.libre += b[id]; b[id] = 0; cambio = true; }
    });
    if (b.libre < 0) { b.libre = 0; cambio = true; }
    if (cambio) Orbita.datos.guardar('bolsillos', b);
  },

  // Borra todo lo de Finanzas (no toca Agenda ni tareas)
  // Empezar de cero: qué borra cada parte (tu sesión, nombre, tema y Google Calendar se quedan)
  GRUPOS_CERO: {
    finanzas: { nombre: 'Finanzas', detalle: 'Dinero, bolsillos, gastos, ingresos, deudas, metas e historial' },
    agenda: { nombre: 'Agenda', detalle: 'Clases, eventos, tareas y cronómetro' },
    entretenimiento: { nombre: 'Entretenimiento', detalle: 'Películas, series y libros con sus estrellas' },
    midia: { nombre: 'Mi día y bloques', detalle: 'Orden y tamaño de los bloques de cada sección y avisos' }
  },

  clavesCero(grupo) {
    if (grupo === 'finanzas') return this.CLAVES_FINANZAS.concat(['bolsillos-extra', 'reparto', 'colchon', 'resumen-visto', 'c:cuentas']);
    if (grupo === 'agenda') return ['c:clases', 'c:clasesArchivo', 'semestre', 'c:eventos', 'c:tareas', 'c:planes', 'c:sesiones', 'cronometro'];
    if (grupo === 'entretenimiento') {
      const claves = ['c:entretenimiento', 'musica-ultimo']; // también el registro de música (Wrapped)
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k.startsWith('orbita:musica-mes:')) claves.push(k.slice('orbita:'.length));
      }
      return claves;
    }
    if (grupo === 'midia') {
      const claves = ['avisados'];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k.startsWith('orbita:bloques:')) claves.push(k.slice('orbita:'.length));
      }
      return claves;
    }
    return [];
  },

  // Cuántas cosas hay en cada parte (para mostrarlo antes de borrar)
  cuantosCero(grupo) {
    if (grupo === 'finanzas') return ['gastos', 'ingresos', 'pagos', 'metas', 'movimientos'].reduce((a, c) => a + this.todos(c).length, 0);
    if (grupo === 'agenda') return ['clases', 'eventos', 'tareas'].reduce((a, c) => a + this.todos(c).length, 0);
    if (grupo === 'entretenimiento') return this.todos('entretenimiento').length;
    return null;
  },

  async empezarDeCero(grupos) {
    grupos.forEach((g) => this.clavesCero(g).forEach((k) => Orbita.datos.borrar(k))); // también se borra en la nube
    if (Orbita.nube && Orbita.nube.usuario) Orbita.nube.subirAhora();
    window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: { coleccion: 'todo' } }));
  },

  reiniciarFinanzas() {
    this.CLAVES_FINANZAS.forEach((k) => Orbita.datos.borrar(k));
    window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: { coleccion: 'finanzas' } }));
  },

  // % de ahorro obligatorio según cuánto llegó
  porcentajeAhorro(monto) {
    return monto < 300000 ? 0.10 : monto <= 1000000 ? 0.15 : 0.20;
  },

  // Lo que gastaste en una categoría en los últimos 30 días
  gastado30(categoria) {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    const desde = this.fecha(d);
    return this.todos('gastos').filter((g) => g.categoria === categoria && g.fecha >= desde).reduce((a, g) => a + g.monto, 0);
  },

  // Pagos y deudas pendientes con cuánto tienen ya apartado (el bolsillo Pagos cubre primero lo que vence antes)
  // Primero lo que apartaste para cada pago en especial; lo demás del bolsillo se reparte por orden de fecha
  cobertura() {
    let apartado = Math.max(0, this.bolsillos().pagos);
    const lista = this.pagosPendientes();
    const propio = {};
    lista.forEach((p) => { const x = Math.min(apartado, p.monto, Math.max(0, p.apartado || 0)); propio[p.id] = x; apartado -= x; });
    return lista.map((p) => {
      const extra = Math.min(apartado, p.monto - propio[p.id]);
      apartado -= extra;
      const cubierto = propio[p.id] + extra;
      const dias = this.diasEntre(this.fecha(), p.fecha);
      return Object.assign({}, p, { cubierto, falta: p.monto - cubierto, dias });
    });
  },

  // Plata en Metas o en Pagos y deudas que no es de ninguna meta o pago (por ejemplo, de uno que borraste)
  sinDueno() {
    const b = this.bolsillos();
    const metas = this.todos('metas').reduce((a, m) => a + Math.max(0, m.ahorrado || 0), 0);
    const pagos = this.cobertura().reduce((a, p) => a + p.cubierto, 0);
    return { metas: Math.max(0, Math.round(b.metas - metas)), pagos: Math.max(0, Math.round(b.pagos - pagos)) };
  },

  // La plata sin dueño va a una meta o a Libre
  asignarSinDueno(bolsillo, destino) {
    const monto = this.sinDueno()[bolsillo];
    if (!monto) return 0;
    if (bolsillo === 'metas' && destino !== 'libre') {
      const meta = this.todos('metas').find((m) => m.id === destino);
      if (!meta) return 0;
      Orbita.datos.guardar('c:metas', this.todos('metas').map((m) => (m.id === destino ? this.sumarAMeta(m, monto) : m)));
      this.anotar('movio', `Asignado a ${meta.nombre}`, monto, {});
      window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: { coleccion: 'metas' } }));
      return monto;
    }
    if (bolsillo === 'pagos' && destino !== 'libre') {
      const pago = this.todos('pagos').find((p) => p.id === destino);
      if (!pago) return 0;
      this.actualizar('pagos', destino, { apartado: (pago.apartado || 0) + monto });
      return monto;
    }
    const b = this.bolsillos();
    b[bolsillo] -= monto; b.libre += monto;
    this.guardarBolsillos(b);
    this.anotar('movio', `De ${bolsillo === 'metas' ? 'Metas' : 'Pagos y deudas'} a Libre (sin dueño)`, monto, { [bolsillo]: -monto, libre: monto });
    return monto;
  },

  // Meta borrada: lo que tenía vuelve a Libre
  devolverMeta(meta) {
    const b = this.bolsillos();
    const monto = Math.min(Math.max(0, meta.ahorrado || 0), Math.max(0, b.metas));
    if (monto < 1) return;
    b.metas -= monto; b.libre += monto;
    this.guardarBolsillos(b);
    this.anotar('movio', `Volvió a Libre (borraste ${meta.nombre})`, monto, { metas: -monto, libre: monto });
  },

  // Cuánto tiene cada meta y cada pago dentro de su bolsillo (para mostrarlo dividido)
  partesDe(bolsillo) {
    if (bolsillo === 'metas') {
      const l = this.todos('metas').filter((m) => m.ahorrado > 0).map((m) => [m.nombre, Math.round(m.ahorrado)]);
      const sd = this.sinDueno().metas; if (sd) l.push(['Sin meta', sd]);
      return l;
    }
    if (bolsillo === 'pagos') {
      const l = this.cobertura().filter((p) => p.cubierto > 0).map((p) => [p.nombre, p.cubierto]);
      const sd = this.sinDueno().pagos; if (sd) l.push(['Sin pago', sd]);
      return l;
    }
    return [];
  },

  // Resumen de pagos y deudas: cuánto debes, cuánto está apartado y qué falta
  estadoDeudas() {
    const lista = this.cobertura();
    const suma = (l, campo) => l.reduce((a, p) => a + p[campo], 0);
    const urgentes = lista.filter((p) => p.dias <= 30);
    const sinCubrir = lista.filter((p) => p.falta > 0);
    return {
      lista,
      total: suma(lista, 'monto'),
      deudas: suma(lista.filter((p) => p.tipo === 'deuda'), 'monto'),
      apartado: suma(lista, 'cubierto'),
      falta: suma(lista, 'falta'),
      faltaUrgente: suma(urgentes, 'falta'),
      proxima: sinCubrir[0] || null
    };
  },

  // Cada cuánto te llega plata, en semanas (lo que dijiste en el test). Sin dato: cada mes
  semanasPorIngreso() {
    const p = Orbita.datos.leer('asistente-perfil', null) || {};
    return { semana: 1, quincena: 2, mes: 4.3 }[p.ingresoCada] || 4.3;
  },

  // Lo que gastas a la semana en algo: lo que dijiste en el test o lo que muestran tus gastos (el mayor)
  gastoSemanal(cat) {
    const p = Orbita.datos.leer('asistente-perfil', null) || {};
    const dicho = Number(p.gastoSemana && p.gastoSemana[cat]) || 0;
    return Math.max(dicho, this.gastado30(cat) / 4.3);
  },

  // Propone cómo repartir lo que llegó. Devuelve [{ id, nombre, monto, minimo, porque, desdeAhorro? }]
  // Orden: 1) lo necesario para vivir hasta que te vuelva a llegar plata (transporte y comida)
  // 2) ahorro (si no alcanza, baja antes que lo necesario) 3) pagos y deudas por partes, según cuántas
  // veces te llega plata antes de que venzan 4) gustos, tus bolsillos y metas 5) lo que sobra a Libre
  analizar(monto, opciones = {}) {
    const mil = (n) => Math.max(0, Math.round(n / 1000) * 1000);
    const milArriba = (n) => Math.max(0, Math.ceil(n / 1000) * 1000);
    const b = this.bolsillos();
    const config = this.reparto();
    const nombre = (id) => (this.BOLSILLOS.find((x) => x.id === id) || { nombre: id }).nombre;
    const sem = this.semanasPorIngreso();
    const periodo = sem === 1 ? 'esta semana' : sem === 2 ? 'esta quincena' : 'este mes';
    const perfil = Orbita.datos.leer('asistente-perfil', null) || {};
    let resto = monto;

    // 0. Un mínimo de ahorro (5 %) que no se lo come nada, salvo un pago que vence ya (y eso se avisa)
    const ahorroMin = monto >= 20000 ? Math.min(milArriba(monto * 0.05), monto) : 0;
    resto -= ahorroMin;

    // 1. Lo necesario para vivir: ninguna deuda se lo lleva. Sin datos todavía: 15 % transporte y 15 % comida
    const semTrans = this.tieneBolsillo('transporte') ? this.gastoSemanal('transporte') : 0;
    const semComida = this.gastoSemanal('comida');
    const necTrans = !this.tieneBolsillo('transporte') ? 0 : semTrans > 0 ? semTrans * sem - Math.max(0, b.transporte || 0) : monto * config.transporte / 100;
    const necComida = semComida > 0 ? semComida * sem - Math.max(0, b.libre || 0) : monto * 0.15;
    const transporte = Math.min(mil(necTrans), resto);
    resto -= transporte;
    const comida = Math.min(mil(necComida), resto); // se queda en Libre
    resto -= comida;

    // 2. Ahorro: el % de lo que llegó, con lo que queda después de lo necesario
    const pct = opciones.yaTenia ? 0.10 : this.porcentajeAhorro(monto);
    const ahorroIdeal = Math.max(ahorroMin, milArriba(monto * pct));
    const ahorroExtra = Math.min(ahorroIdeal - ahorroMin, resto);
    resto -= ahorroExtra;
    let ahorro = ahorroMin + ahorroExtra;
    const rango = monto < 300000 ? 'menos de $ 300.000' : monto <= 1000000 ? 'entre $ 300.000 y $ 1.000.000' : 'más de $ 1.000.000';
    let porqueAhorro = ahorro < ahorroIdeal ? `Debía ser ${Math.round(pct * 100)} % (${this.dinero(ahorroIdeal)}). ${ahorro > 0 ? 'Por lo necesario para vivir quedó el mínimo: 5 %' : 'Es muy poquita plata: primero va lo necesario para vivir'}`
      : opciones.yaTenia ? '10 % porque es dinero que ya tenías. Si no quieres ahorrar esta vez, bájalo con el −'
        : `${Math.round(pct * 100)} % porque llegaron ${rango}`;

    // 3. Pagos y deudas, por partes: si te llega plata 3 veces antes de que venza, apartas un tercio cada vez
    const veces = (p) => (p.dias <= 0 ? 1 : Math.floor(p.dias / (7 * sem)) + 1);
    const cuotas = this.cobertura().filter((p) => p.falta > 0).map((p) => {
      const n = veces(p);
      return { p, n, cuota: n === 1 ? p.falta : Math.min(p.falta, milArriba(p.falta / n)) };
    });
    const ya = cuotas.filter((c) => c.n === 1); // vencen antes de que te vuelva a llegar plata
    const necesitoYa = ya.reduce((a, c) => a + c.cuota, 0);
    const totalCuotas = cuotas.reduce((a, c) => a + c.cuota, 0);
    let paraPagos = Math.min(totalCuotas, resto);
    resto -= paraPagos;
    let faltaYa = Math.max(0, necesitoYa - paraPagos);
    let desdeAhorro = 0;
    if (faltaYa > 0) {
      // Lo que vence ya no alcanza: se usa el ahorro de esta plata y, si hace falta, el ahorro guardado
      const delNuevo = Math.min(ahorro, faltaYa);
      ahorro -= delNuevo; paraPagos += delNuevo; faltaYa -= delNuevo;
      desdeAhorro = Math.min(Math.max(0, b.ahorro), faltaYa);
      faltaYa -= desdeAhorro;
      if (delNuevo) porqueAhorro = `Bajó ${this.dinero(delNuevo)} para cubrir ${ya[0].p.nombre}, que vence ${this.cuando(ya[0].p.fecha)}`;
    }
    const textoCuota = (c) => (c.n === 1 ? `${this.dinero(c.cuota)} de ${c.p.nombre}, que vence ${this.cuando(c.p.fecha)}` : `${this.dinero(c.cuota)} de ${c.p.nombre} (parte 1 de ${c.n}, vence el ${this.fechaCorta(c.p.fecha)})`);
    let porquePagos = cuotas.length ? 'Toca ' + cuotas.slice(0, 2).map(textoCuota).join(' y ') + (cuotas.length > 2 ? ' y más' : '') : 'No tienes pagos ni deudas pendientes';
    if (cuotas.length && paraPagos + desdeAhorro < totalCuotas && !faltaYa) porquePagos += `. Alcanzó ${this.dinero(paraPagos + desdeAhorro)}: primero lo necesario`;
    if (desdeAhorro) porquePagos += `. ${this.dinero(desdeAhorro)} salen de tu ahorro guardado`;
    if (faltaYa > 0) porquePagos += `. Faltan ${this.dinero(faltaYa)}: paga una parte o pide más plazo`;
    // ¿Te alcanza lo que te llega fijo para las próximas partes?
    const futuras = cuotas.filter((c) => c.n > 1);
    if (perfil.ingresoMonto && futuras.length) {
      const porIngreso = perfil.ingresoMonto - (semTrans + semComida) * sem - milArriba(perfil.ingresoMonto * this.porcentajeAhorro(perfil.ingresoMonto));
      const necesito = futuras.reduce((a, c) => a + c.cuota, 0);
      if (necesito > porIngreso) porquePagos += `. Ojo: así no alcanzas a tiempo (faltan unos ${this.dinero(mil(necesito - Math.max(0, porIngreso)))} cada vez): paga una parte o pide más plazo`;
    }

    const partes = [
      { id: 'ahorro', nombre: nombre('ahorro'), monto: ahorro, minimo: opciones.yaTenia ? 0 : ahorro, porque: porqueAhorro },
      { id: 'pagos', nombre: nombre('pagos'), monto: paraPagos, minimo: 0, desdeAhorro, porque: porquePagos }
    ];
    const base = resto;
    const poner = (id, cantidad, porque, ya0 = 0) => {
      const extra = Math.min(mil(cantidad), resto);
      resto -= extra;
      partes.push({ id, nombre: nombre(id), monto: ya0 + extra, minimo: 0, porque });
    };

    // 4. Transporte (lo necesario ya va), salidas, tus bolsillos y metas
    if (this.tieneBolsillo('transporte')) {
      partes.push({ id: 'transporte', nombre: nombre('transporte'), monto: transporte, minimo: 0,
        porque: semTrans > 0 ? `Lo necesario: gastas unos ${this.dinero(mil(semTrans))} a la semana${b.transporte > 0 ? ' (ya tenías algo ahí)' : ''}` : `${config.transporte} % mientras aprendo cuánto gastas` });
    }
    if (this.tieneBolsillo('salidas')) {
      const semSal = this.gastoSemanal('salidas');
      if (resto <= 0) poner('salidas', 0, 'No alcanzó: primero lo necesario y los pagos');
      else poner('salidas', semSal > 0 ? Math.min(semSal * sem, base * 0.3) : base * config.salidas / 100, semSal > 0 ? `Para tus salidas ${periodo}` : `${config.salidas} % mientras aprendo cuánto gastas`);
    }
    this.BOLSILLOS.filter((x) => x.propio).forEach((x) => {
      if (resto <= 0) return poner(x.id, 0, 'No alcanzó: primero lo necesario y los pagos');
      if (x.semana) poner(x.id, x.semana * sem, `${this.dinero(x.semana)} a la semana (tu bolsillo)`);
      else poner(x.id, base * (x.pct || 0) / 100, `${x.pct || 0} % (tu bolsillo)`);
    });
    const metas = this.todos('metas');
    if (metas.length) poner('metas', base * config.metas / 100, `${config.metas} % para ${metas.length === 1 ? metas[0].nombre : metas.length + ' metas'}`);
    partes.push({ id: 'libre', nombre: 'Libre', monto: resto + comida, minimo: 0,
      porque: comida > 0 ? `Incluye ${this.dinero(comida)} para comida ${semComida > 0 ? periodo : '(mientras aprendo cuánto gastas)'}. Lo demás, para lo que quieras` : 'Lo que sobra, para lo que quieras' });
    return partes;
  },

  // Revisa los bolsillos que quieres crear: ¿te alcanza? Devuelve { porSemana, necesario, libre, filas: [{ nombre, semana, estado, texto }], consejo }
  evaluarBolsillos(lista, datos) {
    const sem = { semana: 1, quincena: 2, mes: 4.3 }[datos.ingresoCada] || 0;
    const porSemana = sem ? (datos.ingresoMonto || 0) / sem : 0;
    const g = datos.gastoSemana || {};
    const necesario = (g.transporte || 0) + (g.comida || 0);
    const gustos = (g.salidas || 0) + (g.otros || 0);
    const ahorro = porSemana * 0.1;
    const deudas = datos.deudasSemana || 0; // lo que toca apartar cada semana para tus deudas
    let queda = porSemana - necesario - ahorro - deudas;
    const META = /viaje|celular|moto|carro|computador|port[aá]til|consola|play|xbox|tel[eé]fono|iphone|bicicleta|tablet|ipad|curso|matr[ií]cula/i;
    const BASE = ['ahorro', 'pagos', 'pagos y deudas', 'transporte', 'salidas', 'metas', 'libre'];
    const filas = lista.map((x) => {
      const n = x.nombre.trim();
      if (BASE.includes(n.toLowerCase())) return { nombre: n, semana: x.semana, estado: 'repetido', texto: 'Ya existe ese bolsillo.' };
      if (META.test(n)) return { nombre: n, semana: x.semana, estado: 'meta', texto: 'Esto suena a algo que quieres comprar: mejor créalo como meta, así ves cuánto te falta y cuándo lo tendrías.' };
      if (!porSemana) return { nombre: n, semana: x.semana, estado: 'sin-dato', texto: 'Dime cuánto te llega y cada cuánto para saber si te alcanza.' };
      if (!x.semana) return { nombre: n, semana: 0, estado: 'sin-monto', texto: 'Ponle cuánto a la semana.' };
      if (x.semana <= queda) { queda -= x.semana; return { nombre: n, semana: x.semana, estado: 'bien', texto: `Viable. Después de esto te quedan ${this.dinero(Math.max(0, Math.round(queda / 1000) * 1000))} a la semana.` }; }
      const sugerido = Math.max(0, Math.floor(queda * 0.5 / 1000) * 1000);
      if (sugerido >= 1000) { queda -= sugerido; return { nombre: n, semana: x.semana, sugerido, estado: 'alto', texto: `Muy alto: te quedarías sin plata para el día a día. Lo creo con ${this.dinero(sugerido)} a la semana, que sí te alcanza.` }; }
      return { nombre: n, semana: x.semana, sugerido: 0, estado: 'alto', texto: `Por ahora no te alcanza: lo que te llega ya se va en lo necesario, el ahorro${deudas ? ' y tus deudas' : ''}. No lo creo todavía.` };
    });
    const pctDe = (n) => (porSemana ? Math.round((n / porSemana) * 100) : 0);
    const consejo = porSemana ? `De ${this.dinero(Math.round(porSemana))} a la semana: lo necesario (transporte y comida) es ${pctDe(necesario)} %${deudas ? `, tus deudas ${pctDe(deudas)} %` : ''}, tus gustos ${pctDe(gustos)} %. Lo sano: que lo necesario no pase del 50 a 60 %, y ahorrar al menos el 10 % (${this.dinero(Math.ceil(ahorro / 1000) * 1000)}) aunque sea poquito.${pctDe(necesario) > 60 ? ` Lo tuyo está alto (${pctDe(necesario)} %): mira si puedes bajar algo de transporte o comida, por ejemplo compartir el viaje o llevar almuerzo.` : ''}${necesario + deudas + ahorro > porSemana ? ' Hoy lo que te llega no alcanza para todo: lo primero es lo necesario y pagar a tiempo; lo demás, cuando termines las deudas.' : ''}` : '';
    return { porSemana, necesario, filas, consejo };
  },

  /* ---------- Cuenta por periodo (hoy, semana, mes) ---------- */

  // Fechas [desde, hasta] de un periodo; atras = 1 es el periodo anterior
  periodo(tipo, atras = 0) {
    const hoy = new Date();
    if (tipo === 'hoy') {
      const d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - atras);
      return [this.fecha(d), this.fecha(d)];
    }
    if (tipo === 'semana') {
      const lunes = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - ((hoy.getDay() + 6) % 7) - 7 * atras);
      return [this.fecha(lunes), this.fecha(new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 6))];
    }
    const inicio = new Date(hoy.getFullYear(), hoy.getMonth() - atras, 1);
    return [this.fecha(inicio), this.fecha(new Date(inicio.getFullYear(), inicio.getMonth() + 1, 0))];
  },

  // Entró, gastaste, ahorraste y apartaste para pagos en un periodo
  cuenta(tipo, atras = 0) {
    const [desde, hasta] = this.periodo(tipo, atras);
    const dentro = (x) => x.fecha >= desde && x.fecha <= hasta;
    const ingresos = this.todos('ingresos').filter(dentro);
    const gastos = this.todos('gastos').filter(dentro);
    const suma = (l, f) => l.reduce((a, x) => a + (f(x) || 0), 0);
    return {
      desde, hasta, gastos,
      entro: suma(ingresos.filter((i) => !i.yaTenia), (i) => i.monto), // lo que ya tenías no es dinero nuevo
      gasto: suma(gastos, (g) => g.monto),
      ahorro: suma(ingresos, (i) => (i.reparto.ahorro || 0) - (i.desdeAhorro || 0)),
      pagos: suma(ingresos, (i) => (i.reparto.pagos || 0) + (i.desdeAhorro || 0)) ,
      pagado: suma(gastos.filter((g) => g.categoria === 'pagos'), (g) => g.monto)
    };
  },

  // Guarda lo que llegó: llena los bolsillos, reparte lo de metas y arma la lista para tu banco
  registrarIngreso(datos, partes) {
    const b = this.bolsillos();
    const reparto = {};
    partes.forEach((p) => { b[p.id] += p.monto; reparto[p.id] = p.monto; });
    // Si faltaba para un pago de este mes, pasa del ahorro guardado al bolsillo Pagos
    const desdeAhorro = (partes.find((p) => p.id === 'pagos') || {}).desdeAhorro || 0;
    if (desdeAhorro) { b.ahorro -= desdeAhorro; b.pagos += desdeAhorro; }
    this.guardarBolsillos(b);
    if (reparto.metas) {
      const pendientes = this.todos('metas').filter((m) => m.ahorrado < m.precio);
      const lista = pendientes.length ? pendientes : this.todos('metas');
      const cada = reparto.metas / lista.length;
      this.guardarTodos('metas', this.todos('metas').map((m) => (lista.some((x) => x.id === m.id) ? this.sumarAMeta(m, cada) : m)));
    }
    const ingreso = this.agregar('ingresos', Object.assign({ fecha: this.fecha() }, datos, { reparto, desdeAhorro, banco: this.tareasBanco(partes) }));
    const cambios = Object.assign({}, reparto);
    if (desdeAhorro) { cambios.ahorro = (cambios.ahorro || 0) - desdeAhorro; cambios.pagos = (cambios.pagos || 0) + desdeAhorro; }
    this.anotar('entro', datos.de || 'Llegó dinero', datos.monto, cambios, { refId: ingreso.id });
    return ingreso;
  },

  // Lo que tienes que hacer tú en tu banco después de repartir: [{ texto, hecho }]
  tareasBanco(partes) {
    const textos = {
      ahorro: (m) => `Pasa ${m} a tu ahorro`,
      pagos: (m) => `Aparta ${m} para pagos y deudas`,
      transporte: (m) => `Deja ${m} para transporte`,
      salidas: (m) => `Deja ${m} para salidas`,
      metas: (m) => `Guarda ${m} para tus metas`
    };
    const lista = partes.filter((p) => textos[p.id] && p.monto > 0).map((p) => ({ texto: textos[p.id](this.dinero(p.monto)), hecho: false }));
    const desdeAhorro = (partes.find((p) => p.id === 'pagos') || {}).desdeAhorro || 0;
    if (desdeAhorro) lista.push({ texto: `Saca ${this.dinero(desdeAhorro)} de tu ahorro para pagos`, hecho: false });
    return lista;
  },

  // Todo lo que falta por hacer en el banco: [{ ingresoId, i, texto, de, fecha }]
  pendientesBanco() {
    const lista = [];
    this.todos('ingresos').forEach((ing) => (ing.banco || []).forEach((t, i) => {
      if (!t.hecho) lista.push({ ingresoId: ing.id, i, texto: t.texto, de: ing.de, fecha: ing.fecha });
    }));
    // Tareas sueltas (ej. apartar de Libre para una deuda)
    this.todos('tareasBanco').filter((t) => !t.hecho)
      .forEach((t) => lista.push({ ingresoId: 'x:' + t.id, i: 0, texto: t.texto, de: t.de, fecha: t.fecha }));
    return lista;
  },

  // ¿Está hecha esta tarea del banco?
  hechoBanco(ingresoId, i) {
    if (ingresoId.startsWith('x:')) return Boolean((this.todos('tareasBanco').find((t) => t.id === ingresoId.slice(2)) || {}).hecho);
    return Boolean((((this.todos('ingresos').find((x) => x.id === ingresoId) || {}).banco || [])[i] || {}).hecho);
  },

  marcarBanco(ingresoId, i, hecho = true) {
    if (ingresoId.startsWith('x:')) { this.actualizar('tareasBanco', ingresoId.slice(2), { hecho }); return; }
    const ing = this.todos('ingresos').find((x) => x.id === ingresoId);
    if (!ing || !ing.banco || !ing.banco[i]) return;
    const banco = ing.banco.map((t, j) => (j === i ? Object.assign({}, t, { hecho }) : t));
    this.actualizar('ingresos', ingresoId, { banco });
  },

  /* ---------- Apartar de Libre para una deuda ---------- */

  // ¿Conviene apartar algo de Libre para la próxima deuda o pago sin cubrir?
  // Igual que en Llegó dinero: si vence en 30 días, lo que falte; si no, la parte por los meses que quedan.
  sugerenciaDeuda() {
    const libre = Math.max(0, this.bolsillos().libre);
    const p = this.cobertura().find((x) => x.falta > 0);
    if (!p || libre < 1000) return null;
    // Lo que debería estar apartado a esta altura, menos lo que ya está
    const meta = p.dias <= 30 ? p.monto : Math.ceil(p.monto / Math.ceil(p.dias / 30) / 1000) * 1000;
    const monto = Math.min(libre, Math.max(0, meta - p.cubierto), p.falta);
    if (monto < 1000) return null;
    return { pago: p, monto, libre, maximo: Math.min(libre, p.falta) };
  },

  /* ---------- Apartar de Libre para una meta ---------- */

  // Suma a una meta y anota cuánto se le puso este mes
  sumarAMeta(m, monto) {
    const mes = this.fecha().slice(0, 7);
    const esteMes = m.apartadoMes && m.apartadoMes.mes === mes ? m.apartadoMes.monto : 0;
    return Object.assign({}, m, { ahorrado: m.ahorrado + monto, apartadoMes: { mes, monto: esteMes + monto } });
  },

  // ¿Conviene apartar de Libre para una meta? Solo si las deudas de este mes ya están cubiertas.
  // Con fecha: lo que falta entre los meses que quedan. Sin fecha: el 20 % de Libre (una vez al mes).
  sugerenciaMeta(id) {
    const libre = Math.max(0, this.bolsillos().libre);
    if (libre < 1000 || this.estadoDeudas().faltaUrgente > 0) return null;
    const mes = this.fecha().slice(0, 7);
    const candidatas = this.todos('metas').filter((m) => m.ahorrado < m.precio && (!id || m.id === id))
      .sort((a, b) => (a.fecha || '9999').localeCompare(b.fecha || '9999'));
    for (const m of candidatas) {
      const falta = m.precio - m.ahorrado;
      const esteMes = m.apartadoMes && m.apartadoMes.mes === mes ? m.apartadoMes.monto : 0;
      let cuanto;
      if (m.fecha) {
        const meses = Math.max(1, Math.ceil(this.diasEntre(this.fecha(), m.fecha) / 30));
        cuanto = Math.ceil((falta + esteMes) / meses / 1000) * 1000 - esteMes;
      } else {
        cuanto = esteMes ? 0 : Math.round((libre * 0.2) / 1000) * 1000;
      }
      const monto = Math.min(libre, falta, Math.max(0, cuanto));
      if (monto >= 1000) return { meta: m, monto, libre, falta, maximo: Math.min(libre, falta) };
    }
    return null;
  },

  apartarParaMeta(id, monto) {
    const b = this.bolsillos();
    monto = Math.min(monto, Math.max(0, b.libre));
    const meta = this.todos('metas').find((m) => m.id === id);
    if (monto <= 0 || !meta) return;
    b.libre -= monto;
    b.metas += monto;
    this.guardarBolsillos(b);
    Orbita.datos.guardar('c:metas', this.todos('metas').map((m) => (m.id === id ? this.sumarAMeta(m, monto) : m)));
    this.anotar('movio', `Apartado para ${meta.nombre}`, monto, { libre: -monto, metas: monto }, { metaId: id });
    this.agregar('tareasBanco', { texto: `Guarda ${this.dinero(monto)} para ${meta.nombre}`, hecho: false, fecha: this.fecha(), de: 'De tu dinero libre' });
  },

  // Pasa dinero de Libre a Pagos y deudas, y lo deja en la lista para tu banco
  apartarDeLibre(monto, nombre, pagoId) {
    const b = this.bolsillos();
    monto = Math.min(monto, Math.max(0, b.libre));
    if (monto <= 0) return;
    b.libre -= monto;
    b.pagos += monto;
    this.guardarBolsillos(b);
    const pago = pagoId && this.todos('pagos').find((p) => p.id === pagoId);
    if (pago) this.actualizar('pagos', pagoId, { apartado: (pago.apartado || 0) + monto });
    this.anotar('movio', `Apartado para ${nombre}`, monto, { libre: -monto, pagos: monto });
    this.agregar('tareasBanco', { texto: `Aparta ${this.dinero(monto)} para ${nombre}`, hecho: false, fecha: this.fecha(), de: 'De tu dinero libre' });
  },

  // Meta comprada: se anota el gasto, sale del bolsillo Metas y la meta se quita
  comprarMeta(id) {
    const meta = this.todos('metas').find((m) => m.id === id);
    if (!meta) return;
    const b = this.bolsillos();
    const r = this.sacar(b, 'metas', meta.precio); // si faltaba algo, sale de Libre
    this.guardarBolsillos(b);
    this.avisarFalta(r, 'metas');
    const gasto = this.agregar('gastos', { descripcion: meta.nombre, monto: meta.precio, categoria: meta.tipo === 'ahorro' ? 'otro' : 'compras', bolsillo: 'metas', fecha: this.fecha() });
    const cambios = {};
    Object.entries(r.usados).forEach(([k, m]) => { cambios[k] = -m; });
    this.anotar('salio', meta.nombre, meta.precio, cambios, { refId: gasto.id, categoria: gasto.categoria });
    this.quitar('metas', id);
  },

  delMes(coleccion) {
    const mes = this.fecha().slice(0, 7);
    return this.todos(coleccion).filter((x) => x.fecha && x.fecha.slice(0, 7) === mes);
  },

  gastosDe(fechaTexto) {
    return this.todos('gastos').filter((g) => g.fecha === fechaTexto);
  },

  gastosSemana() {
    return this.semana().map(({ fecha }) => this.gastosDe(fecha).reduce((a, g) => a + g.monto, 0));
  },

  /* ---------- Tareas ---------- */

  tareasPendientes() {
    return this.todos('tareas').filter((t) => !t.hecha)
      .sort((a, b) => (a.fecha || '9999').localeCompare(b.fecha || '9999'));
  },

  marcarHecha(id) {
    this.actualizar('tareas', id, { hecha: true, hechaEn: this.fecha() });
  },

  /* ---------- Cronómetro ---------- */
  // Guarda la HORA en que empezaste, no un contador: así sigue contando con la app cerrada.

  crono() {
    return Orbita.datos.leer('cronometro', { actividad: null, inicio: null });
  },

  elegirActividad(actividad) {
    const c = this.crono();
    c.actividad = actividad;
    Orbita.datos.guardar('cronometro', c);
    window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: { coleccion: 'cronometro' } }));
  },

  iniciar() {
    const c = this.crono();
    if (c.inicio || !c.actividad) return;
    c.inicio = Date.now();
    Orbita.datos.guardar('cronometro', c);
    window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: { coleccion: 'cronometro' } }));
  },

  parar() {
    const c = this.crono();
    if (!c.inicio) return;
    const sesion = { nombre: c.actividad.nombre, tareaId: c.actividad.tareaId || null, inicio: c.inicio, fin: Date.now(), fecha: this.fecha(new Date(c.inicio)) };
    c.inicio = null;
    Orbita.datos.guardar('cronometro', c);
    if (sesion.fin - sesion.inicio >= 30000) this.agregar('sesiones', sesion); // menos de 30 s no cuenta
    else window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: { coleccion: 'cronometro' } }));
  },

  // Minutos de cada sesión (la que está corriendo también cuenta)
  sesionesConActual() {
    const lista = this.todos('sesiones').slice();
    const c = this.crono();
    if (c.inicio) lista.push({ nombre: c.actividad.nombre, inicio: c.inicio, fin: Date.now(), fecha: this.fecha(new Date(c.inicio)) });
    return lista;
  },

  minutosSemana() {
    const sesiones = this.sesionesConActual();
    return this.semana().map(({ fecha }) => sesiones.filter((s) => s.fecha === fecha).reduce((a, s) => a + (s.fin - s.inicio) / 60000, 0));
  },

  // En qué se te fue el tiempo esta semana: [['Trabajo 3D', 90], ...]
  minutosPorActividad() {
    const desde = this.semana()[0].fecha;
    const suma = {};
    this.sesionesConActual().filter((s) => s.fecha >= desde).forEach((s) => {
      suma[s.nombre] = (suma[s.nombre] || 0) + (s.fin - s.inicio) / 60000;
    });
    return Object.entries(suma).sort((a, b) => b[1] - a[1]);
  },

  reloj(inicio) {
    const s = Math.max(0, Math.floor((Date.now() - inicio) / 1000));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), seg = s % 60;
    return `${h}:${String(m).padStart(2, '0')}:${String(seg).padStart(2, '0')}`;
  }
};

Orbita.almacen.migrarCuentas();
Orbita.almacen.arreglarNegativos();
