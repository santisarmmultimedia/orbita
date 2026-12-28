/* Órbita · nube.js  (se carga como módulo)
   Inicio de sesión con Google y copia de tus datos en la nube (Firebase).
   Funciona "primero en el celular": todo se guarda aquí al instante y se sube cuando hay internet.
   Si usas Órbita en otro dispositivo con la misma cuenta, los cambios llegan solos. */

import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, updateProfile,
  reauthenticateWithPopup, reauthenticateWithRedirect, linkWithPopup, linkWithRedirect
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {
  getFirestore, collection, doc, setDoc, deleteDoc, getDocs, onSnapshot
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

// Datos públicos del proyecto (no son secretos: la seguridad la ponen las reglas de Firestore)
const firebaseConfig = {
  apiKey: 'AIzaSyAGvEGJcB4gI2Jbqiux8u_gniwTbjUy1Uo',
  authDomain: 'orbita-fd936.firebaseapp.com',
  projectId: 'orbita-fd936',
  storageBucket: 'orbita-fd936.firebasestorage.app',
  messagingSenderId: '11938771584',
  appId: '1:11938771584:web:31ef575efd2fa965732c65'
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
auth.languageCode = 'es';
const db = getFirestore(app);

const O = window.Orbita;
const PREFIJO = 'orbita:';
// Lo que es solo de este dispositivo no se sube
const NO_SUBIR = (k) => ['seccion', 'ultima-copia', 'avisados'].includes(k) || k.startsWith('nube-');

// Un nombre para este dispositivo (para no aplicarnos nuestros propios cambios)
let dispositivo = O.datos.leer('nube-dispositivo', null);
if (!dispositivo) { dispositivo = Math.random().toString(36).slice(2, 10); O.datos.guardar('nube-dispositivo', dispositivo); }

const estado = {
  usuario: null,
  listo: false,            // ya sabemos si hay sesión o no
  sincronizando: false,
  ultima: O.datos.leer('nube-ultima', null),
  error: null,
  pendientes: new Set(O.datos.leer('nube-pendientes', [])),
  aplicando: false,        // estamos escribiendo algo que llegó de la nube
  dejarDeEscuchar: null,
  temporizador: null
};

const avisarCambio = () => window.dispatchEvent(new CustomEvent('orbita:nube'));
const idDoc = (k) => encodeURIComponent(k);
const guardarPendientes = () => O.datos.guardar('nube-pendientes', [...estado.pendientes]);

// Claves de Órbita que sí se suben
function clavesLocales() {
  const lista = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(PREFIJO) && !NO_SUBIR(k.slice(PREFIJO.length))) lista.push(k.slice(PREFIJO.length));
  }
  return lista;
}

// ¿Este celular tiene datos tuyos de verdad? (no solo ajustes)
function hayDatosLocales() {
  return clavesLocales().some((k) => k.startsWith('c:') && (O.datos.leer(k, []) || []).length) || O.almacen.totalCuentas() > 0;
}

/* ---------- Subir ---------- */

function programarSubida() {
  clearTimeout(estado.temporizador);
  estado.temporizador = setTimeout(subirPendientes, 1500);
}

async function subirPendientes() {
  if (!estado.usuario || !estado.pendientes.size || !navigator.onLine) return;
  estado.sincronizando = true; avisarCambio();
  const uid = estado.usuario.uid;
  const lista = [...estado.pendientes];
  try {
    for (const k of lista) {
      const valor = localStorage.getItem(PREFIJO + k);
      const ref = doc(db, 'usuarios', uid, 'datos', idDoc(k));
      if (valor === null) await deleteDoc(ref);
      else await setDoc(ref, { clave: k, valor, actualizado: Date.now(), dispositivo });
      estado.pendientes.delete(k);
    }
    estado.ultima = Date.now();
    O.datos.guardar('nube-ultima', estado.ultima);
    estado.error = null;
  } catch (e) {
    estado.error = 'No se pudo subir. Lo intento de nuevo cuando haya internet.';
    console.warn('Nube:', e);
  }
  guardarPendientes();
  estado.sincronizando = false; avisarCambio();
}

// Lo llama datos.js cada vez que guardas algo
function marcar(clave) {
  if (estado.aplicando || NO_SUBIR(clave)) return;
  estado.pendientes.add(clave);
  guardarPendientes();
  if (estado.usuario) programarSubida();
}

/* ---------- Widget del iPhone: resumen público por código ---------- */

async function subirWidget(codigo, datos) {
  if (!estado.usuario) throw new Error('sin-sesion');
  await setDoc(doc(db, 'widgets', codigo), { uid: estado.usuario.uid, datos, act: Date.now() });
}

async function borrarWidget(codigo) {
  if (!estado.usuario) return;
  await deleteDoc(doc(db, 'widgets', codigo));
}

/* ---------- Bajar ---------- */

let redibujo = null;
function redibujar() {
  clearTimeout(redibujo);
  redibujo = setTimeout(() => {
    O.ajustes.cargar();
    // Si estás moviendo la pantalla, espera a que pares
    if (O.app.moviendo()) { redibujar(); return; }
    if (document.getElementById('fondo-hoja')) window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: { coleccion: 'nube' } }));
    else O.app.dibujar();
  }, 300);
}

function aplicar(clave, valor) {
  estado.aplicando = true;
  try {
    if (valor === null) localStorage.removeItem(PREFIJO + clave);
    else localStorage.setItem(PREFIJO + clave, valor);
  } finally { estado.aplicando = false; }
}

function escuchar(uid) {
  if (estado.dejarDeEscuchar) estado.dejarDeEscuchar();
  estado.dejarDeEscuchar = onSnapshot(collection(db, 'usuarios', uid, 'datos'), (foto) => {
    let cambio = false;
    foto.docChanges().forEach((c) => {
      const d = c.doc.data();
      if (!d || NO_SUBIR(d.clave)) return;
      if (d.dispositivo === dispositivo && c.type !== 'removed') return; // es nuestro propio cambio
      if (estado.pendientes.has(d.clave)) return;                        // tenemos algo más nuevo sin subir
      if (c.type === 'removed') aplicar(d.clave, null);
      else if (localStorage.getItem(PREFIJO + d.clave) !== d.valor) aplicar(d.clave, d.valor);
      else return;
      cambio = true;
    });
    if (cambio) { estado.ultima = Date.now(); O.datos.guardar('nube-ultima', estado.ultima); redibujar(); avisarCambio(); }
  }, (e) => { estado.error = 'No se pudo leer la nube.'; console.warn('Nube:', e); avisarCambio(); });
}

/* ---------- Primera vez con esta cuenta en este dispositivo ---------- */

async function unir(usuario) {
  const uid = usuario.uid;
  const yaUnido = O.datos.leer('nube-uid', null) === uid;
  if (yaUnido) { escuchar(uid); programarSubida(); return; }

  const nube = await getDocs(collection(db, 'usuarios', uid, 'datos'));
  const docs = nube.docs.map((d) => d.data()).filter((d) => d && !NO_SUBIR(d.clave));

  const subirTodo = () => {
    clavesLocales().forEach((k) => estado.pendientes.add(k));
    guardarPendientes();
    subirPendientes();
  };
  const bajarTodo = () => {
    clavesLocales().forEach((k) => aplicar(k, null));
    docs.forEach((d) => aplicar(d.clave, d.valor));
    estado.pendientes.clear(); guardarPendientes();
    redibujar();
  };
  const terminar = () => { O.datos.guardar('nube-uid', uid); escuchar(uid); avisarCambio(); };

  if (!docs.length) { subirTodo(); terminar(); return; }
  if (!hayDatosLocales()) { bajarTodo(); terminar(); return; }

  // Hay datos en los dos lados: que decida la persona
  const masNuevo = Math.max(...docs.map((d) => d.actualizado || 0));
  O.app.abrirHoja('¿Qué datos usamos?', () => `
    <p style="margin: 0">Ya tienes datos en la nube (guardados el ${new Date(masNuevo).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })}) y también en este dispositivo.</p>
    <button class="boton boton--principal" type="button" data-usar="nube">${O.icono('nube')} Usar los de la nube</button>
    <p class="nota" style="margin: 0">Lo de este dispositivo se reemplaza por lo de la nube.</p>
    <button class="boton" type="button" data-usar="aqui">${O.icono('celular')} Usar los de este dispositivo</button>
    <p class="nota" style="margin: 0">Lo de la nube se reemplaza por lo de aquí. Si no estás seguro, descarga antes una copia en Ajustes → Datos.</p>`,
  (hoja) => hoja.querySelectorAll('[data-usar]').forEach((b) => b.addEventListener('click', async () => {
    O.app.cerrarHoja();
    if (b.dataset.usar === 'nube') bajarTodo();
    else {
      for (const d of docs) if (localStorage.getItem(PREFIJO + d.clave) === null) await deleteDoc(doc(db, 'usuarios', uid, 'datos', idDoc(d.clave)));
      subirTodo();
    }
    terminar();
    O.app.avisar(b.dataset.usar === 'nube' ? 'Listo: usando tus datos de la nube' : 'Listo: tus datos de aquí quedaron en la nube');
  })));
}

/* ---------- Sesión ---------- */

async function entrar() {
  const proveedor = new GoogleAuthProvider();
  proveedor.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup(auth, proveedor);
  } catch (e) {
    // En algunos celulares la ventanita no abre: probamos yendo a la página de Google
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/web-storage-unsupported'].includes(e.code)) {
      await signInWithRedirect(auth, proveedor);
      return;
    }
    if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') {
      estado.error = 'No se pudo iniciar sesión (' + (e.code || 'error') + ').';
      avisarCambio();
    }
  }
}

/* ---------- Google Calendar (solo lectura) ---------- */

const PERMISO_CALENDARIO = 'https://www.googleapis.com/auth/calendar.readonly';

// Pide a Google el permiso para ver tu calendario y guarda la llave (dura ~1 hora)
async function conectarCalendario() {
  const p = new GoogleAuthProvider();
  p.addScope(PERMISO_CALENDARIO);
  if (O.datos.leer('nube-cal-escribir', false)) p.addScope('https://www.googleapis.com/auth/calendar.events'); // para copiar tus clases
  const u = auth.currentUser;
  const conGoogle = u && u.providerData.some((x) => x.providerId === 'google.com');
  if (u && u.email) p.setCustomParameters({ login_hint: u.email });
  try {
    const r = !u ? await signInWithPopup(auth, p) : conGoogle ? await reauthenticateWithPopup(u, p) : await linkWithPopup(u, p);
    return await guardarLlaveCalendario(r);
  } catch (e) {
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(e.code)) {
      O.datos.guardar('nube-cal-esperando', true); // al volver de Google, guardamos la llave
      if (!u) await signInWithRedirect(auth, p); else if (conGoogle) await reauthenticateWithRedirect(u, p); else await linkWithRedirect(u, p);
      return { ok: false, error: '' };
    }
    if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return { ok: false, error: '' };
    const textos = {
      'auth/user-mismatch': 'Elige la misma cuenta de Google con la que entraste a Órbita.',
      'auth/credential-already-in-use': 'Esa cuenta de Google ya está usada en otra cuenta de Órbita.',
      'auth/network-request-failed': 'Sin internet. Revisa tu conexión.'
    };
    return { ok: false, error: textos[e.code] || 'No se pudo conectar el calendario (' + (e.code || 'error') + ').' };
  }
}

async function guardarLlaveCalendario(r) {
  const c = r && GoogleAuthProvider.credentialFromResult(r);
  if (!c || !c.accessToken) return { ok: false, error: 'Google no dio permiso para ver el calendario. Marca la casilla del calendario al conectar.' };
  O.calendario.guardarToken(c.accessToken);
  return O.calendario.actualizar();
}

/* ---------- Con correo y contraseña ---------- */
// Errores de Firebase en palabras sencillas
const ERRORES_CORREO = {
  'auth/invalid-email': 'Ese correo no está bien escrito.',
  'auth/missing-email': 'Escribe tu correo.',
  'auth/missing-password': 'Escribe tu contraseña.',
  'auth/email-already-in-use': 'Ese correo ya tiene cuenta. Toca "Entrar".',
  'auth/weak-password': 'La contraseña debe tener mínimo 6 caracteres.',
  'auth/invalid-credential': 'Correo o contraseña incorrectos.',
  'auth/wrong-password': 'Correo o contraseña incorrectos.',
  'auth/user-not-found': 'No hay ninguna cuenta con ese correo. Toca "Crear cuenta".',
  'auth/user-disabled': 'Esta cuenta está desactivada.',
  'auth/too-many-requests': 'Muchos intentos. Espera unos minutos y vuelve a intentar.',
  'auth/network-request-failed': 'Sin internet. Revisa tu conexión.',
  'auth/operation-not-allowed': 'Entrar con correo aún no está activado en Firebase.'
};
const conCorreo = async (accion) => {
  try { await accion(); return { ok: true }; }
  catch (e) { return { ok: false, error: ERRORES_CORREO[e.code] || 'No se pudo (' + (e.code || 'error') + ').' }; }
};
const entrarCorreo = (correo, clave) => conCorreo(() => signInWithEmailAndPassword(auth, correo, clave));
const crearCuenta = (nombre, correo, clave) => conCorreo(async () => {
  const r = await createUserWithEmailAndPassword(auth, correo, clave);
  if (nombre) {
    await updateProfile(r.user, { displayName: nombre });
    O.ajustes.cambiar('nombre', nombre.split(' ')[0]);
    O.app.dibujar();
  }
});
const recuperar = (correo) => conCorreo(() => sendPasswordResetEmail(auth, correo));

// borrarAqui: además borra los datos de este dispositivo (quedan en la nube)
async function salir(borrarAqui) {
  if (O.widget) await O.widget.desconectar(); // el widget era de esa cuenta
  await subirPendientes();
  if (estado.dejarDeEscuchar) estado.dejarDeEscuchar();
  estado.dejarDeEscuchar = null;
  await signOut(auth);
  O.datos.borrar('nube-uid');
  if (O.calendario) O.calendario.desconectar(); // el calendario era de esa cuenta
  if (borrarAqui) {
    clavesLocales().forEach((k) => localStorage.removeItem(PREFIJO + k));
    location.reload();
  }
}

getRedirectResult(auth).then((r) => {
  // Volvimos de Google después de pedir el calendario
  if (r && O.datos.leer('nube-cal-esperando', false)) { O.datos.borrar('nube-cal-esperando'); guardarLlaveCalendario(r); }
}).catch((e) => { O.datos.borrar('nube-cal-esperando'); estado.error = 'No se pudo iniciar sesión (' + (e.code || 'error') + ').'; avisarCambio(); });

onAuthStateChanged(auth, (usuario) => {
  estado.usuario = usuario;
  estado.listo = true;
  avisarCambio();
  if (usuario) {
    // Si el nombre sigue siendo el de ejemplo, usamos tu primer nombre de Google
    if ((!O.ajustes.valores.nombre || O.ajustes.valores.nombre === 'Santi') && usuario.displayName && O.datos.leer('nube-uid', null) !== usuario.uid) {
      O.ajustes.cambiar('nombre', usuario.displayName.split(' ')[0]);
      O.app.dibujar(); // el saludo de arriba cambia
    }
    unir(usuario).catch((e) => { estado.error = 'No se pudo conectar con la nube.'; console.warn('Nube:', e); avisarCambio(); });
  }
});

window.addEventListener('online', () => { estado.error = null; subirPendientes(); });

O.nube = {
  get usuario() { return estado.usuario; },
  get estado() { return estado; },
  entrar, entrarCorreo, crearCuenta, recuperar, salir, marcar, subirAhora: subirPendientes, conectarCalendario, subirWidget, borrarWidget
};
avisarCambio();
