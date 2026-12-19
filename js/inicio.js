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
      <div class="inicio__centro">
        <div class="inicio__logo" aria-hidden="true">
          <span class="inicio__planeta"></span>
          <span class="inicio__anillo"><span class="inicio__luna"></span></span>
        </div>
        <h1 class="inicio__titulo" id="inicio-titulo">Órbita</h1>
        <p class="inicio__frase">Tu horario, tu dinero y tus recuerdos en un solo lugar.</p>
      </div>
      <div class="inicio__abajo">
        <button class="boton boton--principal boton--google inicio__google" type="button" id="inicio-google"><span aria-hidden="true">G</span>Continuar con Google</button>
        <button class="boton inicio__google" type="button" id="inicio-correo"><span aria-hidden="true">✉️</span> Continuar con correo</button>
        <p class="inicio__error" id="inicio-error" role="alert"></p>
        <button class="inicio__sin-cuenta" type="button" id="inicio-sin-cuenta">Usar sin cuenta</button>
        <p class="nota inicio__nota">Sin cuenta, tus datos quedan solo en este celular. Puedes iniciar sesión después desde Ajustes.</p>
      </div>`;
    document.body.appendChild(capa);
    ['app', 'barra'].forEach((id) => { const el = document.getElementById(id); if (el) el.inert = true; });
    document.documentElement.classList.add('con-inicio');

    const error = capa.querySelector('#inicio-error');
    const google = capa.querySelector('#inicio-google');
    google.addEventListener('click', async () => {
      error.textContent = '';
      if (!Orbita.nube) {
        error.textContent = navigator.onLine
          ? 'El inicio de sesión aún está cargando o solo funciona en la página publicada. Intenta de nuevo o usa sin cuenta.'
          : 'Necesitas internet para iniciar sesión. Puedes usar sin cuenta por ahora.';
        return;
      }
      google.disabled = true;
      google.lastChild.textContent = 'Abriendo Google…';
      await Orbita.nube.entrar();
      google.disabled = false;
      google.lastChild.textContent = 'Continuar con Google';
      const e = Orbita.nube.estado.error;
      if (e && !Orbita.nube.usuario) error.textContent = e;
    });
    capa.querySelector('#inicio-correo').addEventListener('click', () => {
      const abajo = capa.querySelector('.inicio__abajo');
      abajo.innerHTML = '<div id="inicio-form"></div><button class="inicio__sin-cuenta" type="button" id="inicio-volver">‹ Volver</button>';
      this.formularioCorreo(abajo.querySelector('#inicio-form'));
      abajo.querySelector('#inicio-volver').addEventListener('click', () => {
        // Volver a los botones: más fácil redibujar la pantalla
        capa.remove(); this.mostrar();
      });
    });
    capa.querySelector('#inicio-sin-cuenta').addEventListener('click', () => {
      Orbita.datos.guardar('nube-sin-cuenta', true);
      this.ocultar(400);
    });
    setTimeout(() => google.focus(), 50);
  },

  // Formulario de correo (sirve aquí y en Ajustes). alEntrar: qué hacer al entrar bien
  formularioCorreo(contenedor, alEntrar) {
    const esc = Orbita.esc;
    let modo = 'entrar';
    const dibujar = (aviso, correo) => {
      const crear = modo === 'crear';
      contenedor.innerHTML = `
        <div class="pestanas inicio__pestanas" role="tablist">
          <button type="button" role="tab" class="pestana ${crear ? '' : 'pestana--activa'}" aria-selected="${!crear}" data-modo="entrar">Entrar</button>
          <button type="button" role="tab" class="pestana ${crear ? 'pestana--activa' : ''}" aria-selected="${crear}" data-modo="crear">Crear cuenta</button>
        </div>
        <form class="inicio__form" novalidate>
          ${crear ? `<label class="campo"><span class="campo__texto">Tu nombre</span>
            <input class="entrada" name="nombre" autocomplete="name" maxlength="40" required></label>` : ''}
          <label class="campo"><span class="campo__texto">Correo</span>
            <input class="entrada" name="correo" type="email" inputmode="email" autocomplete="email" maxlength="80" required value="${esc(correo || '')}"></label>
          <label class="campo"><span class="campo__texto">Contraseña${crear ? ' (mínimo 6)' : ''}</span>
            <input class="entrada" name="clave" type="password" autocomplete="${crear ? 'new-password' : 'current-password'}" minlength="6" maxlength="64" required></label>
          <p class="inicio__error" role="alert">${esc(aviso || '')}</p>
          <button class="boton boton--principal inicio__google" type="submit">${crear ? 'Crear cuenta' : 'Entrar'}</button>
          ${crear ? '' : '<button class="inicio__sin-cuenta" type="button" data-olvide>¿Olvidaste tu contraseña?</button>'}
        </form>`;
      const form = contenedor.querySelector('form');
      const error = form.querySelector('.inicio__error');
      const enviar = form.querySelector('[type="submit"]');
      contenedor.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => {
        modo = b.dataset.modo; dibujar('', form.correo.value);
      }));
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
      setTimeout(() => (form.nombre || form.correo).focus(), 50);
    };
    dibujar();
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
