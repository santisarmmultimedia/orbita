/* Órbita · asistente.js
   Asistente con Gemini (plan gratis de Google AI Studio).
   - Le escribes normal: "gasté 20 mil en almuerzo", "¿qué tengo mañana?".
   - Para anotar algo, te muestra una tarjeta y TÚ confirmas (nunca guarda solo).
   - Para responder, usa un resumen de tus datos que Órbita arma en el momento.
   La llave de Gemini se guarda solo en este celular (clave "nube-…": no sube a la nube ni al código). */

window.Orbita = window.Orbita || {};

(function () {
  const A = () => Orbita.almacen;
  const esc = (t) => Orbita.esc(t);
  const API = 'https://generativelanguage.googleapis.com/v1beta';
  const MAX_CHAT = 30; // mensajes que se guardan en el celular

  /* ---------- Llave y modelo ---------- */

  const llave = () => Orbita.datos.leer('nube-gemini-llave', '');
  const guardarLlave = (k) => { Orbita.datos.guardar('nube-gemini-llave', k.trim()); Orbita.datos.borrar('nube-gemini-modelos'); };
  const quitarLlave = () => ['nube-gemini-llave', 'nube-gemini-modelos', 'nube-asistente-chat'].forEach((k) => Orbita.datos.borrar(k));

  // Google cambia los nombres de los modelos seguido: pregunta cuáles hay y elige uno rápido (los que más usos gratis tienen)
  async function modelos() {
    const guardado = Orbita.datos.leer('nube-gemini-modelos', null);
    if (guardado && Date.now() - guardado.cuando < 3 * 864e5 && guardado.lista.length) return guardado.lista;
    let lista = [];
    try {
      const r = await fetch(`${API}/models?pageSize=200`, { headers: { 'x-goog-api-key': llave() } });
      if (r.status === 400 || r.status === 403) throw Object.assign(new Error('llave'), { tipo: 'llave' });
      const d = await r.json();
      const malos = /image|tts|audio|live|embed|vision|robot|computer|native|learnlm|gemma|nano|banana|veo|imagen/i;
      lista = (d.models || [])
        .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
        .map((m) => m.name.replace(/^models\//, ''))
        .filter((n) => /^gemini/.test(n) && !malos.test(n));
      // Primero los rápidos (Flash, Lite, Hydrogen, Helium…), luego los más nuevos; los "Pro" al final (pocos usos gratis)
      const puntos = (n) => (/flash|lite|hydrogen|helium/.test(n) ? 500 : 0) + (/latest/.test(n) ? 200 : 0) +
        (/pro|ultra/.test(n) ? -400 : 0) + (/preview|exp|thinking/.test(n) ? -150 : 0) +
        Number((n.match(/gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1]) * 10;
      lista.sort((a, b) => puntos(b) - puntos(a));
    } catch (e) {
      if (e.tipo === 'llave') throw e;
    }
    if (!lista.length) lista = ['gemini-flash-latest', 'gemini-flash-lite-latest'];
    lista = lista.slice(0, 5);
    Orbita.datos.guardar('nube-gemini-modelos', { cuando: Date.now(), lista });
    return lista;
  }

  /* ---------- Lo que el asistente sabe de ti (se arma en cada mensaje) ---------- */

  /* ---------- Lo que sabe de ti: el test y las notas (se guardan en tu cuenta) ---------- */

  const perfil = () => Orbita.datos.leer('asistente-perfil', null);
  const notas = () => Orbita.datos.leer('asistente-notas', []);
  const guardarNotas = (l) => Orbita.datos.guardar('asistente-notas', l.slice(-40));

  function textoPerfil() {
    const p = perfil();
    if (!p) return 'Todavía no hizo el test de bienvenida.';
    const l = (x) => (Array.isArray(x) ? x.filter(Boolean).join(', ') : x);
    return [
      p.nombre && `Se llama ${p.nombre}.`,
      p.trato && `Quiere que le hables: ${l(p.trato)}.`,
      p.respuestas && `Respuestas: ${p.respuestas}.`,
      p.dedica && `Se dedica a: ${l(p.dedica)}${p.carrera ? ' (' + p.carrera + ')' : ''}.`,
      (p.despierta || p.duerme) && `Suele levantarse a las ${p.despierta || '?'} y acostarse a las ${p.duerme || '?'}.`,
      p.metasPlata && p.metasPlata.length && `Con su plata quiere: ${l(p.metasPlata)}.`,
      p.repartoTexto && `Así reparte hoy su plata: ${p.repartoTexto}`,
      p.topeSemana && `Quiere gastar máximo ${A().dinero(p.topeSemana)} a la semana.`,
      p.ingresoMonto && p.ingresoCada && `Le llegan ${A().dinero(p.ingresoMonto)} fijos cada ${p.ingresoCada}.`,
      p.gastoSemana && Object.keys(p.gastoSemana).length && `Dijo que a la semana gasta más o menos: ${Object.entries(p.gastoSemana).map(([k, v]) => `${k} ${A().dinero(v)}`).join(', ')}.`,
      p.pelis && p.pelis.length && `Le gustan en películas y series: ${l(p.pelis)}.`,
      p.libros && p.libros.length && `Le gustan en libros: ${l(p.libros)}.`,
      p.musica && `Música que le gusta: ${p.musica}.`,
      p.ayuda && p.ayuda.length && `Quiere ayuda sobre todo con: ${l(p.ayuda)}.`,
      p.otro && `Además: ${p.otro}.`
    ].filter(Boolean).join(' ');
  }

  /* ---------- Lo que el asistente sabe de tus datos (se arma en cada mensaje) ---------- */

  function contexto() {
    const a = A();
    const hoy = a.fecha();
    const corto = (t, n = 40) => String(t || '').slice(0, n);
    const linea = (x) => `${x.inicio ? x.inicio + (x.fin ? '-' + x.fin : '') + ' ' : ''}${x.tipo === 'clase' ? 'Clase ' : x.tipo === 'tarea' ? 'Tarea ' : ''}${corto(x.titulo)}${x.lugar ? ' (' + x.lugar + ')' : ''}`;
    // Agenda de 30 días: los próximos 7 siempre, después solo los días con algo
    const dias = [];
    for (let i = 0; i < 30; i++) {
      const d = new Date(); d.setDate(d.getDate() + i);
      const f = a.fecha(d);
      const cosas = a.delDia(f).map(linea);
      if (i < 7 || cosas.length) dias.push(`- ${i === 0 ? 'HOY ' : i === 1 ? 'MAÑANA ' : ''}${a.DIAS[d.getDay()]} ${f}: ${cosas.length ? cosas.join('; ') : 'nada'}`);
    }
    const clases = a.todos('clases').slice(0, 15).map((c) => `- [${c.id}] ${corto(c.nombre)}: ${(c.dias || []).map((d) => a.DIAS[d]).join(', ')} ${c.inicio || ''}-${c.fin || ''}${c.aula ? ' ' + c.aula : ''}`);
    const eventos = a.todos('eventos').filter((e) => e.repite !== 'no' || (e.fecha || '') >= hoy).slice(0, 15).map((e) => `- [${e.id}] ${corto(e.titulo)} ${e.fecha}${e.hora ? ' ' + e.hora : ''}${e.repite && e.repite !== 'no' ? ' (cada ' + e.repite + ')' : ''}`);
    const tareas = a.tareasPendientes().slice(0, 15).map((t) => `- [${t.id}] ${corto(t.titulo)}${t.fecha ? ' (para ' + t.fecha + ')' : ''}`);
    const hechas = a.todos('tareas').filter((t) => t.hecha && a.semana().some((d) => d.fecha === t.hechaEn)).length;
    const b = a.bolsillos();
    const nombreB = (id) => (a.BOLSILLOS.find((x) => x.id === id) || { nombre: id }).nombre;
    const semana = a.semana().map((d) => d.fecha);
    const gastos = a.todos('gastos');
    const gSemana = gastos.filter((g) => semana.includes(g.fecha));
    const suma = (l) => l.reduce((s, g) => s + g.monto, 0);
    // Gastos de los últimos 3 meses, por mes y categoría
    const meses = [0, 1, 2].map((k) => {
      const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - k);
      const clave = a.fecha(d).slice(0, 7);
      const g = gastos.filter((x) => (x.fecha || '').slice(0, 7) === clave);
      const cat = {};
      g.forEach((x) => { cat[x.categoria] = (cat[x.categoria] || 0) + x.monto; });
      return `- ${clave}: ${a.dinero(suma(g))}${g.length ? ' (' + Object.entries(cat).sort((x, y) => y[1] - x[1]).map(([c, m]) => `${c} ${a.dinero(m)}`).join(', ') + ')' : ''}`;
    });
    const ultimos = gastos.slice(-15).reverse().map((g) => `- [${g.id}] ${corto(g.descripcion)} ${a.dinero(g.monto)} ${g.categoria} ${g.fecha}`);
    const pagos = a.todos('pagos').slice(0, 12).map((p) => `- [${p.id}] ${a.TIPOS_PAGO[a.tipoPago(p)].nombre}: ${corto(p.nombre)}, ${p.monto > 0 ? a.dinero(p.monto) : 'al día'}, ${p.sinFecha ? 'sin fecha fija' : 'vence ' + p.fecha}. ${a.detallePago(p)}${a.tipoPago(p) === 'tarjeta' && a.compraHoyPaga(p) ? '. Si compra hoy con ella, lo paga el ' + a.compraHoyPaga(p) : ''}`);
    const metas = a.todos('metas').slice(0, 8).map((m) => `- [${m.id}] ${corto(m.nombre)}: llevas ${a.dinero(m.ahorrado || 0)} de ${a.dinero(m.precio)}${m.fecha ? ' para ' + m.fecha : ''}`);
    const ent = a.todos('entretenimiento');
    const nombres = { visto: 'vista', porVer: 'por ver', viendo: 'viendo', terminada: 'terminada', pendiente: 'pendiente', leyendo: 'leyendo', terminado: 'terminado', quiero: 'quiere leer' };
    const entLineas = ent.slice(-60).map((x) => `- ${x.tipo} "${corto(x.titulo, 50)}": ${nombres[x.estado] || x.estado}${x.estrellas ? ' ' + x.estrellas + '/5' : ''}${(x.generos || []).length ? ' [' + x.generos.slice(0, 2).join(', ') + ']' : ''}${x.autor ? ' de ' + corto(x.autor, 30) : ''}`);
    const S = Orbita.spotify;
    const mus = S && S.conectado() ? S.resumen('mes') : null;
    const semanaMus = S && S.conectado() ? S.semana().reduce((s, d) => s + d.minutos, 0) : 0;
    const sem = a.semestre();
    const lista = (titulo, l, vacio = '- nada') => [titulo, ...(l.length ? l : [vacio])];
    return [
      `Ahora: ${a.DIAS[new Date().getDay()]} ${hoy}, ${new Date().toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })}.`,
      sem ? `Semestre: ${sem.nombre || ''} del ${sem.inicio} al ${sem.fin}.` : '',
      ...lista('AGENDA (próximos 30 días):', dias),
      ...lista('CLASES [id]:', clases),
      ...lista('EVENTOS [id]:', eventos),
      ...lista('TAREAS PENDIENTES [id]:', tareas),
      `Tareas hechas en los últimos 7 días: ${hechas}.`,
      `DINERO: total ${a.dinero(a.totalCuentas())}. Bolsillos [id]: ${Object.entries(b).filter(([id]) => a.tieneBolsillo(id)).map(([id, m]) => `[${id}] ${nombreB(id)} ${a.dinero(m)}`).join(', ')}.`,
      `Gastos de los últimos 7 días: ${a.dinero(suma(gSemana))} (${gSemana.length} gastos).`,
      ...lista('GASTOS POR MES (este y los 2 anteriores):', meses),
      ...lista('ÚLTIMOS GASTOS [id]:', ultimos),
      ...lista('PAGOS Y DEUDAS [id]:', pagos),
      ...lista('METAS [id]:', metas),
      ...lista('ENTRETENIMIENTO (con calificación):', entLineas),
      mus ? `MÚSICA: ${mus.minutos} min este mes, ${semanaMus} min los últimos 7 días; artistas top: ${mus.artistasTop.slice(0, 5).map((x) => x[0]).join(', ') || '-'}.` : ''
    ].filter(Boolean).join('\n');
  }

  function instrucciones() {
    const p = perfil() || {};
    const nombre = p.nombre || (Orbita.ajustes.valores && Orbita.ajustes.valores.nombre);
    const n = notas();
    return `Eres el asistente personal de Órbita, la app de ${nombre || 'la persona'} (en Colombia).
Responde SIEMPRE en español de Colombia${p.trato ? ', con un trato ' + p.trato : ''}, sin emojis. ${p.respuestas === 'detalladas' ? 'Puedes dar respuestas más completas cuando ayude.' : 'Sé corto y claro (2 a 5 frases) salvo que pida más.'}

QUÉ PUEDES HACER
- Responder sobre su agenda, clases, tareas, dinero, gastos, pagos, metas, entretenimiento y música usando SOLO los DATOS. Si algo no está, dilo; no inventes.
- Anotar, cambiar o borrar cosas llamando la función que corresponda. NUNCA digas que ya quedó hecho: la persona lo confirma en una tarjeta. Para cambiar o borrar usa el [id] exacto de los DATOS; si no sabes cuál es, pregunta.
- Si en un mensaje hay varias cosas, llama una función por cada una.
- Plata entre bolsillos: para pasar de un bolsillo a otro usa mover_plata; para guardar para una meta, apartar_meta; para separar para un pago o deuda, apartar_pago. Si en un gasto dice de qué bolsillo sale, ponlo en bolsillo. Usa los [id] de los bolsillos en DATOS. Si no alcanza, dilo y propone lo que sí hay.
- Dar SUGERENCIAS solo cuando las pida: plan de ahorro, cuánto gastar al día, cómo organizar la semana (usa los huecos libres entre clases y eventos, y propón las tareas con anotar_tarea o bloques con anotar_evento), resúmenes ("¿cómo me fue esta semana?") y recomendaciones de películas, series, libros o música basadas en lo que calificó alto y en su perfil.
- Para recomendar películas, series o libros, llama recomendar con títulos REALES y exactos (no inventes títulos); la app los busca para mostrar la portada. No recomiendes lo que ya tiene en su lista.
- Si te pide que recuerdes algo de ella o él (un gusto, una regla, una meta), llama recordar. Usa lo recordado siempre.
- Si te manda un archivo o foto (un horario, un calendario de parciales, un recibo), léelo con cuidado: por cada clase llama anotar_clase (días, hora de inicio y fin, salón), por cada fecha importante anotar_evento, y por un recibo anotar_gasto. Si una clase tiene horas distintas según el día, llama anotar_clase una vez por cada horario. No repitas clases que ya están en CLASES. Si algo no se lee bien, dilo.
- No ayudes con contraseñas, números de cuenta o tarjetas: di que eso no se guarda aquí.

FORMATOS
Dinero en pesos colombianos: "20 mil" = 20000, "20k" = 20000, "un palo" o "un millón" = 1000000, "lucas" = mil pesos.
Fechas AAAA-MM-DD calculadas desde hoy. Horas en 24 h HH:MM. Días de la semana en minúscula: lunes, martes, miércoles, jueves, viernes, sábado, domingo.

SOBRE LA PERSONA (test de bienvenida)
${textoPerfil()}

LO QUE TE PIDIÓ RECORDAR
${n.length ? n.map((x) => '- ' + x.texto).join('\n') : '- nada todavía'}

DATOS (${A().fecha()}):
${contexto()}`;
  }

  /* ---------- Funciones que puede pedir (siempre con tu confirmación) ---------- */

  const CATS = () => A().CATEGORIAS.map((c) => c.id);
  const BOLS = () => A().BOLSILLOS.map((x) => x.id).filter((id) => A().tieneBolsillo(id));
  const DIAS_TXT = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const FUNCIONES = () => [
    { name: 'anotar_gasto', description: 'Anota un gasto que la persona hizo.', parameters: { type: 'OBJECT', properties: {
      descripcion: { type: 'STRING', description: 'En qué gastó, corto. Ej: Almuerzo' },
      monto: { type: 'NUMBER', description: 'Pesos colombianos, número entero' },
      categoria: { type: 'STRING', enum: CATS(), description: 'Categoría del gasto' },
      fecha: { type: 'STRING', description: 'AAAA-MM-DD. Hoy si no dice' },
      bolsillo: { type: 'STRING', enum: BOLS(), description: 'Solo si dice de qué bolsillo sale' } }, required: ['descripcion', 'monto'] } },
    { name: 'mover_plata', description: 'Pasa plata de un bolsillo a otro. Para metas usa apartar_meta.', parameters: { type: 'OBJECT', properties: {
      de: { type: 'STRING', enum: BOLS(), description: 'id del bolsillo de donde sale' },
      a: { type: 'STRING', enum: BOLS().filter((x) => x !== 'metas'), description: 'id del bolsillo a donde va' },
      monto: { type: 'NUMBER', description: 'Pesos colombianos' } }, required: ['de', 'a', 'monto'] } },
    { name: 'apartar_meta', description: 'Guarda plata de Libre para una meta (usa su id).', parameters: { type: 'OBJECT', properties: {
      id: { type: 'STRING' }, monto: { type: 'NUMBER', description: 'Pesos colombianos' } }, required: ['id', 'monto'] } },
    { name: 'apartar_pago', description: 'Separa plata de Libre en el bolsillo Pagos y deudas para un pago (usa su id si lo hay).', parameters: { type: 'OBJECT', properties: {
      id: { type: 'STRING' }, monto: { type: 'NUMBER', description: 'Pesos colombianos' } }, required: ['monto'] } },
    { name: 'anotar_ingreso', description: 'Dinero que le llegó (mesada, pago, regalo, beca…).', parameters: { type: 'OBJECT', properties: {
      monto: { type: 'NUMBER', description: 'Pesos colombianos' },
      de: { type: 'STRING', description: 'De quién o de dónde llegó' } }, required: ['monto'] } },
    { name: 'anotar_tarea', description: 'Una tarea o pendiente por hacer.', parameters: { type: 'OBJECT', properties: {
      titulo: { type: 'STRING' },
      fecha: { type: 'STRING', description: 'Para cuándo, AAAA-MM-DD (opcional)' },
      duracion_minutos: { type: 'NUMBER', description: 'Cuánto cree que tarda (opcional)' } }, required: ['titulo'] } },
    { name: 'anotar_evento', description: 'Un evento con día: salida, cita, reunión, trabajo, parcial, cumpleaños…', parameters: { type: 'OBJECT', properties: {
      titulo: { type: 'STRING' },
      fecha: { type: 'STRING', description: 'AAAA-MM-DD' },
      hora: { type: 'STRING', description: 'HH:MM en 24 h (opcional)' },
      tipo: { type: 'STRING', enum: ['salida', 'cita', 'reunion', 'trabajo', 'otro'] },
      repite: { type: 'STRING', enum: ['no', 'semana', 'mes'] } }, required: ['titulo', 'fecha'] } },
    { name: 'anotar_pago', description: 'Una deuda o un pago que tiene que hacer. Elige el tipo: tarjeta de crédito (con día de corte y día límite de pago), préstamo (cuota mensual y número de cuotas), servicio o factura (luz, agua, internet, celular), suscripción (Netflix, Spotify), deuda con una persona, u otro.', parameters: { type: 'OBJECT', properties: {
      tipo: { type: 'STRING', enum: ['tarjeta', 'prestamo', 'servicio', 'suscripcion', 'persona', 'otro'] },
      nombre: { type: 'STRING', description: 'Qué es o a quién le debe (ej: Nu, Netflix, Juan)' },
      monto: { type: 'NUMBER', description: 'Cuánto debe (tarjeta), la cuota (préstamo) o lo que cuesta (servicio, suscripción)' },
      fecha: { type: 'STRING', description: 'Cuándo vence, AAAA-MM-DD (en tarjeta no hace falta; en persona es opcional)' },
      mensual: { type: 'BOOLEAN', description: 'Si se repite cada mes (para tipo otro)' },
      corte: { type: 'NUMBER', description: 'Tarjeta: día del mes del corte (1-31)' },
      limite: { type: 'NUMBER', description: 'Tarjeta: día del mes del pago límite (1-31)' },
      minimo: { type: 'NUMBER', description: 'Tarjeta: pago mínimo (opcional)' },
      tasa: { type: 'NUMBER', description: 'Tarjeta: tasa efectiva anual en % (opcional)' },
      cuotas: { type: 'NUMBER', description: 'Préstamo: número total de cuotas' },
      pagadas: { type: 'NUMBER', description: 'Préstamo: cuotas ya pagadas' },
      variable: { type: 'BOOLEAN', description: 'Servicio: si el monto cambia cada mes' },
      cada: { type: 'STRING', enum: ['mes', 'ano'], description: 'Suscripción: cada mes o cada año' } }, required: ['nombre'] } },
    { name: 'anotar_meta', description: 'Algo para lo que quiere ahorrar o comprar.', parameters: { type: 'OBJECT', properties: {
      nombre: { type: 'STRING' },
      precio: { type: 'NUMBER' },
      tipo: { type: 'STRING', enum: ['compra', 'ahorro'] },
      fecha: { type: 'STRING', description: 'Para cuándo, AAAA-MM-DD (opcional)' } }, required: ['nombre', 'precio'] } },
    { name: 'anotar_clase', description: 'Una clase de la universidad con sus días y horario.', parameters: { type: 'OBJECT', properties: {
      nombre: { type: 'STRING', description: 'Nombre de la materia' },
      dias: { type: 'ARRAY', items: { type: 'STRING', enum: DIAS_TXT }, description: 'Días de la semana' },
      inicio: { type: 'STRING', description: 'HH:MM' }, fin: { type: 'STRING', description: 'HH:MM' },
      aula: { type: 'STRING', description: 'Salón (opcional)' } }, required: ['nombre', 'dias', 'inicio', 'fin'] } },
    { name: 'anotar_entretenimiento', description: 'Agrega o actualiza una película, serie o libro en su lista.', parameters: { type: 'OBJECT', properties: {
      tipo: { type: 'STRING', enum: ['pelicula', 'serie', 'libro'] },
      titulo: { type: 'STRING', description: 'Título exacto' },
      estado: { type: 'STRING', enum: ['quiero', 'empezado', 'terminado', 'ya_lo_habia'], description: 'quiero = por ver/leer; empezado = la está viendo/leyendo; terminado = la terminó ahora; ya_lo_habia = la había visto/leído antes de usar la app' },
      estrellas: { type: 'NUMBER', description: '1 a 5 si la calificó (opcional)' },
      inicio: { type: 'STRING', description: 'AAAA-MM-DD en que empezó (opcional)' },
      fin: { type: 'STRING', description: 'AAAA-MM-DD en que terminó (opcional)' } }, required: ['tipo', 'titulo', 'estado'] } },
    { name: 'cambiar_gasto', description: 'Corrige un gasto ya anotado (usa su id).', parameters: { type: 'OBJECT', properties: {
      id: { type: 'STRING' }, descripcion: { type: 'STRING' }, monto: { type: 'NUMBER' },
      categoria: { type: 'STRING', enum: CATS() }, fecha: { type: 'STRING' } }, required: ['id'] } },
    { name: 'cambiar_evento', description: 'Cambia el nombre, día u hora de un evento (usa su id).', parameters: { type: 'OBJECT', properties: {
      id: { type: 'STRING' }, titulo: { type: 'STRING' }, fecha: { type: 'STRING' }, hora: { type: 'STRING' } }, required: ['id'] } },
    { name: 'cambiar_tarea', description: 'Cambia el nombre o la fecha de una tarea (usa su id).', parameters: { type: 'OBJECT', properties: {
      id: { type: 'STRING' }, titulo: { type: 'STRING' }, fecha: { type: 'STRING' } }, required: ['id'] } },
    { name: 'marcar_hecho', description: 'Marca una tarea como hecha o un pago como pagado (usa su id).', parameters: { type: 'OBJECT', properties: {
      tipo: { type: 'STRING', enum: ['tarea', 'pago'] }, id: { type: 'STRING' } }, required: ['tipo', 'id'] } },
    { name: 'borrar', description: 'Borra algo que ya está guardado (usa su id). Si es un gasto, la plata vuelve a su bolsillo.', parameters: { type: 'OBJECT', properties: {
      tipo: { type: 'STRING', enum: ['gasto', 'tarea', 'evento', 'pago', 'meta', 'clase'] }, id: { type: 'STRING' } }, required: ['tipo', 'id'] } },
    { name: 'recomendar', description: 'Recomienda películas, series o libros REALES (la app busca cada uno para mostrar la portada).', parameters: { type: 'OBJECT', properties: {
      tipo: { type: 'STRING', enum: ['pelicula', 'serie', 'libro'] },
      titulos: { type: 'ARRAY', items: { type: 'STRING' }, description: 'De 1 a 5 títulos exactos' } }, required: ['tipo', 'titulos'] } },
    { name: 'recordar', description: 'Guarda algo que la persona quiere que recuerdes siempre (un gusto, una regla, una meta).', parameters: { type: 'OBJECT', properties: {
      nota: { type: 'STRING', description: 'Frase corta en tercera persona. Ej: No le gustan las películas de terror' } }, required: ['nota'] } }
  ];

  // Convierte lo que pidió Gemini en datos de Órbita (revisando todo, sin confiar a ciegas)
  const fechaOk = (f) => (/^\d{4}-\d{2}-\d{2}$/.test(f || '') && !isNaN(new Date(f + 'T12:00')) ? f : '');
  const horaOk = (h) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(h || '') ? h : '');
  const plata = (n) => Math.max(0, Math.round(Number(n) || 0));
  const texto = (t, max = 60) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, max);
  const DURACIONES = [30, 60, 120, 180, 240, 360];

  function propuesta(llamada) {
    const a = llamada.args || {};
    switch (llamada.name) {
      case 'anotar_gasto': {
        const d = { descripcion: texto(a.descripcion) || 'Gasto', monto: plata(a.monto), categoria: CATS().includes(a.categoria) ? a.categoria : 'otro', fecha: fechaOk(a.fecha) || A().fecha() };
        if (BOLS().includes(a.bolsillo)) d.bolsillo = a.bolsillo;
        return d.monto ? { tipo: 'gasto', datos: d } : null;
      }
      case 'mover_plata': {
        const bs = BOLS(), b = A().bolsillos();
        if (!bs.includes(a.de) || !bs.includes(a.a) || a.de === a.a || a.a === 'metas') return null;
        const pedido = plata(a.monto), hay = Math.max(0, b[a.de] || 0);
        return pedido && hay ? { tipo: 'mover', datos: { de: a.de, a: a.a, monto: Math.min(pedido, hay), pedido } } : null;
      }
      case 'apartar_meta': {
        const m = A().todos('metas').find((x) => x.id === a.id);
        const pedido = plata(a.monto), hay = Math.max(0, A().bolsillos().libre || 0);
        return m && pedido && hay ? { tipo: 'apartar_meta', id: m.id, datos: { nombre: m.nombre, monto: Math.min(pedido, hay), pedido } } : null;
      }
      case 'apartar_pago': {
        const pg = a.id ? A().todos('pagos').find((x) => x.id === a.id) : null;
        const pedido = plata(a.monto), hay = Math.max(0, A().bolsillos().libre || 0);
        return pedido && hay ? { tipo: 'apartar_pago', id: pg ? pg.id : null, datos: { nombre: pg ? pg.nombre : 'tus pagos', monto: Math.min(pedido, hay), pedido } } : null;
      }
      case 'anotar_ingreso': {
        const d = { monto: plata(a.monto), de: texto(a.de, 40) };
        return d.monto ? { tipo: 'ingreso', datos: d } : null;
      }
      case 'anotar_tarea': {
        const min = Number(a.duracion_minutos) || 60;
        const dur = DURACIONES.reduce((m, x) => (Math.abs(x - min) < Math.abs(m - min) ? x : m), 60);
        const d = { titulo: texto(a.titulo) || 'Tarea', fecha: fechaOk(a.fecha), duracion: dur };
        return { tipo: 'tarea', datos: d };
      }
      case 'anotar_evento': {
        const d = { titulo: texto(a.titulo) || 'Evento', tipo: ['salida', 'cita', 'reunion', 'trabajo', 'otro'].includes(a.tipo) ? a.tipo : 'otro', fecha: fechaOk(a.fecha) || A().fecha(), hora: horaOk(a.hora), repite: ['no', 'semana', 'mes'].includes(a.repite) ? a.repite : 'no' };
        return { tipo: 'evento', datos: d };
      }
      case 'anotar_pago': {
        const t = A().TIPOS_PAGO[a.tipo] ? a.tipo : 'otro';
        const d = A().normalizarPago({ tipo: t, nombre: texto(a.nombre) || 'Pago', monto: plata(a.monto), fecha: fechaOk(a.fecha), mensual: Boolean(a.mensual),
          corte: a.corte, limite: a.limite, minimo: plata(a.minimo), tasa: a.tasa, cuotas: a.cuotas, pagadas: a.pagadas, variable: Boolean(a.variable), cada: a.cada });
        Object.keys(d).forEach((k) => d[k] === undefined && delete d[k]);
        if (t === 'tarjeta') return d.corte && d.limite ? { tipo: 'pago', datos: d } : null;
        if (t === 'prestamo' && !d.cuotas) return null;
        return d.monto && d.fecha ? { tipo: 'pago', datos: d } : null;
      }
      case 'anotar_meta': {
        const d = { tipo: a.tipo === 'ahorro' ? 'ahorro' : 'compra', nombre: texto(a.nombre) || 'Meta', precio: plata(a.precio), fecha: fechaOk(a.fecha) };
        return d.precio ? { tipo: 'meta', datos: d } : null;
      }
      case 'anotar_clase': {
        const dias = [...new Set((a.dias || []).map((d) => DIAS_TXT.indexOf(String(d).toLowerCase().replace('miercoles', 'miércoles').replace('sabado', 'sábado'))).filter((i) => i >= 0))];
        const ini = horaOk(a.inicio), fin = horaOk(a.fin);
        if (!dias.length || !ini || !fin || fin <= ini) return null;
        const aula = texto(a.aula, 30);
        const horarios = {}; dias.forEach((d) => { horarios[d] = { inicio: ini, fin, aula }; });
        return { tipo: 'clase', datos: { nombre: texto(a.nombre) || 'Clase', dias, horarios, inicio: ini, fin, aula } };
      }
      case 'anotar_entretenimiento': {
        if (!['pelicula', 'serie', 'libro'].includes(a.tipo) || !texto(a.titulo)) return null;
        return { tipo: 'entretenimiento', buscar: true, datos: { tipo: a.tipo, titulo: texto(a.titulo, 120), estado: ['quiero', 'empezado', 'terminado', 'ya_lo_habia'].includes(a.estado) ? a.estado : 'quiero', estrellas: Math.max(0, Math.min(5, Math.round(Number(a.estrellas) || 0))), inicio: fechaOk(a.inicio), fin: fechaOk(a.fin) } };
      }
      case 'cambiar_gasto': {
        const g = A().todos('gastos').find((x) => x.id === a.id);
        if (!g) return null;
        const nuevo = { descripcion: texto(a.descripcion) || g.descripcion, monto: a.monto != null ? plata(a.monto) : g.monto, categoria: CATS().includes(a.categoria) ? a.categoria : g.categoria, fecha: fechaOk(a.fecha) || g.fecha };
        if (nuevo.categoria === g.categoria && g.bolsillo) nuevo.bolsillo = g.bolsillo; // sale del mismo bolsillo
        return nuevo.monto ? { tipo: 'cambiar_gasto', id: g.id, antes: g, datos: nuevo } : null;
      }
      case 'cambiar_evento': {
        const e = A().todos('eventos').find((x) => x.id === a.id);
        if (!e) return null;
        return { tipo: 'cambiar_evento', id: e.id, antes: e, datos: { titulo: texto(a.titulo) || e.titulo, fecha: fechaOk(a.fecha) || e.fecha, hora: a.hora === '' ? '' : (horaOk(a.hora) || e.hora || '') } };
      }
      case 'cambiar_tarea': {
        const t = A().todos('tareas').find((x) => x.id === a.id);
        if (!t) return null;
        return { tipo: 'cambiar_tarea', id: t.id, antes: t, datos: { titulo: texto(a.titulo) || t.titulo, fecha: a.fecha === '' ? '' : (fechaOk(a.fecha) || t.fecha || '') } };
      }
      case 'marcar_hecho': {
        const col = a.tipo === 'pago' ? 'pagos' : 'tareas';
        const x = A().todos(col).find((i) => i.id === a.id);
        return x ? { tipo: 'hecho', col, id: x.id, datos: { nombre: x.titulo || x.nombre, monto: x.monto } } : null;
      }
      case 'borrar': {
        const cols = { gasto: 'gastos', tarea: 'tareas', evento: 'eventos', pago: 'pagos', meta: 'metas', clase: 'clases' };
        const col = cols[a.tipo];
        const x = col && A().todos(col).find((i) => i.id === a.id);
        return x ? { tipo: 'borrar', col, id: x.id, datos: { que: a.tipo, nombre: x.titulo || x.nombre || x.descripcion, monto: x.monto || x.precio } } : null;
      }
      case 'recomendar': {
        if (!['pelicula', 'serie', 'libro'].includes(a.tipo)) return null;
        const titulos = (a.titulos || []).map((t) => texto(t, 120)).filter(Boolean).slice(0, 5);
        return titulos.map((t) => ({ tipo: 'reco', buscar: true, datos: { tipo: a.tipo, titulo: t, estado: 'quiero' } }));
      }
      case 'recordar': {
        const nota = texto(a.nota, 160);
        return nota ? { tipo: 'recordar', datos: { nota } } : null;
      }
      default: return null;
    }
  }

  // Películas, series y libros: busca la portada y el título real antes de mostrar la tarjeta
  async function completarPropuestas(lista) {
    const ya = A().todos('entretenimiento');
    const salida = await Promise.all(lista.map(async (p) => {
      if (!p.buscar || !Orbita.entretenimiento) return p;
      const base = await Orbita.entretenimiento.buscarParaAsistente(p.datos.tipo, p.datos.titulo);
      if (!base) return null;
      if (p.tipo === 'reco') {
        if (base.fuente === 'manual') return null; // no se encontró: mejor no mostrar algo que tal vez no existe
        if (ya.some((x) => x.tipo === p.datos.tipo && ((base.fuenteId && x.fuenteId === base.fuenteId) || x.titulo.toLowerCase() === base.titulo.toLowerCase()))) return null; // ya lo tiene
      }
      return Object.assign({}, p, { buscar: false, base });
    }));
    return salida.filter(Boolean);
  }

  // Texto de la tarjeta de confirmación
  function resumenPropuesta(p) {
    const a = A(), d = p.datos;
    const cuando = (f) => (f ? a.cuando(f) : '');
    const cat = (id) => (a.CATEGORIAS.find((c) => c.id === id) || { nombre: id }).nombre;
    const nomB = (id) => (a.BOLSILLOS.find((x) => x.id === id) || { nombre: id }).nombre;
    const noAlcanza = (x, donde) => (x.pedido > x.monto ? `Pediste ${a.dinero(x.pedido)}, pero en ${donde} solo hay ${a.dinero(x.monto)}` : '');
    switch (p.tipo) {
      case 'gasto': return { titulo: 'Gasto', lineas: [d.descripcion, `${a.dinero(d.monto)} · ${cat(d.categoria)}`, cuando(d.fecha), d.bolsillo ? 'Sale de ' + nomB(d.bolsillo) : ''] };
      case 'mover': return { titulo: 'Mover plata', lineas: [a.dinero(d.monto), `De ${nomB(d.de)} a ${nomB(d.a)}`, noAlcanza(d, nomB(d.de))] };
      case 'apartar_meta': return { titulo: 'Apartar para una meta', lineas: [d.nombre, `${a.dinero(d.monto)} · sale de Libre`, noAlcanza(d, 'Libre')] };
      case 'apartar_pago': return { titulo: 'Apartar para un pago', lineas: [d.nombre, `${a.dinero(d.monto)} · de Libre a ${nomB('pagos')}`, noAlcanza(d, 'Libre')] };
      case 'ingreso': return { titulo: 'Llegó dinero', lineas: [a.dinero(d.monto), d.de ? 'De ' + d.de : '', 'Luego eliges cómo repartirlo'] };
      case 'tarea': return { titulo: 'Tarea', lineas: [d.titulo, d.fecha ? 'Para ' + cuando(d.fecha) : '', `Tarda ~${a.minutos(d.duracion)}`] };
      case 'evento': return { titulo: 'Evento', lineas: [d.titulo, `${cuando(d.fecha)}${d.hora ? ' · ' + a.hora(d.hora) : ''}`, d.repite === 'semana' ? 'Cada semana' : d.repite === 'mes' ? 'Cada mes' : ''] };
      case 'pago': return { titulo: a.TIPOS_PAGO[a.tipoPago(d)].nombre, lineas: [d.nombre, a.dinero(d.monto), d.sinFecha ? 'Sin fecha fija' : `${a.tipoPago(d) === 'tarjeta' ? 'Pago límite' : 'Vence'} ${cuando(d.fecha)}`, a.detallePago(d)].filter(Boolean) };
      case 'meta': return { titulo: d.tipo === 'ahorro' ? 'Meta de ahorro' : 'Meta de compra', lineas: [d.nombre, a.dinero(d.precio), d.fecha ? 'Para ' + cuando(d.fecha) : ''] };
      case 'clase': return { titulo: 'Clase', lineas: [d.nombre, d.dias.map((x) => a.DIAS[x]).join(', '), `${a.hora(d.inicio)} a ${a.hora(d.fin)}${d.aula ? ' · ' + d.aula : ''}`] };
      case 'entretenimiento': {
        const b = p.base || d;
        const tipoTxt = { pelicula: 'Película', serie: 'Serie', libro: 'Libro' }[d.tipo];
        const estado = Orbita.entretenimiento ? Orbita.entretenimiento.nombreEstado(d.tipo, d.estado) : d.estado;
        return { titulo: tipoTxt, img: b.portada, lineas: [b.titulo, [estado, d.estrellas ? '★'.repeat(d.estrellas) : '', d.estado === 'ya_lo_habia' ? 'de antes' : ''].filter(Boolean).join(' · '), [b.autor, b.anio].filter(Boolean).join(' · ')] };
      }
      case 'reco': {
        const b = p.base || d;
        return { titulo: { pelicula: 'Te recomiendo · película', serie: 'Te recomiendo · serie', libro: 'Te recomiendo · libro' }[d.tipo], img: b.portada, lineas: [b.titulo, [b.autor, b.anio, (b.generos || []).slice(0, 2).join(', ')].filter(Boolean).join(' · ')] };
      }
      case 'cambiar_gasto': {
        const x = p.antes, cambios = [];
        if (d.descripcion !== x.descripcion) cambios.push(`${x.descripcion} → ${d.descripcion}`);
        if (d.monto !== x.monto) cambios.push(`${a.dinero(x.monto)} → ${a.dinero(d.monto)}`);
        if (d.categoria !== x.categoria) cambios.push(`${cat(x.categoria)} → ${cat(d.categoria)}`);
        if (d.fecha !== x.fecha) cambios.push(`${cuando(x.fecha)} → ${cuando(d.fecha)}`);
        return { titulo: 'Cambiar gasto', lineas: [x.descripcion, ...(cambios.length ? cambios : ['Sin cambios'])] };
      }
      case 'cambiar_evento': return { titulo: 'Cambiar evento', lineas: [p.antes.titulo, `${cuando(p.antes.fecha)}${p.antes.hora ? ' ' + a.hora(p.antes.hora) : ''} → ${cuando(d.fecha)}${d.hora ? ' ' + a.hora(d.hora) : ''}`, d.titulo !== p.antes.titulo ? 'Nuevo nombre: ' + d.titulo : ''] };
      case 'cambiar_tarea': return { titulo: 'Cambiar tarea', lineas: [p.antes.titulo, d.titulo !== p.antes.titulo ? 'Nuevo nombre: ' + d.titulo : '', (d.fecha || '') !== (p.antes.fecha || '') ? `Para ${d.fecha ? cuando(d.fecha) : 'sin fecha'}` : ''] };
      case 'hecho': return { titulo: p.col === 'pagos' ? 'Marcar como pagado' : 'Marcar tarea como hecha', lineas: [d.nombre, p.col === 'pagos' ? `${a.dinero(d.monto)} · se anota como gasto` : ''] };
      case 'borrar': return { titulo: `Borrar ${d.que}`, lineas: [d.nombre, d.monto ? a.dinero(d.monto) : '', d.que === 'gasto' ? 'La plata vuelve a su bolsillo' : 'No se puede deshacer'] };
      case 'recordar': return { titulo: 'Recordar', lineas: [d.nota] };
      default: return { titulo: '', lineas: [] };
    }
  }

  // Guardar: igual que el formulario de "+ Anotar"
  function guardar(p) {
    const a = A(), d = Object.assign({}, p.datos);
    if (p.tipo === 'gasto') a.registrarGasto(d);
    else if (p.tipo === 'tarea') a.agregar('tareas', d);
    else if (p.tipo === 'evento') a.agregar('eventos', d);
    else if (p.tipo === 'pago') { a.agregar('pagos', d); if (d.monto > 0 && Orbita.finanzas) setTimeout(() => Orbita.finanzas.ofrecerApartar(), 60); }
    else if (p.tipo === 'meta') { const m = a.agregar('metas', Object.assign(d, { ahorrado: 0 })); if (Orbita.finanzas) setTimeout(() => Orbita.finanzas.ofrecerMeta(m.id), 60); }
    else if (p.tipo === 'clase') a.agregar('clases', d);
    else if (p.tipo === 'entretenimiento' || p.tipo === 'reco') Orbita.entretenimiento.guardarDesdeAsistente(p.base || d, p.tipo === 'reco' ? { estado: 'quiero' } : d);
    else if (p.tipo === 'cambiar_gasto') { quitarGasto(p.id); a.registrarGasto(d); }
    else if (p.tipo === 'cambiar_evento') a.actualizar('eventos', p.id, d);
    else if (p.tipo === 'cambiar_tarea') a.actualizar('tareas', p.id, d);
    else if (p.tipo === 'hecho') { if (p.col === 'pagos') a.marcarPagado(p.id); else a.marcarHecha(p.id); }
    else if (p.tipo === 'borrar') { if (p.col === 'gastos') quitarGasto(p.id); else a.quitar(p.col, p.id); }
    else if (p.tipo === 'mover') a.moverBolsillo(d.de, d.a, d.monto);
    else if (p.tipo === 'apartar_meta') a.apartarParaMeta(p.id, d.monto);
    else if (p.tipo === 'apartar_pago') a.apartarDeLibre(d.monto, d.nombre, p.id);
    else if (p.tipo === 'recordar') guardarNotas(notas().concat({ id: Date.now().toString(36), texto: d.nota, fecha: a.fecha() }));
  }

  // Borra un gasto devolviendo la plata a sus bolsillos (como borrarlo del historial)
  function quitarGasto(id) {
    const a = A();
    const mov = a.todos('movimientos').find((m) => m.refId === id && (m.tipo === 'salio' || m.tipo === 'pago'));
    if (mov) a.borrarMovimiento(mov.id);
    else a.quitar('gastos', id);
  }

  /* ---------- Archivos: PDF y fotos van directo a Gemini; Word (.docx) se abre aquí ---------- */

  const MAX_ARCHIVO = 15 * 1024 * 1024;
  const TIPOS_OK = /^(application\/pdf|image\/(jpeg|png|webp|heic|heif))$/;
  const esDocx = (f) => /\.docx$/i.test(f.name) || f.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

  const aBase64 = (archivo) => new Promise((ok, mal) => {
    const lector = new FileReader();
    lector.onload = () => ok(String(lector.result).split(',')[1]);
    lector.onerror = () => mal(new Error('leer'));
    lector.readAsDataURL(archivo);
  });

  // Un .docx es un zip: busca "word/document.xml", lo descomprime y saca el texto (con las tablas en filas)
  async function textoDocx(archivo) {
    const buf = new Uint8Array(await archivo.arrayBuffer());
    const dv = new DataView(buf.buffer);
    let fin = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) { if (dv.getUint32(i, true) === 0x06054b50) { fin = i; break; } }
    if (fin < 0) throw new Error('docx');
    let pos = dv.getUint32(fin + 16, true);
    const total = dv.getUint16(fin + 10, true);
    for (let k = 0; k < total; k++) {
      if (dv.getUint32(pos, true) !== 0x02014b50) break;
      const metodo = dv.getUint16(pos + 10, true), tam = dv.getUint32(pos + 20, true);
      const largoNombre = dv.getUint16(pos + 28, true), extra = dv.getUint16(pos + 30, true), coment = dv.getUint16(pos + 32, true);
      const local = dv.getUint32(pos + 42, true);
      const nombre = new TextDecoder().decode(buf.subarray(pos + 46, pos + 46 + largoNombre));
      if (nombre === 'word/document.xml') {
        const inicio = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
        const datos = buf.subarray(inicio, inicio + tam);
        let xml;
        if (metodo === 0) xml = new TextDecoder().decode(datos);
        else xml = await new Response(new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
        const div = document.createElement('div');
        return xml.replace(/<w:tab\/>/g, '\t').replace(/<\/w:tc>/g, ' | ').replace(/<\/w:(p|tr)>/g, '\n').replace(/<[^>]+>/g, '')
          .replace(/&(amp|lt|gt|quot|apos|#\d+);/g, (m) => { div.innerHTML = m; return div.textContent; })
          .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 30000);
      }
      pos += 46 + largoNombre + extra + coment;
    }
    throw new Error('docx');
  }

  // Convierte el archivo en partes para Gemini
  async function partesArchivo(archivo) {
    if (esDocx(archivo)) return [{ text: `Contenido del archivo de Word "${archivo.name}":\n${await textoDocx(archivo)}` }];
    return [{ inlineData: { mimeType: archivo.type, data: await aBase64(archivo) } }];
  }

  /* ---------- Hablar con Gemini ---------- */

  const chat = () => Orbita.datos.leer('nube-asistente-chat', []);
  const guardarChat = (lista) => Orbita.datos.guardar('nube-asistente-chat', lista.slice(-MAX_CHAT));

  async function preguntar(mensaje, archivo) {
    const historial = chat().filter((m) => m.texto).slice(0, -1).slice(-12).map((m) => ({ role: m.rol === 'yo' ? 'user' : 'model', parts: [{ text: m.texto }] }));
    const partes = [{ text: mensaje }];
    if (archivo) {
      try { partes.push(...await partesArchivo(archivo)); } catch { throw Object.assign(new Error('archivo'), { tipo: 'archivo' }); }
    }
    const cuerpo = {
      systemInstruction: { parts: [{ text: instrucciones() }] },
      contents: historial.concat({ role: 'user', parts: partes }),
      tools: [{ functionDeclarations: FUNCIONES() }],
      generationConfig: { temperature: 0.4, maxOutputTokens: 2048 }
    };
    const lista = await modelos();
    let ultimoError = null;
    for (const modelo of lista) {
      let r;
      try {
        r = await fetch(`${API}/models/${modelo}:generateContent`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': llave() }, body: JSON.stringify(cuerpo)
        });
      } catch {
        throw Object.assign(new Error('red'), { tipo: 'red' });
      }
      if (r.ok) {
        const d = await r.json();
        const partes = (((d.candidates || [])[0] || {}).content || {}).parts || [];
        const textoIA = partes.filter((p) => p.text && !p.thought).map((p) => p.text).join('\n').trim();
        const llamadas = partes.filter((p) => p.functionCall);
        const propuestas = await completarPropuestas(llamadas.flatMap((p) => [].concat(propuesta(p.functionCall) || [])));
        return { texto: textoIA, propuestas, llamadas: llamadas.length };
      }
      const err = await r.json().catch(() => ({}));
      const msg = ((err.error || {}).message || '').toLowerCase();
      if (r.status === 400 && /api key|api_key/.test(msg)) throw Object.assign(new Error('llave'), { tipo: 'llave' });
      if (r.status === 403) throw Object.assign(new Error('llave'), { tipo: 'llave' });
      ultimoError = r.status === 429 ? 'limite' : 'otro';
      if (r.status === 404 || r.status === 429 || r.status >= 500) { if (r.status === 404) Orbita.datos.borrar('nube-gemini-modelos'); continue; } // prueba el siguiente modelo
      break;
    }
    throw Object.assign(new Error(ultimoError || 'otro'), { tipo: ultimoError || 'otro' });
  }

  const ERRORES = {
    llave: 'La llave de Gemini no funciona. Revísala en Ajustes → Asistente.',
    limite: 'Llegaste al límite gratis de Gemini por ahora. Intenta en un rato (el límite diario se reinicia a las 3 a. m.).',
    red: 'No hay internet. Intenta de nuevo cuando tengas conexión.',
    archivo: 'No pude abrir ese archivo. Si es Word, guárdalo como .docx o PDF e inténtalo otra vez.',
    otro: 'Gemini no respondió bien. Intenta de nuevo.'
  };

  /* ---------- Pantalla del chat ---------- */

  // Texto de Gemini: se protege todo y solo se permite **negrita** y saltos de línea
  const formato = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');

  function burbuja(m, i) {
    if (m.rol === 'yo') return `<li class="asis-msg asis-msg--yo">${esc(m.texto)}</li>`;
    const tarjetas = (m.propuestas || []).map((p, j) => {
      const r = resumenPropuesta(p);
      const hecho = { guardado: { borrar: 'Borrado', hecho: 'Listo', recordar: 'Lo recordaré', reco: 'Agregado a tu lista' }[p.tipo] || 'Guardado', no: 'Descartado', abierto: 'Abierto en el formulario' }[p.estado] || '';
      const boton = { ingreso: 'Repartir', borrar: 'Borrar', hecho: 'Marcar', recordar: 'Recordar', reco: 'Agregar a mi lista', cambiar_gasto: 'Cambiar', cambiar_evento: 'Cambiar', cambiar_tarea: 'Cambiar' }[p.tipo] || 'Guardar';
      const editable = ['gasto', 'tarea', 'evento', 'pago', 'meta', 'clase'].includes(p.tipo);
      const img = r.img && /^https:\/\//.test(r.img) ? `<img class="asis-prop__img" src="${esc(r.img)}" alt="" loading="lazy">` : '';
      return `<div class="asis-prop ${hecho ? 'asis-prop--hecha' : ''} ${img ? 'asis-prop--img' : ''}">
        ${img}<div class="asis-prop__texto">
        <span class="etiqueta">${esc(r.titulo)}</span>
        ${r.lineas.filter(Boolean).map((l, k) => k === 0 ? `<strong>${esc(l)}</strong>` : `<span>${esc(l)}</span>`).join('')}
        ${hecho ? `<span class="asis-prop__estado">${p.estado === 'guardado' ? Orbita.icono('check', 16) : ''} ${hecho}</span>` : `
        <div class="asis-prop__botones">
          <button class="boton ${p.tipo === 'borrar' ? 'boton--peligro' : 'boton--principal'}" type="button" data-prop="${i}:${j}:si">${boton}</button>
          ${editable ? `<button class="boton" type="button" data-prop="${i}:${j}:editar">Editar</button>` : ''}
          <button class="boton boton--texto" type="button" data-prop="${i}:${j}:no">No</button>
        </div>`}
      </div></div>`;
    }).join('');
    return `<li class="asis-msg asis-msg--ia ${m.error ? 'asis-msg--error' : ''}">${m.texto ? `<p>${formato(m.texto)}</p>` : ''}${tarjetas}</li>`;
  }

  const SUGERENCIAS = ['¿Qué tengo mañana?', 'Gasté 15 mil en almuerzo', '¿Cómo me fue esta semana?', 'Organízame la semana', 'Recomiéndame una serie', '¿Cuánto puedo gastar al día?'];

  function pantallaLlave() {
    return `<div class="asis-llave">
      <p style="margin: 0">Para usar el asistente necesitas una <strong>llave gratis de Gemini</strong>:</p>
      <ol class="asis-pasos">
        <li>Entra a <strong>aistudio.google.com</strong> con tu cuenta de Google.</li>
        <li>Toca <strong>Get API key</strong> → <strong>Create API key</strong>. No actives facturación.</li>
        <li>Copia la llave y pégala aquí.</li>
      </ol>
      <form class="formulario" id="asis-form-llave" novalidate>
        <label class="campo"><span class="campo__texto">Llave de Gemini</span>
          <input class="entrada" name="llave" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Pega tu llave aquí"></label>
        <p class="formulario__error" role="alert" hidden></p>
        <button class="boton boton--principal" type="submit">Guardar llave</button>
      </form>
      <p class="nota" style="margin: 0">La llave queda solo en este celular. En el plan gratis, Google puede usar lo que le escribes para mejorar sus productos: no pongas contraseñas ni números de cuenta.</p>
    </div>`;
  }

  function abrir(modo) {
    Orbita.app.abrirHoja(modo === 'test' ? 'Lo que sé de ti' : 'Asistente', () => `<div class="asis" id="asis"></div>`, (hoja) => {
      const zona = hoja.querySelector('#asis');
      if (modo === 'test') pintarTest(zona, true); else pintar(zona);
    });
  }

  /* ---------- Test de bienvenida: lo básico para que el asistente te conozca ---------- */

  const OPCIONES = {
    trato: [['relajado, como un amigo', 'Relajado'], ['normal', 'Normal'], ['formal', 'Formal']],
    respuestas: [['cortas', 'Cortas'], ['detalladas', 'Detalladas']],
    dedica: ['Estudio', 'Trabajo'],
    metasPlata: ['Ahorrar', 'Pagar deudas', 'Controlar mis gastos', 'Comprar algo'],
    pelis: ['Acción', 'Comedia', 'Drama', 'Terror', 'Ciencia ficción', 'Animación', 'Anime', 'Romance', 'Suspenso', 'Documentales'],
    libros: ['Novela', 'Fantasía', 'Ciencia ficción', 'Misterio', 'Romance', 'Historia', 'Desarrollo personal', 'Cómics y manga'],
    ayuda: ['Organizar mi tiempo', 'Mi plata', 'Recomendaciones', 'Estudiar', 'Recordarme cosas']
  };

  const GASTOS_SEMANA = [['transporte', 'Transporte (gasolina, bus)'], ['comida', 'Comida'], ['salidas', 'Salidas'], ['otros', 'Otros']];
  const numDe = (v) => { const n = parseInt(String(v || '').replace(/\D/g, ''), 10); return Number.isFinite(n) ? n : 0; };

  // Filas que se agregan: una deuda (nombre, cuánto, cuándo, cada mes) o una meta (nombre, precio, ya ahorrado)
  function filaTest(tipo, k) {
    const hoy = A().fecha();
    if (tipo === 'bolsillo') {
      return `<div class="asis-fila" data-fila="bolsillo">
          <div class="horario__horas">
            <label class="campo"><span class="campo__texto">Bolsillo</span><input class="entrada" name="b_nombre_${k}" maxlength="24" placeholder="Ropa"></label>
            <label class="campo"><span class="campo__texto">¿Cuánto a la semana?</span><input class="entrada" name="b_semana_${k}" inputmode="numeric" data-plata placeholder="$ 0"></label>
          </div>
          <p class="asis-evalua" data-evalua aria-live="polite"></p>
          <button class="boton boton--texto" type="button" data-quitar-fila>Quitar</button></div>`;
    }
    return tipo === 'deuda'
      ? `<div class="asis-fila" data-fila="deuda">
          <label class="campo"><span class="campo__texto">Tipo</span><select class="entrada" name="d_tipo_${k}" data-tipo-deuda>
            ${Object.entries(A().TIPOS_PAGO).map(([id, t]) => `<option value="${id}" ${id === 'otro' ? 'selected' : ''}>${t.nombre}</option>`).join('')}</select></label>
          <label class="campo"><span class="campo__texto">¿Qué es?</span><input class="entrada" name="d_nombre_${k}" maxlength="40" placeholder="Plan del celular"></label>
          <div class="horario__horas">
            <label class="campo"><span class="campo__texto" data-txt-monto>¿Cuánto?</span><input class="entrada" name="d_monto_${k}" inputmode="numeric" data-plata placeholder="$ 0"></label>
            <label class="campo" data-solo="prestamo servicio suscripcion persona otro"><span class="campo__texto">¿Para cuándo?</span><input class="entrada" type="date" name="d_fecha_${k}" min="${hoy}" value="${hoy}"></label>
          </div>
          <div class="horario__horas" data-solo="tarjeta" hidden>
            <label class="campo"><span class="campo__texto">Día de corte</span><input class="entrada" name="d_corte_${k}" inputmode="numeric" maxlength="2" placeholder="Del 1 al 31"></label>
            <label class="campo"><span class="campo__texto">Día límite de pago</span><input class="entrada" name="d_limite_${k}" inputmode="numeric" maxlength="2" placeholder="Del 1 al 31"></label>
          </div>
          <div class="horario__horas" data-solo="prestamo" hidden>
            <label class="campo"><span class="campo__texto">Cuotas en total</span><input class="entrada" name="d_cuotas_${k}" inputmode="numeric" maxlength="3" placeholder="12"></label>
            <label class="campo"><span class="campo__texto">Ya pagadas</span><input class="entrada" name="d_pagadas_${k}" inputmode="numeric" maxlength="3" placeholder="0"></label>
          </div>
          <label class="campo campo--fila" data-solo="otro"><input type="checkbox" class="casilla" name="d_mensual_${k}"><span class="campo__texto">Se paga cada mes</span></label>
          <button class="boton boton--texto" type="button" data-quitar-fila>Quitar</button></div>`
      : `<div class="asis-fila" data-fila="meta">
          <label class="campo"><span class="campo__texto">¿Para qué ahorras?</span><input class="entrada" name="m_nombre_${k}" maxlength="40" placeholder="Audífonos"></label>
          <div class="horario__horas">
            <label class="campo"><span class="campo__texto">¿Cuánto cuesta?</span><input class="entrada" name="m_precio_${k}" inputmode="numeric" data-plata placeholder="$ 0"></label>
            <label class="campo"><span class="campo__texto">Ya tengo ahorrado</span><input class="entrada" name="m_ahorrado_${k}" inputmode="numeric" data-plata placeholder="$ 0"></label>
          </div>
          <button class="boton boton--texto" type="button" data-quitar-fila>Quitar</button></div>`;
  }

  function chipsTest(id, opciones, elegidos, unico) {
    const lista = opciones.map((o) => (Array.isArray(o) ? o : [o, o]));
    return `<div class="chips" role="group" data-test="${id}" ${unico ? 'data-unico' : ''}>${lista.map(([v, n]) =>
      `<button class="chip" type="button" data-valor="${esc(v)}" aria-pressed="${[].concat(elegidos || []).includes(v)}">${esc(n)}</button>`).join('')}</div>`;
  }

  function pintarTest(zona, editando) {
    const p = perfil() || { nombre: (Orbita.ajustes.valores && Orbita.ajustes.valores.nombre) || '', trato: 'relajado, como un amigo', respuestas: 'cortas' };
    const grupo = (titulo, html, ayuda) => `<fieldset class="campo asis-test__grupo"><legend class="campo__texto">${titulo}</legend>${ayuda ? `<span class="nota">${ayuda}</span>` : ''}${html}</fieldset>`;
    zona.innerHTML = `
      <form class="formulario asis-test" novalidate>
        <p style="margin: 0">${editando ? 'Cambia lo que quieras. El asistente lo usa en cada respuesta.' : '<strong>Conozcámonos.</strong> Son unas preguntas rápidas para que el asistente te ayude mejor desde el principio. Todas son opcionales.'}</p>
        <label class="campo"><span class="campo__texto">¿Cómo te llamo?</span><input class="entrada" name="nombre" maxlength="30" value="${esc(p.nombre || '')}" placeholder="Santi"></label>
        ${grupo('¿Cómo quieres que te hable?', chipsTest('trato', OPCIONES.trato, p.trato, true))}
        ${grupo('Respuestas', chipsTest('respuestas', OPCIONES.respuestas, p.respuestas, true))}
        ${grupo('¿A qué te dedicas?', chipsTest('dedica', OPCIONES.dedica, p.dedica))}
        <label class="campo"><span class="campo__texto">¿Qué estudias o en qué trabajas? (opcional)</span><input class="entrada" name="carrera" maxlength="60" value="${esc(p.carrera || '')}" placeholder="Ingeniería Multimedia"></label>
        <div class="horario__horas">
          <label class="campo"><span class="campo__texto">Te levantas a las</span><input class="entrada" type="time" name="despierta" value="${esc(p.despierta || '')}"></label>
          <label class="campo"><span class="campo__texto">Te acuestas a las</span><input class="entrada" type="time" name="duerme" value="${esc(p.duerme || '')}"></label>
        </div>
        <h3 class="asis-test__titulo">Tu plata</h3>
        ${A().totalCuentas() > 0
          ? `<p class="nota" style="margin: 0">Ya tienes ${A().dinero(A().totalCuentas())} anotado en tus bolsillos.</p>`
          : `<label class="campo"><span class="campo__texto">¿Cuánta plata tienes ahora? (sumando todo)</span><input class="entrada" name="dinero" inputmode="numeric" data-plata placeholder="$ 0"></label>`}
        <div class="horario__horas">
          <label class="campo"><span class="campo__texto">Te llega fijo (mesada, sueldo…)</span><input class="entrada" name="ingresoMonto" inputmode="numeric" data-plata value="${p.ingresoMonto ? A().dineroCampo(p.ingresoMonto) : ''}" placeholder="$ 0"></label>
          <label class="campo"><span class="campo__texto">¿Cada cuánto?</span><select class="entrada" name="ingresoCada">${[['', 'No tengo fijo'], ['semana', 'Cada semana'], ['quincena', 'Cada quincena'], ['mes', 'Cada mes']].map(([v, n]) => `<option value="${v}" ${p.ingresoCada === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        </div>
        ${grupo('Deudas o pagos que tienes', `${A().todos('pagos').length ? `<span class="nota">Ya tienes: ${A().todos('pagos').map((x) => esc(x.nombre)).join(', ')}.</span>` : ''}<div class="asis-filas" data-filas="deuda"></div><button class="boton" type="button" data-mas="deuda">+ Agregar deuda o pago</button>`, 'Ej: celular cada mes, tarjeta, préstamo a un amigo.')}
        ${grupo('Metas de ahorro', `${A().todos('metas').length ? `<span class="nota">Ya tienes: ${A().todos('metas').map((x) => esc(x.nombre)).join(', ')}.</span>` : ''}<div class="asis-filas" data-filas="meta"></div><button class="boton" type="button" data-mas="meta">+ Agregar meta</button>`, 'Algo que quieres comprar o para lo que ahorras.')}
        ${grupo('¿Cuánto gastas más o menos a la semana?', `<div class="asis-gastos">${GASTOS_SEMANA.map(([id, n]) => `<label class="campo"><span class="campo__texto">${n}</span><input class="entrada" name="gs_${id}" inputmode="numeric" data-plata value="${p.gastoSemana && p.gastoSemana[id] ? A().dineroCampo(p.gastoSemana[id]) : ''}" placeholder="$ 0"></label>`).join('')}</div>`)}
        <label class="campo"><span class="campo__texto">Cuéntame cómo repartes hoy tu plata (opcional)</span><textarea class="entrada" name="repartoTexto" rows="2" maxlength="300" placeholder="Ej: me llegan 100 mil a la semana: 50 o 60 para gasolina y el resto para lo que toque">${esc(p.repartoTexto || '')}</textarea></label>
        ${grupo('Tus bolsillos', `<span class="nota">Ahorro, Pagos y deudas, Metas y Libre siempre están. ¿Quieres también estos?</span>
          ${['transporte', 'salidas'].map((id) => `<label class="campo campo--fila"><input type="checkbox" class="casilla" name="usa_${id}" ${A().ocultos_().includes(id) ? '' : 'checked'}><span class="campo__texto">${id === 'transporte' ? 'Transporte (gasolina, bus)' : 'Salidas (planes, comer afuera)'}</span></label>`).join('')}
          ${A().BOLSILLOS.some((x) => x.propio) ? `<span class="nota">Ya tienes: ${A().BOLSILLOS.filter((x) => x.propio).map((x) => esc(x.nombre)).join(', ')}.</span>` : ''}
          <span class="nota">¿Qué otro bolsillo te gustaría tener? Te digo si te alcanza.</span>
          <div class="asis-filas" data-filas="bolsillo"></div><button class="boton" type="button" data-mas="bolsillo">+ Agregar bolsillo</button>
          <div class="asis-consejo" data-consejo aria-live="polite" hidden></div>`)}
        <label class="campo"><span class="campo__texto">Máximo que quieres gastar a la semana (opcional)</span><input class="entrada" name="topeSemana" inputmode="numeric" data-plata value="${p.topeSemana ? A().dineroCampo(p.topeSemana) : ''}" placeholder="$ 100.000"></label>
        ${grupo('Con tu plata quieres…', chipsTest('metasPlata', OPCIONES.metasPlata, p.metasPlata))}
        <h3 class="asis-test__titulo">Tus gustos</h3>
        ${grupo('Películas y series que te gustan', chipsTest('pelis', OPCIONES.pelis, p.pelis))}
        ${grupo('Libros que te gustan', chipsTest('libros', OPCIONES.libros, p.libros))}
        <label class="campo"><span class="campo__texto">Música que te gusta (artistas o géneros)</span><input class="entrada" name="musica" maxlength="120" value="${esc(p.musica || '')}" placeholder="Milo J, Morat, reguetón…"></label>
        ${grupo('¿En qué quieres que te ayude más?', chipsTest('ayuda', OPCIONES.ayuda, p.ayuda))}
        <label class="campo"><span class="campo__texto">Algo más que deba saber (opcional)</span><textarea class="entrada" name="otro" rows="2" maxlength="300" placeholder="Ej: trabajo los fines de semana">${esc(p.otro || '')}</textarea></label>
        <p class="formulario__error" role="alert" hidden></p>
        <button class="boton boton--principal" type="submit">${editando ? 'Guardar' : 'Listo'}</button>
        ${editando ? '' : '<button class="boton boton--texto" type="button" data-saltar>Saltar por ahora</button>'}
      </form>`;
    const form = zona.querySelector('form');
    form.querySelectorAll('[data-test]').forEach((g) => g.addEventListener('click', (e) => {
      const b = e.target.closest('[data-valor]');
      if (!b) return;
      const activo = b.getAttribute('aria-pressed') === 'true';
      if (g.hasAttribute('data-unico')) g.querySelectorAll('[data-valor]').forEach((o) => o.setAttribute('aria-pressed', 'false'));
      b.setAttribute('aria-pressed', String(!activo || g.hasAttribute('data-unico')));
    }));
    const tope = form.elements.topeSemana;
    // Campos de plata: se escriben con puntos ($ 20.000)
    form.addEventListener('input', (e) => {
      if (!e.target.matches('[data-plata]')) return;
      const n = numDe(e.target.value);
      e.target.value = n ? A().dineroCampo(n) : '';
    });
    // Bolsillos que quieres: te digo en vivo si te alcanza
    const leerGastos = () => { const g = {}; GASTOS_SEMANA.forEach(([id]) => { const v = numDe(form.elements['gs_' + id].value); if (v) g[id] = v; }); return g; };
    const leerBolsillos = () => [...form.querySelectorAll('[data-fila="bolsillo"]')].map((f) => ({ f, nombre: f.querySelector('[name^="b_nombre_"]').value.replace(/\s+/g, ' ').trim(), semana: numDe(f.querySelector('[name^="b_semana_"]').value) }));
    // Lo que toca apartar cada semana para las deudas (las que escribes aquí y las que ya tienes)
    const deudasSemana = () => {
      const hoyF = A().fecha();
      const filasD = [...form.querySelectorAll('[data-fila="deuda"]')].map((f) => ({ monto: numDe(f.querySelector('[name^="d_monto_"]').value), fecha: f.querySelector('[name^="d_fecha_"]').value }));
      return filasD.concat(A().todos('pagos')).filter((d) => d.monto && d.fecha).reduce((a, d) => a + d.monto / Math.max(1, Math.ceil((A().diasEntre(hoyF, d.fecha) + 1) / 7)), 0);
    };
    const datosPlata = () => ({ ingresoMonto: numDe(form.elements.ingresoMonto.value), ingresoCada: form.elements.ingresoCada.value, gastoSemana: leerGastos(), deudasSemana: deudasSemana() });
    function evaluar() {
      const filasB = leerBolsillos();
      const r = A().evaluarBolsillos(filasB.filter((x) => x.nombre), datosPlata());
      let k = 0;
      filasB.forEach((x) => {
        const p2 = x.f.querySelector('[data-evalua]');
        if (!x.nombre) { p2.textContent = ''; p2.className = 'asis-evalua'; return; }
        const fr = r.filas[k++];
        p2.textContent = fr.texto;
        p2.className = 'asis-evalua asis-evalua--' + fr.estado;
      });
      const c = form.querySelector('[data-consejo]');
      c.hidden = !r.consejo;
      c.textContent = r.consejo;
    }
    form.addEventListener('input', evaluar);
    form.addEventListener('change', evaluar);
    // Deudas: según el tipo, muestra lo que hace falta (corte y límite, cuotas…)
    const TXT_MONTO = { tarjeta: '¿Cuánto debes ahora?', prestamo: '¿Cuánto es la cuota?', servicio: '¿Cuánto llega?', suscripcion: '¿Cuánto cuesta?', persona: '¿Cuánto le debes?' };
    form.addEventListener('change', (e) => {
      const sel = e.target.closest('[data-tipo-deuda]');
      if (!sel) return;
      const fila = sel.closest('[data-fila="deuda"]');
      fila.querySelectorAll('[data-solo]').forEach((x) => { x.hidden = !x.dataset.solo.split(' ').includes(sel.value); });
      fila.querySelector('[data-txt-monto]').textContent = TXT_MONTO[sel.value] || '¿Cuánto?';
    });
    let filas = 0;
    form.querySelectorAll('[data-mas]').forEach((b) => b.addEventListener('click', () => {
      const caja = form.querySelector(`[data-filas="${b.dataset.mas}"]`);
      caja.insertAdjacentHTML('beforeend', filaTest(b.dataset.mas, filas++));
      caja.lastElementChild.querySelector('input').focus();
      evaluar();
    }));
    form.addEventListener('click', (e) => { const q = e.target.closest('[data-quitar-fila]'); if (q) { q.closest('.asis-fila').remove(); evaluar(); } });
    evaluar();
    const saltar = form.querySelector('[data-saltar]');
    if (saltar) saltar.addEventListener('click', () => { Orbita.datos.guardar('nube-asistente-test-saltado', true); pintar(zona); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const elegidos = (id) => [...form.querySelectorAll(`[data-test="${id}"] [aria-pressed="true"]`)].map((b) => b.dataset.valor);
      const txt = (k, n) => form.elements[k].value.replace(/\s+/g, ' ').trim().slice(0, n);
      const error = form.querySelector('.formulario__error');
      // Deudas y metas que escribiste (las incompletas se ignoran)
      const deudas = [...form.querySelectorAll('[data-fila="deuda"]')].map((f) => {
        const v = (n) => f.querySelector(`[name^="d_${n}_"]`);
        const tipo = v('tipo').value;
        return A().normalizarPago({ tipo, nombre: v('nombre').value.trim().slice(0, 40), monto: numDe(v('monto').value), fecha: tipo === 'tarjeta' ? '' : v('fecha').value, mensual: v('mensual').checked,
          corte: v('corte').value, limite: v('limite').value, cuotas: v('cuotas').value, pagadas: v('pagadas').value });
      }).filter((d) => d.nombre && (d.tipo === 'tarjeta' ? d.corte && d.limite : d.monto && /^\d{4}-\d{2}-\d{2}$/.test(d.fecha) && (d.tipo !== 'prestamo' || d.cuotas)));
      const metasNuevas = [...form.querySelectorAll('[data-fila="meta"]')].map((f) => {
        const v = (n) => f.querySelector(`[name^="m_${n}_"]`);
        const precio = numDe(v('precio').value);
        return { tipo: 'ahorro', nombre: v('nombre').value.trim().slice(0, 40), precio, ahorrado: Math.min(numDe(v('ahorrado').value), precio) };
      }).filter((m) => m.nombre && m.precio);
      const dinero = form.elements.dinero ? numDe(form.elements.dinero.value) : 0;
      const yaAhorrado = metasNuevas.reduce((a, m) => a + m.ahorrado, 0);
      if (yaAhorrado > dinero && form.elements.dinero) {
        error.textContent = `Lo que ya tienes ahorrado para tus metas (${A().dineroCampo(yaAhorrado)}) debe estar dentro de la plata que tienes ahora.`;
        error.hidden = false; return;
      }
      const gastoSemana = {};
      GASTOS_SEMANA.forEach(([id]) => { const v = numDe(form.elements['gs_' + id].value); if (v) gastoSemana[id] = v; });
      const n = numDe(tope.value);
      Orbita.datos.guardar('asistente-perfil', {
        nombre: txt('nombre', 30), trato: elegidos('trato')[0] || '', respuestas: elegidos('respuestas')[0] || '',
        dedica: elegidos('dedica'), carrera: txt('carrera', 60), despierta: form.elements.despierta.value, duerme: form.elements.duerme.value,
        metasPlata: elegidos('metasPlata'), topeSemana: n, ingresoMonto: numDe(form.elements.ingresoMonto.value), ingresoCada: form.elements.ingresoCada.value, gastoSemana,
        repartoTexto: txt('repartoTexto', 300),
        pelis: elegidos('pelis'), libros: elegidos('libros'),
        musica: txt('musica', 120), ayuda: elegidos('ayuda'), otro: txt('otro', 300), fecha: A().fecha()
      });
      // Primero bolsillos, pagos y metas (así el reparto de la plata ya los tiene en cuenta), luego la plata
      const a = A();
      ['transporte', 'salidas'].forEach((id) => {
        const quiere = form.elements['usa_' + id].checked;
        if (quiere === a.ocultos_().includes(id)) a.ocultarBolsillo(id, !quiere);
      });
      const evalB = a.evaluarBolsillos(leerBolsillos().filter((x) => x.nombre), datosPlata());
      const paraMeta = [];
      const noAlcanza = [];
      let bolsillosNuevos = 0;
      evalB.filas.forEach((f) => {
        if (f.estado === 'repetido') return;
        if (f.estado === 'meta') { paraMeta.push(f.nombre); return; }
        if (a.BOLSILLOS.some((x) => x.nombre.toLowerCase() === f.nombre.toLowerCase())) return;
        if (f.estado === 'alto' && !f.sugerido) { noAlcanza.push(f.nombre); return; }
        a.agregarBolsillo(f.nombre.charAt(0).toUpperCase() + f.nombre.slice(1), 0, f.estado === 'alto' ? f.sugerido : f.semana);
        bolsillosNuevos++;
      });
      deudas.forEach((d) => a.agregar('pagos', d));
      metasNuevas.forEach((m) => a.agregar('metas', Object.assign({}, m, { fecha: '' })));
      if (dinero) {
        const resto = dinero - yaAhorrado;
        if (resto > 0) a.registrarIngreso({ monto: resto, de: 'Lo que ya tenía', yaTenia: true }, a.analizar(resto, { yaTenia: true }));
        if (yaAhorrado) {
          const b = a.bolsillos(); b.metas = (b.metas || 0) + yaAhorrado; a.guardarBolsillos(b);
          a.anotar('entro', 'Ya ahorrado para tus metas', yaAhorrado, { metas: yaAhorrado });
        }
      }
      if (deudas.length || metasNuevas.length || dinero || bolsillosNuevos) window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: { coleccion: 'todo' } }));
      const hechos = [dinero && `repartí ${a.dineroCampo(dinero)} en tus bolsillos`, deudas.length && `anoté ${deudas.length} pago(s)`, metasNuevas.length && `creé ${metasNuevas.length} meta(s)`, bolsillosNuevos && `creé ${bolsillosNuevos} bolsillo(s)`, paraMeta.length && `${paraMeta.join(' y ')} mejor como meta`, noAlcanza.length && `${noAlcanza.join(' y ')} todavía no te ${noAlcanza.length > 1 ? 'alcanzan' : 'alcanza'}`].filter(Boolean);
      if (editando) { Orbita.app.cerrarHoja(); Orbita.app.avisar(hechos.length ? 'Listo: ' + hechos.join(', ') : 'Listo, ya lo tengo en cuenta'); return; }
      if (hechos.length) Orbita.app.avisar('Listo: ' + hechos.join(', '));
      pintar(zona);
    });
  }

  function pintar(zona) {
    if (!zona) return;
    if (!llave()) {
      zona.innerHTML = pantallaLlave();
      const form = zona.querySelector('#asis-form-llave');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const k = form.elements.llave.value.trim();
        const error = form.querySelector('.formulario__error');
        if (!/^[A-Za-z0-9._-]{20,}$/.test(k)) { error.textContent = 'Esa llave no parece válida. Cópiala completa desde AI Studio.'; error.hidden = false; return; }
        guardarLlave(k);
        pintar(zona);
      });
      return;
    }
    if (!perfil() && !Orbita.datos.leer('nube-asistente-test-saltado', false)) { pintarTest(zona, false); return; }
    const lista = chat();
    zona.innerHTML = `
      <ol class="asis-lista" id="asis-lista" aria-live="polite" tabindex="0" aria-label="Conversación">
        ${lista.length ? lista.map(burbuja).join('') : `<li class="asis-msg asis-msg--ia"><p>Hola${perfil() && perfil().nombre ? ', ' + esc(perfil().nombre) : ''}. Puedo anotar, cambiar o borrar gastos, tareas, eventos, deudas, metas, clases, películas, series y libros; responderte sobre tu agenda y tu plata, y darte sugerencias cuando me las pidas. ¿Qué necesitas?</p></li>`}
      </ol>
      ${lista.length ? '' : `<div class="chips">${SUGERENCIAS.map((s) => `<button class="chip" type="button" data-sug="${esc(s)}">${esc(s)}</button>`).join('')}</div>`}
      <div class="asis-adjunto" id="asis-adjunto" hidden></div>
      <form class="asis-escribir" id="asis-escribir" novalidate>
        <input type="file" id="asis-archivo" accept=".pdf,.docx,application/pdf,image/*" hidden>
        <button class="boton boton--redondo asis-clip" type="button" id="asis-clip" aria-label="Adjuntar horario o archivo (PDF, Word o foto)">${Orbita.icono('clip', 20)}</button>
        <label class="sr-only" for="asis-texto">Escríbele al asistente</label>
        <textarea class="entrada" id="asis-texto" rows="1" maxlength="600" enterkeyhint="send" placeholder="Escribe aquí…"></textarea>
        <button class="boton boton--principal boton--redondo" type="button" id="asis-enviar" aria-label="Enviar">${Orbita.icono('entra', 20)}</button>
      </form>
      ${lista.length ? '<button class="boton boton--texto asis-borrar" type="button" id="asis-borrar">Borrar conversación</button>' : ''}`;
    const listaEl = zona.querySelector('#asis-lista');
    const bajar = () => { listaEl.lastElementChild && listaEl.lastElementChild.scrollIntoView({ block: 'end' }); };
    bajar();
    const form = zona.querySelector('#asis-escribir');
    const area = form.querySelector('textarea');
    // Adjuntar: PDF, Word (.docx) o foto
    const entradaArchivo = zona.querySelector('#asis-archivo');
    const cajaAdjunto = zona.querySelector('#asis-adjunto');
    const mostrarAdjunto = () => {
      const f = zona._archivo;
      cajaAdjunto.hidden = !f;
      cajaAdjunto.innerHTML = f ? `<span>${Orbita.icono('clip', 16)} ${esc(f.name)}</span><button class="boton boton--texto" type="button" id="asis-quitar-archivo" aria-label="Quitar archivo">Quitar</button>` : '';
      if (f) cajaAdjunto.querySelector('#asis-quitar-archivo').addEventListener('click', () => { zona._archivo = null; mostrarAdjunto(); });
    };
    mostrarAdjunto();
    const bClip = zona.querySelector('#asis-clip');
    bClip.addEventListener('pointerdown', (e) => e.preventDefault());
    bClip.addEventListener('click', () => entradaArchivo.click());
    entradaArchivo.addEventListener('change', () => {
      const f = entradaArchivo.files[0];
      entradaArchivo.value = '';
      if (!f) return;
      if (f.size > MAX_ARCHIVO) { Orbita.app.avisar('El archivo es muy pesado (máximo 15 MB).'); return; }
      if (!esDocx(f) && !TIPOS_OK.test(f.type)) { Orbita.app.avisar('Ese tipo de archivo no lo puedo leer. Usa PDF, Word (.docx) o una foto.'); return; }
      zona._archivo = f;
      mostrarAdjunto();
      area.focus();
    });
    const mandar = () => enviar(zona, area.value);
    area.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); mandar(); } });
    // Teclado de Android: la tecla "Enviar" llega como salto de línea
    area.addEventListener('beforeinput', (e) => { if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') { e.preventDefault(); mandar(); } });
    // El botón no le quita el foco al texto: así el teclado no se cierra, la pantalla no salta y el toque sí llega
    const bEnviar = form.querySelector('#asis-enviar');
    bEnviar.addEventListener('pointerdown', (e) => e.preventDefault());
    bEnviar.addEventListener('mousedown', (e) => e.preventDefault());
    bEnviar.addEventListener('click', mandar);
    area.addEventListener('input', () => { area.style.height = 'auto'; area.style.height = Math.min(area.scrollHeight, 120) + 'px'; });
    form.addEventListener('submit', (e) => { e.preventDefault(); mandar(); });
    zona.querySelectorAll('[data-sug]').forEach((b) => b.addEventListener('click', () => enviar(zona, b.dataset.sug)));
    const borrar = zona.querySelector('#asis-borrar');
    if (borrar) borrar.addEventListener('click', () => { Orbita.datos.borrar('nube-asistente-chat'); pintar(zona); });
    listaEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-prop]');
      if (!b) return;
      const [i, j, que] = b.dataset.prop.split(':');
      const todo = chat();
      const p = todo[Number(i)] && (todo[Number(i)].propuestas || [])[Number(j)];
      if (!p || p.estado) return;
      if (que === 'no') { p.estado = 'no'; guardarChat(todo); pintar(zona); return; }
      if (que === 'editar') {
        p.estado = 'abierto'; // si lo cierras sin guardar, puedes pedírselo de nuevo
        guardarChat(todo);
        Orbita.formularios.abrir(p.tipo, null, null, { prefill: p.datos });
        return;
      }
      if (p.tipo === 'ingreso') {
        p.estado = 'abierto'; guardarChat(todo);
        Orbita.finanzas.llegoDinero({ monto: p.datos.monto, de: p.datos.de });
        return;
      }
      guardar(p);
      p.estado = 'guardado';
      guardarChat(todo);
      pintar(zona);
      Orbita.app.avisar({ borrar: 'Borrado', hecho: 'Listo', recordar: 'Lo recordaré', reco: 'Agregado a tu lista', cambiar_gasto: 'Cambiado', cambiar_evento: 'Cambiado', cambiar_tarea: 'Cambiado' }[p.tipo] || 'Guardado');
    });
    if (!zona.dataset.enfocado) { zona.dataset.enfocado = '1'; setTimeout(() => area.focus(), 80); }
  }

  let ocupado = false;
  async function enviar(zona, mensaje) {
    const archivo = zona._archivo || null;
    mensaje = String(mensaje || '').trim().slice(0, 600);
    if ((!mensaje && !archivo) || ocupado) return;
    if (!mensaje) mensaje = 'Te mando este archivo. Léelo y propón lo que deba anotar (por ejemplo mis clases con sus días, horas y salón, eventos o gastos).';
    ocupado = true;
    zona._archivo = null;
    const lista = chat();
    lista.push({ rol: 'yo', texto: archivo ? `${mensaje}\n[Archivo: ${archivo.name}]` : mensaje });
    guardarChat(lista);
    pintar(zona);
    const foco = () => { const t = zona.querySelector('#asis-texto'); if (t) t.focus(); }; // el teclado se queda abierto
    foco();
    const listaEl = zona.querySelector('#asis-lista');
    listaEl.insertAdjacentHTML('beforeend', '<li class="asis-msg asis-msg--ia asis-pensando" aria-label="Pensando"><span></span><span></span><span></span></li>');
    listaEl.lastElementChild.scrollIntoView({ block: 'end' });
    const boton = zona.querySelector('#asis-enviar');
    boton.disabled = true;
    let respuesta;
    try {
      const r = await preguntar(mensaje, archivo);
      const resumen = r.propuestas.length ? `Te propongo: ${r.propuestas.map((p) => resumenPropuesta(p).titulo.toLowerCase() + ' "' + resumenPropuesta(p).lineas[0] + '"').join(', ')}.` : '';
      const nada = r.llamadas && !r.propuestas.length ? 'No encontré eso en tus datos (o no lo pude buscar). ¿Me das más detalles?' : '';
      respuesta = { rol: 'ia', texto: r.texto || resumen || nada || 'No entendí bien. ¿Me lo dices de otra forma?', propuestas: r.propuestas };
    } catch (e) {
      respuesta = { rol: 'ia', texto: ERRORES[e.tipo] || ERRORES.otro, error: true };
    }
    ocupado = false;
    const todo = chat();
    todo.push(respuesta);
    guardarChat(todo);
    if (document.body.contains(zona)) { pintar(zona); foco(); }
  }

  /* ---------- Ajustes → Asistente ---------- */

  function bloqueAjustes() {
    return `<div id="zona-asistente">
      ${llave()
        ? `<p style="margin: 0"><strong>Gemini conectado</strong></p>
           <p class="nota" style="margin: 0">La llave está guardada solo en este celular.</p>
           <button class="boton" type="button" id="asis-abrir">${Orbita.icono('chispa')} Abrir asistente</button>
           <button class="boton" type="button" id="asis-perfil">${perfil() ? 'Lo que sabe de ti' : 'Hacer el test para que te conozca'}</button>
           ${notas().length ? `<p class="campo__texto" style="margin: 8px 0 0">Te pidió recordar</p>
             <ul class="asis-notas">${notas().map((x) => `<li><span>${esc(x.texto)}</span><button class="boton boton--texto" type="button" data-olvidar="${esc(x.id)}" aria-label="Olvidar: ${esc(x.texto)}">Olvidar</button></li>`).join('')}</ul>` : ''}
           <button class="boton boton--peligro" type="button" id="asis-quitar">Quitar llave</button>`
        : `<p class="nota" style="margin: 0">Sin conectar. Necesitas una llave gratis de Gemini (aistudio.google.com).</p>
           <button class="boton" type="button" id="asis-abrir">${Orbita.icono('chispa')} Configurar asistente</button>`}
    </div>`;
  }

  function conectarAjustes(alCambiar) {
    const ab = document.getElementById('asis-abrir');
    if (ab) ab.addEventListener('click', abrir);
    const pf = document.getElementById('asis-perfil');
    if (pf) pf.addEventListener('click', () => abrir('test'));
    document.querySelectorAll('[data-olvidar]').forEach((b) => b.addEventListener('click', () => {
      guardarNotas(notas().filter((x) => x.id !== b.dataset.olvidar));
      alCambiar();
      Orbita.app.avisar('Olvidado');
    }));
    const q = document.getElementById('asis-quitar');
    if (q) q.addEventListener('click', () => { quitarLlave(); alCambiar(); Orbita.app.avisar('Llave quitada'); });
  }

  Orbita.asistente = { abrir, llave, guardarLlave, quitarLlave, bloqueAjustes, conectarAjustes, contexto, propuesta };
})();
