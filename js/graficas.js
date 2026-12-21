/* Órbita · graficas.js
   Las 5 gráficas: anillo, barras, línea, área y dona.
   Cada una devuelve HTML listo para poner dentro de un bloque.
   Usan el color del texto del bloque (currentColor), así combinan con cualquier paleta. */

window.Orbita = window.Orbita || {};

Orbita.graficas = {
  // Nombres para el menú
  TIPOS: {
    anillo: 'Anillo',
    barras: 'Barras',
    linea: 'Línea',
    area: 'Área',
    dona: 'Dona',
    progreso: 'Progreso'
  },

  // La que se usa si no eliges ninguna, según el tamaño del bloque
  // d delgado · s pequeño · m mediano · l grande
  POR_TAMANO: { d: 'linea', s: 'anillo', m: 'barras', l: 'area' },

  // Datos para los íconos del menú
  EJEMPLO: { serie: [3, 5, 4, 7, 6, 9], avance: 0.7, partes: [['a', 5], ['b', 3], ['c', 2]] },

  // Gráfica fija según el tamaño del bloque (ya no se elige a mano):
  // delgado → barrita de progreso · pequeño → anillo · mediano → barras
  // grande → dona si es un reparto, línea si es algo en el tiempo.
  // Si el bloque no tiene ese tipo de dato, usa la más parecida.
  elegir(tam, _preferida, _auto, datos) {
    const d = Object.assign({}, datos || {}); // copia: no cambia los datos del bloque
    const hay = (k) => d[k] != null && (!Array.isArray(d[k]) || d[k].length > 0);
    // Una serie de 1 o 2 valores no sirve para barras (sale un cuadro), ni un reparto de 1 parte para dona
    if (Array.isArray(d.serie) && d.serie.length < 3) d.serie = null;
    if (Array.isArray(d.partes) && d.partes.length < 2) d.partes = null;
    if (tam === 'd') return hay('avance') ? 'progreso' : 'barras';
    if (tam === 's') return hay('avance') ? 'anillo' : hay('partes') ? 'dona' : 'barras';
    if (tam === 'm') return hay('serie') ? 'barras' : hay('partes') ? 'dona' : 'anillo';
    // Grande: si la serie es de los 7 días (algo en el tiempo) → línea; si no, reparto → dona
    const enElTiempo = hay('serie') && Array.isArray(d.etiquetas) && d.etiquetas.length === 7;
    if (enElTiempo) return 'linea';
    return hay('partes') ? 'dona' : hay('serie') ? 'linea' : 'anillo';
  },

  progreso(datos) {
    const p = Math.round(this.avance(datos) * 100);
    return `<div class="g__progreso" aria-hidden="true"><span style="width: ${p}%"></span></div>`;
  },

  /* datos: {
       serie: [números],          para barras, línea y área
       etiquetas: ['L','M',...],  debajo de las barras (solo en grande)
       avance: 0 a 1,             para el anillo (si no hay, usa el último de la serie)
       partes: [['Nombre', n]],   para la dona (si no hay, usa la serie)
       resumen: 'texto'           lo que lee el lector de pantalla
     } */
  dibujar(datos, tipo, tam) {
    const html = this[tipo] ? this[tipo](datos, tam) : '';
    const resumen = datos.resumen || this.TIPOS[tipo];
    return `<div class="g g--${tipo} g--${tam}" role="img" aria-label="Gráfica de ${this.TIPOS[tipo].toLowerCase()}: ${resumen}">${html}</div>`;
  },

  /* ---------- Ayudas ---------- */

  serie(datos) {
    if (datos.serie && datos.serie.length) return datos.serie;
    if (datos.partes) return datos.partes.map((p) => p[1]);
    return [datos.avance || 0];
  },

  avance(datos) {
    if (typeof datos.avance === 'number') return Math.max(0, Math.min(1, datos.avance));
    const s = this.serie(datos);
    const max = Math.max(...s, 1);
    return s[s.length - 1] / max;
  },

  // Puntos de la línea en una caja de 100 × 40
  puntos(s) {
    const max = Math.max(...s), min = Math.min(...s);
    const rango = max - min || 1;
    const paso = s.length > 1 ? 100 / (s.length - 1) : 100;
    return s.map((v, i) => [i * paso, 37 - ((v - min) / rango) * 32]);
  },

  /* ---------- Las 5 gráficas ---------- */

  anillo(datos, tam) {
    const r = 15.9, largo = 2 * Math.PI * r;
    const lleno = this.avance(datos) * largo;
    const texto = tam === 'd' ? '' : `<span class="g__centro">${datos.centro ? Orbita.esc(datos.centro) : Math.round(this.avance(datos) * 100) + '%'}</span>`;
    return `<svg viewBox="0 0 36 36" aria-hidden="true">
      <circle cx="18" cy="18" r="${r}" fill="none" stroke="currentColor" stroke-opacity="0.2" stroke-width="3.6"/>
      <circle class="g__trazo" cx="18" cy="18" r="${r}" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"
        stroke-dasharray="${lleno.toFixed(2)} ${largo.toFixed(2)}" transform="rotate(-90 18 18)"/>
    </svg>${texto}`;
  },

  barras(datos, tam) {
    const s = this.serie(datos);
    const max = Math.max(...s, 1);
    const ultima = s.length - 1;
    const etiquetas = tam === 'l' && datos.etiquetas ? datos.etiquetas : null;
    return `<div class="g__barras">
      ${s.map((v, i) => `<span class="g__barra ${i === ultima ? 'g__barra--hoy' : ''}" style="height: ${Math.max(6, (v / max) * 100)}%"></span>`).join('')}
    </div>
    ${etiquetas ? `<div class="g__ejes">${etiquetas.map((e) => `<span>${e}</span>`).join('')}</div>` : ''}`;
  },

  linea(datos) {
    const p = this.puntos(this.serie(datos));
    const camino = p.map((x, i) => `${i ? 'L' : 'M'}${x[0].toFixed(1)} ${x[1].toFixed(1)}`).join(' ');
    const fin = p[p.length - 1];
    return `<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
      <path class="g__trazo" d="${camino}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
    </svg>
    <span class="g__punto" style="left: ${fin[0]}%; top: ${(fin[1] / 40) * 100}%"></span>`;
  },

  area(datos, tam) {
    const p = this.puntos(this.serie(datos));
    const camino = p.map((x, i) => `${i ? 'L' : 'M'}${x[0].toFixed(1)} ${x[1].toFixed(1)}`).join(' ');
    const etiquetas = tam === 'l' && datos.etiquetas ? datos.etiquetas : null;
    return `<div class="g__lienzo">
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
        <path d="${camino} L100 40 L0 40 Z" fill="currentColor" fill-opacity="0.22"/>
        <path class="g__trazo" d="${camino}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
      </svg>
    </div>
    ${etiquetas ? `<div class="g__ejes">${etiquetas.map((e) => `<span>${e}</span>`).join('')}</div>` : ''}`;
  },

  dona(datos, tam) {
    const partes = datos.partes || this.serie(datos).map((v, i) => [String(i + 1), v]);
    const total = partes.reduce((a, p) => a + p[1], 0) || 1;
    const r = 15.9, largo = 2 * Math.PI * r;
    const tonos = [1, 0.72, 0.5, 0.34, 0.22, 0.12];
    let inicio = 0;
    const arcos = partes.slice(0, 6).map((p, i) => {
      const trozo = (p[1] / total) * largo;
      const arco = `<circle cx="18" cy="18" r="${r}" fill="none" stroke="currentColor" stroke-opacity="${tonos[i]}" stroke-width="5.5"
        stroke-dasharray="${Math.max(0, trozo - 0.8).toFixed(2)} ${largo.toFixed(2)}" stroke-dashoffset="${(-inicio).toFixed(2)}" transform="rotate(-90 18 18)"/>`;
      inicio += trozo;
      return arco;
    }).join('');
    const leyenda = tam === 'l'
      ? `<ul class="g__leyenda">${partes.slice(0, 6).map((p, i) => `<li><i style="opacity: ${tonos[i]}"></i>${p[0]}<strong>${Math.round((p[1] / total) * 100)}%</strong></li>`).join('')}</ul>`
      : '';
    return `<svg viewBox="0 0 36 36" aria-hidden="true">${arcos}</svg>${leyenda}`;
  }
};
