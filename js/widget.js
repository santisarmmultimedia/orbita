/* Órbita · Widget del iPhone (Scriptable)
   Órbita guarda un resumen pequeño de tus próximos días en la nube (widgets/{código}).
   El widget de Scriptable lo lee con ese código. Solo ve el resumen, no el resto de tus datos.
   "Desconectar" borra el resumen y el código deja de servir. */
(function () {
  const A = () => Orbita.almacen;
  const CLAVE = 'widget-codigo';          // se sincroniza: tus otros celulares también actualizan el widget
  const ULTIMO = 'nube-widget-ultimo';    // solo de este celular
  const SCRIPT_URL = 'widget/orbita-scriptable.js';
  let error = null;
  let temporizador = null;
  let scriptTexto = null;

  const corto = (t, n = 40) => { t = String(t || ''); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
  const codigo = () => Orbita.datos.leer(CLAVE, null);
  const conSesion = () => !!(Orbita.nube && Orbita.nube.usuario);

  // El resumen: lo de los próximos 8 días, tareas, pagos, la meta y la música
  function resumen() {
    const a = A();
    const dias = {};
    for (let i = 0; i < 8; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const f = a.fecha(d);
      const lista = a.delDia(f).filter((x) => !x.hecha).slice(0, 8).map((x) => ({
        t: corto(x.titulo), h: x.inicio || '', f: x.fin || '',
        k: x.tipo === 'clase' ? 'clase' : x.tipo === 'tarea' ? 'tarea' : 'evento',
        l: corto(x.lugar || '', 24)
      }));
      if (lista.length) dias[f] = lista;
    }
    const metas = a.todos('metas').filter((m) => (Number(m.ahorrado) || 0) < (Number(m.precio) || 0));
    const m = metas[0];
    let musica = null;
    const S = Orbita.spotify;
    if (S && S.conectado()) {
      const sem = S.semana();
      const mes = S.resumen('mes');
      musica = { min: sem.reduce((x, y) => x + y.minutos, 0), art: mes.artistasTop[0] ? corto(mes.artistasTop[0][0], 30) : '', dias: sem.map((d) => d.minutos), letras: sem.map((d) => d.letra) };
    }
    const b = a.bolsillos();
    // Los bolsillos con plata, para el anillo de colores
    const bolsillos = a.BOLSILLOS.map((x) => [corto(x.nombre, 16), Math.round(b[x.id] || 0), x.id]).filter((x) => x[1] > 0);
    return {
      v: 2,
      nombre: corto((Orbita.ajustes.valores || {}).nombre || '', 20),
      ocultos: !!a.ocultos(),
      libre: Math.round(b.libre || 0),
      bolsillos,
      dias,
      tareas: a.tareasPendientes().slice(0, 6).map((t) => ({ t: corto(t.titulo), f: t.fecha || '' })),
      pagos: a.pagosPendientes().slice(0, 4).map((p) => Object.assign({ n: corto(p.nombre), m: Math.round(Number(p.monto) || 0), f: p.fecha, k: a.tipoPago(p) }, p.sinFecha ? { sf: true } : {})),
      meta: m ? { n: corto(m.nombre, 30), a: Math.round(Number(m.ahorrado) || 0), p: Math.round(Number(m.precio) || 0) } : null,
      musica
    };
  }

  // Sube el resumen si cambió (o una vez al día, para que no se quede viejo)
  async function actualizar(forzar) {
    const c = codigo();
    if (!c || !conSesion() || !navigator.onLine) return false;
    const s = JSON.stringify(resumen());
    const hoy = A().fecha();
    const ult = Orbita.datos.leer(ULTIMO, {});
    if (!forzar && ult.s === s && ult.dia === hoy && ult.c === c) return true;
    try {
      await Orbita.nube.subirWidget(c, s);
      Orbita.datos.guardar(ULTIMO, { s, dia: hoy, c, cuando: Date.now() });
      error = null;
      return true;
    } catch (e) {
      error = e && e.code === 'permission-denied' ? 'reglas' : 'red';
      console.warn('Widget:', e);
      return false;
    }
  }

  // Espera 4 s desde el primer cambio (lo que cambies en ese rato entra en la misma subida)
  function programar() {
    if (!codigo() || temporizador) return;
    temporizador = setTimeout(() => { temporizador = null; actualizar(false); }, 4000);
  }

  function nuevoCodigo() {
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  }

  async function conectar() {
    if (!conSesion()) return { ok: false, error: 'Inicia sesión primero: el widget lee tu resumen desde la nube.' };
    const c = nuevoCodigo();
    Orbita.datos.guardar(CLAVE, c);
    const ok = await actualizar(true);
    if (!ok) {
      Orbita.datos.borrar(CLAVE);
      return { ok: false, error: error === 'reglas' ? 'Firebase no dejó guardar el resumen: falta pegar las reglas del widget en Firestore.' : 'No se pudo conectar. Revisa tu internet e inténtalo de nuevo.' };
    }
    return { ok: true };
  }

  async function desconectar() {
    const c = codigo();
    if (c && conSesion()) { try { await Orbita.nube.borrarWidget(c); } catch (e) { console.warn('Widget:', e); } }
    Orbita.datos.borrar(CLAVE);
    Orbita.datos.borrar(ULTIMO);
  }

  // El script de Scriptable con tu código puesto
  async function cargarScript() {
    if (!scriptTexto) scriptTexto = await fetch(SCRIPT_URL).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); });
    return scriptTexto.replace('__CODIGO__', codigo() || '');
  }

  /* ---------- Ajustes → Widget del iPhone ---------- */

  function bloqueAjustes() {
    if (!Orbita.nube) return '';
    if (!conSesion()) return `<div id="zona-widget"><p class="nota" style="margin: 0">Para el widget del iPhone inicia sesión: el widget lee un resumen de tu día desde tu nube.</p></div>`;
    const c = codigo();
    if (!c) return `<div id="zona-widget">
      <p class="nota" style="margin: 0">Ve tu día, tu plata libre y tu próximo pago en la pantalla de inicio o de bloqueo del iPhone (con la app gratis Scriptable).</p>
      <button class="boton" type="button" id="widget-conectar">${Orbita.icono('pantalla')} Conectar widget</button></div>`;
    const ult = Orbita.datos.leer(ULTIMO, {});
    const cuando = ult.cuando ? new Date(ult.cuando).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'todavía no';
    return `<div id="zona-widget">
      <p style="margin: 0"><strong>Widget conectado</strong></p>
      <p class="nota" style="margin: 0">${error === 'reglas' ? 'Firebase no deja guardar el resumen: revisa las reglas del widget.' : `Resumen actualizado: ${cuando}`}</p>
      <div class="opciones" style="grid-template-columns: repeat(2, minmax(0, 1fr))">
        <button class="boton" type="button" id="widget-pasos">Cómo ponerlo</button>
        <button class="boton" type="button" id="widget-desconectar">Desconectar</button>
      </div></div>`;
  }

  function conectarAjustes(alCambiar) {
    const bC = document.getElementById('widget-conectar');
    if (bC) bC.addEventListener('click', async () => {
      bC.disabled = true;
      const r = await conectar();
      if (!r.ok) { bC.disabled = false; Orbita.app.avisar(r.error); return; }
      alCambiar();
      abrirPasos();
    });
    const bP = document.getElementById('widget-pasos');
    if (bP) bP.addEventListener('click', abrirPasos);
    const bD = document.getElementById('widget-desconectar');
    if (bD) bD.addEventListener('click', async () => {
      bD.disabled = true;
      await desconectar();
      alCambiar();
      Orbita.app.avisar('Widget desconectado: el código viejo ya no sirve');
    });
  }

  // Hoja con los pasos y el botón para copiar el script
  function abrirPasos() {
    Orbita.app.abrirHoja('Widget del iPhone', () => `
      <ol class="widget-pasos">
        <li><strong>Instala Scriptable</strong> (gratis) desde la App Store.</li>
        <li><strong>Copia el script</strong> con el botón de abajo. En Scriptable toca <strong>+</strong>, pega y ponle de nombre <strong>Órbita</strong>. Toca el botón de reproducir para verlo.</li>
        <li><strong>Pantalla de inicio:</strong> mantén presionado un espacio vacío › <strong>Editar</strong> › <strong>Agregar widget</strong> › Scriptable › elige el tamaño. Luego mantén presionado el widget › <strong>Editar widget</strong> › Script: <strong>Órbita</strong>.</li>
        <li><strong>Elige qué muestra:</strong> en <strong>Parameter</strong> escribe una palabra: <strong>agenda</strong>, <strong>plata</strong>, <strong>pagos</strong>, <strong>tareas</strong>, <strong>meta</strong> o <strong>musica</strong>. Si lo dejas vacío, muestra la agenda. Puedes poner varios widgets, uno por tema.</li>
        <li><strong>Pantalla de bloqueo:</strong> mantén presionada la pantalla de bloqueo › <strong>Personalizar</strong> › toca la zona de widgets › Scriptable › elige el tamaño › Script: <strong>Órbita</strong> y la palabra en Parameter.</li>
      </ol>
      <button class="boton boton--principal" type="button" id="widget-copiar">Copiar script</button>
      <p class="nota" id="widget-estado" role="status" style="margin: 0">No compartas el script: tiene tu código. Si lo compartes por error, toca Desconectar y conecta de nuevo.</p>
      <textarea class="entrada widget-texto" id="widget-texto" readonly hidden aria-label="Script del widget"></textarea>`,
    async () => {
      const b = document.getElementById('widget-copiar');
      const estado = document.getElementById('widget-estado');
      const caja = document.getElementById('widget-texto');
      let texto = null;
      try { texto = await cargarScript(); } catch { estado.textContent = 'No se pudo cargar el script. Revisa tu internet.'; b.disabled = true; return; }
      b.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(texto);
          estado.textContent = 'Copiado. Ahora pégalo en Scriptable.';
          Orbita.app.avisar('Script copiado');
        } catch {
          // Si el celular no deja copiar solo, se muestra para copiarlo a mano
          caja.hidden = false;
          caja.value = texto;
          caja.focus();
          caja.select();
          estado.textContent = 'Mantén presionado el texto › Seleccionar todo › Copiar.';
        }
      });
    });
  }

  window.addEventListener('orbita:cambio', programar);
  window.addEventListener('orbita:nube', programar);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) programar(); });

  Orbita.widget = { resumen, actualizar, conectar, desconectar, bloqueAjustes, conectarAjustes, abrirPasos };
})();
