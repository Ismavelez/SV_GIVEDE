// Pantalla de elementos individuales, estructuras abiertas y banderas (etapa 6, bloque 5). Cálculo: Viento.elementos.

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const $ = (id) => document.getElementById(id);
  const fmt = (x, d = 2) => (Number.isFinite(x) ? x.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');
  const num = (id) => ($(id).value.trim() === '' ? NaN : Number($(id).value));
  let ultimo = null; // { tipo, res }

  const TITULO = { elemento: 'Elemento individual (inciso 4.3.5.10)', abierta: 'Estructura abierta (incisos 4.3.5.10.1 y 4.3.5.10.2)', bandera: 'Bandera (inciso 4.3.5.14)' };

  /** Filas [concepto, valor] del resultado; las usan la pantalla, la memoria y el Excel. */
  function filas(tipo, r) {
    const F = [];
    if (tipo === 'elemento') {
      F.push(['Sección', r.texto], ['Ancho b', `${fmt(r.b, 3)} m`], ['Longitud Le', `${fmt(r.Le, 3)} m; Le/b = ${fmt(r.LeB, 2)}`],
        ['Altura del punto medio z', `${fmt(r.z, 2)} m: Frz = ${fmt(r.Frz, 4)}, VD = ${fmt(r.VD, 2)} km/h, qz = ${fmt(r.qz, 2)} Pa`],
        ['Ángulo θm entre el viento y el eje', `${fmt(r.thetaM, 1)} grados: Ki = ${fmt(r.Ki, 4)} (${r.tipoKi})`],
        ['Kre (Tabla A.4)', fmt(r.Kre, 4)]);
      if (r.bVD !== undefined) F.push(['b VD', `${fmt(r.bVD, 3)} m²/s`]);
      if (r.tipo === 'arrastre') {
        F.push(['Ca', `${fmt(r.Ca, 3)} (${r.fuente})`], ['Fa = Ki Kre Ca b Le qz (ec. 4.3.16)', `${fmt(r.Fa, 1)} N = ${fmt(r.Fa / 1000, 3)} kN`], ['Carga por metro', `${fmt(r.w, 1)} N/m`]);
      } else {
        if (r.thetaPerfil !== undefined) F.push(['θ del perfil (Tabla A.3)', `${r.thetaPerfil} grados`]);
        F.push(['Fondo d', `${fmt(r.d, 3)} m`], ['CFx y CFy', `${fmt(r.CFx, 2)} y ${fmt(r.CFy, 2)} (${r.fuente})`],
          ['Fx = Ki Kre CFx by qz (ec. 4.3.17.a)', `${fmt(r.Fx, 1)} N/m; en todo el elemento ${fmt(r.FxTotal / 1000, 3)} kN`],
          ['Fy = Ki Kre CFy bx qz (ec. 4.3.17.b)', `${fmt(r.Fy, 1)} N/m; en todo el elemento ${fmt(r.FyTotal / 1000, 3)} kN`]);
      }
    } else if (tipo === 'abierta') {
      F.push(['Solidez φ', `${fmt(r.phi, 3)}; miembros ${r.circular ? 'circulares: φe = 1.2 φ^1.75' : 'de lados planos: φe = φ'} = ${fmt(r.phiE, 3)}`],
        ['Ancho b y longitud Lec', `${fmt(r.b, 2)} m y ${fmt(r.Lec, 2)} m; Lec/b = ${fmt(r.asp, 3)}`],
        ['Altura de la mitad del ancho z', `${fmt(r.z, 2)} m: qz = ${fmt(r.qz, 2)} Pa`],
        ['Ca,1 = 1.2 + 0.26 (1 - φe)', fmt(r.Ca1, 4)],
        ['Fuerza en la primera estructura', `${fmt(r.F1 / 1000, 3)} kN`]);
      if (r.n > 1) {
        F.push(['Estructuras paralelas', `${r.n}; σ = s/b = ${fmt(r.sigma, 3)}; viento a ${r.theta} grados`],
          [`Ke (Tabla ${r.theta === 0 ? '4.3.20' : '4.3.21'})`, fmt(r.Ke, 3)],
          ['Fuerza en cada estructura de atrás', `${fmt(r.Fsiguiente / 1000, 3)} kN`],
          ['Ca del conjunto = Ca,1 + (n - 1) Ke Ca,1 (ec. 4.3.19)', fmt(r.Ca, 4)]);
      }
      F.push(['Fa = Ca b Lec qz (ec. 4.3.18)', `${fmt(r.Fa / 1000, 3)} kN`]);
    } else {
      F.push(['Bandera', `${r.tipo === 'libre' ? 'libre (con aleteo)' : 'fija'}, ${r.forma}`],
        ['hb, Lf y H', `${fmt(r.hb, 2)} m, ${fmt(r.Lf, 2)} m y ${fmt(r.H, 2)} m`],
        ['Área de referencia Aref', `${fmt(r.Aref, 3)} m² (Figura 4.3.24)`],
        ['qz a la altura total H', `${fmt(r.qz, 2)} Pa`]);
      if (r.tipo === 'libre') F.push(['Masa por unidad de área mf y densidad del aire', `${fmt(r.mf, 3)} kg/m² y ${fmt(r.rho, 4)} kg/m³`]);
      F.push(['Cpn', `${fmt(r.Cpn, 4)} (${r.regla})${r.sinTope && r.sinTope > 0.76 ? `; la ecuación da ${fmt(r.sinTope, 3)}` : ''}`],
        ['Fb = Cpn Aref qz (ec. 4.3.37)', `${fmt(r.Fb, 1)} N = ${fmt(r.Fb / 1000, 3)} kN, aplicada a H - hb/2 = ${fmt(r.zF, 2)} m`],
        ['Momento en la base del asta', `${fmt(r.M, 3)} kN m`]);
    }
    return F;
  }

  // ───────────── Dibujo ─────────────

  function flecha(ctx, x1, y1, x2, y2, color) {
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    const a = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - 10 * Math.cos(a - 0.4), y2 - 10 * Math.sin(a - 0.4)); ctx.lineTo(x2 - 10 * Math.cos(a + 0.4), y2 - 10 * Math.sin(a + 0.4)); ctx.fill();
  }

  function dibujar(lienzo, tipo, r) {
    const W = lienzo.width, H = lienzo.height, ctx = lienzo.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    ctx.font = '13px system-ui, sans-serif'; ctx.fillStyle = '#111827'; ctx.textAlign = 'left';
    ctx.fillText(`${TITULO[tipo]}. Viento de izquierda a derecha.`, 16, 24);
    const azul = '#1d4ed8', gris = '#9aa3b2';
    if (tipo === 'elemento') {
      // Miembro inclinado θm respecto al viento, en planta.
      const cx = W * 0.45, cy = H * 0.55, L = Math.min(W, H) * 0.35, a = (r.thetaM * Math.PI) / 180;
      ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - L * Math.cos(a), cy + L * Math.sin(a)); ctx.lineTo(cx + L * Math.cos(a), cy - L * Math.sin(a)); ctx.stroke();
      ctx.lineCap = 'butt';
      for (let k = -2; k <= 2; k++) flecha(ctx, 30, cy + k * 30, 110, cy + k * 30, gris);
      const F = r.tipo === 'arrastre' ? r.Fa : r.FxTotal;
      flecha(ctx, cx, cy, cx + 90, cy, azul);
      ctx.fillStyle = '#111827';
      ctx.fillText(r.tipo === 'arrastre' ? `Fa = ${fmt(F / 1000, 3)} kN` : `Fx = ${fmt(F / 1000, 3)} kN, Fy = ${fmt(r.FyTotal / 1000, 3)} kN`, cx + 100, cy + 5);
      ctx.fillText(`θm = ${fmt(r.thetaM, 0)}°  ·  ${r.texto}  ·  Le = ${fmt(r.Le, 2)} m, b = ${fmt(r.b, 3)} m`, 16, H - 16);
    } else if (tipo === 'abierta') {
      // Celosía vista de frente y las estructuras paralelas en planta.
      const x0 = 60, y0 = 60, esc = Math.min((W * 0.5) / r.Lec, (H - 120) / r.b), w = r.Lec * esc, h = r.b * esc;
      ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, w, h);
      const pan = Math.max(2, Math.round(r.Lec / r.b * 3));
      ctx.lineWidth = 1.5; ctx.beginPath();
      for (let i = 0; i <= pan; i++) { const x = x0 + (w * i) / pan; ctx.moveTo(x, y0); ctx.lineTo(x, y0 + h); if (i < pan) { ctx.moveTo(x, y0 + h); ctx.lineTo(x + w / pan, y0); } }
      ctx.stroke();
      ctx.fillStyle = '#111827'; ctx.fillText(`Frente: b = ${fmt(r.b, 2)} m, Lec = ${fmt(r.Lec, 2)} m, φ = ${fmt(r.phi, 2)}`, x0, y0 + h + 22);
      const px = W * 0.7, py = 80;
      for (let k = 0; k < r.n; k++) {
        const x = px + k * 40;
        ctx.strokeStyle = k === 0 ? '#1f2937' : '#6b7280'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x, py); ctx.lineTo(x, py + 160); ctx.stroke();
      }
      flecha(ctx, px - 90, py + 80, px - 20, py + 80, gris);
      ctx.fillStyle = '#111827'; ctx.fillText(`Planta: ${r.n} estructura${r.n > 1 ? 's' : ''}`, px - 20, py + 190);
      ctx.fillText(`Fa = ${fmt(r.Fa / 1000, 3)} kN`, px - 20, py + 210);
    } else {
      // Asta con la bandera arriba y Fb a H - hb/2.
      const base = H - 30, top = 50, esc = (base - top) / r.H, x0 = W * 0.35;
      ctx.strokeStyle = '#4b5563'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x0, base); ctx.lineTo(x0, base - r.H * esc); ctx.stroke();
      const y1 = base - r.H * esc, y2 = base - (r.H - r.hb) * esc, lf = Math.min(r.Lf * esc, W * 0.45);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath(); ctx.moveTo(x0, y1);
      if (r.forma === 'triangular') { ctx.lineTo(x0 + lf, (y1 + y2) / 2); ctx.lineTo(x0, y2); }
      else { ctx.lineTo(x0 + lf, y1); ctx.lineTo(x0 + lf, y2); ctx.lineTo(x0, y2); }
      ctx.closePath(); ctx.fill();
      const yF = base - r.zF * esc;
      flecha(ctx, x0 - 120, yF, x0 - 8, yF, azul);
      ctx.fillStyle = '#111827'; ctx.textAlign = 'right';
      ctx.fillText(`Fb = ${fmt(r.Fb / 1000, 3)} kN`, x0 - 125, yF + 5);
      ctx.textAlign = 'left'; ctx.fillText(`H = ${fmt(r.H, 2)} m, hb = ${fmt(r.hb, 2)} m, Lf = ${fmt(r.Lf, 2)} m, Cpn = ${fmt(r.Cpn, 3)}`, x0 + 20, base - 6);
      ctx.strokeStyle = gris; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0 - 150, base); ctx.lineTo(x0 + 150, base); ctx.stroke();
    }
  }

  // ───────────── Cálculo ─────────────

  function leer() {
    const tipo = $('el-tipo').value;
    for (const t of ['elemento', 'abierta', 'bandera']) $(`el-bloque-${t}`).hidden = t !== tipo;
    if (tipo === 'elemento') {
      const forma = $('el-forma').value;
      $('el-bloque-d').hidden = forma !== 'rectangular';
      $('el-bloque-perfil').hidden = !V.elementos.TABLA_A3[forma];
      $('el-bloque-hr').hidden = forma !== 'circular';
      return { tipo, datos: { forma, b: num('el-b'), Le: num('el-le'), z: num('el-z'), thetaM: num('el-thetam'), d: num('el-d'), thetaPerfil: Number($('el-thperfil').value), hr: Number($('el-hr').value) } };
    }
    if (tipo === 'abierta') {
      const n = num('ab-n');
      $('ab-bloque-mult').hidden = !(n > 1);
      return { tipo, datos: { phi: num('ab-phi'), circular: $('ab-miembros').value === 'circular', b: num('ab-b'), Lec: num('ab-lec'), zBase: num('ab-zbase') || 0, n, s: num('ab-s'), theta: Number($('ab-theta').value) } };
    }
    const libre = $('bd-tipo').value === 'libre';
    $('bd-bloque-mf').hidden = !libre;
    return { tipo, datos: { tipo: $('bd-tipo').value, forma: $('bd-forma').value, hb: num('bd-hb'), Lf: num('bd-lf'), H: num('bd-H'), mf: num('bd-mf') } };
  }

  function calcular() {
    $('el-salida').replaceChildren(); $('el-avisos').replaceChildren();
    $('el-resumen').textContent = ''; $('el-error').hidden = true;
    ultimo = null;
    try {
      const { tipo, datos } = leer();
      const v = V.interfaz.ultimoViento;
      if (!v) throw new EntradaInvalida('sitio', 'primero completa sin errores los datos de la pantalla Sitio.');
      const viento = { VR: v.entradas.VR, FT: v.entradas.FT, G: v.resultado.G, categoria: v.entradas.categoria };
      const res = tipo === 'elemento' ? V.elementos.elemento(datos, viento) : tipo === 'abierta' ? V.elementos.abierta(datos, viento) : V.elementos.bandera(datos, viento);
      ultimo = { tipo, res };
      for (const a of res.avisos) { const li = document.createElement('li'); li.textContent = a; $('el-avisos').append(li); }
      $('el-resumen').textContent = tipo === 'elemento'
        ? (res.tipo === 'arrastre' ? `Fuerza de arrastre Fa = ${fmt(res.Fa / 1000, 3)} kN (${fmt(res.w, 1)} N/m).` : `Fx = ${fmt(res.Fx, 1)} N/m y Fy = ${fmt(res.Fy, 1)} N/m.`)
        : tipo === 'abierta' ? `Fuerza del viento Fa = ${fmt(res.Fa / 1000, 3)} kN (Ca = ${fmt(res.Ca, 3)}).`
          : `Fuerza en la bandera Fb = ${fmt(res.Fb / 1000, 3)} kN a ${fmt(res.zF, 2)} m (Cpn = ${fmt(res.Cpn, 3)}).`;
      const t = document.createElement('table');
      const tb = document.createElement('tbody');
      for (const [a, b] of filas(tipo, res)) { const tr = document.createElement('tr'); const c1 = document.createElement('td'); c1.textContent = a; const c2 = document.createElement('td'); c2.textContent = b; tr.append(c1, c2); tb.append(tr); }
      t.append(tb);
      const env = document.createElement('div'); env.className = 'desplazable'; env.append(t);
      $('el-salida').append(env);
    } catch (err) {
      if (!(err instanceof EntradaInvalida)) throw err;
      $('el-error').textContent = `Revisa los datos. ${err.message}`;
      $('el-error').hidden = false;
    }
    $('el-pres-aviso').hidden = !!ultimo;
    for (const id of ['el-pdf', 'el-word', 'el-excel']) $(id).disabled = !ultimo;
    if (ultimo) dibujar($('el-lienzo'), ultimo.tipo, ultimo.res);
    else { const c = $('el-lienzo').getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, $('el-lienzo').width, $('el-lienzo').height); }
    V.escenas3d.mostrar($('el-3d'), ultimo ? V.escenas3d.elemento(ultimo.tipo, ultimo.res) : null);
  }

  // ───────────── Memoria y Excel ─────────────

  async function proyecto() {
    const v = V.interfaz.ultimoViento;
    const c = document.createElement('canvas'); c.width = 1000; c.height = 400;
    dibujar(c, ultimo.tipo, ultimo.res);
    return {
      titulo: $('el-titulo').value.trim() || 'Elemento', responsable: $('el-responsable').value.trim(),
      fecha: new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }),
      sitio: v.sitio, entradas: v.entradas, resultado: v.resultado, tipo: ultimo.tipo, res: ultimo.res,
      figura: { titulo: `Figura: ${TITULO[ultimo.tipo].toLowerCase()}.`, png: V.vista3d.png(c), ancho: c.width, alto: c.height },
      figura3d: V.escenas3d.figura(V.escenas3d.elemento(ultimo.tipo, ultimo.res), 'Figura: vista 3D con la presión sobre cada superficie (azul: empuje; naranja: succión).'), imagenSitio: await V.interfaz.figuraMapa(),
    };
  }

  // Texto para Word: sin símbolos Unicode que se ven mal (preferencia del autor).
  const w = (t) => String(t).replace(/²/g, '^{2}').replace(/³/g, '^{3}').replace(/ ?°/g, ' grados').replace(/·/g, ' ').replace(/θ/g, 'theta').replace(/φ/g, 'phi').replace(/σ/g, 'sigma').replace(/ρ/g, 'rho');

  function construir(p) {
    const B = []; let n1 = 0;
    const h1 = (t) => B.push({ t: 'h1', texto: `${++n1}. ${t}` });
    const R = p.res;
    B.push({ t: 'titulo', texto: 'Memoria de cálculo de cargas por viento' });
    B.push({ t: 'subtitulo', texto: p.titulo });
    B.push({ t: 'tabla', clase: 'datos', cab: null, filas: [['Norma', V.NORMA], ['Estructura', TITULO[p.tipo]], ['Responsable', p.responsable || ''], ['Fecha', p.fecha || ''],
      ['Programa', `App de viento MDOC 2020, versión ${V.VERSION} (desarrollo: ISHERVEL)`]] });
    V.memoria.sitioYVelocidad(B, h1, { ...p, alturaRef: `La presión dinámica se evalúa a la altura que pide el MDOC para esta estructura: z = ${fmt(R.z, 3)} m.`,
      entradas: { ...p.entradas, he: R.z, H: R.z }, resultado: { ...p.resultado, href: R.z, Frz: R.Frz, VD: R.VD, qz: R.qz } }, R.qz);
    h1('Fuerzas del viento');
    if (R.avisos.length) B.push({ t: 'lista', titulo: 'Avisos:', items: R.avisos.map(w) });
    B.push({ t: 'imagen', ...p.figura });
      if (p.figura3d) B.push({ t: 'imagen', ...p.figura3d });
    B.push({ t: 'tabla', clase: 'datos', cab: null, filas: filas(p.tipo, R).map(([a, b]) => [w(a), w(b)]) });
    h1('Notas');
    B.push({ t: 'lista', items: [
      'Las fuerzas son de servicio (sin factor de carga).',
      p.tipo === 'bandera' ? 'Revisa el asta como estructura de soporte (inciso 4.3.5.11) con la fuerza de la bandera y su propio arrastre.' : 'Para celosías tridimensionales el MDOC permite tratarlas como estructuras múltiples o pide túnel de viento o un experto.',
      `Cálculo hecho con la App de viento MDOC 2020, versión ${V.VERSION}.`,
    ] });
    return B;
  }

  function libro(p) {
    const hojas = [V.libros.hojaSitio(p, TITULO[p.tipo], [['qz', V.xlsx.num(p.res.qz, 2), 'Pa'], ['Altura de qz', V.xlsx.num(p.res.z, 3), 'm']])];
    const R = p.res, X = V.xlsx.num;
    const f = [['Concepto', 'Valor', 'Unidad', 'Referencia']];
    const add = (c, v, u, ref = '') => f.push([c, X(v, 5), u, ref]);
    add('Altura de qz', R.z, 'm'); add('Frz', R.Frz, '', 'Ec. 4.2.3 o 4.2.4'); add('VD', R.VD, 'km/h', 'Inciso 4.2'); add('qz', R.qz, 'Pa', 'Ec. 4.3.1');
    if (p.tipo === 'elemento') {
      add('Ancho b', R.b, 'm'); add('Longitud Le', R.Le, 'm'); add('Le/b', R.LeB, ''); add('Kre', R.Kre, '', 'Tabla A.4');
      add('Ángulo θm', R.thetaM, 'grados'); add('Ki', R.Ki, '', R.tipoKi);
      if (R.bVD !== undefined) add('b VD', R.bVD, 'm²/s');
      if (R.tipo === 'arrastre') { add('Ca', R.Ca, '', R.fuente); add('Fa', R.Fa / 1000, 'kN', 'Ec. 4.3.16'); add('Carga por metro', R.w, 'N/m'); }
      else { add('Fondo d', R.d, 'm'); add('CFx', R.CFx, '', R.fuente); add('CFy', R.CFy, '', R.fuente); add('Fx', R.Fx, 'N/m', 'Ec. 4.3.17.a'); add('Fy', R.Fy, 'N/m', 'Ec. 4.3.17.b'); add('Fx en el elemento', R.FxTotal / 1000, 'kN'); add('Fy en el elemento', R.FyTotal / 1000, 'kN'); }
    } else if (p.tipo === 'abierta') {
      add('Solidez φ', R.phi, ''); add('Solidez efectiva φe', R.phiE, ''); add('Ancho b', R.b, 'm'); add('Longitud Lec', R.Lec, 'm'); add('Ca,1', R.Ca1, '', '1.2 + 0.26 (1 - φe)');
      if (R.n > 1) { add('Número de estructuras', R.n, ''); add('σ = s/b', R.sigma, ''); add('Ke', R.Ke, '', R.theta === 0 ? 'Tabla 4.3.20' : 'Tabla 4.3.21'); }
      add('Ca del conjunto', R.Ca, '', 'Ec. 4.3.19'); add('Fuerza en la primera estructura', R.F1 / 1000, 'kN'); add('Fa', R.Fa / 1000, 'kN', 'Ec. 4.3.18');
    } else {
      add('Altura de la bandera hb', R.hb, 'm'); add('Largo Lf', R.Lf, 'm'); add('Altura total H', R.H, 'm'); add('Aref', R.Aref, 'm²', 'Figura 4.3.24');
      if (R.tipo === 'libre') { add('mf', R.mf, 'kg/m²'); add('Densidad del aire', R.rho, 'kg/m³'); }
      add('Cpn', R.Cpn, '', R.regla); add('Fb', R.Fb / 1000, 'kN', 'Ec. 4.3.37'); add('Altura de Fb', R.zF, 'm', 'H - hb/2'); add('Momento en la base', R.M, 'kN m');
    }
    hojas.push({ nombre: 'Fuerzas', filas: f, encabezados: [0] });
    const t = [['Concepto', 'Valor']];
    for (const [a, b] of filas(p.tipo, p.res)) t.push([a, b]);
    hojas.push({ nombre: 'Resumen', filas: t, encabezados: [0] });
    return V.xlsx.crear(hojas, { titulo: p.titulo });
  }

  const nombre = (ext, pre = '') => V.interfaz.nombreArchivo(`${pre}${$('el-titulo').value.trim() || 'Elemento'}`, ext);
  async function memoriaPdf() {
    const win = window.open('', '_blank');
    const pr = await proyecto();
    const html = V.memoria.html(construir(pr), `Memoria de cálculo - ${pr.titulo}`);
    if (win) { win.document.open(); win.document.write(html); win.document.close(); } else V.interfaz.descargar(nombre('html', 'Memoria '), html, 'text/html');
  }
  async function memoriaWord() {
    const pr = await proyecto();
    V.interfaz.descargar(nombre('docx', 'Memoria '), V.memoria.docx(construir(pr), `Memoria de cálculo - ${pr.titulo}`), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  }
  async function excel() {
    const pr = await proyecto();
    V.interfaz.descargar(nombre('xlsx', 'Tablas '), libro(pr), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }

  V.interfaz = V.interfaz || {};
  V.interfaz.iniciarElementos = function () {
    const sel = $('el-forma');
    const grupo = (titulo, pares) => { const g = document.createElement('optgroup'); g.label = titulo; for (const [k, t] of pares) { const o = document.createElement('option'); o.value = k; o.textContent = t; g.append(o); } sel.append(g); };
    grupo('Aristas agudas (Tabla A.2)', Object.entries(V.chimeneas.PRISMAS).map(([k, x]) => [k, x.texto]));
    grupo('Cilíndricos y esquinas redondeadas (Tabla A.1)', Object.entries(V.elementos.TABLA_A1).map(([k, x]) => [k, x.texto]));
    grupo('Prisma rectangular (Figuras A.1 y A.2)', [['rectangular', 'Rectangular, capturar el fondo d']]);
    grupo('Perfiles estructurales (Tabla A.3)', Object.entries(V.elementos.TABLA_A3).map(([k, x]) => [k, x.texto]));
    sel.value = 'cuadradaLado';
    for (const el of document.querySelectorAll('#form-el input, #form-el select')) { el.addEventListener('input', calcular); el.addEventListener('change', calcular); }
    $('el-pdf').addEventListener('click', memoriaPdf);
    $('el-word').addEventListener('click', memoriaWord);
    $('el-excel').addEventListener('click', excel);
    document.addEventListener('viento-actualizado', calcular);
    calcular();
  };
  V.interfaz.elementos = { construir, libro, dibujar, filas, ultimo: () => ultimo };
})(globalThis.Viento = globalThis.Viento || {});
