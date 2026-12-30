// Pantalla de torres de celosía, torres de telecomunicaciones (accesorios y antenas) y anuncios espectaculares
// (etapa 6, bloque 5, tanda 2). Cálculo: Viento.torres y Viento.anuncios.

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const $ = (id) => document.getElementById(id);
  const fmt = (x, d = 2) => (Number.isFinite(x) ? x.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');
  const num = (id) => ($(id).value.trim() === '' ? NaN : Number($(id).value));
  const kN = (x) => x / 1000;
  let ultimo = null; // { tipo, res, textos }

  const TITULO = { torre: 'Torre de celosía o de telecomunicaciones (incisos 4.3.5.12, 4.3.5.13 y 4.4.5)', anuncio: 'Anuncio espectacular (incisos 4.3.5.8 y 4.3.5.11)' };

  // ───────────── Accesorios y antenas (lista editable) ─────────────

  const TIPOS_ACC = {
    cara: 'Accesorio lineal en una cara (Kin, ec. 4.3.25 o 4.3.26)',
    enrejado: 'Enrejado dentro de la torre (Kin, ec. 4.3.27 o 4.3.28)',
    cilindrico: 'Cilíndrico dentro de la torre (Kin, ec. 4.3.29 a 4.3.32)',
    simetrico: 'Simétrico en todas las caras (su área se suma)',
    uhf: 'Antena UHF (ec. 4.3.33)',
    microondas: 'Antena de microondas (ec. 4.3.34 a 4.3.36)',
  };
  const SUB = {
    uhf: [['cuadrada', 'Sección cuadrada (Ca 1.40)'], ['pentagonal', 'Pentagonal (1.50)'], ['hexagonal', 'Hexagonal (1.90)']],
    microondas: [['sinReflector', 'Sin reflector (Tabla A.5)'], ['conReflector', 'Con reflector (A.6)'], ['tambor', 'Tipo tambor (A.7)'], ['rejilla', 'Tipo rejilla (A.8)']],
  };

  function opcion(sel, v, t) { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.append(o); }

  function filaAccesorio(d = {}) {
    const tr = document.createElement('tr');
    const celda = (el) => { const td = document.createElement('td'); td.append(el); tr.append(td); return el; };
    const entrada = (cls, val, paso) => { const i = document.createElement('input'); i.type = 'number'; i.step = paso; i.className = cls; i.value = val; i.setAttribute('aria-label', cls); return celda(i); };
    const tipo = celda(document.createElement('select')); tipo.className = 'acc-tipo'; tipo.setAttribute('aria-label', 'Tipo');
    for (const [k, t] of Object.entries(TIPOS_ACC)) opcion(tipo, k, t);
    tipo.value = d.tipo || 'cara';
    entrada('acc-z', d.z ?? 30, '0.01');
    entrada('acc-b', d.b ?? 0.1, '0.001');
    entrada('acc-l', d.l ?? 4, '0.01');
    entrada('acc-cau', d.cau ?? 1.2, '0.01');
    entrada('acc-ang', d.ang ?? 90, '1');
    const sub = celda(document.createElement('select')); sub.className = 'acc-sub'; sub.setAttribute('aria-label', 'Sección o tipo de antena');
    const quitar = document.createElement('button'); quitar.type = 'button'; quitar.textContent = 'Quitar'; quitar.className = 'acc-quitar';
    quitar.addEventListener('click', () => { tr.remove(); calcular(); });
    celda(quitar);
    const ajustar = () => {
      const t = tipo.value;
      sub.replaceChildren();
      for (const [k, x] of SUB[t] || [['-', 'No aplica']]) opcion(sub, k, x);
      if (d.sub && SUB[t]?.some(([k]) => k === d.sub)) sub.value = d.sub;
      sub.disabled = !SUB[t];
      tr.querySelector('.acc-cau').disabled = !['cara', 'enrejado', 'cilindrico'].includes(t);
      tr.querySelector('.acc-ang').disabled = !['cara', 'microondas'].includes(t);
      tr.querySelector('.acc-l').disabled = t === 'microondas';
    };
    tipo.addEventListener('change', () => { d = {}; ajustar(); calcular(); });
    for (const el of tr.querySelectorAll('input, .acc-sub')) { el.addEventListener('input', calcular); el.addEventListener('change', calcular); }
    ajustar();
    $('tr-acc').append(tr);
    return tr;
  }

  function leerAccesorios() {
    const accesorios = [], antenas = [];
    for (const tr of $('tr-acc').querySelectorAll('tr')) {
      const v = (c) => { const x = tr.querySelector(`.${c}`).value; return x.trim() === '' ? NaN : Number(x); };
      const t = tr.querySelector('.acc-tipo').value, sub = tr.querySelector('.acc-sub').value;
      const z = v('acc-z'), b = v('acc-b'), l = v('acc-l');
      if (t === 'uhf') antenas.push({ tipo: 'uhf', seccion: sub, b, h: l, z });
      else if (t === 'microondas') antenas.push({ tipo: 'microondas', subtipo: sub, D1: b, theta: v('acc-ang'), z });
      else if (t === 'simetrico') accesorios.push({ simetrico: true, z, Aa: b * l, b, l });
      else accesorios.push({ tipo: t, z, Aa: b * l, Cau: v('acc-cau'), LeB: l / b, thetaA: v('acc-ang'), b, l });
    }
    return { accesorios, antenas };
  }

  // ───────────── Filas de resultados ─────────────

  function filasResumen(tipo, r) {
    const F = [];
    if (tipo === 'torre') {
      const g = r.geometria, d = r.dinamico;
      F.push(['Torre', `${g.seccion === 'triangular' ? 'triangular' : 'cuadrada'}, miembros ${g.miembros === 'circulares' ? `circulares de ${fmt(g.dMiembro, 3)} m` : 'de lados planos'}${g.seccion !== 'triangular' ? `, viento sobre ${g.direccion === 'esquina' ? 'una esquina' : 'una cara'}` : ''}`],
        ['Altura H y anchos b0 y bH', `${fmt(g.H, 2)} m, ${fmt(g.b0, 3)} m y ${fmt(g.bH, 3)} m`],
        ['Solidez en la base y en la punta', `${fmt(g.phi0, 3)} y ${fmt(g.phiH, 3)}`],
        ['Tramos', `${g.n} de ${fmt(g.h, 2)} m`],
        ['Cortante y momento estáticos en la base', `${fmt(kN(r.base.V), 2)} kN y ${fmt(kN(r.base.M), 2)} kN m`]);
      if (d) F.push(['Factor de respuesta de ráfaga FRRT (ec. 4.4.21)', `${fmt(d.FRRT, 4)}; FRRT / (1 + 7 Iv) = ${fmt(d.amplif, 4)}`],
        ['Cortante y momento dinámicos en la base (ec. 4.4.20)', `${fmt(kN(r.base.Veq), 2)} kN y ${fmt(kN(r.base.Meq), 2)} kN m`]);
    } else {
      const g = r.geometria, L = r.letrero;
      F.push(['Letrero b x h', `${fmt(g.b, 2)} m x ${fmt(g.h, 2)} m, altura total H = ${fmt(g.H, 2)} m, solidez ${fmt(L.geometria.phi, 2)}`],
        ['qz a la altura H', `${fmt(L.qz, 2)} Pa; KP = ${fmt(L.KP, 3)}`],
        ['Poste', `${g.forma === 'circular' ? 'circular' : g.forma}, D = ${fmt(g.D, 3)} m, Hp = ${fmt(g.Hp, 2)} m, Kre = ${fmt(r.poste.Kre, 3)}, b VD = ${fmt(r.poste.bVD, 2)} m²/s`],
        ['Fuerza en el poste', `${fmt(r.poste.V, 3)} kN; momento en la base ${fmt(r.poste.M, 2)} kN m${r.dinamico ? ' (con FRR / (1 + 7 Iv))' : ''}`]);
      if (r.dinamico) F.push(['Análisis dinámico (Figura 4.4.2 b)', `zs = ${fmt(r.dinamico.zs, 2)} m, FRR = ${fmt(r.dinamico.FRR, 4)}, FRR / (1 + 7 Iv) = ${fmt(r.dinamico.amplif, 4)}`]);
      for (const b of r.base) F.push([`Base, viento a ${b.theta}°${b.theta === 90 ? ` caso ${b.caso}` : ''}`, `F letrero ${fmt(b.Fletrero, 3)} kN a ${fmt(b.zF, 2)} m; V = ${fmt(b.V, 2)} kN, M = ${fmt(b.M, 2)} kN m, T = ${fmt(b.T, 2)} kN m`]);
    }
    return F;
  }

  // ───────────── Dibujo ─────────────

  function flecha(ctx, x1, y1, x2, y2, color, ancho = 2) {
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = ancho;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    const a = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - 8 * Math.cos(a - 0.4), y2 - 8 * Math.sin(a - 0.4)); ctx.lineTo(x2 - 8 * Math.cos(a + 0.4), y2 - 8 * Math.sin(a + 0.4)); ctx.fill();
  }

  function dibujar(lienzo, tipo, r) {
    const W = lienzo.width, H = lienzo.height, ctx = lienzo.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    ctx.font = '13px system-ui, sans-serif'; ctx.fillStyle = '#111827'; ctx.textAlign = 'left';
    ctx.fillText(`${TITULO[tipo]}. Viento de izquierda a derecha.`, 16, 22);
    const azul = '#1d4ed8', rojo = '#dc2626', gris = '#9aa3b2';
    const base = H - 30, top = 45;
    if (tipo === 'torre') {
      const g = r.geometria, esc = (base - top) / g.H, cx = W * 0.32;
      const escB = Math.min(esc, (W * 0.25) / g.b0);
      const xIzq = (z) => cx - ((g.b0 + ((g.bH - g.b0) * z) / g.H) * escB) / 2;
      const xDer = (z) => cx + ((g.b0 + ((g.bH - g.b0) * z) / g.H) * escB) / 2;
      ctx.strokeStyle = '#374151'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(xIzq(0), base); ctx.lineTo(xIzq(g.H), base - g.H * esc); ctx.lineTo(xDer(g.H), base - g.H * esc); ctx.lineTo(xDer(0), base); ctx.stroke();
      ctx.lineWidth = 1;
      for (const t of r.tramos) {
        const y0 = base - t.z0 * esc, y1 = base - t.z1 * esc;
        ctx.beginPath(); ctx.moveTo(xIzq(t.z0), y0); ctx.lineTo(xDer(t.z1), y1); ctx.moveTo(xDer(t.z0), y0); ctx.lineTo(xIzq(t.z1), y1); ctx.moveTo(xIzq(t.z1), y1); ctx.lineTo(xDer(t.z1), y1); ctx.stroke();
      }
      for (const a of r.antenas || []) {
        const y = base - a.z * esc;
        ctx.fillStyle = rojo; ctx.fillRect(xDer(a.z) + 2, y - 6, 8, 12);
      }
      for (const t of r.tramos) for (const ac of t.accesorios) { ctx.fillStyle = '#f59e0b'; ctx.fillRect(xIzq(ac.z) - 6, base - ac.z * esc - 4, 4, 8); }
      // Barras de fuerza por tramo
      const usar = r.dinamico ? 'Feq' : 'F';
      const Fmax = Math.max(...r.tramos.map((t) => t[usar] / (t.z1 - t.z0)));
      const x0 = W * 0.58, ancho = W * 0.33;
      ctx.strokeStyle = gris; ctx.beginPath(); ctx.moveTo(x0, base); ctx.lineTo(x0, top); ctx.stroke();
      for (const t of r.tramos) {
        const y0 = base - t.z0 * esc, y1 = base - t.z1 * esc, w = ((t[usar] / (t.z1 - t.z0)) / Fmax) * ancho;
        ctx.fillStyle = r.dinamico ? 'rgba(220,38,38,0.25)' : 'rgba(29,78,216,0.25)'; ctx.fillRect(x0, y1, w, y0 - y1);
        ctx.strokeStyle = r.dinamico ? rojo : azul; ctx.strokeRect(x0, y1, w, y0 - y1);
      }
      ctx.fillStyle = '#111827';
      ctx.fillText(`${r.dinamico ? 'Feq' : 'Fat'} por metro de altura (máx. ${fmt(Fmax / 1000, 3)} kN/m)`, x0, top - 6);
      ctx.fillText(`H = ${fmt(g.H, 1)} m · ${g.n} tramos · V base = ${fmt(kN(r.dinamico ? r.base.Veq : r.base.V), 1)} kN`, 16, H - 8);
      for (let k = -2; k <= 2; k++) flecha(ctx, 20, H / 2 + k * 35, 70, H / 2 + k * 35, gris);
    } else {
      const g = r.geometria, esc = Math.min((base - top) / g.H, (W * 0.45) / g.b), cx = W * 0.35;
      const yBaseL = base - g.Hp * esc, yTop = base - g.H * esc;
      ctx.fillStyle = '#6b7280'; ctx.fillRect(cx - Math.max(3, (g.D * esc) / 2), yBaseL, Math.max(6, g.D * esc), base - yBaseL);
      ctx.fillStyle = '#e5e7eb'; ctx.strokeStyle = '#111827'; ctx.lineWidth = 2;
      ctx.fillRect(cx - (g.b * esc) / 2, yTop, g.b * esc, g.h * esc); ctx.strokeRect(cx - (g.b * esc) / 2, yTop, g.b * esc, g.h * esc);
      const b0 = r.base.find((b) => b.theta === 0);
      const yF = base - b0.zF * esc;
      flecha(ctx, cx - (g.b * esc) / 2 - 110, yF, cx - (g.b * esc) / 2 - 6, yF, azul, 3);
      ctx.fillStyle = '#111827'; ctx.textAlign = 'right';
      ctx.fillText(`${fmt(b0.Fletrero, 2)} kN`, cx - (g.b * esc) / 2 - 115, yF + 4);
      const Fmax = Math.max(...r.poste.tramos.map((t) => t.F / (t.z1 - t.z0)));
      for (const t of r.poste.tramos) {
        const y = base - t.zc * esc, l = 20 + (40 * (t.F / (t.z1 - t.z0))) / Fmax;
        flecha(ctx, cx - 8 - l, y, cx - 8, y, gris, 1.5);
      }
      ctx.textAlign = 'left'; ctx.fillStyle = '#111827';
      ctx.fillText(`Letrero ${fmt(g.b, 1)} x ${fmt(g.h, 1)} m · H = ${fmt(g.H, 1)} m · poste D = ${fmt(g.D, 2)} m · base 0°: V = ${fmt(b0.V, 1)} kN, M = ${fmt(b0.M, 1)} kN m`, 16, H - 8);
      ctx.strokeStyle = gris; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx - 200, base); ctx.lineTo(cx + 200, base); ctx.stroke();
    }
  }

  // ───────────── Cálculo y pantalla ─────────────

  function tabla(cab, filas, numericas) {
    const t = document.createElement('table');
    const th = document.createElement('thead'), tr0 = document.createElement('tr');
    for (const c of cab) { const x = document.createElement('th'); x.textContent = c; tr0.append(x); }
    th.append(tr0); t.append(th);
    const tb = document.createElement('tbody');
    for (const f of filas) { const tr = document.createElement('tr'); f.forEach((c, i) => { const td = document.createElement('td'); td.textContent = c; if (numericas && i > 0) td.className = 'num'; tr.append(td); }); tb.append(tr); }
    t.append(tb);
    const env = document.createElement('div'); env.className = 'desplazable'; env.append(t);
    return env;
  }

  function leer() {
    const tipo = $('tr-tipo').value;
    $('tr-bloque-torre').hidden = tipo !== 'torre';
    $('tr-bloque-anuncio').hidden = tipo !== 'anuncio';
    if (tipo === 'torre') {
      const seccion = $('tr-seccion').value, miembros = $('tr-miembros').value, din = $('tr-din').checked;
      $('tr-bloque-direccion').hidden = seccion === 'triangular';
      $('tr-bloque-dm').hidden = miembros !== 'circulares';
      $('tr-bloque-din').hidden = !din;
      const { accesorios, antenas } = leerAccesorios();
      return { tipo, datos: { H: num('tr-H'), b0: num('tr-b0'), bH: num('tr-bH'), n: num('tr-n'), seccion, direccion: $('tr-direccion').value, miembros, dMiembro: num('tr-dm'), phi0: num('tr-phi0'), phiH: num('tr-phiH'), accesorios, antenas },
        din: din ? { n1: num('tr-n1'), zeta: num('tr-zeta'), masa: num('tr-masa') } : null };
    }
    const dinA = $('an-din').checked;
    $('an-bloque-din').hidden = !dinA;
    return { tipo, din: dinA ? { n1: 1 / num('an-periodo'), zeta: num('an-zeta') } : null, datos: { b: num('an-b'), h: num('an-h'), H: num('an-H'), solidez: num('an-solidez'), forma: $('an-forma').value, D: num('an-D'), hr: Number($('an-hr').value), dz: num('an-dz'), periodo: num('an-periodo') || undefined } };
  }

  function calcular() {
    $('tr-salida').replaceChildren(); $('tr-avisos').replaceChildren();
    $('tr-resumen').textContent = ''; $('tr-error').hidden = true;
    ultimo = null;
    try {
      const { tipo, datos, din } = leer();
      const v = V.interfaz.ultimoViento;
      if (!v) throw new EntradaInvalida('sitio', 'primero completa sin errores los datos de la pantalla Sitio.');
      const viento = { VR: v.entradas.VR, FT: v.entradas.FT, G: v.resultado.G, categoria: v.entradas.categoria };
      const res = tipo === 'torre' ? V.torres.calcular(datos, viento, din) : V.anuncios.calcular(datos, viento, din);
      ultimo = { tipo, res };
      for (const a of res.avisos) { const li = document.createElement('li'); li.textContent = a; $('tr-avisos').append(li); }
      const out = $('tr-salida');
      const resumen = document.createElement('div'); resumen.append(tabla(['Concepto', 'Valor'], filasResumen(tipo, res)));
      out.append(resumen);
      if (tipo === 'torre') {
        const d = res.dinamico;
        $('tr-resumen').textContent = d ? `Cortante dinámico en la base ${fmt(kN(res.base.Veq), 2)} kN (estático ${fmt(kN(res.base.V), 2)} kN); FRRT = ${fmt(d.FRRT, 3)}.` : `Cortante estático en la base ${fmt(kN(res.base.V), 2)} kN; momento ${fmt(kN(res.base.M), 2)} kN m.`;
        const h3 = document.createElement('h3'); h3.textContent = 'Fuerzas por tramo'; out.append(h3);
        const cab = ['Tramo (m)', 'b (m)', 'φ', 'qz (Pa)', 'Cat', 'ΔCat', 'AAt (m²)', 'Fat (kN)'];
        if (d) cab.push('Feq (kN)');
        out.append(tabla(cab, res.tramos.map((t) => {
          const f = [`${fmt(t.z0, 1)} a ${fmt(t.z1, 1)}`, fmt(t.b, 3), fmt(t.phi, 3), fmt(t.qz), fmt(t.Cat, 3), fmt(t.dCat, 3), fmt(t.Aef, 3), fmt(kN(t.F), 3)];
          if (d) f.push(fmt(kN(t.Feq), 3));
          return f;
        }).reverse(), true));
        if (res.antenas.length) {
          const h = document.createElement('h3'); h.textContent = 'Antenas'; out.append(h);
          out.append(tabla(['Antena', 'z (m)', 'qz (Pa)', 'Coeficientes', 'Fuerzas (kN, kN m)'], res.antenas.map((a) => a.tipo === 'uhf'
            ? [`UHF ${a.seccion}, ${fmt(a.b, 2)} x ${fmt(a.h, 2)} m`, fmt(a.z, 2), fmt(a.qz), `Kre ${fmt(a.Kre, 3)}, Ca ${fmt(a.Ca, 2)}`, `Fa ${fmt(kN(a.Fa), 3)}`]
            : [`Microondas ${SUB.microondas.find(([k]) => k === a.subtipo)[1]}, D1 ${fmt(a.D1, 2)} m, θ ${fmt(a.theta, 0)}°`, fmt(a.z, 2), fmt(a.qz), `Ca ${fmt(a.Ca, 4)}, Cs ${fmt(a.Cs, 4)}, Cm ${fmt(a.Cm, 4)}`, `Fam ${fmt(kN(a.Fam), 3)}, Fsm ${fmt(kN(a.Fsm), 3)}, Mm ${fmt(kN(a.Mm), 3)}`])));
        }
        if (d) {
          const h = document.createElement('h3'); h.textContent = 'Factor de respuesta de ráfaga (inciso 4.4.5.1)'; out.append(h);
          out.append(tabla(['Símbolo', 'Valor', 'Referencia'], filasDinamico(d)));
        }
      } else {
        const b0 = res.base.find((b) => b.theta === 0);
        $('tr-resumen').textContent = `Viento a 0°: cortante en la base ${fmt(b0.V, 2)} kN y momento ${fmt(b0.M, 2)} kN m (letrero ${fmt(b0.Fletrero, 2)} kN).`;
        const h3 = document.createElement('h3'); h3.textContent = 'Poste: fuerzas por tramo'; out.append(h3);
        const dA = res.dinamico;
        out.append(tabla(['Tramo (m)', 'qz (Pa)', 'Ca', 'pn (Pa)', 'F (kN)', ...(dA ? ['Feq (kN)'] : [])], res.poste.tramos.map((t) => [`${fmt(t.z0, 1)} a ${fmt(t.z1, 1)}`, fmt(t.qz), fmt(t.Ca, 3), fmt(t.pn), fmt(t.F, 3), ...(dA ? [fmt(t.Feq, 3)] : [])]).reverse(), true));
        if (dA) { const hd = document.createElement('h3'); hd.textContent = 'Factor de respuesta de ráfaga (inciso 4.4.4.1)'; out.append(hd); out.append(tabla(['Símbolo', 'Valor', 'Referencia'], filasDinAnuncio(dA))); }
        const h4 = document.createElement('h3'); h4.textContent = 'Letrero: presiones netas'; out.append(h4);
        out.append(tabla(['Viento', 'Parte', 'Caso', 'Cpn', 'pn (Pa)'], V.letreros.filas(res.letrero).map((f) => [`${f.theta}°`, f.parte, String(f.caso), fmt(f.Cpn, 3), fmt(f.pn)]), true));
      }
    } catch (err) {
      if (!(err instanceof EntradaInvalida)) throw err;
      $('tr-error').textContent = `Revisa los datos. ${err.message}`;
      $('tr-error').hidden = false;
    }
    $('tr-pres-aviso').hidden = !!ultimo;
    for (const id of ['tr-pdf', 'tr-word', 'tr-excel', 'tr-s2k']) $(id).disabled = !ultimo;
    if (ultimo) dibujar($('tr-lienzo'), ultimo.tipo, ultimo.res);
    else { const c = $('tr-lienzo').getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, $('tr-lienzo').width, $('tr-lienzo').height); }
    V.escenas3d.mostrar($('tr-3d'), ultimo ? (ultimo.tipo === 'torre' ? V.escenas3d.torre(ultimo.res) : V.escenas3d.anuncio(ultimo.res, 0, 0)) : null);
  }

  function filasDinAnuncio(d) {
    return [['zs = h1 + h/2', `${fmt(d.zs, 2)} m`, 'Figura 4.4.2 b'], ["V'D(zs)", `${fmt(d.Vm, 3)} m/s`, 'Ec. 4.4.1'], ['Iv(zs)', fmt(d.Iv, 4), 'Ec. 4.4.6'], ['L(zs)', `${fmt(d.L, 2)} m`, 'Ec. 4.4.8'],
      ['B²', fmt(d.B2, 4), 'Ec. 4.4.7, con el largo y la altura del letrero'], ['SL', fmt(d.SL, 4), 'Ec. 4.4.10'], ['ηh y Rh', `${fmt(d.etaH, 4)} y ${fmt(d.Rh, 4)}`, 'Ec. 4.4.11'],
      ['ηb y Rb', `${fmt(d.etaB, 4)} y ${fmt(d.Rb, 4)}`, 'Ec. 4.4.12'], ['R²', fmt(d.R2, 4), 'Ec. 4.4.9'], ['v', `${fmt(d.v, 4)} Hz`, 'Ec. 4.4.15'], ['kp', fmt(d.kp, 4), 'Ec. 4.4.14'],
      ['FRR', fmt(d.FRR, 4), 'Ec. 4.4.5'], ['FRR / (1 + 7 Iv)', fmt(d.amplif, 4), 'Ec. 4.4.4']];
  }

  function filasDinamico(d) {
    return [['zs = H', `${fmt(d.zs, 2)} m`, 'Figura 4.4.5'], ["V'D(zs)", `${fmt(d.Vm, 3)} m/s`, 'Ec. 4.4.1'], ['Iv(zs)', fmt(d.Iv, 4), 'Ec. 4.4.6'], ['L(zs)', `${fmt(d.L, 2)} m`, 'Ec. 4.4.8'],
      ['Ancho promedio b', `${fmt(d.bm, 3)} m`, ''], ['Bta²', fmt(d.B2, 4), 'Ec. 4.4.22'], ['SL', fmt(d.SL, 4), 'Ec. 4.4.24'], ['Rh y Rb', `${fmt(d.Rh, 4)} y ${fmt(d.Rb, 4)}`, 'Ec. 4.4.25 a 4.4.28'],
      ['Rta²', fmt(d.R2, 4), 'Ec. 4.4.23'], ['v', `${fmt(d.v, 4)} Hz`, 'Ec. 4.4.30'], ['kp', fmt(d.kp, 4), 'Ec. 4.4.29'], ["α'", fmt(d.alfa, 3), 'Tabla 4.4.1'], ['λB', fmt(d.lamB, 4), 'Ec. 4.4.33'],
      ['CRG y CG', `${fmt(d.CRG, 4)} y ${fmt(d.CG, 4)}`, 'Ec. 4.4.31 y 4.4.32'], ['λm', fmt(d.lamM, 2), 'Inciso 4.4.5.1'], ['mtotal / mr', fmt(d.razon, 4), 'Ec. 4.4.34.b, masa proporcional al ancho'],
      ['FM', fmt(d.FM, 4), `Ec. 4.4.34.a con ${fmt(d.cteFM, 2)}`], ['FRRT', fmt(d.FRRT, 4), 'Ec. 4.4.21'], ['FRRT / (1 + 7 Iv)', fmt(d.amplif, 4), 'Ec. 4.4.20']];
  }

  // ───────────── Memoria, Excel y SAP2000 ─────────────

  async function proyecto() {
    const v = V.interfaz.ultimoViento;
    const c = document.createElement('canvas'); c.width = 1000; c.height = 460;
    dibujar(c, ultimo.tipo, ultimo.res);
    return {
      titulo: $('tr-titulo').value.trim() || 'Torre', responsable: $('tr-responsable').value.trim(),
      fecha: new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }),
      sitio: v.sitio, entradas: v.entradas, resultado: v.resultado, tipo: ultimo.tipo, res: ultimo.res,
      figura: { titulo: `Figura: ${TITULO[ultimo.tipo].toLowerCase()}.`, png: V.vista3d.png(c), ancho: c.width, alto: c.height },
      figura3d: V.escenas3d.figura((ultimo.tipo === 'torre' ? V.escenas3d.torre(ultimo.res) : V.escenas3d.anuncio(ultimo.res, 0, 0)), 'Figura: vista 3D con la presión sobre cada superficie (azul: empuje; naranja: succión).'), imagenSitio: await V.interfaz.figuraMapa(),
    };
  }

  // Texto para Word: sin símbolos Unicode que se ven mal (preferencia del autor).
  const w = (t) => String(t).replace(/²/g, '^{2}').replace(/³/g, '^{3}').replace(/ ?°/g, ' grados').replace(/·/g, ' ').replace(/θ/g, 'theta').replace(/φ/g, 'phi').replace(/Δ/g, 'Delta ').replace(/λ/g, 'lambda').replace(/α/g, 'alfa').replace(/ζ/g, 'zeta');

  function construir(p) {
    const B = []; let n1 = 0;
    const h1 = (t) => B.push({ t: 'h1', texto: `${++n1}. ${t}` });
    const R = p.res;
    B.push({ t: 'titulo', texto: 'Memoria de cálculo de cargas por viento' });
    B.push({ t: 'subtitulo', texto: p.titulo });
    B.push({ t: 'tabla', clase: 'datos', cab: null, filas: [['Norma', V.NORMA], ['Estructura', TITULO[p.tipo]], ['Responsable', p.responsable || ''], ['Fecha', p.fecha || ''],
      ['Programa', `App de viento MDOC 2020, versión ${V.VERSION} (desarrollo: ISHERVEL)`]] });
    if (p.tipo === 'torre') {
      const g = R.geometria, d = R.dinamico, tTop = R.tramos[R.tramos.length - 1];
      V.memoria.sitioYVelocidad(B, h1, { ...p, alturaRef: `La presión dinámica se evalúa a la mitad de cada tramo (inciso 4.3.5.12); aquí se muestra el cálculo a la mitad del tramo más alto (z = ${fmt(tTop.zc, 3)} m).`,
        entradas: { ...p.entradas, he: tTop.zc, H: g.H }, resultado: { ...p.resultado, href: tTop.zc, Frz: tTop.Frz, VD: tTop.VD, qz: tTop.qz } }, tTop.qz);
      h1('Geometría y datos');
      B.push({ t: 'tabla', clase: 'datos', cab: null, filas: filasResumen('torre', R).slice(0, 4).map(([a, b]) => [w(a), w(b)]) });
      if (R.avisos.length) B.push({ t: 'lista', titulo: 'Avisos:', items: R.avisos.map(w) });
      B.push({ t: 'imagen', ...p.figura });
      if (p.figura3d) B.push({ t: 'imagen', ...p.figura3d });
      h1('Fuerzas estáticas por tramo');
      B.push({ t: 'p', texto: `Incisos 4.3.5.12 y 4.3.5.13, ecuación 4.3.21: F_{at} = C_{at} A_{At} q_{z}, con q_{z} a la mitad de cada tramo. A_{At} = phi b (altura del tramo), con el ancho y la solidez a la mitad del tramo (varían en línea recta de la base a la punta). C_{at}: ${w(R.tramos[0].fuente)}. Con accesorios fuera de simetría C_{ate} = C_{at} + Delta C_{at} (ec. 4.3.23), Delta C_{at} = C_{au} K_{re} K_{in} A_{a} / A_{At} (ec. 4.3.24); los simétricos suman su área a A_{At}.` });
      const cab = ['Tramo (m)', 'b (m)', 'phi', 'q_{z} (Pa)', 'C_{at}', 'Delta C_{at}', 'A (m^{2})', 'F_{at} (kN)'];
      if (d) cab.push('F_{eq} (kN)');
      B.push({ t: 'tabla', cab, numericas: cab.length - 1, filas: R.tramos.map((t) => {
        const f = [`${fmt(t.z0, 1)} a ${fmt(t.z1, 1)}`, fmt(t.b, 3), fmt(t.phi, 3), fmt(t.qz), fmt(t.Cat, 3), fmt(t.dCat, 4), fmt(t.Aef, 3), fmt(kN(t.F), 3)];
        if (d) f.push(fmt(kN(t.Feq), 3));
        return f;
      }).reverse() });
      const acc = R.tramos.flatMap((t) => t.accesorios.map((a) => [fmt(a.z, 2), a.simetrico ? 'simétrico' : w(TIPOS_ACC[a.tipo]), fmt(a.Aa, 3), a.simetrico ? '-' : fmt(a.Kre, 3), a.simetrico ? '-' : fmt(a.Kin, 4), a.simetrico ? '-' : fmt(a.dCat, 4)]));
      if (acc.length) B.push({ t: 'tabla', cab: ['z (m)', 'Accesorio', 'A_{a} (m^{2})', 'K_{re}', 'K_{in}', 'Delta C_{at}'], numericas: 4, filas: acc });
      if (R.antenas.length) {
        h1('Antenas');
        B.push({ t: 'p', texto: 'UHF, ecuación 4.3.33: F_{a} = K_{re} C_{a} A_{A} q_{z}, con K_{re} de la Tabla A.4 tomando como longitud el doble de la altura y C_{a} de la Tabla 4.3.27. Microondas, ecuaciones 4.3.34 a 4.3.36: F_{am} = G_{h} C_{a} A_{a} q_{z}, F_{sm} = G_{h} C_{s} A_{a} q_{z}, M_{m} = G_{h} C_{m} A_{a} D_{1} q_{z}, con las Tablas A.5 a A.8; aquí G_{h} = 1 (diseño de la antena y sus conexiones). Para la torre, la fuerza de cada antena en la dirección del viento se suma en su altura y, con análisis dinámico, se multiplica por F_{RRT} / (1 + 7 I_{v}).' });
        B.push({ t: 'tabla', cab: ['Antena', 'z (m)', 'q_{z} (Pa)', 'Coeficientes', 'Fuerzas'], filas: R.antenas.map((a) => a.tipo === 'uhf'
          ? [`UHF ${a.seccion}, ${fmt(a.b, 2)} x ${fmt(a.h, 2)} m`, fmt(a.z, 2), fmt(a.qz), `K_{re} ${fmt(a.Kre, 3)}, C_{a} ${fmt(a.Ca, 2)}`, `F_{a} = ${fmt(kN(a.Fa), 3)} kN`]
          : [`Microondas ${w(SUB.microondas.find(([k]) => k === a.subtipo)[1])}, D_{1} = ${fmt(a.D1, 2)} m, ${fmt(a.theta, 0)} grados`, fmt(a.z, 2), fmt(a.qz), `C_{a} ${fmt(a.Ca, 4)}, C_{s} ${fmt(a.Cs, 4)}, C_{m} ${fmt(a.Cm, 4)}`, `F_{am} = ${fmt(kN(a.Fam), 3)} kN, F_{sm} = ${fmt(kN(a.Fsm), 3)} kN, M_{m} = ${fmt(kN(a.Mm), 3)} kN m`]) });
      }
      if (d) {
        h1('Análisis dinámico (inciso 4.4.5)');
        B.push({ t: 'p', texto: `Las torres de celosía son estructuras Tipo 2. Ecuación 4.4.20: F_{eq}(z) = q_{z} / (1 + 7 I_{v}(z_{s})) C_{at} A_{At} F_{RRT}. Datos: n_{1,x} = ${fmt(d.n1, 3)} Hz, zeta = ${fmt(d.zeta, 4)}, masa total ${fmt(d.masa, 0)} kg; forma modal (z/H)^{lambda_{m}}.` });
        B.push({ t: 'tabla', clase: 'datos', cab: null, filas: filasDinamico(d).map(([a, b, c]) => [w(a), w(`${b}${c ? ` (${c})` : ''}`)]) });
      }
      h1('Cortante y momento en la base');
      const fb = [['Estático', fmt(kN(R.base.V), 2), fmt(kN(R.base.M), 2)]];
      if (d) fb.push(['Dinámico (F_{eq})', fmt(kN(R.base.Veq), 2), fmt(kN(R.base.Meq), 2)]);
      B.push({ t: 'tabla', cab: ['Caso', 'Cortante (kN)', 'Momento (kN m)'], numericas: 2, filas: fb });
    } else {
      const g = R.geometria, L = R.letrero;
      V.memoria.sitioYVelocidad(B, h1, { ...p, alturaRef: `El letrero usa q_{z} a la altura total H = ${fmt(g.H, 3)} m (inciso 4.3.5.8); el poste, q_{z} en lo alto de cada tramo (inciso 4.3.5.11).`,
        entradas: { ...p.entradas, he: g.H, H: g.H }, resultado: { ...p.resultado, href: g.H, Frz: L.Frz, VD: L.VD, qz: L.qz } }, L.qz);
      h1('Geometría y datos');
      B.push({ t: 'tabla', clase: 'datos', cab: null, filas: filasResumen('anuncio', R).slice(0, 3).map(([a, b]) => [w(a), w(b)]) });
      if (R.avisos.length) B.push({ t: 'lista', titulo: 'Avisos:', items: R.avisos.map(w) });
      B.push({ t: 'imagen', ...p.figura });
      if (p.figura3d) B.push({ t: 'imagen', ...p.figura3d });
      h1('Letrero (inciso 4.3.5.8)');
      B.push({ t: 'p', texto: `p_{n} = C_{pn} K_{P} q_{z} (ec. 4.3.11), con q_{z} = ${fmt(L.qz, 2)} Pa y K_{P} = ${fmt(L.KP, 3)}. La resultante se aplica a H - h/2 = ${fmt(L.geometria.zF, 2)} m.` });
      for (const dd of L.direcciones) B.push({ t: 'p', texto: `Viento a ${dd.theta} grados: ${w(dd.fuente)}.` });
      B.push({ t: 'tabla', cab: ['Viento', 'Parte', 'Caso', 'C_{pn}', 'p_{n} (Pa)'], numericas: 2, filas: V.letreros.filas(L).map((f) => [`${f.theta} grados`, f.parte, String(f.caso), fmt(f.Cpn, 3), fmt(f.pn)]) });
      h1('Poste (inciso 4.3.5.11)');
      B.push({ t: 'p', texto: `p_{n} = K_{re} C_{a} q_{z} (ec. 4.3.20), con K_{re} = ${fmt(R.poste.Kre, 3)} (Tabla A.4, L_{e}/b = H_{p}/D = ${fmt(g.LeB, 2)}) y b V_{D} = ${fmt(R.poste.bVD, 2)} m^{2}/s. ${w(R.poste.tramos[0].fuenteCa)}. La parte del poste detrás del letrero no se carga.` });
      B.push({ t: 'tabla', cab: ['Tramo (m)', 'q_{z} (Pa)', 'C_{a}', 'p_{n} (Pa)', 'F (kN)', ...(R.dinamico ? ['F_{eq} (kN)'] : [])], numericas: R.dinamico ? 5 : 4, filas: R.poste.tramos.map((t) => [`${fmt(t.z0, 1)} a ${fmt(t.z1, 1)}`, fmt(t.qz), fmt(t.Ca, 3), fmt(t.pn), fmt(t.F, 3), ...(R.dinamico ? [fmt(t.Feq, 3)] : [])]).reverse() });
      if (R.dinamico) {
        h1('Análisis dinámico (inciso 4.4.4.1)');
        B.push({ t: 'p', texto: `Estructura con masa concentrada (Figura 4.4.2 b): z_{s} = h_{1} + h/2, con h_{1} la altura del poste; B^{2} y las admitancias usan el largo y la altura del letrero. Periodo ${fmt(1 / R.dinamico.n1, 3)} s, zeta = ${fmt(R.dinamico.zeta, 4)}. La fuerza del letrero y la del poste se multiplican por F_{RR} / (1 + 7 I_{v}(z_{s})) (ecuación 4.4.4).` });
        B.push({ t: 'tabla', clase: 'datos', cab: null, filas: filasDinAnuncio(R.dinamico).map(([a, b, c]) => [w(a), w(`${b} (${c})`)]) });
      }
      h1('Elementos mecánicos en la base del poste');
      B.push({ t: 'p', texto: 'El poste se supone a la mitad del largo del letrero; la torsión es la fuerza del letrero por su excentricidad. Con 0 y 45 grados se suma el viento sobre el poste; con 90 grados el poste se carga en la otra dirección.' });
      B.push({ t: 'tabla', cab: ['Viento', 'F letrero (kN)', 'e (m)', 'V (kN)', 'M (kN m)', 'T (kN m)'], numericas: 5, filas: R.base.map((b) => [`${b.theta} grados${b.theta === 90 ? `, caso ${b.caso}` : ''}`, fmt(b.Fletrero, 3), fmt(b.e, 3), fmt(b.V, 2), fmt(b.M, 2), fmt(b.T, 2)]) });
    }
    h1('Notas');
    B.push({ t: 'lista', items: ['Las fuerzas son de servicio (sin factor de carga).', 'El archivo .s2k para SAP2000 lleva las mismas cargas; sus secciones son de arranque y se cambian en SAP2000.', `Cálculo hecho con la App de viento MDOC 2020, versión ${V.VERSION}.`] });
    return B;
  }

  function libro(p) {
    const R = p.res, X = V.xlsx.num;
    if (p.tipo === 'torre') {
      const g = R.geometria, d = R.dinamico;
      const hojas = [V.libros.hojaSitio(p, TITULO.torre, [['Altura H', X(g.H, 3), 'm'], ['Ancho en la base b0', X(g.b0, 3), 'm'], ['Ancho en la punta bH', X(g.bH, 3), 'm'], ['Tramos', g.n, '']])];
      const cab = ['z inferior (m)', 'z superior (m)', 'z medio (m)', 'b (m)', 'φ', 'Frz', 'VD (km/h)', 'qz (Pa)', 'Cat', 'ΔCat', 'Cate', 'AAt (m²)', 'Área con accesorios (m²)', 'Fat (kN)'];
      if (d) cab.push('Feq (kN)');
      const ft = [cab];
      for (const t of R.tramos) {
        const f = [X(t.z0, 3), X(t.z1, 3), X(t.zc, 3), X(t.b, 4), X(t.phi, 4), X(t.Frz, 4), X(t.VD, 2), X(t.qz, 2), X(t.Cat, 4), X(t.dCat, 5), X(t.Cate, 4), X(t.AAt, 4), X(t.Aef, 4), X(kN(t.F), 4)];
        if (d) f.push(X(kN(t.Feq), 4));
        ft.push(f);
      }
      hojas.push({ nombre: 'Fuerzas por tramo', filas: ft, encabezados: [0], congelar: 1 });
      if (R.antenas.length) {
        const fa = [['Antena', 'z (m)', 'qz (Pa)', 'Ca', 'Cs', 'Cm', 'Kre', 'Fa o Fam (kN)', 'Fsm (kN)', 'Mm (kN m)', 'Fuerza en la dirección del viento (kN)']];
        for (const a of R.antenas) fa.push([a.tipo === 'uhf' ? `UHF ${a.seccion}` : `Microondas ${a.subtipo}`, X(a.z, 3), X(a.qz, 2), X(a.Ca, 4), a.tipo === 'uhf' ? '' : X(a.Cs, 4), a.tipo === 'uhf' ? '' : X(a.Cm, 4), a.tipo === 'uhf' ? X(a.Kre, 4) : '',
          X(kN(a.tipo === 'uhf' ? a.Fa : a.Fam), 4), a.tipo === 'uhf' ? '' : X(kN(a.Fsm), 4), a.tipo === 'uhf' ? '' : X(kN(a.Mm), 4), X(kN(a.Fviento), 4)]);
        hojas.push({ nombre: 'Antenas', filas: fa, encabezados: [0] });
      }
      const dn = [['Concepto', 'Valor', 'Unidad']];
      dn.push(['Cortante estático en la base', X(kN(R.base.V), 3), 'kN'], ['Momento estático en la base', X(kN(R.base.M), 3), 'kN m']);
      if (d) {
        for (const [a, b, c] of filasDinamico(d)) dn.push([`${a} (${c})`, b, '']);
        dn.push(['Cortante dinámico en la base', X(kN(R.base.Veq), 3), 'kN'], ['Momento dinámico en la base', X(kN(R.base.Meq), 3), 'kN m']);
      }
      hojas.push({ nombre: 'Dinámico y base', filas: dn, encabezados: [0] });
      return V.xlsx.crear(hojas, { titulo: p.titulo });
    }
    const g = R.geometria, L = R.letrero;
    const hojas = [V.libros.hojaSitio(p, TITULO.anuncio, [['Altura total H', X(g.H, 3), 'm'], ['qz a la altura H', X(L.qz, 2), 'Pa'], ['KP', X(L.KP, 4), '']])];
    const fl = [['Viento (grados)', 'Desde (m)', 'Hasta (m)', 'Caso', 'Cpn', 'pn (Pa)']];
    for (const f of V.letreros.filas(L)) fl.push([f.theta, X(f.desde, 3), X(f.hasta, 3), f.caso, X(f.Cpn, 4), X(f.pn, 2)]);
    hojas.push({ nombre: 'Letrero', filas: fl, encabezados: [0] });
    const fp = [['z inferior (m)', 'z superior (m)', 'qz (Pa)', 'Ca', 'pn (Pa)', 'Área (m²)', 'F (kN)']];
    for (const t of R.poste.tramos) fp.push([X(t.z0, 3), X(t.z1, 3), X(t.qz, 2), X(t.Ca, 4), X(t.pn, 2), X(t.A, 4), X(t.F, 4)]);
    if (R.dinamico) { fp[0].push('Feq (kN)'); R.poste.tramos.forEach((t, i) => fp[i + 1].push(X(t.Feq, 4))); }
    hojas.push({ nombre: 'Poste', filas: fp, encabezados: [0], congelar: 1 });
    if (R.dinamico) { const fd = [['Concepto', 'Valor', 'Referencia']]; for (const [a, b, c] of filasDinAnuncio(R.dinamico)) fd.push([a, b, c]); hojas.push({ nombre: 'Dinámico', filas: fd, encabezados: [0] }); }
    const fb = [['Viento (grados)', 'Caso', 'F letrero (kN)', 'Altura (m)', 'Excentricidad (m)', 'Cortante (kN)', 'Momento (kN m)', 'Torsión (kN m)']];
    for (const b of R.base) fb.push([b.theta, b.caso, X(b.Fletrero, 4), X(b.zF, 3), X(b.e, 3), X(b.V, 3), X(b.M, 3), X(b.T, 3)]);
    hojas.push({ nombre: 'Base', filas: fb, encabezados: [0] });
    return V.xlsx.crear(hojas, { titulo: p.titulo });
  }

  const nombre = (ext, pre = '') => V.interfaz.nombreArchivo(`${pre}${$('tr-titulo').value.trim() || 'Torre'}`, ext);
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
  function s2k() {
    const n = nombre('s2k');
    const mod = ultimo.tipo === 'torre' ? V.torres.modelo(ultimo.res) : V.anuncios.modelo(ultimo.res);
    V.interfaz.descargar(n, V.sap2000.s2k(mod, { archivo: n }), 'text/plain');
  }

  V.interfaz = V.interfaz || {};
  V.interfaz.iniciarTorres = function () {
    const sel = $('an-forma');
    for (const [k, x] of Object.entries(V.chimeneas.REDONDAS)) opcion(sel, k, x.texto);
    for (const [k, x] of Object.entries(V.chimeneas.PRISMAS)) opcion(sel, k, x.texto);
    sel.value = 'circular';
    filaAccesorio({ tipo: 'cara', z: 36, b: 0.1, l: 4, cau: 1.2, ang: 90 });
    filaAccesorio({ tipo: 'uhf', z: 39, b: 0.5, l: 2, sub: 'cuadrada' });
    filaAccesorio({ tipo: 'microondas', z: 34, b: 1.2, ang: 0, sub: 'conReflector' });
    $('tr-acc-agregar').addEventListener('click', () => { filaAccesorio(); calcular(); });
    for (const el of document.querySelectorAll('#form-to input, #form-to select')) {
      if (el.closest('#tr-acc')) continue; // las filas de accesorios ponen sus propios eventos
      el.addEventListener('input', calcular); el.addEventListener('change', calcular);
    }
    $('tr-pdf').addEventListener('click', memoriaPdf);
    $('tr-word').addEventListener('click', memoriaWord);
    $('tr-excel').addEventListener('click', excel);
    $('tr-s2k').addEventListener('click', s2k);
    document.addEventListener('viento-actualizado', calcular);
    calcular();
  };
  V.interfaz.torres = { construir, libro, dibujar, filasResumen, ultimo: () => ultimo, agregarFila: filaAccesorio };
})(globalThis.Viento = globalThis.Viento || {});
