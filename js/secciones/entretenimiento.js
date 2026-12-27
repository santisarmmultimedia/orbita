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
    viendo: ['ojo', 'Tacha las temporadas que veas'], leyendo: ['libro', 'Anota en qué página vas'],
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
    return periodo === 'ano' ? fecha.slice(0, 4) === String(Orbita.wrapped.ano()) : fecha.slice(0, 7) === (periodo === 'pasado' ? Orbita.wrapped.mes('pasado').clave : hoy.slice(0, 7));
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
      ${Orbita.wrapped.temporada() ? `<button class="ent-ano" type="button" id="ent-general">
          <small>WRAPPED GENERAL · YA ESTÁ LISTO</small>
          <strong>Tu ${Orbita.wrapped.ano()} en Órbita</strong>
          <span>Música, películas, series y libros en un solo Wrapped</span>
        </button>` : ''}
      ${estado.tab === 'musica' ? musica() : contenido(estado.tab, t)}`;
  }

  /* ---------- Música (Spotify) ---------- */

  const RANGOS = [['short_term', '4 semanas'], ['medium_term', '6 meses'], ['long_term', 'Todo']];

  // En temporada (15 dic – 31 ene): botón del Wrapped del año de cada pestaña
  function botonAno(tabId) {
    return botonPasado(tabId) + botonAnoSolo(tabId);
  }
  // Primeros 7 días del mes: todavía puedes ver el Wrapped del mes que acabó
  function botonPasado(tabId) {
    if (!Orbita.wrapped.verPasado()) return '';
    const t = TABS[tabId];
    return `<button class="ent-wrapped ent-wrapped--ano" type="button" id="ent-wrapped-pasado" style="--c: ${t.color}">
        <span><small>EL MES QUE ACABÓ</small><strong>${Mayus(mesNombre('pasado'))} en ${tabId === 'musica' ? 'música' : t.varias}</strong></span>
        <span class="ent-wrapped__ver">Ver</span>
      </button>`;
  }
  function botonAnoSolo(tabId) {
    if (!Orbita.wrapped.temporada()) return '';
    const t = TABS[tabId];
    return `<button class="ent-wrapped ent-wrapped--ano" type="button" id="ent-wrapped-ano" style="--c: ${t.color}">
        <span><small>YA SALIÓ · TU WRAPPED DEL AÑO</small><strong>Tu ${Orbita.wrapped.ano()} en ${tabId === 'musica' ? 'música' : t.varias}</strong></span>
        <span class="ent-wrapped__ver">Ver</span>
      </button>`;
  }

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
        <span><small>TU WRAPPED DEL MES</small><strong>${nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1)} en música</strong></span>
        <span class="ent-wrapped__ver">Ver</span>
      </button>
      ${botonAno('musica')}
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
        <span><small>TU WRAPPED DEL MES</small><strong>${nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1)} en ${t.varias}</strong></span>
        <span class="ent-wrapped__ver">Ver</span>
      </button>
      ${botonAno(tabId)}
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

  /* ---------- Temporadas vistas (series) ---------- */
  // Las que ya tachaste. Las series viejas (con "voy en la T3") tachan solas las anteriores.
  function vistasDe(x) {
    if (Array.isArray(x.vistas)) return x.vistas.slice().sort((a, b) => a - b);
    return x.temporada > 1 ? Array.from({ length: x.temporada - 1 }, (_, i) => i + 1) : [];
  }
  function totalDe(x, vistas) { return Math.max(x.temporadas || 0, ...(vistas || vistasDe(x)), 0); }
  function siguiente(x) {
    const v = vistasDe(x), total = totalDe(x, v);
    for (let k = 1; k <= Math.max(total, 1); k++) if (!v.includes(k)) return k;
    return total + 1;
  }

  function fila(x) {
    let sub = (x.generos || []).slice(0, 2).join(', ') || (x.anio || '');
    let avanceSerie = null;
    if (x.tipo === 'serie' && x.estado === 'viendo') {
      const v = vistasDe(x), total = totalDe(x, v);
      sub = total ? `${v.length} de ${total} temporadas · vas en la T${siguiente(x)}` : `Vas en la T${siguiente(x)}`;
      if (total) avanceSerie = Math.round(v.length / total * 100);
    }
    if (x.tipo === 'libro') sub = x.estado === 'leyendo' && x.paginas ? `Página ${x.paginaActual || 0} de ${x.paginas}` : (x.autor || sub);
    // Terminado: cuánto te tomó, o si ya lo habías leído/visto antes
    const tomo = diasQueTomo(x);
    if (x.antes) sub = [sub, 'de antes'].filter(Boolean).join(' · ');
    else if (tomo) sub = [sub, textoDias(tomo)].filter(Boolean).join(' · ');
    const avance = x.tipo === 'libro' && x.estado === 'leyendo' && x.paginas ? Math.round(Math.min(1, (x.paginaActual || 0) / x.paginas) * 100) : null;
    const t = TABS[tabDe(x.tipo)];
    const rapido = x.estado === 'viendo' ? `Terminé T${siguiente(x)}` : x.estado === 'leyendo' ? 'Página' : x.estado === 'porVer' ? 'Ya la vi' : (x.estado === 'pendiente' || x.estado === 'quiero') ? 'Empecé' : '';
    return `<li class="ent-item"><button type="button" class="ent-fila" data-item="${x.id}">
      ${portada(x)}
      <span class="ent-fila__texto"><strong>${esc(x.titulo)}</strong><small>${esc(String(sub))}</small>
        ${avance !== null ? `<span class="b__avance" aria-hidden="true"><span style="width: ${avance}%; background: var(--libros-tinta)"></span></span>` : ''}
        ${avanceSerie !== null ? `<span class="b__avance" aria-hidden="true"><span style="width: ${avanceSerie}%; background: var(--series-tinta)"></span></span>` : ''}</span>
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
    if (w) w.addEventListener('click', () => wrapped(estado.tab, 'mes'));
    const wp = zona.querySelector('#ent-wrapped-pasado');
    if (wp) wp.addEventListener('click', () => wrapped(estado.tab, 'pasado'));
    const wa = zona.querySelector('#ent-wrapped-ano');
    if (wa) wa.addEventListener('click', () => wrapped(estado.tab, 'ano'));
    const wg = zona.querySelector('#ent-general');
    if (wg) wg.addEventListener('click', () => wrapped('general'));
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
      }).join('')}
        <button type="button" class="ent-paso" data-paso="antes" style="--c: ${t.color}">
          <span class="ent-paso__icono">${Orbita.icono('reloj', 22)}</span>
          <span><strong>${textoAntes(tabId)}</strong><small>Sin fechas · no cuenta en el Wrapped</small></span></button></div>`,
    (hoja) => hoja.querySelectorAll('[data-paso]').forEach((b) => b.addEventListener('click', () => {
      const e = b.dataset.paso;
      if (e === t.espera) { Orbita.app.cerrarHoja(); guardar(tabId, Object.assign({}, base, { estado: e })); return; }
      if (e === 'antes') { editar(tabId, Object.assign({}, base, { antes: true }), null, t.hecho); return; }
      editar(tabId, base, null, e);
    })));
  }

  // "Ya lo había leído" / "Ya la había visto": terminado antes de usar Órbita (sin fechas, no va al Wrapped)
  function textoAntes(tabId) { return tabId === 'libros' ? 'Ya lo había leído' : 'Ya la había visto'; }

  // Días que tomó (contando el primero y el último). null si no hay fecha de inicio
  function diasQueTomo(x) {
    if (!x.inicio || !x.fecha || x.antes) return null;
    const d = A.diasEntre(x.inicio, x.fecha);
    return d >= 0 ? d + 1 : null;
  }
  const textoDias = (d) => (d === 1 ? 'en 1 día' : `en ${d} días`);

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
      const k = siguiente(x);
      const antes = { vistas: x.vistas, temporada: x.temporada };
      const vistas = vistasDe(x).concat(k).sort((a, b) => a - b);
      const total = totalDe(x, vistas);
      A.actualizar('entretenimiento', id, { vistas, temporada: k + 1 });
      if (total && vistas.length >= total) {
        // Era la última: a puntuar
        editar(tabId, {}, A.todos('entretenimiento').find((i) => i.id === id), 'terminada');
        Orbita.app.avisar(`¡Terminaste ${x.titulo}! Ponle estrellas`);
      } else {
        Orbita.app.avisar(`${x.titulo}: T${k} tachada · sigues con la T${k + 1}`, { texto: 'Deshacer', alTocar: () => A.actualizar('entretenimiento', id, antes) });
      }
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
    // Fechas: si ya lo estabas leyendo o viendo, se toma el día en que lo agregaste como inicio
    const fechaInicio = x.inicio || (existente && existente.estado === t.curso ? (existente.agregado || '') : A.fecha());
    const fechaFin = x.fecha || A.fecha();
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
        ${tabId === 'series' ? `<fieldset class="campo ent-temps" data-sec="progreso"><legend class="campo__texto">Temporadas que ya viste</legend>
          <div class="ent-temps__cabeza"><strong id="ent-temps-cuenta"></strong><span class="b__avance" aria-hidden="true"><span id="ent-temps-barra" style="background: var(--series-tinta)"></span></span></div>
          <div class="ent-temps__lista" id="ent-temps"></div>
          <label class="campo ent-temps__total" ${x.temporadas ? 'hidden' : ''}><span class="campo__texto">¿Cuántas temporadas tiene?</span><input class="entrada" name="temporadas" inputmode="numeric" maxlength="2" value="${x.temporadas || ''}" placeholder="8"></label>
        </fieldset>` : ''}
        ${tabId === 'libros' ? `<div class="horario__horas" data-sec="progreso">
          <label class="campo"><span class="campo__texto">Voy en la página</span><input class="entrada" name="paginaActual" inputmode="numeric" maxlength="5" value="${x.paginaActual || ''}" placeholder="0"></label>
          <label class="campo"><span class="campo__texto">Páginas en total</span><input class="entrada" name="paginas" inputmode="numeric" maxlength="5" value="${x.paginas || ''}" placeholder="300"></label></div>` : ''}
        ${tabId !== 'peliculas' ? `<label class="campo" data-sec="inicio"><span class="campo__texto">Empecé ${tabId === 'libros' ? 'a leerlo' : 'a verla'} el</span>
          <input class="entrada" type="date" name="inicio" max="${A.fecha()}" value="${esc(fechaInicio)}"></label>` : ''}
        <label class="campo" data-sec="fin"><span class="campo__texto">${tabId === 'libros' ? 'Lo terminé el' : tabId === 'series' ? 'La terminé el' : 'La vi el'}</span>
          <input class="entrada" type="date" name="fin" max="${A.fecha()}" value="${esc(fechaFin)}"></label>
        <label class="campo campo--fila" data-sec="puntuar"><input type="checkbox" class="casilla" name="antes" ${x.antes ? 'checked' : ''}>
          <span class="campo__texto">${textoAntes(tabId)} antes (sin fechas, no cuenta en el Wrapped)</span></label>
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
        const antes = form.antes.checked && elegido === t.hecho;
        form.querySelectorAll('[data-sec="puntuar"]').forEach((el) => { el.hidden = elegido !== t.hecho; });
        form.querySelectorAll('[data-sec="progreso"]').forEach((el) => { el.hidden = elegido !== t.curso; });
        form.querySelectorAll('[data-sec="inicio"]').forEach((el) => { el.hidden = antes || (elegido !== t.curso && elegido !== t.hecho); });
        form.querySelectorAll('[data-sec="fin"]').forEach((el) => { el.hidden = antes || elegido !== t.hecho; });
      };
      form.antes.addEventListener('change', mostrar);
      form.querySelectorAll('[data-estado]').forEach((b) => b.addEventListener('click', () => {
        elegido = b.dataset.estado;
        form.querySelectorAll('[data-estado]').forEach((o) => o.setAttribute('aria-pressed', o === b));
        mostrar();
      }));
      mostrar();
      // Temporadas para tachar
      let vistas = vistasDe(x);
      let totalTemps = totalDe(x, vistas);
      const zonaTemps = form.querySelector('#ent-temps');
      const pintarTemps = () => {
        if (!zonaTemps) return;
        const n = Math.max(totalTemps, 1);
        zonaTemps.innerHTML = Array.from({ length: n }, (_, i) => i + 1).map((k) => `<button type="button" class="ent-temp" data-temp="${k}" aria-pressed="${vistas.includes(k)}" aria-label="Temporada ${k}${vistas.includes(k) ? ', vista' : ''}">${vistas.includes(k) ? Orbita.icono('check', 14) : ''}T${k}</button>`).join('');
        form.querySelector('#ent-temps-cuenta').textContent = totalTemps ? `${vistas.length} de ${totalTemps} temporadas` : `${vistas.length} temporada(s) vista(s)`;
        form.querySelector('#ent-temps-barra').style.width = totalTemps ? `${Math.round(vistas.length / totalTemps * 100)}%` : '0';
      };
      if (zonaTemps) {
        pintarTemps();
        zonaTemps.addEventListener('click', (e) => {
          const b = e.target.closest('[data-temp]');
          if (!b) return;
          const k = Number(b.dataset.temp);
          vistas = vistas.includes(k) ? vistas.filter((v) => v !== k) : vistas.concat(k).sort((a, c) => a - c);
          pintarTemps();
          // Tachaste todas: pasa a Terminada para puntuarla
          if (totalTemps && vistas.length >= totalTemps && elegido !== 'terminada') {
            form.querySelector('[data-estado="terminada"]').click();
            Orbita.app.avisar('¡Las viste todas! Ponle estrellas');
          }
        });
        const inTotal = form.querySelector('input[name="temporadas"]');
        inTotal.addEventListener('input', () => {
          const v = parseInt(inTotal.value.replace(/\D/g, ''), 10);
          totalTemps = Math.min(Number.isFinite(v) ? v : 0, 60);
          vistas = vistas.filter((k) => !totalTemps || k <= totalTemps);
          pintarTemps();
        });
      }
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
        // Fechas
        const antes = elegido === t.hecho && form.antes.checked;
        const hoy = A.fecha();
        const fOk = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : '');
        let inicio = form.inicio && !antes && (elegido === t.curso || elegido === t.hecho) ? fOk(form.inicio.value) : (antes ? '' : (x.inicio || ''));
        let fin = elegido === t.hecho && !antes ? (fOk(form.fin.value) || hoy) : '';
        if (inicio > hoy || fin > hoy) { error.textContent = 'Las fechas no pueden ser en el futuro.'; error.hidden = false; return; }
        if (inicio && fin && inicio > fin) { error.textContent = 'La fecha en que terminaste va después de la de inicio.'; error.hidden = false; return; }
        if (elegido === t.espera) inicio = '';
        const datos = {
          tipo: t.tipo, titulo, estado: elegido, estrellas: elegido === t.hecho ? nota : 0, nota: elegido === t.hecho ? form.nota.value.trim().slice(0, 140) : (x.nota || ''),
          fuente: x.fuente || 'manual', fuenteId: x.fuenteId || null, portada: x.portada || '', anio: x.anio || '',
          generos: x.generos || [], autor: x.autor || '', duracion: x.duracion || 0, temporadas: tabId === 'series' ? (totalTemps || 0) : (x.temporadas || 0),
          vistas: tabId === 'series' ? (elegido === 'terminada' && totalTemps ? Array.from({ length: totalTemps }, (_, i) => i + 1) : elegido === 'pendiente' ? [] : vistas) : undefined,
          paginas: num('paginas') !== undefined ? num('paginas') : (x.paginas || 0), paginaActual: num('paginaActual'),
          // "fecha" = cuándo lo terminaste: es la que cuenta para el Wrapped ("Ya lo había…" no tiene)
          fecha: fin, inicio, antes,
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

  /* ---------- Wrapped: historias a pantalla completa (motor en js/wrapped.js) ---------- */

  const COLORES = {
    musica: ['#F59ECF', '#B79CFF', '#FFB8DD'], peliculas: ['#FF9A7A', '#F7C95C', '#FFB59E'],
    series: ['#67D7F0', '#8FB3FF', '#9CE6F5'], libros: ['#C6E77A', '#7FE3C4', '#E2F2A6'], general: ['#9D8CFA', '#F59ECF', '#67D7F0', '#C6E77A', '#FF9A7A']
  };
  // Pone colores alternados a las tarjetas
  const pintarColores = (lista, clave) => lista.map((t, k) => {
    const c = COLORES[clave];
    return Object.assign({ c: c[k % c.length], c2: c[(k + 1) % c.length] }, t);
  });
  const Mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const CORTOS = MESES.map((m) => Mayus(m.slice(0, 3)));
  const mesNombre = (periodo) => MESES[Orbita.wrapped.mes(periodo).mes];
  const nombrePeriodo = (periodo) => periodo === 'ano' ? `Tu ${Orbita.wrapped.ano()}` : Mayus(mesNombre(periodo));
  const piePeriodo = (periodo) => periodo === 'ano' ? String(Orbita.wrapped.ano()) : `${mesNombre(periodo)} ${Orbita.wrapped.mes(periodo).ano}`;
  const horas = (min) => min >= 60 ? `${Math.round(min / 60).toLocaleString('es-CO')} horas` : `${min} minutos`;

  function porMes(hechos) {
    const v = Array(12).fill(0);
    hechos.forEach((x) => { if (x.fecha) v[Number(x.fecha.slice(5, 7)) - 1] += 1; });
    return v;
  }

  function tarjetasEnt(tabId, periodo) {
    const t = TABS[tabId];
    const r = resumen(tabId, periodo);
    const cuando = periodo === 'ano' ? `en ${Orbita.wrapped.ano()}` : `en ${mesNombre(periodo)}`;
    const verbo = { peliculas: 'Viste', series: 'Terminaste', libros: 'Leíste' }[tabId];
    if (!r.hechos.length) return pintarColores([{ tipo: 'intro', chico: 'TU WRAPPED', titulo: `${nombrePeriodo(periodo)} en ${t.varias}`, sub: `Todavía no hay ${t.varias} ${{ peliculas: 'vistas', series: 'terminadas', libros: 'leídos' }[tabId]} ${cuando}. Anótalas y aquí sale tu Wrapped.` }], tabId);
    const conImg = (lista) => lista.map((x) => ({ img: x.portada, titulo: x.titulo }));
    const ordenados = r.hechos.slice().sort((a, b) => (b.estrellas || 0) - (a.estrellas || 0) || (b.fecha || '').localeCompare(a.fecha || ''));
    const s = [{ tipo: 'intro', chico: 'TU WRAPPED', titulo: `${nombrePeriodo(periodo)} en ${t.varias}`, sub: 'Toca para empezar', imgs: conImg(ordenados) }];
    const extra = tabId === 'peliculas' && r.minutos ? `${horas(r.minutos)} frente a la pantalla` : tabId === 'libros' && r.paginas ? `${r.paginas.toLocaleString('es-CO')} páginas` : '';
    s.push({ tipo: 'collage', arriba: `${verbo} ${cuando}`, valor: r.hechos.length, texto: `${r.hechos.length === 1 ? t.una : t.varias}${extra ? ` · ${extra}` : ''}`, imgs: conImg(ordenados) });
    if (tabId === 'libros' && r.paginas) s.push({ tipo: 'numero', arriba: 'Pasaste', valor: r.paginas, unidad: 'páginas', texto: `Eso es como ${Math.max(1, Math.round(r.paginas / 300))} libro(s) gordo(s)` });
    if (tabId === 'peliculas' && r.minutos) s.push({ tipo: 'numero', arriba: 'Estuviste frente a la pantalla', valor: r.minutos, unidad: 'minutos', texto: `${horas(r.minutos)} de cine` });
    if (tabId === 'libros' && r.autor) s.push({ tipo: 'intro', chico: 'Tu autor favorito', titulo: r.autor, sub: `${r.hechos.filter((x) => x.autor === r.autor).length} libro(s) suyos` });
    else if (r.genero) s.push({ tipo: 'intro', chico: 'Tu género favorito', titulo: r.genero, sub: `${r.hechos.filter((x) => (x.generos || []).includes(r.genero)).length} de tus ${t.varias}` });
    if (r.mejor) s.push({ tipo: 'mejor', arriba: `Tu mejor calificad${t.una.endsWith('a') ? 'a' : 'o'}`, img: r.mejor.portada, nombre: r.mejor.titulo, estrellas: r.mejor.estrellas, texto: r.mejor.nota || '' });
    // Cuánto te tomó cada uno (libros y series con fecha de inicio)
    if (tabId !== 'peliculas') {
      const conDias = r.hechos.map((x) => ({ x, d: diasQueTomo(x) })).filter((o) => o.d).sort((a, b) => a.d - b.d);
      if (conDias.length >= 2) {
        const rapido = conDias[0], lento = conDias[conDias.length - 1];
        s.push({ tipo: 'mejor', arriba: tabId === 'libros' ? 'El que más rápido leíste' : 'Tu maratón', img: rapido.x.portada, nombre: rapido.x.titulo, texto: `Lo terminaste ${textoDias(rapido.d)}` });
        if (lento.d > rapido.d) s.push({ tipo: 'mejor', arriba: tabId === 'libros' ? 'El que más te demoraste' : 'La que más te demoraste', img: lento.x.portada, nombre: lento.x.titulo, texto: textoDias(lento.d).replace('en ', '') + ' para terminar' + (tabId === 'libros' ? 'lo' : 'la') });
        const prom = Math.round(conDias.reduce((a, o) => a + o.d, 0) / conDias.length);
        const conPag = conDias.filter((o) => o.x.paginas);
        const porDia = conPag.length ? Math.round(conPag.reduce((a, o) => a + o.x.paginas, 0) / conPag.reduce((a, o) => a + o.d, 0)) : 0;
        s.push({ tipo: 'numero', arriba: tabId === 'libros' ? 'En promedio, un libro te toma' : 'En promedio, una serie te toma', valor: prom, unidad: prom === 1 ? 'día' : 'días',
          texto: tabId === 'libros' && porDia ? `Lees unas ${porDia} páginas al día` : `Contando ${conDias.length} ${t.varias}` });
      } else if (conDias.length === 1) {
        s.push({ tipo: 'mejor', arriba: tabId === 'libros' ? 'Te tomó' : 'La terminaste', img: conDias[0].x.portada, nombre: conDias[0].x.titulo, texto: textoDias(conDias[0].d) });
      }
    }
    const top = ordenados.filter((x) => x.estrellas);
    if (top.length >= 3) s.push({ tipo: 'podio', arriba: `Tu top ${cuando}`, items: top.slice(0, 5).map((x) => ({ nombre: x.titulo, img: x.portada, sub: '★'.repeat(x.estrellas) })) });
    if (periodo === 'ano') {
      const v = porMes(r.hechos); const k = v.indexOf(Math.max(...v));
      s.push({ tipo: 'barras', arriba: `Tu mes con más ${t.varias}`, titulo: Mayus(MESES[k]), texto: `${v[k]} ${v[k] === 1 ? t.una : t.varias}`, valores: v, etiquetas: CORTOS.map((m) => m.charAt(0)), destacado: k });
    }
    const filas = [[t.varias, String(r.hechos.length)]];
    if (r.promedio) filas.push(['Promedio', `${r.promedio.toFixed(1).replace('.', ',')} de 5`]);
    if (r.mejor) filas.push(['La mejor', r.mejor.titulo]);
    if (tabId === 'libros' ? r.autor : r.genero) filas.push([tabId === 'libros' ? 'Autor' : 'Género', tabId === 'libros' ? r.autor : r.genero]);
    if (extra) filas.push([tabId === 'libros' ? 'Páginas' : 'Tiempo', extra.split(' frente')[0]]);
    if (r.gustaron) filas.push(['Te encantaron', String(r.gustaron)]);
    s.push({ tipo: 'resumen', arriba: 'Tu resumen', titulo: `${nombrePeriodo(periodo)} en ${t.varias}`, imgs: conImg(ordenados), filas, pie: piePeriodo(periodo) });
    return pintarColores(s, tabId);
  }

  // Foto de un artista o portada de una canción, buscando en lo que trajo Spotify
  function fotoMusica(nombre, tipo) {
    const c = Orbita.spotify.cache();
    const listas = tipo === 'artista'
      ? ['artistas_short_term', 'artistas_medium_term', 'artistas_long_term'].map((k) => c[k] || [])
      : ['canciones_short_term', 'canciones_medium_term', 'canciones_long_term', 'recientes'].map((k) => c[k] || []);
    for (const l of listas) {
      const x = l.find((y) => tipo === 'artista' ? y.nombre === nombre : `${y.nombre} · ${(y.artista || '').split(', ')[0]}` === nombre);
      if (x) return x.foto || x.portada;
    }
    return '';
  }

  function tarjetasMus(periodo) {
    const S = Orbita.spotify;
    const r = S.resumen(periodo);
    const cuando = periodo === 'ano' ? `en ${Orbita.wrapped.ano()}` : `en ${mesNombre(periodo)}`;
    if (!r.veces) return pintarColores([{ tipo: 'intro', chico: 'TU WRAPPED', titulo: `${nombrePeriodo(periodo)} en música`, sub: 'Todavía no hay canciones contadas. Escucha en Spotify, abre Órbita y aquí sale tu Wrapped.' }], 'musica');
    const artistas = r.artistasTop.map(([nombre, veces]) => ({ nombre, sub: `${veces} veces`, img: fotoMusica(nombre, 'artista') }));
    const canciones = r.cancionesTop.map(([nombre, veces]) => ({ nombre: nombre.split(' · ')[0], sub: `${nombre.split(' · ')[1] || ''} · ${veces} veces`, img: fotoMusica(nombre, 'cancion') }));
    const s = [{ tipo: 'intro', chico: 'TU WRAPPED', titulo: `${nombrePeriodo(periodo)} en música`, sub: 'Sube el volumen', imgs: artistas.concat(canciones).filter((x) => x.img).map((x) => ({ img: x.img, titulo: x.nombre })) }];
    s.push({ tipo: 'numero', arriba: `Escuchaste ${cuando}`, valor: r.minutos, unidad: 'minutos de música', texto: `${r.veces.toLocaleString('es-CO')} canciones · ${horas(r.minutos)}` });
    if (artistas[0]) s.push({ tipo: 'vinilo', arriba: 'Tu artista #1', img: artistas[0].img, nombre: artistas[0].nombre, texto: `Lo pusiste ${artistas[0].sub}` });
    if (artistas.length >= 3) s.push({ tipo: 'podio', arriba: 'Tus artistas top', items: artistas.slice(0, 5) });
    if (canciones[0]) s.push({ tipo: 'mejor', arriba: 'Tu canción #1', img: canciones[0].img, nombre: canciones[0].nombre, texto: canciones[0].sub });
    if (canciones.length >= 3) s.push({ tipo: 'podio', arriba: 'Tus canciones top', items: canciones.slice(0, 5) });
    if (periodo === 'ano') {
      const k = r.porMes.indexOf(Math.max(...r.porMes));
      if (r.porMes[k]) s.push({ tipo: 'barras', arriba: 'Tu mes con más música', titulo: Mayus(MESES[k]), texto: `${r.porMes[k].toLocaleString('es-CO')} minutos`, valores: r.porMes, etiquetas: CORTOS.map((m) => m.charAt(0)), destacado: k });
    }
    const filas = [['Minutos', r.minutos.toLocaleString('es-CO')], ['Canciones', r.veces.toLocaleString('es-CO')]];
    if (artistas[0]) filas.push(['Artista #1', artistas[0].nombre]);
    if (canciones[0]) filas.push(['Canción #1', canciones[0].nombre]);
    if (artistas[1]) filas.push(['Top 2 y 3', artistas.slice(1, 3).map((a) => a.nombre).join(', ')]);
    s.push({ tipo: 'resumen', arriba: 'Tu resumen', titulo: `${nombrePeriodo(periodo)} en música`, imgs: artistas.filter((x) => x.img).slice(0, 4).map((x) => ({ img: x.img, titulo: x.nombre })), filas, pie: piePeriodo(periodo) });
    return pintarColores(s, 'musica');
  }

  // Wrapped general del año: todo Entretenimiento junto
  function tarjetasGeneral() {
    const a = Orbita.wrapped.ano();
    const s = [];
    const peli = resumen('peliculas', 'ano'), ser = resumen('series', 'ano'), lib = resumen('libros', 'ano');
    const mus = Orbita.spotify ? Orbita.spotify.resumen('ano') : { veces: 0, minutos: 0, artistasTop: [] };
    const todos = peli.hechos.concat(ser.hechos, lib.hechos);
    s.push({ tipo: 'intro', chico: 'TU WRAPPED GENERAL', titulo: `Tu ${a} en Órbita`, sub: 'Música, películas, series y libros', imgs: todos.filter((x) => x.portada).map((x) => ({ img: x.portada, titulo: x.titulo })) });
    if (mus.veces) {
      s.push({ tipo: 'numero', arriba: 'Le diste play a', valor: mus.minutos, unidad: 'minutos de música', texto: horas(mus.minutos) });
      if (mus.artistasTop[0]) s.push({ tipo: 'vinilo', arriba: 'El artista de tu año', img: fotoMusica(mus.artistasTop[0][0], 'artista'), nombre: mus.artistasTop[0][0], texto: `${mus.artistasTop[0][1]} veces` });
    }
    if (peli.hechos.length) s.push({ tipo: 'collage', arriba: 'Viste', valor: peli.hechos.length, texto: `película(s)${peli.minutos ? ` · ${horas(peli.minutos)}` : ''}`, imgs: peli.hechos.map((x) => ({ img: x.portada, titulo: x.titulo })) });
    if (ser.hechos.length) s.push({ tipo: 'collage', arriba: 'Terminaste', valor: ser.hechos.length, texto: 'serie(s) completas', imgs: ser.hechos.map((x) => ({ img: x.portada, titulo: x.titulo })) });
    if (lib.hechos.length) s.push({ tipo: 'collage', arriba: 'Leíste', valor: lib.hechos.length, texto: `libro(s)${lib.paginas ? ` · ${lib.paginas.toLocaleString('es-CO')} páginas` : ''}`, imgs: lib.hechos.map((x) => ({ img: x.portada, titulo: x.titulo })) });
    const mejor = todos.filter((x) => x.estrellas).sort((x, y) => y.estrellas - x.estrellas || (y.fecha || '').localeCompare(x.fecha || ''))[0];
    if (mejor) s.push({ tipo: 'mejor', arriba: 'Lo mejor de tu año', img: mejor.portada, nombre: mejor.titulo, estrellas: mejor.estrellas, texto: TABS[tabDe(mejor.tipo)].una });
    const v = porMes(todos); if (mus.porMes) mus.porMes.forEach((m, i) => { v[i] += m ? 1 : 0; });
    const filas = [];
    if (mus.veces) filas.push(['Música', `${mus.minutos.toLocaleString('es-CO')} min`]);
    if (mus.artistasTop[0]) filas.push(['Artista #1', mus.artistasTop[0][0]]);
    filas.push(['Películas', String(peli.hechos.length)], ['Series', String(ser.hechos.length)], ['Libros', String(lib.hechos.length)]);
    if (mejor) filas.push(['Lo mejor', mejor.titulo]);
    if (s.length === 1) s[0].sub = 'Todavía no hay nada este año. Anota lo que ves, lees y escuchas.';
    else s.push({ tipo: 'resumen', arriba: 'Tu año completo', titulo: `Tu ${a} en Órbita`, imgs: todos.filter((x) => x.portada).slice(0, 4).map((x) => ({ img: x.portada, titulo: x.titulo })), filas, pie: String(a) });
    return pintarColores(s, 'general');
  }

  function wrapped(tabId, periodo) {
    if (tabId === 'general') return Orbita.wrapped.abrir({ titulo: `TU ${Orbita.wrapped.ano()}`, tarjetas: tarjetasGeneral() });
    const t = TABS[tabId];
    Orbita.wrapped.abrir({
      titulo: `TU${periodo === 'ano' ? ` ${Orbita.wrapped.ano()} EN` : 'S'} ${tabId === 'musica' ? (periodo === 'ano' ? 'MÚSICA' : 'CANCIONES') : t.varias.toUpperCase()}`,
      tarjetas: tabId === 'musica' ? tarjetasMus(periodo) : tarjetasEnt(tabId, periodo)
    });
  }

  window.addEventListener('orbita:cambio', (e) => {
    const c = e.detail && e.detail.coleccion;
    if (['entretenimiento', 'musica', 'nube', 'todo'].includes(c) && Orbita.app.actual === 'musica' && !document.getElementById('fondo-hoja')) pintar();
  });

  // La sección se llama "musica" por dentro (así no cambia nada de lo guardado)
  /* ---------- Para el asistente: buscar y guardar sin abrir pantallas ---------- */
  const ESTADO_ASIS = (t, e) => ({ quiero: t.espera, empezado: t.curso || t.espera, terminado: t.hecho, ya_lo_habia: t.hecho }[e] || t.espera);

  // Busca el título en TMDB / Google Books y devuelve lo que encontró (o solo el título)
  async function buscarParaAsistente(tipo, titulo) {
    const tabId = tabDe(tipo);
    if (!tabId) return null;
    try {
      const res = await buscarEn(tabId, titulo);
      if (res && res[0]) return Object.assign({ tipo }, await completar(tabId, res[0]));
    } catch { /* sin internet: se guarda solo con el nombre */ }
    return { tipo, titulo, fuente: 'manual' };
  }

  // Guarda o actualiza (si ya lo tienes) con el estado que dijo el asistente
  function guardarDesdeAsistente(base, opc) {
    const tabId = tabDe(base.tipo);
    const t = TABS[tabId];
    const estadoNuevo = ESTADO_ASIS(t, opc.estado);
    const hoy = A.fecha();
    const ya = A.todos('entretenimiento').find((x) => x.tipo === base.tipo &&
      ((base.fuenteId && x.fuenteId === base.fuenteId) || x.titulo.toLowerCase() === String(base.titulo).toLowerCase()));
    const antes = opc.estado === 'ya_lo_habia';
    const datos = {
      tipo: t.tipo, titulo: (ya && ya.titulo) || base.titulo, estado: estadoNuevo,
      estrellas: estadoNuevo === t.hecho ? Math.max(0, Math.min(5, Math.round(opc.estrellas || 0))) : 0,
      fuente: base.fuente || 'manual', fuenteId: base.fuenteId || null, portada: base.portada || (ya && ya.portada) || '', anio: base.anio || '',
      generos: base.generos || [], autor: base.autor || '', duracion: base.duracion || 0, temporadas: base.temporadas || (ya && ya.temporadas) || 0,
      paginas: base.paginas || (ya && ya.paginas) || 0,
      fecha: estadoNuevo === t.hecho && !antes ? (opc.fin || hoy) : '',
      inicio: antes || estadoNuevo === t.espera || tabId === 'peliculas' ? '' : (opc.inicio || (ya && ya.inicio) || (ya && ya.estado === t.curso ? ya.agregado : '') || (estadoNuevo === t.curso ? hoy : '')),
      antes
    };
    if (tabId === 'series' && estadoNuevo === 'terminada' && datos.temporadas) datos.vistas = Array.from({ length: datos.temporadas }, (_, i) => i + 1);
    if (tabId === 'libros' && estadoNuevo === 'terminado' && datos.paginas) datos.paginaActual = datos.paginas;
    if (ya) A.actualizar('entretenimiento', ya.id, datos);
    else A.agregar('entretenimiento', Object.assign(datos, { nota: '', agregado: hoy }));
    return { tabId, nombreEstado: t.estados.find(([e]) => e === estadoNuevo)[1], actualizado: Boolean(ya) };
  }

  Orbita.entretenimiento = { buscarParaAsistente, guardarDesdeAsistente, nombreEstado: (tipo, e) => { const t = TABS[tabDe(tipo)]; return t.estados.find(([x]) => x === ESTADO_ASIS(t, e))[1]; } };

  Orbita.secciones.musica = {
    nombre: 'Entretenimiento',
    titulo: 'Entretenimiento',
    color: 'musica',
    dibujar() { return '<div id="zona-ent" class="ent"></div>'; },
    montar() { estado.tab = Orbita.datos.leer('ent-tab', estado.tab); pintar(); if (estado.tab === 'musica' && Orbita.spotify) Orbita.spotify.alAbrir(); }
  };
})();
