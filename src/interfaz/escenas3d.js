// Vista 3D de todas las estructuras (etapa 7, bloque 3D).
// Un solo dibujador (proyección ortogonal y algoritmo del pintor en canvas 2D, sin librerías) y una escena por
// estructura. Una escena es: { caras: [{poli, valor?, color?, alfa?}], lineas: [{a, b, color?, ancho?}],
// flechas: [{a, b, color?, texto?}], textos: [{p, texto}], titulo, unidad, leyenda, viento: [a, b] }.
// Ejes: x a lo largo, y en la dirección del viento (llega desde y negativa), z hacia arriba; metros.
// Las escenas no tocan el DOM y se prueban en Node (pruebas/escenas3d.test.js).

(function (V) {
  'use strict';

  // ───────────── Primitivas ─────────────

  /** Prisma vertical de n lados (n >= 12 se ve como cilindro) entre z0 y z1, centrado en (cx, cy). */
  function prisma(cx, cy, r, z0, z1, n, valor, opciones = {}) {
    const giro = opciones.giro ?? Math.PI / n;
    const caras = [];
    for (let i = 0; i < n; i++) {
      const a0 = giro + (2 * Math.PI * i) / n, a1 = giro + (2 * Math.PI * (i + 1)) / n;
      const p = (a, z) => [cx + r * Math.cos(a), cy + r * Math.sin(a), z];
      const v = typeof valor === 'function' ? valor((a0 + a1) / 2) : valor;
      caras.push({ poli: [p(a0, z0), p(a1, z0), p(a1, z1), p(a0, z1)], valor: v, color: opciones.color });
    }
    if (opciones.tapa) {
      const tapa = [];
      for (let i = 0; i < n; i++) { const a = giro + (2 * Math.PI * i) / n; tapa.push([cx + r * Math.cos(a), cy + r * Math.sin(a), z1]); }
      caras.push({ poli: tapa, valor: opciones.valorTapa, color: opciones.valorTapa === undefined ? opciones.colorTapa || '#d5d9e0' : undefined });
    }
    return caras;
  }

  /** Caja alineada a los ejes. */
  function caja(x0, y0, z0, x1, y1, z1, color, valor) {
    const P = (x, y, z) => [x, y, z];
    const c = (poli) => ({ poli, color, valor });
    return [
      c([P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)]), c([P(x0, y1, z0), P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0)]),
      c([P(x0, y0, z0), P(x0, y1, z0), P(x0, y1, z1), P(x0, y0, z1)]), c([P(x1, y0, z0), P(x1, y0, z1), P(x1, y1, z1), P(x1, y1, z0)]),
      c([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)]),
    ];
  }

  const flechaViento = (cx, y, z, largo) => [[cx, y - largo, z], [cx, y - 1, z]];

  // ───────────── Escenas ─────────────

  /** Chimenea o estructura de soporte: tramos coloreados con la presión (pn o Feq por área). */
  function chimenea(res) {
    const g = res.geometria;
    const lados = g.forma === 'circular' || /elipse|Red/.test(g.forma) ? 24 : g.forma === 'hexagono' ? 6 : g.forma === 'octagono' ? 8 : g.forma === 'triangulo' ? 3 : 4;
    const r = g.b / 2;
    const caras = [], flechas = [];
    const usarEq = !!res.dinamico;
    const valor = (t) => (usarEq ? t.Feq / t.A : t.pn);
    for (const t of res.tramos) caras.push(...prisma(0, 0, r, t.z0, t.z1, lados, valor(t), { giro: lados === 4 ? Math.PI / 4 : Math.PI / lados, tapa: t === res.tramos[res.tramos.length - 1], valorTapa: undefined }));
    const max = Math.max(...res.tramos.map((t) => Math.abs(valor(t))));
    for (const t of res.tramos) {
      const l = (Math.abs(valor(t)) / max) * Math.max(g.b * 2, g.H * 0.15);
      flechas.push({ a: [0, -r - l - 0.5, (t.z0 + t.z1) / 2], b: [0, -r - 0.3, (t.z0 + t.z1) / 2], color: '#1b5fa8' });
    }
    return { caras, flechas, lineas: [], textos: [{ p: [0, 0, g.H + g.b * 0.6], texto: `H = ${g.H} m` }], titulo: `Chimenea: ${usarEq ? 'Feq / área (dinámico)' : 'pn = Kre Ca qz'} por tramo`, unidad: 'Pa', leyenda: usarEq ? 'Fuerza estática equivalente entre el área de cada tramo' : 'Presión neta de arrastre de cada tramo', viento: null };
  }

  /** Silo o tanque: pared con pe(β) alrededor (Cpe = Ks Cpc) y techo con las zonas A y B. */
  function silo(res) {
    const g = res.geometria, r = g.b / 2, z0 = g.elevacion, z1 = g.elevacion + g.he;
    const pared = res.pared;
    // β desde la dirección de donde llega el viento (lado y negativo, ángulo -90°).
    const peDe = (a) => {
      let beta = Math.abs((((a + Math.PI / 2) * 180) / Math.PI + 540) % 360 - 180);
      const i = Math.min(pared.length - 2, Math.floor(beta / 15));
      const u = (beta - pared[i].beta) / (pared[i + 1].beta - pared[i].beta);
      return pared[i].pe + (pared[i + 1].pe - pared[i].pe) * u;
    };
    const n = 36;
    const caras = prisma(0, 0, r, z0, z1, n, peDe, { giro: 0 });
    const lineas = [];
    if (res.techo && g.techo === 'cerrado') {
      const hc = g.hc || 0, zc = z1 + hc;
      const zonaA = res.techo.zonas.find((z) => z.zona === 'A'), zonaB = res.techo.zonas.find((z) => z.zona === 'B');
      for (let i = 0; i < n; i++) {
        const a0 = (2 * Math.PI * i) / n, a1 = (2 * Math.PI * (i + 1)) / n;
        const p0 = [r * Math.cos(a0), r * Math.sin(a0), z1], p1 = [r * Math.cos(a1), r * Math.sin(a1), z1];
        // Zona A: 0.6 b desde el borde de barlovento (y = -r); se parte cada gajo en la línea y = -r + 0.6 b.
        const yc = -r + 0.6 * g.b;
        const tri = [p0, p1, [0, 0, zc]];
        const enA = V.vista3d.recortar(tri, (q) => yc - q[1]);
        const enB = V.vista3d.recortar(tri, (q) => q[1] - yc);
        if (enA.length >= 3) caras.push({ poli: enA, valor: zonaA.pe });
        if (enB.length >= 3) caras.push({ poli: enB, valor: zonaB.pe });
      }
    } else if (res.techo === null && g.techo !== 'abierto') {
      const tapa = []; for (let i = 0; i < n; i++) tapa.push([r * Math.cos((2 * Math.PI * i) / n), r * Math.sin((2 * Math.PI * i) / n), z1]);
      caras.push({ poli: tapa, color: '#d5d9e0' });
    }
    if (z0 > 0) for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + (k * Math.PI) / 2; lineas.push({ a: [0.8 * r * Math.cos(a), 0.8 * r * Math.sin(a), 0], b: [0.8 * r * Math.cos(a), 0.8 * r * Math.sin(a), z0], ancho: 3, color: '#4b5563' }); }
    return { caras, lineas, flechas: [], textos: [], titulo: 'Silo o tanque: pe de la pared (Ks Cpc qz) y zonas A y B del techo', unidad: 'Pa', leyenda: 'Presión exterior sobre cada superficie', viento: flechaViento(0, -r, z0 + g.he / 2, Math.max(g.b, 6)) };
  }

  /** Zonas de un letrero (presión neta por zona) como caras sobre el plano y = 0. */
  function panelLetrero(L, theta, caso, x0, extra = 1) {
    const g = L.geometria, d = L.direcciones.find((x) => x.theta === theta) || L.direcciones[0];
    const zb = g.H - (g.tipo === 'muro' ? g.H : g.h);
    return d.zonas.map((z) => ({ poli: [[x0 + z.desde, 0, zb], [x0 + z.hasta, 0, zb], [x0 + z.hasta, 0, g.H], [x0 + z.desde, 0, g.H]], valor: z.pn[Math.min(caso, z.pn.length - 1)] * extra }));
  }

  /** Letrero o muro aislado: zonas de pn con la dirección y el caso elegidos; postes del modelo. */
  function letrero(L, theta = 0, caso = 0) {
    const g = L.geometria;
    const caras = panelLetrero(L, theta, caso, 0);
    const lineas = [];
    if (g.tipo !== 'muro') {
      const zb = g.H - g.h;
      for (const x of [g.b * 0.2, g.b * 0.8]) lineas.push({ a: [x, 0.05, 0], b: [x, 0.05, zb + g.h * 0.5], ancho: 4, color: '#4b5563' });
    }
    const viento = theta === 90 ? [[-g.b * 0.4 - 2, 0, g.H - g.h / 2], [-1, 0, g.H - g.h / 2]] : flechaViento(g.b / 2, 0, g.H - (g.tipo === 'muro' ? g.H : g.h) / 2, Math.max(4, g.b * 0.3));
    return { caras, lineas, flechas: [], textos: [], titulo: `${g.tipo === 'muro' ? 'Muro' : 'Letrero'}: pn por zona con viento a ${theta}°${theta === 90 ? `, caso ${caso + 1}` : ''}`, unidad: 'Pa', leyenda: 'Presión neta (positiva: empuja la cara de barlovento)', viento };
  }

  /** Anuncio espectacular: letrero sobre el poste, con la presión del letrero (con Feq si hay dinámico) y la del poste. */
  function anuncio(A, theta = 0, caso = 0) {
    const g = A.geometria, k = A.dinamico ? A.dinamico.amplif : 1;
    const r = g.D / 2;
    const caras = panelLetrero(A.letrero, theta, caso, -g.b / 2, k).map((c) => ({ ...c, poli: c.poli.map(([x, , z]) => [x, -r - 0.3, z]) }));
    const lados = g.forma === 'circular' ? 20 : 4;
    for (const t of A.poste.tramos) caras.push(...prisma(0, 0, r, t.z0, t.z1, lados, (A.dinamico ? t.Feq : t.F) * 1000 / t.A, { giro: Math.PI / 4 }));
    caras.push(...prisma(0, 0, r, g.Hp, g.H - g.h / 2, lados, undefined, { color: '#9aa3b2', giro: Math.PI / 4 }));
    const viento = theta === 90 ? [[-g.b / 2 - 4, -r, g.H - g.h / 2], [-g.b / 2 - 1, -r, g.H - g.h / 2]] : flechaViento(0, -r - 0.3, g.H - g.h / 2, Math.max(5, g.b * 0.3));
    return { caras, lineas: [], flechas: [], textos: [], titulo: `Anuncio espectacular: ${A.dinamico ? 'Feq / área' : 'presión neta'} con viento a ${theta}°`, unidad: 'Pa', leyenda: 'Presión neta del letrero y del poste', viento };
  }

  /** Torre de celosía: barras del modelo de SAP2000 y la cara de barlovento de cada tramo coloreada con la fuerza por área. */
  function torre(res) {
    const m = V.torres.modelo(res);
    const lineas = m.barras.map((b) => {
      const I = m.nudos[b.i - 1], J = m.nudos[b.j - 1];
      return { a: [I.x, I.y, I.z], b: [J.x, J.y, J.z], color: b.seccion === 'PATA' ? '#1f2937' : '#6b7280', ancho: b.seccion === 'PATA' ? 2.2 : 1 };
    });
    const g = res.geometria, usar = res.dinamico ? 'Feq' : 'F';
    const caras = res.tramos.map((t) => {
      const b0 = g.b0 + ((g.bH - g.b0) * t.z0) / g.H, b1 = g.b0 + ((g.bH - g.b0) * t.z1) / g.H;
      const y0 = g.seccion === 'triangular' ? -b0 / Math.sqrt(3) / 2 : g.direccion === 'esquina' ? -b0 / Math.SQRT2 : -b0 / 2;
      const y1 = g.seccion === 'triangular' ? -b1 / Math.sqrt(3) / 2 : g.direccion === 'esquina' ? -b1 / Math.SQRT2 : -b1 / 2;
      const w0 = g.direccion === 'esquina' && g.seccion !== 'triangular' ? b0 / Math.SQRT2 : b0 / 2, w1 = g.direccion === 'esquina' && g.seccion !== 'triangular' ? b1 / Math.SQRT2 : b1 / 2;
      return { poli: [[-w0, y0 - 0.05, t.z0], [w0, y0 - 0.05, t.z0], [w1, y1 - 0.05, t.z1], [-w1, y1 - 0.05, t.z1]], valor: t[usar] / (t.b * (t.z1 - t.z0)), alfa: 0.45 };
    });
    for (const a of res.antenas || []) {
      const b = g.b0 + ((g.bH - g.b0) * a.z) / g.H, ancho = a.tipo === 'uhf' ? a.b : a.D1;
      const alto = a.tipo === 'uhf' ? a.h : a.D1;
      caras.push(...caja(b / 2, -ancho / 2, a.z - alto / 2, b / 2 + 0.3, ancho / 2, a.z + alto / 2, '#dc2626'));
    }
    return { caras, lineas, flechas: [], textos: [], titulo: `Torre: barras y ${res.dinamico ? 'Feq' : 'Fat'} por m² de cara de barlovento en cada tramo`, unidad: 'Pa', leyenda: 'Fuerza del tramo entre el área total de su cara (b × altura del tramo)', viento: flechaViento(0, -g.b0 / 2 - 0.5, g.H * 0.4, Math.max(4, g.b0)) };
  }

  /** Nave de claros múltiples: cada superficie de la sección extruida a lo largo, con su pz. */
  function multiples(res, theta = 0, k = 0, caso = 0) {
    const g = res.geometria;
    const d = res.direcciones.find((x) => x.theta === theta) || res.direcciones[0];
    const kk = Math.min(k, d.Cpi.length - 1);
    const pz = (s) => (s.perfil ? s.perfil[s.perfil.length - 1].pz[kk] : s.zonas[0].pz[Math.min(caso, s.zonas[0].pz.length - 1)][kk]);
    const caras = [];
    const seccion = d.superficies.filter((s) => s.i !== undefined).sort((a, b) => a.i - b.i);
    // Con viento a 90° las superficies de la sección tienen zonas a lo largo (desde la cabecera de barlovento, x = 0).
    for (const s of seccion) {
      const zonas = !s.perfil && s.zonas.length > 1 ? s.zonas : null;
      if (!zonas) { caras.push({ poli: [[0, s.y0, s.z0], [g.largo, s.y0, s.z0], [g.largo, s.y1, s.z1], [0, s.y1, s.z1]], valor: pz(s) }); continue; }
      for (const z of zonas) {
        const x0 = Math.min(z.desde, g.largo), x1 = Math.min(z.hasta ?? g.largo, g.largo);
        if (x1 - x0 < 1e-9) continue;
        caras.push({ poli: [[x0, s.y0, s.z0], [x1, s.y0, s.z0], [x1, s.y1, s.z1], [x0, s.y1, s.z1]], valor: z.pz[Math.min(caso, z.pz.length - 1)][kk] });
      }
    }
    // Cabeceras: contorno de la sección (gris si no es barlovento ni sotavento en esta dirección).
    const contorno = [[0, 0]]; for (const s of seccion) { contorno.push([s.y0, s.z0]); contorno.push([s.y1, s.z1]); } contorno.push([g.ancho, 0]);
    const limpio = contorno.filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1e-6);
    for (const x of [0, g.largo]) {
      const cab = d.superficies.find((s) => s.tipo === 'cabecera' && s.muro === (x === 0 ? 2 : 4));
      const v = cab ? cab.zonas[0].pz[Math.min(caso, cab.zonas[0].pz.length - 1)][kk] : undefined;
      caras.push({ poli: limpio.map(([y, z]) => [x, y, z]), valor: theta === 0 ? undefined : v, color: theta === 0 ? '#e5e7eb' : undefined });
    }
    const viento = theta === 0 ? flechaViento(g.largo / 2, 0, g.he / 2, Math.max(8, g.ancho * 0.2)) : [[-Math.max(8, g.largo * 0.2), g.ancho / 2, g.he / 2], [-1, g.ancho / 2, g.he / 2]];
    return { caras, lineas: [], flechas: [], textos: [], titulo: `Claros múltiples: pz con viento a ${theta}°, Cpi = ${d.Cpi[kk].toFixed(2)}`, unidad: 'Pa', leyenda: 'Presión neta pz sobre cada superficie', viento };
  }

  /** Techo aislado o toldo: mitades de barlovento y sotavento con pb y ps del caso elegido. */
  function aislado(res, caso = 0) {
    const g = res.geometria;
    const d = res.direcciones.find((x) => x.theta === 0 && x.casos && x.casos.length) || res.direcciones.find((x) => x.casos && x.casos.length);
    const c = d ? d.casos[Math.min(caso, d.casos.length - 1)] : { pn: undefined };
    const caras = [], lineas = [];
    const ancho = g.b, fondo = g.d;
    const pn = (lado) => (c.pb !== undefined ? (lado === 'b' ? c.pb : c.ps) : c.pn);
    const conColor = (cara) => (Number.isFinite(cara.valor) ? cara : { ...cara, valor: undefined, color: '#d5d9e0' });
    if (res.tipo === 'toldo') {
      const H = g.hEdificio, hc = g.hc;
      caras.push(...caja(0, fondo, 0, ancho, fondo + Math.max(6, fondo), H, '#e5e7eb'));
      caras.push(conColor({ poli: [[0, 0, hc], [ancho, 0, hc], [ancho, fondo, hc], [0, fondo, hc]], valor: pn('b') }));
      for (const x of [0, ancho]) if (g.tipo === 'libre') lineas.push({ a: [x, 0, 0], b: [x, 0, hc], ancho: 3, color: '#4b5563' });
      return { caras, lineas, flechas: [], textos: [], titulo: `Toldo: pn del caso ${caso + 1} con viento a 0°`, unidad: 'Pa', leyenda: 'Presión neta (positiva: hacia abajo)', viento: flechaViento(ancho / 2, 0, hc / 2, 4) };
    }
    const he = g.he, H = g.H;
    let planos;
    if (g.forma === '2 aguas') planos = [[[0, 0, he], [ancho, 0, he], [ancho, fondo / 2, H], [0, fondo / 2, H]], [[0, fondo / 2, H], [ancho, fondo / 2, H], [ancho, fondo, he], [0, fondo, he]]];
    else if (g.forma === 'invertido') planos = [[[0, 0, H], [ancho, 0, H], [ancho, fondo / 2, he], [0, fondo / 2, he]], [[0, fondo / 2, he], [ancho, fondo / 2, he], [ancho, fondo, H], [0, fondo, H]]];
    else { const zm = (he + H) / 2; planos = [[[0, 0, he], [ancho, 0, he], [ancho, fondo / 2, zm], [0, fondo / 2, zm]], [[0, fondo / 2, zm], [ancho, fondo / 2, zm], [ancho, fondo, H], [0, fondo, H]]]; }
    caras.push(conColor({ poli: planos[0], valor: pn('b') }), conColor({ poli: planos[1], valor: pn('s') }));
    for (const x of [0, ancho]) for (const y of [0, fondo]) { const z = planos[y === 0 ? 0 : 1][y === 0 ? 0 : 3][2]; lineas.push({ a: [x, y, 0], b: [x, y, z], ancho: 3, color: '#4b5563' }); }
    return { caras, lineas, flechas: [], textos: [], titulo: `Techo aislado ${g.forma}: pb y ps del caso ${caso + 1} con viento a 0°`, unidad: 'Pa', leyenda: 'Presión neta (positiva: hacia abajo)', viento: flechaViento(ancho / 2, 0, he / 2, Math.max(4, fondo * 0.4)) };
  }

  /** Elemento individual, estructura abierta o bandera. */
  function elemento(tipo, r) {
    if (tipo === 'bandera') {
      const zf = r.H - r.hb, lf = r.Lf;
      const poli = r.forma === 'triangular' ? [[0, 0, zf], [lf, 0, zf + r.hb / 2], [0, 0, r.H]] : [[0, 0, zf], [lf, 0, zf], [lf, 0, r.H], [0, 0, r.H]];
      return { caras: [{ poli, valor: r.Cpn * r.qz }], lineas: [{ a: [0, 0, 0], b: [0, 0, r.H + 0.3], ancho: 4, color: '#4b5563' }], flechas: [], textos: [], titulo: 'Bandera: Cpn qz sobre la tela', unidad: 'Pa', leyenda: 'Presión neta de la bandera', viento: [[-4, 0, r.H - r.hb / 2], [-0.5, 0, r.H - r.hb / 2]] };
    }
    if (tipo === 'abierta') {
      const caras = [], lineas = [];
      r = { ...r, zBase: r.z - r.b / 2, s: (r.sigma || 1) * r.b };
      for (let k = 0; k < r.n; k++) {
        const y = k * (r.s || r.b);
        caras.push({ poli: [[0, y, r.zBase], [r.Lec, y, r.zBase], [r.Lec, y, r.zBase + r.b], [0, y, r.zBase + r.b]], valor: (k === 0 ? r.F1 : r.Fsiguiente ?? r.F1) / (r.b * r.Lec), alfa: 0.5 });
        const pan = Math.max(2, Math.round((r.Lec / r.b) * 3));
        for (let i = 0; i <= pan; i++) { const x = (r.Lec * i) / pan; lineas.push({ a: [x, y, r.zBase], b: [x, y, r.zBase + r.b], color: '#1f2937' }); if (i < pan) lineas.push({ a: [x, y, r.zBase + r.b], b: [x + r.Lec / pan, y, r.zBase], color: '#1f2937' }); }
        lineas.push({ a: [0, y, r.zBase], b: [r.Lec, y, r.zBase], color: '#1f2937' }, { a: [0, y, r.zBase + r.b], b: [r.Lec, y, r.zBase + r.b], color: '#1f2937' });
      }
      return { caras, lineas, flechas: [], textos: [], titulo: 'Estructura abierta: fuerza de cada plano entre su área total', unidad: 'Pa', leyenda: 'Fuerza entre el área total (b × Lec)', viento: flechaViento(r.Lec / 2, 0, r.zBase + r.b / 2, Math.max(3, r.Lec * 0.3)) };
    }
    // Elemento: barra de largo Le inclinada θm respecto al viento, en planta, a la altura z.
    const a = ((90 - r.thetaM) * Math.PI) / 180; // eje del miembro respecto a x
    const ux = Math.cos(a), uy = Math.sin(a), L = r.Le, b = r.b;
    const p = (s, t, h) => [s * ux - t * uy, s * uy + t * ux, r.z + h];
    const q = r.tipo === 'arrastre' ? r.Fa / (r.b * r.Le) : r.Fx / r.b;
    const caras = [];
    const s0 = -L / 2, s1 = L / 2, t0 = -b / 2, t1 = b / 2, h0 = -b / 2, h1 = b / 2;
    caras.push({ poli: [p(s0, t0, h0), p(s1, t0, h0), p(s1, t0, h1), p(s0, t0, h1)], valor: q });
    caras.push({ poli: [p(s0, t1, h0), p(s0, t1, h1), p(s1, t1, h1), p(s1, t1, h0)], color: '#d5d9e0' });
    caras.push({ poli: [p(s0, t0, h1), p(s1, t0, h1), p(s1, t1, h1), p(s0, t1, h1)], color: '#e5e7eb' });
    caras.push({ poli: [p(s0, t0, h0), p(s0, t1, h0), p(s0, t1, h1), p(s0, t0, h1)], color: '#d5d9e0' }, { poli: [p(s1, t0, h0), p(s1, t0, h1), p(s1, t1, h1), p(s1, t1, h0)], color: '#d5d9e0' });
    return { caras, lineas: [], flechas: [], textos: [{ p: [0, 0, r.z + Math.max(b, L * 0.08) + 0.3], texto: `θm = ${r.thetaM}°` }], titulo: 'Elemento individual: fuerza por área expuesta', unidad: 'Pa', leyenda: 'Fuerza del elemento entre b × Le', viento: [[0, -L * 0.6, r.z], [0, -b - 0.2, r.z]] };
  }

  // ───────────── Dibujo ─────────────

  function puntos(esc) {
    const P = [];
    for (const c of esc.caras) P.push(...c.poli);
    for (const l of esc.lineas || []) P.push(l.a, l.b);
    for (const f of esc.flechas || []) P.push(f.a, f.b);
    if (esc.viento) P.push(...esc.viento);
    return P;
  }

  /** Dibuja la escena en el canvas con la vista { giro, elevacion } (grados). */
  function dibujar(canvas, esc, vista = { giro: -35, elevacion: 22 }) {
    const ctx = canvas.getContext('2d');
    const Wc = canvas.width, Hc = canvas.height;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, Wc, Hc);
    const P = puntos(esc);
    if (!P.length) return { max: 0, caras: 0 };
    const min = [0, 1, 2].map((k) => Math.min(...P.map((p) => p[k]))), maxP = [0, 1, 2].map((k) => Math.max(...P.map((p) => p[k])));
    const c = min.map((v, k) => (v + maxP[k]) / 2);
    const az = (vista.giro * Math.PI) / 180, el = (vista.elevacion * Math.PI) / 180;
    const proyectar = ([x, y, z]) => {
      const X = x - c[0], Y = y - c[1], Z = z - c[2];
      const u = X * Math.cos(az) + Y * Math.sin(az);
      const s = X * Math.sin(az) - Y * Math.cos(az);
      return [u, Z * Math.cos(el) - s * Math.sin(el), Z * Math.sin(el) + s * Math.cos(el)];
    };
    const pr = P.map(proyectar);
    const u0 = Math.min(...pr.map((p) => p[0])), u1 = Math.max(...pr.map((p) => p[0]));
    const v0 = Math.min(...pr.map((p) => p[1])), v1 = Math.max(...pr.map((p) => p[1]));
    const zona = { x: 20, y: 40, w: Wc - 40, h: Hc - 110 };
    const e = Math.min(zona.w / Math.max(u1 - u0, 1e-6), zona.h / Math.max(v1 - v0, 1e-6)) * 0.92;
    const pantalla = (p3) => { const [u, v] = proyectar(p3); return [zona.x + zona.w / 2 + (u - (u0 + u1) / 2) * e, zona.y + zona.h / 2 - (v - (v0 + v1) / 2) * e]; };
    const valores = esc.caras.filter((x) => Number.isFinite(x.valor)).map((x) => Math.abs(x.valor));
    const max = Math.max(1e-9, ...valores);
    // Piso.
    ctx.strokeStyle = '#e1e5eb'; ctx.lineWidth = 1;
    const s = Math.max(maxP[0] - min[0], maxP[1] - min[1]) * 0.7 + 2;
    const piso = [[c[0] - s, c[1] - s, 0], [c[0] + s, c[1] - s, 0], [c[0] + s, c[1] + s, 0], [c[0] - s, c[1] + s, 0]].map(pantalla);
    ctx.beginPath(); piso.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = '#f6f7f9'; ctx.fill(); ctx.stroke();
    // Caras y líneas juntas, por profundidad.
    const items = [];
    for (const f of esc.caras) items.push({ t: 'c', f, z: f.poli.reduce((a, p) => a + proyectar(p)[2], 0) / f.poli.length });
    for (const l of esc.lineas || []) items.push({ t: 'l', l, z: (proyectar(l.a)[2] + proyectar(l.b)[2]) / 2 + 1e-3 });
    items.sort((a, b) => a.z - b.z);
    ctx.lineJoin = 'round';
    for (const it of items) {
      if (it.t === 'c') {
        const f = it.f;
        ctx.beginPath(); f.poli.forEach((p, i) => { const [x, y] = pantalla(p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.closePath();
        ctx.fillStyle = Number.isFinite(f.valor) ? V.vista3d.colorPresion(f.valor, max) : f.color || '#d5d9e0';
        ctx.globalAlpha = f.alfa ?? 0.95; ctx.fill(); ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(29,35,48,0.35)'; ctx.lineWidth = 0.7; ctx.stroke();
      } else {
        const [x1, y1] = pantalla(it.l.a), [x2, y2] = pantalla(it.l.b);
        ctx.strokeStyle = it.l.color || '#1f2937'; ctx.lineWidth = it.l.ancho || 1.2;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
    }
    const flecha = (a3, b3, color, texto) => {
      const [ax, ay] = pantalla(a3), [bx, by] = pantalla(b3);
      ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      const ang = Math.atan2(by - ay, bx - ax);
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - 10 * Math.cos(ang - 0.4), by - 10 * Math.sin(ang - 0.4)); ctx.lineTo(bx - 10 * Math.cos(ang + 0.4), by - 10 * Math.sin(ang + 0.4)); ctx.closePath(); ctx.fill();
      if (texto) { ctx.font = '12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(texto, ax, ay - 8); }
    };
    for (const f of esc.flechas || []) flecha(f.a, f.b, f.color || '#1b5fa8', f.texto);
    if (esc.viento) flecha(esc.viento[0], esc.viento[1], '#1b5fa8', 'Viento');
    ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = '#1d2330'; ctx.textAlign = 'center';
    for (const t of esc.textos || []) { const [x, y] = pantalla(t.p); ctx.fillText(t.texto, x, y); }
    // Título y escala.
    ctx.textAlign = 'left'; ctx.font = '600 14px system-ui, sans-serif'; ctx.fillStyle = '#1d2330';
    ctx.fillText(esc.titulo || '', 20, 24);
    if (valores.length) {
      const ly = Hc - 46, lw = Math.min(360, Wc - 220), lx = 20;
      for (let i = 0; i < lw; i++) { ctx.fillStyle = V.vista3d.colorPresion(-max + (2 * max * i) / lw, max); ctx.fillRect(lx + i, ly, 1, 14); }
      ctx.strokeStyle = '#c9ced8'; ctx.lineWidth = 1; ctx.strokeRect(lx, ly, lw, 14);
      ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = '#1d2330';
      const f0 = (x) => Math.round(x).toLocaleString('es-MX');
      ctx.fillText(`${f0(-max)} ${esc.unidad || ''}`, lx, ly + 30);
      ctx.textAlign = 'right'; ctx.fillText(`${f0(max)} ${esc.unidad || ''}`, lx + lw, ly + 30);
      ctx.textAlign = 'center'; ctx.fillText('0', lx + lw / 2, ly + 30);
      ctx.textAlign = 'left'; ctx.fillStyle = '#5b6475'; ctx.fillText(esc.leyenda || '', lx + lw + 16, ly + 11);
      ctx.fillText('Arrastra para girar', lx + lw + 16, ly + 29);
    }
    return { max, caras: esc.caras.length };
  }

  /** Muestra la escena en el canvas y deja girarla arrastrando (con el ratón o el dedo). */
  function mostrar(canvas, esc) {
    if (!canvas) return;
    if (!canvas._v3) {
      const st = (canvas._v3 = { vista: { giro: -35, elevacion: 22 }, esc: null, arr: null });
      canvas.addEventListener('pointerdown', (ev) => { st.arr = { x: ev.clientX, y: ev.clientY, g: st.vista.giro, e: st.vista.elevacion }; canvas.setPointerCapture(ev.pointerId); });
      canvas.addEventListener('pointermove', (ev) => {
        if (!st.arr || !st.esc) return;
        st.vista.giro = st.arr.g + (ev.clientX - st.arr.x) * 0.5;
        st.vista.elevacion = Math.max(-10, Math.min(85, st.arr.e + (ev.clientY - st.arr.y) * 0.4));
        dibujar(canvas, st.esc, st.vista);
      });
      const fin = () => { st.arr = null; };
      canvas.addEventListener('pointerup', fin); canvas.addEventListener('pointercancel', fin);
    }
    canvas._v3.esc = esc;
    if (esc) dibujar(canvas, esc, canvas._v3.vista);
    else { const c = canvas.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height); }
  }

  /** Dibuja la escena en un canvas nuevo con la vista inicial y devuelve la figura para la memoria. */
  function figura(esc, titulo) {
    const c = document.createElement('canvas'); c.width = 1000; c.height = 560;
    dibujar(c, esc, { giro: -35, elevacion: 22 });
    return { titulo, png: V.vista3d.png(c), ancho: c.width, alto: c.height };
  }

  V.escenas3d = { prisma, caja, chimenea, silo, letrero, anuncio, torre, multiples, aislado, elemento, dibujar, mostrar, figura, puntos };
})(globalThis.Viento = globalThis.Viento || {});
