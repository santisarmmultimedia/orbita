// Órbita · widget para Scriptable (iPhone)
// Un widget por tema. Al agregarlo: mantén presionado › Editar widget › Parameter, y escribe:
//   agenda · plata · pagos · tareas · meta · musica   (vacío = agenda)
// Sirve en inicio (pequeño, mediano; grande para agenda) y en bloqueo (rectangular, redondo, en línea).
// No compartas este script: tiene tu código. Si se filtra, en Órbita › Ajustes toca Desconectar.

const CODIGO = '__CODIGO__';
const PROYECTO = 'orbita-fd936';
const URL_APP = 'https://santisarmmultimedia.github.io/orbita/';

const C = { fondo: '#10122A', texto: '#EEF0FF', suave: '#9AA0C4', alerta: '#FF9A8A' };
// Cada tema tiene un solo color y un ícono
const TEMAS = {
  agenda: { nombre: 'Agenda', color: '#7FA8FF', icono: 'calendar' },
  plata: { nombre: 'Plata libre', color: '#5EE0C8', icono: 'dollarsign.circle.fill' },
  pagos: { nombre: 'Próximo pago', color: '#FF9A8A', icono: 'creditcard.fill' },
  tareas: { nombre: 'Tareas', color: '#B3A6FF', icono: 'checkmark.circle.fill' },
  meta: { nombre: 'Meta', color: '#FFD08A', icono: 'target' },
  musica: { nombre: 'Música', color: '#F59ECF', icono: 'music.note' }
};
// Ícono de cada tipo de pago
const ICONO_PAGO = { tarjeta: 'creditcard.fill', prestamo: 'building.columns.fill', servicio: 'bolt.fill', suscripcion: 'play.rectangle.fill', persona: 'person.fill', otro: 'clock.fill' };
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const col = (h, a = 1) => new Color(h, a);
const fm = FileManager.local();
const CACHE = fm.joinPath(fm.documentsDirectory(), 'orbita-widget.json');

// El tema que escribiste en Parameter (sin importar mayúsculas ni tildes)
function temaDe(p) {
  const t = String(p || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const alias = { dinero: 'plata', libre: 'plata', pago: 'pagos', deudas: 'pagos', tarea: 'tareas', metas: 'meta', ahorro: 'meta', spotify: 'musica', horario: 'agenda', clases: 'agenda' };
  return TEMAS[t] ? t : alias[t] || 'agenda';
}

/* ---------- Datos ---------- */

async function cargar() {
  if (!/^[0-9a-f]{32}$/.test(CODIGO)) return { error: 'Copia el script otra vez desde Órbita › Ajustes › Widget.' };
  try {
    const r = new Request(`https://firestore.googleapis.com/v1/projects/${PROYECTO}/databases/(default)/documents/widgets/${CODIGO}`);
    r.timeoutInterval = 10;
    const j = await r.loadJSON();
    const estado = r.response ? r.response.statusCode : 0;
    if (estado === 404) { if (fm.fileExists(CACHE)) fm.remove(CACHE); return { error: 'Widget desconectado. Conéctalo de nuevo en Órbita › Ajustes.' }; }
    if (estado === 403) return { error: 'Falta permiso en Firebase (reglas del widget).' };
    const s = j && j.fields && j.fields.datos && j.fields.datos.stringValue;
    if (s) {
      const d = JSON.parse(s);
      d.act = Number(j.fields.act && (j.fields.act.integerValue || j.fields.act.doubleValue)) || Date.now();
      fm.writeString(CACHE, JSON.stringify(d));
      return d;
    }
  } catch (e) { /* sin internet: uso lo último guardado */ }
  if (fm.fileExists(CACHE)) { try { return JSON.parse(fm.readString(CACHE)); } catch (e) { /* nada */ } }
  return { error: 'Sin datos todavía. Abre Órbita con internet.' };
}

/* ---------- Ayudas ---------- */

const pad = (n) => String(n).padStart(2, '0');
const fechaTxt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function aFecha(f, h) {
  const [y, m, d] = f.split('-').map(Number);
  const [hh, mm] = (h || '00:00').split(':').map(Number);
  return new Date(y, m - 1, d, hh || 0, mm || 0);
}
const aMin = (h) => { const [a, b] = (h || '0:0').split(':').map(Number); return a * 60 + (b || 0); };
const miles = (n) => Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const plata = (n, D) => D.ocultos ? '$ •••' : (n < 0 ? '-' : '') + '$ ' + miles(n);
function plataCorta(n, D) {
  if (D.ocultos) return '$ •••';
  const a = Math.abs(n);
  if (a >= 1e6) return '$ ' + (n / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace('.0', '').replace('.', ',') + ' M';
  if (a >= 1e4) return '$ ' + Math.round(n / 1000) + ' mil';
  return plata(n, D);
}
function hora(h) {
  if (!h) return '';
  const [H, M] = h.split(':').map(Number);
  return `${H % 12 || 12}${M ? ':' + pad(M) : ''} ${H < 12 ? 'a. m.' : 'p. m.'}`;
}
const diasHasta = (f) => Math.round((aFecha(f) - aFecha(fechaTxt(new Date()))) / 864e5);
function cuando(f) {
  if (!f) return '';
  const d = diasHasta(f);
  if (d < 0) return 'vencido';
  if (d === 0) return 'hoy';
  if (d === 1) return 'mañana';
  return `en ${d} días`;
}
const tiempo = (m) => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`;
const tiempoCorto = (m) => m >= 60 ? `${Math.round(m / 60)}h` : `${m}m`;
const hoyTxt = () => fechaTxt(new Date());
const fechaBonita = (d) => `${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}`;
const todoHoy = (D) => ((D.dias || {})[hoyTxt()] || []);
function deHoy(D) {
  const ahora = new Date();
  return todoHoy(D).filter((x) => !x.h || aFecha(hoyTxt(), x.f || x.h) >= ahora);
}
function proximo(D) {
  const ahora = new Date();
  for (let i = 0; i < 8; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const f = fechaTxt(d);
    const x = ((D.dias || {})[f] || []).find((y) => y.h && aFecha(f, y.f || y.h) >= ahora);
    if (x) {
      const empieza = aFecha(f, x.h), termina = aFecha(f, x.f || x.h);
      return Object.assign({ fecha: f, dentro: i, enCurso: empieza <= ahora, faltan: Math.round((empieza - ahora) / 60000), quedan: Math.round((termina - ahora) / 60000), dura: Math.max(1, Math.round((termina - empieza) / 60000)) }, x);
    }
  }
  return null;
}
function cuandoItem(x) {
  if (x.enCurso) return `ahora · quedan ${tiempo(Math.max(1, x.quedan))}`;
  if (x.dentro === 0) return x.faltan <= 120 ? `en ${tiempo(x.faltan)}` : `hoy ${hora(x.h)}`;
  return `${x.dentro === 1 ? 'mañana' : DIAS[aFecha(x.fecha).getDay()]} ${hora(x.h)}`;
}
// Cuánto falta (se llena en las 3 horas antes, o mientras pasa)
function avance(x) {
  if (!x) return 0;
  if (x.enCurso) return 1 - Math.max(0, x.quedan) / x.dura;
  return x.dentro === 0 ? 1 - Math.min(180, x.faltan) / 180 : 0;
}

/* ---------- Piezas ---------- */

function txt(st, s, o = {}) {
  const t = st.addText(String(s));
  const tam = o.tam || 13;
  t.font = o.peso === 'heavy' ? Font.heavyRoundedSystemFont(tam) : o.peso === 'bold' ? Font.boldRoundedSystemFont(tam) : o.peso === 'medium' ? Font.mediumRoundedSystemFont(tam) : o.peso === 'regular' ? Font.regularRoundedSystemFont(tam) : Font.semiboldRoundedSystemFont(tam);
  t.textColor = col(o.color || C.texto, o.alfa || 1);
  t.lineLimit = o.lineas || 1;
  t.minimumScaleFactor = o.escala || 0.7;
  return t;
}
function icono(st, nombre, color, tam = 11) {
  const s = SFSymbol.named(nombre);
  if (!s) return null;
  s.applyFont(Font.semiboldSystemFont(tam));
  const i = st.addImage(s.image);
  i.imageSize = new Size(tam + 2, tam + 2);
  i.tintColor = col(color);
  return i;
}
function fila(st) { const f = st.addStack(); f.layoutHorizontally(); f.centerAlignContent(); return f; }
function columna(st) { const c = st.addStack(); c.layoutVertically(); return c; }
// Arriba: ícono del color del tema y el nombre en gris
function cabecera(st, T, derecha) {
  const f = fila(st);
  icono(f, T.icono, T.color, 12);
  f.addSpacer(4);
  txt(f, T.nombre.toUpperCase(), { tam: 12, peso: 'bold', color: C.suave });
  f.addSpacer();
  if (derecha) txt(f, derecha, { tam: 12, peso: 'medium', color: C.suave });
  return f;
}
function lienzo(ancho, alto) {
  const dc = new DrawContext();
  dc.size = new Size(ancho, alto);
  dc.opaque = false;
  dc.respectScreenScale = true;
  return dc;
}
function rectRedondo(dc, x, y, w, h, r, color) {
  const p = new Path();
  p.addRoundedRect(new Rect(x, y, w, h), r, r);
  dc.addPath(p); dc.setFillColor(color); dc.fillPath();
}
function arco(dc, cx, cy, r, hasta, color, grosor) {
  if (hasta <= 0) return;
  const p = new Path();
  const pasos = Math.max(2, Math.ceil(hasta * 120));
  for (let i = 0; i <= pasos; i++) {
    const a = -Math.PI / 2 + 2 * Math.PI * hasta * i / pasos;
    const pt = new Point(cx + r * Math.cos(a), cy + r * Math.sin(a));
    if (i) p.addLine(pt); else p.move(pt);
  }
  dc.addPath(p); dc.setStrokeColor(color); dc.setLineWidth(grosor); dc.strokePath();
}
function anillo(p, tam, color, grosor, fondoAlfa) {
  const dc = lienzo(tam, tam);
  const r = tam / 2 - grosor / 2 - 1;
  arco(dc, tam / 2, tam / 2, r, 1, new Color('#FFFFFF', fondoAlfa || 0.1), grosor);
  arco(dc, tam / 2, tam / 2, r, Math.min(1, p), new Color(color), grosor);
  return dc.getImage();
}
function barra(ancho, alto, p, color, fondoAlfa) {
  const dc = lienzo(ancho, alto);
  rectRedondo(dc, 0, 0, ancho, alto, alto / 2, new Color('#FFFFFF', fondoAlfa || 0.1));
  if (p > 0) rectRedondo(dc, 0, 0, Math.max(alto, ancho * Math.min(1, p)), alto, alto / 2, new Color(color));
  return dc.getImage();
}
function imagen(st, img, w, h) { const i = st.addImage(img); i.imageSize = new Size(w, h); return i; }

// Línea del día en un solo color: lo que ya pasó, más suave
function lineaDia(D, color, ancho) {
  const alto = 26;
  const lista = todoHoy(D).filter((x) => x.h);
  const ahora = new Date();
  const ya = ahora.getHours() * 60 + ahora.getMinutes();
  let ini = Math.min(8 * 60, ...lista.map((x) => aMin(x.h)), ya);
  let fin = Math.max(20 * 60, ...lista.map((x) => aMin(x.f || x.h) + (x.f ? 0 : 30)), ya + 30);
  ini = Math.max(0, Math.floor(ini / 60) * 60);
  fin = Math.min(24 * 60, Math.ceil(fin / 60) * 60);
  const dc = lienzo(ancho, alto);
  const pista = 8, y0 = 3;
  const X = (m) => 3 + (ancho - 6) * (m - ini) / (fin - ini);
  rectRedondo(dc, 3, y0, ancho - 6, pista, pista / 2, new Color('#FFFFFF', 0.08));
  lista.forEach((x) => {
    const a = aMin(x.h), b = x.f ? aMin(x.f) : a + 30;
    rectRedondo(dc, X(a), y0, Math.max(5, X(b) - X(a) - 2), pista, pista / 2, new Color(color, b <= ya ? 0.3 : 0.9));
  });
  rectRedondo(dc, X(ya) - 1, 0, 2, pista + 6, 1, new Color('#FFFFFF', 0.9));
  dc.setFont(Font.mediumRoundedSystemFont(9));
  dc.setTextColor(new Color('#FFFFFF', 0.45));
  const etq = (m) => { const h = Math.floor(m / 60) % 24; return `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`; };
  dc.setTextAlignedLeft(); dc.drawTextInRect(etq(ini), new Rect(2, y0 + pista + 4, 30, 12));
  dc.setTextAlignedRight(); dc.drawTextInRect(etq(fin), new Rect(ancho - 32, y0 + pista + 4, 30, 12));
  return dc.getImage();
}
function barrasMusica(D, color, ancho, alto) {
  const dias = (D.musica && D.musica.dias) || [];
  const dc = lienzo(ancho, alto);
  const max = Math.max(1, ...dias);
  const n = 7, hueco = 4, w = (ancho - hueco * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const v = dias[i] || 0;
    const h = Math.max(3, (alto - 1) * v / max);
    rectRedondo(dc, i * (w + hueco), alto - h, w, h, Math.min(3, w / 2), new Color(color, i === n - 1 ? 1 : v ? 0.55 : 0.15));
  }
  return dc.getImage();
}
function viejo(st, D) {
  if (D.act && Date.now() - D.act > 2 * 864e5) { st.addSpacer(4); txt(st, 'Abre Órbita para actualizar', { tam: 12, color: C.alerta }); }
}

/* ---------- Temas (inicio) ---------- */

function agenda(w, D, fam, T) {
  const x = proximo(D);
  cabecera(w, T, fam === 'small' ? null : fechaBonita(new Date()));
  w.addSpacer();
  if (x) {
    txt(w, x.t, { tam: fam === 'small' ? 17 : 19, peso: 'bold', lineas: fam === 'small' ? 3 : 2 });
    w.addSpacer(4);
    txt(w, cuandoItem(x), { tam: 12, peso: 'semibold', color: T.color });
    if (x.l && fam !== 'small') txt(w, x.l, { tam: 12, color: C.suave });
  } else {
    txt(w, 'Día libre', { tam: 18, peso: 'bold' });
    txt(w, 'Nada en la agenda', { tam: 12, color: C.suave });
  }
  if (fam !== 'small') { w.addSpacer(8); imagen(w, lineaDia(D, T.color, 332), 332, 26); }
  if (fam === 'large') {
    w.addSpacer(16);
    const resto = deHoy(D).filter((y) => !(x && x.dentro === 0 && y.t === x.t && y.h === x.h)).slice(0, 6);
    txt(w, resto.length ? 'DESPUÉS, HOY' : 'HOY NO HAY MÁS', { tam: 12, peso: 'bold', color: C.suave });
    resto.forEach((y) => {
      w.addSpacer(8);
      const f = fila(w);
      const h = f.addStack(); h.size = new Size(70, 0);
      txt(h, y.h ? hora(y.h) : 'Todo el día', { tam: 12, color: C.suave, peso: 'medium' });
      txt(f, y.t, { tam: 14, peso: 'semibold' });
      f.addSpacer();
    });
    w.addSpacer();
  }
  viejo(w, D);
}

function plataT(w, D, fam, T) {
  cabecera(w, T);
  w.addSpacer();
  const total = (D.bolsillos || []).reduce((a, x) => a + x[1], 0);
  if (fam === 'small') {
    txt(w, plataCorta(D.libre, D), { tam: 28, peso: 'heavy', escala: 0.4 });
    w.addSpacer(4);
    txt(w, `de ${plataCorta(total, D)} en total`, { tam: 12, color: C.suave });
  } else {
    const f = fila(w);
    const c = columna(f);
    txt(c, plata(D.libre, D), { tam: 28, peso: 'heavy', escala: 0.4 });
    txt(c, 'para gastar sin problema', { tam: 12, color: C.suave });
    f.addSpacer(16);
    const lista = columna(f);
    lista.size = new Size(130, 0);
    (D.bolsillos || []).filter((x) => x[2] !== 'libre').slice(0, 3).forEach((x, i) => {
      if (i) lista.addSpacer(4);
      const r = fila(lista);
      txt(r, x[0], { tam: 12, color: C.suave }); r.addSpacer();
      txt(r, plataCorta(x[1], D), { tam: 12, peso: 'semibold' });
    });
  }
  w.addSpacer();
  viejo(w, D);
}

function pagosT(w, D, fam, T) {
  const lista0 = D.pagos || [];
  cabecera(w, lista0[0] ? Object.assign({}, T, { icono: ICONO_PAGO[lista0[0].k] || T.icono, nombre: lista0[0].k === 'tarjeta' ? 'Pago de tarjeta' : T.nombre }) : T);
  w.addSpacer();
  const lista = D.pagos || [];
  const p = lista[0];
  if (!p) { txt(w, 'Nada pendiente', { tam: 18, peso: 'bold' }); txt(w, 'Sin pagos a la vista', { tam: 12, color: C.suave }); w.addSpacer(); return; }
  const colorCuando = !p.sf && diasHasta(p.f) <= 1 ? C.alerta : C.suave;
  if (fam === 'small') {
    txt(w, p.n, { tam: 16, peso: 'bold', lineas: 2 });
    w.addSpacer(4);
    txt(w, plataCorta(p.m, D), { tam: 18, peso: 'heavy', escala: 0.5 });
    txt(w, (p.sf ? 'sin fecha fija' : cuando(p.f)), { tam: 12, peso: 'semibold', color: colorCuando });
  } else {
    const f = fila(w);
    const c = columna(f);
    txt(c, p.n, { tam: 16, peso: 'bold', lineas: 2 });
    txt(c, plata(p.m, D), { tam: 22, peso: 'heavy', escala: 0.5 });
    txt(c, (p.sf ? 'sin fecha fija' : cuando(p.f)), { tam: 12, peso: 'semibold', color: colorCuando });
    f.addSpacer(16);
    const otros = columna(f);
    otros.size = new Size(130, 0);
    lista.slice(1, 4).forEach((q, i) => {
      if (i) otros.addSpacer(8);
      txt(otros, q.n, { tam: 12, peso: 'semibold' });
      txt(otros, `${plataCorta(q.m, D)} · ${(q.sf ? 'sin fecha' : cuando(q.f))}`, { tam: 12, color: C.suave });
    });
    if (lista.length < 2) txt(otros, 'Es el único pago', { tam: 12, color: C.suave });
  }
  w.addSpacer();
  viejo(w, D);
}

function tareasT(w, D, fam, T) {
  cabecera(w, T);
  w.addSpacer();
  const lista = D.tareas || [];
  const n = lista.length;
  const f = fila(w);
  const c = columna(f);
  if (fam !== 'small') c.size = new Size(88, 0);
  txt(c, String(n), { tam: 40, peso: 'heavy' });
  txt(c, n === 1 ? 'pendiente' : n ? 'pendientes' : '¡Al día!', { tam: 12, color: C.suave });
  if (fam === 'small') {
    w.addSpacer();
    if (lista[0]) txt(w, lista[0].t, { tam: 12, peso: 'semibold', lineas: 2 });
  } else {
    f.addSpacer(16);
    const l = columna(f);
    lista.slice(0, 4).forEach((t, i) => {
      if (i) l.addSpacer(4);
      const r = fila(l);
      icono(r, 'circle', T.color, 8); r.addSpacer(8);
      txt(r, t.t, { tam: 14, peso: 'semibold', escala: 0.9 });
      r.addSpacer();
      if (t.f) txt(r, cuando(t.f), { tam: 12, color: cuando(t.f) === 'vencido' ? C.alerta : C.suave });
    });
    if (!n) txt(l, 'No tienes tareas pendientes', { tam: 12, color: C.suave });
    w.addSpacer();
  }
  viejo(w, D);
}

function metaT(w, D, fam, T) {
  if (!D.meta || !D.meta.p) { cabecera(w, T); w.addSpacer(); txt(w, 'Sin meta', { tam: 18, peso: 'bold' }); txt(w, 'Crea una en Órbita', { tam: 12, color: C.suave }); w.addSpacer(); return; }
  const pct = D.meta.a / D.meta.p;
  const tam = fam === 'small' ? 56 : 100;
  const dibujarAro = (st) => {
    const aro = st.addStack();
    aro.size = new Size(tam, tam);
    aro.backgroundImage = anillo(pct, tam, T.color, fam === 'small' ? 7 : 9);
    aro.centerAlignContent();
    aro.addSpacer(); txt(aro, `${Math.round(pct * 100)}%`, { tam: fam === 'small' ? 16 : 24, peso: 'heavy' }); aro.addSpacer();
  };
  if (fam === 'small') {
    cabecera(w, T);
    w.addSpacer();
    dibujarAro(w);
    w.addSpacer(6);
    txt(w, D.meta.n, { tam: 14, peso: 'bold', lineas: 1, escala: 0.8 });
    if (!D.ocultos) txt(w, `Faltan ${plataCorta(D.meta.p - D.meta.a, D)}`, { tam: 12, peso: 'semibold', color: T.color });
  } else {
    const f = fila(w);
    dibujarAro(f);
    f.addSpacer(16);
    const c = columna(f);
    txt(c, 'META', { tam: 12, peso: 'bold', color: C.suave });
    txt(c, D.meta.n, { tam: 16, peso: 'bold', lineas: 2 });
    c.addSpacer(4);
    txt(c, D.ocultos ? 'Vas muy bien' : `${plataCorta(D.meta.a, D)} de ${plataCorta(D.meta.p, D)}`, { tam: 12, color: C.suave });
    if (!D.ocultos) txt(c, `Faltan ${plataCorta(D.meta.p - D.meta.a, D)}`, { tam: 12, peso: 'semibold', color: T.color });
    f.addSpacer();
  }
  viejo(w, D);
}

function musicaT(w, D, fam, T) {
  cabecera(w, T, fam === 'small' ? null : 'últimos 7 días');
  w.addSpacer();
  if (!D.musica) { txt(w, 'Sin Spotify', { tam: 18, peso: 'bold' }); txt(w, 'Conéctalo en Órbita', { tam: 12, color: C.suave }); w.addSpacer(); return; }
  const m = D.musica.min;
  const total = m >= 60 ? `${Math.floor(m / 60)} h ${pad(m % 60)}` : `${m} min`;
  if (fam === 'small') {
    txt(w, total, { tam: 28, peso: 'heavy', escala: 0.5 });
    txt(w, 'de música', { tam: 12, color: C.suave });
    w.addSpacer(8);
    imagen(w, barrasMusica(D, T.color, 142, 30), 142, 30);
  } else {
    const f = fila(w);
    const c = columna(f);
    txt(c, total, { tam: 28, peso: 'heavy', escala: 0.5 });
    txt(c, 'de música', { tam: 12, color: C.suave });
    if (D.musica.art) { c.addSpacer(8); txt(c, D.musica.art, { tam: 12, peso: 'semibold', color: T.color }); txt(c, 'tu artista del mes', { tam: 12, color: C.suave }); }
    f.addSpacer(16);
    imagen(f, barrasMusica(D, T.color, 150, 60), 150, 60);
  }
  w.addSpacer();
  viejo(w, D);
}

/* ---------- Pantalla de bloqueo ---------- */

function bloqueoRect(w, D, tema, T) {
  const f = fila(w);
  icono(f, T.icono, '#FFFFFF', 11); f.addSpacer(4);
  const x = proximo(D);
  if (tema === 'agenda') {
    txt(f, x ? cuandoItem(x).split(' · ')[0] : 'Agenda', { tam: 12, peso: 'heavy', color: '#FFFFFF' });
    txt(w, x ? x.t : 'Día libre', { tam: 14, peso: 'bold', color: '#FFFFFF' });
    if (x && x.dentro === 0) { w.addSpacer(3); imagen(w, barra(150, 4, avance(x), '#FFFFFF', 0.3), 150, 4); }
    else if (x && x.l) txt(w, x.l, { tam: 12, color: '#FFFFFF', alfa: 0.7 });
  } else if (tema === 'plata') {
    txt(f, 'Plata libre', { tam: 12, peso: 'heavy', color: '#FFFFFF' });
    txt(w, plata(D.libre, D), { tam: 20, peso: 'heavy', color: '#FFFFFF', escala: 0.5 });
  } else if (tema === 'pagos') {
    const p = (D.pagos || [])[0];
    txt(f, p ? (p.sf ? 'sin fecha' : cuando(p.f)) : 'Pagos', { tam: 12, peso: 'heavy', color: '#FFFFFF' });
    txt(w, p ? p.n : 'Nada pendiente', { tam: 14, peso: 'bold', color: '#FFFFFF' });
    if (p) txt(w, plata(p.m, D), { tam: 12, color: '#FFFFFF', alfa: 0.7 });
  } else if (tema === 'tareas') {
    const l = D.tareas || [];
    txt(f, l.length ? `${l.length} pendiente${l.length > 1 ? 's' : ''}` : 'Tareas', { tam: 12, peso: 'heavy', color: '#FFFFFF' });
    txt(w, l[0] ? l[0].t : 'Todo al día', { tam: 14, peso: 'bold', color: '#FFFFFF', lineas: 2 });
  } else if (tema === 'meta') {
    const m = D.meta && D.meta.p ? D.meta : null;
    txt(f, m ? `${Math.round(m.a / m.p * 100)}%` : 'Meta', { tam: 12, peso: 'heavy', color: '#FFFFFF' });
    txt(w, m ? m.n : 'Sin meta', { tam: 14, peso: 'bold', color: '#FFFFFF' });
    if (m) { w.addSpacer(3); imagen(w, barra(150, 4, m.a / m.p, '#FFFFFF', 0.3), 150, 4); }
  } else {
    txt(f, 'Música', { tam: 12, peso: 'heavy', color: '#FFFFFF' });
    const m = D.musica ? D.musica.min : 0;
    txt(w, D.musica ? (m >= 60 ? `${Math.floor(m / 60)} h ${pad(m % 60)} esta semana` : `${m} min esta semana`) : 'Sin Spotify', { tam: 14, peso: 'bold', color: '#FFFFFF' });
  }
}

function bloqueoRedondo(w, D, tema) {
  w.addAccessoryWidgetBackground = true;
  let p = 0, centro = '', abajo = '';
  const x = proximo(D);
  if (tema === 'agenda') {
    if (x && x.dentro === 0) { p = avance(x); centro = tiempoCorto(Math.max(1, x.enCurso ? x.quedan : x.faltan)); abajo = x.enCurso ? 'queda' : 'falta'; }
    else { centro = x ? DIAS[aFecha(x.fecha).getDay()] : 'libre'; abajo = x ? 'próximo' : 'hoy'; }
  } else if (tema === 'meta') {
    if (D.meta && D.meta.p) { p = D.meta.a / D.meta.p; centro = `${Math.round(p * 100)}%`; } else centro = '0%';
    abajo = 'meta';
  } else if (tema === 'tareas') { centro = String((D.tareas || []).length); abajo = 'tareas'; }
  else if (tema === 'pagos') { const q = (D.pagos || [])[0]; centro = q ? (diasHasta(q.f) <= 0 ? 'hoy' : `${diasHasta(q.f)}d`) : '0'; abajo = 'pago'; }
  else if (tema === 'plata') { centro = D.ocultos ? '•••' : plataCorta(D.libre, D).replace('$ ', '').replace(' mil', 'k').replace(' M', 'M'); abajo = 'libre'; }
  else { const m = D.musica ? D.musica.min : 0; centro = m >= 60 ? `${Math.round(m / 60)}h` : `${m}m`; abajo = 'música'; }
  w.backgroundImage = anillo(p, 60, '#FFFFFF', 5, 0.25);
  const c = columna(w);
  const a = fila(c); a.addSpacer(); txt(a, centro, { tam: 15, peso: 'heavy', color: '#FFFFFF', escala: 0.5 }); a.addSpacer();
  const b = fila(c); b.addSpacer(); txt(b, abajo, { tam: 8, color: '#FFFFFF', alfa: 0.8 }); b.addSpacer();
}

function bloqueoLinea(w, D, tema) {
  const x = proximo(D);
  const p = (D.pagos || [])[0];
  const textos = {
    agenda: x ? `${x.t} · ${cuandoItem(x).split(' · ')[0]}` : 'Día libre',
    plata: `Libre: ${plata(D.libre, D)}`,
    pagos: p ? `${p.n} · ${cuando(p.f)}` : 'Sin pagos',
    tareas: `${(D.tareas || []).length} tareas pendientes`,
    meta: D.meta && D.meta.p ? `${D.meta.n} · ${Math.round(D.meta.a / D.meta.p * 100)}%` : 'Sin meta',
    musica: D.musica ? `${D.musica.min} min de música` : 'Sin Spotify'
  };
  const t = w.addText(textos[tema] || textos.agenda);
  t.font = Font.semiboldSystemFont(12);
}

function errorWidget(w, mensaje, familia) {
  if (familia && familia.startsWith('accessory')) { txt(w, 'Órbita', { tam: 12, peso: 'bold', color: '#FFFFFF' }); txt(w, 'Abre Scriptable', { tam: 11, color: '#FFFFFF' }); return; }
  const f = fila(w);
  icono(f, 'exclamationmark.circle.fill', C.alerta, 12); f.addSpacer(4);
  txt(f, 'ÓRBITA', { tam: 12, peso: 'bold', color: C.suave });
  w.addSpacer();
  txt(w, mensaje, { tam: 14, peso: 'semibold', lineas: 4 });
  w.addSpacer();
}

/* ---------- Armar ---------- */

const DIBUJAR = { agenda, plata: plataT, pagos: pagosT, tareas: tareasT, meta: metaT, musica: musicaT };

async function armar(familia, tema) {
  const D = await cargar();
  const T = TEMAS[tema];
  const w = new ListWidget();
  w.url = URL_APP;
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  if (!familia.startsWith('accessory')) { w.backgroundColor = col(C.fondo); w.setPadding(16, 16, 16, 16); }
  if (D.error) { errorWidget(w, D.error, familia); return w; }
  if (familia === 'accessoryRectangular') bloqueoRect(w, D, tema, T);
  else if (familia === 'accessoryCircular') bloqueoRedondo(w, D, tema);
  else if (familia === 'accessoryInline') bloqueoLinea(w, D, tema);
  else DIBUJAR[tema](w, D, familia === 'extraLarge' ? 'large' : familia, T);
  return w;
}

if (config.runsInWidget) {
  Script.setWidget(await armar(config.widgetFamily || 'small', temaDe(args.widgetParameter)));
} else {
  // Abriste el script en Scriptable: eliges qué tema y qué tamaño ver
  const a = new Alert();
  a.title = 'Órbita';
  a.message = '¿Qué widget quieres ver?';
  const temas = Object.keys(TEMAS);
  temas.forEach((t) => a.addAction(TEMAS[t].nombre));
  a.addCancelAction('Cerrar');
  const i = await a.presentSheet();
  if (i >= 0) {
    const b = new Alert();
    b.title = TEMAS[temas[i]].nombre;
    b.message = '¿Qué tamaño?';
    ['Pequeño', 'Mediano', 'Grande', 'Bloqueo rectangular', 'Bloqueo redondo'].forEach((x) => b.addAction(x));
    b.addCancelAction('Cerrar');
    const j = await b.presentSheet();
    const familias = ['small', 'medium', 'large', 'accessoryRectangular', 'accessoryCircular'];
    if (j >= 0) {
      const w = await armar(familias[j], temas[i]);
      if (j === 0) await w.presentSmall();
      else if (j === 2) await w.presentLarge();
      else if (j === 3) await w.presentAccessoryRectangular();
      else if (j === 4) await w.presentAccessoryCircular();
      else await w.presentMedium();
    }
  }
}
Script.complete();
