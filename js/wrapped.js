/* Órbita · wrapped.js
   Reproductor de Wrapped estilo historias: avanza solo, tocar a la derecha adelanta,
   a la izquierda devuelve, mantener presionado pausa. Fondos que se mueven, números que
   cuentan, podio, collage de portadas, vinilo que gira y tarjeta final para guardar.

   Orbita.wrapped.abrir({ titulo: 'TU MÚSICA', tarjetas: [...] })
   Cada tarjeta: { tipo, c (color de fondo), ... } — tipos: intro, numero, podio, collage, vinilo, mejor, barras, resumen */

window.Orbita = window.Orbita || {};

(function () {
  const esc = (t) => Orbita.esc(String(t == null ? '' : t));
  const DURA = 6000; // ms por tarjeta
  const TINTA = '#0A0C1B';
  const HOSTS = /^https:\/\/(image\.tmdb\.org|books\.google\.com|books\.googleusercontent\.com|covers\.openlibrary\.org|i\.scdn\.co|[a-z0-9-]+\.spotifycdn\.com)\//;
  const quieto = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Temporada del Wrapped del año: del 15 de diciembre al 31 de enero
  function temporada(d = new Date()) {
    return (d.getMonth() === 11 && d.getDate() >= 15) || d.getMonth() === 0;
  }
  // Año que se resume (en enero, el anterior)
  function ano(d = new Date()) { return d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear(); }
  // Mes que resume un Wrapped mensual: 'mes' (este) o 'pasado' (el anterior)
  function mes(periodo, d = new Date()) {
    const x = new Date(d.getFullYear(), d.getMonth() - (periodo === 'pasado' ? 1 : 0), 1);
    return { ano: x.getFullYear(), mes: x.getMonth(), clave: `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}` };
  }
  // Los primeros 7 días del mes también se puede ver el Wrapped del mes anterior
  function verPasado(d = new Date()) { return d.getDate() <= 7; }

  // Imagen segura o cuadro con la inicial
  function img(src, texto, clase) {
    return src && HOSTS.test(src)
      ? `<img class="${clase}" src="${esc(src)}" alt="" draggable="false">`
      : `<span class="${clase} wr-vacia" aria-hidden="true">${esc((texto || '?').charAt(0).toUpperCase())}</span>`;
  }

  const n = (x) => Number(x || 0).toLocaleString('es-CO');
  const en = (i) => `style="--i:${i}"`;

  /* ---------- Cada tipo de tarjeta ---------- */
  const PINTAR = {
    intro: (t) => `
      <div class="wr-centro">
        <span class="wr-chico wr-in" ${en(0)}>${esc(t.chico)}</span>
        <span class="wr-titulo wr-in" ${en(1)}>${esc(t.titulo)}</span>
        ${t.sub ? `<span class="wr-texto wr-in" ${en(2)}>${esc(t.sub)}</span>` : ''}
        ${t.imgs && t.imgs.length ? `<div class="wr-lluvia" aria-hidden="true">${t.imgs.slice(0, 8).map((x, i) => img(x.img, x.titulo, 'wr-gota" style="--i:' + i)).join('')}</div>` : ''}
      </div>`,
    numero: (t) => `
      <div class="wr-izq">
        <span class="wr-chico wr-in" ${en(0)}>${esc(t.arriba)}</span>
        <span class="wr-grande wr-in" style="--i:1;--d:${n(t.valor).length}" data-contar="${t.valor}">${quieto() ? n(t.valor) : '0'}</span>
        ${t.unidad ? `<span class="wr-texto wr-in" ${en(2)}>${esc(t.unidad)}</span>` : ''}
        ${t.texto ? `<span class="wr-nota wr-in" ${en(3)}>${esc(t.texto)}</span>` : ''}
      </div>`,
    podio: (t) => {
      const [a, b, c] = t.items;
      const lugar = (x, k, alto) => x ? `<div class="wr-podio__col wr-in" ${en(k + 1)}>
          ${img(x.img, x.nombre, 'wr-podio__img')}
          <span class="wr-podio__nombre">${esc(x.nombre)}</span>
          <span class="wr-podio__base" style="--alto:${alto}"><b>${k === 1 ? 1 : k === 0 ? 2 : 3}</b></span></div>` : '<div></div>';
      return `<div class="wr-izq wr-arriba">
        <span class="wr-chico wr-in" ${en(0)}>${esc(t.arriba)}</span>
        <div class="wr-podio">${lugar(b, 0, 72)}${lugar(a, 1, 100)}${lugar(c, 2, 52)}</div>
        ${t.items.length > 3 ? `<ol class="wr-lista" start="4">${t.items.slice(3, 5).map((x, i) => `<li class="wr-in" ${en(i + 4)}><span>${esc(x.nombre)}</span>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</li>`).join('')}</ol>` : ''}
      </div>`;
    },
    collage: (t) => `
      <div class="wr-izq">
        <div class="wr-collage" aria-hidden="true">${t.imgs.slice(0, 6).map((x, i) => img(x.img, x.titulo, 'wr-collage__img wr-in" style="--i:' + i + ';--r:' + [-8, 6, -3, 9, -6, 4][i] + 'deg')).join('')}</div>
        <span class="wr-chico wr-in" ${en(2)}>${esc(t.arriba)}</span>
        <span class="wr-grande wr-in" style="--i:3;--d:${n(t.valor).length}" data-contar="${t.valor}">${quieto() ? n(t.valor) : '0'}</span>
        <span class="wr-texto wr-in" ${en(4)}>${esc(t.texto)}</span>
      </div>`,
    vinilo: (t) => `
      <div class="wr-centro">
        <span class="wr-chico wr-in" ${en(0)}>${esc(t.arriba)}</span>
        <div class="wr-vinilo wr-in" ${en(1)} aria-hidden="true"><div class="wr-vinilo__disco">${img(t.img, t.nombre, 'wr-vinilo__img')}</div></div>
        <span class="wr-titulo wr-in" ${en(2)}>${esc(t.nombre)}</span>
        ${t.texto ? `<span class="wr-texto wr-in" ${en(3)}>${esc(t.texto)}</span>` : ''}
      </div>`,
    mejor: (t) => `
      <div class="wr-centro">
        <span class="wr-chico wr-in" ${en(0)}>${esc(t.arriba)}</span>
        <div class="wr-poster wr-in" ${en(1)}>${img(t.img, t.nombre, 'wr-poster__img')}<span class="wr-brillo" aria-hidden="true"></span></div>
        <span class="wr-titulo wr-titulo--medio wr-in" ${en(2)}>${esc(t.nombre)}</span>
        ${t.estrellas ? `<span class="wr-estrellas" role="img" aria-label="${t.estrellas} de 5 estrellas">${[1, 2, 3, 4, 5].map((i) => `<span class="wr-estrella ${i <= t.estrellas ? 'on' : ''}" style="--i:${i + 2}">${Orbita.icono('estrella', 30)}</span>`).join('')}</span>` : ''}
        ${t.texto ? `<span class="wr-nota wr-in" ${en(8)}>${esc(t.texto)}</span>` : ''}
      </div>`,
    barras: (t) => {
      const max = Math.max(1, ...t.valores);
      return `<div class="wr-izq">
        <span class="wr-chico wr-in" ${en(0)}>${esc(t.arriba)}</span>
        <span class="wr-titulo wr-in" ${en(1)}>${esc(t.titulo)}</span>
        <span class="wr-texto wr-in" ${en(2)}>${esc(t.texto)}</span>
        <div class="wr-meses" aria-hidden="true">${t.valores.map((v, i) => `<span class="${i === t.destacado ? 'on' : ''}"><i style="--h:${Math.max(3, Math.round(v / max * 100))}%; --i:${i}"></i><small>${esc(t.etiquetas[i])}</small></span>`).join('')}</div>
      </div>`;
    },
    resumen: (t) => `
      <div class="wr-izq wr-arriba">
        <span class="wr-chico wr-in" ${en(0)}>${esc(t.arriba)}</span>
        <div class="wr-resumen wr-in" ${en(1)}>
          <strong class="wr-resumen__titulo">${esc(t.titulo)}</strong>
          ${t.imgs && t.imgs.length ? `<div class="wr-resumen__fotos" aria-hidden="true">${t.imgs.slice(0, 4).map((x) => img(x.img, x.titulo, 'wr-resumen__img')).join('')}</div>` : ''}
          <dl class="wr-resumen__filas">${t.filas.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
          <span class="wr-resumen__marca">Órbita · ${esc(t.pie || '')}</span>
        </div>
        <button type="button" class="wr-guardar wr-in" ${en(2)} data-guardar>${Orbita.icono('descargar', 18)} Guardar imagen</button>
      </div>`
  };

  /* ---------- Imagen para historias (1080 × 1920) ---------- */
  async function guardarImagen(t) {
    const cv = document.createElement('canvas');
    cv.width = 1080; cv.height = 1920;
    const g = cv.getContext('2d');
    const fuente = getComputedStyle(document.body).fontFamily;
    g.fillStyle = t.c; g.fillRect(0, 0, 1080, 1920);
    // círculos de fondo
    [[180, 260, 420, t.c2], [930, 1650, 520, t.c2], [900, 420, 260, '#FFFFFF55']].forEach(([x, y, r, col]) => { g.globalAlpha = .55; g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
    g.globalAlpha = 1; g.fillStyle = TINTA;
    g.font = `800 44px ${fuente}`; g.fillText((t.arriba || '').toUpperCase(), 90, 230);
    g.font = `800 110px ${fuente}`;
    const palabras = String(t.titulo).split(' '); let linea = '', y = 380;
    palabras.forEach((p) => { const prueba = linea ? linea + ' ' + p : p; if (g.measureText(prueba).width > 900) { g.fillText(linea, 90, y); y += 120; linea = p; } else linea = prueba; });
    g.fillText(linea, 90, y);
    y += 140;
    t.filas.forEach(([k, v]) => {
      g.font = `700 40px ${fuente}`; g.globalAlpha = .7; g.fillText(k, 90, y); g.globalAlpha = 1;
      g.font = `800 66px ${fuente}`;
      let val = String(v); while (g.measureText(val).width > 900 && val.length > 4) val = val.slice(0, -2) + '…';
      g.fillText(val, 90, y + 76); y += 190;
    });
    g.font = `800 40px ${fuente}`; g.fillText('Órbita', 90, 1800);
    g.font = `600 36px ${fuente}`; g.globalAlpha = .7; g.fillText(t.pie || '', 260, 1800); g.globalAlpha = 1;
    const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
    const archivo = new File([blob], `orbita-wrapped-${Date.now()}.png`, { type: 'image/png' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [archivo] })) { await navigator.share({ files: [archivo], title: 'Mi Wrapped de Órbita' }); return; }
    } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = archivo.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    Orbita.app && Orbita.app.avisar('Imagen guardada');
  }

  /* ---------- Reproductor ---------- */
  function abrir({ titulo, tarjetas }) {
    document.getElementById('wr')?.remove();
    let i = 0, pausa = false, inicio = 0, resto = DURA, reloj = null, cuenta = null;
    const capa = document.createElement('div');
    capa.id = 'wr';
    capa.className = 'wr' + (quieto() ? ' wr--quieto' : '');
    capa.setAttribute('role', 'dialog');
    capa.setAttribute('aria-modal', 'true');
    capa.setAttribute('aria-label', `Wrapped: ${titulo}`);
    capa.innerHTML = `
      <div class="wr-fondo" aria-hidden="true"><span></span><span></span><span></span></div>
      <div class="wr-barras">${tarjetas.map(() => '<span><i></i></span>').join('')}</div>
      <div class="wr-cabeza"><strong>${esc(titulo)}</strong>
        <span class="wr-cabeza__botones">
          <button type="button" class="wr-boton" data-pausa aria-label="Pausar">${Orbita.icono('pausa', 18)}</button>
          <button type="button" class="wr-boton" data-cerrar aria-label="Cerrar Wrapped">${Orbita.icono('x', 20)}</button>
        </span></div>
      <div class="wr-escena" aria-live="polite"></div>
      <span class="wr-pista">Toca a la derecha para seguir · a la izquierda para volver</span>`;
    const escena = capa.querySelector('.wr-escena');
    const barras = [...capa.querySelectorAll('.wr-barras i')];

    const contar = () => {
      cancelAnimationFrame(cuenta);
      const els = [...escena.querySelectorAll('[data-contar]')];
      if (!els.length || quieto()) return;
      const t0 = performance.now() + 350;
      const paso = (ahora) => {
        const p = Math.min(1, Math.max(0, (ahora - t0) / 1400));
        const e = 1 - Math.pow(1 - p, 3);
        els.forEach((el) => { el.textContent = n(Math.round(Number(el.dataset.contar) * e)); });
        if (p < 1) cuenta = requestAnimationFrame(paso);
      };
      cuenta = requestAnimationFrame(paso);
    };

    const programar = (ms) => {
      clearTimeout(reloj);
      inicio = performance.now(); resto = ms;
      if (i < tarjetas.length - 1) reloj = setTimeout(() => ir(i + 1), ms);
    };

    const ir = (k) => {
      if (k < 0) k = 0;
      if (k >= tarjetas.length) return;
      i = k;
      const t = tarjetas[i];
      capa.style.setProperty('--c', t.c);
      capa.style.setProperty('--c2', t.c2 || '#FFFFFF66');
      escena.innerHTML = `<div class="wr-tarjeta wr-tarjeta--${t.tipo}">${PINTAR[t.tipo](t)}</div>`;
      barras.forEach((b, j) => {
        b.style.animation = 'none'; b.offsetWidth; // reinicia
        b.style.width = j < i ? '100%' : '0';
        if (j === i) { b.style.animation = i < tarjetas.length - 1 ? `wr-llena ${DURA}ms linear forwards` : 'none'; if (i === tarjetas.length - 1) b.style.width = '100%'; }
        b.style.animationPlayState = pausa ? 'paused' : 'running';
      });
      const bGuardar = escena.querySelector('[data-guardar]');
      if (bGuardar) bGuardar.addEventListener('click', (e) => { e.stopPropagation(); guardarImagen(t); });
      contar();
      if (!pausa) programar(DURA);
    };

    const pausar = (si) => {
      if (pausa === si) return;
      pausa = si;
      capa.classList.toggle('wr--pausa', si);
      const b = capa.querySelector('[data-pausa]');
      b.innerHTML = Orbita.icono(si ? 'play' : 'pausa', 18);
      b.setAttribute('aria-label', si ? 'Seguir' : 'Pausar');
      barras[i].style.animationPlayState = si ? 'paused' : 'running';
      if (si) { clearTimeout(reloj); resto -= performance.now() - inicio; } else programar(Math.max(300, resto));
    };

    // Tocar: izquierda vuelve, derecha sigue. Mantener: pausa
    let tocado = 0, mantenido = false, espera = null;
    escena.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      tocado = performance.now(); mantenido = false;
      espera = setTimeout(() => { mantenido = true; pausar(true); }, 280);
    });
    const soltar = (e) => {
      clearTimeout(espera);
      if (!tocado) return;
      tocado = 0;
      if (mantenido) { pausar(false); return; }
      if (e.type !== 'pointerup' || e.target.closest('button')) return;
      const x = e.clientX / window.innerWidth;
      if (x < 0.33) ir(i - 1); else if (i < tarjetas.length - 1) ir(i + 1);
    };
    escena.addEventListener('pointerup', soltar);
    escena.addEventListener('pointercancel', soltar);
    escena.addEventListener('contextmenu', (e) => e.preventDefault());

    const cerrar = () => { clearTimeout(reloj); cancelAnimationFrame(cuenta); capa.remove(); document.removeEventListener('keydown', tecla); document.removeEventListener('visibilitychange', oculta); };
    const tecla = (e) => {
      if (e.key === 'Escape') cerrar();
      else if (e.key === 'ArrowRight') ir(i + 1);
      else if (e.key === 'ArrowLeft') ir(i - 1);
      else if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); pausar(!pausa); }
    };
    const oculta = () => { if (document.hidden) pausar(true); };
    capa.querySelector('[data-cerrar]').addEventListener('click', cerrar);
    capa.querySelector('[data-pausa]').addEventListener('click', () => pausar(!pausa));
    document.addEventListener('keydown', tecla);
    document.addEventListener('visibilitychange', oculta);
    document.body.appendChild(capa);
    ir(0);
    capa.querySelector('[data-cerrar]').focus();
    return { cerrar, ir: (k) => ir(k), pausar };
  }

  Orbita.wrapped = { abrir, temporada, ano, mes, verPasado, guardarImagen };
})();
