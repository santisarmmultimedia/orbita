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

  /* ---------- Bloques ---------- */

  function bolsillos() {
    const b = A.bolsillos();
    const total = Object.values(b).reduce((a, n) => a + n, 0);
    if (!A.todos('ingresos').length && !total) {
      return { color: 'finanzas', etiqueta: 'Bolsillos', vacio: { texto: 'Cuando llegue dinero, aquí ves cómo se repartió.', boton: 'Llegó dinero', hacer: 'llego' } };
    }
    const cuantos = (id) => { const n = A.partesDe(id).length; return n > 1 ? ` · ${n}` : ''; };
    const lista = A.BOLSILLOS.map((x) => [x.nombre + cuantos(x.id), (b[x.id] < 0 ? '− ' : '') + A.dinero(Math.abs(b[x.id]))]);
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
        partes: A.BOLSILLOS.filter((x) => b[x.id] > 0).flatMap((x) => {
          const sub = A.partesDe(x.id);
          return sub.length ? sub.map(([n, m]) => [esc(n), m]) : [[x.nombre, b[x.id]]];
        }),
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
      lista: d.lista.map((p) => [esc(p.nombre) + ' · ' + A.cuando(p.fecha), p.falta ? 'falta ' + A.dineroCorto(p.falta) : 'listo']),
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
      etiqueta: idea ? `${A.dineroCorto(idea.libre)} libres` : 'Metas',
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

  // Una tarjeta por meta
  function unaMeta(id) {
    const m = A.todos('metas').find((x) => x.id === id);
    if (!m) return { color: 'recuerdos', etiqueta: 'Meta', vacio: { texto: 'Esta meta ya no está.', boton: 'Meta', hacer: 'nuevo:meta' } };
    const llevas = Math.min(Math.max(0, m.ahorrado || 0), m.precio);
    const pct = m.precio ? llevas / m.precio : 0;
    const falta = m.precio - llevas;
    const semanas = m.fecha ? Math.max(1, Math.ceil(A.diasEntre(A.fecha(), m.fecha) / 7)) : 0;
    const porSemana = semanas ? Math.ceil(falta / semanas / 1000) * 1000 : 0;
    const lista = [['Falta', falta ? A.dinero(falta) : 'nada']];
    if (falta && porSemana) lista.push(['Cada semana', A.dinero(porSemana)]);
    return {
      color: 'recuerdos',
      etiqueta: m.tipo === 'ahorro' ? 'Meta de ahorro' : 'Meta',
      valor: esc(m.nombre),
      sub: falta ? `Faltan ${A.dineroCorto(falta)} de ${A.dineroCorto(m.precio)}${porSemana ? ' · ' + A.dineroCorto(porSemana) + ' por semana' : ''}` : `Completa: ${A.dineroCorto(m.precio)}`,
      lista,
      acciones: pct >= 1 ? [{ texto: m.tipo === 'ahorro' ? 'Ya la usé' : 'Ya compré', hacer: 'comprar:' + m.id }] : [{ texto: 'Apartar', hacer: 'apartarMeta:' + m.id }],
      grafica: { avance: pct, resumen: `${A.dinero(llevas)} de ${A.dinero(m.precio)}, ${Math.round(pct * 100)} %` }
    };
  }

  // Una tarjeta por pago o deuda
  function unPago(id) {
    const p = A.todos('pagos').find((x) => x.id === id);
    if (!p) return { color: 'normal', etiqueta: 'Pago', vacio: { texto: 'Este pago ya no está.', boton: 'Pago', hacer: 'nuevo:pago' } };
    const t = A.tipoPago(p);
    const etiqueta = A.TIPOS_PAGO[t].nombre;
    const c = A.cobertura().find((x) => x.id === id);
    if (!c) {
      return { color: 'normal', etiqueta, valor: esc(p.nombre), sub: 'Al día: nada por pagar ahora', lista: [['Debes', '$ 0']],
        grafica: { avance: 1, resumen: 'Al día' } };
    }
    const cuando = p.sinFecha ? 'sin fecha fija' : (t === 'tarjeta' ? 'límite ' : 'vence ') + A.fechaCorta(p.fecha);
    const pagado = A.recienPagado(p);
    const acciones = [];
    if (c.falta > 0) acciones.push({ texto: 'Apartar', hacer: 'apartarPago:' + id });
    if (!pagado) acciones.push({ texto: 'Pagué', hacer: 'pague:' + id });
    return {
      color: c.falta > 0 && c.dias <= 7 ? 'suave' : 'normal',
      etiqueta,
      valor: esc(p.nombre),
      sub: pagado ? `Pagado el ${A.fechaCorta(p.pagadoEl)} · el próximo ${A.fechaCorta(p.fecha)}` : `${c.falta ? 'Faltan ' + A.dineroCorto(c.falta) + ' de ' + A.dineroCorto(c.monto) : 'Todo apartado: ' + A.dineroCorto(c.monto)} · ${cuando}`,
      lista: [['Apartado', A.dinero(c.cubierto)], ['Falta', c.falta ? A.dinero(c.falta) : 'nada']],
      acciones,
      grafica: { avance: c.monto ? c.cubierto / c.monto : 1, resumen: `${A.dinero(c.cubierto)} apartados de ${A.dinero(c.monto)}` }
    };
  }

  // Apartar de Libre con + y − (para una meta o un pago)
  function hojaApartar({ titulo, texto, sugerido, maximo, alApartar }) {
    const libre = Math.max(0, A.bolsillos().libre);
    maximo = Math.min(maximo, libre);
    if (maximo < 1000) {
      Orbita.app.avisar('No tienes plata en Libre. Pásala desde otro bolsillo con Mover.', { texto: 'Mover', alTocar: () => abrirDinero('bolsillos') });
      return;
    }
    let monto = Math.max(0, Math.min(maximo, sugerido));
    const paso = maximo >= 500000 ? 10000 : 5000;
    Orbita.app.abrirHoja(titulo, () => `
      <p style="margin: 0">${texto} Tienes <strong>${A.dinero(libre)}</strong> libres.</p>
      <div class="reparto__control" style="justify-content: center; gap: 16px">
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
        hoja.querySelector('[data-cambio="1"]').disabled = monto >= maximo;
      };
      hoja.querySelectorAll('[data-cambio]').forEach((b) => b.addEventListener('click', () => {
        monto = Math.max(0, Math.min(maximo, monto + paso * Number(b.dataset.cambio)));
        pintar();
      }));
      pintar();
      hoja.querySelector('[data-no]').addEventListener('click', () => Orbita.app.cerrarHoja());
      hoja.querySelector('[data-si]').addEventListener('click', () => { Orbita.app.cerrarHoja(); if (monto) alApartar(monto); });
    });
  }

  function apartarMeta(id) {
    const m = A.todos('metas').find((x) => x.id === id);
    if (!m) return;
    const falta = Math.max(0, m.precio - (m.ahorrado || 0));
    const idea = A.sugerenciaMeta(id);
    hojaApartar({
      titulo: 'Apartar para ' + m.nombre,
      texto: `Para <strong>${esc(m.nombre)}</strong> faltan ${A.dinero(falta)}.`,
      sugerido: Math.min(idea ? idea.monto : falta, Math.round(Math.max(0, A.bolsillos().libre) * (idea ? 0.5 : 0.2) / 1000) * 1000),
      maximo: falta,
      alApartar: (monto) => { A.apartarParaMeta(id, monto); Orbita.app.avisar(`Apartado ${A.dinero(monto)} para ${m.nombre}. Hazlo en tu banco.`); }
    });
  }

  function apartarPago(id) {
    const c = A.cobertura().find((x) => x.id === id);
    if (!c || c.falta <= 0) return;
    hojaApartar({
      titulo: 'Apartar para ' + c.nombre,
      texto: `Para <strong>${esc(c.nombre)}</strong> faltan ${A.dinero(c.falta)} (${c.sinFecha ? 'sin fecha fija' : 'vence ' + A.cuando(c.fecha)}).`,
      sugerido: c.falta,
      maximo: c.falta,
      alApartar: (monto) => { A.apartarDeLibre(monto, c.nombre, id); Orbita.app.avisar(`Apartado ${A.dinero(monto)} para ${c.nombre}. Hazlo en tu banco.`); }
    });
  }

  // "Pagué" desde la tarjeta: confirmar (y en tarjetas con mínimo, elegir cuánto)
  function preguntarPague(id) {
    const d = A.todos('pagos').find((x) => x.id === id);
    if (!d) return;
    const conMinimo = A.tipoPago(d) === 'tarjeta' && d.minimo > 0 && d.minimo < d.monto;
    Orbita.app.abrirHoja(conMinimo ? '¿Cuánto pagaste?' : '¿Ya pagaste?', () => `
      <p style="margin: 0"><strong>${esc(d.nombre)}</strong> · ${A.dinero(d.monto)}</p>
      <p class="nota" style="margin: 0">Se anota como gasto y sale primero de Pagos y deudas.</p>
      <button class="boton boton--principal" type="button" data-cuanto="todo">${conMinimo ? 'Todo · ' + A.dinero(d.monto) : 'Sí, ya pagué'}</button>
      ${conMinimo ? `<button class="boton" type="button" data-cuanto="minimo">Solo el mínimo · ${A.dinero(d.minimo)}</button>` : ''}
      <button class="boton" type="button" data-no>Todavía no</button>`,
    (hoja) => {
      hoja.querySelector('[data-no]').addEventListener('click', () => Orbita.app.cerrarHoja());
      hoja.querySelectorAll('[data-cuanto]').forEach((b) => b.addEventListener('click', () => { Orbita.app.cerrarHoja(); pagar(id, b.dataset.cuanto); }));
    });
  }

  // Plata en Metas o en Pagos que no es de nadie: ¿a dónde va?
  function hojaSinDueno(bolsillo) {
    const monto = A.sinDueno()[bolsillo];
    if (!monto) return;
    const duenos = bolsillo === 'metas' ? A.todos('metas').map((m) => [m.id, m.nombre]) : A.cobertura().filter((p) => p.falta > 0).map((p) => [p.id, p.nombre]);
    Orbita.app.abrirHoja('Plata sin ' + (bolsillo === 'metas' ? 'meta' : 'pago'), () => `
      <p style="margin: 0">En <strong>${nombreBolsillo(bolsillo)}</strong> hay <strong>${A.dinero(monto)}</strong> que no son de ${bolsillo === 'metas' ? 'ninguna meta' : 'ningún pago'} (puede ser de uno que borraste). ¿A dónde van?</p>
      ${duenos.map(([id, n]) => `<button class="boton" type="button" data-a="${esc(id)}">A ${esc(n)}</button>`).join('')}
      <button class="boton boton--principal" type="button" data-a="libre">A Libre</button>
      <button class="boton" type="button" data-no>Ahora no</button>`,
    (hoja) => {
      hoja.querySelector('[data-no]').addEventListener('click', () => Orbita.app.cerrarHoja());
      hoja.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => {
        Orbita.app.cerrarHoja();
        const m = A.asignarSinDueno(bolsillo, b.dataset.a);
        if (m) Orbita.app.avisar(`Listo: ${A.dinero(m)} ${b.dataset.a === 'libre' ? 'pasaron a Libre' : 'quedaron asignados'}.`);
      }));
    });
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
      <div class="reparto__control" style="justify-content: center; gap: 16px">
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

  const BASE_FIN = {
    bolsillos:   { nombre: 'Bolsillos', descripcion: 'Cómo está repartido tu dinero', inicial: true, tamano: 'l', dibujar: B(bolsillos, true) },
    pagos:       { nombre: 'Pagos y deudas', descripcion: 'Lo que debes y lo apartado', tamano: 'm', dibujar: B(pagos, true) },
    gastosMes:   { nombre: 'Gastos del mes', descripcion: 'Por categoría', inicial: true, tamano: 'm', dibujar: B(gastosMes, true) },
    ahorro:      { nombre: 'Ahorro', descripcion: 'Lo que llevas ahorrado', inicial: true, tamano: 's', dibujar: B(ahorro, true) },
    movimientos: { nombre: 'Movimientos', descripcion: 'Lo que entra y sale', tamano: 's', dibujar: B(movimientos, true) },
    metas:       { nombre: 'Metas (todas)', descripcion: 'Todas tus metas en una tarjeta', tamano: 'm', dibujar: B(metas, true) }
  };
  Orbita.bloques.registrar('finanzas', () => {
    const c = Object.assign({}, BASE_FIN);
    A.todos('metas').forEach((m) => { c['meta-' + m.id] = { nombre: 'Meta: ' + esc(m.nombre), descripcion: 'Cuánto llevas y cuánto falta', tamano: 'm', dibujar: B(() => unaMeta(m.id), true) }; });
    A.todos('pagos').forEach((p) => { c['pago-' + p.id] = { nombre: esc(p.nombre), descripcion: A.TIPOS_PAGO[A.tipoPago(p)].nombre, tamano: 'm', dibujar: B(() => unPago(p.id), true) }; });
    return c;
  });

  /* ---------- Llegó dinero ---------- */

  // opciones: { yaTenia: true } deja marcada la casilla "Es dinero que ya tenía"
  function llegoDinero(opciones = {}) {
    Orbita.app.abrirHoja('Llegó dinero', () => `
      <form class="formulario" novalidate>
        <label class="campo"><span class="campo__texto">¿Cuánto llegó?</span>
          <input class="entrada entrada--grande" name="monto" inputmode="numeric" autocomplete="off" placeholder="$ 0" maxlength="17"></label>
        <label class="campo"><span class="campo__texto">¿De quién o de dónde?</span>
          <input class="entrada" name="de" autocomplete="off" placeholder="Mis papás, trabajo, beca…"></label>
        <label class="campo campo--fila"><input type="checkbox" class="casilla" name="yaTenia" ${opciones.yaTenia ? 'checked' : ''}>
          <span class="campo__texto">Es dinero que ya tenía (no es nuevo: te sugiero ahorrar el 10 %)</span></label>
        <p class="formulario__error" role="alert" hidden></p>
        <button class="boton boton--principal" type="submit">Ver cómo repartirlo</button>
      </form>`,
    (hoja) => {
      const form = hoja.querySelector('form');
      form.elements.monto.addEventListener('input', (e) => {
        const n = e.target.value.replace(/\D/g, '');
        e.target.value = n ? A.dineroCampo(Number(n.slice(0, 12))) : '';
      });
      // Si viene del asistente, llega con el monto y de quién ya puestos
      if (opciones.monto) form.elements.monto.value = A.dineroCampo(opciones.monto);
      if (opciones.de) form.elements.de.value = opciones.de;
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
        if (form.elements.yaTenia.checked) datos.yaTenia = true;
        mostrarReparto(hoja, datos, A.analizar(monto, { yaTenia: datos.yaTenia }));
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

  /* ---------- Pagar una deuda (con Sí / No y Deshacer) ---------- */

  // Marca pagada y deja deshacerlo desde el aviso
  function pagar(id, cuanto) {
    const deuda = A.todos('pagos').find((x) => x.id === id);
    if (!deuda) return;
    const antes = A.foto();
    const r = A.marcarPagado(id, cuanto);
    const queda = (A.todos('pagos').find((x) => x.id === id) || {}).monto || 0;
    const textos = {
      terminado: `¡Terminaste de pagar ${deuda.nombre}!`,
      'al-dia': `${deuda.nombre}: al día hasta el próximo extracto.`,
      queda: `Pagaste el mínimo de ${deuda.nombre}. Quedan ${A.dinero(queda)} para el otro mes.`,
      'otro-mes': `${deuda.nombre}: pagado. Pasó al otro mes.`,
      'otro-ano': `${deuda.nombre}: pagado. Pasó al otro año.`
    };
    Orbita.app.avisar(textos[r] || `${deuda.nombre}: pagado.`, {
      texto: 'Deshacer',
      alTocar: () => { A.restaurar(antes); Orbita.app.avisar('Listo, quedó como antes.'); }
    });
  }

  // Abonar una parte a una deuda
  function abonar(id) {
    const deuda = A.todos('pagos').find((x) => x.id === id);
    if (!deuda) return;
    Orbita.app.abrirHoja('Abonar a ' + deuda.nombre, () => `
      <form class="formulario" novalidate>
        <p class="nota" style="margin: 0">Debes ${A.dinero(deuda.monto)}. Lo que abones sale de tus bolsillos (primero de Pagos y deudas).</p>
        <label class="campo"><span class="campo__texto">¿Cuánto abonas?</span><input class="entrada entrada--grande" name="monto" inputmode="numeric" autocomplete="off" placeholder="$ 0"></label>
        <p class="formulario__error" role="alert" hidden></p>
        <button class="boton boton--principal" type="submit">Abonar</button>
      </form>`,
    (hoja) => {
      const form = hoja.querySelector('form');
      const campo = form.elements.monto;
      campo.addEventListener('input', () => { const n = campo.value.replace(/\D/g, ''); campo.value = n ? A.dineroCampo(Number(n.slice(0, 12))) : ''; });
      setTimeout(() => campo.focus(), 50);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const monto = Number(campo.value.replace(/\D/g, '')) || 0;
        const error = form.querySelector('.formulario__error');
        if (!monto) { error.textContent = 'Escribe cuánto abonas.'; error.hidden = false; return; }
        Orbita.app.cerrarHoja();
        const antes = A.foto();
        const queda = A.abonar(id, monto);
        Orbita.app.avisar(queda ? `Abonaste ${A.dinero(Math.min(monto, deuda.monto))}. Quedan ${A.dinero(queda)}.` : `¡Terminaste de pagar ${deuda.nombre}!`, {
          texto: 'Deshacer',
          alTocar: () => { A.restaurar(antes); Orbita.app.avisar('Listo, quedó como antes.'); }
        });
      });
    });
  }

  // Botón Pagué → "¿Pagaste? Sí / No". Si no tocas nada en 5 segundos, vuelve a como estaba.
  function conectarPague(zona) {
    zona.querySelectorAll('[data-abonar]').forEach((b) => b.addEventListener('click', () => abonar(b.dataset.abonar)));
    zona.querySelectorAll('[data-pague]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.pague;
      const deuda = A.todos('pagos').find((x) => x.id === id) || {};
      // Tarjeta con pago mínimo: ¿pagaste todo o solo el mínimo?
      const conMinimo = A.tipoPago(deuda) === 'tarjeta' && deuda.minimo > 0 && deuda.minimo < deuda.monto;
      const caja = document.createElement('span');
      caja.className = 'fin-confirmar';
      caja.innerHTML = conMinimo
        ? '<span>¿Cuánto?</span><button type="button" class="fin-confirmar__si" data-cuanto="todo">Todo</button><button type="button" class="fin-confirmar__si" data-cuanto="minimo">Mínimo</button><button type="button" class="fin-confirmar__no">No</button>'
        : '<span>¿Pagaste?</span><button type="button" class="fin-confirmar__si" data-cuanto="todo">Sí</button><button type="button" class="fin-confirmar__no">No</button>';
      b.replaceWith(caja);
      const volver = () => { if (caja.isConnected) caja.replaceWith(b); };
      const tiempo = setTimeout(volver, conMinimo ? 8000 : 5000);
      caja.querySelector('.fin-confirmar__no').addEventListener('click', () => { clearTimeout(tiempo); volver(); b.focus(); });
      caja.querySelectorAll('[data-cuanto]').forEach((x) => x.addEventListener('click', () => { clearTimeout(tiempo); pagar(id, x.dataset.cuanto); }));
      caja.querySelector('[data-cuanto]').focus();
    }));
  }

  /* ---------- Tu dinero: historial, bolsillos y deudas ---------- */

  const ICONOS = { entro: Orbita.icono('entra', 16), salio: Orbita.icono('sale', 16), pago: Orbita.icono('check', 16), movio: Orbita.icono('mover', 16) };
  const nombreBolsillo = (id) => (A.BOLSILLOS.find((x) => x.id === id) || { nombre: id }).nombre;
  let avisoSinDueno = false;
  const estadoDinero = { pestana: 'historial', filtro: 'todo', bolsillo: null };

  function filaMovimiento(m, soloBolsillo) {
    const signo = soloBolsillo ? (m.cambios[soloBolsillo] >= 0 ? '+' : '−') : m.tipo === 'entro' ? '+' : m.tipo === 'movio' ? '' : '−';
    const monto = soloBolsillo ? Math.abs(m.cambios[soloBolsillo]) : m.monto;
    const detalle = m.tipo === 'movio' ? 'Movimiento'
      : m.tipo === 'entro' ? 'Entró'
      : (A.CATEGORIAS.find((c) => c.id === m.categoria) || { nombre: m.tipo === 'pago' ? 'Pago' : 'Gasto' }).nombre;
    const bolsillos = Object.keys(m.cambios || {}).filter((k) => m.cambios[k]).map(nombreBolsillo);
    const hora = m.hora ? new Date(m.hora).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }) : '';
    return `<li><button type="button" class="mov mov--${m.tipo}" data-mov="${m.id}">
      <span class="mov__icono" aria-hidden="true">${ICONOS[m.tipo] || '•'}</span>
      <span class="mov__texto"><strong>${esc(m.texto)}</strong>
        <small>${detalle}${!soloBolsillo && m.tipo !== 'movio' && bolsillos.length ? ' · ' + bolsillos.join(', ') : ''}${hora ? ' · ' + hora : ''}</small></span>
      <strong class="mov__monto">${signo ? signo + ' ' : ''}${A.dinero(monto)}</strong>
    </button></li>`;
  }

  // Lista agrupada por día
  function listaPorDia(lista, soloBolsillo) {
    if (!lista.length) return '<p class="nota">Todavía no hay nada aquí.</p>';
    const dias = {};
    lista.forEach((m) => { (dias[m.fecha] = dias[m.fecha] || []).push(m); });
    return Object.keys(dias).map((f) => `
      <h4 class="mov__dia">${f === A.fecha() ? 'Hoy' : A.aFecha(f).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}</h4>
      <ul class="movs">${dias[f].map((m) => filaMovimiento(m, soloBolsillo)).join('')}</ul>`).join('');
  }

  function vistaHistorial() {
    const filtros = [['todo', 'Todo'], ['entro', 'Entró'], ['salio', 'Salió'], ['movio', 'Movimientos']];
    const f = estadoDinero.filtro;
    const lista = A.historial().filter((m) => f === 'todo' || m.tipo === f || (f === 'salio' && m.tipo === 'pago'));
    return `<div class="opciones" style="grid-template-columns: 1fr 1fr">
        <button class="boton" type="button" data-resumen="0">${Orbita.icono('grafica')} Este mes</button>
        <button class="boton" type="button" data-resumen="1">${Orbita.icono('grafica')} Mes pasado</button>
      </div>
      <div class="chips chips--fila">${filtros.map(([id, n]) => `<button class="chip" type="button" data-filtro-mov="${id}" aria-pressed="${f === id}">${n}</button>`).join('')}</div>
      <p class="nota" style="margin: 0">Toca un movimiento para verlo, corregirlo o borrarlo.</p>
      ${listaPorDia(lista)}`;
  }

  function vistaBolsillos() {
    const b = A.bolsillos();
    if (estadoDinero.bolsillo) {
      const id = estadoDinero.bolsillo;
      const lista = A.historial().filter((m) => m.cambios && m.cambios[id]);
      const sub = A.partesDe(id);
      const sd = (A.sinDueno()[id]) || 0;
      return `<button class="boton boton--pastilla" type="button" data-volver>‹ Todos los bolsillos</button>
        <div class="bolsillo__cabeza"><span class="etiqueta">${nombreBolsillo(id)}</span><strong>${A.dinero(b[id])}</strong></div>
        ${sub.length ? `<ul class="bolsillos bolsillos--sub">${sub.map(([n, m]) => `<li><span>${esc(n)}</span><strong>${A.dinero(m)}</strong></li>`).join('')}</ul>` : ''}
        ${sd ? `<button class="boton boton--principal" type="button" data-sin-dueno="${id}">Asignar ${A.dinero(sd)} sin ${id === 'metas' ? 'meta' : 'pago'}</button>` : ''}
        ${listaPorDia(lista, id)}`;
    }
    return `<div class="opciones" style="grid-template-columns: 1fr 1fr">
        <button class="boton boton--principal" type="button" data-mover>${Orbita.icono('mover')} Mover</button>
        <button class="boton" type="button" data-ajustar>${Orbita.icono('ajustes')} Reparto y colchón</button>
      </div>
      <ul class="bolsillos">${A.BOLSILLOS.map((x) => `<li><button type="button" data-bolsillo="${x.id}">
        <span>${x.nombre}</span><strong>${A.dinero(b[x.id])}</strong><span aria-hidden="true">›</span></button>
        ${A.partesDe(x.id).length ? `<ul class="bolsillos--sub">${A.partesDe(x.id).map(([n, m]) => `<li><span>${esc(n)}</span><strong>${A.dineroCorto(m)}</strong></li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>
      <p class="nota" style="margin: 0">Toca un bolsillo para ver lo que entró y salió de él.</p>`;
  }

  function vistaDeudas() {
    const d = A.estadoDeudas();
    const pagados = A.todos('pagados').slice().reverse();
    return `<button class="boton boton--principal" type="button" data-nuevo-pago>+ Agregar deuda</button>
      <h4 class="mov__dia">Por pagar · ${A.dinero(d.total)}</h4>
      ${d.lista.length || filasAlDia() ? `<ul class="fin-lista">${d.lista.map(filaDeuda).join('')}${filasAlDia()}</ul>` : '<p class="nota">No debes nada.</p>'}
      <h4 class="mov__dia">Ya pagadas</h4>
      ${pagados.length ? `<ul class="movs">${pagados.map((p) => `<li class="mov mov--pago"><span class="mov__icono" aria-hidden="true">${Orbita.icono('check')}</span>
        <span class="mov__texto"><strong>${esc(p.nombre)}</strong><small>Pagada el ${A.fechaCorta(p.fecha)} · vencía el ${A.fechaCorta(p.vencia)}</small></span>
        <strong class="mov__monto">${A.dinero(p.monto)}</strong></li>`).join('')}</ul>` : '<p class="nota">Aquí verás lo que vayas pagando.</p>'}`;
  }

  // Ventana para mover entre bolsillos
  function vistaMover() {
    const b = A.bolsillos();
    const opciones = (sel) => A.BOLSILLOS.map((x) => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${x.nombre} (${A.dineroCorto(b[x.id])})</option>`).join('');
    const de = A.BOLSILLOS.slice().sort((x, y) => b[y.id] - b[x.id])[0].id;
    return `<button class="boton boton--pastilla" type="button" data-volver>‹ Volver</button>
      <form class="formulario" id="form-mover" novalidate>
        <label class="campo"><span class="campo__texto">De</span><select class="entrada" name="de">${opciones(de)}</select></label>
        <label class="campo"><span class="campo__texto">A</span><select class="entrada" name="a">${opciones(de === 'ahorro' ? 'libre' : 'ahorro')}</select></label>
        <label class="campo"><span class="campo__texto">¿Cuánto?</span><input class="entrada entrada--grande" name="monto" inputmode="numeric" autocomplete="off" placeholder="$ 0"></label>
        <label class="campo campo--fila" id="aviso-ahorro" hidden><input type="checkbox" class="casilla" name="seguro"><span class="campo__texto">Sí, quiero sacar de mi ahorro</span></label>
        <p class="formulario__error" role="alert" hidden></p>
        <button class="boton boton--principal" type="submit">Mover</button>
      </form>`;
  }

  function abrirDinero(pestana) {
    estadoDinero.pestana = pestana || 'historial';
    estadoDinero.bolsillo = null;
    Orbita.app.abrirHoja('Tu dinero', () => '<div id="tu-dinero"></div>', () => pintarDinero());
  }

  function pintarDinero() {
    const caja = document.getElementById('tu-dinero');
    if (!caja) return;
    const p = estadoDinero.pestana;
    const vista = p === 'mover' ? vistaMover() : p === 'ajustar' ? vistaAjustar() : p === 'bolsillos' ? vistaBolsillos() : p === 'deudas' ? vistaDeudas() : vistaHistorial();
    caja.innerHTML = `
      <div class="pestanas pestanas--3" role="tablist">
        ${[['historial', 'Historial'], ['bolsillos', 'Bolsillos'], ['deudas', 'Deudas']].map(([id, n]) => `<button type="button" role="tab" data-pestana="${id}" aria-selected="${p === id || ((p === 'mover' || p === 'ajustar') && id === 'bolsillos')}">${n}</button>`).join('')}
      </div>
      <div class="tu-dinero__vista">${vista}</div>`;
    caja.querySelectorAll('[data-pestana]').forEach((b) => b.addEventListener('click', () => { estadoDinero.pestana = b.dataset.pestana; estadoDinero.bolsillo = null; pintarDinero(); }));
    caja.querySelectorAll('[data-filtro-mov]').forEach((b) => b.addEventListener('click', () => { estadoDinero.filtro = b.dataset.filtroMov; pintarDinero(); }));
    caja.querySelectorAll('[data-bolsillo]').forEach((b) => b.addEventListener('click', () => { estadoDinero.bolsillo = b.dataset.bolsillo; pintarDinero(); }));
    caja.querySelectorAll('[data-volver]').forEach((b) => b.addEventListener('click', () => { estadoDinero.pestana = 'bolsillos'; estadoDinero.bolsillo = null; pintarDinero(); }));
    caja.querySelectorAll('[data-sin-dueno]').forEach((b) => b.addEventListener('click', () => hojaSinDueno(b.dataset.sinDueno)));
    caja.querySelectorAll('[data-mover]').forEach((b) => b.addEventListener('click', () => { estadoDinero.pestana = 'mover'; pintarDinero(); }));
    caja.querySelectorAll('[data-ajustar]').forEach((b) => b.addEventListener('click', () => { estadoDinero.pestana = 'ajustar'; pintarDinero(); }));
    caja.querySelectorAll('[data-resumen]').forEach((b) => b.addEventListener('click', () => abrirResumen(Number(b.dataset.resumen))));
    caja.querySelectorAll('[data-mov]').forEach((b) => b.addEventListener('click', () => abrirMovimiento(b.dataset.mov)));
    if (estadoDinero.pestana === 'ajustar') conectarAjustar(caja);
    caja.querySelectorAll('[data-nuevo-pago]').forEach((b) => b.addEventListener('click', () => Orbita.formularios.abrir('pago')));
    caja.querySelectorAll('[data-editar-pago]').forEach((b) => b.addEventListener('click', () => Orbita.formularios.abrir('pago', null, A.todos('pagos').find((x) => x.id === b.dataset.editarPago))));
    conectarPague(caja);
    const form = caja.querySelector('#form-mover');
    if (form) {
      const avisoAhorro = form.querySelector('#aviso-ahorro');
      const revisar = () => { avisoAhorro.hidden = form.elements.de.value !== 'ahorro'; };
      form.elements.de.addEventListener('change', revisar);
      revisar();
      form.elements.monto.addEventListener('input', (e) => { const n = e.target.value.replace(/\D/g, ''); e.target.value = n ? A.dineroCampo(Number(n.slice(0, 12))) : ''; });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const de = form.elements.de.value, a = form.elements.a.value;
        const monto = Number(form.elements.monto.value.replace(/\D/g, ''));
        const error = form.querySelector('.formulario__error');
        const hay = A.bolsillos()[de];
        let mal = '';
        if (de === a) mal = 'Elige dos bolsillos distintos.';
        else if (!monto) mal = 'Escribe cuánto quieres mover.';
        else if (monto > hay) mal = `En ${nombreBolsillo(de)} solo hay ${A.dinero(hay)}.`;
        else if (de === 'ahorro' && !form.elements.seguro.checked) mal = 'Marca la casilla para sacar de tu ahorro.';
        if (mal) { error.textContent = mal; error.hidden = false; return; }
        A.moverBolsillo(de, a, monto);
        Orbita.app.avisar(`Moviste ${A.dinero(monto)} de ${nombreBolsillo(de)} a ${nombreBolsillo(a)}. Hazlo en tu banco.`);
        estadoDinero.pestana = 'bolsillos';
        pintarDinero();
      });
    }
  }

  // Si la ventana "Tu dinero" está abierta y algo cambia, se vuelve a dibujar
  window.addEventListener('orbita:cambio', () => { if (estadoDinero.pestana !== 'mover' && estadoDinero.pestana !== 'ajustar') pintarDinero(); });

  /* ---------- Ver, corregir o borrar un movimiento ---------- */

  function abrirMovimiento(id) {
    const m = A.historial().find((x) => x.id === id);
    if (!m) return;
    const ref = m.refId || (/^[ig]/.test(m.id) ? m.id.slice(1) : null);
    const gasto = m.tipo === 'salio' && ref ? A.todos('gastos').find((g) => g.id === ref) : null;
    const tipos = { entro: 'Entró dinero', salio: 'Gasto', pago: 'Pago de deuda', movio: 'Movimiento entre bolsillos' };
    const cambios = Object.entries(m.cambios || {}).filter(([, v]) => v);
    const queBorra = { entro: 'Se quita lo que entró de cada bolsillo.', salio: 'El dinero vuelve a sus bolsillos.', pago: 'El dinero vuelve y la deuda aparece otra vez.', movio: 'El dinero vuelve a donde estaba.' };
    Orbita.app.abrirHoja(tipos[m.tipo] || 'Movimiento', () => `
      <div class="mov__detalle"><strong>${esc(m.texto)}</strong><span class="mov__grande">${A.dinero(m.monto)}</span>
        <span class="nota">${A.aFecha(m.fecha).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
      ${cambios.length ? `<ul class="movs">${cambios.map(([k, v]) => `<li class="mov"><span class="mov__texto"><strong>${nombreBolsillo(k)}</strong></span><strong class="mov__monto">${v > 0 ? '+' : '−'} ${A.dinero(Math.abs(v))}</strong></li>`).join('')}</ul>` : ''}
      ${gasto ? '<button class="boton boton--principal" type="button" data-editar>Corregir este gasto</button>' : ''}
      ${m.tipo === 'entro' ? '<p class="nota" style="margin: 0">Para corregir lo que entró, bórralo y vuelve a anotarlo con Llegó dinero.</p>' : ''}
      <button class="boton boton--peligro" type="button" data-borrar-mov>Borrar</button>
      <p class="nota" style="margin: 0">${queBorra[m.tipo] || ''}</p>`,
    (hoja) => {
      const editar = hoja.querySelector('[data-editar]');
      if (editar) editar.addEventListener('click', () => {
        const antes = A.foto();
        Orbita.formularios.abrir('gasto', () => Orbita.app.avisar('Gasto corregido', { texto: 'Deshacer', alTocar: () => A.restaurar(antes) }), null, {
          titulo: 'Corregir gasto', prefill: gasto, antes: () => A.borrarMovimiento(id)
        });
      });
      const borrar = hoja.querySelector('[data-borrar-mov]');
      borrar.addEventListener('click', () => {
        if (!borrar.dataset.seguro) { borrar.dataset.seguro = '1'; borrar.textContent = 'Toca otra vez para borrar'; return; }
        const antes = A.foto();
        Orbita.app.cerrarHoja();
        A.borrarMovimiento(id);
        Orbita.app.avisar('Borrado', { texto: 'Deshacer', alTocar: () => A.restaurar(antes) });
      });
    });
  }

  /* ---------- Resumen del mes ---------- */

  function abrirResumen(atras = 0) {
    const r = A.resumenMes(atras);
    if (atras === 1) Orbita.datos.guardar('resumen-visto', A.fecha().slice(0, 7));
    const comparar = (ahora, antes, malo) => {
      if (!antes) return '';
      const p = Math.round(((ahora - antes) / antes) * 100);
      if (!p) return '<small>igual que el mes anterior</small>';
      const sube = p > 0;
      return `<small class="${sube === malo ? 'fin-rojo' : 'fin-verde'}">${Orbita.icono(sube ? 'sale' : 'entra', 14)} ${Math.abs(p)} % que el mes anterior</small>`;
    };
    const fila = (n, ahora, antes, malo) => `<div><span>${n}</span><strong>${A.dinero(ahora)}</strong>${comparar(ahora, antes, malo)}</div>`;
    const balance = r.c.entro - r.c.gasto;
    Orbita.app.abrirHoja(`Resumen de ${r.nombre}`, () => `
      <div class="fin-cifras fin-cifras--4 resumen">
        ${fila('Entró', r.c.entro, r.antes.entro, false)}
        ${fila('Gastaste', r.c.gasto, r.antes.gasto, true)}
        ${fila('Ahorraste', r.c.ahorro, r.antes.ahorro, false)}
        ${fila('Pagaste', r.c.pagado, r.antes.pagado, false)}
      </div>
      <p class="fin-aviso ${balance >= 0 ? 'fin-aviso--bien' : 'fin-aviso--rojo'}">${balance >= 0 ? `Te quedaron ${A.dinero(balance)} de lo que entró.` : `Gastaste ${A.dinero(-balance)} más de lo que entró.`}</p>
      ${r.porCategoria.length ? `<h4 class="mov__dia">En qué gastaste</h4>
        <div class="resumen__barras">${r.porCategoria.map(([n, m]) => `<div><span>${n}</span><i style="width: ${(m / r.porCategoria[0][1]) * 100}%"></i><strong>${A.dineroCorto(m)}</strong></div>`).join('')}</div>` : '<p class="nota">No hubo gastos este mes.</p>'}
      <button class="boton" type="button" data-otro-mes>${atras === 0 ? 'Ver el mes pasado' : 'Ver este mes'}</button>`,
    (hoja) => hoja.querySelector('[data-otro-mes]').addEventListener('click', () => abrirResumen(atras === 0 ? 1 : 0)));
  }

  /* ---------- Reparto y colchón (los ajustas tú) ---------- */

  function vistaAjustar() {
    const r = A.reparto();
    const c = A.colchon();
    const propios = A.BOLSILLOS.filter((x) => x.propio);
    const campoPct = (id, nombre, valor) => `<label class="ajustar__fila"><span>${nombre}</span>
      <span class="ajustar__pct"><input class="entrada" type="number" inputmode="numeric" min="0" max="60" step="1" data-pct="${id}" value="${valor}"> %</span></label>`;
    return `<button class="boton boton--pastilla" type="button" data-volver>‹ Volver</button>
      <h4 class="mov__dia">Cuánto va a cada bolsillo cuando llega dinero</h4>
      <p class="nota" style="margin: 0">Después del ahorro obligatorio y los pagos. Transporte y Salidas usan este % mientras la app aprende cuánto gastas. Lo que sobra va a Libre.</p>
      ${A.tieneBolsillo('transporte') ? campoPct('transporte', 'Transporte', r.transporte) : ''}
      ${A.tieneBolsillo('salidas') ? campoPct('salidas', 'Salidas', r.salidas) : ''}
      ${campoPct('metas', 'Metas (si tienes)', r.metas)}
      ${propios.map((x) => `<div class="ajustar__propio">${campoPct(x.id, esc(x.nombre), x.pct || 0)}<button class="boton boton--pastilla" type="button" data-quitar-bolsillo="${x.id}" aria-label="Quitar ${esc(x.nombre)}">Quitar</button></div>`).join('')}
      <form class="chips__nuevo" id="nuevo-bolsillo"><input class="entrada" name="nombre" autocomplete="off" placeholder="Nuevo bolsillo (ej. Comida)"><button class="boton" type="submit">Agregar</button></form>
      <p class="nota" style="margin: 0">Si le pones el nombre de una categoría (ej. Comida), esos gastos salen de ese bolsillo.</p>
      <h4 class="mov__dia">Bolsillos sugeridos</h4>
      ${A.OCULTABLES.map((id) => `<div class="fila"><div class="fila__texto"><strong>${id === 'transporte' ? 'Transporte' : 'Salidas'}</strong><span class="nota">${id === 'transporte' ? 'Gasolina, bus, taxi' : 'Planes, comer afuera'}. Si lo quitas, su plata pasa a Libre.</span></div>
        <button class="interruptor" type="button" role="switch" data-sugerido="${id}" aria-checked="${A.tieneBolsillo(id)}" aria-label="Bolsillo ${id === 'transporte' ? 'Transporte' : 'Salidas'}"></button></div>`).join('')}
      <p class="formulario__error" id="error-ajustar" role="alert" hidden></p>
      <h4 class="mov__dia">Colchón del ahorro</h4>
      <p class="nota" style="margin: 0">Lo mínimo que no se toca. Lo que tengas de ahorro por encima del colchón te lo sugiero para metas o deudas.</p>
      <label class="campo"><span class="campo__texto">Colchón ${c.auto ? `(automático: lo que gastas en un mes${c.sinDatos ? ', aún no hay gastos' : ''})` : ''}</span>
        <input class="entrada" id="colchon" inputmode="numeric" autocomplete="off" placeholder="Automático" value="${c.auto ? '' : A.dinero(c.monto)}"></label>
      <button class="boton boton--principal" type="button" data-guardar-ajustes>Guardar</button>`;
  }

  function conectarAjustar(caja) {
    const colchon = caja.querySelector('#colchon');
    colchon.addEventListener('input', () => { const n = colchon.value.replace(/\D/g, ''); colchon.value = n ? A.dineroCampo(Number(n.slice(0, 12))) : ''; });
    caja.querySelectorAll('[data-quitar-bolsillo]').forEach((b) => b.addEventListener('click', () => {
      if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = '¿Seguro?'; return; }
      A.quitarBolsillo(b.dataset.quitarBolsillo);
      pintarDinero();
    }));
    caja.querySelectorAll('[data-sugerido]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.sugerido;
      A.ocultarBolsillo(id, A.tieneBolsillo(id));
      Orbita.app.avisar(A.tieneBolsillo(id) ? 'Bolsillo agregado' : 'Bolsillo quitado: su plata pasó a Libre');
      pintarDinero();
    }));
    caja.querySelector('#nuevo-bolsillo').addEventListener('submit', (e) => {
      e.preventDefault();
      const nombre = e.target.elements.nombre.value.trim();
      if (!nombre) return e.target.elements.nombre.focus();
      if (A.BOLSILLOS.some((x) => x.nombre.toLowerCase() === nombre.toLowerCase())) {
        const error = caja.querySelector('#error-ajustar'); error.textContent = 'Ya tienes un bolsillo con ese nombre.'; error.hidden = false; return;
      }
      A.agregarBolsillo(nombre.charAt(0).toUpperCase() + nombre.slice(1), 10);
      pintarDinero();
    });
    caja.querySelector('[data-guardar-ajustes]').addEventListener('click', () => {
      const valores = {};
      caja.querySelectorAll('[data-pct]').forEach((i) => { valores[i.dataset.pct] = Math.max(0, Math.min(60, Math.round(Number(i.value) || 0))); });
      const total = Object.values(valores).reduce((a, n) => a + n, 0);
      if (total > 90) {
        const error = caja.querySelector('#error-ajustar'); error.textContent = `Suman ${total} %: deja algo para Libre (máximo 90 %).`; error.hidden = false; return;
      }
      const r0 = A.reparto();
      A.guardarReparto({ transporte: valores.transporte ?? r0.transporte, salidas: valores.salidas ?? r0.salidas, metas: valores.metas });
      A.BOLSILLOS.filter((x) => x.propio).forEach((x) => A.cambiarPctBolsillo(x.id, valores[x.id]));
      const n = colchon.value.replace(/\D/g, '');
      A.guardarColchon(n ? Number(n) : null);
      Orbita.app.avisar('Reparto y colchón guardados');
      estadoDinero.pestana = 'bolsillos';
      pintarDinero();
    });
  }

  /* ---------- Usar el ahorro extra (por encima del colchón) ---------- */

  function ofrecerAhorro() {
    const s = A.sugerenciaAhorro();
    if (!s) return;
    let monto = s.monto;
    const paso = s.maximo >= 500000 ? 10000 : 5000;
    Orbita.app.abrirHoja('¿Usar tu ahorro extra?', () => `
      <p style="margin: 0">Tienes <strong>${A.dinero(s.extra)}</strong> de ahorro por encima de tu colchón (${A.dinero(s.colchon.monto)}).
        Para <strong>${esc(s.destino.nombre)}</strong> faltan ${A.dinero(s.destino.falta)}.</p>
      <p class="nota" style="margin: 0">Te sugiero usar la mitad de lo que sobra. El colchón no se toca.</p>
      <div class="reparto__control" style="justify-content: center; gap: 16px">
        <button class="boton boton--redondo" type="button" data-cambio="-1" aria-label="Menos">−</button>
        <strong class="reparto__monto apartar__monto" id="monto-apartar" aria-live="polite">${A.dinero(monto)}</strong>
        <button class="boton boton--redondo" type="button" data-cambio="1" aria-label="Más">+</button>
      </div>
      <button class="boton boton--principal" type="button" data-si>Usar para ${esc(s.destino.nombre)}</button>
      <button class="boton" type="button" data-no>Este mes no</button>`,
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
      hoja.querySelector('[data-no]').addEventListener('click', () => { A.noUsarAhorroEsteMes(); Orbita.app.cerrarHoja(); window.dispatchEvent(new CustomEvent('orbita:cambio', { detail: {} })); });
      hoja.querySelector('[data-si]').addEventListener('click', () => {
        Orbita.app.cerrarHoja();
        if (!monto) return;
        A.usarAhorro(s.destino, monto);
        Orbita.app.avisar(`${A.dinero(monto)} de tu ahorro para ${s.destino.nombre}. Hazlo en tu banco.`);
      });
    });
  }

  /* ---------- Para hoy: avisos y sugerencias en un solo lugar ---------- */

  function paraHoy() {
    const filas = [];
    const banco = A.pendientesBanco();
    if (banco.length) filas.push([Orbita.icono('banco', 20), `<strong>${banco.length} ${banco.length === 1 ? 'cosa' : 'cosas'} por hacer en tu banco</strong><small>${esc(banco[0].texto)}${banco.length > 1 ? '…' : ''}</small>`, 'Ver', 'banco']);
    const d = A.estadoDeudas();
    // Solo avisa que falta si ni con lo libre alcanza (si alcanza, la sugerencia de apartar lo resuelve)
    if (d.faltaUrgente > Math.max(0, A.bolsillos().libre)) filas.push([Orbita.icono('alerta', 20), `<strong>Te faltan ${A.dinero(d.faltaUrgente)}</strong><small>para lo que vence antes del ${A.fechaCorta(d.proxima.fecha)}</small>`, '', '']);
    const deuda = A.sugerenciaDeuda();
    if (deuda) filas.push([Orbita.icono('moneda', 20), `<strong>Aparta ${A.dinero(deuda.monto)} para ${esc(deuda.pago.nombre)}</strong><small>Tienes ${A.dinero(deuda.libre)} libres</small>`, 'Apartar', 'deuda']);
    const meta = deuda ? null : A.sugerenciaMeta();
    if (meta) filas.push([Orbita.icono('meta', 20), `<strong>Aparta ${A.dinero(meta.monto)} para ${esc(meta.meta.nombre)}</strong><small>Tienes ${A.dinero(meta.libre)} libres</small>`, 'Apartar', 'meta:' + meta.meta.id]);
    const ahorro = A.sugerenciaAhorro();
    // Si lo libre ya cubre esa deuda, no sugiere usar el ahorro para lo mismo
    if (ahorro && !(deuda && ahorro.destino.tipo === 'deuda')) filas.push([Orbita.icono('alcancia', 20), `<strong>Usa ${A.dinero(ahorro.monto)} de tu ahorro extra</strong><small>para ${esc(ahorro.destino.nombre)} · sobra del colchón</small>`, 'Ver', 'ahorro']);
    const hoy = new Date();
    if (hoy.getDate() <= 7 && Orbita.datos.leer('resumen-visto', '') !== A.fecha().slice(0, 7) && A.cuenta('mes', 1).gasto + A.cuenta('mes', 1).entro > 0) {
      filas.push([Orbita.icono('grafica', 20), `<strong>Tu resumen de ${A.resumenMes(1).nombre.split(' ')[0]}</strong><small>Lo que entró, gastaste y ahorraste</small>`, 'Ver', 'resumen']);
    }
    if (!filas.length) return '';
    return `<section class="fin-tarjeta para-hoy" aria-labelledby="para-hoy-t">
      <span class="etiqueta" id="para-hoy-t">Para hoy</span>
      <ul class="para-hoy__lista">${filas.map(([icono, texto, boton, accion]) => `<li>
        <span class="para-hoy__icono" aria-hidden="true">${icono}</span><span class="para-hoy__texto">${texto}</span>
        ${boton ? `<button class="boton boton--pastilla" type="button" data-hoy="${accion}">${boton}</button>` : ''}
      </li>`).join('')}</ul>
    </section>`;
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
          <span class="banco__check" aria-hidden="true">${estado(t) ? Orbita.icono('check', 14) : ''}</span>
          <span>${esc(t.texto)}${!ingresoId && t.de ? `<small>De ${esc(t.de)} · ${A.fechaCorta(t.fecha)}</small>` : ''}</span>
        </button></li>`).join('') : '<li class="nota">No hay nada pendiente.</li>';
        ul.querySelectorAll('[data-ing]').forEach((b) => b.addEventListener('click', () => {
          A.marcarBanco(b.dataset.ing, Number(b.dataset.i), b.getAttribute('aria-pressed') !== 'true');
          pintar();
        }));
      };
      pintar();
      hoja.querySelector('[data-listo]').addEventListener('click', () => Orbita.app.cerrarHoja());
    });
  }

  /* ---------- Acciones ---------- */

  function hacer(accion) {
    const [que, dato] = accion.split(':');
    if (que === 'nuevo') Orbita.formularios.abrir(dato);
    else if (que === 'pagado') pagar(dato);
    else if (que === 'comprar') A.comprarMeta(dato);
    else if (que === 'apartarMeta') apartarMeta(dato);
    else if (que === 'apartarPago') apartarPago(dato);
    else if (que === 'pague') preguntarPague(dato);
    else if (que === 'llego') llegoDinero();
  }

  // Cada meta y cada pago nuevo hace aparecer su tarjeta (una sola vez: si la quitas, no vuelve)
  function mostrarMetas() {
    const orden = Orbita.bloques.leerOrden('finanzas');
    const vistos = Orbita.datos.leer('bloques-auto-finanzas', []);
    let cambio = false;
    if (!Orbita.datos.leer('bloques-metas-separadas', false)) {
      // Una vez: la tarjeta de todas las metas da paso a una por meta
      const i = orden.findIndex((b) => b.id === 'metas');
      if (i >= 0) { orden.splice(i, 1); cambio = true; }
      Orbita.datos.guardar('bloques-metas-separadas', true);
    }
    const ids = A.todos('metas').map((m) => 'meta-' + m.id).concat(A.todos('pagos').map((p) => 'pago-' + p.id));
    const nuevos = ids.filter((id) => !vistos.includes(id));
    nuevos.forEach((id) => {
      vistos.push(id);
      if (orden.some((b) => b.id === id)) return;
      let filas = 0;
      orden.forEach((b) => { filas = Math.max(filas, b.fila + Orbita.bloques.TAMANOS[b.tam].filas); });
      orden.push({ id, tam: 'm', col: 0, fila: filas });
      cambio = true;
    });
    if (nuevos.length) Orbita.datos.guardar('bloques-auto-finanzas', vistos.filter((id) => ids.includes(id)).slice(-200));
    if (cambio) Orbita.bloques.guardarOrden('finanzas', orden);
  }

  // Qué periodo mira la tarjeta de gastos
  const estado = { periodo: 'hoy' };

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
      <div class="reparto__control" style="justify-content: center; gap: 16px">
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

  // Una fila de pago o deuda: ícono del tipo, nombre, cuándo, detalle del tipo, monto y botones
  function filaDeuda(p) {
    const t = A.tipoPago(p);
    const cuando = p.sinFecha ? 'Sin fecha fija' : p.dias < 0 ? 'Vencida' : `${A.cuando(p.fecha)} · ${A.fechaCorta(p.fecha)}`;
    const detalle = A.detallePago(p);
    const extra = [];
    if (t === 'tarjeta') {
      const compra = A.compraHoyPaga(p);
      if (compra) extra.push(`Si compras hoy, lo pagas el ${A.fechaCorta(compra)}`);
      const interes = A.interesMinimo(p);
      if (interes) extra.push(`Si pagas solo el mínimo (${A.dineroCorto(p.minimo)}), te cobran unos ${A.dinero(interes)} de intereses`);
    }
    if (t === 'prestamo' && p.cuotas) extra.push(`Te faltan ${A.dinero(p.monto * (p.cuotas - (p.pagadas || 0)))} en total`);
    const puedeAbonar = t === 'persona' || t === 'tarjeta' || (t === 'otro' && !p.mensual);
    return `<li class="fin-deuda">
      <span class="fin-deuda__icono" aria-hidden="true">${Orbita.icono(A.TIPOS_PAGO[t].icono, 16)}</span>
      <div class="fin-deuda__cuerpo">
        <button type="button" class="fin-deuda__info" data-editar-pago="${p.id}" aria-label="Editar ${esc(p.nombre)}">
          <span class="fin-deuda__fila"><span class="fin-deuda__nombre">${esc(p.nombre)}</span><strong>${A.dinero(p.monto)}</strong></span>
          <span class="fin-deuda__fila"><small>${cuando}</small><small>${p.falta ? 'falta ' + A.dineroCorto(p.falta) : 'apartado'}</small></span>
          ${detalle ? `<small class="fin-deuda__extra">${esc(detalle)}</small>` : ''}
          ${extra.map((x) => `<small class="fin-deuda__extra">${esc(x)}</small>`).join('')}
        </button>
        ${A.recienPagado(p) ? `<span class="fin-deuda__pagado">${Orbita.icono('check', 16)} Pagado el ${A.fechaCorta(p.pagadoEl)}</span>` : `<span class="fin-deuda__botones">
          <button type="button" class="boton boton--pastilla fin-deuda__pague" data-pague="${p.id}" aria-label="Marcar ${esc(p.nombre)} como pagada">Pagué</button>
          ${puedeAbonar ? `<button type="button" class="boton boton--pastilla fin-deuda__abonar" data-abonar="${p.id}" aria-label="Abonar a ${esc(p.nombre)}">Abonar</button>` : ''}
        </span>`}
      </div>
    </li>`;
  }

  // Tarjetas de crédito al día ($ 0): solo se recuerdan el corte y el límite
  function filasAlDia() {
    return A.todos('pagos').filter((p) => A.tipoPago(p) === 'tarjeta' && !(p.monto > 0)).map((p) => `<li class="fin-deuda">
      <span class="fin-deuda__icono" aria-hidden="true">${Orbita.icono('tarjeta', 16)}</span>
      <div class="fin-deuda__cuerpo">
        <button type="button" class="fin-deuda__info" data-editar-pago="${p.id}" aria-label="Poner el extracto de ${esc(p.nombre)}">
          <span class="fin-deuda__fila"><span class="fin-deuda__nombre">${esc(p.nombre)}</span><strong>Al día</strong></span>
          <small>${p.corte ? `Próximo corte el ${A.fechaCorta(A.proximoCorte(p))}` : 'Tarjeta de crédito'}</small>
          <small class="fin-deuda__extra">Cuando llegue el extracto, toca para poner cuánto debes</small>
        </button>
      </div>
    </li>`).join('');
  }

  // Tarjeta fija: pagos y deudas
  function tarjetaDeudas() {
    const d = A.estadoDeudas();
    if (!d.lista.length) {
      const alDia = filasAlDia();
      return `<section class="fin-tarjeta">
        <div class="fin-tarjeta__cabeza"><span class="etiqueta">Pagos y deudas</span>
          <button class="boton boton--pastilla" type="button" data-nuevo-pago>+ Agregar deuda</button></div>
        <p class="nota" style="margin: 0">No debes nada. Anota tus pagos y deudas, aunque sean para dentro de meses.</p>
        ${alDia ? `<ul class="fin-lista">${alDia}</ul>` : ''}
      </section>`;
    }
    return `<section class="fin-tarjeta">
      <div class="fin-tarjeta__cabeza"><span class="etiqueta">Pagos y deudas</span>
        <button class="boton boton--pastilla" type="button" data-nuevo-pago>+ Agregar deuda</button></div>
      <div class="fin-cifras">
        <div><span>Debes</span><strong>${A.dineroCorto(d.total)}</strong></div>
        <div><span>Apartado</span><strong>${A.dineroCorto(d.apartado)}</strong></div>
        <div><span>Falta</span><strong class="${d.falta ? 'fin-rojo' : ''}">${A.dineroCorto(d.falta)}</strong></div>
      </div>
      <div class="fin-barra" role="img" aria-label="${Math.round((d.apartado / d.total) * 100)} % apartado"><i style="width: ${(d.apartado / d.total) * 100}%"></i></div>
      <ul class="fin-lista">
        ${d.lista.map(filaDeuda).join('')}
        ${filasAlDia()}
      </ul>
    </section>`;
  }

  // Barras de gasto: por día en la semana, por semana en el mes (hoy no lleva)
  function barrasGasto(p, ahora) {
    if (p === 'hoy') return '';
    const hoy = A.fecha();
    let grupos;
    if (p === 'semana') {
      grupos = A.semana().map(({ fecha }, i) => ({ nombre: 'LMMJVSD'[i], es: fecha === hoy, suma: ahora.gastos.filter((g) => g.fecha === fecha).reduce((a, g) => a + g.monto, 0) }));
    } else {
      const sem = (f) => Math.floor((Number(f.slice(8, 10)) - 1) / 7);
      grupos = [0, 1, 2, 3, 4].map((i) => ({ nombre: 'S' + (i + 1), es: sem(hoy) === i, suma: ahora.gastos.filter((g) => sem(g.fecha) === i).reduce((a, g) => a + g.monto, 0) }));
    }
    const max = Math.max(...grupos.map((x) => x.suma), 1);
    return `<div class="fin-barras" role="img" aria-label="Gasto por ${p === 'semana' ? 'día' : 'semana'}">${grupos.map((x) => `<div class="fin-barras__col${x.es ? ' fin-barras__col--hoy' : ''}"><span style="height: ${Math.max(4, Math.round((x.suma / max) * 100))}%"></span><small>${x.nombre}</small></div>`).join('')}</div>`;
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
      comparar = cambio === 0 ? `Igual que ${nombres[p][1]}` : `${Orbita.icono(cambio > 0 ? 'sale' : 'entra', 14)} ${Math.abs(cambio)} % que ${nombres[p][1]}`;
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
      ${barrasGasto(p, ahora)}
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
      <section class="fin-tengo" id="ver-dinero" aria-label="Lo que tengo">
        <span class="fin-tengo__fila"><span class="etiqueta">Lo que tengo</span>
          <span class="fin-tengo__acciones"><button type="button" class="fin-ojo" id="ojo" aria-pressed="${A.ocultos()}" aria-label="${A.ocultos() ? 'Mostrar montos' : 'Ocultar montos'}">${A.ocultos() ? Orbita.icono('ojo-tachado', 20) : Orbita.icono('ojo', 20)}</button><button type="button" class="fin-tengo__ver" id="ver-historial">Historial ›</button></span></span>
        <span class="fin-tengo__total">${A.dinero(total)}</span>
        <div class="fin-cuentas" tabindex="0" role="group" aria-label="Bolsillos (desliza para ver todos)">
          ${A.BOLSILLOS.map((x) => `<div class="fin-cuenta"><span>${x.nombre}</span><strong>${b[x.id] < 0 ? '− ' : ''}${A.dineroCorto(Math.abs(b[x.id]))}</strong></div>`).join('')}
        </div>
      </section>
      <div class="fin-botones">
        <button class="boton boton--principal fin-boton" type="button" id="llego">${Orbita.icono('entra')} Llegó dinero</button>
        <button class="boton fin-boton" type="button" id="gaste">${Orbita.icono('sale')} Gasté</button>
      </div>
      ${paraHoy()}
      ${tarjetaGastos()}
      ${tarjetaDeudas()}
      ${A.todos('metas').length ? '' : '<button class="boton boton--pastilla anotar" type="button" id="nueva-meta">+ Meta (comprar o ahorrar para algo)</button>'}`;
  }

  function conectarArriba() {
    const zona = document.getElementById('fin-arriba');
    zona.querySelectorAll('[data-hoy]').forEach((b) => b.addEventListener('click', () => {
      const [que, dato] = b.dataset.hoy.split(':');
      if (que === 'banco') hazloEnTuBanco();
      else if (que === 'deuda') ofrecerApartar();
      else if (que === 'meta') ofrecerMeta(dato);
      else if (que === 'ahorro') ofrecerAhorro();
      else if (que === 'resumen') abrirResumen(1);
    }));
    document.getElementById('llego').addEventListener('click', llegoDinero);
    document.getElementById('gaste').addEventListener('click', () => Orbita.formularios.abrir('gasto'));
    zona.querySelectorAll('[data-periodo]').forEach((b) => b.addEventListener('click', () => {
      estado.periodo = b.dataset.periodo;
      zona.innerHTML = arriba();
      conectarArriba();
    }));
    zona.querySelectorAll('[data-apartar]').forEach((b) => b.addEventListener('click', ofrecerApartar));
    conectarPague(zona);
    document.getElementById('ojo').addEventListener('click', () => {
      Orbita.ajustes.cambiar('ocultarMontos', !A.ocultos());
      Orbita.app.dibujar();
    });
    const verDinero = document.getElementById('ver-dinero');
    verDinero.addEventListener('click', (e) => { if (!e.target.closest('button')) abrirDinero('historial'); });
    document.getElementById('ver-historial').addEventListener('click', () => abrirDinero('historial'));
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
  Orbita.finanzas = { llegoDinero, ofrecerApartar, ofrecerMeta, ofrecerAhorro, pagar, abrirDinero };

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
      const sd = A.sinDueno();
      const cual = sd.metas >= 1000 ? 'metas' : sd.pagos >= 1000 ? 'pagos' : null;
      if (cual && !avisoSinDueno) {
        avisoSinDueno = true;
        setTimeout(() => Orbita.app.avisar(`${A.dinero(sd[cual])} en ${nombreBolsillo(cual)} sin ${cual === 'metas' ? 'meta' : 'pago'}`, { texto: 'Asignar', alTocar: () => hojaSinDueno(cual) }), 400);
      }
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
