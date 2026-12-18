/* Órbita · secciones/finanzas.js
   Arriba, fijo: Lo que tengo (suma de bolsillos), Llegó dinero, Gasté, lo pendiente en tu banco, gastos y deudas.
   Abajo: bloques que acomodas (bolsillos, pagos, gastos del mes, ahorro, movimientos y metas). */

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
  const letras = () => A.semana().map((d) => d.letra);
  const nombreCategoria = (id) => (A.CATEGORIAS.find((c) => c.id === id) || { nombre: 'Otro' }).nombre;

  /* ---------- Bloques ---------- */

  function bolsillos() {
    const b = A.bolsillos();
    const total = Object.values(b).reduce((a, n) => a + n, 0);
    if (!A.todos('ingresos').length && !total) {
      return { color: 'finanzas', etiqueta: 'Bolsillos', vacio: { texto: 'Cuando llegue dinero, aquí ves cómo se repartió.', boton: 'Llegó dinero', hacer: 'llego' } };
    }
    const lista = A.BOLSILLOS.map((x) => [x.nombre, (b[x.id] < 0 ? '− ' : '') + A.dinero(Math.abs(b[x.id]))]);
    return {
      color: 'finanzas',
      etiqueta: 'Bolsillos',
      valor: A.dinero(total),
      valorCorto: A.dineroCorto(total),
      sub: 'Cómo está repartido tu dinero',
      lista,
      grafica: {
        serie: A.BOLSILLOS.map((x) => Math.max(0, b[x.id])),
        etiquetas: A.BOLSILLOS.map((x) => x.nombre.slice(0, 3)),
        avance: total > 0 ? Math.max(0, b.ahorro) / total : 0,
        partes: A.BOLSILLOS.filter((x) => b[x.id] > 0).map((x) => [x.nombre, b[x.id]]),
        resumen: A.BOLSILLOS.map((x) => `${x.nombre} ${A.dinero(b[x.id])}`).join(', '),
        auto: { d: 'barras', s: 'dona', m: 'dona', l: 'dona' }
      }
    };
  }

  function pagos() {
    const d = A.estadoDeudas();
    if (!d.lista.length) {
      return { color: 'normal', etiqueta: 'Pagos y deudas', vacio: { texto: 'Anota lo que pagas y lo que debes.', boton: 'Pago', hacer: 'nuevo:pago' } };
    }
    return {
      color: d.faltaUrgente > 0 ? 'suave' : 'normal',
      etiqueta: 'Pagos y deudas',
      valor: A.dinero(d.total),
      valorCorto: A.dineroCorto(d.total),
      sub: `Apartado ${A.dineroCorto(d.apartado)} · falta ${A.dineroCorto(d.falta)}`,
      lista: d.lista.map((p) => [esc(p.nombre) + ' · ' + A.cuando(p.fecha), p.falta ? 'falta ' + A.dineroCorto(p.falta) : '✓']),
      acciones: [{ texto: '+ Deuda', hacer: 'nuevo:pago' }],
      grafica: {
        serie: d.lista.map((p) => p.monto),
        avance: d.total ? d.apartado / d.total : 1,
        partes: [['Apartado', d.apartado], ['Falta', d.falta]],
        resumen: `${A.dinero(d.apartado)} apartados de ${A.dinero(d.total)}`,
        auto: { s: 'anillo', m: 'anillo', l: 'dona' }
      }
    };
  }

  function gastosMes() {
    const gastos = A.delMes('gastos');
    const total = gastos.reduce((a, g) => a + g.monto, 0);
    const porCategoria = A.CATEGORIAS
      .map((c) => [c.nombre, gastos.filter((g) => g.categoria === c.id).reduce((a, g) => a + g.monto, 0)])
      .filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
    return {
      color: 'normal',
      etiqueta: 'Gastos del mes',
      valor: A.dinero(total),
      valorCorto: A.dineroCorto(total),
      sub: porCategoria.length ? `Más en ${porCategoria[0][0]}` : 'Nada todavía',
      lista: porCategoria.map(([n, m]) => [n, A.dinero(m)]),
      acciones: [{ texto: '+ Gasto', hacer: 'nuevo:gasto' }],
      grafica: gastos.length ? {
        serie: A.gastosSemana(), etiquetas: letras(),
        avance: porCategoria.length ? porCategoria[0][1] / total : 0,
        partes: porCategoria,
        resumen: porCategoria.map(([n, m]) => `${n} ${A.dinero(m)}`).join(', '),
        auto: { s: 'dona', l: 'dona' }
      } : null
    };
  }

  function ahorro() {
    const guardado = A.bolsillos().ahorro;
    const ingresos = A.todos('ingresos');
    const mes = A.delMes('ingresos').reduce((a, i) => a + (i.reparto.ahorro || 0), 0);
    return {
      color: 'finanzas',
      etiqueta: 'Ahorro',
      valor: A.dinero(guardado),
      valorCorto: A.dineroCorto(guardado),
      sub: mes ? `+ ${A.dinero(mes)} este mes` : 'Se llena con cada Llegó dinero',
      lista: ingresos.slice(-4).reverse().map((i) => [esc(i.de || 'Ingreso') + ' · ' + A.fechaCorta(i.fecha), '+ ' + A.dinero(i.reparto.ahorro || 0)]),
      grafica: ingresos.length ? {
        serie: ingresos.slice(-7).map((i) => i.reparto.ahorro || 0),
        avance: Math.max(0, Math.min(1, guardado / Math.max(1, A.totalCuentas()))), // qué parte de tu dinero es ahorro
        partes: [['Ahorro', Math.max(0, guardado)], ['Lo demás', Math.max(0, A.totalCuentas() - guardado)]],
        resumen: `${A.dinero(guardado)} ahorrados, ${Math.round((guardado / Math.max(1, A.totalCuentas())) * 100)} % de tu dinero`,
        auto: { l: 'barras', m: 'barras' }
      } : null
    };
  }

  function movimientos() {
    const entradas = A.todos('ingresos').map((i) => ({ fecha: i.fecha, texto: esc(i.de || 'Llegó dinero'), monto: i.monto }));
    const salidas = A.todos('gastos').map((g) => ({ fecha: g.fecha, texto: esc(g.descripcion), monto: -g.monto }));
    const todos = entradas.concat(salidas).sort((a, b) => b.fecha.localeCompare(a.fecha));
    if (!todos.length) {
      return { color: 'normal', etiqueta: 'Movimientos', valor: 'Sin movimientos', sub: 'Aquí verás lo que entra y sale' };
    }
    const entro = A.delMes('ingresos').reduce((a, i) => a + i.monto, 0);
    const salio = A.delMes('gastos').reduce((a, g) => a + g.monto, 0);
    return {
      color: 'normal',
      etiqueta: 'Movimientos del mes',
      valor: `+ ${A.dineroCorto(entro)}`,
      sub: `Salió ${A.dinero(salio)}`,
      lista: todos.map((x) => [x.texto, (x.monto > 0 ? '+ ' : '− ') + A.dinero(Math.abs(x.monto))]),
      grafica: {
        serie: [entro, salio], etiquetas: ['Entró', 'Salió'],
        avance: entro ? Math.min(1, salio / entro) : 1,
        partes: [['Entró', entro], ['Salió', salio]],
        resumen: `entró ${A.dinero(entro)} y salió ${A.dinero(salio)}`,
        auto: { d: 'barras', s: 'barras', m: 'barras', l: 'barras' }
      }
    };
  }

  function metas() {
    const lista = A.todos('metas');
    if (!lista.length) {
      return { color: 'recuerdos', etiqueta: 'Metas', vacio: { texto: 'Algo que quieras comprar o un propósito para ahorrar.', boton: 'Meta', hacer: 'nuevo:meta' } };
    }
    const conPct = lista.map((m) => Object.assign({ pct: Math.min(1, m.ahorrado / m.precio) }, m)).sort((a, b) => b.pct - a.pct);
    const primera = conPct[0];
    const lista_ = conPct.find((m) => m.pct >= 1);
    const precio = lista.reduce((a, m) => a + m.precio, 0);
    const ahorrado = lista.reduce((a, m) => a + Math.min(m.ahorrado, m.precio), 0);
    const idea = A.sugerenciaMeta();
    const acciones = [];
    if (lista_) acciones.push({ texto: (lista_.tipo === 'ahorro' ? 'Ya usé ' : 'Ya compré ') + esc(lista_.nombre), hacer: 'comprar:' + lista_.id });
    if (idea) acciones.push({ texto: `Apartar ${A.dineroCorto(idea.monto)}`, hacer: 'apartarMeta:' + idea.meta.id });
    if (acciones.length < 2) acciones.push({ texto: '+ Meta', hacer: 'nuevo:meta' });
    return {
      color: 'recuerdos',
      etiqueta: idea ? `💡 ${A.dineroCorto(idea.libre)} libres` : 'Metas',
      valor: esc(primera.nombre),
      sub: `${A.dinero(Math.min(primera.ahorrado, primera.precio))} de ${A.dinero(primera.precio)}${primera.fecha ? ' · ' + A.fechaCorta(primera.fecha) : ''}`,
      lista: conPct.map((m) => [esc(m.nombre) + (m.tipo === 'ahorro' ? ' · ahorro' : ''), Math.round(m.pct * 100) + ' %']),
      acciones,
      grafica: {
        serie: conPct.map((m) => Math.round(m.pct * 100)),
        avance: primera.pct,
        partes: conPct.map((m) => [esc(m.nombre), Math.max(1, Math.min(m.ahorrado, m.precio))]),
        resumen: `${A.dinero(ahorrado)} ahorrados de ${A.dinero(precio)}`,
        auto: { m: 'anillo', l: 'barras' }
      }
    };
  }

  // Ventana para apartar de Libre para una meta (al crearla o desde una sugerencia)
  function ofrecerMeta(id) {
    const s = A.sugerenciaMeta(id);
    if (!s) return;
    let monto = s.monto;
    const paso = s.maximo >= 500000 ? 10000 : 5000;
    const porque = s.meta.fecha
      ? `es para el ${A.fechaCorta(s.meta.fecha)} (en ${Math.max(1, Math.ceil(A.diasEntre(A.fecha(), s.meta.fecha) / 30))} meses), así que la parte de este mes`
      : 'el 20 % de lo que tienes libre';
    Orbita.app.abrirHoja('¿Apartar para tu meta?', () => `
      <p style="margin: 0">Tienes <strong>${A.dinero(s.libre)}</strong> libres. Para <strong>${esc(s.meta.nombre)}</strong> faltan ${A.dinero(s.falta)}.</p>
      <p class="nota" style="margin: 0">Te sugiero ${A.dinero(s.monto)}: ${porque}.</p>
      <div class="reparto__control" style="justify-content: center; gap: 14px">
        <button class="boton boton--redondo" type="button" data-cambio="-1" aria-label="Menos">−</button>
        <strong class="reparto__monto apartar__monto" id="monto-apartar" aria-live="polite">${A.dinero(monto)}</strong>
        <button class="boton boton--redondo" type="button" data-cambio="1" aria-label="Más">+</button>
      </div>
      <button class="boton boton--principal" type="button" data-si>Apartar</button>
      <button class="boton" type="button" data-no>Ahora no</button>`,
    (hoja) => {
      const pintar = () => {
        hoja.querySelector('#monto-apartar').textContent = A.dinero(monto);
        hoja.querySelector('[data-cambio="-1"]').disabled = monto <= 0;
        hoja.querySelector('[data-cambio="1"]').disabled = monto >= s.maximo;
      };
      hoja.querySelectorAll('[data-cambio]').forEach((b) => b.addEventListener('click', () => {
        monto = Math.max(0, Math.min(s.maximo, monto + paso * Number(b.dataset.cambio)));
        pintar();
      }));
      pintar();
      hoja.querySelector('[data-no]').addEventListener('click', () => Orbita.app.cerrarHoja());
      hoja.querySelector('[data-si]').addEventListener('click', () => {
        Orbita.app.cerrarHoja();
        if (!monto) return;
        A.apartarParaMeta(s.meta.id, monto);
        Orbita.app.avisar(`Apartado ${A.dinero(monto)} para ${s.meta.nombre}. Hazlo en tu banco.`);
      });
    });
  }

  Orbita.bloques.registrar('finanzas', {
    bolsillos:   { nombre: 'Bolsillos', descripcion: 'Cómo está repartido tu dinero', inicial: true, tamano: 'l', dibujar: B(bolsillos, true) },
    pagos:       { nombre: 'Pagos y deudas', descripcion: 'Lo que debes y lo apartado', inicial: true, tamano: 'm', dibujar: B(pagos, true) },
    gastosMes:   { nombre: 'Gastos del mes', descripcion: 'Por categoría', inicial: true, tamano: 'm', dibujar: B(gastosMes, true) },
    ahorro:      { nombre: 'Ahorro', descripcion: 'Lo que llevas ahorrado', inicial: true, tamano: 's', dibujar: B(ahorro, true) },
    movimientos: { nombre: 'Movimientos', descripcion: 'Lo que entra y sale', inicial: true, tamano: 's', dibujar: B(movimientos, true) },
    metas:       { nombre: 'Metas', descripcion: 'Compras o propósitos para ahorrar', tamano: 'm', dibujar: B(metas, true) }
  });

  /* ---------- Llegó dinero ---------- */

  function llegoDinero() {
    Orbita.app.abrirHoja('Llegó dinero', () => `
      <form class="formulario" novalidate>
        <label class="campo"><span class="campo__texto">¿Cuánto llegó?</span>
          <input class="entrada entrada--grande" name="monto" inputmode="numeric" autocomplete="off" placeholder="$ 0"></label>
        <label class="campo"><span class="campo__texto">¿De quién o de dónde?</span>
          <input class="entrada" name="de" autocomplete="off" placeholder="Mis papás, trabajo, beca…"></label>
        <p class="formulario__error" role="alert" hidden></p>
        <button class="boton boton--principal" type="submit">Ver cómo repartirlo</button>
      </form>`,
    (hoja) => {
      const form = hoja.querySelector('form');
      form.elements.monto.addEventListener('input', (e) => {
        const n = e.target.value.replace(/\D/g, '');
        e.target.value = n ? A.dinero(Number(n)) : '';
      });
      setTimeout(() => form.elements.monto.focus(), 50);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const monto = Number(form.elements.monto.value.replace(/\D/g, ''));
        if (!monto) {
          const error = form.querySelector('.formulario__error');
          error.textContent = 'Escribe cuánto llegó.';
          error.hidden = false;
          return;
        }
        const datos = { monto, de: form.elements.de.value.trim() };
        mostrarReparto(hoja, datos, A.analizar(monto));
      });
    });
  }

  // Paso 2: la propuesta, que ajustas con − y +
  function mostrarReparto(hoja, datos, partes) {
    const paso = datos.monto >= 500000 ? 10000 : datos.monto >= 50000 ? 5000 : 1000;
    const libre = () => partes[partes.length - 1];
    const dibujar = (foco) => {
      hoja.innerHTML = `
        <p class="reparto__llego">Llegaron <strong>${A.dinero(datos.monto)}</strong>${datos.de ? ' de ' + esc(datos.de) : ''}</p>
        <div class="reparto__grafica">${Orbita.graficas.dibujar({ partes: partes.filter((p) => p.monto > 0).map((p) => [p.nombre, p.monto]), resumen: 'reparto propuesto' }, 'dona', 'l')}</div>
        <div class="reparto">
          ${partes.map((p, i) => `
            <div class="reparto__fila">
              <div class="reparto__texto"><strong>${p.nombre}</strong><span class="nota">${esc(p.porque)}</span></div>
              ${p.id === 'libre'
                ? `<strong class="reparto__monto">${A.dinero(p.monto)}</strong>`
                : `<div class="reparto__control">
                    <button class="boton boton--redondo" type="button" data-menos="${i}" aria-label="Menos para ${p.nombre}" ${p.monto <= p.minimo ? 'disabled' : ''}>−</button>
                    <strong class="reparto__monto">${A.dinero(p.monto)}</strong>
                    <button class="boton boton--redondo" type="button" data-mas="${i}" aria-label="Más para ${p.nombre}" ${libre().monto <= 0 ? 'disabled' : ''}>+</button>
                  </div>`}
            </div>`).join('')}
        </div>
        <p class="nota" style="margin: 0">Toca − y + para ajustar. Lo que quites va a Libre. El ahorro no puede bajar del mínimo.</p>
        <button class="boton boton--principal" type="button" data-guardar>Guardar reparto</button>`;
      hoja.querySelectorAll('[data-menos]').forEach((b) => b.addEventListener('click', () => {
        const p = partes[b.dataset.menos];
        const q = Math.min(paso, p.monto - p.minimo);
        p.monto -= q; libre().monto += q;
        dibujar(`[data-menos="${b.dataset.menos}"]`);
      }));
      hoja.querySelectorAll('[data-mas]').forEach((b) => b.addEventListener('click', () => {
        const p = partes[b.dataset.mas];
        const q = Math.min(paso, libre().monto);
        p.monto += q; libre().monto -= q;
        dibujar(`[data-mas="${b.dataset.mas}"]`);
      }));
      hoja.querySelector('[data-guardar]').addEventListener('click', () => {
        const ingreso = A.registrarIngreso(datos, partes);
        hazloEnTuBanco(ingreso.id);
      });
      const f = foco && hoja.querySelector(foco);
      if (f && !f.disabled) f.focus();
    };
    dibujar();
  }

  /* ---------- Ahora hazlo en tu banco ---------- */

  // Lista para marcar lo que ya hiciste en tu banco. Sin ingresoId: todo lo pendiente.
  function hazloEnTuBanco(ingresoId) {
    const ing = ingresoId && A.todos('ingresos').find((x) => x.id === ingresoId);
    const libre = ing && ing.reparto.libre;
    Orbita.app.abrirHoja('Ahora hazlo en tu banco', () => `
      <p class="nota" style="margin: 0">La app no mueve tu dinero: hazlo tú en tu banco o app (Nequi, Nu…) y ve marcando.</p>
      <ul class="banco" id="lista-banco"></ul>
      ${libre ? `<p class="banco__libre">Te quedan <strong>${A.dinero(libre)}</strong> libres para lo que quieras.</p>` : ''}
      <button class="boton boton--principal" type="button" data-listo>Listo</button>
      <p class="nota" style="margin: 0; text-align: center">Lo que no marques queda pendiente arriba en Finanzas.</p>`,
    (hoja) => {
      // Las tareas se toman al abrir; marcar no las quita de la lista hasta cerrar
      const tareas = ingresoId
        ? (ing.banco || []).map((t, i) => ({ ingresoId, i, texto: t.texto }))
        : A.pendientesBanco();
      const pintar = () => {
        const ul = hoja.querySelector('#lista-banco');
        const estado = (t) => A.hechoBanco(t.ingresoId, t.i);
        ul.innerHTML = tareas.length ? tareas.map((t) => `<li><button type="button" class="banco__item" data-ing="${t.ingresoId}" data-i="${t.i}" aria-pressed="${estado(t)}">
          <span class="banco__check" aria-hidden="true">${estado(t) ? '✓' : ''}</span>
          <span>${esc(t.texto)}${!ingresoId && t.de ? `<small>De ${esc(t.de)} · ${A.fechaCorta(t.fecha)}</small>` : ''}</span>
        </button></li>`).join('') : '<li class="nota">No hay nada pendiente. ✓</li>';
        ul.querySelectorAll('[data-ing]').forEach((b) => b.addEventListener('click', () => {
          A.marcarBanco(b.dataset.ing, Number(b.dataset.i), b.getAttribute('aria-pressed') !== 'true');
          pintar();
        }));
      };
      pintar();
      hoja.querySelector('[data-listo]').addEventListener('click', () => Orbita.app.cerrarHoja());
    });
  }

  // Aviso arriba mientras quede algo sin hacer en el banco
  function avisoBanco() {
    const pend = A.pendientesBanco();
    if (!pend.length) return '';
    return `<button class="fin-banco" type="button" id="ver-banco">
      <span class="fin-banco__icono" aria-hidden="true">🏦</span>
      <span><strong>Pendiente en tu banco: ${pend.length} ${pend.length === 1 ? 'cosa' : 'cosas'}</strong><small>${esc(pend[0].texto)}${pend.length > 1 ? '…' : ''}</small></span>
      <span aria-hidden="true">›</span>
    </button>`;
  }

  /* ---------- Acciones ---------- */

  function hacer(accion) {
    const [que, dato] = accion.split(':');
    if (que === 'nuevo') Orbita.formularios.abrir(dato);
    else if (que === 'pagado') A.marcarPagado(dato);
    else if (que === 'comprar') A.comprarMeta(dato);
    else if (que === 'apartarMeta') ofrecerMeta(dato);
    else if (que === 'llego') llegoDinero();
  }

  // La primera meta hace aparecer su bloque
  function mostrarMetas() {
    if (!A.todos('metas').length) return;
    const orden = Orbita.bloques.leerOrden('finanzas');
    if (orden.some((b) => b.id === 'metas')) return;
    let filas = 0;
    orden.forEach((b) => { filas = Math.max(filas, b.fila + Orbita.bloques.TAMANOS[b.tam].filas); });
    orden.push({ id: 'metas', tam: 'm', col: 0, fila: filas });
    Orbita.bloques.guardarOrden('finanzas', orden);
  }

  // Qué periodo mira la tarjeta de gastos
  const estado = { periodo: 'hoy' };

  // 💡 Tienes dinero libre y una deuda sin cubrir
  function sugerenciaHtml() {
    const s = A.sugerenciaDeuda();
    if (!s) return '';
    return `<div class="fin-idea">
      <span>💡 Tienes <strong>${A.dinero(s.libre)}</strong> libres: aparta <strong>${A.dinero(s.monto)}</strong> para ${esc(s.pago.nombre)}.</span>
      <button class="boton boton--principal boton--pastilla" type="button" data-apartar>Apartar</button>
    </div>`;
  }

  // Ventana para apartar de Libre (después de agregar una deuda, o desde una sugerencia)
  function ofrecerApartar() {
    const s = A.sugerenciaDeuda();
    if (!s) return;
    let monto = s.monto;
    const paso = s.maximo >= 500000 ? 10000 : 5000;
    const cuando = s.pago.dias <= 30 ? `vence ${A.cuando(s.pago.fecha)}, así que lo que falta` : `vence ${A.cuando(s.pago.fecha)}, así que la parte de este mes`;
    Orbita.app.abrirHoja('¿Apartar para esta deuda?', () => `
      <p style="margin: 0">Tienes <strong>${A.dinero(s.libre)}</strong> libres. Para <strong>${esc(s.pago.nombre)}</strong> faltan ${A.dinero(s.pago.falta)}.</p>
      <p class="nota" style="margin: 0">Te sugiero ${A.dinero(s.monto)}: ${cuando}.</p>
      <div class="reparto__control" style="justify-content: center; gap: 14px">
        <button class="boton boton--redondo" type="button" data-cambio="-1" aria-label="Menos">−</button>
        <strong class="reparto__monto apartar__monto" id="monto-apartar" aria-live="polite">${A.dinero(monto)}</strong>
        <button class="boton boton--redondo" type="button" data-cambio="1" aria-label="Más">+</button>
      </div>
      <button class="boton boton--principal" type="button" data-si>Apartar</button>
      <button class="boton" type="button" data-no>Ahora no</button>`,
    (hoja) => {
      const pintar = () => {
        hoja.querySelector('#monto-apartar').textContent = A.dinero(monto);
        hoja.querySelector('[data-cambio="-1"]').disabled = monto <= 0;
        hoja.querySelector('[data-cambio="1"]').disabled = monto >= s.maximo;
      };
      hoja.querySelectorAll('[data-cambio]').forEach((b) => b.addEventListener('click', () => {
        monto = Math.max(0, Math.min(s.maximo, monto + paso * Number(b.dataset.cambio)));
        pintar();
      }));
      pintar();
      hoja.querySelector('[data-no]').addEventListener('click', () => Orbita.app.cerrarHoja());
      hoja.querySelector('[data-si]').addEventListener('click', () => {
        Orbita.app.cerrarHoja();
        if (!monto) return;
        A.apartarDeLibre(monto, s.pago.nombre);
        Orbita.app.avisar(`Apartado ${A.dinero(monto)} para ${s.pago.nombre}. Hazlo en tu banco.`);
      });
    });
  }

  // Tarjeta fija: pagos y deudas
  function tarjetaDeudas() {
    const d = A.estadoDeudas();
    if (!d.lista.length) {
      return `<section class="fin-tarjeta">
        <div class="fin-tarjeta__cabeza"><span class="etiqueta">Pagos y deudas</span>
          <button class="boton boton--pastilla" type="button" data-nuevo-pago>+ Agregar deuda</button></div>
        <p class="nota" style="margin: 0">No debes nada. Anota tus pagos y deudas, aunque sean para dentro de meses.</p>
      </section>`;
    }
    const aviso = d.faltaUrgente > 0
      ? `<p class="fin-aviso fin-aviso--rojo">⚠ Si no te entra más dinero antes del ${A.fechaCorta(d.proxima.fecha)}, te faltan <strong>${A.dinero(d.faltaUrgente)}</strong>.</p>`
      : d.falta > 0
        ? `<p class="fin-aviso">Lo de este mes está cubierto. Para lo que viene te faltan ${A.dinero(d.falta)}: lo voy apartando cada vez que llegue dinero.</p>`
        : '<p class="fin-aviso fin-aviso--bien">✓ Todo está cubierto.</p>';
    return `<section class="fin-tarjeta">
      <div class="fin-tarjeta__cabeza"><span class="etiqueta">Pagos y deudas</span>
        <button class="boton boton--pastilla" type="button" data-nuevo-pago>+ Agregar deuda</button></div>
      <div class="fin-cifras">
        <div><span>Debes</span><strong>${A.dinero(d.total)}</strong></div>
        <div><span>Apartado</span><strong>${A.dinero(d.apartado)}</strong></div>
        <div><span>Falta</span><strong class="${d.falta ? 'fin-rojo' : ''}">${A.dinero(d.falta)}</strong></div>
      </div>
      <div class="fin-barra" role="img" aria-label="${Math.round((d.apartado / d.total) * 100)} % apartado"><i style="width: ${(d.apartado / d.total) * 100}%"></i></div>
      ${aviso}
      ${sugerenciaHtml()}
      <ul class="fin-lista">
        ${d.lista.map((p) => `<li class="fin-deuda">
          <button type="button" class="fin-deuda__info" data-editar-pago="${p.id}" aria-label="Editar ${esc(p.nombre)}">
            <span class="fin-lista__nombre">${esc(p.nombre)}<small>${p.dias < 0 ? 'Vencida' : A.cuando(p.fecha)} · ${A.fechaCorta(p.fecha)}${p.mensual ? ' · cada mes' : ''}</small></span>
            <strong>${A.dinero(p.monto)}<small>${p.falta ? 'falta ' + A.dineroCorto(p.falta) : '✓ apartado'}</small></strong>
          </button>
          <button type="button" class="boton boton--pastilla fin-deuda__pague" data-pague="${p.id}" aria-label="Marcar ${esc(p.nombre)} como pagada">Pagué</button>
        </li>`).join('')}
      </ul>
    </section>`;
  }

  // Tarjeta fija: gastos de hoy, la semana o el mes, comparados con el periodo anterior
  function tarjetaGastos() {
    const p = estado.periodo;
    const ahora = A.cuenta(p);
    const antes = A.cuenta(p, 1);
    const nombres = { hoy: ['Hoy', 'ayer'], semana: ['Semana', 'la semana pasada'], mes: ['Mes', 'el mes pasado'] };
    let comparar = '';
    if (antes.gasto > 0) {
      const cambio = Math.round(((ahora.gasto - antes.gasto) / antes.gasto) * 100);
      comparar = cambio === 0 ? `Igual que ${nombres[p][1]}` : `${cambio > 0 ? '↑' : '↓'} ${Math.abs(cambio)} % que ${nombres[p][1]}`;
    }
    const porCategoria = A.CATEGORIAS.map((c) => [c.nombre, ahora.gastos.filter((g) => g.categoria === c.id).reduce((a, g) => a + g.monto, 0)])
      .filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
    const ultimos = ahora.gastos.slice().reverse().slice(0, 3);
    return `<section class="fin-tarjeta">
      <div class="fin-tarjeta__cabeza"><span class="etiqueta">Gastos y cuenta</span>
        <div class="pestanas pestanas--fin" role="tablist">
          ${['hoy', 'semana', 'mes'].map((x) => `<button type="button" role="tab" data-periodo="${x}" aria-selected="${x === p}">${nombres[x][0]}</button>`).join('')}
        </div></div>
      <div class="fin-gasto"><span>Gastaste</span><strong>${A.dinero(ahora.gasto)}</strong>${comparar ? `<small>${comparar}</small>` : ''}</div>
      <div class="fin-cifras fin-cifras--4">
        <div><span>Entró</span><strong>${A.dineroCorto(ahora.entro)}</strong></div>
        <div><span>Ahorraste</span><strong>${A.dineroCorto(ahora.ahorro)}</strong></div>
        <div><span>Para pagos</span><strong>${A.dineroCorto(ahora.pagos)}</strong></div>
        <div><span>Pagaste</span><strong>${A.dineroCorto(ahora.pagado)}</strong></div>
      </div>
      ${porCategoria.length ? `<div class="fin-categorias">${porCategoria.map(([n, m]) => `<span>${n} <strong>${A.dineroCorto(m)}</strong></span>`).join('')}</div>` : ''}
      ${ultimos.length ? `<ul class="fin-lista fin-lista--simple">${ultimos.map((g) => `<li><span>${esc(g.descripcion)}<small>${(A.CATEGORIAS.find((c) => c.id === g.categoria) || { nombre: 'Otro' }).nombre}${p !== 'hoy' ? ' · ' + A.fechaCorta(g.fecha) : ''}</small></span><strong>− ${A.dinero(g.monto)}</strong></li>`).join('')}</ul>`
        : `<p class="nota" style="margin: 0">Sin gastos ${p === 'hoy' ? 'hoy' : p === 'semana' ? 'esta semana' : 'este mes'}.</p>`}
    </section>`;
  }

  function arriba() {
    const b = A.bolsillos();
    const total = A.totalCuentas();
    return `
      <section class="fin-tengo">
        <span class="etiqueta">Lo que tengo</span>
        <span class="fin-tengo__total">${A.dinero(total)}</span>
        <div class="fin-cuentas">
          ${A.BOLSILLOS.map((x) => `<div class="fin-cuenta"><span>${x.nombre}</span><strong>${b[x.id] < 0 ? '− ' : ''}${A.dineroCorto(Math.abs(b[x.id]))}</strong></div>`).join('')}
        </div>
      </section>
      <div class="fin-botones">
        <button class="boton boton--principal fin-boton" type="button" id="llego">↓ Llegó dinero</button>
        <button class="boton fin-boton" type="button" id="gaste">↑ Gasté</button>
      </div>
      ${avisoBanco()}
      ${tarjetaGastos()}
      ${tarjetaDeudas()}
      ${A.todos('metas').length ? '' : '<button class="boton boton--pastilla anotar" type="button" id="nueva-meta">+ Meta (comprar o ahorrar para algo)</button>'}`;
  }

  function conectarArriba() {
    const zona = document.getElementById('fin-arriba');
    const banco = document.getElementById('ver-banco');
    if (banco) banco.addEventListener('click', () => hazloEnTuBanco());
    document.getElementById('llego').addEventListener('click', llegoDinero);
    document.getElementById('gaste').addEventListener('click', () => Orbita.formularios.abrir('gasto'));
    zona.querySelectorAll('[data-periodo]').forEach((b) => b.addEventListener('click', () => {
      estado.periodo = b.dataset.periodo;
      zona.innerHTML = arriba();
      conectarArriba();
    }));
    zona.querySelectorAll('[data-apartar]').forEach((b) => b.addEventListener('click', ofrecerApartar));
    // Pagué: hay que tocar dos veces para que no se marque sin querer
    zona.querySelectorAll('[data-pague]').forEach((b) => b.addEventListener('click', () => {
      if (!b.dataset.seguro) {
        b.dataset.seguro = '1';
        b.textContent = '¿Seguro?';
        b.classList.add('boton--principal');
        return;
      }
      const deuda = A.todos('pagos').find((x) => x.id === b.dataset.pague);
      A.marcarPagado(b.dataset.pague);
      Orbita.app.avisar(`${deuda.nombre}: pagado ✓${deuda.mensual ? ' Pasó al otro mes.' : ''}`);
    }));
    zona.querySelectorAll('[data-nuevo-pago]').forEach((b) => b.addEventListener('click', () => Orbita.formularios.abrir('pago')));
    zona.querySelectorAll('[data-editar-pago]').forEach((b) => b.addEventListener('click', () => {
      Orbita.formularios.abrir('pago', null, A.todos('pagos').find((p) => p.id === b.dataset.editarPago));
    }));
    const meta = document.getElementById('nueva-meta');
    if (meta) meta.addEventListener('click', () => Orbita.formularios.abrir('meta'));
  }

  // Cuando cambia un dato, se vuelve a dibujar
  window.addEventListener('orbita:cambio', () => {
    if (Orbita.app.actual !== 'finanzas' || !document.getElementById('fin-arriba')) return;
    mostrarMetas();
    document.getElementById('fin-arriba').innerHTML = arriba();
    conectarArriba();
    if (Orbita.bloques.editando !== 'finanzas') Orbita.bloques.dibujar();
  });

  // Para abrir "Llegó dinero" desde otras secciones (ej. Mi día)
  Orbita.finanzas = { llegoDinero, ofrecerApartar, ofrecerMeta };

  Orbita.secciones.finanzas = {
    nombre: 'Finanzas',
    titulo: 'Finanzas',
    color: 'finanzas',
    dibujar() {
      mostrarMetas();
      return `<div id="fin-arriba" class="fin-arriba">${arriba()}</div><div id="zona-finanzas"></div>`;
    },
    montar() {
      conectarArriba();
      const zona = document.getElementById('zona-finanzas');
      Orbita.bloques.montar('finanzas', zona);
      zona.addEventListener('click', (e) => {
        const boton = e.target.closest('[data-hacer]');
        if (!boton || Orbita.bloques.editando === 'finanzas') return;
        e.stopPropagation();
        hacer(boton.dataset.hacer);
      });
      zona.addEventListener('pointerdown', (e) => {
        if (e.target.closest('[data-hacer]') && Orbita.bloques.editando !== 'finanzas') e.stopPropagation();
      }, true);
    }
  };
})();
