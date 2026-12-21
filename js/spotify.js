/* Órbita · spotify.js
   Conecta tu Spotify (método seguro para páginas web: PKCE, sin "client secret").
   Lee: lo que suena ahora, lo que escuchaste hace poco y tus canciones y artistas top.
   Con lo que escuchaste, Órbita arma su propio registro por mes (minutos, artistas y canciones)
   para el Wrapped de Música. La llave de Spotify queda solo en este celular. */

window.Orbita = window.Orbita || {};

Orbita.spotify = {
  CLIENTE: '037f5e2611eb42cb8d4f797f69ae2399',
  PERMISOS: 'user-top-read user-read-recently-played user-read-currently-playing',
  API: 'https://api.spotify.com/v1',

  // La dirección de regreso tiene que ser idéntica a la de Spotify
  regreso() {
    return location.hostname === 'santisarmmultimedia.github.io' ? 'https://santisarmmultimedia.github.io/orbita/' : location.origin + location.pathname;
  },

  conectado() { return Boolean(Orbita.datos.leer('nube-spotify', null)); },
  avisar() { window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: { coleccion: 'musica' } })); },

  /* ---------- Conectar (va a Spotify y vuelve) ---------- */

  aleatorio(n) {
    const letras = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
    return Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => letras[x % letras.length]).join('');
  },

  async conectar() {
    const verificador = this.aleatorio(64);
    const estado = this.aleatorio(16);
    const resumen = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verificador));
    const reto = btoa(String.fromCharCode(...new Uint8Array(resumen))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    Orbita.datos.guardar('nube-spotify-pkce', { verificador, estado });
    const url = new URL('https://accounts.spotify.com/authorize');
    Object.entries({
      client_id: this.CLIENTE, response_type: 'code', redirect_uri: this.regreso(),
      code_challenge_method: 'S256', code_challenge: reto, scope: this.PERMISOS, state: estado
    }).forEach(([k, v]) => url.searchParams.set(k, v));
    location.href = url.toString();
  },

  // Al volver de Spotify: cambia el código por la llave
  async alVolver() {
    const p = new URLSearchParams(location.search);
    const pkce = Orbita.datos.leer('nube-spotify-pkce', null);
    if (!pkce || !p.get('state') || p.get('state') !== pkce.estado) return;
    history.replaceState(null, '', location.pathname); // limpia la dirección
    Orbita.datos.borrar('nube-spotify-pkce');
    Orbita.datos.guardar('ent-tab', 'musica'); // al volver, abre la pestaña Música
    Orbita.datos.guardar('seccion', 'musica');
    if (p.get('error')) { setTimeout(() => Orbita.app.avisar('No se conectó Spotify.'), 600); return; }
    try {
      const r = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'authorization_code', code: p.get('code'), redirect_uri: this.regreso(), client_id: this.CLIENTE, code_verifier: pkce.verificador })
      });
      if (!r.ok) throw new Error('token ' + r.status);
      this.guardarLlave(await r.json());
      await this.actualizar();
      setTimeout(() => Orbita.app.avisar('Spotify conectado'), 300);
    } catch {
      setTimeout(() => Orbita.app.avisar('No se pudo conectar Spotify. Intenta de nuevo.'), 600);
    }
  },

  guardarLlave(d) {
    const antes = Orbita.datos.leer('nube-spotify', {}) || {};
    Orbita.datos.guardar('nube-spotify', {
      acceso: d.access_token, renovar: d.refresh_token || antes.renovar,
      vence: Date.now() + ((d.expires_in || 3600) - 60) * 1000
    });
  },

  desconectar() {
    ['nube-spotify', 'nube-spotify-cache'].forEach((k) => Orbita.datos.borrar(k));
    this.avisar();
  },

  // La llave dura 1 hora; se renueva sola con la de renovar (no hay que volver a conectar)
  // Si varias peticiones piden la llave a la vez, se renueva UNA sola vez y todas esperan esa
  llave() {
    const s = Orbita.datos.leer('nube-spotify', null);
    if (!s) return Promise.resolve(null);
    if (s.vence > Date.now()) return Promise.resolve(s.acceso);
    if (!this.renovando) this.renovando = this.renovar(s).finally(() => { this.renovando = null; });
    return this.renovando;
  },

  async renovar(s) {
    const r = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: s.renovar, client_id: this.CLIENTE })
    });
    if (!r.ok) {
      // Solo se desconecta si Spotify dice que la llave ya no sirve (no por fallas de internet)
      if (r.status === 400) { const d = await r.json().catch(() => ({})); if (d.error === 'invalid_grant') this.desconectar(); }
      return null;
    }
    this.guardarLlave(await r.json());
    return Orbita.datos.leer('nube-spotify', null).acceso;
  },

  async pedir(ruta) {
    const llave = await this.llave();
    if (!llave) throw new Error('sin-llave');
    const r = await fetch(this.API + ruta, { headers: { Authorization: 'Bearer ' + llave } });
    if (r.status === 204) return null; // no suena nada
    if (!r.ok) throw new Error('spotify ' + r.status);
    return r.json();
  },

  /* ---------- Traer datos ---------- */

  cache() { return Orbita.datos.leer('nube-spotify-cache', { actualizado: 0 }); },

  cancion(t) {
    if (!t) return null;
    const img = ((t.album || {}).images || []).slice(-2)[0] || {};
    return { id: t.id, nombre: t.name, artista: (t.artists || []).map((a) => a.name).join(', '), portada: img.url || '', duracion: t.duration_ms || 0, url: (t.external_urls || {}).spotify || '' };
  },

  artista(a) {
    const img = (a.images || []).slice(-2)[0] || {};
    return { id: a.id, nombre: a.name, foto: img.url || '', generos: (a.generos || a.genres || []).slice(0, 2), url: (a.external_urls || {}).spotify || '' };
  },

  // Trae todo y guarda lo escuchado en el registro mensual (sin contar dos veces)
  async actualizar() {
    if (!this.conectado()) return { ok: false };
    const cache = this.cache();
    const intentar = async (ruta) => { try { return await this.pedir(ruta); } catch (e) { if (e.message === 'sin-llave') throw e; return undefined; } };
    try {
      const [ahora, recientes, ...tops] = await Promise.all([
        intentar('/me/player/currently-playing'),
        intentar('/me/player/recently-played?limit=50'),
        ...['short_term', 'medium_term', 'long_term'].flatMap((r) => [intentar(`/me/top/tracks?time_range=${r}&limit=10`), intentar(`/me/top/artists?time_range=${r}&limit=10`)])
      ]);
      const nuevo = Object.assign({}, cache, { actualizado: Date.now() });
      nuevo.ahora = ahora && ahora.item && ahora.currently_playing_type === 'track' ? Object.assign(this.cancion(ahora.item), { sonando: ahora.is_playing }) : null;
      ['short_term', 'medium_term', 'long_term'].forEach((r, i) => {
        if (tops[i * 2]) nuevo['canciones_' + r] = (tops[i * 2].items || []).map((t) => this.cancion(t));
        if (tops[i * 2 + 1]) nuevo['artistas_' + r] = (tops[i * 2 + 1].items || []).map((a) => this.artista(a));
      });
      if (recientes) {
        nuevo.recientes = (recientes.items || []).slice(0, 10).map((x) => Object.assign(this.cancion(x.track), { cuando: x.played_at }));
        this.registrar(recientes.items || []);
      }
      Orbita.datos.guardar('nube-spotify-cache', nuevo);
      this.avisar();
      return { ok: true };
    } catch (e) {
      this.avisar();
      return { ok: false, error: e.message };
    }
  },

  // Registro propio por mes: minutos, reproducciones, artistas y canciones (los 40 más escuchados)
  registrar(items) {
    const ultimo = Orbita.datos.leer('musica-ultimo', '');
    const nuevos = items.filter((x) => x.played_at > ultimo).sort((a, b) => a.played_at.localeCompare(b.played_at));
    if (!nuevos.length) return;
    const meses = {};
    nuevos.forEach((x) => {
      const fecha = Orbita.almacen.fecha(new Date(x.played_at));
      const clave = 'musica-mes:' + fecha.slice(0, 7);
      const m = meses[clave] || (meses[clave] = Orbita.datos.leer(clave, { minutos: 0, veces: 0, artistas: {}, canciones: {} }));
      const t = x.track || {};
      m.minutos += (t.duration_ms || 0) / 60000;
      m.dias = m.dias || {}; // minutos por día (para "Música de la semana" en Mi día)
      m.dias[fecha] = (m.dias[fecha] || 0) + (t.duration_ms || 0) / 60000;
      m.veces += 1;
      (t.artists || []).slice(0, 1).forEach((a) => { m.artistas[a.name] = (m.artistas[a.name] || 0) + 1; });
      const nombre = `${t.name} · ${((t.artists || [])[0] || {}).name || ''}`;
      m.canciones[nombre] = (m.canciones[nombre] || 0) + 1;
    });
    const recortar = (o) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 40));
    Object.entries(meses).forEach(([k, m]) => {
      m.minutos = Math.round(m.minutos);
      if (m.dias) Object.keys(m.dias).forEach((d) => { m.dias[d] = Math.round(m.dias[d] * 10) / 10; });
      m.artistas = recortar(m.artistas);
      m.canciones = recortar(m.canciones);
      Orbita.datos.guardar(k, m);
    });
    Orbita.datos.guardar('musica-ultimo', nuevos[nuevos.length - 1].played_at);
  },

  // Suma los meses del periodo (mes actual o año actual)
  resumen(periodo) {
    const hoy = Orbita.almacen.fecha();
    const claves = periodo === 'ano'
      ? Array.from({ length: 12 }, (_, i) => `musica-mes:${Orbita.wrapped ? Orbita.wrapped.ano() : hoy.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`)
      : ['musica-mes:' + (Orbita.wrapped ? Orbita.wrapped.mes(periodo).clave : hoy.slice(0, 7))];
    const total = { minutos: 0, veces: 0, artistas: {}, canciones: {}, porMes: [] };
    claves.forEach((k) => {
      const m = Orbita.datos.leer(k, null);
      total.porMes.push(m ? m.minutos : 0);
      if (!m) return;
      total.minutos += m.minutos;
      total.veces += m.veces;
      Object.entries(m.artistas).forEach(([n, c]) => { total.artistas[n] = (total.artistas[n] || 0) + c; });
      Object.entries(m.canciones).forEach(([n, c]) => { total.canciones[n] = (total.canciones[n] || 0) + c; });
    });
    const top = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]);
    total.artistasTop = top(total.artistas);
    total.cancionesTop = top(total.canciones);
    return total;
  },

  // Minutos de cada uno de los últimos 7 días (para Mi día)
  semana() {
    return Orbita.almacen.semana().map(({ fecha, letra }) => {
      const m = Orbita.datos.leer('musica-mes:' + fecha.slice(0, 7), null);
      return { fecha, letra, minutos: Math.round((m && m.dias && m.dias[fecha]) || 0) };
    });
  },

  // Al abrir la app: refresca si pasaron más de 5 minutos
  alAbrir() {
    if (this.conectado() && Date.now() - this.cache().actualizado > 5 * 60 * 1000) this.actualizar();
  }
};

Orbita.spotify.alVolver();
