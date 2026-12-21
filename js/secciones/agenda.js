/* Órbita · secciones/agenda.js
   Arriba, fijo: la semana (o el mes) y la línea de tiempo del día elegido, con los huecos libres.
   Abajo: bloques que acomodas (pendientes, horas de clase, tiempo libre, próximos eventos, tiempo dedicado). */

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

  // Color y nombre de cada tipo
  const TIPOS = {
    clase:   { nombre: 'Clase',   color: 'var(--agenda)' },
    tarea:   { nombre: 'Tarea',   color: 'var(--acento)' },
    trabajo: { nombre: 'Trabajo', color: 'var(--acento)' },
    salida:  { nombre: 'Salida',  color: 'var(--recuerdos)' },
    cita:    { nombre: 'Cita',    color: 'var(--musica)' },
    reunion: { nombre: 'Reunión', color: 'var(--finanzas)' },
    google:  { nombre: 'Google',  color: '#8AB4F8' },
    otro:    { nombre: 'Otro',    color: 'var(--texto-suave)' }
  };
  const tipo = (t) => TIPOS[t] || TIPOS.otro;

  // Lo que estás mirando
  const estado = { dia: A.fecha(), vista: 'semana' };

  /* ---------- Fechas ---------- */

  const desplazar = (fechaTexto, dias) => {
    const d = A.aFecha(fechaTexto);
    d.setDate(d.getDate() + dias);
    return A.fecha(d);
  };
  // Lunes de la semana de esa fecha
  const lunes = (fechaTexto) => desplazar(fechaTexto, -((A.aFecha(fechaTexto).getDay() + 6) % 7));
  const nombreDia = (fechaTexto) => {
    const t = A.aFecha(fechaTexto).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
    const cuando = fechaTexto === A.fecha() ? 'Hoy · ' : fechaTexto === desplazar(A.fecha(), 1) ? 'Mañana · ' : '';
    return cuando + t.charAt(0).toUpperCase() + t.slice(1);
  };

  // Puntos de colores de un día (máximo 3)
  const puntos = (fechaTexto) => {
    const tipos = [...new Set(A.delDia(fechaTexto).map((x) => x.tipo))].slice(0, 3);
    const entrega = A.tareasPendientes().some((t) => t.fecha === fechaTexto);
    return `<span class="cal__puntos">${tipos.map((t) => `<i style="background: ${tipo(t).color}"></i>`).join('')}${entrega ? '<i class="cal__entrega"></i>' : ''}</span>`;
  };

  /* ---------- Calendario ---------- */

  function semana() {
    const inicio = lunes(estado.dia);
    const dias = Array.from({ length: 7 }, (_, i) => desplazar(inicio, i));
    const mes = A.aFecha(inicio).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
    return `
      <div class="cal__cabeza">
        <button class="boton boton--redondo" type="button" data-semana="-1" aria-label="Semana anterior">‹</button>
        <strong class="cal__mes">${mes.charAt(0).toUpperCase() + mes.slice(1)}</strong>
        <button class="boton boton--redondo" type="button" data-semana="1" aria-label="Semana siguiente">›</button>
        <button class="boton boton--pastilla" type="button" data-vista="mes">Mes</button>
      </div>
      <div class="cal__semana" id="cal-semana">
        ${dias.map((f) => {
          const d = A.aFecha(f);
          return `<button class="cal__dia ${f === A.fecha() ? 'cal__dia--hoy' : ''}" type="button" data-dia="${f}" aria-pressed="${f === estado.dia}" aria-label="${nombreDia(f)}">
            <span class="cal__letra">${'DLMMJVS'[d.getDay()]}</span><strong>${d.getDate()}</strong>${puntos(f)}
          </button>`;
        }).join('')}
      </div>`;
  }

  function mes() {
    const d = A.aFecha(estado.dia);
    const primero = A.fecha(new Date(d.getFullYear(), d.getMonth(), 1));
    const diasMes = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const vacios = (A.aFecha(primero).getDay() + 6) % 7;
    const nombre = d.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
    return `
      <div class="cal__cabeza">
        <button class="boton boton--redondo" type="button" data-mes="-1" aria-label="Mes anterior">‹</button>
        <strong class="cal__mes">${nombre.charAt(0).toUpperCase() + nombre.slice(1)}</strong>
        <button class="boton boton--redondo" type="button" data-mes="1" aria-label="Mes siguiente">›</button>
        <button class="boton boton--pastilla" type="button" data-vista="semana">Semana</button>
      </div>
      <div class="cal__mes-grilla">
        ${'LMMJVSD'.split('').map((l) => `<span class="cal__letra">${l}</span>`).join('')}
        ${'<span></span>'.repeat(vacios)}
        ${Array.from({ length: diasMes }, (_, i) => {
          const f = desplazar(primero, i);
          return `<button class="cal__dia cal__dia--mes ${f === A.fecha() ? 'cal__dia--hoy' : ''}" type="button" data-dia="${f}" aria-pressed="${f === estado.dia}" aria-label="${nombreDia(f)}">
            <strong>${i + 1}</strong>${puntos(f)}</button>`;
        }).join('')}
      </div>`;
  }

  /* ---------- Línea de tiempo del día ---------- */

  function lineaDelDia() {
    const items = A.delDia(estado.dia);
    const libres = A.libres(estado.dia, 30);
    const entregas = A.tareasPendientes().filter((t) => t.fecha === estado.dia);
    // Mezcla lo que tienes con los huecos libres, en orden de hora
    const filas = items.map((x) => ({ x, hora: x.inicio || '99' }))
      .concat(libres.map((l) => ({ libre: l, hora: l.inicio })))
      .sort((a, b) => a.hora.localeCompare(b.hora));
    return `
      <div class="linea__cabeza">
        <strong>${nombreDia(estado.dia)}</strong>
        <span class="nota">${libres.length ? 'Libre: ' + A.minutos(libres.reduce((a, l) => a + l.minutos, 0)) : estado.dia < A.fecha() ? 'Ya pasó' : 'Sin huecos libres'}</span>
      </div>
      ${entregas.length ? `<div class="linea__entregas">${entregas.map((t) => `<span>${Orbita.icono('bandera', 14)} Entrega: ${esc(t.titulo)}</span>`).join('')}</div>` : ''}
      ${filas.length ? `<ol class="linea">
        ${filas.map((f) => f.libre
          ? `<li class="linea__libre"><span class="linea__hora">${A.hora(f.libre.inicio)}</span><span>Libre · ${A.minutos(f.libre.minutos)}</span></li>`
          : `<li class="linea__item" style="--c: ${f.x.color || tipo(f.x.tipo).color}">
              <span class="linea__hora">${f.x.inicio ? A.hora(f.x.inicio) : 'Todo el día'}${f.x.fin ? `<br><small>${A.hora(f.x.fin)}</small>` : ''}</span>
              <button class="linea__tarjeta ${f.x.hecha ? 'linea__tarjeta--hecha' : ''}" type="button" data-abrir="${f.x.coleccion}:${f.x.id}">
                <span class="linea__tipo">${f.x.tipo === 'google' ? 'Google · ' + esc(f.x.cal || '') : tipo(f.x.tipo).nombre}${f.x.hecha ? ' · hecha' : ''}</span>
                <strong>${esc(f.x.titulo)}</strong>
                ${f.x.lugar ? `<span class="nota">${esc(f.x.lugar)}</span>` : ''}
              </button>
            </li>`).join('')}
      </ol>` : '<p class="nota">Nada para este día.</p>'}
      <div class="linea__botones">
        <button class="boton boton--pastilla" type="button" data-nuevo="evento">+ Evento</button>
        <button class="boton boton--pastilla" type="button" data-nuevo="clase">+ Clase</button>
        <button class="boton boton--pastilla" type="button" data-nuevo="tarea">+ Tarea</button>
      </div>`;
  }

  // Un evento de Google: solo se mira (se cambia en Google Calendar)
  function verGoogle(id) {
    const x = Orbita.calendario.delDia(estado.dia).find((e) => e.id === id);
    if (!x) return;
    Orbita.app.abrirHoja(esc(x.titulo), () => `
      <p class="nota" style="margin: 0">${nombreDia(x.fecha)} · ${x.inicio ? A.hora(x.inicio) + (x.fin ? ' – ' + A.hora(x.fin) : '') : 'Todo el día'}</p>
      ${x.lugar ? `<p style="margin: 0">${esc(x.lugar)}</p>` : ''}
      <p class="nota" style="margin: 0">Calendario: ${esc(x.cal || 'Google')}. Para cambiarlo o borrarlo, hazlo en Google Calendar.</p>`);
  }

  // Aviso cuando el permiso de Google venció
  function avisoGoogle() {
    if (!Orbita.calendario || !Orbita.calendario.pideRenovar() || !Orbita.nube) return '';
    return `<div class="aviso-google"><span>${Orbita.icono('calendario', 18)} Vuelve a conectar Google Calendar para ver tus eventos al día.</span>
      <button class="boton boton--pastilla" type="button" id="renovar-google">Conectar</button></div>`;
  }

  function arriba() {
    return `${avisoGoogle()}<section class="cal">${estado.vista === 'mes' ? mes() : semana()}</section>
      <section class="linea-dia">${lineaDelDia()}</section>`;
  }

  function conectarArriba() {
    const zona = document.getElementById('agenda-arriba');
    const otra = () => { zona.innerHTML = arriba(); conectarArriba(); };
    zona.querySelectorAll('[data-dia]').forEach((b) => b.addEventListener('click', () => {
      estado.dia = b.dataset.dia;
      if (estado.vista === 'mes') estado.vista = 'semana';
      otra();
    }));
    zona.querySelectorAll('[data-semana]').forEach((b) => b.addEventListener('click', () => { estado.dia = desplazar(estado.dia, 7 * b.dataset.semana); otra(); }));
    zona.querySelectorAll('[data-mes]').forEach((b) => b.addEventListener('click', () => {
      const d = A.aFecha(estado.dia);
      estado.dia = A.fecha(new Date(d.getFullYear(), d.getMonth() + Number(b.dataset.mes), 1));
      otra();
    }));
    zona.querySelectorAll('[data-vista]').forEach((b) => b.addEventListener('click', () => { estado.vista = b.dataset.vista; otra(); }));
    zona.querySelectorAll('[data-nuevo]').forEach((b) => b.addEventListener('click', () => abrirNuevo(b.dataset.nuevo)));
    zona.querySelectorAll('[data-abrir]').forEach((b) => b.addEventListener('click', () => abrirItem(b.dataset.abrir)));
    const renovar = zona.querySelector('#renovar-google');
    if (renovar) renovar.addEventListener('click', async () => {
      renovar.disabled = true;
      const r = await Orbita.nube.conectarCalendario();
      if (!r.ok && r.error) Orbita.app.avisar(r.error); else if (r.ok) Orbita.app.avisar('Google Calendar al día');
    });

    // Deslizar la semana con el dedo
    const tira = document.getElementById('cal-semana');
    if (tira) {
      let x0 = null;
      tira.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
      tira.addEventListener('pointerup', (e) => {
        if (x0 !== null && Math.abs(e.clientX - x0) > 50) { estado.dia = desplazar(estado.dia, e.clientX < x0 ? 7 : -7); otra(); }
        x0 = null;
      });
    }
  }

  // Nuevo evento con el día elegido ya puesto
  function abrirNuevo(que) {
    Orbita.formularios.abrir(que);
    const fecha = document.querySelector('#contenido-hoja [name="fecha"]');
    if (fecha && que === 'evento') fecha.value = estado.dia;
  }

  function abrirItem(clave) {
    const [coleccion, id] = clave.split(':');
    if (coleccion === 'google') return verGoogle(id);
    const item = A.todos(coleccion).find((x) => x.id === id);
    if (!item) return;
    if (coleccion === 'clases') return Orbita.formularios.abrir('clase', null, item);
    if (coleccion === 'eventos') return Orbita.formularios.abrir('evento', null, item);
    // Una tarea planeada
    const tarea = A.todos('tareas').find((t) => t.id === item.tareaId);
    Orbita.app.abrirHoja(esc(tarea.titulo), () => `
      <p class="nota" style="margin: 0">${nombreDia(item.fecha)} · ${A.hora(item.inicio)} – ${A.hora(item.fin)}</p>
      ${tarea.hecha ? '' : '<button class="boton boton--principal" type="button" data-accion="hecha">Marcar tarea como hecha</button>'}
      <button class="boton" type="button" data-accion="mover">Buscar otro momento</button>
      <button class="boton boton--peligro" type="button" data-accion="quitar">Quitar de este día</button>`,
    (hoja) => {
      const accion = (a) => hoja.querySelector(`[data-accion="${a}"]`);
      if (accion('hecha')) accion('hecha').addEventListener('click', () => { Orbita.app.cerrarHoja(); A.marcarHecha(tarea.id); });
      accion('mover').addEventListener('click', () => { A.quitar('planes', item.id); planear(tarea.id); });
      accion('quitar').addEventListener('click', () => { Orbita.app.cerrarHoja(); A.quitar('planes', item.id); });
    });
  }

  /* ---------- Planear una tarea en un hueco libre ---------- */

  function planear(tareaId) {
    const tarea = A.todos('tareas').find((t) => t.id === tareaId);
    const ideas = A.sugerirHuecos(tarea);
    const { factor, cuantas } = A.factorTiempo();
    const ajuste = cuantas && Math.abs(factor - 1) >= 0.1
      ? `Calculaste ${A.minutos(tarea.duracion || 60)}, pero sueles tardar ${factor.toFixed(1).replace('.', ',')} veces lo que calculas, así que busqué ${A.minutos(ideas[0] ? ideas[0].minutos : (tarea.duracion || 60) * factor)}.`
      : `Busqué ${A.minutos(tarea.duracion || 60)} libres${tarea.fecha ? ' antes de la entrega (' + A.cuando(tarea.fecha) + ')' : ' en los próximos días'}.`;
    Orbita.app.abrirHoja('¿Cuándo la haces?', () => `
      <strong>${esc(tarea.titulo)}</strong>
      <p class="nota" style="margin: 0">${ajuste}</p>
      ${ideas.length ? `<div class="opciones" style="grid-template-columns: 1fr">
        ${ideas.map((h, i) => `<button class="opcion opcion--fila" type="button" data-idea="${i}">
          <strong>${nombreDia(h.fecha)}</strong><span>${A.hora(h.inicio)} – ${A.hora(h.fin)}</span>${i === 0 ? '<span class="nota">Sugerido</span>' : ''}
        </button>`).join('')}
      </div>` : '<p class="nota">No encontré un hueco libre tan largo antes de la entrega. Prueba con una duración más corta o libera tiempo en tu agenda.</p>'}`,
    (hoja) => hoja.querySelectorAll('[data-idea]').forEach((b) => b.addEventListener('click', () => {
      const h = ideas[b.dataset.idea];
      Orbita.app.cerrarHoja();
      estado.dia = h.fecha;
      A.agregar('planes', { tareaId, fecha: h.fecha, inicio: h.inicio, fin: h.fin });
    })));
  }

  /* ---------- Todas tus tareas: editar, planear, marcar hechas ---------- */

  function verTareas() {
    const pintar = (hoja) => {
      const pend = A.tareasPendientes();
      const hechas = A.todos('tareas').filter((t) => t.hecha).sort((a, b) => (b.hechaEn || '').localeCompare(a.hechaEn || '')).slice(0, 10);
      const planeadas = new Set(A.todos('planes').filter((p) => p.fecha >= A.fecha()).map((p) => p.tareaId));
      hoja.innerHTML = `
        <button class="boton boton--principal" type="button" data-nueva>+ Nueva tarea</button>
        <h4 class="mov__dia">Pendientes (${pend.length})</h4>
        ${pend.length ? `<ul class="tareas">${pend.map((t) => `<li>
          <button type="button" class="b__check" data-hecha="${t.id}" aria-label="Marcar como hecha: ${esc(t.titulo)}"></button>
          <button type="button" class="tareas__info" data-editar="${t.id}" aria-label="Editar ${esc(t.titulo)}">
            <strong>${esc(t.titulo)}</strong><small>${t.fecha ? 'Para ' + A.cuando(t.fecha) : 'Sin fecha'} · ${A.minutos(t.duracion || 60)}${planeadas.has(t.id) ? ' · planeada' : ''}</small></button>
          ${planeadas.has(t.id) ? '' : `<button type="button" class="boton boton--pastilla" data-planear="${t.id}">Planear</button>`}
        </li>`).join('')}</ul>` : '<p class="nota">No tienes pendientes.</p>'}
        ${hechas.length ? `<h4 class="mov__dia">Hechas hace poco</h4><ul class="tareas">${hechas.map((t) => `<li class="tareas--hecha">
          <button type="button" class="b__check b__check--hecha" data-deshacer="${t.id}" aria-label="Volver a pendiente: ${esc(t.titulo)}">${Orbita.icono('check', 16)}</button>
          <span class="tareas__info"><strong>${esc(t.titulo)}</strong><small>Hecha ${t.hechaEn ? A.cuando(t.hechaEn) : ''}</small></span></li>`).join('')}</ul>` : ''}`;
      hoja.querySelector('[data-nueva]').addEventListener('click', () => Orbita.formularios.abrir('tarea'));
      hoja.querySelectorAll('[data-hecha]').forEach((b) => b.addEventListener('click', () => { A.marcarHecha(b.dataset.hecha); pintar(hoja); }));
      hoja.querySelectorAll('[data-deshacer]').forEach((b) => b.addEventListener('click', () => { A.actualizar('tareas', b.dataset.deshacer, { hecha: false, hechaEn: null }); pintar(hoja); }));
      hoja.querySelectorAll('[data-editar]').forEach((b) => b.addEventListener('click', () => Orbita.formularios.abrir('tarea', null, A.todos('tareas').find((t) => t.id === b.dataset.editar))));
      hoja.querySelectorAll('[data-planear]').forEach((b) => b.addEventListener('click', () => planear(b.dataset.planear)));
    };
    Orbita.app.abrirHoja('Tus tareas', () => '', (hoja) => pintar(hoja));
  }

  Orbita.agenda = { verTareas };

  /* ---------- Bloques ---------- */

  function pendientes() {
    const pend = A.tareasPendientes();
    if (!A.todos('tareas').length) {
      return { color: 'normal', etiqueta: 'Pendientes', vacio: { texto: 'Anota trabajos con su fecha y cuánto tardan.', boton: 'Tarea', hacer: 'nuevo:tarea' } };
    }
    const planeadas = new Set(A.todos('planes').filter((p) => p.fecha >= A.fecha()).map((p) => p.tareaId));
    const sinPlan = pend.find((t) => !planeadas.has(t.id));
    const minutos = pend.reduce((a, t) => a + (t.duracion || 60), 0);
    return {
      color: 'normal',
      etiqueta: 'Pendientes',
      valor: pend.length ? (pend.length === 1 ? '1 tarea' : `${pend.length} tareas`) : '¡Al día!',
      sub: pend.length ? `Unas ${A.minutos(minutos * A.factorTiempo().factor)} de trabajo` : 'No tienes pendientes',
      lista: pend.map((t) => [esc(t.titulo) + (planeadas.has(t.id) ? ' · planeada' : ''), t.fecha ? A.cuando(t.fecha) : '', 'hecha:' + t.id]),
      acciones: [sinPlan ? { texto: 'Planear ' + esc(sinPlan.titulo), hacer: 'planear:' + sinPlan.id } : { texto: '+ Tarea', hacer: 'nuevo:tarea' }, { texto: 'Ver todas', hacer: 'tareas' }],
      grafica: {
        serie: pend.map((t) => t.duracion || 60),
        avance: pend.length ? pend.filter((t) => planeadas.has(t.id)).length / pend.length : 1,
        partes: [['Planeadas', pend.filter((t) => planeadas.has(t.id)).length], ['Sin planear', pend.filter((t) => !planeadas.has(t.id)).length]],
        resumen: `${pend.filter((t) => planeadas.has(t.id)).length} de ${pend.length} tareas ya tienen momento`,
        auto: { s: 'anillo', m: 'anillo', l: 'dona' }
      }
    };
  }

  // Lunes a domingo de la semana actual
  const semanaActual = () => Array.from({ length: 7 }, (_, i) => desplazar(lunes(A.fecha()), i));

  function horasClase() {
    if (!A.todos('clases').length) {
      return { color: 'agenda', etiqueta: 'Horas de clase', vacio: { texto: 'Agrega tu horario.', boton: 'Clase', hacer: 'nuevo:clase' } };
    }
    const porDia = semanaActual().map((f) => A.delDia(f).filter((x) => x.tipo === 'clase').reduce((a, x) => a + A.aMinutos(x.fin) - A.aMinutos(x.inicio), 0));
    const total = porDia.reduce((a, n) => a + n, 0);
    const hoy = porDia[(new Date().getDay() + 6) % 7];
    return {
      color: 'agenda',
      etiqueta: 'Clases esta semana',
      valor: A.minutos(total),
      sub: hoy ? `Hoy ${A.minutos(hoy)}` : 'Hoy no tienes clase',
      lista: A.todos('clases').map((c) => [esc(c.nombre), c.dias.map((d) => 'DLMXJVS'[d]).join(' ')]),
      grafica: {
        serie: porDia, etiquetas: ['L', 'M', 'M', 'J', 'V', 'S', 'D'],
        avance: total ? hoy / Math.max(...porDia) : 0,
        partes: A.todos('clases').map((c) => [esc(c.nombre), A.minutosClase(c)]),
        resumen: `${A.minutos(total)} de clase a la semana`,
        auto: { s: 'barras', l: 'barras' }
      }
    };
  }

  function libreSemana() {
    const dias = semanaActual();
    const porDia = dias.map((f) => A.libres(f, 30).reduce((a, l) => a + l.minutos, 0));
    const total = porDia.reduce((a, n) => a + n, 0);
    const posible = dias.filter((f) => f >= A.fecha()).length * 15 * 60;
    const mejor = dias.map((f, i) => [f, porDia[i]]).filter(([f]) => f >= A.fecha()).sort((a, b) => b[1] - a[1])[0];
    return {
      color: 'suave',
      etiqueta: 'Tiempo libre',
      valor: A.minutos(total),
      sub: 'Lo que queda de la semana',
      lista: mejor && mejor[1] ? [['Más libre: ' + nombreDia(mejor[0]).split(',')[0].replace(/^(Hoy|Mañana) · /, ''), A.minutos(mejor[1])]] : [],
      grafica: {
        serie: porDia, etiquetas: ['L', 'M', 'M', 'J', 'V', 'S', 'D'],
        avance: posible ? total / posible : 0,
        partes: [['Libre', total], ['Ocupado', Math.max(0, posible - total)]],
        resumen: `${A.minutos(total)} libres de 7 a. m. a 10 p. m.`,
        auto: { m: 'barras', l: 'barras' }
      }
    };
  }

  function proximosEventos() {
    const lista = A.todos('eventos').map((e) => Object.assign({}, e, { fecha: A.proximaVez(e) })).filter((e) => e.fecha)
      .sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
    if (!lista.length) {
      return { color: 'recuerdos', etiqueta: 'Próximos eventos', vacio: { texto: 'Salidas, citas, reuniones…', boton: 'Evento', hacer: 'nuevo:evento' } };
    }
    const e = lista[0];
    return {
      color: 'recuerdos',
      etiqueta: `${tipo(e.tipo).nombre} · ${A.cuando(e.fecha)}`,
      valor: esc(e.titulo),
      sub: `${A.fechaCorta(e.fecha)}${e.hora ? ' · ' + A.hora(e.hora) : ''}${e.repite === 'semana' ? ' · cada semana' : e.repite === 'mes' ? ' · cada mes' : ''}`,
      lista: lista.slice(1).map((x) => [esc(x.titulo), A.cuando(x.fecha)]),
      acciones: [{ texto: '+ Evento', hacer: 'nuevo:evento' }]
    };
  }

  function dedicado() {
    const semana = A.minutosSemana();
    const porActividad = A.minutosPorActividad();
    const { factor, cuantas } = A.factorTiempo();
    if (!porActividad.length) {
      return { color: 'normal', etiqueta: 'Tiempo dedicado', valor: '0 min', sub: 'Usa el cronómetro de Mi día para medirlo' };
    }
    const total = semana.reduce((a, n) => a + n, 0);
    return {
      color: 'normal',
      etiqueta: 'Tiempo dedicado',
      valor: A.minutos(total),
      sub: cuantas ? `Tardas ${factor.toFixed(1).replace('.', ',')} veces lo que calculas` : 'Esta semana',
      lista: porActividad.map(([n, m]) => [esc(n), A.minutos(m)]),
      grafica: {
        serie: semana.map(Math.round), etiquetas: letras(),
        avance: Math.min(1, semana[6] / 120),
        partes: porActividad.map(([n, m]) => [esc(n), m]),
        resumen: `${A.minutos(total)} esta semana`
      }
    };
  }

  Orbita.bloques.registrar('agenda', {
    pendientes:  { nombre: 'Pendientes', descripcion: 'Tareas y cuándo hacerlas', inicial: true, tamano: 'm', dibujar: B(pendientes, true) },
    horasClase:  { nombre: 'Horas de clase', descripcion: 'Por día de la semana', inicial: true, tamano: 's', dibujar: B(horasClase, true) },
    libre:       { nombre: 'Tiempo libre', descripcion: 'Lo que te queda esta semana', inicial: true, tamano: 's', dibujar: B(libreSemana, true) },
    eventos:     { nombre: 'Próximos eventos', descripcion: 'Salidas, citas y reuniones', inicial: true, tamano: 'm', dibujar: B(proximosEventos) },
    dedicado:    { nombre: 'Tiempo dedicado', descripcion: 'Lo que mediste con el cronómetro', tamano: 'm', dibujar: B(dedicado, true) }
  });

  /* ---------- Acciones y refresco ---------- */

  function hacer(accion) {
    const [que, dato] = accion.split(':');
    if (que === 'nuevo') abrirNuevo(dato);
    else if (que === 'hecha') A.marcarHecha(dato);
    else if (que === 'planear') planear(dato);
    else if (que === 'tareas') verTareas();
  }

  window.addEventListener('orbita:cambio', () => {
    if (Orbita.app.actual !== 'agenda' || !document.getElementById('agenda-arriba')) return;
    document.getElementById('agenda-arriba').innerHTML = arriba();
    conectarArriba();
    if (Orbita.bloques.editando !== 'agenda') Orbita.bloques.dibujar();
  });

  Orbita.secciones.agenda = {
    nombre: 'Agenda',
    titulo: 'Agenda',
    color: 'agenda',
    dibujar() {
      return `<div id="agenda-arriba" class="agenda-arriba">${arriba()}</div><div id="zona-agenda"></div>`;
    },
    montar() {
      conectarArriba();
      const zona = document.getElementById('zona-agenda');
      Orbita.bloques.montar('agenda', zona);
      zona.addEventListener('click', (e) => {
        const boton = e.target.closest('[data-hacer]');
        if (!boton || Orbita.bloques.editando === 'agenda') return;
        e.stopPropagation();
        hacer(boton.dataset.hacer);
      });
      zona.addEventListener('pointerdown', (e) => {
        if (e.target.closest('[data-hacer]') && Orbita.bloques.editando !== 'agenda') e.stopPropagation();
      }, true);
    }
  };
})();
