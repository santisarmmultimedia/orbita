/* Órbita · secciones/entretenimiento.js
   Entretenimiento (antes Música): pestañas Música, Películas, Series y Libros.
   Cada una con estrellas de 1 a 5, sus listas y su Wrapped (por mes o por año).
   Películas y series: datos de TMDB · Libros: Google Books. Música: Spotify (js/spotify.js). */

window.Orbita = window.Orbita || {};
Orbita.secciones = Orbita.secciones || {};

(function () {
  const A = Orbita.almacen;
  const esc = Orbita.esc;
  const TMDB_CLAVE = 'a99d76698fd3d9c6ac18fec5ef2144f3'; // clave de solo lectura (uso personal)
  const TMDB = 'https://api.themoviedb.org/3';
  const CLAVE_GOOGLE = 'AIzaSyAGvEGJcB4gI2Jbqiux8u_gniwTbjUy1Uo'; // la misma de Firebase (proyecto orbita); sirve si Books API está activada

  // Pestañas: color y palabras de cada una
  const TABS = {
    musica:    { nombre: 'Música',    color: 'var(--musica)',    tinta: 'var(--musica-tinta)', una: 'canción', varias: 'canciones' },
    peliculas: { nombre: 'Películas', color: 'var(--peliculas)', tinta: 'var(--peliculas-tinta)', tipo: 'pelicula', una: 'película', varias: 'películas',
      estados: [['visto', 'Ya la vi'], ['porVer', 'Por ver']], hecho: 'visto', curso: null, espera: 'porVer' },
    series:    { nombre: 'Series',    color: 'var(--series)',    tinta: 'var(--series-tinta)', tipo: 'serie', una: 'serie', varias: 'series',
      estados: [['viendo', 'Viendo'], ['terminada', 'Terminada'], ['pendiente', 'Pendiente']], hecho: 'terminada', curso: 'viendo', espera: 'pendiente' },
    libros:    { nombre: 'Libros',    color: 'var(--libros)',    tinta: 'var(--libros-tinta)', tipo: 'libro', una: 'libro', varias: 'libros',
      estados: [['leyendo', 'Leyendo'], ['terminado', 'Terminado'], ['quiero', 'Quiero leer']], hecho: 'terminado', curso: 'leyendo', espera: 'quiero' }
  };
  const estado = { tab: Orbita.datos.leer('ent-tab', 'peliculas') };
  // Ícono y ayuda de cada tarjeta del paso "¿En qué vas?"
  const TARJETA = {
    visto: ['check', 'Puntúala'], terminada: ['check', 'Puntúala'], terminado: ['check', 'Puntúalo'],
    viendo: ['ojo', 'Anota en qué capítulo vas'], leyendo: ['libro', 'Anota en qué página vas'],
    porVer: ['reloj', 'Se guarda en tu lista'], pendiente: ['reloj', 'Se guarda en tu lista'], quiero: ['reloj', 'Se guarda en tu lista']
  };
  const tabDe = (tipo) => Object.keys(TABS).find((k) => TABS[k].tipo === tipo);

  const todos = (tipo) => A.todos('entretenimiento').filter((x) => x.tipo === tipo);
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  // Estrellas dibujadas (llenas y vacías)
  function estrellas(n, tam = 14) {
    return `<span class="estrellas" role="img" aria-label="${n || 0} de 5 estrellas">${[1, 2, 3, 4, 5].map((i) => `<span class="${i <= n ? 'estrella--llena' : 'estrella--vacia'}">${Orbita.icono('estrella', tam)}</span>`).join('')}</span>`;
  }

  // Portada: solo imágenes de TMDB o Google Books; si no hay, un cuadro de color con la inicial
  function portada(x, clase = 'ent-portada') {
    const ok = x.portada && /^https:\/\/(image\.tmdb\.org|books\.google\.com|books\.googleusercontent\.com|covers\.openlibrary\.org)\//.test(x.portada);
    return ok ? `<img class="${clase}" src="${esc(x.portada)}" alt="" loading="lazy">`
      : `<span class="${clase} ent-portada--vacia" aria-hidden="true">${esc((x.titulo || '?').charAt(0).toUpperCase())}</span>`;
  }

  /* ---------- Números para las tarjetas y el Wrapped ---------- */

  function enPeriodo(fecha, periodo) {
    if (!fecha) return false;
    const hoy = A.fecha();
    return periodo === 'ano' ? fecha.slice(0, 4) === hoy.slice(0, 4) : fecha.slice(0, 7) === hoy.slice(0, 7);
  }

  function resumen(tabId, periodo) {
    const t = TABS[tabId];
    const lista = todos(t.tipo);
    const hechos = lista.filter((x) => x.estado === t.hecho && enPeriodo(x.fecha, periodo));
    const calificados = hechos.filter((x) => x.estrellas);
    const promedio = calificados.length ? calificados.reduce((a, x) => a + x.estrellas, 0) / calificados.length : 0;
    const mejor = calificados.slice().sort((a, b) => b.estrellas - a.estrellas || (b.fecha || '').localeCompare(a.fecha || ''))[0];
    const contar = (claves) => { const c = {}; claves.forEach((k) => { if (k) c[k] = (c[k] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1])[0]; };
    const genero = contar(hechos.flatMap((x) => x.generos || []));
    const autor = contar(hechos.map((x) => x.autor));
    const mesTop = contar(hechos.map((x) => x.fecha && x.fecha.slice(5, 7)));
    return {
      hechos, promedio, mejor,
      genero: genero && genero[0], autor: autor && autor[0],
      mesTop: mesTop && MESES[Number(mesTop[0]) - 1],
      minutos: hechos.reduce((a, x) => a + (x.duracion || 0), 0),
      paginas: hechos.reduce((a, x) => a + (x.paginas || 0), 0),
      gustaron: hechos.filter((x) => x.estrellas >= 4).length
    };
  }

  /* ---------- Pantalla ---------- */

  function arriba() {
    const t = TABS[estado.tab];
    return `
      <div class="ent-tabs" role="tablist" aria-label="Tipo de entretenimiento">
        ${Object.entries(TABS).map(([id, x]) => `<button type="button" role="tab" data-tab="${id}" aria-selected="${id === estado.tab}" style="--c: ${x.color}">${x.nombre}</button>`).join('')}
      </div>
      ${estado.tab === 'musica' ? musica() : contenido(estado.tab, t)}`;
  }

  /* ---------- Música (Spotify) ---------- */

  const RANGOS = [['short_term', '4 semanas'], ['medium_term', '6 meses'], ['long_term', 'Todo']];

  function musica() {
    const S = Orbita.spotify;
    if (!S || !S.conectado()) {
      return `<section class="fin-tarjeta mus-conectar">
          <span class="mus-conectar__icono" aria-hidden="true">${Orbita.icono('musica', 28)}</span>
          <p style="margin: 0"><strong>Conecta tu Spotify</strong></p>
          <p class="nota" style="margin: 0">Verás lo que suena, lo que escuchaste hace poco, tus canciones y artistas top y tu Wrapped de música. Órbita solo <strong>lee</strong>; no cambia nada de tu cuenta.</p>
          <button class="boton boton--principal" type="button" id="mus-conectar">${Orbita.icono('musica')} Conectar Spotify</button>
        </section>`;
    }
    const c = S.cache();
    const mes = S.resumen('mes');
    const nombreMes = MESES[new Date().getMonth()];
    const rango = estado.rango || 'short_term';
    const canciones = c['canciones_' + rango] || [];
    const artistas = c['artistas_' + rango] || [];
    const fila = (x, i, sub) => `<li><a class="ent-fila mus-fila" href="${esc(x.url)}" target="_blank" rel="noopener">
        ${i !== null ? `<span class="mus-num">${i + 1}</span>` : ''}
        ${x.portada || x.foto ? `<img class="ent-portada${x.foto ? ' mus-redonda' : ''}" src="${esc(x.portada || x.foto)}" alt="" loading="lazy">` : `<span class="ent-portada" aria-hidden="true"></span>`}
        <span class="ent-fila__texto"><strong>${esc(x.nombre)}</strong><small>${esc(sub)}</small></span></a></li>`;
    const hace = (iso) => {
      const m = Math.round((Date.now() - new Date(iso)) / 60000);
      return m < 60 ? `hace ${Math.max(1, m)} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`;
    };
    return `
      <button class="ent-wrapped" type="button" id="ent-wrapped" style="--c: var(--musica)">
        <span><small>TU WRAPPED</small><strong>${nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1)} en música</strong></span>
        <span class="ent-wrapped__ver">Ver</span>
      </button>
      <div class="ent-cifras">
        <div class="ent-cifra"><small>MINUTOS EN EL MES</small><strong style="color: var(--musica-tinta)">${mes.minutos.toLocaleString('es-CO')}</strong><span>${mes.veces} canción(es) contadas</span></div>
        <div class="ent-cifra"><small>TU ARTISTA DEL MES</small><strong class="mus-artista">${mes.artistasTop[0] ? esc(mes.artistasTop[0][0]) : '–'}</strong><span>${mes.artistasTop[0] ? `${mes.artistasTop[0][1]} veces` : 'Escucha y vuelve'}</span></div>
      </div>
      ${c.ahora ? `<section class="fin-tarjeta mus-ahora">
          ${c.ahora.portada ? `<img class="ent-portada" src="${esc(c.ahora.portada)}" alt="">` : ''}
          <span class="ent-fila__texto"><small class="etiqueta">${c.ahora.sonando ? 'SONANDO AHORA' : 'EN PAUSA'}</small><strong>${esc(c.ahora.nombre)}</strong><small>${esc(c.ahora.artista)}</small></span>
          ${c.ahora.sonando ? '<span class="mus-ondas" aria-hidden="true"><i></i><i></i><i></i></span>' : ''}
        </section>` : ''}
      <section class="fin-tarjeta ent-grupo">
        <div class="fin-tarjeta__cabeza"><span class="etiqueta">Tu top</span></div>
        <div class="mus-rangos" role="group" aria-label="Periodo del top">
          ${RANGOS.map(([id, n]) => `<button type="button" data-rango="${id}" aria-pressed="${id === rango}">${n}</button>`).join('')}
        </div>
        ${artistas.length ? `<p class="etiqueta mus-sub">Artistas</p><ul class="ent-lista">${artistas.slice(0, 5).map((a, i) => fila(a, i, a.generos.join(', ') || 'Artista')).join('')}</ul>` : ''}
        ${canciones.length ? `<p class="etiqueta mus-sub">Canciones</p><ul class="ent-lista">${canciones.slice(0, 5).map((t, i) => fila(t, i, t.artista)).join('')}</ul>` : ''}
        ${!artistas.length && !canciones.length ? '<p class="nota" style="margin: 0">Spotify aún no tiene un top para este periodo. Escucha un poco más y vuelve.</p>' : ''}
      </section>
      ${(c.recientes || []).length ? `<section class="fin-tarjeta ent-grupo">
          <div class="fin-tarjeta__cabeza"><span class="etiqueta">Escuchado hace poco</span></div>
          <ul class="ent-lista">${c.recientes.slice(0, 5).map((t) => fila(t, null, `${t.artista} · ${hace(t.cuando)}`)).join('')}</ul>
        </section>` : ''}
      <div class="opciones" style="grid-template-columns: 1fr">
        <button class="boton" type="button" id="mus-actualizar">Actualizar</button>
      </div>
      <p class="nota ent-fuente">Datos de música: Spotify. El Wrapped cuenta lo que escuchas desde que conectaste Spotify; abre Órbita seguido para que no se pierda nada (Spotify solo guarda tus últimas 50 canciones).</p>`;
  }

  function tarjetasMusica(periodo) {
    const S = Orbita.spotify;
    const r = S.resumen(periodo);
    const cuando = periodo === 'ano' ? `en ${new Date().getFullYear()}` : `en ${MESES[new Date().getMonth()]}`;
    if (!r.veces) return [{ arriba: `Tu música ${cuando}`, grande: '0', texto: 'Todavía no hay canciones contadas. Escucha en Spotify, abre Órbita y aquí sale tu Wrapped.' }];
    const s = [{ arriba: `Escuchaste ${cuando}`, grande: r.minutos.toLocaleString('es-CO'), texto: `minutos · ${r.veces} canciones` }];
    if (r.artistasTop[0]) s.push({ arriba: 'Tu artista #1', grande: '#1', texto: `${r.artistasTop[0][0]} · ${r.artistasTop[0][1]} veces` });
    if (r.artistasTop.length > 1) s.push({ arriba: 'Tus artistas top', grande: String(Math.min(5, r.artistasTop.length)), texto: r.artistasTop.slice(0, 5).map((a, i) => `${i + 1}. ${a[0]}`).join('   ') });
    if (r.cancionesTop[0]) s.push({ arriba: 'Tu canción #1', grande: '#1', texto: `${r.cancionesTop[0][0]} · ${r.cancionesTop[0][1]} veces` });
    if (r.cancionesTop.length > 1) s.push({ arriba: 'Tus canciones top', grande: String(Math.min(5, r.cancionesTop.length)), texto: r.cancionesTop.slice(0, 5).map((a, i) => `${i + 1}. ${a[0]}`).join('   ') });
    if (periodo === 'ano') {
      const top = r.porMes.indexOf(Math.max(...r.porMes));
      if (r.porMes[top]) s.push({ arriba: 'Tu mes con más música', grande: MESES[top].charAt(0).toUpperCase() + MESES[top].slice(1, 3), texto: `${MESES[top]} · ${r.porMes[top].toLocaleString('es-CO')} minutos`, barras: r.porMes });
    }
    return s;
  }

  function contenido(tabId, t) {
    const lista = todos(t.tipo);
    const mes = resumen(tabId, 'mes');
    const ano = resumen(tabId, 'ano');
    const nombreMes = MESES[new Date().getMonth()];
    let tile1, tile2, grupos;
    if (tabId === 'peliculas') {
      tile1 = ['VISTAS EN EL MES', mes.hechos.length, mes.minutos ? `${A.minutos(mes.minutos)} frente a la pantalla` : 'este mes'];
      grupos = [['Recientes', lista.filter((x) => x.estado === 'visto').sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))], ['Por ver', lista.filter((x) => x.estado === 'porVer')]];
    } else if (tabId === 'series') {
      tile1 = ['VIENDO AHORA', lista.filter((x) => x.estado === 'viendo').length, `${ano.hechos.length} terminada${ano.hechos.length === 1 ? '' : 's'} este año`];
      grupos = [['Viendo', lista.filter((x) => x.estado === 'viendo')], ['Terminadas', lista.filter((x) => x.estado === 'terminada').sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))], ['Pendientes', lista.filter((x) => x.estado === 'pendiente')]];
    } else {
      tile1 = [`LEÍDOS EN ${new Date().getFullYear()}`, ano.hechos.length, ano.paginas ? `${ano.paginas.toLocaleString('es-CO')} páginas` : 'este año'];
      grupos = [['Leyendo', lista.filter((x) => x.estado === 'leyendo')], ['Terminados', lista.filter((x) => x.estado === 'terminado').sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))], ['Quiero leer', lista.filter((x) => x.estado === 'quiero')]];
    }
    const base = tabId === 'libros' ? ano : mes;
    tile2 = ['TU PROMEDIO', base.promedio ? base.promedio.toFixed(1).replace('.', ',') : '–', base.promedio ? estrellas(Math.round(base.promedio)) : 'Califica con estrellas'];
    return `
      <button class="ent-wrapped" type="button" id="ent-wrapped" style="--c: ${t.color}">
        <span><small>TU WRAPPED</small><strong>${tabId === 'libros' ? 'Tu año leyendo' : `${nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1)} en ${t.varias}`}</strong></span>
        <span class="ent-wrapped__ver">Ver</span>
      </button>
      <div class="ent-cifras">
        <div class="ent-cifra"><small>${tile1[0]}</small><strong style="color: ${t.tinta}">${tile1[1]}</strong><span>${tile1[2]}</span></div>
        <div class="ent-cifra"><small>${tile2[0]}</small><strong>${tile2[1]}</strong><span>${tile2[2]}</span></div>
      </div>
      <button class="boton boton--principal" type="button" id="ent-agregar">+ Agregar ${t.una}</button>
      ${grupos.map(([titulo, items]) => items.length ? `
        <section class="fin-tarjeta ent-grupo">
          <div class="fin-tarjeta__cabeza"><span class="etiqueta">${titulo} · ${items.length}</span>
            ${items.length > 4 ? `<button class="boton boton--pastilla" type="button" data-ver-todo="${esc(titulo)}">Ver todo</button>` : ''}</div>
          <ul class="ent-lista">${items.slice(0, 4).map(fila).join('')}</ul>
        </section>` : '').join('')}
      ${!lista.length ? `<p class="nota" style="text-align: center">Aún no tienes ${t.varias}. Toca "+ Agregar" y busca por el nombre.</p>` : ''}
      <p class="nota ent-fuente">${tabId === 'libros' ? 'Datos de libros: Google Books y Open Library.' : 'Datos de películas y series: TMDB. Esta app usa TMDB, pero no está avalada ni certificada por TMDB.'}</p>`;
  }

  function fila(x) {
    let sub = (x.generos || []).slice(0, 2).join(', ') || (x.anio || '');
    if (x.tipo === 'serie' && x.estado === 'viendo' && (x.temporada || x.capitulo)) sub = `T${x.temporada || 1} · Capítulo ${x.capitulo || 1}`;
    if (x.tipo === 'libro') sub = x.estado === 'leyendo' && x.paginas ? `Página ${x.paginaActual || 0} de ${x.paginas}` : (x.autor || sub);
    const avance = x.tipo === 'libro' && x.estado === 'leyendo' && x.paginas ? Math.round(Math.min(1, (x.paginaActual || 0) / x.paginas) * 100) : null;
    const t = TABS[tabDe(x.tipo)];
    const rapido = x.estado === 'viendo' ? '+1 cap.' : x.estado === 'leyendo' ? 'Página' : x.estado === 'porVer' ? 'Ya la vi' : (x.estado === 'pendiente' || x.estado === 'quiero') ? 'Empecé' : '';
    return `<li class="ent-item"><button type="button" class="ent-fila" data-item="${x.id}">
      ${portada(x)}
      <span class="ent-fila__texto"><strong>${esc(x.titulo)}</strong><small>${esc(String(sub))}</small>
        ${avance !== null ? `<span class="b__avance" aria-hidden="true"><span style="width: ${avance}%; background: var(--libros-tinta)"></span></span>` : ''}</span>
      ${x.estrellas && x.estado === t.hecho ? estrellas(x.estrellas, 12) : ''}
    </button>${rapido ? `<button type="button" class="boton boton--pastilla ent-rapido" data-rapido="${x.id}" aria-label="${rapido}: ${esc(x.titulo)}">${rapido}</button>` : ''}</li>`;
  }

  function pintar() {
    const zona = document.getElementById('zona-ent');
    if (!zona) return;
    zona.innerHTML = arriba();
    conectar(zona);
  }

  function conectar(zona) {
    zona.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
      estado.tab = b.dataset.tab;
      Orbita.datos.guardar('ent-tab', estado.tab);
      pintar();
    }));
    const agregar = zona.querySelector('#ent-agregar');
    if (agregar) agregar.addEventListener('click', () => buscar(estado.tab));
    const w = zona.querySelector('#ent-wrapped');
    if (w) w.addEventListener('click', () => wrapped(estado.tab, estado.tab === 'libros' ? 'ano' : 'mes'));
    const mc = zona.querySelector('#mus-conectar');
    if (mc) mc.addEventListener('click', () => { mc.disabled = true; Orbita.spotify.conectar(); });
    const ma = zona.querySelector('#mus-actualizar');
    if (ma) ma.addEventListener('click', async () => {
      ma.disabled = true; ma.textContent = 'Actualizando…';
      const r = await Orbita.spotify.actualizar();
      Orbita.app.avisar(r.ok ? 'Música actualizada' : 'No se pudo actualizar. Revisa tu internet.');
    });
    zona.querySelectorAll('[data-rango]').forEach((b) => b.addEventListener('click', () => { estado.rango = b.dataset.rango; pintar(); }));
    zona.querySelectorAll('[data-item]').forEach((b) => b.addEventListener('click', () => detalle(b.dataset.item)));
    zona.querySelectorAll('[data-rapido]').forEach((b) => b.addEventListener('click', () => rapido(b.dataset.rapido)));
    zona.querySelectorAll('[data-ver-todo]').forEach((b) => b.addEventListener('click', () => verTodo(estado.tab, b.dataset.verTodo)));
  }

  /* ---------- Buscar y agregar ---------- */

  async function buscarEn(tabId, texto) {
    const q = encodeURIComponent(texto);
    if (tabId === 'libros') {
      // Primero ediciones en español, después las demás (sin repetir)
      const unir = (...listas) => {
        const vistos = new Set();
        return listas.flat().filter((x) => {
          const k = (x.titulo + '|' + x.autor).toLowerCase();
          if (vistos.has(k)) return false;
          vistos.add(k);
          return true;
        }).slice(0, 15);
      };
      // 1) Google Books (con la clave del proyecto)
      const google = async (extra) => {
        try {
          const url = `https://www.googleapis.com/books/v1/volumes?q=${q}&maxResults=12&printType=books${extra}`;
          // Con la clave del proyecto; si Google la rechaza, se intenta sin clave
          let r = await fetch(url + '&key=' + CLAVE_GOOGLE);
          if (!r.ok) r = await fetch(url);
          if (!r.ok) return [];
          const d = await r.json();
          return (d.items || []).map((v) => {
            const i = v.volumeInfo || {};
            return { fuente: 'gb', fuenteId: v.id, titulo: i.title || 'Sin título', autor: (i.authors || [])[0] || '', anio: (i.publishedDate || '').slice(0, 4),
              paginas: i.pageCount || 0, generos: (i.categories || []).slice(0, 2), portada: ((i.imageLinks || {}).thumbnail || '').replace(/^http:/, 'https:'), idioma: i.language };
          });
        } catch { return []; }
      };
      const [es, todo] = await Promise.all([google('&langRestrict=es'), google('')]);
      const deGoogle = unir(es, todo.filter((x) => x.idioma === 'es'), todo);
      if (deGoogle.length) return deGoogle;
      // 2) Si Google no responde: Open Library, también en español primero
      const ol = async (extra) => {
        try {
          // "editions" trae la edición que mejor coincide en español (título y portada en español)
          const r = await fetch(`https://openlibrary.org/search.json?q=${q}${extra}&limit=12&fields=key,title,author_name,number_of_pages_median,cover_i,first_publish_year,editions,editions.key,editions.title,editions.language,editions.cover_i,editions.number_of_pages`);
          if (!r.ok) return [];
          const d = await r.json();
          return (d.docs || []).map((b) => {
            const ed = ((b.editions || {}).docs || [])[0] || {};
            const enEspanol = (ed.language || []).includes('spa');
            const titulo = enEspanol && ed.title ? ed.title : b.title;
            const cover = (enEspanol && ed.cover_i) || b.cover_i;
            return {
              fuente: 'ol', fuenteId: b.key, titulo: titulo || 'Sin título', autor: (b.author_name || [])[0] || '',
              anio: b.first_publish_year ? String(b.first_publish_year) : '', paginas: (enEspanol && ed.number_of_pages) || b.number_of_pages_median || 0, generos: [],
              portada: cover ? `https://covers.openlibrary.org/b/id/${cover}-M.jpg` : '', idioma: enEspanol ? 'es' : ''
            };
          });
        } catch { return []; }
      };
      const [olEs, olTodo] = await Promise.all([ol('&language=spa&lang=es'), ol('&lang=es')]);
      const deOl = unir(olEs, olTodo.filter((x) => x.idioma === 'es'), olTodo);
      if (!deOl.length && !navigator.onLine) throw new Error('libros');
      return deOl;
    }
    const tipo = tabId === 'series' ? 'tv' : 'movie';
    const r = await fetch(`${TMDB}/search/${tipo}?api_key=${TMDB_CLAVE}&language=es-CO&include_adult=false&query=${q}`);
    if (!r.ok) throw new Error('tmdb');
    const d = await r.json();
    return (d.results || []).slice(0, 12).map((m) => ({
      fuente: 'tmdb', fuenteId: m.id, titulo: m.title || m.name || 'Sin título',
      anio: (m.release_date || m.first_air_date || '').slice(0, 4),
      portada: m.poster_path ? 'https://image.tmdb.org/t/p/w185' + m.poster_path : ''
    }));
  }

  // Géneros, duración y temporadas (solo al elegir uno)
  async function completar(tabId, x) {
    if (x.fuente !== 'tmdb') return x;
    try {
      const tipo = tabId === 'series' ? 'tv' : 'movie';
      const r = await fetch(`${TMDB}/${tipo}/${x.fuenteId}?api_key=${TMDB_CLAVE}&language=es-CO`);
      if (!r.ok) return x;
      const d = await r.json();
      return Object.assign({}, x, {
        generos: (d.genres || []).map((g) => g.name).slice(0, 3),
        duracion: d.runtime || 0,
        temporadas: d.number_of_seasons || 0
      });
    } catch { return x; }
  }

  function buscar(tabId) {
    const t = TABS[tabId];
    Orbita.app.abrirHoja(`Agregar ${t.una}`, () => `
      <form class="ent-buscar" role="search">
        <label class="campo"><span class="campo__texto">Buscar por nombre</span>
          <input class="entrada" name="q" autocomplete="off" maxlength="80" placeholder="${tabId === 'libros' ? 'Cien años de soledad' : tabId === 'series' ? 'Dark' : 'Interestelar'}"></label>
        <button class="boton boton--principal" type="submit">Buscar</button>
      </form>
      <p class="nota" id="ent-estado" role="status" style="margin: 0"></p>
      <ul class="ent-lista" id="ent-resultados"></ul>
      <button class="boton" type="button" id="ent-manual">Agregar sin buscar</button>`,
    (hoja) => {
      const form = hoja.querySelector('form');
      const estadoTxt = hoja.querySelector('#ent-estado');
      const caja = hoja.querySelector('#ent-resultados');
      let resultados = [];
      setTimeout(() => form.q.focus(), 60);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const q = form.q.value.trim();
        if (!q) return;
        estadoTxt.textContent = 'Buscando…';
        caja.innerHTML = '';
        try {
          resultados = await buscarEn(tabId, q);
          estadoTxt.textContent = resultados.length ? 'Toca el que es:' : 'No encontré nada. Prueba con otro nombre o agrégalo sin buscar.';
          caja.innerHTML = resultados.map((x, i) => `<li><button type="button" class="ent-fila" data-r="${i}">${portada(x)}
            <span class="ent-fila__texto"><strong>${esc(x.titulo)}</strong><small>${esc([x.autor, x.anio].filter(Boolean).join(' · '))}</small></span></button></li>`).join('');
          caja.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', async () => {
            const r = resultados[Number(b.dataset.r)];
            const ya = todos(t.tipo).find((x) => (x.fuenteId && x.fuenteId === r.fuenteId) || x.titulo.toLowerCase() === r.titulo.toLowerCase());
            if (ya) {
              const donde = (t.estados.find(([id]) => id === ya.estado) || ['', ''])[1];
              estadoTxt.innerHTML = `Ya la tienes en <strong>${esc(donde)}</strong>. <button type="button" class="boton boton--pastilla" id="ent-abrir-ya">Abrir</button>`;
              hoja.querySelector('#ent-abrir-ya').addEventListener('click', () => detalle(ya.id));
              return;
            }
            b.disabled = true;
            enQueVas(tabId, await completar(tabId, r));
          }));
        } catch {
          estadoTxt.textContent = navigator.onLine ? 'No se pudo buscar ahora. Intenta de nuevo o agrégalo sin buscar.' : 'Sin internet. Puedes agregarlo sin buscar.';
        }
      });
      hoja.querySelector('#ent-manual').addEventListener('click', () => {
        const titulo = form.q.value.trim();
        if (!titulo) { estadoTxt.textContent = 'Escribe el nombre arriba y vuelve a tocar "Agregar sin buscar".'; form.q.focus(); return; }
        enQueVas(tabId, { titulo: titulo.slice(0, 120) });
      });
    });
  }

  // Paso 2: tarjetas grandes "¿En qué vas?"
  function enQueVas(tabId, base) {
    const t = TABS[tabId];
    const orden = [t.curso, t.hecho, t.espera].filter(Boolean);
    Orbita.app.abrirHoja(esc(base.titulo), () => `
      <div class="ent-ficha">${portada(base, 'ent-portada ent-portada--grande')}
        <p class="nota" style="margin: 0">${esc([base.autor, base.anio, (base.generos || []).join(', ')].filter(Boolean).join(' · '))}</p></div>
      <span class="etiqueta">¿En qué vas?</span>
      <div class="ent-pasos">${orden.map((id) => {
        const n = t.estados.find(([e]) => e === id)[1];
        return `<button type="button" class="ent-paso" data-paso="${id}" style="--c: ${t.color}">
          <span class="ent-paso__icono">${Orbita.icono(TARJETA[id][0], 22)}</span>
          <span><strong>${n}</strong><small>${TARJETA[id][1]}</small></span></button>`;
      }).join('')}</div>`,
    (hoja) => hoja.querySelectorAll('[data-paso]').forEach((b) => b.addEventListener('click', () => {
      const e = b.dataset.paso;
      if (e === t.espera) { Orbita.app.cerrarHoja(); guardar(tabId, Object.assign({}, base, { estado: e })); return; }
      editar(tabId, base, null, e);
    })));
  }

  // Guarda algo nuevo con lo mínimo (para "Por ver", "Pendiente", "Quiero leer")
  function guardar(tabId, x) {
    const t = TABS[tabId];
    A.agregar('entretenimiento', {
      tipo: t.tipo, titulo: x.titulo, estado: x.estado, estrellas: 0, nota: '',
      fuente: x.fuente || 'manual', fuenteId: x.fuenteId || null, portada: x.portada || '', anio: x.anio || '',
      generos: x.generos || [], autor: x.autor || '', duracion: x.duracion || 0, temporadas: x.temporadas || 0,
      paginas: x.paginas || 0, fecha: '', agregado: A.fecha()
    });
    Orbita.app.avisar(`${x.titulo} quedó en ${t.estados.find(([e]) => e === x.estado)[1]}`);
  }

  // Botones rápidos de la lista
  function rapido(id) {
    const x = A.todos('entretenimiento').find((i) => i.id === id);
    if (!x) return;
    const tabId = tabDe(x.tipo);
    const t = TABS[tabId];
    if (x.estado === 'viendo') {
      const cap = (x.capitulo || 0) + 1;
      A.actualizar('entretenimiento', id, { capitulo: cap, temporada: x.temporada || 1 });
      Orbita.app.avisar(`${x.titulo}: T${x.temporada || 1} · Capítulo ${cap}`, { texto: '¿La terminaste?', alTocar: () => editar(tabId, {}, A.todos('entretenimiento').find((i) => i.id === id), 'terminada') });
    } else if (x.estado === 'leyendo') {
      editar(tabId, {}, x, 'leyendo');
    } else if (x.estado === 'porVer') {
      editar(tabId, {}, x, 'visto'); // directo a puntuar
    } else {
      editar(tabId, {}, x, t.curso); // Empecé
    }
  }

  // Ficha: estado, y según el estado, estrellas (terminado) o progreso (viendo o leyendo)
  function editar(tabId, base, existente, estadoInicial) {
    const t = TABS[tabId];
    const x = Object.assign({ estrellas: 0, estado: t.estados[0][0] }, base, existente || {});
    if (estadoInicial) x.estado = estadoInicial;
    let nota = x.estrellas || 0;
    let elegido = x.estado;
    const textoNota = ['Sin calificar', 'No me gustó', 'Regular', 'Estuvo bien', 'Me gustó mucho', '¡Me encantó!'];
    Orbita.app.abrirHoja(existente ? esc(x.titulo) : `Agregar ${t.una}`, () => `
      <form class="formulario" novalidate>
        <div class="ent-ficha">${portada(x, 'ent-portada ent-portada--grande')}
          <div>${existente ? '' : `<label class="campo"><span class="campo__texto">Nombre</span><input class="entrada" name="titulo" maxlength="120" value="${esc(x.titulo || '')}"></label>`}
            <p class="nota" style="margin: 4px 0 0">${esc([x.autor, x.anio, (x.generos || []).join(', '), x.duracion ? A.minutos(x.duracion) : '', x.temporadas ? x.temporadas + ' temporada(s)' : '', x.paginas ? x.paginas + ' páginas' : ''].filter(Boolean).join(' · '))}</p></div>
        </div>
        <fieldset class="campo"><legend class="campo__texto">Estado</legend>
          <div class="opciones" style="grid-template-columns: repeat(${t.estados.length}, minmax(0, 1fr))">
            ${t.estados.map(([id, n]) => `<button class="opcion" type="button" data-estado="${id}" aria-pressed="${id === elegido}" style="min-height: 44px">${n}</button>`).join('')}
          </div></fieldset>
        <fieldset class="campo ent-calificar" data-sec="puntuar"><legend class="campo__texto">¿Cómo ${t.una.endsWith('a') ? 'la' : 'lo'} calificas?</legend>
          <div class="ent-estrellas-botones">${[1, 2, 3, 4, 5].map((i) => `<button type="button" data-estrella="${i}" aria-label="${i} estrella${i > 1 ? 's' : ''}" aria-pressed="${i <= nota}">${Orbita.icono('estrella', 34)}</button>`).join('')}</div>
          <span class="nota" id="ent-nota-texto">${nota ? nota + ' de 5 · ' : ''}${textoNota[nota]}</span>
        </fieldset>
        ${tabId === 'series' ? `<div class="horario__horas" data-sec="progreso">
          <label class="campo"><span class="campo__texto">Temporada</span><input class="entrada" name="temporada" inputmode="numeric" maxlength="3" value="${x.temporada || ''}" placeholder="1"></label>
          <label class="campo"><span class="campo__texto">Capítulo</span><input class="entrada" name="capitulo" inputmode="numeric" maxlength="4" value="${x.capitulo || ''}" placeholder="1"></label></div>` : ''}
        ${tabId === 'libros' ? `<div class="horario__horas" data-sec="progreso">
          <label class="campo"><span class="campo__texto">Voy en la página</span><input class="entrada" name="paginaActual" inputmode="numeric" maxlength="5" value="${x.paginaActual || ''}" placeholder="0"></label>
          <label class="campo"><span class="campo__texto">Páginas en total</span><input class="entrada" name="paginas" inputmode="numeric" maxlength="5" value="${x.paginas || ''}" placeholder="300"></label></div>` : ''}
        <label class="campo" data-sec="puntuar"><span class="campo__texto">Nota (opcional)</span><input class="entrada" name="nota" maxlength="140" value="${esc(x.nota || '')}" placeholder="Lo que más te gustó…"></label>
        <p class="formulario__error" role="alert" hidden></p>
        <button class="boton boton--principal" type="submit">Guardar</button>
        ${existente ? '<button class="boton boton--peligro" type="button" data-quitar>Quitar</button>' : ''}
      </form>`,
    (hoja) => {
      const form = hoja.querySelector('form');
      const pintarEstrellas = () => {
        form.querySelectorAll('[data-estrella]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.estrella) <= nota));
        form.querySelector('#ent-nota-texto').textContent = (nota ? nota + ' de 5 · ' : '') + textoNota[nota];
      };
      form.querySelectorAll('[data-estrella]').forEach((b) => b.addEventListener('click', () => {
        const n = Number(b.dataset.estrella);
        nota = nota === n ? 0 : n; // tocar la misma la quita
        pintarEstrellas();
      }));
      // Solo se puntúa lo terminado; el progreso solo mientras lo ves o lees
      const mostrar = () => {
        form.querySelectorAll('[data-sec="puntuar"]').forEach((el) => { el.hidden = elegido !== t.hecho; });
        form.querySelectorAll('[data-sec="progreso"]').forEach((el) => { el.hidden = elegido !== t.curso; });
      };
      form.querySelectorAll('[data-estado]').forEach((b) => b.addEventListener('click', () => {
        elegido = b.dataset.estado;
        form.querySelectorAll('[data-estado]').forEach((o) => o.setAttribute('aria-pressed', o === b));
        mostrar();
      }));
      mostrar();
      const quitar = form.querySelector('[data-quitar]');
      if (quitar) quitar.addEventListener('click', () => {
        const antes = A.todos('entretenimiento');
        Orbita.app.cerrarHoja();
        A.quitar('entretenimiento', existente.id);
        Orbita.app.avisar('Quitado', { texto: 'Deshacer', alTocar: () => A.guardarTodos('entretenimiento', antes) });
      });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const titulo = existente ? x.titulo : form.titulo.value.trim().slice(0, 120);
        const error = form.querySelector('.formulario__error');
        if (!titulo) { error.textContent = 'Escribe el nombre.'; error.hidden = false; return; }
        const num = (k) => { const v = form[k] ? parseInt(form[k].value.replace(/\D/g, ''), 10) : NaN; return Number.isFinite(v) ? v : undefined; };
        const datos = {
          tipo: t.tipo, titulo, estado: elegido, estrellas: elegido === t.hecho ? nota : 0, nota: elegido === t.hecho ? form.nota.value.trim().slice(0, 140) : (x.nota || ''),
          fuente: x.fuente || 'manual', fuenteId: x.fuenteId || null, portada: x.portada || '', anio: x.anio || '',
          generos: x.generos || [], autor: x.autor || '', duracion: x.duracion || 0, temporadas: x.temporadas || 0,
          temporada: num('temporada'), capitulo: num('capitulo'),
          paginas: num('paginas') !== undefined ? num('paginas') : (x.paginas || 0), paginaActual: num('paginaActual'),
          // La fecha cuenta para el Wrapped: cuando lo terminas (o lo agregas ya terminado)
          fecha: elegido === t.hecho ? (existente && existente.estado === t.hecho && existente.fecha ? existente.fecha : A.fecha()) : (x.fecha || ''),
          agregado: x.agregado || A.fecha()
        };
        if (tabId === 'libros' && elegido === 'terminado' && datos.paginas) datos.paginaActual = datos.paginas;
        Orbita.app.cerrarHoja();
        if (existente) A.actualizar('entretenimiento', existente.id, datos);
        else A.agregar('entretenimiento', datos);
        Orbita.app.avisar(existente ? 'Guardado' : `${titulo} agregado`);
      });
    });
  }

  function detalle(id) {
    const x = A.todos('entretenimiento').find((i) => i.id === id);
    if (!x) return;
    editar(tabDe(x.tipo), {}, x);
  }

  // Lista completa de un grupo, ordenada por fecha o por estrellas
  function verTodo(tabId, grupo) {
    const t = TABS[tabId];
    let orden = 'fecha', minimo = 0;
    const base = () => {
      const lista = todos(t.tipo).filter((x) => {
        const g = { Recientes: 'visto', 'Por ver': 'porVer', Viendo: 'viendo', Terminadas: 'terminada', Pendientes: 'pendiente', Leyendo: 'leyendo', Terminados: 'terminado', 'Quiero leer': 'quiero' }[grupo];
        return x.estado === g && (x.estrellas || 0) >= minimo;
      });
      return lista.sort((a, b) => orden === 'estrellas' ? (b.estrellas || 0) - (a.estrellas || 0) : (b.fecha || b.agregado || '').localeCompare(a.fecha || a.agregado || ''));
    };
    Orbita.app.abrirHoja(`${grupo}`, () => `
      <div class="chips chips--fila">
        <button class="chip" type="button" data-orden="fecha" aria-pressed="true">Recientes</button>
        <button class="chip" type="button" data-orden="estrellas" aria-pressed="false">Mejor calificadas</button>
        <button class="chip" type="button" data-min="5" aria-pressed="false">Solo 5 estrellas</button>
        <button class="chip" type="button" data-min="4" aria-pressed="false">4 o más</button>
      </div>
      <ul class="ent-lista" id="ent-todo"></ul>`,
    (hoja) => {
      const caja = hoja.querySelector('#ent-todo');
      const dibujar = () => {
        const l = base();
        caja.innerHTML = l.length ? l.map(fila).join('') : '<li class="nota">Nada con ese filtro.</li>';
        caja.querySelectorAll('[data-item]').forEach((b) => b.addEventListener('click', () => detalle(b.dataset.item)));
        caja.querySelectorAll('[data-rapido]').forEach((b) => b.addEventListener('click', () => rapido(b.dataset.rapido)));
      };
      hoja.querySelectorAll('[data-orden]').forEach((b) => b.addEventListener('click', () => {
        orden = b.dataset.orden;
        hoja.querySelectorAll('[data-orden]').forEach((o) => o.setAttribute('aria-pressed', o === b));
        dibujar();
      }));
      hoja.querySelectorAll('[data-min]').forEach((b) => b.addEventListener('click', () => {
        const n = Number(b.dataset.min);
        minimo = minimo === n ? 0 : n;
        hoja.querySelectorAll('[data-min]').forEach((o) => o.setAttribute('aria-pressed', Number(o.dataset.min) === minimo));
        dibujar();
      }));
      dibujar();
    });
  }

  /* ---------- Wrapped: tarjetas a pantalla completa que pasas tocando ---------- */

  function tarjetasWrapped(tabId, periodo) {
    const t = TABS[tabId];
    const r = resumen(tabId, periodo);
    const cuando = periodo === 'ano' ? `en ${new Date().getFullYear()}` : `en ${MESES[new Date().getMonth()]}`;
    if (!r.hechos.length) return [{ arriba: `Tus ${t.varias} ${cuando}`, grande: '0', texto: `Todavía no hay ${t.varias} ${t.hecho === 'visto' ? 'vistas' : 'terminad' + (t.una.endsWith('a') ? 'as' : 'os')} ${cuando}. Anótalas y aquí sale tu Wrapped.` }];
    const s = [];
    if (tabId === 'libros') s.push({ arriba: `Leíste ${cuando}`, grande: String(r.hechos.length), texto: `${r.hechos.length === 1 ? 'libro' : 'libros'}${r.paginas ? `, ${r.paginas.toLocaleString('es-CO')} páginas` : ''}` });
    else if (tabId === 'series') s.push({ arriba: `Terminaste ${cuando}`, grande: String(r.hechos.length), texto: r.hechos.length === 1 ? 'serie completa' : 'series completas' });
    else s.push({ arriba: `Viste ${cuando}`, grande: String(r.hechos.length), texto: `${r.hechos.length === 1 ? 'película' : 'películas'}${r.minutos ? `, ${A.minutos(r.minutos)} en total` : ''}` });
    if (tabId === 'libros' && r.autor) s.push({ arriba: 'Tu autor favorito', grande: '#1', texto: r.autor });
    else if (r.genero) s.push({ arriba: 'Tu género favorito', grande: '#1', texto: r.genero });
    if (r.mejor) s.push({ arriba: `Tu mejor calificad${t.una.endsWith('a') ? 'a' : 'o'}`, grande: `${r.mejor.estrellas}`, texto: r.mejor.titulo, estrellas: r.mejor.estrellas, portada: r.mejor });
    if (r.promedio) s.push({ arriba: 'Tu promedio', grande: r.promedio.toFixed(1).replace('.', ','), texto: `de 5 estrellas · ${r.gustaron} te gustaron mucho${periodo === 'ano' && r.mesTop ? ` · tu mes top: ${r.mesTop}` : ''}`, estrellas: Math.round(r.promedio) });
    return s;
  }

  function wrapped(tabId, periodo) {
    const t = TABS[tabId];
    document.getElementById('ent-wrap')?.remove();
    let i = 0;
    const hacer = (p) => tabId === 'musica' ? tarjetasMusica(p) : tarjetasWrapped(tabId, p);
    let tarjetas = hacer(periodo);
    const capa = document.createElement('div');
    capa.id = 'ent-wrap';
    capa.className = 'ent-wrap';
    capa.style.setProperty('--c', t.color);
    capa.setAttribute('role', 'dialog');
    capa.setAttribute('aria-modal', 'true');
    capa.setAttribute('aria-label', `Wrapped de ${t.varias}`);
    const pintarW = () => {
      const c = tarjetas[i];
      capa.innerHTML = `
        <div class="ent-wrap__barras">${tarjetas.map((_, k) => `<span class="${k <= i ? 'on' : ''}"></span>`).join('')}</div>
        <div class="ent-wrap__cabeza"><strong>TUS ${t.varias.toUpperCase()}</strong>
          <button type="button" class="ent-wrap__cerrar" aria-label="Cerrar Wrapped">${Orbita.icono('x', 20)}</button></div>
        <button type="button" class="ent-wrap__tarjeta" aria-label="Siguiente tarjeta">
          <span class="ent-wrap__arriba">${esc(c.arriba)}</span>
          ${c.portada ? portada(c.portada, 'ent-portada ent-portada--grande') : ''}
          <span class="ent-wrap__grande">${esc(c.grande)}</span>
          <span class="ent-wrap__texto">${esc(c.texto)}</span>
          ${c.barras ? `<span class="mus-barras" aria-hidden="true">${c.barras.map((m) => `<i style="height: ${Math.max(4, Math.round(m / Math.max(...c.barras) * 100))}%"></i>`).join('')}</span>` : ''}
          ${c.estrellas ? estrellas(c.estrellas, 26) : ''}
        </button>
        <span class="ent-wrap__pista">${tarjetas.length > 1 ? 'Toca para seguir' : ''}</span>
        <div class="ent-wrap__periodo">
          <button type="button" data-p="mes" aria-pressed="${periodo === 'mes'}">Mes</button>
          <button type="button" data-p="ano" aria-pressed="${periodo === 'ano'}">Año</button>
        </div>`;
      capa.querySelector('.ent-wrap__cerrar').addEventListener('click', cerrar);
      capa.querySelector('.ent-wrap__tarjeta').addEventListener('click', () => { i = (i + 1) % tarjetas.length; pintarW(); });
      capa.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => { periodo = b.dataset.p; tarjetas = hacer(periodo); i = 0; pintarW(); }));
    };
    const cerrar = () => { capa.remove(); document.removeEventListener('keydown', tecla); };
    const tecla = (e) => { if (e.key === 'Escape') cerrar(); };
    document.addEventListener('keydown', tecla);
    document.body.appendChild(capa);
    pintarW();
    capa.querySelector('.ent-wrap__tarjeta').focus();
  }

  window.addEventListener('orbita:cambio', (e) => {
    const c = e.detail && e.detail.coleccion;
    if (['entretenimiento', 'musica', 'nube', 'todo'].includes(c) && Orbita.app.actual === 'musica' && !document.getElementById('fondo-hoja')) pintar();
  });

  // La sección se llama "musica" por dentro (así no cambia nada de lo guardado)
  Orbita.secciones.musica = {
    nombre: 'Entreten.',
    titulo: 'Entretenimiento',
    color: 'musica',
    dibujar() { return '<div id="zona-ent" class="ent"></div>'; },
    montar() { pintar(); if (estado.tab === 'musica' && Orbita.spotify) Orbita.spotify.alAbrir(); }
  };
})();
