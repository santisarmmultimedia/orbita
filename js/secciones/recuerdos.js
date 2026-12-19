/* Órbita · secciones/recuerdos.js
   Arriba, fijo: + Fotos y tus fotos por mes o por etiqueta.
   Abajo: bloques que acomodas (top 5 personas, mes con más salidas, hace un año, tu año en fotos, etiquetas). */

window.Orbita = window.Orbita || {};
Orbita.secciones = Orbita.secciones || {};

(function () {
  const A = Orbita.almacen;
  const esc = Orbita.esc;
  const B = (datos, conGrafica) => {
    const f = (tam, graf) => Orbita.bloques.tarjeta(datos(), tam, graf);
    f.conGrafica = Boolean(conGrafica);
    return f;
  };
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const INICIALES = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  const ETIQUETAS_BASE = ['Salida', 'Viaje', 'Familia', 'U', 'Comida', 'Fiesta'];
  const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const nombreMes = (clave) => { const [a, m] = clave.split('-'); return `${mayus(MESES[Number(m) - 1])} ${a}`; };

  const estado = { vista: 'mes', filtro: null };

  const todos = () => A.todos('recuerdos').slice().sort((a, b) => b.fecha.localeCompare(a.fecha));

  // Cuántas veces aparece cada persona o etiqueta: [['Ana', 12], ...]
  const contar = (campo) => {
    const suma = {};
    A.todos('recuerdos').forEach((r) => (r[campo] || []).forEach((x) => { suma[x] = (suma[x] || 0) + 1; }));
    return Object.entries(suma).sort((a, b) => b[1] - a[1]);
  };

  /* ---------- Compartido con Mi día ---------- */

  Orbita.recuerdos = {
    // Agrega fotos y luego abre la ventana para ponerles personas y etiquetas
    agregarFotos() {
      Orbita.fotos.elegir((nuevos) => {
        if (!nuevos.length) return;
        A.guardarTodos('recuerdos', A.todos('recuerdos').concat(nuevos));
        etiquetar(nuevos.map((r) => r.id));
      });
    },

    // El recuerdo de este día hace un año (o lo más parecido)
    buscarHaceUnAno() {
      const lista = todos();
      if (!lista.length) return null;
      const hoy = new Date();
      for (let anos = 1; anos <= 10; anos++) {
        const cerca = lista.filter((r) => {
          const d = A.aFecha(r.fecha);
          return d.getFullYear() === hoy.getFullYear() - anos && Math.abs(A.diasEntre(r.fecha, A.fecha(new Date(d.getFullYear(), hoy.getMonth(), hoy.getDate())))) <= 3;
        });
        if (cerca.length) return { r: cerca[0], texto: anos === 1 ? 'Hace un año' : `Hace ${anos} años` };
      }
      const mes = lista.find((r) => { const d = A.aFecha(r.fecha); return d.getMonth() === hoy.getMonth() && d.getFullYear() < hoy.getFullYear(); });
      if (mes) return { r: mes, texto: `En ${MESES[hoy.getMonth()]} de ${A.aFecha(mes.fecha).getFullYear()}` };
      // Si no hay de otros años: uno al azar de los que tienes (cambia cada día)
      const r = lista[new Date().getDate() % lista.length];
      return { r, texto: 'Un recuerdo' };
    },

    // Bloque con la foto de fondo
    bloqueFoto(tam) {
      const h = this.buscarHaceUnAno();
      if (!h) {
        return Orbita.bloques.tarjeta({ color: 'recuerdos', etiqueta: 'Hace un año', vacio: { texto: 'Agrega fotos y aquí vuelven tus mejores momentos.', boton: 'Fotos', hacer: 'fotos' } }, tam);
      }
      const titulo = h.r.titulo ? esc(h.r.titulo) : A.fechaCorta(h.r.fecha) + ' ' + h.r.fecha.slice(0, 4);
      const personas = (h.r.personas || []).slice(0, 3).map(esc).join(', ');
      return `<div class="b b--recuerdos b--foto b--${tam === 'd' ? 'delgado' : tam}" data-abrir-recuerdo="${h.r.id}" role="button" tabindex="0" aria-label="Ver recuerdo: ${titulo}">
        <img data-foto="${h.r.id}" data-tipo="${tam === 'l' || tam === 'm' ? 'grande' : 'mini'}" alt="${titulo}">
        <div class="b__sobre">
          <span class="etiqueta">${h.texto}</span>
          <span class="b__valor">${titulo}</span>
          ${tam !== 'd' && personas ? `<span class="b__sub">Con ${personas}</span>` : ''}
        </div>
      </div>`;
    },

    ver: (id) => ver(id),

    // Tocar el bloque con foto lo abre (fuera de Personalizar)
    conectarFoto(zona, seccion) {
      const abrir = (e) => {
        const el = e.target.closest('[data-abrir-recuerdo]');
        if (!el || Orbita.bloques.editando === seccion) return;
        if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        ver(el.dataset.abrirRecuerdo);
      };
      zona.addEventListener('click', abrir);
      zona.addEventListener('keydown', abrir);
    }
  };

  /* ---------- Ventanas ---------- */

  // Ponerle título, fecha, personas y etiquetas a uno o varios recuerdos
  function etiquetar(ids) {
    const varios = ids.length > 1;
    const lista = A.todos('recuerdos').filter((r) => ids.includes(r.id));
    const uno = lista[0];
    const personas = new Set(varios ? [] : uno.personas);
    const etiquetas = new Set(varios ? [] : uno.etiquetas);
    const conocidas = (campo, base = []) => [...new Set(base.concat(contar(campo).map((x) => x[0])))];
    const chips = (campo, elegidas, base) => conocidas(campo, base).concat([...elegidas].filter((x) => !conocidas(campo, base).includes(x)))
      .map((x) => `<button class="chip" type="button" data-${campo}="${esc(x)}" aria-pressed="${elegidas.has(x)}">${esc(x)}</button>`).join('');

    Orbita.app.abrirHoja(varios ? `${ids.length} fotos nuevas` : 'Tu recuerdo', () => `
      <div class="etiquetar__fotos">${lista.slice(0, 8).map((r) => `<img data-foto="${r.id}" alt="">`).join('')}${lista.length > 8 ? `<span>+${lista.length - 8}</span>` : ''}</div>
      <form class="formulario" novalidate>
        <label class="campo"><span class="campo__texto">Título (opcional)</span>
          <input class="entrada" name="titulo" autocomplete="off" value="${varios ? '' : esc(uno.titulo)}" placeholder="${varios ? 'Para todas, ej. Paseo a Pamplona' : 'Ej. Cumple de Ana'}"></label>
        ${varios ? '' : `<label class="campo"><span class="campo__texto">Fecha</span><input class="entrada" name="fecha" type="date" value="${uno.fecha}"></label>`}
        <fieldset class="campo"><legend class="campo__texto">¿Quiénes salen?</legend>
          <div class="chips" data-zona="personas">${chips('personas', personas)}</div>
          <div class="chips__nuevo"><input class="entrada" name="persona" autocomplete="off" placeholder="Nombre"><button class="boton" type="button" data-sumar="personas">Agregar</button></div>
        </fieldset>
        <fieldset class="campo"><legend class="campo__texto">Etiquetas</legend>
          <div class="chips" data-zona="etiquetas">${chips('etiquetas', etiquetas, ETIQUETAS_BASE)}</div>
          <div class="chips__nuevo"><input class="entrada" name="etiqueta" autocomplete="off" placeholder="Otra etiqueta"><button class="boton" type="button" data-sumar="etiquetas">Agregar</button></div>
        </fieldset>
        <button class="boton boton--principal" type="submit">Guardar${varios ? ` en las ${ids.length}` : ''}</button>
      </form>`,
    (hoja) => {
      const form = hoja.querySelector('form');
      const conectarChips = () => {
        hoja.querySelectorAll('[data-personas]').forEach((b) => { b.onclick = () => { personas.has(b.dataset.personas) ? personas.delete(b.dataset.personas) : personas.add(b.dataset.personas); b.setAttribute('aria-pressed', personas.has(b.dataset.personas)); }; });
        hoja.querySelectorAll('[data-etiquetas]').forEach((b) => { b.onclick = () => { etiquetas.has(b.dataset.etiquetas) ? etiquetas.delete(b.dataset.etiquetas) : etiquetas.add(b.dataset.etiquetas); b.setAttribute('aria-pressed', etiquetas.has(b.dataset.etiquetas)); }; });
      };
      const sumar = (campo) => {
        const input = form.elements[campo === 'personas' ? 'persona' : 'etiqueta'];
        const texto = input.value.trim().replace(/\s+/g, ' ');
        if (!texto) return input.focus();
        const conjunto = campo === 'personas' ? personas : etiquetas;
        conjunto.add(mayus(texto));
        hoja.querySelector(`[data-zona="${campo}"]`).innerHTML = chips(campo, conjunto, campo === 'etiquetas' ? ETIQUETAS_BASE : []);
        input.value = '';
        conectarChips();
      };
      hoja.querySelectorAll('[data-sumar]').forEach((b) => b.addEventListener('click', () => sumar(b.dataset.sumar)));
      form.elements.persona.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sumar('personas'); } });
      form.elements.etiqueta.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sumar('etiquetas'); } });
      conectarChips();
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const titulo = form.elements.titulo.value.trim();
        A.guardarTodos('recuerdos', A.todos('recuerdos').map((r) => {
          if (!ids.includes(r.id)) return r;
          const cambio = { personas: [...personas], etiquetas: [...etiquetas] };
          if (!varios || titulo) cambio.titulo = titulo;
          if (!varios && form.elements.fecha.value) cambio.fecha = form.elements.fecha.value;
          return Object.assign({}, r, cambio);
        }));
        Orbita.app.cerrarHoja();
      });
    });
  }

  // Ver una foto en grande
  function ver(id) {
    const r = A.todos('recuerdos').find((x) => x.id === id);
    if (!r) return;
    Orbita.app.abrirHoja(r.titulo ? esc(r.titulo) : 'Recuerdo', () => `
      <img class="ver__foto" data-foto="${r.id}" data-tipo="grande" alt="${esc(r.titulo || 'Foto del ' + A.fechaCorta(r.fecha))}">
      <p class="nota" style="margin: 0">${A.aFecha(r.fecha).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
      ${r.personas.length ? `<div class="chips">${r.personas.map((p) => `<span class="chip chip--fijo">${esc(p)}</span>`).join('')}</div>` : ''}
      ${r.etiquetas.length ? `<div class="chips">${r.etiquetas.map((p) => `<span class="chip chip--fijo chip--etiqueta">${esc(p)}</span>`).join('')}</div>` : ''}
      <div class="opciones" style="grid-template-columns: 1fr 1fr">
        <button class="boton" type="button" data-accion="editar">Editar</button>
        <button class="boton boton--peligro" type="button" data-accion="quitar">Quitar</button>
      </div>`,
    (hoja) => {
      hoja.querySelector('[data-accion="editar"]').addEventListener('click', () => etiquetar([id]));
      const quitar = hoja.querySelector('[data-accion="quitar"]');
      quitar.addEventListener('click', () => {
        if (quitar.dataset.seguro) {
          Orbita.app.cerrarHoja();
          Orbita.fotos.borrar(id);
          A.quitar('recuerdos', id);
        } else {
          quitar.dataset.seguro = '1';
          quitar.textContent = 'Toca otra vez para quitar';
        }
      });
    });
  }

  /* ---------- Arriba: tus fotos ---------- */

  function cuadricula(lista) {
    const porMes = {};
    lista.forEach((r) => { (porMes[r.fecha.slice(0, 7)] = porMes[r.fecha.slice(0, 7)] || []).push(r); });
    return Object.keys(porMes).sort().reverse().map((mes) => `
      <div class="fotos__mes">
        <div class="fotos__cabeza"><strong>${nombreMes(mes)}</strong><span class="nota">${porMes[mes].length} ${porMes[mes].length === 1 ? 'foto' : 'fotos'}</span></div>
        <div class="fotos__grilla">
          ${porMes[mes].map((r) => `<button class="foto" type="button" data-ver="${r.id}" aria-label="${esc(r.titulo || 'Foto del ' + A.fechaCorta(r.fecha))}"><img data-foto="${r.id}" alt="" loading="lazy"></button>`).join('')}
        </div>
      </div>`).join('');
  }

  function arriba() {
    const lista = todos();
    const filtros = contar('etiquetas').map((x) => ['etiquetas', x[0], x[1]]).concat(contar('personas').map((x) => ['personas', x[0], x[1]]));
    if (estado.vista === 'etiqueta' && (!estado.filtro || !filtros.some((f) => f[0] === estado.filtro[0] && f[1] === estado.filtro[1]))) {
      estado.filtro = filtros[0] ? [filtros[0][0], filtros[0][1]] : null;
    }
    let contenido;
    if (!lista.length) {
      contenido = '<p class="nota" style="text-align: center">Aquí van tus mejores momentos. Toca + Fotos y elige de tu galería.</p>';
    } else if (estado.vista === 'mes') {
      contenido = cuadricula(lista);
    } else if (!filtros.length) {
      contenido = '<p class="nota">Todavía no has puesto etiquetas ni personas. Toca una foto y luego Editar.</p>';
    } else {
      const [campo, valor] = estado.filtro;
      contenido = `<div class="chips chips--fila">${filtros.map(([c, v, n]) => `<button class="chip" type="button" data-filtro="${c}|${esc(v)}" aria-pressed="${c === campo && v === valor}">${c === 'personas' ? Orbita.icono('persona', 14) + ' ' : ''}${esc(v)} <small>${n}</small></button>`).join('')}</div>
        ${cuadricula(lista.filter((r) => (r[campo] || []).includes(valor)))}`;
    }
    return `
      <div class="recuerdos__barra">
        <div class="pestanas" role="tablist">
          <button type="button" role="tab" data-vista="mes" aria-selected="${estado.vista === 'mes'}">Por mes</button>
          <button type="button" role="tab" data-vista="etiqueta" aria-selected="${estado.vista === 'etiqueta'}">Por etiqueta</button>
        </div>
        <button class="boton boton--principal boton--pastilla" type="button" id="mas-fotos">+ Fotos</button>
      </div>
      <section class="fotos">${contenido}</section>`;
  }

  function conectarArriba() {
    const zona = document.getElementById('recuerdos-arriba');
    const otra = () => { zona.innerHTML = arriba(); conectarArriba(); };
    document.getElementById('mas-fotos').addEventListener('click', () => Orbita.recuerdos.agregarFotos());
    zona.querySelectorAll('[data-vista]').forEach((b) => b.addEventListener('click', () => { estado.vista = b.dataset.vista; otra(); }));
    zona.querySelectorAll('[data-filtro]').forEach((b) => b.addEventListener('click', () => { estado.filtro = b.dataset.filtro.split('|'); otra(); }));
    zona.querySelectorAll('[data-ver]').forEach((b) => b.addEventListener('click', () => ver(b.dataset.ver)));
  }

  /* ---------- Bloques ---------- */

  function topPersonas() {
    const top = contar('personas').slice(0, 5);
    if (!top.length) {
      return { color: 'recuerdos', etiqueta: 'Top 5 personas', vacio: { texto: 'Etiqueta quién sale en tus fotos.', boton: 'Fotos', hacer: 'fotos' } };
    }
    return {
      color: 'recuerdos',
      etiqueta: 'Top 5 personas',
      valor: esc(top[0][0]),
      sub: `Sale en ${top[0][1]} ${top[0][1] === 1 ? 'foto' : 'fotos'}`,
      lista: top.map(([n, c], i) => [`${i + 1}. ${esc(n)}`, String(c)]),
      grafica: {
        serie: top.map((x) => x[1]), etiquetas: top.map((x) => esc(x[0]).slice(0, 3)),
        avance: top[0][1] / A.todos('recuerdos').length,
        partes: top.map(([n, c]) => [esc(n), c]),
        resumen: top.map(([n, c]) => `${n} ${c}`).join(', '),
        auto: { d: 'barras', s: 'barras', m: 'barras', l: 'barras' }
      }
    };
  }

  // Salidas por mes, últimos 12 meses: fotos con la etiqueta Salida + salidas de tu Agenda
  function salidasPorMes() {
    const hoy = new Date();
    const meses = Array.from({ length: 12 }, (_, i) => {
      const d = new Date(hoy.getFullYear(), hoy.getMonth() - 11 + i, 1);
      return A.fecha(d).slice(0, 7);
    });
    const fotos = A.todos('recuerdos').filter((r) => (r.etiquetas || []).includes('Salida'));
    const eventos = A.todos('eventos').filter((e) => e.tipo === 'salida' && e.fecha <= A.fecha());
    return meses.map((m) => {
      const diasConFoto = new Set(fotos.filter((r) => r.fecha.startsWith(m)).map((r) => r.fecha));
      eventos.filter((e) => e.fecha.startsWith(m)).forEach((e) => diasConFoto.add(e.fecha)); // un día cuenta una vez
      return [m, diasConFoto.size];
    });
  }

  function mesSalidas() {
    const meses = salidasPorMes();
    const mejor = meses.slice().sort((a, b) => b[1] - a[1])[0];
    if (!mejor[1]) {
      return { color: 'recuerdos', etiqueta: 'Mes con más salidas', vacio: { texto: 'Usa la etiqueta Salida en tus fotos.', boton: 'Fotos', hacer: 'fotos' } };
    }
    const total = meses.reduce((a, m) => a + m[1], 0);
    return {
      color: 'recuerdos',
      etiqueta: 'Mes con más salidas',
      valor: mayus(MESES[Number(mejor[0].slice(5)) - 1]),
      sub: `${mejor[1]} ${mejor[1] === 1 ? 'salida' : 'salidas'} · ${mejor[0].slice(0, 4)}`,
      lista: meses.slice().reverse().filter((m) => m[1]).slice(0, 4).map(([m, n]) => [nombreMes(m), String(n)]),
      grafica: {
        serie: meses.map((m) => m[1]), etiquetas: meses.map((m) => INICIALES[Number(m[0].slice(5)) - 1]),
        avance: mejor[1] / total,
        partes: meses.filter((m) => m[1]).sort((a, b) => b[1] - a[1]).map(([m, n]) => [nombreMes(m), n]),
        resumen: `${total} salidas en 12 meses`,
        auto: { s: 'barras', m: 'barras', l: 'barras' }
      }
    };
  }

  function anoFotos() {
    const ano = String(new Date().getFullYear());
    const porMes = Array.from({ length: 12 }, (_, i) => A.todos('recuerdos').filter((r) => r.fecha.startsWith(`${ano}-${String(i + 1).padStart(2, '0')}`)).length);
    const total = porMes.reduce((a, n) => a + n, 0);
    if (!total) {
      return { color: 'normal', etiqueta: `Tu ${ano} en fotos`, vacio: { texto: 'Agrega fotos de este año.', boton: 'Fotos', hacer: 'fotos' } };
    }
    const mejor = porMes.indexOf(Math.max(...porMes));
    return {
      color: 'normal',
      etiqueta: `Tu ${ano} en fotos`,
      valor: `${total} ${total === 1 ? 'recuerdo' : 'recuerdos'}`,
      sub: `Más en ${MESES[mejor]}`,
      lista: porMes.map((n, i) => [mayus(MESES[i]), n]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]).map(([m, n]) => [m, String(n)]),
      grafica: {
        serie: porMes, etiquetas: INICIALES,
        avance: (new Date().getMonth() + 1) / 12,
        partes: porMes.map((n, i) => [mayus(MESES[i]), n]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]),
        resumen: `${total} recuerdos este año`,
        auto: { s: 'barras', m: 'barras', l: 'area' }
      }
    };
  }

  function etiquetasUsadas() {
    const lista = contar('etiquetas');
    if (!lista.length) {
      return { color: 'normal', etiqueta: 'Etiquetas', valor: 'Sin etiquetas', sub: 'Toca una foto y luego Editar' };
    }
    return {
      color: 'normal',
      etiqueta: 'Etiquetas más usadas',
      valor: esc(lista[0][0]),
      sub: `${lista[0][1]} ${lista[0][1] === 1 ? 'foto' : 'fotos'}`,
      lista: lista.map(([n, c]) => [esc(n), String(c)]),
      grafica: {
        serie: lista.map((x) => x[1]),
        avance: lista[0][1] / A.todos('recuerdos').length,
        partes: lista.map(([n, c]) => [esc(n), c]),
        resumen: lista.map(([n, c]) => `${n} ${c}`).join(', '),
        auto: { s: 'dona', m: 'dona', l: 'dona' }
      }
    };
  }

  const foto = (tam) => Orbita.recuerdos.bloqueFoto(tam);

  Orbita.bloques.registrar('recuerdos', {
    haceUnAno:   { nombre: 'Hace un año', descripcion: 'Un recuerdo de este día', inicial: true, tamano: 'm', dibujar: foto },
    personas:    { nombre: 'Top 5 personas', descripcion: 'Quién sale más en tus fotos', inicial: true, tamano: 'm', dibujar: B(topPersonas, true) },
    salidas:     { nombre: 'Mes con más salidas', descripcion: 'Fotos con Salida y salidas de la Agenda', inicial: true, tamano: 's', dibujar: B(mesSalidas, true) },
    etiquetas:   { nombre: 'Etiquetas', descripcion: 'Las que más usas', inicial: true, tamano: 's', dibujar: B(etiquetasUsadas, true) },
    ano:         { nombre: 'Tu año en fotos', descripcion: 'Recuerdos por mes', inicial: true, tamano: 'm', dibujar: B(anoFotos, true) }
  });

  /* ---------- Acciones y refresco ---------- */

  function hacer(accion) {
    const [que, dato] = accion.split(':');
    if (que === 'fotos') Orbita.recuerdos.agregarFotos();
    else if (que === 'ver') ver(dato);
  }

  window.addEventListener('orbita:cambio', (e) => {
    if (Orbita.app.actual !== 'recuerdos' || !document.getElementById('recuerdos-arriba')) return;
    if (e.detail && !['recuerdos', 'eventos'].includes(e.detail.coleccion)) return;
    document.getElementById('recuerdos-arriba').innerHTML = arriba();
    conectarArriba();
    if (Orbita.bloques.editando !== 'recuerdos') Orbita.bloques.dibujar();
  });

  Orbita.secciones.recuerdos = {
    nombre: 'Recuerdos',
    titulo: 'Recuerdos',
    color: 'recuerdos',
    dibujar() {
      return `<div id="recuerdos-arriba" class="recuerdos-arriba">${arriba()}</div><div id="zona-recuerdos"></div>`;
    },
    montar() {
      conectarArriba();
      const zona = document.getElementById('zona-recuerdos');
      Orbita.bloques.montar('recuerdos', zona);
      Orbita.recuerdos.conectarFoto(zona, 'recuerdos');
      zona.addEventListener('click', (e) => {
        const boton = e.target.closest('[data-hacer]');
        if (!boton || Orbita.bloques.editando === 'recuerdos') return;
        e.stopPropagation();
        hacer(boton.dataset.hacer);
      });
      zona.addEventListener('pointerdown', (e) => {
        if (e.target.closest('[data-hacer]') && Orbita.bloques.editando !== 'recuerdos') e.stopPropagation();
      }, true);
    }
  };
})();
