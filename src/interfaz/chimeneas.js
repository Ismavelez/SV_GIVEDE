// Pantallas de chimeneas y estructuras de soporte (etapa 6, bloque 4). Todo el cálculo lo hace Viento.chimeneas.

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const $ = (id) => document.getElementById(id);
  const fmt = (x, d = 2) => (Number.isFinite(x) ? x.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');
  const num = (id) => ($(id).value.trim() === '' ? NaN : Number($(id).value));
  let ultimo = null; // { res, din }

  function tabla(cab, filas, clases = []) {
    const t = document.createElement('table');
    const th = document.createElement('thead');
    const trh = document.createElement('tr');
    for (const c of cab) { const x = document.createElement('th'); x.textContent = c; trh.append(x); }
    th.append(trh);
    const tb = document.createElement('tbody');
    for (const f of filas) {
      const tr = document.createElement('tr');
      f.forEach((v, i) => { const td = document.createElement('td'); td.textContent = v; if (clases[i]) td.className = clases[i]; tr.append(td); });
      tb.append(tr);
    }
    t.append(th, tb);
    const env = document.createElement('div');
    env.className = 'desplazable';
    env.append(t);
    return env;
  }
  function caja(titulo, abierto, ...hijos) {
    const d = document.createElement('details');
    d.open = abierto;
    const s = document.createElement('summary');
    s.textContent = titulo;
    d.append(s, ...hijos);
    return d;
  }
  function nota(texto) { const p = document.createElement('p'); p.className = 'nota'; p.textContent = texto; return p; }
  const kN = (N) => N / 1000;

  function salida(res) {
    const g = res.geometria, d = res.dinamico;
    const out = [];
    // Fuerzas por tramo.
    const cab = ['Tramo (m)', 'Frz', 'VD (km/h)', 'qz (Pa)', 'Ca', 'pn (Pa)', 'F estática (kN)'];
    if (d) cab.push('Feq dinámica (kN)');
    if (d && !d.vortices.desprecia) cab.push('Fw vórtices (kN)');
    const filas = res.tramos.map((t) => {
      const f = [`${fmt(t.z0, 1)} a ${fmt(t.z1, 1)}`, fmt(t.Frz, 4), fmt(t.VD), fmt(t.qz), fmt(t.Ca, 3), fmt(t.pn), fmt(kN(t.F), 3)];
      if (d) f.push(fmt(kN(t.Feq), 3));
      if (d && !d.vortices.desprecia) f.push(fmt(kN(t.Fw), 3));
      return f;
    }).reverse();
    out.push(caja('Fuerzas por tramo (de arriba hacia abajo)', true,
      nota(`pn = Kre Ca qz (ec. 4.3.20) con Kre = ${fmt(res.Kre, 3)} (Tabla A.4, H/b = ${fmt(g.LeB, 2)}); qz en lo alto de cada tramo. b VD = ${fmt(res.bVD, 2)} m²/s con VD a la altura total (${fmt(res.VDH, 2)} m/s). F = pn · b · altura del tramo.${d ? ` Feq = F · FRR / (1 + 7 Iv) = F · ${fmt(d.amplif, 4)} (ec. 4.4.4.b).` : ''}`),
      tabla(cab, filas, ['', 'num', 'num', 'num', 'num', 'num', 'num', 'num', 'num'])));
    // Base.
    const b = res.base;
    const fb = [['Estática (ec. 4.3.20)', fmt(kN(b.V), 2), fmt(kN(b.M), 2)]];
    if (d) fb.push(['Dinámica en la dirección del viento (Feq)', fmt(kN(b.Veq), 2), fmt(kN(b.Meq), 2)]);
    if (d && !d.vortices.desprecia) fb.push(['Vórtices, transversal al viento (Fw)', fmt(kN(b.Vw), 2), fmt(kN(b.Mw), 2)]);
    out.push(caja('Cortante y momento en la base', true, tabla(['Caso', 'Cortante (kN)', 'Momento (kN·m)'], fb, ['', 'num', 'num'])));
    // Dinámico.
    if (d) {
      const fr = [
        ['Procedimiento', d.procedimiento],
        ['Altura de referencia zs', `${fmt(d.zs, 2)} m`],
        ['Velocidad media V\'D(zs)', `${fmt(d.Vm, 3)} m/s (ec. 4.4.1)`],
        ['Índice de turbulencia Iv(zs)', fmt(d.Iv, 4)],
        ['Escala de turbulencia L(zs)', `${fmt(d.L, 2)} m`],
        ['Factor de fondo B²', fmt(d.B2, 4)],
        ['Densidad espectral SL', fmt(d.SL, 4)],
      ];
      if (d.Ksc !== undefined) fr.push(['Factor de reducción de tamaño Ksc', fmt(d.Ksc, 4)]);
      fr.push(['Factor de resonancia R²', fmt(d.R2, 4)], ['Frecuencia de cruces v', `${fmt(d.v, 4)} Hz`], ['Factor pico kp', fmt(d.kp, 4)],
        ['FRR', fmt(d.FRR, 4)], ['FRR / (1 + 7 Iv)', fmt(d.amplif, 4)]);
      out.push(caja('Factor de respuesta de ráfaga', false, nota(`n1 = ${fmt(1 / d.T, 3)} Hz (T = ${fmt(d.T, 3)} s), ζ = ${fmt(d.zeta, 4)}, m = ${fmt(d.m, 0)} kg/m.`), tabla(['Concepto', 'Valor'], fr, ['', 'num'])));
      const w = d.vortices;
      const fv = [
        ['Número de Strouhal St', fmt(w.St, 2)],
        ['Velocidad crítica Vcrít = b n / St', `${fmt(w.Vcrit, 3)} m/s (ec. 4.4.45)`],
        ['Velocidad media en lo alto V\'D(H)', `${fmt(w.VmH, 3)} m/s`],
        ['¿Se desprecian? (V\'D(H) < 0.8 Vcrít)', w.desprecia ? `Sí: ${fmt(w.VmH, 2)} < ${fmt(0.8 * w.Vcrit, 2)} m/s` : `No: ${fmt(w.VmH, 2)} >= ${fmt(0.8 * w.Vcrit, 2)} m/s`],
      ];
      if (!w.desprecia) {
        fv.push(['Número de Reynolds Re', `${w.Re.toExponential(3)} (${w.tramo})`], ['Car, Ka,máx, aL (Tabla 4.4.5)', `${fmt(w.Car, 4)}, ${fmt(w.Kamax, 3)}, ${fmt(w.aL, 2)}`],
          ['Ka', fmt(w.Ka, 4)], ['σy', `${fmt(w.sigma * 1000, 2)} mm`], ['kp (ec. 4.4.55)', fmt(w.kp, 4)], ['YF,máx', `${fmt(w.YF * 1000, 2)} mm`],
          ['Fw en lo alto', `${fmt(w.FwH / 1000, 3)} kN/m (ec. 4.4.46)`], ['4 π ζ me / (ρ b²)', `${fmt(w.scruton, 3)} (ec. 4.4.56)`]);
      }
      out.push(caja('Vórtices periódicos (inciso 4.4.9)', !w.desprecia, tabla(['Concepto', 'Valor'], fv, ['', 'num'])));
    }
    // Presión radial.
    if (res.radial) {
      out.push(caja('Presión radial en la pared (como la pared de silos, inciso 4.3.5.9)', false,
        nota(`Cpe = Ks Cpc con he/b = ${fmt(res.radial.heb, 2)}; pe con qz en lo alto (${fmt(res.radial.qH)} Pa). Sirve para revisar la flexión del anillo en una sección de altura unitaria. β se mide desde la dirección de donde llega el viento.`),
        tabla(['β (grados)', 'Cpc', 'Ks', 'Cpe', 'pe (Pa)'], res.radial.angulos.map((a) => [String(a.beta), fmt(a.Cpc, 3), fmt(a.Ks, 3), fmt(a.Cpe, 3), fmt(a.pe)]), ['', 'num', 'num', 'num', 'num'])));
    }
    return out;
  }

  // ───────────── Dibujo: alzado con fuerzas y planta con presión radial ─────────────

  function flecha(ctx, x1, y, x2, color, grosor = 3) {
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = grosor;
    ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
    const s = Math.sign(x2 - x1) || 1;
    ctx.beginPath(); ctx.moveTo(x2, y); ctx.lineTo(x2 - s * 8, y - 4); ctx.lineTo(x2 - s * 8, y + 4); ctx.fill();
  }

  function dibujar(lienzo, res) {
    const W = lienzo.width, Hc = lienzo.height;
    const g = res.geometria, d = res.dinamico;
    const ctx = lienzo.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, Hc);
    // Alzado (izquierda).
    const base = Hc - 36, top = 96;
    const escZ = (base - top) / g.H;
    const anchoDib = Math.max(10, Math.min(g.b * escZ, 60));
    const xc = W * 0.36;
    const Y = (z) => base - z * escZ;
    ctx.strokeStyle = '#9aa3b2'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(xc - 140, base); ctx.lineTo(xc + 140, base); ctx.stroke();
    ctx.fillStyle = '#eef2f7'; ctx.fillRect(xc - anchoDib / 2, Y(g.H), anchoDib, g.H * escZ);
    ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 2; ctx.strokeRect(xc - anchoDib / 2, Y(g.H), anchoDib, g.H * escZ);
    const valor = (t) => (d ? t.peq : t.pn);
    const maxP = Math.max(...res.tramos.map(valor));
    const L = 150;
    ctx.font = '12px system-ui, sans-serif';
    for (const t of res.tramos) {
      const y = Y(t.zc);
      const largo = (valor(t) / maxP) * L;
      flecha(ctx, xc - anchoDib / 2 - 6 - largo, y, xc - anchoDib / 2 - 4, V.vista3d.colorPresion(valor(t), maxP));
      ctx.strokeStyle = '#d1d5db'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(xc - anchoDib / 2, Y(t.z1)); ctx.lineTo(xc + anchoDib / 2, Y(t.z1)); ctx.stroke();
    }
    const tTop = res.tramos[res.tramos.length - 1], tBot = res.tramos[0];
    ctx.fillStyle = '#111827'; ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(valor(tTop))} Pa`, xc - anchoDib / 2 - 12 - L, Y(tTop.zc) + 4);
    ctx.fillText(`${Math.round(valor(tBot))} Pa`, xc - anchoDib / 2 - 12 - (valor(tBot) / maxP) * L, Y(tBot.zc) + 4);
    // Vórtices: flechas punteadas a la derecha.
    if (d && !d.vortices.desprecia) {
      const maxW = Math.max(...res.tramos.map((t) => t.Fw / (t.z1 - t.z0)));
      ctx.setLineDash([5, 4]);
      for (const t of res.tramos) {
        const wv = t.Fw / (t.z1 - t.z0);
        if (wv <= 0) continue;
        flecha(ctx, xc + anchoDib / 2 + 4, Y(t.zc), xc + anchoDib / 2 + 6 + (wv / maxW) * 110, '#6b21a8', 2);
      }
      ctx.setLineDash([]);
      ctx.fillStyle = '#6b21a8'; ctx.textAlign = 'left';
      ctx.fillText(`Fw, transversal al viento (fuera del plano): ${fmt(d.vortices.FwH / 1000, 2)} kN/m arriba`, xc + anchoDib / 2 + 10, Y(g.H) - 10);
    }
    ctx.fillStyle = '#111827'; ctx.textAlign = 'center'; ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(d ? 'Alzado: presión equivalente peq por tramo' : 'Alzado: presión neta pn por tramo', xc - 80, 68);
    ctx.textAlign = 'left'; ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`H = ${fmt(g.H, 1)} m`, xc + anchoDib / 2 + 10, base - 8);
    // Viento.
    flecha(ctx, 20, base - 60, 70, '#111827', 2);
    ctx.fillStyle = '#111827'; ctx.fillText('viento', 20, base - 40);
    // Planta (derecha).
    const cx = W * 0.8, cy = Hc * 0.55;
    const R = Math.min(W * 0.07, Hc * 0.15);
    ctx.textAlign = 'center'; ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(res.radial ? 'Planta: presión radial (lo alto)' : 'Planta: sección', cx, 68);
    if (res.radial) {
      const maxAbs = Math.max(...res.radial.angulos.map((a) => Math.abs(a.pe)));
      const esc = (R * 0.9) / maxAbs;
      ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.stroke();
      for (let b = 0; b < 360; b += 15) {
        const a = res.radial.angulos.find((x) => x.beta === (b <= 180 ? b : 360 - b));
        const ang = Math.PI - (b * Math.PI) / 180;
        const ux = Math.cos(ang), uy = -Math.sin(ang);
        const l = Math.abs(a.pe) * esc;
        ctx.strokeStyle = V.vista3d.colorPresion(a.pe, maxAbs); ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(cx + R * ux, cy + R * uy); ctx.lineTo(cx + (R + l) * ux, cy + (R + l) * uy); ctx.stroke();
      }
      ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = '#111827';
      const a0 = res.radial.angulos[0], a90 = res.radial.angulos[6];
      ctx.textAlign = 'right';
      ctx.fillText(`β = 0°: ${Math.round(a0.pe)} Pa`, cx - R - Math.abs(a0.pe) * esc - 8, cy + 4);
      ctx.textAlign = 'center';
      ctx.fillText(`β = 90°: ${Math.round(a90.pe)} Pa`, cx, cy - R - Math.abs(a90.pe) * esc - 10);
      ctx.fillText('β se mide desde la dirección del viento', cx, cy + R + 0.9 * R + 26);
    } else {
      ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 2;
      ctx.strokeRect(cx - R, cy - R, 2 * R, 2 * R);
      ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = '#111827';
      ctx.fillText(g.textoForma, cx, cy + R + 22);
      ctx.fillText(`Ca = ${fmt(res.tramos[0].Ca, 2)}`, cx, cy + 4);
    }
    // Títulos.
    ctx.textAlign = 'left'; ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = '#111827';
    ctx.fillText(`Chimenea ${g.textoForma.toLowerCase()}: H = ${fmt(g.H)} m, b = ${fmt(g.b)} m. Viento de izquierda a derecha.`, 16, 24);
    ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = '#4b5563';
    const b = res.base;
    ctx.fillText(d ? `Base: Veq = ${fmt(kN(b.Veq))} kN, Meq = ${fmt(kN(b.Meq))} kN·m${d.vortices.desprecia ? '; vórtices despreciables' : `; vórtices: Vw = ${fmt(kN(b.Vw))} kN, Mw = ${fmt(kN(b.Mw))} kN·m`}.` : `Base (solo estático): V = ${fmt(kN(b.V))} kN, M = ${fmt(kN(b.M))} kN·m.`, 16, 42);
  }

  // ───────────── Cálculo ─────────────

  function leer() {
    const forma = $('ch-forma').value;
    const circular = forma === 'circular';
    $('ch-bloque-sup').hidden = !circular;
    $('ch-bloque-acc').hidden = !circular;
    const conDin = $('ch-din').value === 'si';
    for (const el of document.querySelectorAll('#form-ch .ch-dyn')) el.hidden = !conDin;
    const mat = $('ch-material').value;
    $('ch-bloque-zeta').hidden = !conDin || mat !== 'capturar';
    const zeta = mat === 'capturar' ? num('ch-zeta') : V.chimeneas.AMORTIGUAMIENTO[mat].zeta;
    const g = { H: num('ch-H'), b: num('ch-b'), forma, dz: num('ch-dz'), accesorios: circular && $('ch-acc').value === 'si', hr: circular ? V.chimeneas.RUGOSIDAD[$('ch-sup').value].hr : undefined };
    const din = conDin ? { n1: num('ch-n1'), zeta, m: num('ch-m'), lambda: Number($('ch-lambda').value) } : null;
    return { g, din, textoMaterial: conDin ? (mat === 'capturar' ? 'Capturado' : V.chimeneas.AMORTIGUAMIENTO[mat].texto) : '', textoSup: circular ? V.chimeneas.RUGOSIDAD[$('ch-sup').value].texto : '' };
  }

  function calcular() {
    for (const id of ['ch-salida', 'ch-avisos']) $(id).replaceChildren();
    for (const id of ['ch-resumen', 'ch-geo']) $(id).textContent = '';
    $('ch-error').hidden = true;
    ultimo = null;
    try {
      const entrada = leer();
      const v = V.interfaz.ultimoViento;
      if (!v) throw new EntradaInvalida('sitio', 'primero completa sin errores los datos de la pantalla Sitio.');
      const viento = { VR: v.entradas.VR, FT: v.entradas.FT, G: v.resultado.G, categoria: v.entradas.categoria };
      const res = V.chimeneas.calcular(entrada.g, viento, entrada.din);
      ultimo = { res, ...entrada };
      const g = res.geometria, d = res.dinamico;
      $('ch-geo').textContent = `H/b = ${fmt(g.LeB, 2)}: Kre = ${fmt(res.Kre, 3)}. VD en lo alto = ${fmt(res.VDH, 2)} m/s; b VD = ${fmt(res.bVD, 2)} m²/s. ${res.tramos.length} tramos de ${fmt(g.dz, 2)} m.${d ? ` FRR = ${fmt(d.FRR, 3)} (${d.procedimiento}).` : ''}`;
      for (const a of res.avisos) { const li = document.createElement('li'); li.textContent = a; $('ch-avisos').append(li); }
      const b = res.base;
      $('ch-resumen').textContent = d
        ? `En la base: cortante ${fmt(kN(b.Veq))} kN y momento ${fmt(kN(b.Meq))} kN·m en la dirección del viento${d.vortices.desprecia ? '; los vórtices se desprecian.' : `; por vórtices, ${fmt(kN(b.Vw))} kN y ${fmt(kN(b.Mw))} kN·m transversales.`}`
        : `En la base (solo estático): cortante ${fmt(kN(b.V))} kN y momento ${fmt(kN(b.M))} kN·m.`;
      $('ch-salida').append(...salida(res));
    } catch (err) {
      if (!(err instanceof EntradaInvalida)) throw err;
      $('ch-error').textContent = `Revisa los datos. ${err.message}`;
      $('ch-error').hidden = false;
    }
    $('ch-pres-aviso').hidden = !!ultimo;
    for (const id of ['ch-pdf', 'ch-word', 'ch-excel', 'ch-s2k']) $(id).disabled = !ultimo;
    if (ultimo) dibujar($('ch-lienzo'), ultimo.res);
    else { const c = $('ch-lienzo').getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, $('ch-lienzo').width, $('ch-lienzo').height); }
    V.escenas3d.mostrar($('ch-3d'), ultimo ? V.escenas3d.chimenea(ultimo.res) : null);
  }

  // ───────────── Memoria, Excel y SAP2000 ─────────────

  async function proyecto() {
    const v = V.interfaz.ultimoViento;
    const c = document.createElement('canvas');
    c.width = 1000; c.height = 480;
    dibujar(c, ultimo.res);
    return {
      titulo: $('ch-titulo').value.trim() || 'Chimenea',
      responsable: $('ch-responsable').value.trim(),
      fecha: new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }),
      sitio: v.sitio, entradas: v.entradas, resultado: v.resultado, res: ultimo.res, textoMaterial: ultimo.textoMaterial, textoSup: ultimo.textoSup,
      figura: { titulo: 'Figura: presión por tramo en el alzado y presión radial en planta.', png: V.vista3d.png(c), ancho: c.width, alto: c.height },
      figura3d: V.escenas3d.figura(V.escenas3d.chimenea(ultimo.res), 'Figura: vista 3D con la presión sobre cada superficie (azul: empuje; naranja: succión).'), imagenSitio: await V.interfaz.figuraMapa(),
    };
  }

  // Texto para Word: sin símbolos Unicode que se ven mal (preferencia del autor).
  const w = (t) => String(t).replace(/²/g, '^{2}').replace(/γ/g, 'gamma').replace(/ ?°/g, ' grados').replace(/·/g, ' ').replace(/β/g, 'beta').replace(/ζ/g, 'zeta').replace(/σ/g, 'sigma').replace(/ρ/g, 'rho').replace(/π/g, 'pi').replace(/φ/g, 'phi').replace(/λ/g, 'lambda');

  function construir(p) {
    const B = [];
    let n1 = 0;
    const h1 = (t) => B.push({ t: 'h1', texto: `${++n1}. ${t}` });
    const R = p.res, g = R.geometria, d = R.dinamico;
    const tTop = R.tramos[R.tramos.length - 1];
    B.push({ t: 'titulo', texto: 'Memoria de cálculo de cargas por viento' });
    B.push({ t: 'subtitulo', texto: p.titulo });
    B.push({ t: 'tabla', clase: 'datos', cab: null, filas: [
      ['Norma', V.NORMA],
      ['Estructura', 'Chimenea o estructura de soporte (inciso 4.3.5.11 y análisis dinámico del inciso 4.4)'],
      ['Responsable', p.responsable || ''], ['Fecha', p.fecha || ''],
      ['Programa', `App de viento MDOC 2020, versión ${V.VERSION} (desarrollo: ISHERVEL)`],
    ] });
    V.memoria.sitioYVelocidad(B, h1, { ...p, alturaRef: `Las presiones se calculan por tramos, con q_{z} en lo alto de cada tramo; aquí se muestra el cálculo en lo alto de la chimenea (z = H = ${fmt(g.H, 3)} m).`,
      entradas: { ...p.entradas, he: g.H, H: g.H }, resultado: { ...p.resultado, href: g.H, Frz: tTop.Frz, VD: tTop.VD, qz: tTop.qz } }, tTop.qz);
    h1('Geometría');
    const fg = [
      ['Altura total H', `${fmt(g.H, 3)} m`],
      ['Diámetro o ancho promedio b', `${fmt(g.b, 3)} m; H/b = ${fmt(g.LeB, 2)}`],
      ['Sección', g.textoForma],
    ];
    if (g.forma === 'circular') fg.push(['Superficie', g.accesorios ? 'con accesorios de más del 1% del diámetro (C_{a} = 1.2)' : `${p.textoSup}, h_{r} = ${g.hr} m`]);
    fg.push(['Altura de cada tramo', `${fmt(g.dz, 2)} m (${R.tramos.length} tramos)`]);
    B.push({ t: 'tabla', clase: 'datos', cab: null, filas: fg });
    if (R.avisos.length) B.push({ t: 'lista', titulo: 'Avisos:', items: R.avisos.map(w) });
    B.push({ t: 'imagen', ...p.figura });
      if (p.figura3d) B.push({ t: 'imagen', ...p.figura3d });
    h1('Presión neta estática');
    B.push({ t: 'p', texto: `Inciso 4.3.5.11, ecuación 4.3.20: p_{n} = K_{re} C_{a} q_{z}. K_{re} = ${fmt(R.Kre, 3)} (Tabla A.4 con L_{e}/b = H/b = ${fmt(g.LeB, 2)}). Para la Tabla 4.3.22 se usa b V_{D} = ${fmt(g.b, 3)} x ${fmt(R.VDH, 3)} = ${fmt(R.bVD, 2)} m^{2}/s, con V_{D} a la altura total en m/s. ${w(R.tramos[0].fuenteCa)}.${g.forma === 'circular' && !g.accesorios && R.bVD > 10 ? ' C_{a} = 1.0 + 0.033 log_{10}(V_{D} h_{r}) - 0.025 [log_{10}(V_{D} h_{r})]^{2}, no menor que 0.6, con V_{D} en m/s en lo alto de cada tramo.' : ''} La fuerza de cada tramo es F = p_{n} b (altura del tramo).` });
    const cab = ['Tramo (m)', 'q_{z} (Pa)', 'C_{a}', 'p_{n} (Pa)', 'F (kN)'];
    if (d) cab.push('F_{eq} (kN)');
    if (d && !d.vortices.desprecia) cab.push('F_{w} (kN)');
    B.push({ t: 'tabla', cab, numericas: cab.length - 1, filas: R.tramos.map((t) => {
      const f = [`${fmt(t.z0, 1)} a ${fmt(t.z1, 1)}`, fmt(t.qz), fmt(t.Ca, 3), fmt(t.pn), fmt(kN(t.F), 3)];
      if (d) f.push(fmt(kN(t.Feq), 3));
      if (d && !d.vortices.desprecia) f.push(fmt(kN(t.Fw), 3));
      return f;
    }).reverse() });
    if (d) {
      h1('Análisis dinámico en la dirección del viento');
      B.push({ t: 'p', texto: `Las chimeneas son estructuras Tipo 2 y Tipo 3 (inciso 4.1.4). Fuerza estática equivalente, ecuación 4.4.4.b: F_{eq} = p_{n} / (1 + 7 I_{v}(z_{s})) F_{RR} A_{exp}. Procedimiento ${d.procedimiento}. Datos: n_{1} = ${fmt(1 / d.T, 3)} Hz, zeta = ${fmt(d.zeta, 4)} (${w(p.textoMaterial)}), m = ${fmt(d.m, 0)} kg/m.` });
      const fr = [['z_{s}', `${fmt(d.zs, 2)} m`], ['V\'_{D}(z_{s})', `${fmt(d.Vm, 3)} m/s`], ['I_{v}(z_{s})', fmt(d.Iv, 4)], ['L(z_{s})', `${fmt(d.L, 2)} m`], ['B^{2}', fmt(d.B2, 4)], ['S_{L}', fmt(d.SL, 4)]];
      if (d.Ksc !== undefined) fr.push(['K_{sc} (ec. 4.4.19)', fmt(d.Ksc, 4)]);
      fr.push(['R^{2}', fmt(d.R2, 4)], ['v', `${fmt(d.v, 4)} Hz`], ['k_{p}', fmt(d.kp, 4)], ['F_{RR}', fmt(d.FRR, 4)], ['F_{RR} / (1 + 7 I_{v})', fmt(d.amplif, 4)]);
      B.push({ t: 'tabla', clase: 'datos', cab: null, filas: fr });
      h1('Vórtices periódicos');
      const vv = d.vortices;
      B.push({ t: 'p', texto: `Inciso 4.4.9: V_{crit} = b n_{1,y} / St = ${fmt(g.b, 3)} x ${fmt(d.nY, 3)} / ${fmt(vv.St, 2)} = ${fmt(vv.Vcrit, 3)} m/s. V'_{D}(H) = ${fmt(vv.VmH, 3)} m/s ${vv.desprecia ? `es menor que 0.8 V_{crit} = ${fmt(0.8 * vv.Vcrit, 3)} m/s: los vórtices se desprecian (ecuación 4.4.44).` : `no es menor que 0.8 V_{crit} = ${fmt(0.8 * vv.Vcrit, 3)} m/s: se calculan las fuerzas transversales.`}` });
      if (!vv.desprecia) {
        B.push({ t: 'tabla', clase: 'datos', cab: null, filas: [
          ['Re = b V_{crit} / 15x10^{-6}', `${vv.Re.toExponential(3)} (${vv.tramo})`],
          ['C_{ar}, K_{a,max}, a_{L} (Tabla 4.4.5)', `${fmt(vv.Car, 4)}, ${fmt(vv.Kamax, 3)}, ${fmt(vv.aL, 2)}`],
          ['K_{a} (ec. 4.4.53)', fmt(vv.Ka, 4)], ['sigma_{y} (ec. 4.4.48)', `${fmt(vv.sigma * 1000, 2)} mm`], ['k_{p} (ec. 4.4.55)', fmt(vv.kp, 4)],
          ['Y_{F,max} (ec. 4.4.47)', `${fmt(vv.YF * 1000, 2)} mm`], ['F_{w}(H) (ec. 4.4.46)', `${fmt(vv.FwH / 1000, 3)} kN/m, con phi = (z/H)^{${fmt(d.lambda, 1)}}`],
          ['4 pi zeta m_{e} / (rho b^{2}) (ec. 4.4.56)', fmt(vv.scruton, 3)],
        ] });
      }
    }
    h1('Cortante y momento en la base');
    const b = R.base;
    const fb = [['Estática (ec. 4.3.20)', fmt(kN(b.V), 2), fmt(kN(b.M), 2)]];
    if (d) fb.push(['Dinámica en la dirección del viento', fmt(kN(b.Veq), 2), fmt(kN(b.Meq), 2)]);
    if (d && !d.vortices.desprecia) fb.push(['Vórtices, transversal al viento', fmt(kN(b.Vw), 2), fmt(kN(b.Mw), 2)]);
    B.push({ t: 'tabla', cab: ['Caso', 'Cortante (kN)', 'Momento (kN m)'], numericas: 2, filas: fb });
    if (R.radial) {
      h1('Presión radial en la pared');
      B.push({ t: 'p', texto: `Inciso 4.3.5.11: la distribución radial se toma de la pared de silos (inciso 4.3.5.9), C_{pe} = K_{s} C_{pc} con h_{e}/b = ${fmt(R.radial.heb, 2)}, y q_{z} en lo alto = ${fmt(R.radial.qH)} Pa.` });
      B.push({ t: 'tabla', cab: ['beta (grados)', 'C_{pc}', 'K_{s}', 'C_{pe}', 'p_{e} (Pa)'], numericas: 4, filas: R.radial.angulos.map((a) => [String(a.beta), fmt(a.Cpc, 3), fmt(a.Ks, 3), fmt(a.Cpe, 3), fmt(a.pe)]) });
    }
    h1('Notas');
    B.push({ t: 'lista', items: [
      'Las fuerzas son de servicio (sin factor de carga). El viento puede llegar de cualquier dirección.',
      'La fuerza de los accesorios (escaleras, tuberías) se calcula aparte con su área proyectada (Tabla 4.3.22, nota 7).',
      'Las fuerzas de los vórtices actúan en dirección transversal al viento y no se combinan con su valor máximo al mismo tiempo que las de la dirección del viento sin el criterio del diseñador.',
      'Las recomendaciones particulares de chimeneas están en el Capítulo C.2.7 del Manual de Diseño de Obras Civiles.',
      `Cálculo hecho con la App de viento MDOC 2020, versión ${V.VERSION}.`,
    ] });
    return B;
  }

  function libro(p) {
    const R = p.res, g = R.geometria, d = R.dinamico;
    const X = V.xlsx.num;
    const hojas = [V.libros.hojaSitio(p, 'Chimenea o estructura de soporte', [['Altura H', X(g.H, 3), 'm'], ['Diámetro b', X(g.b, 3), 'm'], ['Kre', X(R.Kre, 4), '', 'Tabla A.4'], ['b VD', X(R.bVD, 3), 'm²/s', 'Tabla 4.3.22']])];
    const cab = ['z inferior (m)', 'z superior (m)', 'Frz', 'VD (km/h)', 'qz (Pa)', 'Ca', 'pn (Pa)', 'Área (m²)', 'F (kN)'];
    if (d) cab.push('Feq (kN)');
    if (d && !d.vortices.desprecia) cab.push('Fw (kN)');
    const ft = [cab];
    for (const t of R.tramos) {
      const f = [X(t.z0, 3), X(t.z1, 3), X(t.Frz, 4), X(t.VD, 2), X(t.qz, 2), X(t.Ca, 4), X(t.pn, 2), X(t.A, 3), X(kN(t.F), 4)];
      if (d) f.push(X(kN(t.Feq), 4));
      if (d && !d.vortices.desprecia) f.push(X(kN(t.Fw), 4));
      ft.push(f);
    }
    hojas.push({ nombre: 'Fuerzas por tramo', filas: ft, encabezados: [0], congelar: 1 });
    const dn = [['Concepto', 'Valor', 'Unidad']];
    const b = R.base;
    dn.push(['Cortante estático en la base', X(kN(b.V), 3), 'kN'], ['Momento estático en la base', X(kN(b.M), 3), 'kN m']);
    if (d) {
      dn.push(['Procedimiento', d.procedimiento, ''], ['n1', X(1 / d.T, 4), 'Hz'], ['zeta', X(d.zeta, 4), ''], ['m', X(d.m, 1), 'kg/m'], ['zs', X(d.zs, 3), 'm'], ['Iv(zs)', X(d.Iv, 5), ''],
        ['B2', X(d.B2, 5), ''], ['R2', X(d.R2, 5), ''], ['kp', X(d.kp, 4), ''], ['FRR', X(d.FRR, 4), ''], ['FRR/(1+7Iv)', X(d.amplif, 4), ''],
        ['Cortante dinámico en la base', X(kN(b.Veq), 3), 'kN'], ['Momento dinámico en la base', X(kN(b.Meq), 3), 'kN m'],
        ['Vcrít', X(d.vortices.Vcrit, 3), 'm/s'], ['V\'D(H)', X(d.vortices.VmH, 3), 'm/s'], ['Vórtices', d.vortices.desprecia ? 'Se desprecian' : 'Se consideran', '']);
      if (!d.vortices.desprecia) dn.push(['YF,máx', X(d.vortices.YF * 1000, 2), 'mm'], ['Cortante por vórtices', X(kN(b.Vw), 3), 'kN'], ['Momento por vórtices', X(kN(b.Mw), 3), 'kN m']);
    }
    hojas.push({ nombre: 'Dinámico y base', filas: dn, encabezados: [0] });
    if (R.radial) {
      const fr = [['β (grados)', 'Cpc', 'Ks', 'Cpe', 'pe (Pa)']];
      for (const a of R.radial.angulos) fr.push([a.beta, X(a.Cpc, 4), X(a.Ks, 4), X(a.Cpe, 4), X(a.pe, 2)]);
      hojas.push({ nombre: 'Presión radial', filas: fr, encabezados: [0], congelar: 1 });
    }
    return V.xlsx.crear(hojas, { titulo: p.titulo });
  }

  const nombre = (ext, pre = '') => V.interfaz.nombreArchivo(`${pre}${$('ch-titulo').value.trim() || 'Chimenea'}`, ext);

  async function memoriaPdf() {
    const win = window.open('', '_blank');
    const pr = await proyecto();
    const html = V.memoria.html(construir(pr), `Memoria de cálculo - ${pr.titulo}`);
    if (win) { win.document.open(); win.document.write(html); win.document.close(); }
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
  function s2k() {
    const esp = num('ch-esp');
    const n = nombre('s2k');
    const mod = V.chimeneas.modelo(ultimo.res, { espesor: Number.isFinite(esp) && esp > 0 ? esp / 1000 : undefined });
    V.interfaz.descargar(n, V.sap2000.s2k(mod, { archivo: n }), 'text/plain');
  }

  V.interfaz = V.interfaz || {};
  V.interfaz.iniciarChimeneas = function () {
    for (const el of document.querySelectorAll('#form-ch input, #form-ch select')) {
      el.addEventListener('input', calcular);
      el.addEventListener('change', calcular);
    }
    $('ch-pdf').addEventListener('click', memoriaPdf);
    $('ch-word').addEventListener('click', memoriaWord);
    $('ch-excel').addEventListener('click', excel);
    $('ch-s2k').addEventListener('click', s2k);
    document.addEventListener('viento-actualizado', calcular);
    calcular();
  };
  V.interfaz.chimeneas = { construir, libro, dibujar, ultimo: () => ultimo };
})(globalThis.Viento = globalThis.Viento || {});
