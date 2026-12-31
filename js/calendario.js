/* Órbita · calendario.js
   Tus eventos de Google Calendar (solo lectura) dentro de la Agenda, Mi día y las horas libres.
   El permiso lo pide nube.js (Firebase); aquí se guardan y leen los eventos.
   Todo se guarda solo en este celular (claves "nube-…" no se suben a la nube). */

window.Orbita = window.Orbita || {};

Orbita.calendario = {
  API: 'https://www.googleapis.com/calendar/v3',

  // ¿Lo conectaste alguna vez?
  conectado() { return Boolean(Orbita.datos.leer('nube-cal-conectado', false)); },

  // El permiso de Google dura ~1 hora; después hay que renovarlo con un toque
  token() {
    const t = Orbita.datos.leer('nube-cal-token', null);
    return t && t.vence > Date.now() ? t.valor : null;
  },

  guardarToken(valor) {
    Orbita.datos.guardar('nube-cal-token', { valor, vence: Date.now() + 55 * 60 * 1000 });
    Orbita.datos.guardar('nube-cal-conectado', true);
    if (this.copiando() && this.copiaPendiente()) setTimeout(() => this.sincronizarClases(), 500);
    if (this.hayAvisos() && Orbita.datos.leer('nube-cal-avisos-pendiente', false)) setTimeout(() => this.sincronizarAvisos(), 900);
  },

  datos() { return Orbita.datos.leer('nube-cal-eventos', { actualizado: 0, lista: [], calendarios: [] }); },

  // Necesita volver a conectar (estaba conectado pero el permiso venció)
  pideRenovar() { return this.conectado() && !this.token(); },

  desconectar() {
    ['nube-cal-token', 'nube-cal-conectado', 'nube-cal-eventos', 'nube-cal-escribir', 'nube-cal-pendiente', 'nube-cal-avisos', 'nube-cal-avisos-pendiente'].forEach((k) => Orbita.datos.borrar(k));
    this.avisar();
  },

  avisar() { window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: { coleccion: 'calendario' } })); },

  async pedir(ruta, parametros, metodo = 'GET', cuerpo) {
    const url = new URL(this.API + ruta);
    Object.entries(parametros || {}).forEach(([k, v]) => url.searchParams.set(k, v));
    const opciones = { method: metodo, headers: { Authorization: 'Bearer ' + this.token() } };
    if (cuerpo) { opciones.headers['Content-Type'] = 'application/json'; opciones.body = JSON.stringify(cuerpo); }
    const r = await fetch(url, opciones);
    if (r.status === 401) { Orbita.datos.borrar('nube-cal-token'); throw new Error('renovar'); }
    if (r.status === 403) throw new Error('permiso');
    if (metodo === 'DELETE' && (r.status === 404 || r.status === 410)) return null; // ya no estaba
    if (!r.ok) throw new Error('google ' + r.status);
    return r.status === 204 ? null : r.json();
  },

  // Trae los eventos de 2 semanas atrás a 3 meses adelante, de todos tus calendarios visibles
  async actualizar() {
    if (!this.token()) return { ok: false, error: 'renovar' };
    try {
      const lista = await this.pedir('/users/me/calendarList', { minAccessRole: 'reader' });
      const calendarios = (lista.items || []).filter((c) => c.selected !== false && !c.hidden);
      const desde = new Date(); desde.setDate(desde.getDate() - 14); desde.setHours(0, 0, 0, 0);
      const hasta = new Date(); hasta.setDate(hasta.getDate() + 90);
      const eventos = [];
      // El principal se llama como tu correo: mejor "Mi calendario"
      const nombreCal = (c) => c.primary ? 'Mi calendario' : (c.summaryOverride || c.summary || 'Google');
      for (const c of calendarios) {
        const r = await this.pedir(`/calendars/${encodeURIComponent(c.id)}/events`, {
          timeMin: desde.toISOString(), timeMax: hasta.toISOString(),
          singleEvents: 'true', orderBy: 'startTime', maxResults: '250'
        });
        (r.items || []).filter((e) => e.status !== 'cancelled' && !(e.extendedProperties && e.extendedProperties.private && e.extendedProperties.private.orbita)).forEach((e) => {
          this.partirPorDia(e).forEach((x) => eventos.push(Object.assign(x, {
            id: e.id, cal: nombreCal(c), color: c.backgroundColor || '#8AB4F8',
            titulo: (e.summary || '(Sin título)').slice(0, 120), lugar: (e.location || '').slice(0, 80)
          })));
        });
      }
      Orbita.datos.guardar('nube-cal-eventos', {
        actualizado: Date.now(), lista: eventos,
        calendarios: calendarios.map(nombreCal)
      });
      this.avisar();
      return { ok: true, cuantos: eventos.length };
    } catch (e) {
      this.avisar();
      return { ok: false, error: e.message === 'renovar' ? 'renovar' : 'No se pudo leer tu calendario. Revisa tu internet.' };
    }
  },

  // Un evento de Google → uno o más días con fecha, inicio y fin en tu hora local
  partirPorDia(e) {
    const A = Orbita.almacen;
    if (e.start && e.start.date) { // todo el día (el fin de Google no se incluye)
      const dias = [];
      const d = A.aFecha(e.start.date), fin = A.aFecha(e.end ? e.end.date : e.start.date);
      do { dias.push({ fecha: A.fecha(d), inicio: '', fin: '' }); d.setDate(d.getDate() + 1); } while (d < fin && dias.length < 60);
      return dias;
    }
    const ini = new Date(e.start.dateTime), fin = new Date((e.end || e.start).dateTime);
    const hhmm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    if (A.fecha(ini) === A.fecha(fin)) return [{ fecha: A.fecha(ini), inicio: hhmm(ini), fin: hhmm(fin) }];
    // Pasa de un día a otro: se parte
    const dias = [{ fecha: A.fecha(ini), inicio: hhmm(ini), fin: '23:59' }];
    const d = new Date(ini); d.setDate(d.getDate() + 1); d.setHours(0, 0, 0, 0);
    while (A.fecha(d) < A.fecha(fin) && dias.length < 60) { dias.push({ fecha: A.fecha(d), inicio: '', fin: '' }); d.setDate(d.getDate() + 1); }
    if (hhmm(fin) !== '00:00') dias.push({ fecha: A.fecha(fin), inicio: '00:00', fin: hhmm(fin) });
    return dias;
  },

  // Los eventos de Google de un día, con la misma forma que usa la Agenda
  delDia(fechaTexto) {
    return this.datos().lista.filter((x) => x.fecha === fechaTexto).map((x) => ({
      tipo: 'google', coleccion: 'google', id: x.id, titulo: x.titulo, inicio: x.inicio, fin: x.fin,
      lugar: x.lugar, fecha: fechaTexto, color: x.color, cal: x.cal
    }));
  },

  // Al abrir la app: si el permiso sigue vivo y los datos tienen más de 10 min, los refresca
  alAbrir() {
    if (this.token() && Date.now() - this.datos().actualizado > 10 * 60 * 1000) this.actualizar();
    if (this.token() && this.copiando() && this.copiaPendiente()) this.sincronizarClases();
    if (this.token() && this.hayAvisos()) this.sincronizarAvisos(); // por si algo cambió (o venció) mientras no estabas
  },

  /* ---------- Copiar tus clases a Google Calendar ---------- */

  // "nube-cal-escribir" = Google dio (o se le pide) permiso de crear eventos. Qué se copia lo dice avisos()
  permisoEscribir() { return Boolean(Orbita.datos.leer('nube-cal-escribir', false)); },
  avisos() { return Object.assign({ clases: this.permisoEscribir(), clases15: false, pagos: false, tareas: false, eventos: false }, Orbita.datos.leer('nube-cal-avisos', {})); },
  guardarAvisos(cambios) { Orbita.datos.guardar('nube-cal-avisos', Object.assign(this.avisos(), cambios)); },
  hayAvisos() { const a = this.avisos(); return a.pagos || a.tareas || a.eventos; },
  copiando() { return this.permisoEscribir() && this.avisos().clases; },
  copiaPendiente() { return Boolean(Orbita.datos.leer('nube-cal-pendiente', false)); },

  // Pide el permiso de crear eventos y copia todas las clases
  async activarCopia() {
    const habia = this.permisoEscribir();
    Orbita.datos.guardar('nube-cal-escribir', true); // así la conexión pide también "crear eventos"
    this.guardarAvisos({ clases: true });
    Orbita.datos.guardar('nube-cal-pendiente', true);
    if (!habia || !this.token()) {
      const r = await Orbita.nube.conectarCalendario();
      if (!r.ok) { if (!habia) Orbita.datos.borrar('nube-cal-escribir'); this.guardarAvisos({ clases: false }); return { ok: false, error: r.error }; }
    }
    const s = await this.sincronizarClases();
    if (!s.ok) { if (s.error === 'permiso') { Orbita.datos.borrar('nube-cal-escribir'); this.guardarAvisos({ clases: false }); } return { ok: false, error: s.texto }; }
    return { ok: true, creados: s.creados };
  },

  dejarDeCopiar() {
    this.guardarAvisos({ clases: false, clases15: false });
    if (!this.hayAvisos()) Orbita.datos.borrar('nube-cal-escribir');
    Orbita.datos.borrar('nube-cal-pendiente');
  },

  // Cómo es una clase hoy (si cambia, hay que volver a copiarla)
  firma(c, sem) { return JSON.stringify([c.nombre, c.dias, c.horarios || null, c.inicio, c.fin, c.aula || '', sem || null, this.avisos().clases15]); },

  // Eventos de Google para una clase: uno por día de la semana, que se repite hasta el fin del semestre
  eventosDeClase(c, sem) {
    const A = Orbita.almacen;
    const zona = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Bogota';
    const desde = sem && sem.inicio > A.fecha() ? sem.inicio : A.fecha();
    const hasta = sem && sem.fin ? new Date(sem.fin + 'T23:59:59').toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '') : null;
    return (c.dias || []).map((dia) => {
      const h = A.horarioDe(c, dia);
      const d = A.aFecha(desde);
      while (d.getDay() !== dia) d.setDate(d.getDate() + 1);
      const f = A.fecha(d);
      return {
        summary: c.nombre, location: h.aula || '', description: 'Clase · copiada desde Órbita',
        start: { dateTime: `${f}T${h.inicio}:00`, timeZone: zona },
        end: { dateTime: `${f}T${h.fin}:00`, timeZone: zona },
        recurrence: ['RRULE:FREQ=WEEKLY' + (hasta ? ';UNTIL=' + hasta : '')],
        reminders: this.avisos().clases15 ? { useDefault: false, overrides: [{ method: 'popup', minutes: 15 }] } : { useDefault: true },
        extendedProperties: { private: { orbita: 'clase', claseId: c.id } }
      };
    });
  },

  // Deja Google igual a tus clases: crea las nuevas, cambia las editadas y quita las borradas
  async sincronizarClases() {
    if (!this.copiando()) return { ok: true, creados: 0 };
    if (!this.token()) { Orbita.datos.guardar('nube-cal-pendiente', true); return { ok: false, error: 'renovar', texto: 'Vuelve a conectar Google para copiar tus clases.' }; }
    if (this.sincronizando) return { ok: true, creados: 0 };
    this.sincronizando = true;
    const A = Orbita.almacen;
    const sem = A.semestre();
    const mapa = Orbita.datos.leer('gcal-clases', {}); // claseId → { firma, ids }
    const clases = A.todos('clases');
    const archivo = A.todos('clasesArchivo');
    let creados = 0;
    try {
      // Clases que ya no están: si se archivaron, su repetición termina; si se borraron, se quitan
      for (const id of Object.keys(mapa)) {
        if (clases.some((c) => c.id === id)) continue;
        const vieja = archivo.find((c) => c.id === id);
        for (const ev of mapa[id].ids) {
          if (vieja && vieja.semestre && vieja.semestre.fin) {
            const hasta = new Date(vieja.semestre.fin + 'T23:59:59').toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
            await this.pedir('/calendars/primary/events/' + encodeURIComponent(ev), {}, 'PATCH', { recurrence: ['RRULE:FREQ=WEEKLY;UNTIL=' + hasta] }).catch(() => null);
          } else {
            await this.pedir('/calendars/primary/events/' + encodeURIComponent(ev), {}, 'DELETE');
          }
        }
        delete mapa[id];
      }
      // Clases nuevas o cambiadas
      for (const c of clases) {
        const firma = this.firma(c, sem);
        if (mapa[c.id] && mapa[c.id].firma === firma) continue;
        if (mapa[c.id]) for (const ev of mapa[c.id].ids) await this.pedir('/calendars/primary/events/' + encodeURIComponent(ev), {}, 'DELETE');
        const ids = [];
        for (const cuerpo of this.eventosDeClase(c, sem)) {
          const r = await this.pedir('/calendars/primary/events', {}, 'POST', cuerpo);
          ids.push(r.id);
        }
        mapa[c.id] = { firma, ids };
        creados++;
        Orbita.datos.guardar('gcal-clases', mapa); // guarda a medida que avanza
      }
      Orbita.datos.guardar('gcal-clases', mapa);
      Orbita.datos.borrar('nube-cal-pendiente');
      return { ok: true, creados };
    } catch (e) {
      Orbita.datos.guardar('gcal-clases', mapa);
      Orbita.datos.guardar('nube-cal-pendiente', true);
      const textos = { renovar: 'Vuelve a conectar Google para copiar tus clases.', permiso: 'Google no dio permiso para crear eventos. Al conectar, marca la casilla de crear y editar eventos.' };
      return { ok: false, error: e.message, texto: textos[e.message] || 'No se pudieron copiar las clases. Revisa tu internet.' };
    } finally {
      this.sincronizando = false;
    }
  }
};

/* ---------- Recordatorios: pagos, tareas y eventos como eventos de Google con aviso ----------
   Los avisos los manda la app de Google Calendar (llegan con Órbita cerrada, gratis).
   "gcal-avisos" guarda qué evento de Google corresponde a cada cosa de Órbita. */
Object.assign(Orbita.calendario, {
  // Pide el permiso (si hace falta) y prende un tipo de aviso
  async activarAvisos(tipo) {
    const habia = this.permisoEscribir();
    this.guardarAvisos({ [tipo]: true }); // primero: así "clases" queda como estaba (no se empiezan a copiar solas)
    Orbita.datos.guardar('nube-cal-escribir', true);
    if (!habia || !this.token()) {
      const r = await Orbita.nube.conectarCalendario();
      if (!r.ok) { this.guardarAvisos({ [tipo]: false }); if (!habia) Orbita.datos.borrar('nube-cal-escribir'); return { ok: false, texto: 'No se pudo conectar con Google.' }; }
    }
    if (tipo === 'clases15') return this.sincronizarClases();
    return this.sincronizarAvisos();
  },

  async apagarAvisos(tipo) {
    this.guardarAvisos({ [tipo]: false });
    if (tipo === 'clases15') return this.token() ? this.sincronizarClases() : { ok: true };
    return this.sincronizarAvisos(); // quita de Google los avisos de ese tipo
  },

  // Cómo debe quedar en Google cada cosa con aviso: { clave: { firma, cuerpo } }
  deseados() {
    const A = Orbita.almacen;
    const zona = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Bogota';
    const av = this.avisos();
    const hoy = A.fecha();
    const mas = (hora, min) => { const [h, m] = hora.split(':').map(Number); const t = h * 60 + m + min; return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
    const marca = (tipo, id) => ({ private: { orbita: 'aviso', tipo, refId: id } });
    const lista = {};
    const poner = (clave, cuerpo) => { lista[clave] = { firma: JSON.stringify(cuerpo), cuerpo }; };
    if (av.pagos) A.todos('pagos').filter((p) => p.fecha && p.fecha >= hoy && p.monto > 0 && !p.sinFecha).forEach((p) => poner('pago:' + p.id, {
      summary: `Pagar: ${p.nombre} · ${A.dineroCampo(p.monto)}`, description: 'Recordatorio de Órbita' + (A.tipoPago(p) === 'tarjeta' ? ' (fecha límite de pago de la tarjeta)' : p.mensual ? ' (pago de cada mes)' : ''),
      start: { dateTime: `${p.fecha}T08:00:00`, timeZone: zona }, end: { dateTime: `${p.fecha}T08:15:00`, timeZone: zona },
      reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 0 }, { method: 'popup', minutes: 24 * 60 }] }, // el mismo día 8 a. m. y el día antes
      extendedProperties: marca('pago', p.id)
    }));
    // Tarjetas: el día del corte, para revisar el extracto
    if (av.pagos) A.todos('pagos').filter((p) => A.tipoPago(p) === 'tarjeta' && p.corte).forEach((p) => {
      const f = A.proximoCorte(p);
      poner('corte:' + p.id, {
        summary: `Corte de ${p.nombre}: revisa el extracto`, description: 'Recordatorio de Órbita · día de corte de la tarjeta',
        start: { dateTime: `${f}T18:00:00`, timeZone: zona }, end: { dateTime: `${f}T18:15:00`, timeZone: zona },
        reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 0 }] },
        extendedProperties: marca('corte', p.id)
      });
    });
    if (av.tareas) A.todos('tareas').filter((t) => !t.hecha && t.fecha && t.fecha >= hoy).forEach((t) => poner('tarea:' + t.id, {
      summary: `Entregar: ${t.titulo}`, description: 'Tarea · recordatorio de Órbita',
      start: { dateTime: `${t.fecha}T08:00:00`, timeZone: zona }, end: { dateTime: `${t.fecha}T08:15:00`, timeZone: zona },
      reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 14 * 60 }] }, // el día anterior a las 6 p. m.
      extendedProperties: marca('tarea', t.id)
    }));
    if (av.eventos) A.todos('eventos').filter((e) => e.fecha && (e.repite && e.repite !== 'no' ? true : e.fecha >= hoy)).forEach((e) => {
      const repite = e.repite === 'semana' ? ['RRULE:FREQ=WEEKLY'] : e.repite === 'mes' ? ['RRULE:FREQ=MONTHLY'] : undefined;
      const siguiente = this.fechaSiguiente(e.fecha);
      const conHora = /^\d{2}:\d{2}$/.test(e.hora || '');
      poner('evento:' + e.id, Object.assign({
        summary: e.titulo, description: 'Evento · recordatorio de Órbita',
        start: conHora ? { dateTime: `${e.fecha}T${e.hora}:00`, timeZone: zona } : { date: e.fecha },
        end: conHora ? { dateTime: `${e.fecha}T${mas(e.hora, 60)}:00`, timeZone: zona } : { date: siguiente },
        reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: conHora ? 60 : 15 * 60 }] }, // 1 h antes, o el día antes a las 9 a. m.
        extendedProperties: marca('evento', e.id)
      }, repite ? { recurrence: repite } : {}));
    });
    return lista;
  },

  fechaSiguiente(f) { const d = Orbita.almacen.aFecha(f); d.setDate(d.getDate() + 1); return Orbita.almacen.fecha(d); },

  // Deja Google igual a lo que hay en Órbita: crea, cambia y borra
  async sincronizarAvisos() {
    if (!this.permisoEscribir()) return { ok: true };
    if (!this.token()) { Orbita.datos.guardar('nube-cal-avisos-pendiente', true); return { ok: false, error: 'renovar', texto: 'Vuelve a conectar Google para actualizar tus recordatorios.' }; }
    if (this.sincronizandoAvisos) { this.otraVez = true; return { ok: true }; }
    this.sincronizandoAvisos = true;
    const mapa = Orbita.datos.leer('gcal-avisos', {}); // clave → { firma, id }
    const quiero = this.deseados();
    const ruta = (id) => '/calendars/primary/events/' + encodeURIComponent(id);
    try {
      for (const clave of Object.keys(mapa)) {
        if (quiero[clave]) continue;
        await this.pedir(ruta(mapa[clave].id), {}, 'DELETE');
        delete mapa[clave];
        Orbita.datos.guardar('gcal-avisos', mapa);
      }
      for (const [clave, x] of Object.entries(quiero)) {
        if (mapa[clave] && mapa[clave].firma === x.firma) continue;
        let ev = null;
        if (mapa[clave]) ev = await this.pedir(ruta(mapa[clave].id), {}, 'PUT', x.cuerpo).catch(() => null); // si lo borraste en Google, se crea otra vez
        if (!ev) ev = await this.pedir('/calendars/primary/events', {}, 'POST', x.cuerpo);
        mapa[clave] = { firma: x.firma, id: ev.id };
        Orbita.datos.guardar('gcal-avisos', mapa);
      }
      Orbita.datos.borrar('nube-cal-avisos-pendiente');
      return { ok: true };
    } catch (e) {
      Orbita.datos.guardar('nube-cal-avisos-pendiente', true);
      const textos = { renovar: 'Vuelve a conectar Google para actualizar tus recordatorios.', permiso: 'Google no dio permiso para crear eventos. Al conectar, marca la casilla de crear y editar eventos.' };
      return { ok: false, error: e.message, texto: textos[e.message] || 'No se pudieron actualizar los recordatorios. Revisa tu internet.' };
    } finally {
      this.sincronizandoAvisos = false;
      if (this.otraVez) { this.otraVez = false; setTimeout(() => this.sincronizarAvisos(), 500); }
    }
  }
});

// Cuando cambian pagos, tareas o eventos, los recordatorios de Google se actualizan solos
(function () {
  let espera = null;
  window.addEventListener('orbita:cambio', (e) => {
    const c = e.detail && e.detail.coleccion;
    if (!['pagos', 'tareas', 'eventos', 'todo', 'nube'].includes(c) || !Orbita.calendario.hayAvisos() || !Orbita.calendario.permisoEscribir()) return;
    Orbita.datos.guardar('nube-cal-avisos-pendiente', true);
    clearTimeout(espera);
    espera = setTimeout(() => Orbita.calendario.sincronizarAvisos(), 1500);
  });
})();

// Cuando cambian tus clases o el semestre, se copian solas a Google (si está activado)
(function () {
  let espera = null;
  window.addEventListener('orbita:cambio', (e) => {
    const c = e.detail && e.detail.coleccion;
    if (!['clases', 'semestre'].includes(c) || !Orbita.calendario.copiando()) return;
    Orbita.datos.guardar('nube-cal-pendiente', true);
    clearTimeout(espera);
    espera = setTimeout(() => Orbita.calendario.sincronizarClases(), 1500);
  });
})();
