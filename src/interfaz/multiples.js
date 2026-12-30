// Pantallas de las naves de claros múltiples (etapa 6, bloque 1): geometría y presiones, recubrimientos, memoria,
// Excel y SAP2000. Toma el sitio de V.interfaz.ultimoViento; todo el cálculo lo hace Viento.multiples.

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const $ = (id) => document.getElementById(id);
  const fmt = (x, d = 2) => (Number.isFinite(x) ? x.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');
  const num = (id) => ($(id).value.trim() === '' ? NaN : Number($(id).value));
  let ultimo = null; // { res, elem, modelo, viento, perm }

  function permeabilidad() {
    const tipo = $('cm-perm').value;
    $('cm-fila-permeables').hidden = tipo !== 'muros';
    if (tipo === 'muros') return { tipo, permeables: [1, 2, 3, 4].filter((m) => $(`cm-perm-${m}`).checked) };
    return { tipo };
  }

  function textoPermeabilidad(p) {
    if (p.tipo === 'techo') return 'Abertura dominante en el techo: Cpi = +0.8 y −0.8 (inciso 4.3.5.3)';
    return V.memoria.describirPermeabilidad(p);
  }

  function celda(tr, texto, clase) {
    const td = document.createElement('td');
    td.textContent = texto;
    if (clase) td.className = clase;
    tr.append(td);
    return td;
  }

  function tablaDireccion(d, qh) {
    const caja = document.createElement('details');
    if (d.theta === 0) caja.open = true;
    const sum = document.createElement('summary');
    sum.textContent = `Viento a ${d.theta}° · Cpi = ${d.Cpi.map((c) => fmt(c)).join(' y ')}`;
    caja.append(sum);
    const nota = document.createElement('p');
    nota.className = 'nota';
    nota.textContent = `${d.fuenteCpi}. pi = ${d.pi.map((p) => fmt(p)).join(' y ')} Pa. pz = pe − pi; positivo es empuje.`;
    caja.append(nota);
    const tabla = document.createElement('table');
    const tr0 = document.createElement('tr');
    for (const t of ['Superficie', 'Letra', 'Zona o altura', 'Caso', 'Cpe', 'KA', 'qz (Pa)', ...d.Cpi.map((c) => `pz con Cpi = ${fmt(c)} (Pa)`), 'Fuente']) {
      const th = document.createElement('th');
      th.textContent = t;
      tr0.append(th);
    }
    const thead = document.createElement('thead');
    thead.append(tr0);
    const tb = document.createElement('tbody');
    const fila = (s, zona, caso, cpe, qz, pz) => {
      const tr = document.createElement('tr');
      celda(tr, s.nombre);
      celda(tr, s.letra || '', 'ref');
      celda(tr, zona, 'ref');
      celda(tr, caso);
      celda(tr, fmt(cpe), 'num');
      celda(tr, fmt(s.KA, 3), 'num');
      celda(tr, fmt(qz), 'num');
      for (const v of pz) celda(tr, fmt(v), 'num').classList.add(v >= 0 ? 'empuje' : 'succion');
      celda(tr, s.fuente || '', 'ref');
      tb.append(tr);
    };
    for (const s of d.superficies) {
      if (s.perfil) {
        for (const p of s.perfil) fila(s, `hasta z = ${fmt(p.z)} m`, '', s.zonas[0].cpe[0], p.qz, p.pz);
        continue;
      }
      for (const z of s.zonas) {
        const zona = s.zonas.length > 1 ? `${fmt(z.desde)} a ${Number.isFinite(z.hasta) ? fmt(z.hasta) : 'el final'} m` : 'toda';
        z.pz.forEach((lista, c) => {
          if (c > 0 && z.cpe.length === 1) return;
          fila(s, zona, z.cpe.length > 1 ? String(c + 1) : '1 y 2', z.cpe[Math.min(c, z.cpe.length - 1)], qh, lista);
        });
      }
    }
    tabla.append(thead, tb);
    const env = document.createElement('div');
    env.className = 'desplazable';
    env.append(tabla);
    caja.append(env);
    return caja;
  }

  function extremos(res) {
    let maxE = { v: -Infinity, donde: '' }, maxS = { v: Infinity, donde: '' };
    for (const d of res.direcciones) {
      for (const s of d.superficies) {
        const listas = s.perfil ? s.perfil.map((p) => [p.pz]) : s.zonas.map((z) => z.pz);
        for (const l of listas) for (const v of l.flat()) {
          const donde = `${s.nombre}${s.letra ? ' (' + s.letra + ')' : ''}, viento a ${d.theta}°`;
          if (v > maxE.v) maxE = { v, donde };
          if (v < maxS.v) maxS = { v, donde };
        }
      }
    }
    return { maxE, maxS };
  }

  // ───────────── Dibujo de la sección ─────────────

  /** Presión neta de un tramo para la dirección, caso y Cpi elegidos (zona junto a barlovento en 90° y 270°). */
  function pzTramo(s, caso, k) {
    if (s.perfil) return s.perfil[s.perfil.length - 1].pz[k];
    const z = s.zonas[0];
    return z.pz[Math.min(caso, z.pz.length - 1)][k];
  }

  function dibujar(lienzo, res, op) {
    const geo = res.geometria;
    const margen = 110, arriba = 110, abajo = 60;
    const W = lienzo.width;
    // El alto del lienzo se ajusta a la proporción de la nave (entre 300 y 560 px).
    let esc = (W - 2 * margen) / geo.ancho;
    const Hc = Math.max(300, Math.min(560, Math.round(geo.H * esc + arriba + abajo)));
    esc = Math.min(esc, (Hc - arriba - abajo) / geo.H);
    if (lienzo.height !== Hc) lienzo.height = Hc;
    const ctx = lienzo.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, Hc);
    const d = res.direcciones.find((x) => x.theta === op.theta);
    const k = Math.min(op.k, d.Cpi.length - 1), caso = Math.min(op.caso, d.casos - 1);
    const X = (y) => margen + y * esc + (W - 2 * margen - geo.ancho * esc) / 2;
    const Y = (z) => Hc - abajo - z * esc;
    // Piso.
    ctx.strokeStyle = '#9aa3b2';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(X(0) - 30, Y(0));
    ctx.lineTo(X(geo.ancho) + 30, Y(0));
    ctx.stroke();
    // Columnas interiores.
    ctx.setLineDash([5, 4]);
    for (let i = 1; i < geo.n; i++) {
      ctx.beginPath();
      ctx.moveTo(X(i * geo.claro), Y(0));
      ctx.lineTo(X(i * geo.claro), Y(geo.he));
      ctx.stroke();
    }
    ctx.setLineDash([]);
    let maxAbs = 1;
    for (const s of d.superficies) if (s.i !== undefined) maxAbs = Math.max(maxAbs, Math.abs(pzTramo(s, caso, k)));
    const largoMax = 55;
    ctx.font = '13px system-ui, sans-serif';
    for (const s of d.superficies) {
      if (s.i === undefined) continue;
      const t = s;
      const x0 = X(t.y0), y0 = Y(t.z0), x1 = X(t.y1), y1 = Y(t.z1);
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      const p = pzTramo(s, caso, k);
      // Normal exterior de la superficie (fuera de la construcción) en pantalla.
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
      let nx = dy / L, ny = -dx / L;
      if (t.tipo === 'muro') nx = t.muro === 1 ? -1 : 1, ny = 0;
      else if (t.tipo === 'vertical') nx = -1, ny = 0;
      else if (ny > 0) nx = -nx, ny = -ny;
      const largo = (Math.abs(p) / maxAbs) * largoMax;
      const col = V.vista3d.colorPresion(p, maxAbs);
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 2;
      const nFlechas = Math.max(2, Math.round(L / 45));
      for (let i = 0; i < nFlechas; i++) {
        const f = (i + 0.5) / nFlechas;
        const bx = x0 + dx * f, by = y0 + dy * f;
        // Empuje: la flecha llega a la superficie desde afuera; succión: sale de la superficie hacia afuera.
        const ax = bx + nx * largo, ay = by + ny * largo;
        const [desdeX, desdeY, hastaX, hastaY] = p >= 0 ? [ax, ay, bx, by] : [bx, by, ax, ay];
        ctx.beginPath();
        ctx.moveTo(desdeX, desdeY);
        ctx.lineTo(hastaX, hastaY);
        ctx.stroke();
        const ang = Math.atan2(hastaY - desdeY, hastaX - desdeX);
        ctx.beginPath();
        ctx.moveTo(hastaX, hastaY);
        ctx.lineTo(hastaX - 7 * Math.cos(ang - 0.4), hastaY - 7 * Math.sin(ang - 0.4));
        ctx.lineTo(hastaX - 7 * Math.cos(ang + 0.4), hastaY - 7 * Math.sin(ang + 0.4));
        ctx.closePath();
        ctx.fill();
      }
      // Etiqueta.
      ctx.fillStyle = '#111827';
      let mx = (x0 + x1) / 2 + nx * (largo + 16), my = (y0 + y1) / 2 + ny * (largo + 16);
      if (t.tipo === 'vertical') { mx = x0 - 22; my = Math.min(y0, y1) - 46; }
      if (t.tipo === 'muro') my = (y0 + y1) / 2 - 10;
      ctx.textAlign = 'center';
      const letra = s.letra ? `${s.letra}: ` : '';
      ctx.fillText(`${letra}${Math.round(p)}`, mx, my);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#111827';
    ctx.font = '15px system-ui, sans-serif';
    const flecha = op.theta === 0 ? 'viento →' : op.theta === 180 ? '← viento' : op.theta === 90 ? 'viento hacia la pantalla (contra el muro 2)' : 'viento desde la pantalla (contra el muro 4)';
    ctx.fillText(`${op.theta}°: ${flecha} · Cpi = ${fmt(d.Cpi[k])}${d.casos > 1 ? ` · techo caso ${caso + 1}` : ''} · pz en Pa`, 16, 26);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#4b5563';
    ctx.fillText('Muro 1', X(0) - 40, Y(0) + 22);
    ctx.fillText('Muro 3', X(geo.ancho) + 4, Y(0) + 22);
    ctx.fillText(`${geo.n} claros de ${fmt(geo.claro)} m · he = ${fmt(geo.he)} m · H = ${fmt(geo.H)} m · γ = ${fmt(geo.gamma, 1)}°`, 16, Hc - 16);
  }

  function redibujar() {
    if (!ultimo) return;
    dibujar($('cm-lienzo'), ultimo.res, { theta: Number($('cm-theta').value), k: Number($('cm-cpi').value || 0), caso: Number($('cm-caso').value) });
    V.escenas3d.mostrar($('cm-3d'), V.escenas3d.multiples(ultimo.res, Number($('cm-theta').value), Number($('cm-cpi').value || 0), Number($('cm-caso').value)));
  }

  function opcionesCpi() {
    if (!ultimo) return;
    const d = ultimo.res.direcciones.find((x) => x.theta === Number($('cm-theta').value));
    const antes = $('cm-cpi').value;
    $('cm-cpi').replaceChildren(...d.Cpi.map((c, i) => new Option(`Cpi = ${fmt(c)}`, String(i))));
    if (Number(antes) < d.Cpi.length) $('cm-cpi').value = antes;
    $('cm-caso').disabled = d.casos < 2;
  }

  // ───────────── Cálculo ─────────────

  function calcularElementos() {
    $('cm-elem-salida').replaceChildren();
    $('cm-elem-resumen').textContent = '';
    $('cm-a0').textContent = '';
    if (!ultimo) return;
    const El = ultimo.elem;
    const grupo = El.grupos.find((g) => g.clave === $('cm-grupo').value);
    $('cm-a0').textContent = `a0 = mín(0.2b, 0.2d, h) = ${[...new Set(El.direcciones.map((d) => fmt(d.a0)))].join(' / ')} m; h/D = ${fmt(El.hD, 3)}.` +
      (El.Kr.relacion > 0 ? ` Parapeto: ${El.Kr.texto}, Kr = ${fmt(El.Kr.Kr, 3)} (Tabla 4.3.7).` : '');
    const { maxE, maxS } = V.interfaz.extremosElementos(El, grupo);
    $('cm-elem-resumen').textContent = `${grupo.titulo}. Máximo empuje: ${fmt(maxE.v)} Pa (${maxE.donde}). Máxima succión: ${fmt(maxS.v)} Pa (${maxS.donde}).`;
    for (const d of El.direcciones) $('cm-elem-salida').append(V.interfaz.tablaElementos(d, grupo));
  }

  function calcular() {
    $('cm-salida').replaceChildren();
    $('cm-error').hidden = true;
    $('cm-resumen').textContent = '';
    $('cm-avisos').replaceChildren();
    $('cm-geo').textContent = '';
    $('cm-marcos-resumen').textContent = '';
    V.interfaz.pintarAleros([], 'cm-aleros-caja', 'cm-aleros-tabla');
    ultimo = null;
    const v = V.interfaz.ultimoViento;
    const perm = permeabilidad();
    try {
      if (!v) throw new EntradaInvalida('sitio', 'primero completa sin errores los datos de la pantalla Sitio.');
      const e = v.entradas;
      const viento = { VR: e.VR, FT: e.FT, G: v.resultado.G, categoria: e.categoria };
      const g = { forma: $('cm-forma').value, claros: num('cm-n'), claro: num('cm-claro'), largo: num('cm-largo'), he: num('cm-he'), H: num('cm-H'), hp: num('cm-hp') || 0, vuelo: num('cm-alero') || 0 };
      const res = V.multiples.calcular(g, viento, perm, num('cm-sep'));
      // Con velocidad óptima, los recubrimientos y elementos secundarios usan la VR de periodo fijo (Comentarios 4.3.5.1).
      const elem = V.multiples.elementos(e.VRfijo ? V.multiples.calcular(g, { ...viento, VR: e.VRfijo }, perm, num('cm-sep')) : res);
      const modelo = V.multiples.modelo(res, { separacion: num('cm-sep'), apoyos: $('cm-apoyos').value });
      ultimo = { res, elem, modelo, viento, perm };
      const geo = res.geometria;
      $('cm-geo').textContent = `Ancho total ${fmt(geo.ancho)} m; inclinación γ = ${fmt(geo.gamma)}°; altura de referencia h = ${fmt(geo.href, 3)} m; qz(h) = ${fmt(res.qh)} Pa.` +
        (geo.forma === 'sierra' && geo.n === 2 ? ' Con 2 claros, el segundo se toma como último claro (x, y, s de la Tabla 4.3.10).' : '');
      const { maxE, maxS } = extremos(res);
      $('cm-resumen').textContent = `Máximo empuje: ${fmt(maxE.v)} Pa (${maxE.donde}). Máxima succión: ${fmt(maxS.v)} Pa (${maxS.donde}).`;
      for (const a of res.avisos || []) {
        const li = document.createElement('li');
        li.textContent = a;
        $('cm-avisos').append(li);
      }
      for (const d of res.direcciones) $('cm-salida').append(tablaDireccion(d, res.qh));
      V.interfaz.pintarAleros(res.aleros, 'cm-aleros-caja', 'cm-aleros-tabla');
      $('cm-marcos-resumen').textContent = `${modelo.marcos.length} marcos a cada ${fmt(modelo.separacion, 3)} m, ${modelo.nudos.length} nudos, ${modelo.barras.length} barras, ${modelo.patrones.length} patrones de carga.`;
    } catch (err) {
      if (!(err instanceof EntradaInvalida)) throw err;
      $('cm-error').textContent = `Revisa los datos. ${err.message}`;
      $('cm-error').hidden = false;
    }
    $('cm-pres-aviso').hidden = !!ultimo;
    for (const id of ['cm-pdf', 'cm-word', 'cm-sap', 'cm-excel']) $(id).disabled = !ultimo;
    opcionesCpi();
    calcularElementos();
    redibujar();
  }

  // ───────────── Memoria, Excel y SAP2000 ─────────────

  function figuras() {
    const lienzo = document.createElement('canvas');
    lienzo.width = 1000;
    lienzo.height = 400;
    return ultimo.res.direcciones.map((d) => {
      dibujar(lienzo, ultimo.res, { theta: d.theta, k: 0, caso: 0 });
      return { theta: d.theta, titulo: `Figura: presión neta pz en la sección con viento a ${d.theta} grados, C_{pi} = ${fmt(d.Cpi[0])}${d.casos > 1 ? ', techo caso 1' : ''} (azul: empuje; naranja: succión).`, png: V.vista3d.png(lienzo), ancho: lienzo.width, alto: lienzo.height };
    });
  }

  async function proyecto() {
    const v = V.interfaz.ultimoViento;
    return {
      titulo: $('cm-titulo').value.trim() || 'Nave de claros múltiples',
      responsable: $('cm-responsable').value.trim(),
      fecha: new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }),
      sitio: v.sitio, entradas: v.entradas, resultado: v.resultado,
      multiples: ultimo.res, elementos: ultimo.elem, marcos: ultimo.modelo, permTexto: textoPermeabilidad(ultimo.perm),
      figuras: figuras(), figura3d: V.escenas3d.figura(V.escenas3d.multiples(ultimo.res, 0, 0, 0), 'Figura: vista 3D con la presión sobre cada superficie (azul: empuje; naranja: succión).'), imagenSitio: await V.interfaz.figuraMapa(),
    };
  }

  /** Bloques de la memoria de la nave de claros múltiples. */
  function construir(p) {
    const B = [];
    let n1 = 0;
    const h1 = (texto) => B.push({ t: 'h1', texto: `${++n1}. ${texto}` });
    const R = p.multiples, geo = R.geometria;
    B.push({ t: 'titulo', texto: 'Memoria de cálculo de cargas por viento' });
    B.push({ t: 'subtitulo', texto: p.titulo });
    B.push({ t: 'tabla', clase: 'datos', cab: null, filas: [
      ['Norma', V.NORMA],
      ['Estructura', `Construcción cerrada de ${geo.n} claros, techo ${geo.forma === 'sierra' ? 'en dientes de sierra' : 'a dos aguas en cada claro'} (inciso 4.3.5.3)`],
      ['Responsable', p.responsable || ''],
      ['Fecha', p.fecha || ''],
      ['Programa', `App de viento MDOC 2020, versión ${V.VERSION} (desarrollo: ISHERVEL)`],
    ] });
    V.memoria.sitioYVelocidad(B, h1, { ...p, entradas: { ...p.entradas, he: geo.he, H: geo.H }, resultado: { ...p.resultado, href: geo.href, Frz: V.velocidad.factorExposicion(geo.href, p.entradas.categoria), VD: V.velocidad.velocidadDiseno({ VR: p.entradas.VR, Frz: V.velocidad.factorExposicion(geo.href, p.entradas.categoria), FT: p.entradas.FT }), qz: R.qh } }, R.qh);
    h1('Geometría y permeabilidad');
    B.push({ t: 'tabla', clase: 'datos', cab: null, filas: [
      ['Número de claros', String(geo.n)],
      ['Ancho de cada claro d', `${fmt(geo.claro)} m (ancho total ${fmt(geo.ancho)} m)`],
      ['Largo, paralelo a las cumbreras', `${fmt(geo.largo)} m`],
      ['Altura de alero o valle h_{e}', `${fmt(geo.he, 3)} m`],
      ['Altura de cumbrera H', `${fmt(geo.H, 3)} m`],
      ['Inclinación del techo', `${fmt(geo.gamma)} °`],
      ['Separación de marcos', `${fmt(R.separacion, 3)} m (para las áreas tributarias de K_{A})`],
      ['Parapeto', geo.hp ? `h_{p} = ${fmt(geo.hp)} m; ${R.Kr.texto}; K_{r} = ${fmt(R.Kr.Kr, 3)}` : 'no hay'],
      ['Aleros', geo.vuelo ? `vuelo de ${fmt(geo.vuelo)} m en los muros 1 y 3` : 'no hay'],
      ['Permeabilidad', p.permTexto],
    ] });
    B.push({ t: 'p', texto: geo.forma === 'sierra'
      ? 'Dientes de sierra (Figura 4.3.10): cada claro baja de H, del lado del muro 1, a h_{e}; entre claros hay una cara vertical que mira al muro 1. El muro 1 mide H y el muro 3 mide h_{e}. Las letras a, c, g, j, m, n, x, y, s son las de la Tabla 4.3.10.'
      : 'Dos aguas en cada claro (Figura 4.3.9): las letras a, c, g, m y s son las de la Tabla 4.3.9; c y g se toman de la Tabla 4.3.4 con h/d y gamma del claro. Con viento a 180 grados las letras se invierten en forma simétrica.' });
    h1('Presiones de diseño en la estructura principal');
    if (R.avisos && R.avisos.length) B.push({ t: 'lista', titulo: 'Avisos:', items: R.avisos });
    B.push({ t: 'p', texto: 'Inciso 4.3.5.3. Con viento normal a las cumbreras (0 y 180 grados) los C_{pe} vienen de la Tabla 4.3.9 o 4.3.10 y los de los muros laterales de la Tabla 4.3.3. Con viento paralelo (90 y 270 grados) el techo usa la Tabla 4.3.4(b) más -0.05(n - 1) de 0 a 1h desde la arista de barlovento (n hasta 4), y los muros las Tablas 4.3.2 y 4.3.3. p_{e} = C_{pe} K_{A} q_{z}; p_{z} = p_{e} - p_{i}. K_{A} (Tabla 4.3.5) con el área tributaria de cada agua en un marco; muros de barlovento y sotavento con K_{A} = 1; las caras verticales de los dientes de sierra usan el K_{A} de las aguas.' });
    if (p.figura3d) B.push({ t: 'imagen', ...p.figura3d });
    for (const d of R.direcciones) {
      B.push({ t: 'h2', texto: `Viento a ${d.theta} grados` });
      const fig = p.figuras.find((f) => f.theta === d.theta);
      if (fig) B.push({ t: 'imagen', ...fig });
      B.push({ t: 'p', texto: `${d.fuenteCpi}. C_{pi} = ${d.Cpi.map((c) => fmt(c)).join(' y ')}; p_{i} = ${d.pi.map((x) => fmt(x)).join(' y ')} Pa.` });
      const filas = [];
      for (const s of d.superficies) {
        if (s.perfil) {
          for (const q of s.perfil) filas.push([s.nombre, s.letra || '', `hasta z = ${fmt(q.z)} m`, fmt(s.zonas[0].cpe[0], 3), fmt(s.KA, 3), fmt(q.qz), ...q.pz.map((v) => fmt(v))]);
          continue;
        }
        for (const z of s.zonas) {
          const zona = s.zonas.length > 1 ? `${fmt(z.desde)} a ${Number.isFinite(z.hasta) ? fmt(z.hasta) : 'el final'} m` : 'toda';
          z.pz.forEach((lista, c) => {
            if (c > 0 && z.cpe.length === 1) return;
            filas.push([s.nombre + (z.cpe.length > 1 ? `, caso ${c + 1}` : ''), s.letra || '', zona, fmt(z.cpe[Math.min(c, z.cpe.length - 1)], 3), fmt(s.KA, 3), fmt(R.qh), ...lista.map((v) => fmt(v))]);
          });
        }
      }
      B.push({ t: 'tabla', cab: ['Superficie', 'Letra', 'Zona o altura', 'C_{pe}', 'K_{A}', 'q_{z} (Pa)', ...d.Cpi.map((c) => `p_{z}, C_{pi} = ${fmt(c)} (Pa)`)], filas, numericas: 3 });
    }
    const { maxE, maxS } = extremos(R);
    B.push({ t: 'p', texto: `**Resumen.** Máximo empuje: ${fmt(maxE.v)} Pa (${maxE.donde}). Máxima succión: ${fmt(maxS.v)} Pa (${maxS.donde}).` });
    V.memoria.seccionElementos(B, h1, p.elementos);
    B.push({ t: 'p', texto: 'En el techo, las zonas de los factores de presión local se trazan como si fuera plano y horizontal (inciso 4.3.5.3). Los coeficientes son la envolvente de dos criterios: el techo como plano, con la Tabla 4.3.4(b) más -0.05(n - 1) de 0 a 1h en todas las direcciones (como el Sistema Viento), y, con viento normal a las cumbreras (0 y 180 grados), el C_{pe} de cada agua o cara con la Tabla 4.3.9 o 4.3.10, que es lo que pide el inciso 4.3.5.3. Diseña cada lámina con la fila más desfavorable que le corresponda.' });
    if (R.aleros.length) V.memoria.seccionAleros(B, h1, R.aleros);
    V.memoria.seccionMarcos(B, h1, p.marcos);
    h1('Notas');
    B.push({ t: 'lista', items: [
      'Las presiones son de servicio (sin factor de carga).',
      'En los casos con dos valores, el techo se diseña para el más desfavorable; aquí se presentan como casos 1 y 2 y cada uno da sus patrones de carga.',
      'Con inclinación menor de 10 grados, c y g de la Tabla 4.3.9 se toman de la Tabla 4.3.4(b) como envolvente sobre cada agua.',
      `Cálculo hecho con la App de viento MDOC 2020, versión ${V.VERSION}.`,
    ] });
    return B;
  }

  async function memoriaPdf() {
    const w = window.open('', '_blank');
    const pr = await proyecto();
    const html = V.memoria.html(construir(pr), `Memoria de cálculo - ${pr.titulo}`);
    if (w) { w.document.open(); w.document.write(html); w.document.close(); }
    else V.interfaz.descargar(V.interfaz.nombreArchivo(`Memoria ${pr.titulo}`, 'html'), html, 'text/html');
  }

  async function memoriaWord() {
    const pr = await proyecto();
    V.interfaz.descargar(V.interfaz.nombreArchivo(`Memoria ${pr.titulo}`, 'docx'), V.memoria.docx(construir(pr), `Memoria de cálculo - ${pr.titulo}`),
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  }

  async function excel() {
    const pr = await proyecto();
    V.interfaz.descargar(V.interfaz.nombreArchivo(`Tablas ${pr.titulo}`, 'xlsx'), V.libros.multiples(pr), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }

  function sap() {
    if (!ultimo) return;
    const nombre = V.interfaz.nombreArchivo($('cm-titulo').value.trim() || 'Nave claros multiples', 's2k');
    V.interfaz.descargar(nombre, V.sap2000.s2k(ultimo.modelo, { archivo: nombre }), 'text/plain');
  }

  V.interfaz = V.interfaz || {};
  V.interfaz.iniciarMultiples = function () {
    for (const el of document.querySelectorAll('#form-cm input, #form-cm select, #cm-apoyos')) {
      el.addEventListener('input', calcular);
      el.addEventListener('change', calcular);
    }
    $('cm-theta').addEventListener('change', () => { opcionesCpi(); redibujar(); });
    for (const id of ['cm-cpi', 'cm-caso']) $(id).addEventListener('change', redibujar);
    $('cm-grupo').addEventListener('change', calcularElementos);
    $('cm-pdf').addEventListener('click', memoriaPdf);
    $('cm-word').addEventListener('click', memoriaWord);
    $('cm-excel').addEventListener('click', excel);
    $('cm-sap').addEventListener('click', sap);
    document.addEventListener('viento-actualizado', calcular);
    calcular();
  };
  V.interfaz.multiples = { construir: (p) => construir(p), ultimo: () => ultimo, dibujar };
})(globalThis.Viento = globalThis.Viento || {});
