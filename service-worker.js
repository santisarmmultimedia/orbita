/* Órbita · service-worker.js
   Guarda los archivos de la app en el celular para que abra sin internet.
   IMPORTANTE: cada vez que cambies un archivo, sube el número de VERSION
   para que el iPhone descargue la versión nueva. */

const VERSION = 'orbita-v61';

const ARCHIVOS = [
  './',
  'index.html',
  'manifest.json',
  'css/colores.css',
  'css/base.css',
  'css/componentes.css',
  'js/datos.js',
  'js/iconos.js',
  'js/ajustes.js',
  'js/almacen.js',
  'js/calendario.js',
  'js/spotify.js',
  'js/wrapped.js',
  'js/asistente.js',
  'js/widget.js',
  'widget/orbita-scriptable.js',
  'js/formularios.js',
  'js/graficas.js',
  'js/bloques.js',
  'js/secciones/mi-dia.js',
  'js/secciones/agenda.js',
  'js/secciones/finanzas.js',
  'js/secciones/entretenimiento.js',
  'js/bienvenida.js',
  'js/inicio.js',
  'js/app.js',
  'js/nube.js',
  'iconos/icono-180.png',
  'iconos/icono-192.png',
  'iconos/icono-512.png'
];

// Al instalar: guardar todos los archivos
self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(ARCHIVOS)));
  self.skipWaiting();
});

// Al activar: borrar versiones viejas
self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys().then((nombres) =>
      Promise.all(nombres.filter((n) => n !== VERSION).map((n) => caches.delete(n)))
    )
  );
  self.clients.claim();
});

// Al pedir un archivo: primero internet (para tener lo más nuevo); si no hay, lo guardado
self.addEventListener('fetch', (evento) => {
  if (evento.request.method !== 'GET') return;
  const url = new URL(evento.request.url);
  // La librería de Firebase: se guarda la primera vez y luego se usa la guardada
  if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
    evento.respondWith(caches.open(VERSION).then((cache) => cache.match(evento.request).then((guardado) =>
      guardado || fetch(evento.request).then((r) => { if (r.ok) cache.put(evento.request, r.clone()); return r; }))));
    return;
  }
  // Lo demás que no es de Órbita (Google, Firebase, fotos de perfil…) pasa directo
  if (url.origin !== self.location.origin) return;
  evento.respondWith(
    fetch(evento.request, { cache: 'no-cache' }) // siempre pregunta si hay algo nuevo
      .then((respuesta) => {
        const copia = respuesta.clone();
        if (respuesta.ok && evento.request.url.startsWith(self.location.origin)) {
          caches.open(VERSION).then((cache) => cache.put(evento.request, copia));
        }
        return respuesta;
      })
      .catch(() => caches.match(evento.request).then((guardado) => guardado || caches.match('index.html')))
  );
});

// Tocar un aviso de pago abre la app
self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  evento.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ventanas) => {
      const abierta = ventanas.find((v) => 'focus' in v);
      return abierta ? abierta.focus() : self.clients.openWindow('./');
    })
  );
});
