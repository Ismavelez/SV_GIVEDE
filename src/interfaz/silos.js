// Pantallas de silos y tanques cilíndricos (etapa 6, bloque 4). Todo el cálculo lo hace Viento.silos.

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const $ = (id) => document.getElementById(id);
  const fmt = (x, d = 2) => (Number.isFinite(x) ? x.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');
  const num = (id) => ($(id).value.trim() === '' ? NaN : Number($(id).value));
  let ultimo = null; // { res }

  const nombreEst = (g) => (g.elevacion > 0 ? 'Silo o tanque elevado' : 'Silo o tanque desplantado') + (g.techo === 'abierto' ? ', sin techo' : '');

  function tabla(cab, filas, clases = []) {
    const t = document.createElement('table');
    const th = document.createElement('thead');
    const trh = document.createElement('tr');
    for (const c of cab) { const x = document.createElement('th'); x.textContent = c; trh.append(x); }
    th.append(trh);
    const tb = document.createElement('tbody');
    for (const f of filas) {
      const tr = document.createElement('tr');
      f.forEach((v, i) => { const td = document.createElement('td'); td.textContent = v; if (clases[i]) td.className = typeof clases[i] === 'function' ? clases[i](v) : clases[i]; tr.append(td); });
      tb.append(tr);
    }
    t.append(th, tb);
    const env = document.createElement('div');
    env.className = 'desplazable';
    env.append(t);
    return env;
  }

  const signo = (v) => `num ${Number(String(v).replace(/\./g, '').replace(',', '.')) >= 0 ? 'empuje' : 'succion'}`;

  function caja(titulo, abierto, ...hijos) {
    const d = document.createElement('details');
    d.open = abierto;
    const s = document.createElement('summary');
    s.textContent = titulo;
    d.append(s, ...hijos);
    return d;
  }
  function nota(texto) { const p = document.createElement('p'); p.className = 'nota'; p.textContent = texto; return p; }

  function salida(res) {
    const g = res.geometria;
    const out = [];
    // Paredes.
    out.push(caja('Paredes: Cpe según el ángulo β (ec. 4.3.13)', true,
      nota(`Cpe = Ks · Cpc, con he/b = ${fmt(g.heb, 3)}. KA = 1 y KL = 1 en las paredes. pe con qz en lo alto del muro (z = ${fmt(res.paredZ)} m): ${fmt(res.qParedTope)} Pa; qz varía con la altura z (abajo de 10 m es constante). β se mide desde la dirección de donde llega el viento.`),
      tabla(['β (grados)', 'Cpc', 'Ks', 'Cpe', 'pe en lo alto (Pa)', 'pe - pi (Pa)'],
        res.pared.map((a) => [String(a.beta), fmt(a.Cpc, 3), fmt(a.Ks, 3), fmt(a.Cpe, 3), fmt(a.pe), res.pi.map((p) => fmt(a.pe - p)).join(' / ')]),
        ['', 'num', 'num', 'num', signo, 'num'])));
    if (res.qPared.length > 1) {
      out[0].append(nota(`qz en la pared: ${res.qPared.map((q) => `${fmt(q.qz)} Pa a ${fmt(q.z)} m`).join('; ')}.`));
    }
    // Techo.
    if (res.techo) {
      const t = res.techo;
      out.push(caja('Techo: zonas A y B (Tabla 4.3.19)', true,
        nota(`${t.fuente}. KA = ${fmt(t.KA, 3)} con un área de ${fmt(t.areaKA, 2)} m². qz a la altura de referencia h = ${fmt(g.href)} m: ${fmt(res.qh)} Pa.`),
        tabla(['Zona', 'Dónde', 'Cpe', 'pe = Cpe KA qz (Pa)', 'pe - pi (Pa)'],
          t.zonas.map((z) => [z.zona, z.donde, fmt(z.Cpe, 2), fmt(z.pe), res.pi.map((p) => fmt(z.pe - p)).join(' / ')]),
          ['', '', 'num', signo, 'num'])));
      out.push(caja('Techo: recubrimientos con KL (Tabla 4.3.6, Figura 4.3.18(b))', false,
        nota(`KL en la franja del borde de barlovento de ancho a = 0.1b = ${fmt(t.a, 3)} m (45° a cada lado de la dirección del viento)${g.gamma > 15 ? ' y, con γ > 15°, junto a la punta del cono' : ''}. KA = 1 en recubrimientos (lado conservador); KL Cpe no menor que -3.0.`),
        tabla(['Dónde', 'Cpe', 'KL', 'KL Cpe', 'pe (Pa)', 'pe - pi (Pa)'],
          t.locales.map((l) => [l.donde, fmt(l.Cpe, 2), fmt(l.KL, 1), fmt(l.KLCpe, 2), fmt(l.pe), res.pi.map((p) => fmt(l.pe - p)).join(' / ')]),
          ['', 'num', 'num', 'num', signo, 'num'])));
    }
    // Fondo.
    if (res.fondo) {
      out.push(caja('Superficie inferior del tanque elevado', true,
        nota(`${res.fondo.nota}. qz a la altura h. Positiva empuja el fondo hacia arriba.`),
        tabla(['Caso', 'Cpe', 'pe (Pa)'], res.fondo.Cpe.map((c, i) => [i === 0 ? 'Empuje hacia arriba' : 'Succión hacia abajo', fmt(c, 3), fmt(res.fondo.pe[i])]), ['', 'num', signo])));
    }
    // Presión interior y arrastre.
    out.push(caja('Presión interior y fuerza de arrastre global', true,
      nota(`${res.fuenteCpi}: Cpi = ${res.cpi.map((c) => fmt(c, 3)).join(' o ')}; pi = Cpi qz(h) = ${res.pi.map((p) => fmt(p)).join(' o ')} Pa.`),
      nota(`${res.arrastre.ecuacion} = 0.63 × ${fmt(g.b)} × ${fmt(g.he)} × ${fmt(res.qh)} = ${fmt(res.arrastre.kN, 3)} kN, aplicada a media altura del muro (z = ${fmt(res.arrastre.z)} m); momento en la base: ${fmt(res.arrastre.M, 2)} kN·m.`)));
    return out;
  }

  // ───────────── Dibujo: planta con Cpe(β) y alzado con zonas ─────────────

  function dibujar(lienzo, res) {
    const W = lienzo.width, Hc = lienzo.height;
    const g = res.geometria;
    const ctx = lienzo.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, Hc);
    const maxAbs = Math.max(1, ...res.pared.map((a) => Math.abs(a.pe)), ...(res.techo ? res.techo.zonas.map((z) => Math.abs(z.pe)) : []));
    // Planta (izquierda).
    const R = Math.min(W * 0.1, Hc * 0.2), cx = W * 0.25, cy = 92 + 1.6 * R;
    const esc = (R * 0.6) / maxAbs; // la flecha más larga mide 0.6 R
    ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.stroke();
    const todos = [];
    for (let b = 0; b < 360; b += 15) {
      const bb = b <= 180 ? b : 360 - b;
      const a = res.pared.find((x) => x.beta === bb);
      todos.push({ b, pe: a.pe });
    }
    for (const { b, pe } of todos) {
      const ang = Math.PI - (b * Math.PI) / 180; // β = 0 en el lado izquierdo (barlovento)
      const ux = Math.cos(ang), uy = -Math.sin(ang);
      const x1 = cx + R * ux, y1 = cy + R * uy;
      const L = Math.abs(pe) * esc;
      const x2 = cx + (R + (pe >= 0 ? L : L) * 1) * ux, y2 = cy + (R + L) * uy;
      ctx.strokeStyle = V.vista3d.colorPresion(pe, maxAbs); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      // Punta: hacia la pared si empuja, hacia afuera si succiona.
      const [px, py, sx] = pe >= 0 ? [x1, y1, 1] : [x2, y2, -1];
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + sx * (8 * ux - 4 * uy), py + sx * (8 * uy + 4 * ux));
      ctx.lineTo(px + sx * (8 * ux + 4 * uy), py + sx * (8 * uy - 4 * ux));
      ctx.fill();
    }
    ctx.fillStyle = '#111827'; ctx.font = '13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Planta: presión en la pared (lo alto del muro)', cx, 72);
    ctx.font = '12px system-ui, sans-serif';
    for (const b of [0, 90, 180]) {
      const a = res.pared.find((x) => x.beta === b);
      const txt = `β = ${b}°: ${Math.round(a.pe)} Pa`;
      if (b === 0) { ctx.textAlign = 'left'; ctx.fillText(txt, Math.max(6, cx - R - Math.abs(a.pe) * esc - 10 - ctx.measureText(txt).width) , cy - 12); }
      if (b === 180) { ctx.textAlign = 'left'; ctx.fillText(txt, cx + R + Math.abs(a.pe) * esc + 8, cy - 12); }
      if (b === 90) { ctx.textAlign = 'left'; ctx.fillText(txt, cx + 12, cy - R - Math.abs(a.pe) * esc + 12); }
    }
    ctx.font = '13px system-ui, sans-serif';
    // Flecha del viento (esquina izquierda).
    ctx.strokeStyle = '#111827'; ctx.fillStyle = '#111827'; ctx.lineWidth = 2;
    const fy = cy, fx = 20;
    ctx.beginPath(); ctx.moveTo(fx, fy + 40); ctx.lineTo(fx + 50, fy + 40); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(fx + 56, fy + 40); ctx.lineTo(fx + 46, fy + 35); ctx.lineTo(fx + 46, fy + 45); ctx.fill();
    ctx.textAlign = 'left'; ctx.fillText('viento', fx, fy + 60);
    // Alzado (derecha).
    const x0 = W * 0.55, x1 = W * 0.95, base = Hc - 40, top = 112;
    const escA = Math.min((x1 - x0) / g.b, (base - top) / g.H);
    const X = (x) => x0 + ((x1 - x0) - g.b * escA) / 2 + x * escA, Y = (z) => base - z * escA;
    ctx.strokeStyle = '#9aa3b2'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(X(0) - 30, Y(0)); ctx.lineTo(X(g.b) + 30, Y(0)); ctx.stroke();
    if (g.elevacion > 0) {
      ctx.strokeStyle = '#6b7280'; ctx.lineWidth = 3;
      ctx.beginPath();
      for (const xp of [0.08 * g.b, 0.92 * g.b]) { ctx.moveTo(X(xp), Y(0)); ctx.lineTo(X(xp), Y(g.elevacion)); }
      ctx.stroke();
    }
    const z0 = g.elevacion, z1 = g.elevacion + g.he;
    ctx.fillStyle = '#eef2f7';
    ctx.fillRect(X(0), Y(z1), g.b * escA, g.he * escA);
    ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 2;
    ctx.strokeRect(X(0), Y(z1), g.b * escA, g.he * escA);
    if (res.techo) {
      // Zonas A y B sobre el techo.
      const corte = g.gamma < 10 ? Math.min(0.25 * g.he, g.b) : 0.6 * g.b;
      const zr = (x) => z1 + g.hc * (1 - Math.abs(x - g.b / 2) / (g.b / 2));
      for (const [xa, xb, z] of [[0, corte, res.techo.zonas[0]], [corte, g.b, res.techo.zonas[1]]]) {
        ctx.fillStyle = V.vista3d.colorPresion(z.pe, maxAbs);
        ctx.beginPath();
        ctx.moveTo(X(xa), Y(z1));
        const pasos = 20;
        for (let i = 0; i <= pasos; i++) { const x = xa + ((xb - xa) * i) / pasos; ctx.lineTo(X(x), Y(zr(x))); }
        ctx.lineTo(X(xb), Y(z1));
        ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = '#1f2937';
      ctx.beginPath(); ctx.moveTo(X(0), Y(z1)); ctx.lineTo(X(g.b / 2), Y(z1 + g.hc)); ctx.lineTo(X(g.b), Y(z1)); ctx.stroke();
      // Franja de KL.
      ctx.fillStyle = 'rgba(17,24,39,0.35)';
      ctx.fillRect(X(0), Y(zr(res.techo.a)) - 3, res.techo.a * escA, 6);
    } else {
      ctx.fillStyle = '#111827'; ctx.textAlign = 'center';
      ctx.fillText('Sin techo', X(g.b / 2), Y(z1) - 10);
    }
    // Fa.
    const zF = res.arrastre.z;
    ctx.strokeStyle = '#111827'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(X(0) - 70, Y(zF)); ctx.lineTo(X(0) - 6, Y(zF)); ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.moveTo(X(0) - 4, Y(zF)); ctx.lineTo(X(0) - 16, Y(zF) - 6); ctx.lineTo(X(0) - 16, Y(zF) + 6); ctx.fill();
    ctx.textAlign = 'right'; ctx.fillText(`Fa = ${fmt(res.arrastre.kN)} kN`, X(0) - 74, Y(zF) + 4);
    ctx.textAlign = 'center'; ctx.fillText('Alzado: zonas del techo y fuerza de arrastre', (x0 + x1) / 2, 72);
    if (res.techo) ctx.fillText(res.techo.zonas.map((z) => `Zona ${z.zona} (${z.zona === 'A' ? 'barlovento' : 'sotavento'}): ${Math.round(z.pe)} Pa`).join('   '), (x0 + x1) / 2, 92);
    // Títulos.
    ctx.textAlign = 'left'; ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`${nombreEst(g)}: b = ${fmt(g.b)} m, he = ${fmt(g.he)} m${res.techo ? `, γ = ${fmt(g.gamma, 1)}°` : ''}. Viento de izquierda a derecha.`, 16, 26);
    ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = '#4b5563';
    ctx.fillText('Azul: empuje (presión hacia la superficie); naranja: succión. La franja oscura del techo es la zona de KL.', 16, 44);
  }

  // ───────────── Cálculo ─────────────

  function leerCpi() {
    if ($('sl-cpi').value !== 'capturar') return undefined;
    const v = $('sl-cpiv').value.split(/[,;]/).map((x) => x.trim()).filter(Boolean).map(Number);
    if (!v.length || v.some((x) => !Number.isFinite(x))) throw new EntradaInvalida('Cpi', 'escribe uno o más números separados por coma');
    return v;
  }

  function calcular() {
    const techo = $('sl-techo').value;
    $('sl-bloque-gamma').hidden = techo === 'abierto';
    $('sl-bloque-area').hidden = techo === 'abierto';
    $('sl-bloque-cpi').hidden = techo === 'abierto';
    $('sl-bloque-cpiv').hidden = techo === 'abierto' || $('sl-cpi').value !== 'capturar';
    for (const id of ['sl-salida', 'sl-avisos']) $(id).replaceChildren();
    for (const id of ['sl-resumen', 'sl-geo']) $(id).textContent = '';
    $('sl-error').hidden = true;
    ultimo = null;
    try {
      const v = V.interfaz.ultimoViento;
      if (!v) throw new EntradaInvalida('sitio', 'primero completa sin errores los datos de la pantalla Sitio.');
      const viento = { VR: v.entradas.VR, FT: v.entradas.FT, G: v.resultado.G, categoria: v.entradas.categoria };
      const area = num('sl-area');
      const res = V.silos.calcular({ b: num('sl-b'), he: num('sl-he'), gamma: techo === 'abierto' ? 0 : num('sl-gamma'), elevacion: num('sl-elev') || 0, techo,
        areaTecho: Number.isFinite(area) && area > 0 ? area : undefined }, viento, { cpi: techo === 'abierto' ? undefined : leerCpi() });
      ultimo = { res };
      const g = res.geometria;
      $('sl-geo').textContent = `he/b = ${fmt(g.heb, 3)}; altura del cono ${fmt(g.hc, 3)} m; altura total H = ${fmt(g.H)} m; altura de referencia h = ${fmt(g.href)} m (media altura del techo): qz = ${fmt(res.qh)} Pa.`;
      for (const a of res.avisos) { const li = document.createElement('li'); li.textContent = a; $('sl-avisos').append(li); }
      const peMin = Math.min(...res.pared.map((a) => a.pe));
      $('sl-resumen').textContent = `Fuerza de arrastre Fa = ${fmt(res.arrastre.kN)} kN a ${fmt(res.arrastre.z)} m. Pared: empuje máximo ${fmt(res.pared[0].pe)} Pa (β = 0°), succión máxima ${fmt(peMin)} Pa.`;
      $('sl-salida').append(...salida(res));
    } catch (err) {
      if (!(err instanceof EntradaInvalida)) throw err;
      $('sl-error').textContent = `Revisa los datos. ${err.message}`;
      $('sl-error').hidden = false;
    }
    $('sl-pres-aviso').hidden = !!ultimo;
    for (const id of ['sl-pdf', 'sl-word', 'sl-excel']) $(id).disabled = !ultimo;
    if (ultimo) dibujar($('sl-lienzo'), ultimo.res);
    else { const c = $('sl-lienzo').getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, $('sl-lienzo').width, $('sl-lienzo').height); }
    V.escenas3d.mostrar($('sl-3d'), ultimo ? V.escenas3d.silo(ultimo.res) : null);
  }

  // ───────────── Memoria y Excel ─────────────

  async function proyecto() {
    const v = V.interfaz.ultimoViento;
    const c = document.createElement('canvas');
    c.width = 1000; c.height = 440;
    dibujar(c, ultimo.res);
    return {
      titulo: $('sl-titulo').value.trim() || 'Silo',
      responsable: $('sl-responsable').value.trim(),
      fecha: new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }),
      sitio: v.sitio, entradas: v.entradas, resultado: v.resultado, res: ultimo.res,
      figura: { titulo: 'Figura: presión en la pared (planta) y zonas del techo con la fuerza de arrastre (alzado).', png: V.vista3d.png(c), ancho: c.width, alto: c.height },
      figura3d: V.escenas3d.figura(V.escenas3d.silo(ultimo.res), 'Figura: vista 3D con la presión sobre cada superficie (azul: empuje; naranja: succión).'), imagenSitio: await V.interfaz.figuraMapa(),
    };
  }

  // Texto para Word: sin símbolos Unicode que se ven mal (preferencia del autor).
  const w = (t) => String(t).replace(/²/g, '^{2}').replace(/γ/g, 'gamma').replace(/ ?°/g, ' grados').replace(/·/g, ' ').replace(/β/g, 'beta');

  function construir(p) {
    const B = [];
    let n1 = 0;
    const h1 = (t) => B.push({ t: 'h1', texto: `${++n1}. ${t}` });
    const R = p.res, g = R.geometria;
    B.push({ t: 'titulo', texto: 'Memoria de cálculo de cargas por viento' });
    B.push({ t: 'subtitulo', texto: p.titulo });
    B.push({ t: 'tabla', clase: 'datos', cab: null, filas: [
      ['Norma', V.NORMA],
      ['Estructura', `${nombreEst(g)} (inciso 4.3.5.9)`],
      ['Responsable', p.responsable || ''], ['Fecha', p.fecha || ''],
      ['Programa', `App de viento MDOC 2020, versión ${V.VERSION} (desarrollo: ISHERVEL)`],
    ] });
    V.memoria.sitioYVelocidad(B, h1, { ...p, entradas: { ...p.entradas, he: g.elevacion + g.he, H: g.H },
      resultado: { ...p.resultado, href: g.href, Frz: R.qRef.Frz, VD: R.qRef.VD, qz: R.qh } }, R.qh);
    h1('Geometría');
    B.push({ t: 'tabla', clase: 'datos', cab: null, filas: [
      ['Diámetro b', `${fmt(g.b, 3)} m`],
      ['Altura de los muros h_{e}', `${fmt(g.he, 3)} m; h_{e}/b = ${fmt(g.heb, 3)} (válido de 0.25 a 4)`],
      ['Techo', g.techo === 'abierto' ? 'sin techo' : `inclinación ${fmt(g.gamma, 2)} grados; altura del cono ${fmt(g.hc, 3)} m`],
      ['Altura del fondo sobre el terreno', `${fmt(g.elevacion, 3)} m`],
      ['Altura total H', `${fmt(g.H, 3)} m`],
      ['Altura de referencia h', `${fmt(g.href, 3)} m (media altura del techo, Figura 4.3.18(a)); q_{z} = ${fmt(R.qh)} Pa`],
    ] });
    if (R.avisos.length) B.push({ t: 'lista', titulo: 'Avisos:', items: R.avisos.map(w) });
    B.push({ t: 'imagen', ...p.figura });
      if (p.figura3d) B.push({ t: 'imagen', ...p.figura3d });
    h1('Presiones en las paredes');
    B.push({ t: 'p', texto: `Inciso 4.3.5.9, ecuaciones 4.3.12 y 4.3.13: p_{e} = C_{pe} K_{A} K_{L} q_{z}, con K_{A} = K_{L} = 1 en las paredes y C_{pe} = K_{s} C_{pc}; C_{pc} = -0.5 + 0.4 cos(beta) + 0.8 cos(2 beta) + 0.3 cos(3 beta) - 0.1 cos(4 beta) - 0.05 cos(5 beta); K_{s} = 1 si C_{pc} >= -0.15 y K_{s} = 1 - 0.55 (C_{pc} + 0.15) log_{10}(h_{e}/b) si no. q_{z} se evalúa a la altura z; la tabla usa q_{z} en lo alto del muro (${fmt(R.paredZ)} m) = ${fmt(R.qParedTope)} Pa.` });
    B.push({ t: 'tabla', cab: ['beta (grados)', 'C_{pc}', 'K_{s}', 'C_{pe}', 'p_{e} (Pa)'], numericas: 4, filas: R.pared.map((a) => [String(a.beta), fmt(a.Cpc, 3), fmt(a.Ks, 3), fmt(a.Cpe, 3), fmt(a.pe)]) });
    if (R.techo) {
      const t = R.techo;
      h1('Presiones en el techo');
      B.push({ t: 'p', texto: `Tabla 4.3.19 y Figura 4.3.18(b): ${w(t.fuente)}. K_{A} = ${fmt(t.KA, 3)} (área de ${fmt(t.areaKA, 2)} m^{2}, inciso 4.3.5.1.1). q_{z} a la altura h = ${fmt(R.qh)} Pa.` });
      B.push({ t: 'tabla', cab: ['Zona', 'Dónde', 'C_{pe}', 'p_{e} (Pa)'], numericas: 2, filas: t.zonas.map((z) => [z.zona, w(z.donde), fmt(z.Cpe, 2), fmt(z.pe)]) });
      B.push({ t: 'p', texto: `Recubrimientos: K_{L} de la Tabla 4.3.6 en la franja del borde de barlovento de ancho a = 0.1b = ${fmt(t.a, 3)} m${g.gamma > 15 ? ' y junto a la punta del cono (gamma mayor que 15 grados)' : ''}, con K_{A} = 1 y K_{L} C_{pe} no menor que -3.0.` });
      B.push({ t: 'tabla', cab: ['Dónde', 'C_{pe}', 'K_{L}', 'K_{L} C_{pe}', 'p_{e} (Pa)'], numericas: 4, filas: t.locales.map((l) => [w(l.donde), fmt(l.Cpe, 2), fmt(l.KL, 1), fmt(l.KLCpe, 2), fmt(l.pe)]) });
    }
    if (R.fondo) {
      h1('Superficie inferior');
      B.push({ t: 'p', texto: `Inciso 4.3.5.9: C_{pe} = 0.8 o -0.6 en la superficie inferior de tanques elevados; ${w(R.fondo.nota)}. q_{z} a la altura h.` });
      B.push({ t: 'tabla', cab: ['Caso', 'C_{pe}', 'p_{e} (Pa)'], numericas: 2, filas: R.fondo.Cpe.map((c, i) => [i === 0 ? 'Empuje hacia arriba' : 'Succión hacia abajo', fmt(c, 3), fmt(R.fondo.pe[i])]) });
    }
    h1('Presión interior');
    B.push({ t: 'p', texto: `${w(R.fuenteCpi)}: C_{pi} = ${R.cpi.map((c) => fmt(c, 3)).join(' o ')}; p_{i} = C_{pi} q_{z}(h) = ${R.pi.map((x) => fmt(x)).join(' o ')} Pa. La presión neta en cada superficie es p_{e} - p_{i}.` });
    h1('Fuerza de arrastre global');
    B.push({ t: 'p', texto: `Ecuación 4.3.14: F_{a} = 0.63 b h_{e} q_{z}(h) = 0.63 x ${fmt(g.b, 3)} x ${fmt(g.he, 3)} x ${fmt(R.qh)} = ${fmt(R.arrastre.Fa, 0)} N = ${fmt(R.arrastre.kN, 3)} kN, aplicada a media altura del muro (z = ${fmt(R.arrastre.z, 3)} m). Momento en el desplante: ${fmt(R.arrastre.M, 2)} kN m.` });
    h1('Notas');
    B.push({ t: 'lista', items: [
      'Las presiones son de servicio (sin factor de carga).',
      'Válido para silos o tanques aislados, o separados más de dos veces el diámetro; si están más juntos, túnel de viento o el procedimiento del Tomo de Comentarios.',
      'Con aberturas en las paredes, túnel de viento o un experto (inciso 4.3.5.9).',
      'La distribución radial de presiones produce flexión en el plano de la sección del cascarón (inciso 4.3.5.11).',
      `Cálculo hecho con la App de viento MDOC 2020, versión ${V.VERSION}.`,
    ] });
    return B;
  }

  function libro(p) {
    const R = p.res, g = R.geometria;
    const hojas = [V.libros.hojaSitio(p, nombreEst(g), [['qz a la altura h', V.xlsx.num(R.qh, 2), 'Pa'], ['Altura de referencia h', V.xlsx.num(g.href, 3), 'm'], ['Fa', V.xlsx.num(R.arrastre.kN, 3), 'kN']])];
    const fp = [['β (grados)', 'Cpc', 'Ks', 'Cpe', `pe con qz a ${fmt(R.paredZ)} m (Pa)`]];
    for (const a of R.pared) fp.push([a.beta, V.xlsx.num(a.Cpc, 4), V.xlsx.num(a.Ks, 4), V.xlsx.num(a.Cpe, 4), V.xlsx.num(a.pe, 2)]);
    hojas.push({ nombre: 'Paredes', filas: fp, encabezados: [0], congelar: 1 });
    if (R.techo) {
      const ft = [['Zona', 'Dónde', 'Cpe', 'KA', 'KL', 'pe (Pa)']];
      for (const z of R.techo.zonas) ft.push([z.zona, z.donde, V.xlsx.num(z.Cpe, 2), V.xlsx.num(R.techo.KA, 4), 1, V.xlsx.num(z.pe, 2)]);
      for (const l of R.techo.locales) ft.push(['Recubrimiento', l.donde, V.xlsx.num(l.Cpe, 2), 1, l.KL, V.xlsx.num(l.pe, 2)]);
      hojas.push({ nombre: 'Techo', filas: ft, encabezados: [0], congelar: 1 });
    }
    const otros = [['Concepto', 'Valor', 'Unidad']];
    R.cpi.forEach((c, i) => otros.push([`Cpi ${i + 1} (${R.fuenteCpi})`, V.xlsx.num(c, 3), '']));
    R.pi.forEach((x, i) => otros.push([`pi ${i + 1}`, V.xlsx.num(x, 2), 'Pa']));
    if (R.fondo) R.fondo.Cpe.forEach((c, i) => otros.push([`Fondo, Cpe ${i === 0 ? 'hacia arriba' : 'hacia abajo'}`, V.xlsx.num(c, 3), '']));
    otros.push(['Fa', V.xlsx.num(R.arrastre.kN, 3), 'kN'], ['Altura de Fa', V.xlsx.num(R.arrastre.z, 3), 'm'], ['Momento en el desplante', V.xlsx.num(R.arrastre.M, 2), 'kN m']);
    hojas.push({ nombre: 'Interior y arrastre', filas: otros, encabezados: [0] });
    return V.xlsx.crear(hojas, { titulo: p.titulo });
  }

  const nombre = (ext, pre = '') => V.interfaz.nombreArchivo(`${pre}${$('sl-titulo').value.trim() || 'Silo'}`, ext);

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

  V.interfaz = V.interfaz || {};
  V.interfaz.iniciarSilos = function () {
    for (const el of document.querySelectorAll('#form-sl input, #form-sl select')) {
      el.addEventListener('input', calcular);
      el.addEventListener('change', calcular);
    }
    $('sl-pdf').addEventListener('click', memoriaPdf);
    $('sl-word').addEventListener('click', memoriaWord);
    $('sl-excel').addEventListener('click', excel);
    document.addEventListener('viento-actualizado', calcular);
    calcular();
  };
  V.interfaz.silos = { construir, libro, dibujar, ultimo: () => ultimo };
})(globalThis.Viento = globalThis.Viento || {});
