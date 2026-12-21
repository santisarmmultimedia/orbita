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
  },

  datos() { return Orbita.datos.leer('nube-cal-eventos', { actualizado: 0, lista: [], calendarios: [] }); },

  // Necesita volver a conectar (estaba conectado pero el permiso venció)
  pideRenovar() { return this.conectado() && !this.token(); },

  desconectar() {
    ['nube-cal-token', 'nube-cal-conectado', 'nube-cal-eventos'].forEach((k) => Orbita.datos.borrar(k));
    this.avisar();
  },

  avisar() { window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: { coleccion: 'calendario' } })); },

  async pedir(ruta, parametros) {
    const url = new URL(this.API + ruta);
    Object.entries(parametros || {}).forEach(([k, v]) => url.searchParams.set(k, v));
    const r = await fetch(url, { headers: { Authorization: 'Bearer ' + this.token() } });
    if (r.status === 401) { Orbita.datos.borrar('nube-cal-token'); throw new Error('renovar'); }
    if (!r.ok) throw new Error('google ' + r.status);
    return r.json();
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
        (r.items || []).filter((e) => e.status !== 'cancelled').forEach((e) => {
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
  }
};
