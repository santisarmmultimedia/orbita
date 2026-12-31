/* Órbita · secciones/mi-dia.js
   Sección Mi día: todo son bloques que tú acomodas.
   Los datos salen de almacen.js (lo que tú anotas). Música sale de tu Spotify. */

window.Orbita = window.Orbita || {};
Orbita.secciones = Orbita.secciones || {};

(function () {
  const A = Orbita.almacen;
  const esc = Orbita.esc;

  // B arma un bloque: datos() se calcula cada vez que se dibuja.
  // conGrafica hace que su menú muestre "Tipo de gráfica".
  const B = (datos, conGrafica) => {
    const f = (tam, graf) => Orbita.bloques.tarjeta(datos(), tam, graf);
    f.conGrafica = Boolean(conGrafica);
    return f;
  };
  const letras = () => A.semana().map((d) => d.letra);

  /* ---------- Cada bloque ---------- */

  // Qué porcentaje de la clase ya pasó (inicio y fin vienen como '14:00')
  function avanceClase(p) {
    const min = (h) => { const [a, b] = String(h).split(':').map(Number); return a * 60 + (b || 0); };
    const ahora = new Date();
    const total = min(p.fin) - min(p.inicio);
    if (!(total > 0)) return 0;
    return Math.round(Math.min(1, Math.max(0, (ahora.getHours() * 60 + ahora.getMinutes() - min(p.inicio)) / total)) * 100);
  }

  function clase() {
    const prox = A.proximos(3);
    if (!A.todos('clases').length && !prox.length) {
      return { color: 'agenda', etiqueta: 'Próxima clase', vacio: { texto: 'Agrega tu horario y aquí verás lo que sigue.', boton: 'Clase', hacer: 'nuevo:clase' } };
    }
    if (!prox.length) {
      return { color: 'agenda', etiqueta: 'Próximo', valor: 'Nada esta semana', valorCorto: 'Libre', sub: 'Disfruta el tiempo libre' };
    }
    const p = prox[0];
    const falta = Math.round((p.empieza - new Date()) / 60000);
    let cuando;
    if (p.enCurso) cuando = p.fin ? `Ahora · hasta ${A.hora(p.fin)}` : 'Ahora';
    else if (p.dentro === 0) cuando = falta < 60 ? `En ${falta} min` : `Hoy · en ${A.minutos(falta)}`;
    else if (p.dentro === 1) cuando = 'Mañana';
    else cuando = A.DIAS[p.empieza.getDay()].replace(/^./, (c) => c.toUpperCase());
    const tipo = p.tipo === 'clase' ? 'Clase' : p.tipo === 'tarea' ? 'Tarea' : 'Evento';
    const horario = p.inicio ? (p.fin ? `${A.hora(p.inicio)} – ${A.hora(p.fin)}` : A.hora(p.inicio)) : 'Todo el día';
    return {
      color: 'agenda',
      etiqueta: `${tipo} · ${cuando}`,
      valor: esc(p.titulo),
      sub: horario + (p.lugar ? ' · ' + esc(p.lugar) : '') + (p.enCurso && p.fin ? `<span class="b__avance" aria-hidden="true"><span style="width: ${avanceClase(p)}%"></span></span>` : ''),
      lista: prox.slice(1).map((x) => [
        (x.dentro === 0 ? 'Después: ' : x.dentro === 1 ? 'Mañana: ' : A.DIAS[x.empieza.getDay()] + ': ') + esc(x.titulo),
        A.hora(x.inicio)
      ])
    };
  }

  function dinero() {
    const b = A.bolsillos();
    const total = A.totalCuentas();
    if (!total && !A.todos('ingresos').length) {
      return { color: 'finanzas', etiqueta: 'Tienes en total', vacio: { texto: 'Cuando te llegue dinero, anótalo y lo repartimos.', boton: 'Llegó dinero', hacer: 'llego' } };
    }
    const serie = A.totalesSemana();
    const pendientes = A.pendientesBanco().length;
    return {
      color: 'finanzas',
      etiqueta: 'Tienes en total',
      valor: A.dinero(total),
      valorCorto: A.dineroCorto(total),
      sub: pendientes ? `${Orbita.icono('banco', 14)} ${pendientes} pendiente${pendientes > 1 ? 's' : ''} en tu banco` : `Ahorro: ${A.dineroCorto(b.ahorro)}`,
      lista: A.BOLSILLOS.filter((x) => b[x.id]).map((x) => [x.nombre, A.dinero(b[x.id])]),
      grafica: {
        serie, etiquetas: letras(),
        avance: total > 0 ? Math.max(0, b.ahorro) / total : 0, // anillo: qué parte de tu dinero es ahorro
        partes: A.BOLSILLOS.filter((x) => b[x.id] > 0).map((x) => [x.nombre, b[x.id]]),
        resumen: `${A.dinero(total)} en total, ${total > 0 ? Math.round((Math.max(0, b.ahorro) / total) * 100) : 0} % en ahorro`
      }
    };
  }

  function pago() {
    const pagos = A.pagosPendientes();
    if (!pagos.length) {
      return { color: 'normal', etiqueta: 'Próximo pago', vacio: { texto: 'Anota lo que pagas: celular, Spotify, arriendo…', boton: 'Pago', hacer: 'nuevo:pago' } };
    }
    const p = pagos[0];
    const dias = A.diasEntre(A.fecha(), p.fecha);
    const nombrePago = A.tipoPago(p) === 'tarjeta' ? 'Pago límite' : 'Pago';
    const cuando = p.sinFecha ? 'Deuda sin fecha fija' : dias < 0 ? `Vencido ${A.cuando(p.fecha)}` : dias === 0 ? `${nombrePago} hoy` : dias === 1 ? `${nombrePago} mañana` : `${nombrePago} en ${dias} días`;
    const mes = pagos.filter((x) => A.diasEntre(A.fecha(), x.fecha) <= 30);
    const cob = A.cobertura().find((x) => x.id === p.id) || { falta: p.monto };
    const apartado = Math.max(0, p.monto - cob.falta);
    return {
      color: dias <= 1 ? 'suave' : 'normal',
      etiqueta: cuando,
      valor: esc(p.nombre),
      sub: `${A.dinero(p.monto)} · ${cob.falta > 0 ? 'falta ' + A.dineroCorto(cob.falta) : 'apartado'}`,
      lista: pagos.slice(1).map((x) => [esc(x.nombre), A.dinero(x.monto)]),
      acciones: [{ texto: 'Ya pagué', hacer: 'pagado:' + p.id }],
      grafica: {
        serie: mes.map((x) => x.monto),
        avance: p.monto > 0 ? Math.min(1, apartado / p.monto) : 0, // anillo: cuánto llevas apartado
        partes: mes.map((x) => [esc(x.nombre), x.monto]),
        resumen: `${mes.length} pagos este mes`
      }
    };
  }

  function gastosHoy() {
    const hoy = A.gastosDe(A.fecha());
    const total = hoy.reduce((a, g) => a + g.monto, 0);
    const hayHistoria = A.todos('gastos').length > 0;
    const serie = A.gastosSemana();
    return {
      color: 'normal',
      etiqueta: 'Gastos de hoy',
      valor: A.dinero(total),
      valorCorto: A.dineroCorto(total),
      sub: hoy.length ? esc(hoy.map((g) => g.descripcion).join(', ')) : 'Nada todavía',
      lista: hoy.slice().reverse().map((g) => [esc(g.descripcion), A.dinero(g.monto)]),
      acciones: [{ texto: '+ Gasto', hacer: 'nuevo:gasto' }],
      grafica: hayHistoria ? {
        serie, etiquetas: letras(),
        avance: total / Math.max(...serie, 1),
        partes: hoy.length ? hoy.map((g) => [esc(g.descripcion), g.monto]) : [['Semana', 1]],
        resumen: `hoy ${A.dinero(total)}`
      } : null
    };
  }

  function tareas() {
    const pend = A.tareasPendientes();
    const todas = A.todos('tareas');
    if (!todas.length) {
      return { color: 'normal', etiqueta: 'Tareas pendientes', vacio: { texto: 'Anota trabajos y pendientes.', boton: 'Tarea', hacer: 'nuevo:tarea' } };
    }
    const semana = A.semana();
    const hechasSemana = todas.filter((t) => t.hecha && t.hechaEn >= semana[0].fecha).length;
    return {
      color: 'normal',
      etiqueta: 'Tareas pendientes',
      valor: pend.length ? (pend.length === 1 ? '1 tarea' : `${pend.length} tareas`) : '¡Al día!',
      sub: pend.length ? 'La más urgente: ' + esc(pend[0].titulo) : 'No tienes pendientes',
      lista: pend.map((t) => [esc(t.titulo), t.fecha ? A.cuando(t.fecha) : '', 'hecha:' + t.id]),
      acciones: [{ texto: '+ Tarea', hacer: 'nuevo:tarea' }, { texto: 'Ver todas', hacer: 'tareas' }],
      grafica: {
        serie: semana.map(({ fecha }) => todas.filter((t) => t.hechaEn === fecha).length),
        etiquetas: letras(),
        avance: hechasSemana / Math.max(1, hechasSemana + pend.length),
        partes: [['Hechas', hechasSemana], ['Pendientes', pend.length]],
        resumen: `${hechasSemana} hechas esta semana y ${pend.length} pendientes`
      }
    };
  }

  function eventosHoy() {
    const hoy = A.delDia(A.fecha());
    return {
      color: 'normal',
      etiqueta: 'Hoy',
      valor: hoy.length ? (hoy.length === 1 ? '1 cosa' : `${hoy.length} cosas`) : 'Día libre',
      sub: hoy.length ? '' : 'No tienes clases ni eventos',
      lista: hoy.map((x) => [esc(x.titulo), A.hora(x.inicio)]),
      acciones: [{ texto: '+ Evento', hacer: 'nuevo:evento' }]
    };
  }

  function cronometro() {
    const c = A.crono();
    const semana = A.minutosSemana();
    const hoy = semana[semana.length - 1];
    const porActividad = A.minutosPorActividad();
    const grafica = porActividad.length ? {
      serie: semana.map(Math.round), etiquetas: letras(),
      avance: Math.min(1, hoy / 120),
      partes: porActividad.map(([n, m]) => [esc(n), m]),
      resumen: `hoy ${A.minutos(hoy)} enfocado`
    } : null;
    if (c.inicio) {
      return {
        color: 'agenda',
        etiqueta: 'Contando · ' + esc(c.actividad.nombre),
        valor: `<span data-reloj="${c.inicio}" aria-live="off">${A.reloj(c.inicio)}</span>`,
        sub: `Hoy llevas ${A.minutos(hoy)}`,
        lista: porActividad.map(([n, m]) => [esc(n), A.minutos(m)]),
        acciones: [{ texto: 'Parar', hacer: 'crono:parar' }],
        grafica
      };
    }
    return {
      color: 'normal',
      etiqueta: 'Cronómetro',
      valor: hoy ? A.minutos(hoy) + ' hoy' : '0 min hoy',
      valorCorto: A.minutos(hoy),
      sub: c.actividad ? 'En: ' + esc(c.actividad.nombre) : 'Elige en qué vas a trabajar',
      lista: porActividad.map(([n, m]) => [esc(n), A.minutos(m)]),
      acciones: [{ texto: 'Empezar', hacer: 'crono:iniciar' }, { texto: 'Cambiar', hacer: 'crono:elegir' }],
      grafica
    };
  }

  // Sugerencias con reglas simples (en la Fase 5 las hace la IA)
  function sugerencias() {
    const ideas = [];
    const deuda = A.sugerenciaDeuda();
    const meta = deuda ? null : A.sugerenciaMeta();
    if (deuda) ideas.push([`Aparta ${A.dinero(deuda.monto)} para ${esc(deuda.pago.nombre)}`, `Tienes ${A.dinero(deuda.libre)} libres`]);
    else if (meta) ideas.push([`Aparta ${A.dinero(meta.monto)} para ${esc(meta.meta.nombre)}`, `Tienes ${A.dinero(meta.libre)} libres`]);
    const ahorroExtra = deuda || meta ? null : A.sugerenciaAhorro();
    if (ahorroExtra) ideas.push([`Usa ${A.dinero(ahorroExtra.monto)} de tu ahorro extra`, `Para ${esc(ahorroExtra.destino.nombre)}`]);
    const prox = A.proximos(1)[0];
    const pend = A.tareasPendientes();
    if (prox && prox.dentro === 0 && !prox.enCurso) {
      const libres = Math.round((prox.empieza - new Date()) / 60000);
      if (libres >= 60) ideas.push([`${A.minutos(libres)} libres antes de ${esc(prox.titulo)}`, pend.length ? 'Avanza: ' + esc(pend[0].titulo) : '']);
    }
    const urgente = pend.find((t) => t.fecha && A.diasEntre(A.fecha(), t.fecha) <= 2);
    if (urgente) ideas.push([`${esc(urgente.titulo)} es para ${A.cuando(urgente.fecha)}`, 'Dale prioridad']);
    const pago = A.pagosPendientes()[0];
    if (pago && A.diasEntre(A.fecha(), pago.fecha) <= 3) ideas.push([`${esc(pago.nombre)} se paga ${A.cuando(pago.fecha)}`, A.dinero(pago.monto)]);
    const gastosHoy = A.gastosDe(A.fecha()).reduce((a, g) => a + g.monto, 0);
    const semana = A.gastosSemana();
    const promedio = semana.slice(0, 6).reduce((a, n) => a + n, 0) / 6;
    if (gastosHoy > 0 && promedio > 0 && gastosHoy > promedio * 1.5) ideas.push(['Hoy llevas más gasto de lo normal', `Promedio: ${A.dinero(promedio)}`]);
    // Fin de semestre: avisa 3 semanas antes (o si ya terminó y aún tienes clases)
    const finSem = A.diasFinSemestre();
    const avisoSemestre = finSem !== null && finSem <= 21 && A.todos('clases').length;
    if (avisoSemestre) ideas.unshift([finSem >= 0 ? `Tu semestre termina ${A.cuando(A.semestre().fin)}` : 'Tu semestre ya terminó', 'Prepara el nuevo horario']);
    if (!ideas.length) {
      const vacio = !A.todos('clases').length && !A.todos('pagos').length && !A.todos('tareas').length;
      ideas.push(vacio ? ['Anota tus clases, pagos y tareas', 'Así te doy ideas para tu día'] : ['Todo en orden por ahora', 'Buen momento para adelantar algo']);
    }
    return {
      color: 'suave',
      etiqueta: 'Sugerencias de hoy',
      valor: ideas[0][0],
      sub: ideas[0][1],
      lista: ideas.slice(1).map((x) => [x[0], '']),
      acciones: avisoSemestre ? [{ texto: 'Nuevo semestre', hacer: 'semestre' }] : deuda ? [{ texto: 'Apartar', hacer: 'apartar' }] : meta ? [{ texto: 'Apartar', hacer: 'apartarMeta:' + meta.meta.id }] : ahorroExtra ? [{ texto: 'Ver', hacer: 'usarAhorro' }] : []
    };
  }

  /* ---------- Catálogo ---------- */
  // inicial: true = aparece la primera vez; tamano: s, m, l o d
  Orbita.bloques.registrar('miDia', {
    clase:       { nombre: 'Lo que sigue', descripcion: 'Tu próxima clase o evento', inicial: true, tamano: 'm', dibujar: B(clase) },
    cronometro:  { nombre: 'Cronómetro', descripcion: 'Mide cuánto le dedicas a algo', inicial: true, tamano: 'm', dibujar: B(cronometro, true) },
    dinero:      { nombre: 'Dinero total', descripcion: 'Suma de tus bolsillos', inicial: true, tamano: 's', dibujar: B(dinero, true) },
    pago:        { nombre: 'Próximo pago', descripcion: 'Lo que vence pronto', inicial: true, tamano: 's', dibujar: B(pago, true) },
    tareas:      { nombre: 'Tareas pendientes', descripcion: 'Márcalas como hechas', inicial: true, tamano: 'm', dibujar: B(tareas, true) },
    sugerencias: { nombre: 'Sugerencias', descripcion: 'Ideas para tu día', inicial: true, tamano: 'm', dibujar: B(sugerencias) },
    gastosHoy:   { nombre: 'Gastos de hoy', descripcion: 'Lo que llevas hoy', tamano: 's', dibujar: B(gastosHoy, true) },
    eventosHoy:  { nombre: 'Hoy', descripcion: 'Clases y eventos de hoy', tamano: 'm', dibujar: B(eventosHoy) },
    musica: {
      nombre: 'Música de la semana', descripcion: 'Lo que escuchas en Spotify', tamano: 's',
      dibujar: B(musicaSemana, true)
    }
  });

  // Música de los últimos 7 días, con lo que Órbita va contando de tu Spotify
  function musicaSemana() {
    const S = Orbita.spotify;
    if (!S || !S.conectado()) {
      return { color: 'musica', etiqueta: 'Música de la semana', vacio: { texto: 'Conecta tu Spotify y aquí ves lo que escuchas.', boton: 'Spotify', hacer: 'spotify' } };
    }
    const dias = S.semana();
    const total = dias.reduce((a, d) => a + d.minutos, 0);
    const mes = S.resumen('mes');
    const ahora = S.cache().ahora;
    const valor = total >= 60 ? `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, '0')}` : `${total} min`;
    const corto = (t) => t.length > 22 ? t.slice(0, 21) + '…' : t;
    return {
      color: 'musica', etiqueta: 'Música de la semana', valor, valorCorto: total >= 60 ? `${Math.round(total / 60)} h` : `${total}'`,
      sub: ahora && ahora.sonando ? `Sonando: ${ahora.nombre}` : (mes.artistasTop[0] ? `Tu artista del mes: ${mes.artistasTop[0][0]}` : 'en los últimos 7 días'),
      lista: mes.cancionesTop.slice(0, 3).map(([n, v]) => [corto(n.split(' · ')[0]), String(v)]),
      grafica: {
        serie: dias.map((d) => d.minutos), etiquetas: dias.map((d) => d.letra),
        avance: dias.filter((d) => d.minutos > 0).length / 7, // días con música de los últimos 7
        centro: `${dias.filter((d) => d.minutos > 0).length}/7`,
        partes: mes.artistasTop.slice(0, 3).map(([n, v]) => [n, v]),
        resumen: `${total} minutos de música en los últimos 7 días`
      }
    };
  }

  /* ---------- Acciones de los botones dentro de los bloques ---------- */

  function hacer(accion) {
    const [que, dato] = accion.split(':');
    if (que === 'nuevo') Orbita.formularios.abrir(dato);
    else if (que === 'spotify') { Orbita.datos.guardar('ent-tab', 'musica'); Orbita.app.irA('musica'); }
    else if (que === 'llego') Orbita.finanzas.llegoDinero();
    else if (que === 'tareas') Orbita.agenda.verTareas();
    else if (que === 'apartar') Orbita.finanzas.ofrecerApartar();
    else if (que === 'apartarMeta') Orbita.finanzas.ofrecerMeta(dato);
    else if (que === 'usarAhorro') Orbita.finanzas.ofrecerAhorro();
    else if (que === 'semestre') Orbita.app.abrirNuevoSemestre();
    else if (que === 'pagado') Orbita.finanzas.pagar(dato);
    else if (que === 'hecha') A.marcarHecha(dato);
    else if (que === 'crono') {
      if (dato === 'parar') A.parar();
      else if (dato === 'elegir') elegirActividad(false);
      else if (A.crono().actividad) A.iniciar();
      else elegirActividad(true);
    }
  }

  // Ventana para elegir en qué vas a trabajar: una tarea o algo que escribas
  function elegirActividad(empezarDespues) {
    const pend = A.tareasPendientes();
    const elegir = (actividad) => {
      Orbita.app.cerrarHoja();
      A.elegirActividad(actividad);
      if (empezarDespues) A.iniciar();
    };
    Orbita.app.abrirHoja('¿En qué vas a trabajar?', () => `
      ${pend.length ? `<span class="etiqueta" style="color: var(--acento)">Tus tareas</span>
        <div class="opciones" style="grid-template-columns: 1fr">
          ${pend.map((t) => `<button class="opcion" type="button" data-tarea="${t.id}" style="min-height: 48px; justify-content: flex-start; flex-direction: row">${esc(t.titulo)}</button>`).join('')}
        </div>` : ''}
      <form class="formulario" novalidate>
        <label class="campo"><span class="campo__texto">${pend.length ? 'U otra cosa' : 'Escribe qué es'}</span>
          <input class="entrada" name="otra" autocomplete="off" placeholder="Estudiar, gimnasio, leer…"></label>
        <button class="boton boton--principal" type="submit">${empezarDespues ? 'Empezar' : 'Elegir'}</button>
      </form>`,
    (hoja) => {
      hoja.querySelectorAll('[data-tarea]').forEach((b) => b.addEventListener('click', () => {
        const t = pend.find((x) => x.id === b.dataset.tarea);
        elegir({ tareaId: t.id, nombre: t.titulo });
      }));
      hoja.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        const nombre = e.target.elements.otra.value.trim();
        if (nombre) elegir({ nombre });
        else e.target.elements.otra.focus();
      });
    });
  }

  /* ---------- Refrescar ---------- */

  let reloj = null;
  let minuto = new Date().getMinutes();

  function redibujar() {
    if (Orbita.app.actual !== 'miDia' || Orbita.bloques.editando === 'miDia') return;
    if (document.getElementById('zona-miDia')) Orbita.bloques.dibujar();
  }

  // Cuando cambia un dato, se vuelve a dibujar
  window.addEventListener('orbita:cambio', redibujar);

  function saludo() {
    const h = new Date().getHours();
    const s = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
    const nombre = Orbita.ajustes.valores && Orbita.ajustes.valores.nombre;
    return nombre ? `${s}, ${esc(nombre)}` : s;
  }

  Orbita.secciones.miDia = {
    nombre: 'Mi día',
    get titulo() { return saludo(); },
    color: 'acento',
    dibujar() {
      return `
        <div class="mi-dia__acciones">
          <button class="boton boton--pastilla anotar" type="button" id="anotar">+ Anotar</button>
          <button class="boton boton--pastilla anotar" type="button" id="asistente">${Orbita.icono('chispa', 18)} Asistente</button>
        </div>
        <div id="zona-miDia"></div>`;
    },
    montar() {
      const zona = document.getElementById('zona-miDia');
      Orbita.bloques.montar('miDia', zona);
      document.getElementById('anotar').addEventListener('click', () => Orbita.formularios.abrirMenu());
      document.getElementById('asistente').addEventListener('click', () => Orbita.asistente.abrir());

      // Botones dentro de los bloques (solo fuera del modo Personalizar)
      zona.addEventListener('click', (e) => {
        const boton = e.target.closest('[data-hacer]');
        if (!boton || Orbita.bloques.editando === 'miDia') return;
        e.stopPropagation();
        hacer(boton.dataset.hacer);
      });
      zona.addEventListener('pointerdown', (e) => {
        if (e.target.closest('[data-hacer]') && Orbita.bloques.editando !== 'miDia') e.stopPropagation(); // un botón no activa "mantener presionado"
      }, true);

      // Cada segundo: el reloj del cronómetro. Cada minuto: todo (para "en 40 min")
      clearInterval(reloj);
      reloj = setInterval(() => {
        if (!document.getElementById('zona-miDia')) { clearInterval(reloj); return; }
        document.querySelectorAll('[data-reloj]').forEach((el) => { el.textContent = A.reloj(Number(el.dataset.reloj)); });
        const m = new Date().getMinutes();
        // Una vez por minuto (para "en 40 min"), pero nunca mientras mueves la pantalla
        if (m !== minuto && !Orbita.app.moviendo()) {
          minuto = m;
          if (!document.getElementById('fondo-hoja')) redibujar();
        }
      }, 1000);
    }
  };
})();
