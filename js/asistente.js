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

  function contexto() {
    const a = A();
    const hoy = a.fecha();
    const linea = (x) => `${x.inicio ? x.inicio + (x.fin ? '-' + x.fin : '') + ' ' : ''}${x.tipo === 'clase' ? 'Clase ' : x.tipo === 'tarea' ? 'Tarea ' : ''}${x.titulo}${x.lugar ? ' (' + x.lugar + ')' : ''}`;
    const dias = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(); d.setDate(d.getDate() + i);
      const f = a.fecha(d);
      const cosas = a.delDia(f).map(linea);
      dias.push(`- ${i === 0 ? 'HOY ' : i === 1 ? 'MAÑANA ' : ''}${a.DIAS[d.getDay()]} ${f}: ${cosas.length ? cosas.join('; ') : 'nada'}`);
    }
    const tareas = a.todos('tareas').filter((t) => !t.hecha).slice(0, 12).map((t) => `- ${t.titulo}${t.fecha ? ' (para ' + t.fecha + ')' : ''}`);
    const b = a.bolsillos();
    const nombreB = (id) => (a.BOLSILLOS.find((x) => x.id === id) || { nombre: id }).nombre;
    const semana = a.semana().map((d) => d.fecha);
    const gastos = a.todos('gastos');
    const gSemana = gastos.filter((g) => semana.includes(g.fecha));
    const gMes = gastos.filter((g) => (g.fecha || '').slice(0, 7) === hoy.slice(0, 7));
    const porCat = {};
    gMes.forEach((g) => { porCat[g.categoria] = (porCat[g.categoria] || 0) + g.monto; });
    const pagos = a.pagosPendientes().slice(0, 6).map((p) => `- ${p.nombre}: ${a.dinero(p.monto)} vence ${p.fecha}${p.mensual ? ' (cada mes)' : ''}`);
    const metas = a.todos('metas').slice(0, 6).map((m) => `- ${m.nombre}: llevas ${a.dinero(m.ahorrado || 0)} de ${a.dinero(m.precio)}`);
    const ent = a.todos('entretenimiento');
    const viendo = ent.filter((x) => ['viendo', 'leyendo'].includes(x.estado)).slice(0, 8).map((x) => `${x.titulo} (${x.tipo})`);
    const S = Orbita.spotify;
    const mus = S && S.conectado() ? S.resumen('mes') : null;
    const sem = a.semestre();
    return [
      `Ahora: ${a.DIAS[new Date().getDay()]} ${hoy}, ${new Date().toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })}.`,
      sem ? `Semestre: ${sem.nombre || ''} del ${sem.inicio} al ${sem.fin}.` : '',
      'AGENDA (próximos 7 días):', ...dias,
      'TAREAS PENDIENTES:', ...(tareas.length ? tareas : ['- ninguna']),
      `DINERO: total ${a.dinero(a.totalCuentas())}. Bolsillos: ${Object.entries(b).map(([id, m]) => `${nombreB(id)} ${a.dinero(m)}`).join(', ')}.`,
      `GASTOS: últimos 7 días ${a.dinero(gSemana.reduce((s, g) => s + g.monto, 0))} (${gSemana.length} gastos); este mes ${a.dinero(gMes.reduce((s, g) => s + g.monto, 0))}. Por categoría este mes: ${Object.entries(porCat).map(([c, m]) => `${c} ${a.dinero(m)}`).join(', ') || 'nada'}.`,
      `Últimos gastos: ${gastos.slice(-6).map((g) => `${g.descripcion} ${a.dinero(g.monto)} (${g.fecha})`).join('; ') || 'ninguno'}.`,
      'PAGOS Y DEUDAS:', ...(pagos.length ? pagos : ['- ninguno']),
      'METAS:', ...(metas.length ? metas : ['- ninguna']),
      `ENTRETENIMIENTO: viendo o leyendo ahora: ${viendo.join(', ') || 'nada'}.`,
      mus ? `MÚSICA este mes: ${mus.minutos} minutos; artista top ${mus.artistasTop[0] ? mus.artistasTop[0][0] : '-'}.` : ''
    ].filter(Boolean).join('\n');
  }

  function instrucciones() {
    const nombre = Orbita.ajustes.valores && Orbita.ajustes.valores.nombre;
    return `Eres el asistente de Órbita, la app personal de ${nombre || 'la persona'} (estudiante en Colombia).
Responde SIEMPRE en español de Colombia, corto y claro (2 a 4 frases), sin emojis.
Para preguntas sobre su agenda, tareas, dinero, pagos, metas o entretenimiento, usa SOLO los DATOS de abajo. Si algo no está, dilo; no inventes.
Si pide anotar o registrar algo (un gasto, dinero que le llegó, una tarea, un evento, una deuda o pago, una meta), llama la función correspondiente. No digas que ya quedó guardado: la persona lo confirma en una tarjeta.
Si en un mensaje hay varias cosas para anotar, llama una función por cada una.
Dinero en pesos colombianos: "20 mil" = 20000, "20k" = 20000, "un palo" o "un millón" = 1000000, "lucas" = mil pesos.
Fechas en formato AAAA-MM-DD, calculadas desde hoy. Horas en formato 24 h HH:MM.
No ayudes con contraseñas, números de cuenta o tarjetas: di que eso no se guarda aquí.

DATOS (${A().fecha()}):
${contexto()}`;
  }

  /* ---------- Funciones que puede pedir (siempre con tu confirmación) ---------- */

  const CATS = () => A().CATEGORIAS.map((c) => c.id);
  const FUNCIONES = () => [
    { name: 'anotar_gasto', description: 'Anota un gasto que la persona hizo.', parameters: { type: 'OBJECT', properties: {
      descripcion: { type: 'STRING', description: 'En qué gastó, corto. Ej: Almuerzo' },
      monto: { type: 'NUMBER', description: 'Pesos colombianos, número entero' },
      categoria: { type: 'STRING', enum: CATS(), description: 'Categoría del gasto' },
      fecha: { type: 'STRING', description: 'AAAA-MM-DD. Hoy si no dice' } }, required: ['descripcion', 'monto'] } },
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
    { name: 'anotar_pago', description: 'Una deuda o un pago que tiene que hacer (con fecha de vencimiento).', parameters: { type: 'OBJECT', properties: {
      nombre: { type: 'STRING' },
      monto: { type: 'NUMBER' },
      fecha: { type: 'STRING', description: 'Cuándo vence, AAAA-MM-DD' },
      mensual: { type: 'BOOLEAN', description: 'Si se repite cada mes' } }, required: ['nombre', 'monto', 'fecha'] } },
    { name: 'anotar_meta', description: 'Algo para lo que quiere ahorrar o comprar.', parameters: { type: 'OBJECT', properties: {
      nombre: { type: 'STRING' },
      precio: { type: 'NUMBER' },
      tipo: { type: 'STRING', enum: ['compra', 'ahorro'] },
      fecha: { type: 'STRING', description: 'Para cuándo, AAAA-MM-DD (opcional)' } }, required: ['nombre', 'precio'] } }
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
        return d.monto ? { tipo: 'gasto', datos: d } : null;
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
        const d = { nombre: texto(a.nombre) || 'Pago', monto: plata(a.monto), fecha: fechaOk(a.fecha), mensual: Boolean(a.mensual) };
        return d.monto && d.fecha ? { tipo: 'pago', datos: d } : null;
      }
      case 'anotar_meta': {
        const d = { tipo: a.tipo === 'ahorro' ? 'ahorro' : 'compra', nombre: texto(a.nombre) || 'Meta', precio: plata(a.precio), fecha: fechaOk(a.fecha) };
        return d.precio ? { tipo: 'meta', datos: d } : null;
      }
      default: return null;
    }
  }

  // Texto de la tarjeta de confirmación
  function resumenPropuesta(p) {
    const a = A(), d = p.datos;
    const cuando = (f) => (f ? a.cuando(f) : '');
    const cat = (id) => (a.CATEGORIAS.find((c) => c.id === id) || { nombre: id }).nombre;
    switch (p.tipo) {
      case 'gasto': return { titulo: 'Gasto', lineas: [d.descripcion, `${a.dinero(d.monto)} · ${cat(d.categoria)}`, cuando(d.fecha)] };
      case 'ingreso': return { titulo: 'Llegó dinero', lineas: [a.dinero(d.monto), d.de ? 'De ' + d.de : '', 'Luego eliges cómo repartirlo'] };
      case 'tarea': return { titulo: 'Tarea', lineas: [d.titulo, d.fecha ? 'Para ' + cuando(d.fecha) : '', `Tarda ~${a.minutos(d.duracion)}`] };
      case 'evento': return { titulo: 'Evento', lineas: [d.titulo, `${cuando(d.fecha)}${d.hora ? ' · ' + a.hora(d.hora) : ''}`, d.repite === 'semana' ? 'Cada semana' : d.repite === 'mes' ? 'Cada mes' : ''] };
      case 'pago': return { titulo: 'Deuda o pago', lineas: [d.nombre, a.dinero(d.monto), `Vence ${cuando(d.fecha)}${d.mensual ? ' · cada mes' : ''}`] };
      case 'meta': return { titulo: d.tipo === 'ahorro' ? 'Meta de ahorro' : 'Meta de compra', lineas: [d.nombre, a.dinero(d.precio), d.fecha ? 'Para ' + cuando(d.fecha) : ''] };
      default: return { titulo: '', lineas: [] };
    }
  }

  // Guardar: igual que el formulario de "+ Anotar"
  function guardar(p) {
    const a = A(), d = Object.assign({}, p.datos);
    if (p.tipo === 'gasto') a.registrarGasto(d);
    else if (p.tipo === 'tarea') a.agregar('tareas', d);
    else if (p.tipo === 'evento') a.agregar('eventos', d);
    else if (p.tipo === 'pago') { a.agregar('pagos', d); if (Orbita.finanzas) setTimeout(() => Orbita.finanzas.ofrecerApartar(), 60); }
    else if (p.tipo === 'meta') { const m = a.agregar('metas', Object.assign(d, { ahorrado: 0 })); if (Orbita.finanzas) setTimeout(() => Orbita.finanzas.ofrecerMeta(m.id), 60); }
  }

  /* ---------- Hablar con Gemini ---------- */

  const chat = () => Orbita.datos.leer('nube-asistente-chat', []);
  const guardarChat = (lista) => Orbita.datos.guardar('nube-asistente-chat', lista.slice(-MAX_CHAT));

  async function preguntar(mensaje) {
    const historial = chat().filter((m) => m.texto).slice(-12).map((m) => ({ role: m.rol === 'yo' ? 'user' : 'model', parts: [{ text: m.texto }] }));
    const cuerpo = {
      systemInstruction: { parts: [{ text: instrucciones() }] },
      contents: historial.concat({ role: 'user', parts: [{ text: mensaje }] }),
      tools: [{ functionDeclarations: FUNCIONES() }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 700 }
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
        const propuestas = partes.filter((p) => p.functionCall).map((p) => propuesta(p.functionCall)).filter(Boolean);
        return { texto: textoIA, propuestas };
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
    otro: 'Gemini no respondió bien. Intenta de nuevo.'
  };

  /* ---------- Pantalla del chat ---------- */

  // Texto de Gemini: se protege todo y solo se permite **negrita** y saltos de línea
  const formato = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');

  function burbuja(m, i) {
    if (m.rol === 'yo') return `<li class="asis-msg asis-msg--yo">${esc(m.texto)}</li>`;
    const tarjetas = (m.propuestas || []).map((p, j) => {
      const r = resumenPropuesta(p);
      const hecho = p.estado === 'guardado' ? 'Guardado' : p.estado === 'no' ? 'Descartado' : '';
      return `<div class="asis-prop ${hecho ? 'asis-prop--hecha' : ''}">
        <span class="etiqueta">${esc(r.titulo)}</span>
        ${r.lineas.filter(Boolean).map((l, k) => k === 0 ? `<strong>${esc(l)}</strong>` : `<span>${esc(l)}</span>`).join('')}
        ${hecho ? `<span class="asis-prop__estado">${p.estado === 'guardado' ? Orbita.icono('check', 16) : ''} ${hecho}</span>` : `
        <div class="asis-prop__botones">
          <button class="boton boton--principal" type="button" data-prop="${i}:${j}:si">${p.tipo === 'ingreso' ? 'Repartir' : 'Guardar'}</button>
          ${p.tipo !== 'ingreso' ? `<button class="boton" type="button" data-prop="${i}:${j}:editar">Editar</button>` : ''}
          <button class="boton boton--texto" type="button" data-prop="${i}:${j}:no">No</button>
        </div>`}
      </div>`;
    }).join('');
    return `<li class="asis-msg asis-msg--ia ${m.error ? 'asis-msg--error' : ''}">${m.texto ? `<p>${formato(m.texto)}</p>` : ''}${tarjetas}</li>`;
  }

  const SUGERENCIAS = ['¿Qué tengo mañana?', 'Gasté 15 mil en almuerzo', '¿Cuánto he gastado esta semana?', 'Tengo parcial el viernes'];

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

  function abrir() {
    Orbita.app.abrirHoja('Asistente', () => `<div class="asis" id="asis"></div>`, (hoja) => pintar(hoja.querySelector('#asis')));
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
    const lista = chat();
    zona.innerHTML = `
      <ol class="asis-lista" id="asis-lista" aria-live="polite" tabindex="0" aria-label="Conversación">
        ${lista.length ? lista.map(burbuja).join('') : `<li class="asis-msg asis-msg--ia"><p>Hola. Puedo anotar gastos, tareas, eventos, deudas o metas, y responderte sobre tu agenda y tu plata. ¿Qué necesitas?</p></li>`}
      </ol>
      ${lista.length ? '' : `<div class="chips">${SUGERENCIAS.map((s) => `<button class="chip" type="button" data-sug="${esc(s)}">${esc(s)}</button>`).join('')}</div>`}
      <form class="asis-escribir" id="asis-escribir" novalidate>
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
        p.estado = 'guardado'; // si lo cierras sin guardar, igual queda marcado: puedes pedirlo de nuevo
        guardarChat(todo);
        Orbita.formularios.abrir(p.tipo, null, null, { prefill: p.datos });
        return;
      }
      if (p.tipo === 'ingreso') {
        p.estado = 'guardado'; guardarChat(todo);
        Orbita.finanzas.llegoDinero({ monto: p.datos.monto, de: p.datos.de });
        return;
      }
      guardar(p);
      p.estado = 'guardado';
      guardarChat(todo);
      pintar(zona);
      Orbita.app.avisar('Guardado');
    });
    if (!zona.dataset.enfocado) { zona.dataset.enfocado = '1'; setTimeout(() => area.focus(), 80); }
  }

  let ocupado = false;
  async function enviar(zona, mensaje) {
    mensaje = String(mensaje || '').trim().slice(0, 600);
    if (!mensaje || ocupado) return;
    ocupado = true;
    const lista = chat();
    lista.push({ rol: 'yo', texto: mensaje });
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
      const r = await preguntar(mensaje);
      const resumen = r.propuestas.length ? `Te propongo anotar: ${r.propuestas.map((p) => resumenPropuesta(p).titulo.toLowerCase() + ' "' + resumenPropuesta(p).lineas[0] + '"').join(', ')}.` : '';
      respuesta = { rol: 'ia', texto: r.texto || resumen || 'No entendí bien. ¿Me lo dices de otra forma?', propuestas: r.propuestas };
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
           <button class="boton boton--peligro" type="button" id="asis-quitar">Quitar llave</button>`
        : `<p class="nota" style="margin: 0">Sin conectar. Necesitas una llave gratis de Gemini (aistudio.google.com).</p>
           <button class="boton" type="button" id="asis-abrir">${Orbita.icono('chispa')} Configurar asistente</button>`}
    </div>`;
  }

  function conectarAjustes(alCambiar) {
    const ab = document.getElementById('asis-abrir');
    if (ab) ab.addEventListener('click', abrir);
    const q = document.getElementById('asis-quitar');
    if (q) q.addEventListener('click', () => { quitarLlave(); alCambiar(); Orbita.app.avisar('Llave quitada'); });
  }

  Orbita.asistente = { abrir, llave, guardarLlave, quitarLlave, bloqueAjustes, conectarAjustes, contexto, propuesta };
})();
