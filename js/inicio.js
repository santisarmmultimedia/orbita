/* Órbita · inicio.js
   Pantalla de inicio de sesión (como en el prototipo).
   Sale al abrir la app si no has iniciado sesión y no elegiste "Usar sin cuenta".
   Al cerrar sesión vuelve a salir. */

window.Orbita = window.Orbita || {};

Orbita.inicio = {
  visible() { return Boolean(document.getElementById('inicio')); },

  // ¿Hay que mostrarla al abrir? (sin esperar a la nube, para que no parpadee)
  mostrarSiHaceFalta() {
    const D = Orbita.datos;
    if (D.leer('nube-uid', null) || D.leer('nube-sin-cuenta', false)) return false;
    this.mostrar();
    return true;
  },

  mostrar() {
    if (this.visible()) return;
    const capa = document.createElement('div');
    capa.id = 'inicio';
    capa.className = 'inicio';
    capa.setAttribute('role', 'dialog');
    capa.setAttribute('aria-modal', 'true');
    capa.setAttribute('aria-labelledby', 'inicio-titulo');
    capa.innerHTML = `
      <div class="inicio__estrellas" aria-hidden="true"></div>
      <div class="inicio__caja">
        <div class="inicio__centro">
          <svg class="inicio__icono" viewBox="0 0 80 80" aria-hidden="true">
            <defs>
              <linearGradient id="ini-fondo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a2f8f"/><stop offset="1" stop-color="#17133d"/></linearGradient>
              <linearGradient id="ini-planeta" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c4b5fd"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient>
            </defs>
            <rect width="80" height="80" rx="20" fill="url(#ini-fondo)"/>
            <circle cx="40" cy="40" r="11" fill="url(#ini-planeta)"/>
            <g class="inicio__orbita"><ellipse cx="40" cy="40" rx="24" ry="9" fill="none" stroke="#22d3ee" stroke-width="3.2" transform="rotate(-22 40 40)"/>
            <circle cx="58" cy="29" r="4" fill="#f472b6"/></g>
          </svg>
          <h1 class="inicio__titulo" id="inicio-titulo">Órbita</h1>
          <p class="inicio__frase">Tu horario, tus finanzas, tu entretenimiento y tus recuerdos en un solo lugar.</p>
        </div>
        <button class="inicio__google" type="button" id="inicio-google">
          <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-5 2.3-8.2 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>
          <span>Continuar con Google</span></button>
        <p class="inicio__error" id="inicio-error" role="alert"></p>
        <div class="inicio__division"><span>o con tu correo</span></div>
        <div id="inicio-form"></div>
        <button class="inicio__enlace inicio__sin-cuenta" type="button" id="inicio-sin-cuenta">Usar sin cuenta (solo en este celular)</button>
      </div>`;
    document.body.appendChild(capa);
    ['app', 'barra'].forEach((id) => { const el = document.getElementById(id); if (el) el.inert = true; });
    document.documentElement.classList.add('con-inicio');

    const error = capa.querySelector('#inicio-error');
    const google = capa.querySelector('#inicio-google');
    const textoGoogle = google.querySelector('span');
    google.addEventListener('click', async () => {
      error.textContent = '';
      if (!Orbita.nube) {
        error.textContent = navigator.onLine
          ? 'El inicio de sesión aún está cargando o solo funciona en la página publicada. Intenta de nuevo o usa sin cuenta.'
          : 'Necesitas internet para iniciar sesión. Puedes usar sin cuenta por ahora.';
        return;
      }
      google.disabled = true;
      textoGoogle.textContent = 'Abriendo Google…';
      await Orbita.nube.entrar();
      google.disabled = false;
      textoGoogle.textContent = 'Continuar con Google';
      const e = Orbita.nube.estado.error;
      if (e && !Orbita.nube.usuario) error.textContent = e;
    });
    this.formularioCorreo(capa.querySelector('#inicio-form'), null, true);
    capa.querySelector('#inicio-sin-cuenta').addEventListener('click', () => {
      Orbita.datos.guardar('nube-sin-cuenta', true);
      this.ocultar(400);
    });
    setTimeout(() => google.focus(), 50);
  },

  // Formulario de correo (sirve aquí y en Ajustes). alEntrar: qué hacer al entrar bien
  formularioCorreo(contenedor, alEntrar, sinFoco) {
    const esc = Orbita.esc;
    let modo = 'entrar';
    const dibujar = (aviso, correo, enfocar) => {
      const crear = modo === 'crear';
      contenedor.innerHTML = `
        <form class="inicio__form" novalidate>
          ${crear ? `<label class="campo"><span class="campo__texto">Tu nombre</span>
            <input class="entrada" name="nombre" autocomplete="name" maxlength="40" placeholder="¿Cómo te llamas?" required></label>` : ''}
          <label class="campo"><span class="campo__texto">Correo</span>
            <input class="entrada" name="correo" type="email" inputmode="email" autocomplete="email" maxlength="80" placeholder="tu@correo.com" required value="${esc(correo || '')}"></label>
          <label class="campo"><span class="campo__texto">Contraseña${crear ? ' (mínimo 6)' : ''}</span>
            <input class="entrada" name="clave" type="password" autocomplete="${crear ? 'new-password' : 'current-password'}" minlength="6" maxlength="64" placeholder="••••••••" required></label>
          <p class="inicio__error" role="alert">${esc(aviso || '')}</p>
          <button class="inicio__entrar" type="submit">${crear ? 'Crear cuenta' : 'Entrar'}</button>
          ${crear ? '' : '<button class="inicio__enlace" type="button" data-olvide>¿Olvidaste tu contraseña?</button>'}
          <p class="inicio__cambiar">${crear ? '¿Ya tienes cuenta?' : '¿No tienes cuenta?'} <button class="inicio__enlace inicio__enlace--fuerte" type="button" data-cambiar>${crear ? 'Entrar' : 'Crear cuenta'}</button></p>
        </form>`;
      const form = contenedor.querySelector('form');
      const error = form.querySelector('.inicio__error');
      const enviar = form.querySelector('[type="submit"]');
      form.querySelector('[data-cambiar]').addEventListener('click', () => {
        modo = crear ? 'entrar' : 'crear'; dibujar('', form.correo.value, true);
      });
      const sinNube = () => {
        if (Orbita.nube) return false;
        error.textContent = navigator.onLine ? 'El inicio de sesión aún está cargando o solo funciona en la página publicada.' : 'Necesitas internet para iniciar sesión.';
        return true;
      };
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        error.textContent = '';
        if (sinNube()) return;
        const correo = form.correo.value.trim();
        const clave = form.clave.value;
        const nombre = form.nombre ? form.nombre.value.trim() : '';
        if (crear && !nombre) { error.textContent = 'Escribe tu nombre.'; form.nombre.focus(); return; }
        enviar.disabled = true; enviar.textContent = 'Un momento…';
        const r = crear ? await Orbita.nube.crearCuenta(nombre, correo, clave) : await Orbita.nube.entrarCorreo(correo, clave);
        if (!contenedor.isConnected) return;
        enviar.disabled = false; enviar.textContent = crear ? 'Crear cuenta' : 'Entrar';
        if (r.ok) { if (alEntrar) alEntrar(); }
        else error.textContent = r.error;
      });
      const olvide = form.querySelector('[data-olvide]');
      if (olvide) olvide.addEventListener('click', async () => {
        error.textContent = '';
        if (sinNube()) return;
        const correo = form.correo.value.trim();
        if (!correo) { error.textContent = 'Escribe tu correo arriba y vuelve a tocar aquí.'; form.correo.focus(); return; }
        const r = await Orbita.nube.recuperar(correo);
        error.textContent = r.ok ? 'Listo: te mandamos un correo para cambiar la contraseña (revisa también spam).' : r.error;
      });
      if (enfocar) setTimeout(() => (form.nombre || form.correo).focus(), 50);
    };
    dibujar('', '', !sinFoco);
  },

  // espera: cuánto esperar antes de la bienvenida (más si viene de la nube, por si llegan datos)
  ocultar(espera) {
    const capa = document.getElementById('inicio');
    if (!capa) return;
    ['app', 'barra'].forEach((id) => { const el = document.getElementById(id); if (el) el.inert = false; });
    document.documentElement.classList.remove('con-inicio');
    capa.classList.add('inicio--saliendo');
    setTimeout(() => capa.remove(), 300);
    if (Orbita.bienvenida) setTimeout(() => Orbita.bienvenida.mostrarSiHaceFalta(), espera || 400);
  },

  // Cada vez que cambia la sesión
  alCambiarNube() {
    const N = Orbita.nube;
    if (!N) return;
    if (N.usuario) {
      Orbita.datos.borrar('nube-sin-cuenta'); // ya tiene cuenta: si sale, vuelve a ver esta pantalla
      if (this.visible()) this.ocultar(1800);
    } else if (N.estado.listo && !Orbita.datos.leer('nube-sin-cuenta', false)) {
      this.mostrar(); // cerró sesión o la sesión se venció
    }
  }
};
