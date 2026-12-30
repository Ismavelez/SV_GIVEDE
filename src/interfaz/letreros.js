// Pantallas de letreros y muros aislados (etapa 6, bloque 3). Todo el cálculo lo hace Viento.letreros.

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const $ = (id) => document.getElementById(id);
  const fmt = (x, d = 2) => (Number.isFinite(x) ? x.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');
  const num = (id) => ($(id).value.trim() === '' ? NaN : Number($(id).value));
  let ultimo = null; // { res, modelo }

  const TEXTO = { letrero: 'Letrero aislado', muro: 'Muro aislado' };
  const nombreDir = (t) => ({ 0: '0° (normal a la cara)', 45: '45° (oblicuo)', 90: '90° (paralelo a la cara)' })[t];

  function filasDe(d) { return V.letreros.filas({ direcciones: [d] }); }

  function tablaDireccion(d, res) {
    const caja = document.createElement('details');
    caja.open = d.theta === 0;
    const s = document.createElement('summary');
    s.textContent = `Viento a ${nombreDir(d.theta)}`;
    const nota = document.createElement('p');
    nota.className = 'nota';
    const fuerzas = d.casos.map((c, k) => `caso ${k + 1}: F = ${fmt(c.F)} kN a x = ${fmt(c.x)} m del borde de barlovento y z = ${fmt(c.z)} m`).join('; ');
    nota.textContent = `${d.fuente}. Resultante ${fuerzas}.` + (d.e ? ` Excentricidad e = ${fmt(d.e)} m.` : '');
    const t = document.createElement('table');
    t.innerHTML = '<thead><tr><th>Parte (desde el borde de barlovento)</th><th>Caso</th><th>Cpn</th><th>pn (Pa)</th></tr></thead>';
    const tb = document.createElement('tbody');
    for (const f of filasDe(d)) {
      const tr = document.createElement('tr');
      for (const [v, c] of [[f.parte, ''], [String(f.caso), ''], [fmt(f.Cpn, 3), 'num'], [fmt(f.pn), `num ${f.pn >= 0 ? 'empuje' : 'succion'}`]]) {
        const td = document.createElement('td'); td.textContent = v; if (c) td.className = c; tr.append(td);
      }
      tb.append(tr);
    }
    t.append(tb);
    const env = document.createElement('div');
    env.className = 'desplazable';
    env.append(t);
    caja.append(s, nota, env);
    return caja;
  }

  function extremos(res) {
    const f = V.letreros.filas(res);
    return { max: f.reduce((a, x) => (Math.abs(x.pn) > Math.abs(a.pn) ? x : a), { pn: 0 }) };
  }

  // ───────────── Dibujo: alzado de la cara con las presiones ─────────────

  function dibujar(lienzo, res, op) {
    const W = lienzo.width;
    const geo = res.geometria;
    const d = res.direcciones.find((x) => x.theta === op.theta) || res.direcciones[0];
    const k = Math.min(op.caso || 0, d.casos.length - 1);
    const margen = 70, arriba = 90, abajo = 60;
    let esc = (W - 2 * margen) / geo.b;
    const Hc = Math.max(320, Math.min(520, Math.round(geo.H * esc + arriba + abajo)));
    esc = Math.min(esc, (Hc - arriba - abajo) / geo.H);
    if (lienzo.height !== Hc) lienzo.height = Hc;
    const ctx = lienzo.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, Hc);
    const x0 = (W - geo.b * esc) / 2;
    const X = (x) => x0 + x * esc, Y = (z) => Hc - abajo - z * esc;
    const zInf = geo.tipo === 'muro' ? 0 : geo.H - geo.h;
    // Terreno y postes.
    ctx.strokeStyle = '#9aa3b2'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(X(0) - 40, Y(0)); ctx.lineTo(X(geo.b) + 40, Y(0)); ctx.stroke();
    if (zInf > 0) {
      ctx.strokeStyle = '#6b7280'; ctx.lineWidth = 3;
      ctx.beginPath();
      for (const xp of [Math.min(geo.b * 0.1, 0.5), geo.b - Math.min(geo.b * 0.1, 0.5)]) { ctx.moveTo(X(xp), Y(0)); ctx.lineTo(X(xp), Y(zInf)); }
      ctx.stroke();
    }
    // Bandas de presión a lo largo de b (con excentricidad: distribución lineal equivalente).
    const pres = (x) => (d.e ? d.zonas[0].pn[0] : V.letreros.presionEn(d, k, x, geo.b)); // con e: presión uniforme, la resultante se corre e
    const n = Math.max(40, Math.round(geo.b * esc / 6));
    const maxAbs = Math.max(1, ...d.zonas.flatMap((z) => z.pn.map(Math.abs)), Math.abs(pres(0)), Math.abs(pres(geo.b)));
    for (let i = 0; i < n; i++) {
      const xa = (i / n) * geo.b, xb = ((i + 1) / n) * geo.b;
      ctx.fillStyle = V.vista3d.colorPresion(pres((xa + xb) / 2), maxAbs);
      ctx.fillRect(X(xa), Y(geo.H), (xb - xa) * esc + 0.6, geo.h * esc);
    }
    ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 2;
    ctx.strokeRect(X(0), Y(geo.H), geo.b * esc, geo.h * esc);
    // Límites de zona y etiquetas.
    ctx.font = '13px system-ui, sans-serif'; ctx.textAlign = 'center';
    for (const z of d.zonas) {
      if (z.desde > 0) { ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(X(z.desde), Y(geo.H) - 8); ctx.lineTo(X(z.desde), Y(zInf) + 8); ctx.stroke(); ctx.setLineDash([]); }
      ctx.fillStyle = '#111827';
      const et = d.e ? `${Math.round(z.pn[0])} Pa; resultante corrida e = ${fmt(d.e)} m hacia barlovento` : `${Math.round(z.pn[Math.min(k, z.pn.length - 1)])} Pa`;
      ctx.fillText(et, X((z.desde + z.hasta) / 2), Y(geo.H) - 12);
    }
    // Resultante.
    const c = d.casos[k];
    ctx.fillStyle = '#111827'; ctx.strokeStyle = '#111827';
    ctx.beginPath(); ctx.arc(X(c.x), Y(c.z), 7, 0, 2 * Math.PI); ctx.fill();
    ctx.textAlign = 'left';
    const etF = `F = ${fmt(c.F)} kN`;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(X(c.x) + 9, Y(c.z) - 11, ctx.measureText(etF).width + 8, 20);
    ctx.fillStyle = '#111827';
    ctx.fillText(etF, X(c.x) + 13, Y(c.z) + 4);
    // Flecha del viento en planta (esquina superior derecha).
    ctx.textAlign = 'left'; ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`${TEXTO[geo.tipo]}: viento a ${nombreDir(d.theta)}${d.casos.length > 1 ? `, caso ${k + 1}` : ''}. Borde de barlovento a la izquierda.`, 16, 26);
    ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = '#4b5563';
    ctx.fillText('Azul: empuja la cara hacia atrás (pn positiva); naranja: la jala hacia el frente (negativa). El punto negro es la resultante.', 16, 46);
    ctx.fillText(`b = ${fmt(geo.b)} m, ${geo.tipo === 'muro' ? '' : `h = ${fmt(geo.h)} m, `}H = ${fmt(geo.H)} m, φ = ${fmt(geo.phi)}`, 16, Hc - 14);
  }

  function opciones() {
    if (!ultimo) return;
    const res = ultimo.res;
    const antes = $('lt-theta').value;
    $('lt-theta').replaceChildren(...res.direcciones.map((d) => new Option(nombreDir(d.theta), String(d.theta))));
    if (antes) $('lt-theta').value = antes;
    const d = res.direcciones.find((x) => String(x.theta) === $('lt-theta').value) || res.direcciones[0];
    const casoAntes = $('lt-caso').value;
    $('lt-caso').replaceChildren(...d.casos.map((_, i) => new Option(`Caso ${i + 1}`, String(i))));
    if (casoAntes !== '' && Number(casoAntes) < d.casos.length) $('lt-caso').value = casoAntes;
  }

  function redibujar() {
    if (!ultimo) return;
    dibujar($('lt-lienzo'), ultimo.res, { theta: Number($('lt-theta').value), caso: Number($('lt-caso').value || 0) });
    V.escenas3d.mostrar($('lt-3d'), V.escenas3d.letrero(ultimo.res, Number($('lt-theta').value), Number($('lt-caso').value || 0)));
  }

  // ───────────── Cálculo ─────────────

  function calcular() {
    const tipo = $('lt-tipo').value;
    $('lt-bloque-h').hidden = tipo === 'muro';
    for (const id of ['lt-salida', 'lt-avisos']) $(id).replaceChildren();
    for (const id of ['lt-resumen', 'lt-geo', 'lt-marcos-resumen']) $(id).textContent = '';
    $('lt-error').hidden = true;
    ultimo = null;
    try {
      const v = V.interfaz.ultimoViento;
      if (!v) throw new EntradaInvalida('sitio', 'primero completa sin errores los datos de la pantalla Sitio.');
      const viento = { VR: v.entradas.VR, FT: v.entradas.FT, G: v.resultado.G, categoria: v.entradas.categoria };
      const res = V.letreros.calcular({ tipo, b: num('lt-b'), h: num('lt-h'), H: num('lt-H'), solidez: num('lt-phi'),
        esquina: $('lt-esquina').checked, adyacente: $('lt-adyacente').checked, periodo: num('lt-T') || null }, viento);
      const modelo = V.letreros.modelo(res, { separacion: num('lt-sep'), apoyos: 'empotrados' });
      ultimo = { res, modelo };
      const g = res.geometria;
      $('lt-geo').textContent = `b/h = ${fmt(g.bh, 3)}; h/H = ${fmt(g.hH, 3)}; KP = 1 - (1 - ${fmt(g.phi)})² = ${fmt(res.KP, 4)}; qz a la altura H = ${fmt(g.H)} m: ${fmt(res.qz)} Pa.`;
      $('lt-marcos-resumen').textContent = `${modelo.marcos.length} postes a cada ${fmt(modelo.separacion, 3)} m, ${modelo.patrones.length} patrones de carga.`;
      for (const a of res.avisos) { const li = document.createElement('li'); li.textContent = a; $('lt-avisos').append(li); }
      const d0 = res.direcciones[0].casos[0];
      const { max } = extremos(res);
      $('lt-resumen').textContent = `Fuerza con viento normal: ${fmt(d0.F)} kN a ${fmt(d0.z)} m de altura. Presión neta máxima: ${fmt(Math.abs(max.pn))} Pa (${max.parte}, viento a ${max.theta}°).`;
      for (const d of res.direcciones) $('lt-salida').append(tablaDireccion(d, res));
    } catch (err) {
      if (!(err instanceof EntradaInvalida)) throw err;
      $('lt-error').textContent = `Revisa los datos. ${err.message}`;
      $('lt-error').hidden = false;
    }
    $('lt-pres-aviso').hidden = !!ultimo;
    for (const id of ['lt-pdf', 'lt-word', 'lt-excel', 'lt-sap']) $(id).disabled = !ultimo;
    if ($('lt-titulo').value === 'Letrero' || $('lt-titulo').value === 'Muro') $('lt-titulo').value = tipo === 'muro' ? 'Muro' : 'Letrero';
    opciones();
    redibujar();
  }

  // ───────────── Memoria, Excel y SAP2000 ─────────────

  function figuras() {
    const c = document.createElement('canvas');
    c.width = 1000; c.height = 400;
    return ultimo.res.direcciones.map((d) => {
      dibujar(c, ultimo.res, { theta: d.theta, caso: d.casos.length > 1 ? 1 : 0 });
      return { theta: d.theta, titulo: `Figura: presión neta con viento a ${d.theta} grados${d.casos.length > 1 ? ', caso 2' : ''}.`, png: V.vista3d.png(c), ancho: c.width, alto: c.height };
    });
  }

  async function proyecto() {
    const v = V.interfaz.ultimoViento;
    return {
      titulo: $('lt-titulo').value.trim() || TEXTO[ultimo.res.geometria.tipo],
      responsable: $('lt-responsable').value.trim(),
      fecha: new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }),
      sitio: v.sitio, entradas: v.entradas, resultado: v.resultado,
      res: ultimo.res, marcos: ultimo.modelo, figuras: figuras(), figura3d: V.escenas3d.figura(V.escenas3d.letrero(ultimo.res, 0, 0), 'Figura: vista 3D con la presión sobre cada superficie (azul: empuje; naranja: succión).'), imagenSitio: await V.interfaz.figuraMapa(),
    };
  }

  function construir(p) {
    const B = [];
    let n1 = 0;
    const h1 = (t) => B.push({ t: 'h1', texto: `${++n1}. ${t}` });
    const R = p.res, g = R.geometria;
    B.push({ t: 'titulo', texto: 'Memoria de cálculo de cargas por viento' });
    B.push({ t: 'subtitulo', texto: p.titulo });
    B.push({ t: 'tabla', clase: 'datos', cab: null, filas: [
      ['Norma', V.NORMA],
      ['Estructura', `${TEXTO[g.tipo]} (inciso 4.3.5.8)`],
      ['Responsable', p.responsable || ''], ['Fecha', p.fecha || ''],
      ['Programa', `App de viento MDOC 2020, versión ${V.VERSION} (desarrollo: ISHERVEL)`],
    ] });
    V.memoria.sitioYVelocidad(B, h1, { ...p, entradas: { ...p.entradas, he: g.H, H: g.H },
      resultado: { ...p.resultado, href: g.H, Frz: R.Frz, VD: R.VD, qz: R.qz } }, R.qz);
    h1('Geometría');
    B.push({ t: 'tabla', clase: 'datos', cab: null, filas: [
      ['Largo b', `${fmt(g.b, 3)} m`],
      ...(g.tipo === 'muro' ? [] : [['Altura del letrero h', `${fmt(g.h, 3)} m`]]),
      ['Altura total H', `${fmt(g.H, 3)} m`],
      ['Relaciones', `b/h = ${fmt(g.bh, 3)}; h/H = ${fmt(g.hH, 3)}`],
      ['Relación de solidez (phi)', `${fmt(g.phi, 3)}; K_{P} = 1 - (1 - phi)^{2} = ${fmt(R.KP, 4)}`],
      ['Punto de aplicación', `${g.tipo === 'muro' ? 'H/2' : 'H - h/2'} = ${fmt(g.zF, 3)} m`],
      ['Opciones', [g.esquina ? 'forma una esquina' : '', g.adyacente ? 'junto a una construcción (Comentarios)' : ''].filter(Boolean).join('; ') || 'ninguna'],
    ] });
    if (R.avisos.length) B.push({ t: 'lista', titulo: 'Avisos:', items: R.avisos });
    h1('Presiones netas');
    B.push({ t: 'p', texto: 'Inciso 4.3.5.8, ecuación 4.3.11: p_{n} = C_{pn} K_{P} q_{z}, con q_{z} a la altura total H. La fuerza resultante es normal a la cara; positiva empuja la cara de barlovento hacia atrás. Las distancias se miden desde el borde libre de barlovento.' });
    if (p.figura3d) B.push({ t: 'imagen', ...p.figura3d });
    for (const d of R.direcciones) {
      B.push({ t: 'h2', texto: `Viento a ${d.theta} grados` });
      const fig = p.figuras.find((f) => f.theta === d.theta);
      if (fig) B.push({ t: 'imagen', ...fig });
      B.push({ t: 'p', texto: `${d.fuente}.` + (d.e ? ` Excentricidad e = ${fmt(d.e)} m.` : '') });
      B.push({ t: 'tabla', cab: ['Parte', 'Caso', 'C_{pn}', 'p_{n} (Pa)'], numericas: 2, filas: filasDe(d).map((f) => [f.parte, String(f.caso), fmt(f.Cpn, 3), fmt(f.pn)]) });
      B.push({ t: 'p', texto: d.casos.map((c, k) => `Resultante${d.casos.length > 1 ? ` del caso ${k + 1}` : ''}: F = ${fmt(c.F)} kN a x = ${fmt(c.x)} m del borde de barlovento y z = ${fmt(c.z)} m.`).join(' ') });
    }
    if (p.marcos) {
      const M = p.marcos;
      h1('Cargas de viento en los postes (archivo de SAP2000)');
      B.push({ t: 'p', texto: `${M.marcos.length} postes en voladizo a cada ${fmt(M.separacion, 3)} m (los extremos llevan medio ancho tributario), empotrados en la base. Cada poste lleva una carga distribuida w en kN/m en la dirección Y (normal a la cara) en ${g.tipo === 'muro' ? 'toda su altura' : `el tramo de la cara, de ${fmt(g.H - g.h, 2)} a ${fmt(g.H, 2)} m`}.` });
      B.push({ t: 'lista', items: M.notas });
      B.push({ t: 'tabla', cab: ['Patrón', 'Descripción', ...M.marcos.map((m, i) => `Poste ${i + 1} (kN)`)], numericas: M.marcos.length,
        filas: M.patrones.map((pt) => [pt.nombre, pt.descripcion, ...M.marcos.map((_, i) => fmt(V.marcos.resultantes(M, pt.nombre, i).Fy, 3))]) });
    }
    h1('Notas');
    B.push({ t: 'lista', items: [
      'Las presiones son de servicio (sin factor de carga). Con viento por la cara de atrás las fuerzas cambian de signo.',
      'Si el letrero o muro está en la azotea de un edificio, la velocidad de diseño se calcula a esa altura con el factor de topografía de un promontorio (Comentarios del inciso 4.3.5.8).',
      'Las mallas con enredaderas o láminas aumentan el área expuesta: úsese la solidez real.',
      'Para letreros flexibles o con periodo mayor de 1 s se requiere el análisis dinámico (inciso 4.4).',
      `Cálculo hecho con la App de viento MDOC 2020, versión ${V.VERSION}.`,
    ] });
    return B;
  }

  function libro(p) {
    const R = p.res;
    const hojas = [V.libros.hojaSitio(p, TEXTO[R.geometria.tipo], [['qz a la altura H', V.xlsx.num(R.qz, 2), 'Pa'], ['KP', V.xlsx.num(R.KP, 4), '']])];
    const filas = [['Viento (grados)', 'Desde (m)', 'Hasta (m)', 'Caso', 'Cpn', 'pn (Pa)', 'Fuente']];
    for (const f of V.letreros.filas(R)) filas.push([f.theta, V.xlsx.num(f.desde, 3), V.xlsx.num(f.hasta, 3), f.caso, V.xlsx.num(f.Cpn, 4), V.xlsx.num(f.pn, 2), f.fuente]);
    hojas.push({ nombre: 'Presiones netas', filas, encabezados: [0], congelar: 1 });
    const res = [['Viento (grados)', 'Caso', 'F (kN)', 'x desde barlovento (m)', 'z (m)', 'e (m)']];
    for (const d of R.direcciones) d.casos.forEach((c, k) => res.push([d.theta, k + 1, V.xlsx.num(c.F, 3), V.xlsx.num(c.x, 3), V.xlsx.num(c.z, 3), d.e ? V.xlsx.num(d.e, 3) : '']));
    hojas.push({ nombre: 'Resultantes', filas: res, encabezados: [0] });
    if (p.marcos) {
      const c = [['Patrón', 'Poste', 'x (m)', 'Barra', 'Dirección', 'w (kN/m)']];
      for (const q of p.marcos.cargas) { const br = p.marcos.barras[q.barra - 1]; c.push([q.patron, br.marco + 1, V.xlsx.num(p.marcos.nudos[br.i - 1].x, 3), br.id, q.dir, V.xlsx.num(q.w, 4)]); }
      hojas.push({ nombre: 'Cargas en postes', filas: c, encabezados: [0], congelar: 1 });
    }
    return V.xlsx.crear(hojas, { titulo: p.titulo });
  }

  const nombre = (ext, pre = '') => V.interfaz.nombreArchivo(`${pre}${$('lt-titulo').value.trim() || 'Letrero'}`, ext);

  async function memoriaPdf() {
    const w = window.open('', '_blank');
    const pr = await proyecto();
    const html = V.memoria.html(construir(pr), `Memoria de cálculo - ${pr.titulo}`);
    if (w) { w.document.open(); w.document.write(html); w.document.close(); }
    else V.interfaz.descargar(nombre('html', 'Memoria '), html, 'text/html');
  }
  async function memoriaWord() {
    const pr = await proyecto();
    V.interfaz.descargar(nombre('docx', 'Memoria '), V.memoria.docx(construir(pr), `Memoria de cálculo - ${pr.titulo}`), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  }
  async function excel() {
    const pr = await proyecto();
    V.interfaz.descargar(nombre('xlsx', 'Tablas '), libro(pr), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }
  function sap() {
    if (!ultimo) return;
    const n = nombre('s2k');
    V.interfaz.descargar(n, V.sap2000.s2k(ultimo.modelo, { archivo: n }), 'text/plain');
  }

  V.interfaz = V.interfaz || {};
  V.interfaz.iniciarLetreros = function () {
    for (const el of document.querySelectorAll('#form-lt input, #form-lt select')) {
      el.addEventListener('input', calcular);
      el.addEventListener('change', calcular);
    }
    $('lt-theta').addEventListener('change', () => { opciones(); redibujar(); });
    $('lt-caso').addEventListener('change', redibujar);
    $('lt-pdf').addEventListener('click', memoriaPdf);
    $('lt-word').addEventListener('click', memoriaWord);
    $('lt-excel').addEventListener('click', excel);
    $('lt-sap').addEventListener('click', sap);
    document.addEventListener('viento-actualizado', calcular);
    calcular();
  };
  V.interfaz.letreros = { construir, libro, dibujar, ultimo: () => ultimo };
})(globalThis.Viento = globalThis.Viento || {});
