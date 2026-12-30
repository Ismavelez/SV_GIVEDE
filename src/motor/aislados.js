// Techos aislados y toldos (etapa 6, bloque 2).
// MDOC CFE Diseño por Viento 2020:
//   inciso 4.3.5.5 (techos aislados): pn = Cpn·KA·KL·qz (ec. 4.3.7), KA = 1, Tablas 4.3.12(a), 4.3.12(b), 4.3.13 y
//     4.3.14, Figura 4.3.12; cada mitad (barlovento y sotavento) con su coeficiente; KL de la Tabla 4.3.15.
//   inciso 4.3.5.6 (toldos y cubiertas adyacentes, γ <= 10°): pn = Cpn·KA·KL·qz (ec. 4.3.8), Tablas 4.3.16(a) y (b).
// Convención de signos de la Figura 4.3.12: pn positiva empuja la cara superior hacia abajo.
//
// Geometría del techo aislado: d es la dimensión normal a la cumbrera (a lo largo del viento a 0°), b la paralela.
//   1 agua: borde alto (H) del lado de barlovento a 0° y bajo (he) a sotavento (Figura 4.3.12(a), como el Sistema Viento).
//   2 aguas: bordes en he y cumbrera en H a la mitad.  Invertido: bordes en H y valle en he a la mitad.
//
// Requiere: errores.js, validar.js, interpolar.js, velocidad.js, presion.js, datos/tablas-mdoc.js.

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const val = V.validar;
  const T = () => V.datos;

  // ───────────── Tablas ─────────────
  // Cada celda: [caso 1, caso 2] o [valor] si es único. Columnas: libre (pb, ps) y obstruido (pb, ps).
  const T4312a = {
    0: { gammas: [0, 15, 30],
      libre: { pb: [[-0.3, 0.4], [-1.0], [-2.2]], ps: [[-0.4, 0.0], [-0.6, 0.0], [-1.1, -0.2]] },
      obstruido: { pb: [[-1.0, 0.4], [-1.5], [-2.7]], ps: [[-0.8, 0.4], [-1.0, 0.2], [-1.3, 0.0]] } },
    180: { gammas: [0, 15, 30],
      libre: { pb: [[-0.3, 0.4], [0.8], [1.6]], ps: [[-0.4, 0.0], [0.4], [0.8]] },
      obstruido: { pb: [[-1.0, 0.4], [0.8], [1.6]], ps: [[-0.8, 0.4], [-0.2], [0.0]] } },
  };
  const T4313 = { gammas: [0, 15, 22.5, 30],
    libre: { pb: [[-0.3, 0.4], [-0.3, 0.4], [-0.3, 0.6], [-0.3, 0.8]], ps: [[-0.4, 0.0], [-0.4, 0.0], [-0.6, 0.0], [-0.7, 0.0]] },
    obstruido: { pb: [[-1.2], [-1.2], [-0.9], [-0.5]], ps: [[-0.9], [-0.9], [-1.1], [-1.3]] } };
  const T4314 = { gammas: [7.5, 15, 22.5, 30],
    libre: { pb: [[-0.6, 0.4], [-0.6, 0.4], [-0.7, 0.3], [-0.7, 0.3]], ps: [[0.3], [0.5], [0.7], [0.9]] },
    obstruido: { pb: [[-0.7], [-0.8], [-1.0], [-1.2]], ps: [[-0.3], [-0.2], [-0.2], [-0.2]] } };

  /**
   * Interpolación lineal de la nota 2 de las Tablas 4.3.12 a 4.3.14: solo entre valores del mismo signo; si cambian
   * de signo se interpola cada uno con cero y se conservan los dos resultados. Devuelve una lista de valores.
   */
  function interpSigno(a, b, t) {
    if (t <= 0) return [a];
    if (t >= 1) return [b];
    if (a * b >= 0) return [a + (b - a) * t];
    return [a * (1 - t), b * t];
  }

  /** Valores posibles de una celda [casos] entre dos filas de la tabla. */
  function celdaEntre(c0, c1, t) {
    const n = Math.max(c0.length, c1.length);
    const salida = [];
    for (let k = 0; k < n; k++) {
      const a = c0[Math.min(k, c0.length - 1)], b = c1[Math.min(k, c1.length - 1)];
      for (const v of interpSigno(a, b, t)) if (!salida.some((x) => Math.abs(x - v) < 1e-12)) salida.push(v);
    }
    return salida;
  }

  /** Cpb y Cps posibles para la inclinación γ con la tabla y la columna dadas (libre u obstruido). */
  function coeficientesTabla(tab, col, gamma) {
    const g = tab.gammas;
    const gg = Math.min(Math.max(gamma, g[0]), g[g.length - 1]);
    let i = g.findIndex((x, k) => k < g.length - 1 && gg >= x && gg <= g[k + 1]);
    if (i < 0) i = g.length - 2;
    const t = (gg - g[i]) / (g[i + 1] - g[i]);
    return { pb: celdaEntre(tab[col].pb[i], tab[col].pb[i + 1], t), ps: celdaEntre(tab[col].ps[i], tab[col].ps[i + 1], t) };
  }

  /**
   * Coeficientes con la obstrucción (porcentaje del área transversal): hasta 50 % libre, desde 75 % obstruido y en
   * medio se interpola con la misma regla de signos (nota 5).
   */
  function coeficientesObstruccion(tab, gamma, obstruccion) {
    const L = coeficientesTabla(tab, 'libre', gamma), O = coeficientesTabla(tab, 'obstruido', gamma);
    if (obstruccion <= 50) return L;
    if (obstruccion >= 75) return O;
    const t = (obstruccion - 50) / 25;
    const mezcla = (a, b) => {
      const s = [];
      for (const x of a) for (const y of b) for (const v of interpSigno(x, y, t)) if (!s.some((z) => Math.abs(z - v) < 1e-12)) s.push(v);
      return s;
    };
    return { pb: mezcla(L.pb, O.pb), ps: mezcla(L.ps, O.ps) };
  }

  /** Casos de diseño: el más negativo y el más positivo de cada mitad, combinados (se revisan todas las parejas). */
  function casos(c) {
    const extremos = (l) => [...new Set([Math.min(...l), Math.max(...l)])];
    const pb = extremos(c.pb), ps = extremos(c.ps);
    const lista = [];
    for (const b of pb) for (const s of ps) lista.push({ Cpb: b, Cps: s });
    return lista;
  }

  // ───────────── Techo aislado ─────────────

  const FORMAS = ['1 agua', '2 aguas', 'invertido'];

  function geometria(g) {
    if (!FORMAS.includes(g.forma)) throw new EntradaInvalida('forma', 'debe ser "1 agua", "2 aguas" o "invertido"');
    const d = val.positivo('ancho d (normal a la cumbrera)', g.d);
    const b = val.positivo('largo b (paralelo a la cumbrera)', g.b);
    const he = val.positivo('altura del borde bajo', g.he);
    const H = val.positivo('altura del borde alto', g.H);
    if (H < he) throw new EntradaInvalida('H', `no puede ser menor que la altura baja (${he} m)`);
    const recorrido = g.forma === '1 agua' ? d : d / 2;
    const gamma = (Math.atan((H - he) / recorrido) * 180) / Math.PI;
    if (g.forma === 'invertido' && gamma < 1e-9) throw new EntradaInvalida('H', 'un techo invertido necesita los bordes más altos que el valle');
    if (gamma > 30 + 1e-9) throw new EntradaInvalida('H', `la inclinación (${gamma.toFixed(1)}°) pasa de 30°, el límite de las Tablas 4.3.12 a 4.3.14`);
    const obstruccion = g.obstruccion ? val.noNegativo('obstrucción', g.obstruccion) : 0;
    if (obstruccion > 100) throw new EntradaInvalida('obstrucción', 'debe ser un porcentaje de 0 a 100');
    const href = (he + H) / 2;
    return { forma: g.forma, d, b, he, H, gamma, href, obstruccion };
  }

  /** Zonas de la Tabla 4.3.12(b) a lo largo de la dirección del viento (distancias desde la arista de barlovento). */
  function zonas4312b(href, largo, obstruccion) {
    const c0 = coeficientesObstruccion(T4312a[0], 0, obstruccion);
    const resto = obstruccion >= 75 ? [-0.4, 0.2] : obstruccion <= 50 ? [-0.2, 0.2] : [-0.2 - 0.2 * (obstruccion - 50) / 25, 0.2];
    return [
      { desde: 0, hasta: Math.min(href, largo), Cpn: c0.pb, nota: 'Cpb de la Tabla 4.3.12(a) con γ = 0°' },
      { desde: href, hasta: Math.min(2 * href, largo), Cpn: c0.ps, nota: 'Cps de la Tabla 4.3.12(a) con γ = 0°' },
      { desde: 2 * href, hasta: largo, Cpn: resto, nota: 'más de 2h' },
    ].filter((z) => z.hasta > z.desde + 1e-9);
  }

  /**
   * Presiones netas de un techo aislado.
   * @param {object} g {forma, d, b, he, H, obstruccion (%)}
   * @param {object} viento {VR, FT, G, categoria}
   */
  function techoAislado(g, viento) {
    const geo = geometria(g);
    const qh = qzEn(viento, geo.href);
    const avisos = [];
    const direcciones = [];
    const conZonas = (largo) => {
      const r = geo.href / largo;
      return r >= 0.05 && r < 0.25;
    };
    for (const theta of [0, 90, 180]) {
      if (theta === 180 && geo.forma !== '1 agua') continue; // simétrico
      const largo = theta === 90 ? geo.b : geo.d; // dimensión a lo largo del viento
      const hd = geo.href / largo;
      const dir = { theta, largo, hd, qz: qh };
      const usarZonas = theta === 90 ? conZonas(largo) : geo.forma === '1 agua' && geo.gamma <= 5 && conZonas(largo);
      if (usarZonas) {
        dir.fuente = 'Tabla 4.3.12(b), zonas medidas desde la arista de barlovento';
        dir.zonas = zonas4312b(geo.href, largo, geo.obstruccion).map((z) => ({ ...z, pn: z.Cpn.map((c) => c * qh) }));
      } else {
        let c;
        if (theta === 90) {
          c = coeficientesObstruccion(T4312a[0], 0, geo.obstruccion);
          dir.fuente = 'Tabla 4.3.12(a) con γ = 0° (nota 6)';
        } else if (geo.forma === '1 agua') {
          c = coeficientesObstruccion(T4312a[theta], geo.gamma, geo.obstruccion);
          dir.fuente = `Tabla 4.3.12(a), ${theta}°, γ = ${geo.gamma.toFixed(2)}°`;
        } else if (geo.forma === '2 aguas') {
          c = coeficientesObstruccion(T4313, geo.gamma, geo.obstruccion);
          dir.fuente = `Tabla 4.3.13, γ = ${geo.gamma.toFixed(2)}°`;
          if (geo.gamma < 1e-9) avisos.push('Con γ = 0° el techo a dos aguas es plano: se usa la fila de 0° a 15° de la Tabla 4.3.13.');
        } else {
          c = coeficientesObstruccion(T4314, geo.gamma, geo.obstruccion);
          dir.fuente = `Tabla 4.3.14, γ = ${geo.gamma.toFixed(2)}°`;
          if (geo.gamma < 7.5) avisos.push(`La Tabla 4.3.14 empieza en 7.5°; con γ = ${geo.gamma.toFixed(2)}° se usan los valores de 7.5°.`);
        }
        dir.casos = casos(c).map((k) => ({ ...k, pb: k.Cpb * qh, ps: k.Cps * qh }));
      }
      if (hd > 1 || hd < 0.05 || (hd < 0.25 && !usarZonas)) {
        avisos.push(`Viento a ${theta}°: h/d = ${hd.toFixed(3)} fuera del intervalo de la tabla (0.25 a 1, o 0.05 a 0.25 con la Tabla 4.3.12(b)); se usan sus valores como aproximación.`);
      }
      direcciones.push(dir);
    }
    if (g.obstruccion > 50 && g.obstruccion < 75) avisos.push(`Obstrucción de ${g.obstruccion} %: se interpola entre libre (50 %) y obstruido (75 %) (nota 5).`);
    if (V.cerradas && V.cerradas.limitacionesEstatico) avisos.push(...V.cerradas.limitacionesEstatico({ tipo: 'aislado', H: geo.H, D: Math.min(geo.b, geo.d), gamma: geo.gamma, FT: viento.FT }));
    return { tipo: 'aislado', geometria: geo, qh, direcciones, avisos: [...new Set(avisos)], KL: factoresKL(geo) };
  }

  function qzEn(viento, z) {
    const Frz = V.velocidad.factorExposicion(z, viento.categoria);
    const VD = V.velocidad.velocidadDiseno({ VR: viento.VR, Frz, FT: viento.FT });
    return V.presion.presionDinamica(viento.G, VD);
  }

  /** Tabla 4.3.15: factores KL para recubrimientos y sus soportes. a1 = 0.2 × la menor dimensión en planta. */
  function factoresKL(geo) {
    const a1 = 0.2 * Math.min(geo.b, geo.d);
    const filas = [];
    const invertido = geo.forma === 'invertido';
    // Casos 1 y 2: en el borde con cualquier inclinación; la cumbrera cuenta solo con 10° o más.
    // Nota 3 de la tabla: no aplican a techos invertidos.
    if (!invertido) {
      const donde = geo.gamma >= 10 ? ' del borde y de la cumbrera' : ' del borde';
      filas.push({ caso: 1, KL: 1.5, areaMax: a1 * a1, franja: a1, donde: 'a menos de a1' + donde });
      filas.push({ caso: 2, KL: 2.0, areaMax: 0.25 * a1 * a1, franja: 0.5 * a1, donde: 'a menos de 0.5 a1' + donde });
    }
    if (geo.gamma < 10) filas.push({ caso: 3, KL: 3.0, areaMax: 0.25 * a1 * a1, franja: 0.5 * a1, donde: 'a menos de 0.5 a1 de la esquina de barlovento' });
    return { a1, filas };
  }

  // ───────────── Toldos y cubiertas adyacentes ─────────────

  /**
   * Coeficiente de la Tabla 4.3.16(a) (toldo libre debajo, viento normal al muro, θ = 0°): {caso1, caso2}.
   * Nota 4: con dos valores negativos se toma el de menor magnitud.
   */
  function cpn4316a(hcH, hcLc) {
    const neg = (k) => Math.max(-0.3 - k * hcLc, -1.5);
    if (hcH < 0.5) {
      const x = Math.max(0.1, hcH);
      return { caso1: -0.2, caso2: V.interpolar.lineal([0.1, 0.2, 0.5], [1.2, 0.7, 0.4], x) };
    }
    const x = Math.min(1, hcH);
    const c1 = V.interpolar.lineal([0.5, 0.75, 1.0], [-0.3, neg(0.2), neg(0.6)], x);
    const c2 = V.interpolar.lineal([0.5, 0.75, 1.0], [0.5, 0.4, 0.2], x);
    return { caso1: c1, caso2: c2 };
  }

  /**
   * Toldo o cubierta adyacente a una construcción cerrada (γ <= 10°).
   * @param {object} g {tipo: 'libre'|'un lado'|'dos lados', hc, Lc, ancho (a lo largo del muro), hEdificio (h del
   *   edificio), gamma?, obstruccion?}
   */
  function toldo(g, viento) {
    const TIPOS = ['libre', 'un lado', 'dos lados'];
    if (!TIPOS.includes(g.tipo)) throw new EntradaInvalida('tipo de toldo', 'debe ser libre, un lado o dos lados');
    const hc = val.positivo('altura del toldo hc', g.hc);
    const Lc = val.positivo('vuelo del toldo Lc', g.Lc);
    const ancho = val.positivo('ancho del toldo a lo largo del muro', g.ancho);
    const hEd = val.positivo('altura de referencia del edificio', g.hEdificio);
    const gamma = g.gamma ? val.noNegativo('inclinación del toldo', g.gamma) : 0;
    if (gamma > 10) throw new EntradaInvalida('inclinación del toldo', 'el inciso 4.3.5.6 es para toldos con 10° o menos');
    if (hc > hEd + 1e-9) throw new EntradaInvalida('altura del toldo hc', `no puede pasar de la altura del edificio (${hEd} m)`);
    const hcH = hc / hEd, hcLc = hc / Lc;
    const qEd = qzEn(viento, hEd);
    const avisos = [];
    const direcciones = [];
    // Las otras direcciones: techo aislado con γ = 0° (Tabla 4.3.12(a) o 4.3.12(b)), altura de referencia hc.
    const comoAislado = (theta, obstruccion) => {
      const r = techoAislado({ forma: '1 agua', d: theta === 0 ? Lc : ancho, b: theta === 0 ? ancho : Lc, he: hc, H: hc + 1e-9, obstruccion }, viento);
      const d = r.direcciones.find((x) => x.theta === 0);
      return { ...d, theta, fuente: `Como techo aislado (inciso 4.3.5.5): ${d.fuente}`, qz: r.qh };
    };
    if (g.tipo === 'libre') {
      const c = cpn4316a(hcH, hcLc);
      direcciones.push({ theta: 0, qz: qEd, fuente: `Tabla 4.3.16(a), hc/h = ${hcH.toFixed(3)}, hc/Lc = ${hcLc.toFixed(3)}`,
        casos: [{ Cpn: c.caso1, pn: c.caso1 * qEd }, { Cpn: c.caso2, pn: c.caso2 * qEd }] });
      direcciones.push(comoAislado(90, 0));
    } else {
      if (hcLc > 0.5) avisos.push(`hc/Lc = ${hcLc.toFixed(3)} pasa de 0.5, el límite de la Tabla 4.3.16(b); se usan sus valores como aproximación.`);
      if (hcH >= 0.8) avisos.push(`hc/h = ${hcH.toFixed(3)} es 0.8 o más, fuera de la Tabla 4.3.16(b); se usan sus valores como aproximación.`);
      const [a, b, otra] = g.tipo === 'un lado' ? [-0.7, -1.0, 270] : [-0.6, -1.2, 90];
      const lado = g.tipo === 'un lado' ? 90 : 270;
      direcciones.push({ theta: 0, qz: qEd, fuente: `Tabla 4.3.16(b), muro en ${g.tipo}`, casos: [{ Cpn: a, pn: a * qEd }] });
      direcciones.push({ theta: lado, qz: qEd, fuente: `Tabla 4.3.16(b), muro en ${g.tipo}`, casos: [{ Cpn: b, pn: b * qEd }] });
      direcciones.push(comoAislado(otra, g.obstruccion || 0));
    }
    const geo = { hc, Lc, ancho, hEdificio: hEd, gamma, hcH, hcLc, tipo: g.tipo, d: Lc, b: ancho, forma: '1 agua' };
    if (V.cerradas && V.cerradas.limitacionesEstatico) avisos.push(...V.cerradas.limitacionesEstatico({ tipo: 'toldo', H: hc, D: Math.min(Lc, ancho), gamma, FT: viento.FT, claro: Lc }));
    return { tipo: 'toldo', geometria: geo, qh: qEd, direcciones, avisos, KL: factoresKL({ ...geo, gamma }) };
  }

  /** Lista plana de presiones netas (para resúmenes, Excel y extremos). */
  function filas(res) {
    const out = [];
    for (const d of res.direcciones) {
      if (d.zonas) for (const z of d.zonas) z.Cpn.forEach((c, k) => out.push({ theta: d.theta, parte: `de ${z.desde.toFixed(2)} a ${z.hasta.toFixed(2)} m`, caso: k + 1, Cpn: c, pn: z.pn[k], qz: d.qz, fuente: d.fuente }));
      else d.casos.forEach((k, i) => {
        if ('Cpb' in k) {
          out.push({ theta: d.theta, parte: 'mitad de barlovento', caso: i + 1, Cpn: k.Cpb, pn: k.pb, qz: d.qz, fuente: d.fuente });
          out.push({ theta: d.theta, parte: 'mitad de sotavento', caso: i + 1, Cpn: k.Cps, pn: k.ps, qz: d.qz, fuente: d.fuente });
        } else out.push({ theta: d.theta, parte: 'todo el toldo', caso: i + 1, Cpn: k.Cpn, pn: k.pn, qz: d.qz, fuente: d.fuente });
      });
    }
    return out;
  }

  // ───────────── Marcos para SAP2000 ─────────────

  /**
   * Marcos transversales del techo aislado: dos columnas (en los bordes) y la trabe quebrada en la cumbrera o el
   * valle; la presión neta de cada mitad por el ancho tributario, normal a la trabe. Misma forma que V.marcos.modelo.
   */
  function modelo(res, op) {
    if (res.tipo !== 'aislado') throw new EntradaInvalida('modelo', 'el archivo de SAP2000 es para techos aislados');
    const geo = res.geometria;
    const sep = val.positivo('separación de marcos', op.separacion);
    if (sep > geo.b) throw new EntradaInvalida('separación de marcos', `no puede ser mayor que el largo b (${geo.b} m)`);
    const apoyos = op.apoyos === 'articulados' ? 'articulados' : 'empotrados';
    const marcos = V.marcos.posiciones(geo.b, sep);
    const zEn = (y) => {
      if (geo.forma === '1 agua') return geo.H - (geo.H - geo.he) * (y / geo.d);
      const t = Math.abs(y - geo.d / 2) / (geo.d / 2);
      return geo.forma === '2 aguas' ? geo.H - (geo.H - geo.he) * t : geo.he + (geo.H - geo.he) * t;
    };
    const nudos = [], barras = [];
    const nudo = (x, y, z) => { const n = { id: nudos.length + 1, x, y, z }; nudos.push(n); return n; };
    const barra = (i, j, tipo, marco, mitad) => { const b = { id: barras.length + 1, i: i.id, j: j.id, tipo, marco, mitad }; barras.push(b); return b; };
    marcos.forEach((m, im) => {
      const b1 = nudo(m.x, 0, 0), a1 = nudo(m.x, 0, zEn(0)), c = nudo(m.x, geo.d / 2, zEn(geo.d / 2)), a2 = nudo(m.x, geo.d, zEn(geo.d)), b2 = nudo(m.x, geo.d, 0);
      m.nudosBase = [b1.id, b2.id];
      m.barras = [barra(b1, a1, 'columna', im, null).id, barra(a1, c, 'trabe', im, 1).id, barra(c, a2, 'trabe', im, 2).id, barra(b2, a2, 'columna', im, null).id];
    });
    const patrones = [], cargas = [];
    const carga = (br, m, pn, nombre) => {
      const I = nudos[br.i - 1], J = nudos[br.j - 1];
      const L = Math.hypot(J.y - I.y, J.z - I.z);
      // Normal hacia arriba de la trabe; pn positiva empuja hacia abajo.
      let ny = -(J.z - I.z) / L, nz = (J.y - I.y) / L;
      if (nz < 0) { ny = -ny; nz = -nz; }
      const w = (-pn * m.trib) / 1000;
      if (Math.abs(w * ny) > 1e-12) cargas.push({ barra: br.id, patron: nombre, dir: 'Y', a: 0, b: 1, w: w * ny });
      if (Math.abs(w * nz) > 1e-12) cargas.push({ barra: br.id, patron: nombre, dir: 'Z', a: 0, b: 1, w: w * nz });
    };
    for (const d of res.direcciones) {
      const listaCasos = d.zonas ? [0, 1] : d.casos.map((_, i) => i);
      for (const k of listaCasos) {
        const nombre = `W${d.theta}_C${k + 1}`;
        patrones.push({ nombre, theta: d.theta, caso: k + 1, cpi: 0, descripcion: `Viento a ${d.theta} grados, caso ${k + 1}` });
        for (const m of marcos) {
          for (const idb of m.barras) {
            const br = barras[idb - 1];
            if (br.tipo !== 'trabe') continue;
            let pn;
            if (d.zonas) {
              if (d.theta === 90) {
                // Zonas a lo largo de b: promedio en el ancho tributario del marco.
                let s = 0;
                for (const z of d.zonas) { const lo = Math.max(m.desde, z.desde), hi = Math.min(m.hasta, z.hasta); if (hi > lo) s += (hi - lo) * z.pn[Math.min(k, z.pn.length - 1)]; }
                pn = s / (m.hasta - m.desde);
              } else {
                // Zonas a lo largo de d (1 agua plano a 0° o 180°): valor medio sobre la mitad.
                const [y0, y1] = br.mitad === 1 ? [0, geo.d / 2] : [geo.d / 2, geo.d];
                const [a, b] = d.theta === 180 ? [geo.d - y1, geo.d - y0] : [y0, y1];
                let s = 0;
                for (const z of d.zonas) { const lo = Math.max(a, z.desde), hi = Math.min(b, z.hasta); if (hi > lo) s += (hi - lo) * z.pn[Math.min(k, z.pn.length - 1)]; }
                pn = s / (b - a);
              }
            } else {
              const c = d.casos[k];
              // A 0° la mitad 1 (del lado y = 0) es la de barlovento; a 180° la de sotavento.
              if (d.theta === 0) pn = br.mitad === 1 ? c.pb : c.ps;
              else if (d.theta === 180) pn = br.mitad === 1 ? c.ps : c.pb;
              else {
                // 90°: el viento corre a lo largo de b; la mitad de barlovento (0 a b/2) lleva pb y la otra ps.
                const enPb = Math.max(0, Math.min(m.hasta, geo.b / 2) - m.desde);
                pn = (enPb * c.pb + (m.hasta - m.desde - enPb) * c.ps) / (m.hasta - m.desde);
              }
            }
            carga(br, m, pn, nombre);
          }
        }
      }
    }
    return { geometria: geo, separacion: marcos.length > 1 ? marcos[1].x : geo.b, apoyos, marcos, nudos, barras, patrones, cargas,
      notas: [
        'Presión neta del techo aislado (inciso 4.3.5.5) sobre la trabe de cada marco, normal a la trabe, por ancho tributario; positiva hacia abajo.',
        'Con viento a 90 grados las mitades del techo quedan a lo largo de b: los marcos de la primera mitad llevan Cpb y los de la segunda Cps (o las zonas de la Tabla 4.3.12(b)), promediados en su ancho tributario.',
        'Las columnas no llevan carga de viento en este modelo; las cargas no incluyen factores de carga.',
      ] };
  }

  V.aislados = { interpSigno, coeficientesTabla, coeficientesObstruccion, techoAislado, toldo, cpn4316a, factoresKL, filas, modelo, T4312a, T4313, T4314 };
})(globalThis.Viento = globalThis.Viento || {});
