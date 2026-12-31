/* Órbita · app.js
   Arranque de la app: dibuja la sección actual, la barra de abajo y la ventana de Ajustes. */

window.Orbita = window.Orbita || {};

Orbita.app = {
  ORDEN: [
    { id: 'miDia',    icono: 'sol' },
    { id: 'agenda',   icono: 'calendario' },
    { id: 'finanzas', icono: 'cartera' },
    { id: 'musica',   icono: 'pantalla' }
  ],
  actual: 'miDia',

  iniciar() {
    Orbita.ajustes.cargar();
    this.quitarRecuerdos();
    ['scroll', 'touchmove', 'wheel'].forEach((t) => window.addEventListener(t, () => { this.ultimoMovimiento = Date.now(); }, { passive: true }));
    // Cuando cambia la sesión o la nube: foto de arriba y Ajustes al día
    window.addEventListener('orbita:nube', () => {
      if (Orbita.inicio) Orbita.inicio.alCambiarNube();
      const boton = document.getElementById('abrir-ajustes');
      if (boton) boton.innerHTML = this.foto();
      const estadoNube = document.getElementById('estado-nube');
      const enAjustes = document.getElementById('contenido-ajustes');
      if (enAjustes) {
        const conSesion = Boolean(Orbita.nube && Orbita.nube.usuario);
        if (conSesion !== Boolean(document.getElementById('cerrar-sesion'))) this.dibujarAjustes();
        else if (estadoNube) estadoNube.textContent = this.textoNube();
      }
    });
    this.actual = Orbita.datos.leer('seccion', 'miDia');
    if (!Orbita.secciones[this.actual]) this.actual = 'miDia';
    this.dibujar();
    this.registrarServiceWorker();
    this.revisarPagos();
    setInterval(() => this.revisarPagos(), 30 * 60 * 1000); // cada 30 min mientras la app está abierta
    setTimeout(() => this.avisoDelDia(), 1200);
    // Primero la pantalla de inicio de sesión; la bienvenida sale cuando entras
    const conInicio = Orbita.inicio && Orbita.inicio.mostrarSiHaceFalta();
    if (!conInicio && Orbita.bienvenida) setTimeout(() => Orbita.bienvenida.mostrarSiHaceFalta(), 400);
    // Google Calendar: refresca al abrir y al volver a la app
    if (Orbita.calendario) {
      Orbita.calendario.alAbrir();
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') Orbita.calendario.alAbrir(); });
    }
  },

  /* ---------- Avisos de pagos (notificaciones) ---------- */
  // Avisa de lo que vence hoy o mañana, una vez al día. En el iPhone solo funciona con la app instalada
  // en la pantalla de inicio. Los avisos con la app cerrada llegan con la Fase 2 (Firebase).
  async revisarPagos() {
    if (!Orbita.ajustes.valores.avisosPagos || !('Notification' in window) || Notification.permission !== 'granted') return;
    const A = Orbita.almacen;
    const hoy = A.fecha();
    const avisados = Orbita.datos.leer('avisados', {});
    const pendientes = A.pagosPendientes().filter((p) => A.diasEntre(hoy, p.fecha) <= 1 && avisados[p.id] !== hoy);
    if (!pendientes.length) return;
    const texto = pendientes.map((p) => `${p.nombre}: ${A.dineroCampo(p.monto)} (${A.cuando(p.fecha)})`).join('\n');
    const titulo = pendientes.length === 1 ? 'Tienes un pago cerca' : `Tienes ${pendientes.length} pagos cerca`;
    try {
      const registro = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
      if (registro) registro.showNotification(titulo, { body: texto, icon: 'iconos/icono-192.png', tag: 'pagos' });
      else new Notification(titulo, { body: texto, icon: 'iconos/icono-192.png' });
      pendientes.forEach((p) => { avisados[p.id] = hoy; });
      Orbita.datos.guardar('avisados', avisados);
    } catch { /* el navegador no dejó mostrar el aviso */ }
  },

  // Al abrir la app (una vez al día): lo que vence hoy o mañana y los eventos de hoy
  avisoDelDia() {
    const A = Orbita.almacen;
    const hoy = A.fecha();
    if (Orbita.datos.leer('nube-aviso-dia', '') === hoy) return;
    const cerca = (f) => f && A.diasEntre(hoy, f) >= 0 && A.diasEntre(hoy, f) <= 1;
    const cuando = (f) => (f === hoy ? 'hoy' : 'mañana');
    const cosas = [
      ...A.pagosPendientes().filter((p) => cerca(p.fecha)).map((p) => `${p.nombre} vence ${cuando(p.fecha)}`),
      ...A.tareasPendientes().filter((t) => cerca(t.fecha)).map((t) => `${t.titulo} es para ${cuando(t.fecha)}`),
      ...A.todos('eventos').filter((e) => e.fecha === hoy).map((e) => `Hoy: ${e.titulo}${e.hora ? ' a las ' + A.hora(e.hora) : ''}`)
    ];
    if (!cosas.length) { this.preguntarSuscripcion(); return; }
    Orbita.datos.guardar('nube-aviso-dia', hoy);
    this.avisar(cosas.length === 1 ? cosas[0] : `${cosas[0]} y ${cosas.length - 1} cosa(s) más`, { texto: 'Ver', alTocar: () => this.irA('miDia') });
  },

  // Cada 3 meses, en un día sin otros avisos: ¿sigues usando esa suscripción?
  preguntarSuscripcion() {
    const A = Orbita.almacen;
    const hoy = A.fecha();
    const s = A.todos('pagos').find((p) => A.tipoPago(p) === 'suscripcion' && A.diasEntre(p.revisada || hoy, hoy) >= 90);
    if (!s) return;
    Orbita.datos.guardar('nube-aviso-dia', hoy);
    A.actualizar('pagos', s.id, { revisada: hoy });
    const ano = s.cada === 'ano' ? s.monto : s.monto * 12;
    this.avisar(`¿Sigues usando ${s.nombre}? Te cuesta ${A.dineroCorto(ano)} al año.`, { texto: 'Revisar', alTocar: () => Orbita.formularios.abrir('pago', null, A.todos('pagos').find((p) => p.id === s.id)) });
  },

  async activarAvisos(activar) {
    if (!activar) { Orbita.ajustes.cambiar('avisosPagos', false); return 'Avisos apagados.'; }
    if (!('Notification' in window)) return 'Este navegador no permite avisos. En el iPhone: instala la app (Compartir → Agregar a pantalla de inicio) y actívalos desde ahí.';
    const permiso = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (permiso !== 'granted') return 'No diste permiso. Puedes activarlo en los ajustes de tu celular → Notificaciones.';
    Orbita.ajustes.cambiar('avisosPagos', true);
    this.revisarPagos();
    return 'Te avisaré de los pagos que vencen hoy o mañana cuando abras la app.';
  },

  // Tu foto de Google si iniciaste sesión; si no, tu inicial
  foto(clase = '') {
    const u = Orbita.nube && Orbita.nube.usuario;
    if (u && u.photoURL) return `<img class="foto-perfil ${clase}" src="${Orbita.esc(u.photoURL)}" alt="" referrerpolicy="no-referrer">`;
    return Orbita.esc((Orbita.ajustes.valores.nombre || 'S').charAt(0).toUpperCase());
  },

  // Texto del estado de la nube para Ajustes
  textoNube() {
    const n = Orbita.nube;
    if (!n) return navigator.onLine ? 'Conectando…' : 'Sin internet: la nube se conecta cuando vuelva.';
    const e = n.estado;
    if (!e.listo) return 'Conectando…';
    if (!n.usuario) return 'Inicia sesión para guardar tus datos en la nube y usarlos en otro dispositivo.';
    if (e.error) return e.error;
    if (e.sincronizando) return 'Guardando en la nube…';
    if (e.pendientes.size) return navigator.onLine ? 'Guardando en la nube…' : `Sin internet: ${e.pendientes.size} cambio(s) se suben cuando vuelva.`;
    return e.ultima ? `Todo guardado en la nube · ${new Date(e.ultima).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : 'Conectado a la nube';
  },

  fechaDeHoy() {
    const texto = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  },

  // Vuelve a dibujar sin que la pantalla salte: guarda dónde estabas y el alto, y lo devuelve
  quieto(elemento, dibujar) {
    const y = window.scrollY;
    const alto = elemento.offsetHeight;
    if (alto) elemento.style.minHeight = alto + 'px';
    dibujar();
    window.scrollTo(0, y);
    requestAnimationFrame(() => { elemento.style.minHeight = ''; window.scrollTo(0, y); });
  },

  // El usuario está moviendo la pantalla ahora mismo (para no redibujar en ese momento)
  moviendo() {
    return Date.now() - (this.ultimoMovimiento || 0) < 2500;
  },

  dibujar() {
    this.quieto(document.getElementById('app'), () => this.dibujarYa());
  },

  dibujarYa() {
    const seccion = Orbita.secciones[this.actual];
    document.getElementById('app').innerHTML = `
      <header class="encabezado">
        <div>
          <div class="fecha">${this.fechaDeHoy()}</div>
          <h1 class="titulo-pantalla">${seccion.titulo}</h1>
        </div>
        <button class="boton boton--redondo boton--principal" type="button" id="abrir-ajustes" aria-label="Abrir ajustes">${this.foto()}</button>
      </header>
      ${seccion.dibujar()}`;
    document.getElementById('abrir-ajustes').addEventListener('click', () => this.abrirAjustes());
    if (seccion.montar) seccion.montar(); // la sección conecta sus bloques
    this.dibujarBarra();
  },

  dibujarBarra() {
    const barra = document.getElementById('barra');
    // En el celular es la barra de abajo; en el computador, el menú de la izquierda (con logo, Asistente y Ajustes)
    barra.innerHTML = `<div class="barra__logo" aria-hidden="true"><img src="iconos/icono-192.png" alt="" width="32" height="32"><span>Órbita</span></div>` +
      this.ORDEN.map(({ id, icono }) => {
        const activa = id === this.actual;
        return `<button type="button" data-seccion="${id}" ${activa ? 'aria-current="page"' : ''}>
          ${Orbita.icono(icono, 22)}<span>${Orbita.secciones[id].nombre}</span>
        </button>`;
      }).join('') +
      `<div class="barra__extra">
        <button type="button" data-barra="asistente">${Orbita.icono('chispa', 22)}<span>Asistente</span></button>
        <button type="button" data-barra="ajustes">${Orbita.icono('engranaje', 22)}<span>Ajustes</span></button>
      </div>`;
    barra.querySelectorAll('[data-seccion]').forEach((boton) => {
      boton.addEventListener('click', () => this.irA(boton.dataset.seccion));
    });
    barra.querySelector('[data-barra="asistente"]').addEventListener('click', () => Orbita.asistente.abrir());
    barra.querySelector('[data-barra="ajustes"]').addEventListener('click', () => this.abrirAjustes());
  },

  irA(id) {
    this.actual = id;
    Orbita.datos.guardar('seccion', id);
    this.dibujarYa(); // otra sección: empieza arriba
    window.scrollTo(0, 0);
  },

  /* ---------- Ventanas que suben (hojas) ---------- */
  // titulo: texto; contenido: función que devuelve el HTML; alAbrir(hoja): conecta los botones
  abrirHoja(titulo, contenido, alAbrir) {
    this.ultimoFoco = document.activeElement;
    document.getElementById('ventanas').innerHTML = `
      <div class="fondo-hoja" id="fondo-hoja">
        <section class="hoja" role="dialog" aria-modal="true" aria-labelledby="titulo-hoja">
          <div class="hoja__titulo">
            <h2 id="titulo-hoja">${titulo}</h2>
            <button class="boton boton--redondo" type="button" id="cerrar-hoja" aria-label="Cerrar">${Orbita.icono('x')}</button>
          </div>
          <div class="hoja__contenido" id="contenido-hoja">${contenido()}</div>
        </section>
      </div>`;
    document.getElementById('cerrar-hoja').addEventListener('click', () => this.cerrarHoja());
    document.getElementById('fondo-hoja').addEventListener('click', (evento) => {
      if (evento.target.id === 'fondo-hoja') this.cerrarHoja(); // tocar fuera cierra
    });
    if (alAbrir) alAbrir(document.getElementById('contenido-hoja'));
    document.getElementById('cerrar-hoja').focus();
    // Teclado: Escape cierra y Tab no se sale de la ventana
    document.removeEventListener('keydown', this.teclaHoja);
    this.teclaHoja = (e) => {
      const hoja = document.querySelector('#ventanas .hoja');
      if (!hoja) return;
      if (e.key === 'Escape') { e.preventDefault(); this.cerrarHoja(); return; }
      if (e.key !== 'Tab') return;
      const enfocables = [...hoja.querySelectorAll('button:not([disabled]), input, select, textarea, [tabindex="0"]')].filter((x) => x.offsetParent !== null);
      if (!enfocables.length) return;
      const primero = enfocables[0], ultimo = enfocables[enfocables.length - 1];
      if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
    };
    document.addEventListener('keydown', this.teclaHoja);
  },

  cerrarHoja() {
    document.removeEventListener('keydown', this.teclaHoja);
    document.getElementById('ventanas').innerHTML = '';
    if (this.ultimoFoco && document.body.contains(this.ultimoFoco)) this.ultimoFoco.focus();
  },

  /* ---------- Ventana de Ajustes ---------- */
  abrirAjustes() {
    this.abrirHoja('Ajustes', () => '<div id="contenido-ajustes"></div>');
    this.dibujarAjustes();
  },

  // El apartado de Google Calendar en Ajustes
  bloqueCalendario() {
    const cal = Orbita.calendario;
    if (!cal || !Orbita.nube) {
      return '<div id="zona-calendario"><p class="nota" style="margin: 0">Google Calendar se conecta en la app publicada, con internet.</p></div>';
    }
    if (!cal.conectado()) {
      return `<div id="zona-calendario">
        <button class="boton boton--principal" type="button" id="conectar-calendario">${Orbita.icono('calendario')} Conectar Google Calendar</button>
        <p class="nota" style="margin: 0">Órbita solo <strong>ve</strong> tus eventos; no los cambia ni los borra. La primera vez Google puede decir “app no verificada”: toca Avanzado → Ir a Órbita.</p></div>`;
    }
    const d = cal.datos();
    const cuando = d.actualizado ? new Date(d.actualizado).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'nunca';
    return `<div id="zona-calendario">
      <p style="margin: 0"><strong>Google Calendar conectado</strong></p>
      <p class="nota" style="margin: 0">${cal.pideRenovar() ? 'El permiso de Google venció: toca Actualizar para renovarlo.' : `${d.lista.length} evento(s) de ${d.calendarios.length} calendario(s) · actualizado ${cuando}`}</p>
      ${d.calendarios.length ? `<p class="nota" style="margin: 0">${d.calendarios.map((c) => Orbita.esc(c)).join(' · ')}</p>` : ''}
      <div class="opciones" style="grid-template-columns: repeat(2, minmax(0, 1fr))">
        <button class="boton" type="button" id="actualizar-calendario">Actualizar</button>
        <button class="boton" type="button" id="quitar-calendario">Desconectar</button>
      </div></div>`;
  },

  // Recordatorios: Órbita crea eventos con aviso en tu Google Calendar (llegan con la app cerrada)
  bloqueRecordatorios() {
    const cal = Orbita.calendario;
    if (!cal || !Orbita.nube) return '';
    if (!cal.conectado()) return `<div id="zona-recordatorios"><p class="nota" style="margin: 0"><strong>Recordatorios:</strong> conecta Google Calendar y Órbita te avisa de tus pagos, tareas y eventos, aunque la app esté cerrada.</p></div>`;
    const av = cal.avisos();
    const fila = (id, titulo, detalle, activo) => `<div class="fila">
        <div class="fila__texto"><strong>${titulo}</strong><span class="nota">${detalle}</span></div>
        <button class="interruptor" type="button" role="switch" data-aviso="${id}" aria-checked="${activo}" aria-label="${titulo}"></button></div>`;
    return `<div id="zona-recordatorios" class="recordatorios">
      <span class="etiqueta">Recordatorios</span>
      ${fila('pagos', 'Pagos y deudas', 'El día antes y el mismo día a las 8 a. m.', av.pagos)}
      ${fila('tareas', 'Tareas con fecha', 'El día antes a las 6 p. m.', av.tareas)}
      ${fila('eventos', 'Eventos', '1 hora antes (o el día antes si no tiene hora)', av.eventos)}
      ${cal.copiando() ? fila('clases15', 'Clases', '15 minutos antes de cada clase', av.clases15) : ''}
      <p class="nota" id="estado-recordatorios" role="status" style="margin: 0">${Orbita.datos.leer('nube-cal-avisos-pendiente', false) && cal.hayAvisos() ? 'Hay cambios sin pasar a Google: se pasan cuando Google esté conectado.' : 'Los avisos te llegan por la app de Google Calendar (tenla con notificaciones activadas).'}</p>
    </div>`;
  },

  // Spotify en Ajustes (se conecta desde Entretenimiento → Música)
  bloqueSpotify() {
    const S = Orbita.spotify;
    if (!S || !S.conectado()) return `<div id="zona-spotify"><p class="nota" style="margin: 0">Spotify: sin conectar. Se conecta en Entretenimiento → Música.</p></div>`;
    const c = S.cache();
    const fecha = new Date(c.actualizado);
    const cuando = c.actualizado && !isNaN(fecha) ? fecha.toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'todavía no';
    return `<div id="zona-spotify"><p style="margin: 0"><strong>Spotify conectado</strong></p>
      <p class="nota" style="margin: 0">Actualizado ${cuando}. Tu registro de música se queda aunque desconectes.</p>
      <button class="boton" type="button" id="quitar-spotify">Desconectar Spotify</button></div>`;
  },

  // Apartado de Ajustes: fechas del semestre, nuevo semestre, archivo y copia a Google
  bloqueSemestre() {
    const A = Orbita.almacen;
    const s = A.semestre();
    const archivo = A.todos('clasesArchivo').length;
    const cal = Orbita.calendario;
    const puedeCopiar = cal && Orbita.nube && cal.conectado();
    return `<div class="semestre">
      ${s ? `<p style="margin: 0"><strong>${Orbita.esc(s.nombre || 'Semestre')}</strong></p>
        <p class="nota" style="margin: 0">${A.fechaCorta(s.inicio)} – ${A.fechaCorta(s.fin)} · ${A.todos('clases').length} clase(s). Fuera de estas fechas no salen clases.</p>`
      : '<p class="nota" style="margin: 0">Pon las fechas del semestre y tus clases solo saldrán entre esas fechas (en vacaciones, la Agenda queda libre).</p>'}
      <div class="opciones" style="grid-template-columns: repeat(2, minmax(0, 1fr))">
        <button class="boton" type="button" id="editar-semestre">${s ? 'Cambiar fechas' : 'Poner fechas'}</button>
        <button class="boton" type="button" id="nuevo-semestre">Nuevo semestre</button>
      </div>
      ${archivo ? `<button class="boton" type="button" id="ver-archivo">Semestres anteriores (${archivo} clase${archivo > 1 ? 's' : ''})</button>` : ''}
      ${puedeCopiar ? `<label class="campo campo--fila"><input type="checkbox" class="casilla" id="copiar-clases" ${cal.copiando() ? 'checked' : ''}>
        <span class="campo__texto">Copiar mis clases a Google Calendar</span></label>
        <p class="nota" id="estado-copiar" role="status" style="margin: 0">${cal.copiando() ? (cal.copiaPendiente() ? 'Hay cambios sin copiar: se copian cuando vuelvas a conectar Google.' : 'Tus clases se copian solas a Google Calendar (se repiten cada semana hasta el fin del semestre).') : 'Crea tus clases en Google Calendar como eventos que se repiten cada semana.'}</p>` : ''}
    </div>`;
  },

  // Poner o cambiar las fechas del semestre (o las del nuevo, si nuevo = true)
  abrirSemestre(nuevo) {
    const A = Orbita.almacen;
    const s = nuevo ? null : A.semestre();
    this.abrirHoja(nuevo ? 'Nuevo semestre' : 'Fechas del semestre', () => `
      <form class="formulario" novalidate>
        ${nuevo ? `<p class="nota" style="margin: 0">Tus clases de ahora (${A.todos('clases').length}) pasan a "Semestres anteriores". No se borran y puedes reusar las que quieras.</p>` : ''}
        <label class="campo"><span class="campo__texto">Nombre</span><input class="entrada" name="nombre" maxlength="40" autocomplete="off" placeholder="Séptimo semestre" value="${Orbita.esc(s ? s.nombre || '' : '')}"></label>
        <div class="horario__horas">
          <label class="campo"><span class="campo__texto">Empieza</span><input class="entrada" name="inicio" type="date" value="${s ? s.inicio : ''}"></label>
          <label class="campo"><span class="campo__texto">Termina</span><input class="entrada" name="fin" type="date" value="${s ? s.fin : ''}"></label>
        </div>
        <p class="formulario__error" role="alert" hidden></p>
        <button class="boton boton--principal" type="submit">${nuevo ? 'Empezar el nuevo semestre' : 'Guardar'}</button>
        ${!nuevo && s ? '<button class="boton" type="button" data-quitar>Quitar fechas (clases todo el año)</button>' : ''}
      </form>`,
    (hoja) => {
      const form = hoja.querySelector('form');
      const quitar = form.querySelector('[data-quitar]');
      if (quitar) quitar.addEventListener('click', () => { Orbita.datos.borrar('semestre'); window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: { coleccion: 'semestre' } })); this.cerrarHoja(); this.avisar('Sin fechas: las clases salen todo el año'); });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const d = { nombre: form.nombre.value.trim().slice(0, 40), inicio: form.inicio.value, fin: form.fin.value };
        const error = form.querySelector('.formulario__error');
        if (!d.inicio || !d.fin) { error.textContent = 'Pon cuándo empieza y cuándo termina.'; error.hidden = false; return; }
        if (d.fin <= d.inicio) { error.textContent = 'La fecha de terminar debe ser después de la de empezar.'; error.hidden = false; return; }
        this.cerrarHoja();
        if (nuevo) {
          A.nuevoSemestre(d);
          this.avisar('Nuevo semestre listo. Agrega tus clases nuevas.', { texto: '+ Clase', alTocar: () => Orbita.formularios.abrir('clase') });
        } else {
          A.guardarSemestre(d);
          this.avisar('Fechas del semestre guardadas');
        }
        this.dibujar();
      });
    });
  },

  abrirNuevoSemestre() { this.abrirSemestre(true); },

  // Clases de semestres anteriores, agrupadas, con "Reusar"
  abrirArchivo() {
    const A = Orbita.almacen;
    const esc = Orbita.esc;
    const grupos = {};
    A.todos('clasesArchivo').forEach((c) => { const k = (c.semestre && (c.semestre.nombre || c.semestre.fin)) || 'Anterior'; (grupos[k] = grupos[k] || []).push(c); });
    this.abrirHoja('Semestres anteriores', () => Object.entries(grupos).reverse().map(([nombre, lista]) => `
      <span class="etiqueta">${esc(nombre)}</span>
      <ul class="fin-lista">${lista.map((c) => `<li><span>${esc(c.nombre)}<small>${(c.dias || []).map((d) => 'DLMXJVS'[d]).join(' ')} · ${A.hora(c.inicio)}</small></span>
        <button class="boton boton--pastilla" type="button" data-reusar="${c.id}">Reusar</button></li>`).join('')}</ul>`).join(''),
    (hoja) => hoja.querySelectorAll('[data-reusar]').forEach((b) => b.addEventListener('click', () => {
      A.reusarClase(b.dataset.reusar);
      b.disabled = true; b.textContent = 'Agregada';
    })));
  },

  // Ajustes por apartados: Perfil, Configuración, Datos y Sesión
  dibujarAjustes() {
    if (!document.getElementById('contenido-ajustes')) return; // la ventana de Ajustes ya no está abierta
    const a = Orbita.ajustes;
    const v = a.valores;
    const temas = [['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']];
    document.getElementById('contenido-ajustes').innerHTML = `
      <div class="ajustes">
        <section class="ajustes__apartado" aria-labelledby="ap-perfil">
          <h3 class="ajustes__titulo" id="ap-perfil">Perfil</h3>
          <div class="perfil">
            <span class="perfil__foto" aria-hidden="true">${this.foto()}</span>
            <label class="campo" style="flex: 1">
              <span class="campo__texto">Tu nombre</span>
              <input class="entrada" id="ajuste-nombre" autocomplete="given-name" value="${Orbita.esc(v.nombre)}" placeholder="¿Cómo te saludo?">
            </label>
          </div>
          ${Orbita.nube && Orbita.nube.usuario
            ? `<p class="perfil__correo">${Orbita.esc(Orbita.nube.usuario.email || '')}</p>`
            : `<button class="boton boton--principal boton--google" type="button" id="entrar-google" ${Orbita.nube ? '' : 'disabled'}><span aria-hidden="true">G</span> Iniciar sesión con Google</button>
               <button class="boton" type="button" id="entrar-correo" ${Orbita.nube ? '' : 'disabled'}>${Orbita.icono('sobre')} Entrar o crear cuenta con correo</button>`}
          <p class="nota ajustes__pronto" id="estado-nube" role="status">${this.textoNube()}</p>
        </section>

        <section class="ajustes__apartado" aria-labelledby="ap-calendarios">
          <h3 class="ajustes__titulo" id="ap-calendarios">Calendarios</h3>
          ${this.bloqueCalendario()}
          ${this.bloqueRecordatorios()}
          ${this.bloqueSpotify()}
        </section>

        <section class="ajustes__apartado" aria-labelledby="ap-asistente">
          <h3 class="ajustes__titulo" id="ap-asistente">Asistente</h3>
          ${Orbita.asistente.bloqueAjustes()}
        </section>

        <section class="ajustes__apartado" aria-labelledby="ap-widget">
          <h3 class="ajustes__titulo" id="ap-widget">Widget del iPhone</h3>
          ${Orbita.widget.bloqueAjustes()}
        </section>

        <section class="ajustes__apartado" aria-labelledby="ap-semestre">
          <h3 class="ajustes__titulo" id="ap-semestre">Clases y semestre</h3>
          ${this.bloqueSemestre()}
        </section>

        <section class="ajustes__apartado" aria-labelledby="ap-config">
          <h3 class="ajustes__titulo" id="ap-config">Configuración</h3>
          <span class="etiqueta">Tema</span>
          <div class="opciones">
            ${temas.map(([id, nombre]) => `<button class="opcion" type="button" data-tema="${id}" aria-pressed="${v.tema === id}">${nombre}</button>`).join('')}
          </div>
          <span class="etiqueta">Tamaño de letra</span>
          <div class="opciones">
            ${a.TAMANOS.map((t) => `<button class="opcion" type="button" data-tamano="${t.id}" aria-pressed="${v.tamano === t.id}">
                <span style="font-size: ${16 + t.id * 4}px; font-weight: 800">Aa</span>${t.nombre}
              </button>`).join('')}
          </div>
          <span class="etiqueta">Accesibilidad</span>
          <div class="fila">
            <div class="fila__texto"><strong>Alto contraste</strong><span class="nota">Textos y bordes más marcados</span></div>
            <button class="interruptor" type="button" role="switch" data-ajuste="contraste" aria-checked="${v.contraste}" aria-label="Alto contraste"></button>
          </div>
          <div class="fila">
            <div class="fila__texto"><strong>Reducir animaciones</strong><span class="nota">Si tu celular ya lo tiene activado, se respeta</span></div>
            <button class="interruptor" type="button" role="switch" data-ajuste="reducir" aria-checked="${v.reducir}" aria-label="Reducir animaciones"></button>
          </div>
          <span class="etiqueta">Privacidad y avisos</span>
          <div class="fila">
            <div class="fila__texto"><strong>Ocultar montos</strong><span class="nota">Muestra $ ••••• en vez de tu dinero (también con el ojo en Finanzas)</span></div>
            <button class="interruptor" type="button" role="switch" data-ajuste="ocultarMontos" aria-checked="${v.ocultarMontos}" aria-label="Ocultar montos"></button>
          </div>
          <div class="fila">
            <div class="fila__texto"><strong>Avisos de pagos en este celular</strong><span class="nota">Cuando abres la app, te avisa lo que vence hoy o mañana. Para avisos con la app cerrada, usa Recordatorios en Calendarios.</span></div>
            <button class="interruptor" type="button" role="switch" id="avisos-pagos" aria-checked="${v.avisosPagos}" aria-label="Avisos de pagos"></button>
          </div>
          <p class="nota" id="estado-avisos" role="status" style="margin: 0"></p>
          <button class="boton" type="button" id="restablecer">Restablecer apariencia</button>
        </section>

        <section class="ajustes__apartado" aria-labelledby="ap-datos">
          <h3 class="ajustes__titulo" id="ap-datos">Datos</h3>
          <div class="fila__texto"><strong>Empezar de cero</strong>
            <span class="nota">Borra lo que elijas (Finanzas, Agenda, Entretenimiento, bloques). Tu cuenta, tu nombre, el tema y Google Calendar se quedan.</span></div>
          <button class="boton boton--peligro" type="button" id="empezar-cero">Empezar de cero</button>
          <div class="fila__texto"><strong>Copia de seguridad</strong>
            <span class="nota">${Orbita.nube && Orbita.nube.usuario ? 'Tus datos ya se guardan en la nube. Una copia extra en un archivo nunca sobra.' : 'Sin cuenta, tus datos viven solo en este celular. Descarga una copia de vez en cuando y guárdala (en Archivos, Drive o tu correo).'}</span></div>
          <div class="opciones" style="grid-template-columns: 1fr 1fr">
            <button class="boton boton--principal" type="button" id="exportar">${Orbita.icono('descargar')} Descargar copia</button>
            <button class="boton" type="button" id="importar">${Orbita.icono('subir')} Cargar copia</button>
          </div>
          <p class="nota" id="estado-copia" role="status" style="margin: 0"></p>
        </section>

        <section class="ajustes__apartado" aria-labelledby="ap-sesion">
          <h3 class="ajustes__titulo" id="ap-sesion">Sesión</h3>
          ${Orbita.nube && Orbita.nube.usuario ? `
            <label class="campo campo--fila"><input type="checkbox" class="casilla" id="salir-borrar"><span class="campo__texto">Borrar también los datos de este dispositivo (quedan en la nube)</span></label>
            <button class="boton boton--peligro" type="button" id="cerrar-sesion">Cerrar sesión</button>`
          : `<button class="boton" type="button" disabled>Cerrar sesión</button>
            <p class="nota ajustes__pronto">No has iniciado sesión: todo se guarda solo en este dispositivo.</p>`}
        </section>
        <p class="ajustes__version">${Orbita.icono('chispa', 14)} Órbita v${Orbita.VERSION} · hecha por SantiSarm</p>
      </div>`;

    const zona = document.getElementById('contenido-ajustes');
    document.getElementById('ajuste-nombre').addEventListener('change', (e) => {
      Orbita.ajustes.cambiar('nombre', e.target.value.trim());
      this.dibujar(); // el saludo de arriba cambia
      zona.querySelector('.perfil__foto').textContent = (e.target.value.trim() || 'S').charAt(0).toUpperCase();
    });
    zona.querySelectorAll('[data-tema]').forEach((b) => b.addEventListener('click', () => this.cambiarAjuste('tema', b.dataset.tema)));
    zona.querySelectorAll('[data-tamano]').forEach((b) => b.addEventListener('click', () => this.cambiarAjuste('tamano', Number(b.dataset.tamano))));
    zona.querySelectorAll('[data-ajuste]').forEach((b) => b.addEventListener('click', () => this.cambiarAjuste(b.dataset.ajuste, !v[b.dataset.ajuste])));
    // Restablecer: hay que tocar dos veces (igual que en el resto de la app)
    const restablecer = document.getElementById('restablecer');
    restablecer.addEventListener('click', () => {
      if (!restablecer.dataset.seguro) {
        restablecer.dataset.seguro = '1';
        restablecer.textContent = 'Toca otra vez para volver a como venía';
        return;
      }
      const { nombre, ocultarMontos, avisosPagos } = Orbita.ajustes.valores; // esto no se borra
      Orbita.ajustes.restablecer();
      Orbita.ajustes.cambiar('nombre', nombre);
      if (ocultarMontos) Orbita.ajustes.cambiar('ocultarMontos', true);
      if (avisosPagos) Orbita.ajustes.cambiar('avisosPagos', true);
      this.dibujarAjustes();
      this.avisar('Apariencia restablecida');
    });
    const entrar = document.getElementById('entrar-google');
    if (entrar) entrar.addEventListener('click', () => { entrar.disabled = true; entrar.textContent = 'Abriendo Google…'; Orbita.nube.entrar().finally(() => this.dibujarAjustes()); });
    const correo = document.getElementById('entrar-correo');
    if (correo) correo.addEventListener('click', () => {
      this.abrirHoja('Entrar con correo', () => '<div id="hoja-correo"></div>', (hoja) => {
        Orbita.inicio.formularioCorreo(hoja.querySelector('#hoja-correo'), () => {
          if (document.getElementById('hoja-correo')) this.cerrarHoja();
          this.avisar('Sesión iniciada');
        });
      });
    });
    // Google Calendar
    const cal = Orbita.calendario;
    const zonaCal = document.getElementById('zona-calendario');
    const conectarCal = async (b) => {
      b.disabled = true;
      zonaCal.querySelector('.nota').textContent = 'Conectando con Google…';
      const r = await Orbita.nube.conectarCalendario();
      if (r.ok) this.avisar(`Google Calendar conectado: ${r.cuantos} evento(s)`);
      this.dibujarAjustes();
      if (!r.ok && r.error) { const n = document.querySelector('#zona-calendario .nota'); if (n) n.textContent = r.error; }
    };
    const bCal = document.getElementById('conectar-calendario');
    if (bCal) bCal.addEventListener('click', () => conectarCal(bCal));
    const bAct = document.getElementById('actualizar-calendario');
    if (bAct) bAct.addEventListener('click', async () => {
      bAct.disabled = true;
      const r = await cal.actualizar();
      if (!r.ok && r.error === 'renovar') return conectarCal(bAct);
      this.avisar(r.ok ? `Listo: ${r.cuantos} evento(s)` : r.error);
      this.dibujarAjustes();
    });
    Orbita.asistente.conectarAjustes(() => this.dibujarAjustes());
    Orbita.widget.conectarAjustes(() => this.dibujarAjustes());
    const bSpo = document.getElementById('quitar-spotify');
    if (bSpo) bSpo.addEventListener('click', () => { Orbita.spotify.desconectar(); this.dibujarAjustes(); this.avisar('Spotify desconectado'); });
    const bQuitar = document.getElementById('quitar-calendario');
    if (bQuitar) bQuitar.addEventListener('click', () => { cal.desconectar(); this.dibujarAjustes(); this.avisar('Google Calendar desconectado'); });
    // Semestre
    const bSem = document.getElementById('editar-semestre');
    if (bSem) bSem.addEventListener('click', () => this.abrirSemestre(false));
    const bNuevo = document.getElementById('nuevo-semestre');
    if (bNuevo) bNuevo.addEventListener('click', () => this.abrirNuevoSemestre());
    const bArch = document.getElementById('ver-archivo');
    if (bArch) bArch.addEventListener('click', () => this.abrirArchivo());
    document.querySelectorAll('[data-aviso]').forEach((b) => b.addEventListener('click', async () => {
      const tipo = b.dataset.aviso;
      const prender = b.getAttribute('aria-checked') !== 'true';
      const n = document.getElementById('estado-recordatorios');
      b.setAttribute('aria-checked', String(prender));
      n.textContent = prender ? 'Creando los recordatorios en Google…' : 'Quitando los recordatorios de Google…';
      const r = prender ? await Orbita.calendario.activarAvisos(tipo) : await Orbita.calendario.apagarAvisos(tipo);
      if (r && r.ok === false) { if (prender) { b.setAttribute('aria-checked', 'false'); Orbita.calendario.guardarAvisos({ [tipo]: false }); } n.textContent = r.texto || 'No se pudo.'; return; }
      n.textContent = prender ? 'Listo: ya están en tu Google Calendar con aviso.' : 'Listo: se quitaron de Google.';
    }));
    const bCopiar = document.getElementById('copiar-clases');
    if (bCopiar) bCopiar.addEventListener('change', async () => {
      const n = document.getElementById('estado-copiar');
      if (!bCopiar.checked) { Orbita.calendario.dejarDeCopiar(); n.textContent = 'Ya no se copian. Las que ya están en Google se quedan allá.'; return; }
      n.textContent = 'Pidiendo permiso a Google…';
      const r = await Orbita.calendario.activarCopia();
      if (!r.ok) { bCopiar.checked = false; n.textContent = r.error || 'No se activó.'; return; }
      n.textContent = `Listo: ${r.creados} clase(s) copiada(s) a Google Calendar.`;
    });
    const salir = document.getElementById('cerrar-sesion');
    if (salir) salir.addEventListener('click', async () => {
      if (!salir.dataset.seguro) { salir.dataset.seguro = '1'; salir.textContent = 'Toca otra vez para cerrar sesión'; return; }
      await Orbita.nube.salir(document.getElementById('salir-borrar').checked);
      this.dibujar();
      this.dibujarAjustes();
      this.avisar('Sesión cerrada');
    });
    document.getElementById('avisos-pagos').addEventListener('click', async () => {
      const texto = await this.activarAvisos(!Orbita.ajustes.valores.avisosPagos);
      this.dibujarAjustes();
      document.getElementById('estado-avisos').textContent = texto;
    });
    document.getElementById('exportar').addEventListener('click', () => this.exportarCopia());
    document.getElementById('importar').addEventListener('click', () => this.importarCopia());
    document.getElementById('empezar-cero').addEventListener('click', () => this.abrirCero());
  },

  // Empezar de cero: eliges qué borrar, ofreces copia y confirmas escribiendo BORRAR
  abrirCero() {
    const A = Orbita.almacen;
    const nube = Orbita.nube && Orbita.nube.usuario;
    this.abrirHoja('Empezar de cero', () => `
      <p class="nota" style="margin: 0">Elige qué borrar. ${nube ? 'También se borra de la nube y de tus otros celulares.' : 'Se borra de este celular.'}</p>
      <div class="cero__lista">
        ${Object.entries(A.GRUPOS_CERO).map(([id, g]) => {
          const n = A.cuantosCero(id);
          return `<label class="cero__opcion"><input type="checkbox" class="casilla" data-cero="${id}" checked>
            <span><strong>${g.nombre}${n ? ` · ${n}` : ''}</strong><small>${g.detalle}</small></span></label>`;
        }).join('')}
      </div>
      <button class="boton" type="button" id="cero-copia">${Orbita.icono('descargar')} Descargar una copia antes</button>
      <p class="nota" id="estado-copia" role="status" style="margin: 0"></p>
      <label class="campo"><span class="campo__texto">Para confirmar, escribe BORRAR</span>
        <input class="entrada" id="cero-confirmar" autocomplete="off" autocapitalize="characters" maxlength="10" placeholder="BORRAR"></label>
      <p class="formulario__error" role="alert" hidden></p>
      <button class="boton boton--peligro" type="button" id="cero-borrar">Borrar lo elegido</button>`,
    (hoja) => {
      hoja.querySelector('#cero-copia').addEventListener('click', () => this.exportarCopia());
      const error = hoja.querySelector('.formulario__error');
      hoja.querySelector('#cero-borrar').addEventListener('click', async () => {
        const grupos = [...hoja.querySelectorAll('[data-cero]:checked')].map((c) => c.dataset.cero);
        const mal = (t) => { error.textContent = t; error.hidden = false; };
        if (!grupos.length) return mal('Marca al menos una parte para borrar.');
        if (hoja.querySelector('#cero-confirmar').value.trim().toUpperCase() !== 'BORRAR') return mal('Escribe BORRAR para confirmar.');
        await A.empezarDeCero(grupos);
        this.cerrarHoja();
        this.dibujar();
        this.avisar('Listo: empezaste de cero (' + grupos.map((g) => A.GRUPOS_CERO[g].nombre).join(', ') + ')');
      });
    });
  },

  /* ---------- Copia de seguridad ---------- */

  // Recuerdos se quitó de la app (v43): borra una sola vez las fotos y sus datos para liberar espacio
  quitarRecuerdos() {
    if (Orbita.datos.leer('recuerdos-quitados', false)) return;
    Orbita.datos.borrar('c:recuerdos');
    try { indexedDB.deleteDatabase('orbita-fotos'); } catch { /* sin IndexedDB */ }
    localStorage.setItem('orbita:recuerdos-quitados', 'true'); // solo en este celular
  },

  exportarCopia() {
    const estado = document.getElementById('estado-copia');
    estado.textContent = 'Preparando la copia…';
    const datos = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      // Las llaves privadas (Gemini, Spotify, Google Calendar) y el chat no van en la copia
      const privada = /^orbita:(nube-|widget-codigo)/.test(k); // lo de este celular (llaves, sesión, chat) no va
      if (k.startsWith('orbita:') && !privada) datos[k] = localStorage.getItem(k);
    }
    const copia = { app: 'orbita', version: 1, fecha: new Date().toISOString(), datos };
    const archivo = new Blob([JSON.stringify(copia)], { type: 'application/json' });
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(archivo);
    enlace.download = `orbita-copia-${Orbita.almacen.fecha()}.json`;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 5000);
    Orbita.datos.guardar('ultima-copia', Orbita.almacen.fecha());
    estado.textContent = `Copia descargada (${Math.round(archivo.size / 1024)} KB).`;
  },

  importarCopia() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.addEventListener('change', async () => {
      const estado = document.getElementById('estado-copia');
      const archivo = input.files[0];
      if (!archivo) return;
      let copia;
      try { copia = JSON.parse(await archivo.text()); } catch { copia = null; }
      if (!copia || copia.app !== 'orbita' || typeof copia.datos !== 'object') {
        estado.textContent = 'Ese archivo no es una copia de Órbita.';
        return;
      }
      const boton = document.getElementById('importar');
      estado.textContent = `Copia del ${new Date(copia.fecha).toLocaleDateString('es-CO')}. Reemplaza TODO lo que tienes ahora. Toca "Confirmar" para cargarla.`;
      boton.textContent = 'Confirmar';
      boton.classList.add('boton--peligro');
      boton.onclick = (ev) => {
        ev.stopImmediatePropagation();
        // Lo que es solo de este celular (llaves, sesión) se queda
        Object.keys(localStorage).filter((k) => k.startsWith('orbita:') && !k.startsWith('orbita:nube-') && k !== 'orbita:widget-codigo').forEach((k) => localStorage.removeItem(k));
        Object.entries(copia.datos).forEach(([k, v]) => { if (k.startsWith('orbita:') && !k.startsWith('orbita:nube-')) localStorage.setItem(k, v); });
        location.reload();
      };
    });
    input.click();
  },

  // Mensaje corto abajo de la pantalla que se va solo
  // accion (opcional): { texto: 'Deshacer', alTocar() {...} }
  avisar(texto, accion) {
    const viejo = document.getElementById('aviso-app');
    if (viejo) viejo.remove();
    const aviso = document.createElement('div');
    aviso.className = 'aviso' + (accion ? ' aviso--accion' : '');
    aviso.id = 'aviso-app';
    aviso.setAttribute('role', 'status');
    const span = document.createElement('span');
    span.textContent = texto;
    aviso.appendChild(span);
    if (accion) {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.textContent = accion.texto;
      boton.addEventListener('click', () => { aviso.remove(); accion.alTocar(); });
      aviso.appendChild(boton);
    }
    document.body.appendChild(aviso);
    setTimeout(() => aviso.remove(), Math.max(accion ? 7000 : 4000, texto.length * 70)); // más tiempo si el texto es largo
  },

  cambiarAjuste(clave, valor) {
    Orbita.ajustes.cambiar(clave, valor);
    if (clave === 'ocultarMontos') this.dibujar(); // los montos de la pantalla cambian
    this.dibujarAjustes();
  },

  /* ---------- Para que funcione sin internet ---------- */
  registrarServiceWorker() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('service-worker.js').catch((error) => console.warn('Service worker:', error));
    }
  }
};

document.addEventListener('DOMContentLoaded', () => Orbita.app.iniciar());
