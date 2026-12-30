// Letreros y muros aislados (etapa 6, bloque 3).
// MDOC CFE Diseño por Viento 2020, inciso 4.3.5.8:
//   pn = Cpn · KP · qz (ec. 4.3.11), KP = 1 - (1 - φ)² (φ = relación de solidez), qz a la altura total H.
//   Cpn de las Tablas 4.3.18(a) a 4.3.18(d), Figuras 4.3.16 y 4.3.17. La fuerza resultante es normal al plano; se aplica a
//   la mitad de la altura del letrero (H - h/2) o del muro (H/2) y a la excentricidad e de la tabla.
//   Si h/H > 0.7 el letrero se trata como muro (nota de la Figura 4.3.16): sus zonas se miden con H.
//   Nota de la Tabla 4.3.18(c): si el letrero o muro forma una esquina que se extiende más de 1h, Cpn de 0 a 2h = 2.2 (letrero)
//   o de 0 a 2H = 1.8 (muro).
//   Comentarios 4.3.5.8: junto a una construcción más larga que 2h (o 2H), a 45° y 90° pueden usarse de 0 a 4h los valores
//   de 2h a 4h (opción "adyacente").
// Fuera de la tabla (b/h < 0.5) se usa la fila de b/h > 5, como el Sistema Viento V2.0, con aviso.
// Convención: pn positiva empuja la cara de barlovento (frente) hacia atrás (+Y); con viento a 90° hay dos casos (±).
//
// Requiere: errores.js, validar.js, velocidad.js, presion.js, marcos.js.

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const val = V.validar;
  const log10 = Math.log10;

  function qzEn(viento, z) {
    const Frz = V.velocidad.factorExposicion(z, viento.categoria);
    const VD = V.velocidad.velocidadDiseno({ VR: viento.VR, Frz, FT: viento.FT });
    return { qz: V.presion.presionDinamica(viento.G, VD), Frz, VD };
  }

  /** Tabla 4.3.18(a) y (b): Cpn uniforme para 0° (o 45° con 0.5 <= b/h <= 5). */
  function cpnUniforme(bh, hH) {
    if (hH < 0.2) return { Cpn: 1.40 + 0.30 * log10(bh), regla: '1.40 + 0.30 log10(b/h) (h/H < 0.2)' };
    if (bh > 5 || bh < 0.5) return { Cpn: 1.70 - 0.50 * hH, regla: '1.70 - 0.50 h/H (b/h > 5)' };
    return { Cpn: 1.30 + 0.50 * (0.30 + log10(bh)) * (0.80 - hH), regla: '1.30 + 0.50 [0.30 + log10(b/h)] (0.80 - h/H)' };
  }

  /** Cortes de zona 0-2L, 2L-4L, >4L recortados al largo b. */
  function zonasPor(L, b, valores) {
    const lim = [[0, 2 * L], [2 * L, 4 * L], [4 * L, Infinity]];
    const out = [];
    lim.forEach(([a, c], i) => {
      const desde = Math.min(a, b), hasta = Math.min(c, b);
      if (hasta - desde > 1e-9) out.push({ desde, hasta, Cpn: valores[i].slice() });
    });
    return out;
  }

  /**
   * @param {object} g {tipo: 'letrero'|'muro', b, h (solo letrero), H, solidez (φ, por omisión 1), esquina, adyacente, periodo?}
   * @param {object} viento {VR, FT, G, categoria}
   */
  function calcular(g, viento) {
    const tipo = g.tipo === 'muro' ? 'muro' : 'letrero';
    const b = val.positivo('largo b', g.b);
    const H = val.positivo('altura total H', g.H);
    const h = tipo === 'muro' ? H : val.positivo('altura del letrero h', g.h);
    if (h > H + 1e-9) throw new EntradaInvalida('altura del letrero h', `no puede pasar de la altura total H (${H} m)`);
    const phi = g.solidez === undefined || g.solidez === null || Number.isNaN(g.solidez) ? 1 : Number(g.solidez);
    if (!(phi > 0 && phi <= 1)) throw new EntradaInvalida('relación de solidez φ', 'debe estar entre 0 (excluido) y 1');
    const KP = 1 - (1 - phi) ** 2;
    const bh = b / h, hH = h / H;
    const comoMuro = hH > 0.7;
    const L = comoMuro ? H : h; // distancia de referencia de las zonas (h o H)
    const nomL = comoMuro ? 'H' : 'h';
    const { qz, Frz, VD } = qzEn(viento, H);
    const avisos = [];
    if (tipo === 'letrero' && comoMuro) avisos.push(`h/H = ${hH.toFixed(3)} es mayor que 0.7: el letrero se trata como muro aislado (nota de la Figura 4.3.16); las zonas se miden con H.`);
    if (bh < 0.5) avisos.push(`b/h = ${bh.toFixed(3)} es menor que 0.5, fuera de las Tablas 4.3.18(a) y (b); se usa la fila de b/h > 5 (a 0°) y la Tabla 4.3.18(c) (a 45°), como el Sistema Viento V2.0. Pregunta pendiente para CFE.`);
    if (g.periodo && g.periodo > 1) avisos.push(`El periodo de ${g.periodo} s pasa de 1 s: la estructura no es Tipo 1 y debe revisarse con el análisis dinámico (inciso 4.4); aquí solo se da el análisis estático.`);
    if (g.esquina && !(bh > 5 || bh < 0.5)) avisos.push('La nota de esquina de la Tabla 4.3.18(c) solo aplica cuando b/h > 5; con b/h de 0.5 a 5 se ignora.');
    const zF = tipo === 'muro' ? H / 2 : H - h / 2;
    const alturaCarga = h;
    const pnDe = (c) => c * KP * qz;
    const direcciones = [];

    // 0°: Tabla 4.3.18(a), uniforme, e = 0.
    const a0 = cpnUniforme(bh, hH);
    direcciones.push({ theta: 0, fuente: `Tabla 4.3.18(a): Cpn = ${a0.regla}`, e: 0,
      zonas: [{ desde: 0, hasta: b, Cpn: [a0.Cpn] }] });

    // 45°: Tabla 4.3.18(b) (uniforme con e = 0.2b) o 4.3.18(c) (zonas).
    if (bh >= 0.5 && bh <= 5) {
      const a45 = cpnUniforme(bh, hH);
      direcciones.push({ theta: 45, fuente: `Tabla 4.3.18(b): Cpn = ${a45.regla}; excentricidad e = 0.20 b`, e: 0.2 * b,
        zonas: [{ desde: 0, hasta: b, Cpn: [a45.Cpn] }] });
    } else {
      const v = comoMuro ? [2.4, 1.2, 0.6] : [3.0, 1.5, 0.75];
      let fuente = `Tabla 4.3.18(c), h/H ${comoMuro ? '> 0.7' : '<= 0.7'}: zonas de 0 a 2${nomL}, 2${nomL} a 4${nomL} y más de 4${nomL} desde el borde libre de barlovento`;
      if (g.esquina) { v[0] = comoMuro ? 1.8 : 2.2; fuente += `; esquina que se extiende más de 1h: Cpn de 0 a 2${nomL} = ${v[0]}`; }
      if (g.adyacente) { v[0] = v[1]; fuente += `; junto a una construcción: de 0 a 4${nomL} con el valor de 2${nomL} a 4${nomL} (Comentarios)`; }
      direcciones.push({ theta: 45, fuente, e: null, zonas: zonasPor(L, b, v.map((x) => [x])) });
    }

    // 90°: Tabla 4.3.18(d), zonas con dos casos (±).
    {
      const v = comoMuro ? [1.0, 0.25, 0.25] : [1.2, 0.6, 0.3];
      let fuente = `Tabla 4.3.18(d), h/H ${comoMuro ? '> 0.7' : '<= 0.7'}: caso 1 negativo y caso 2 positivo`;
      if (g.adyacente) { v[0] = v[1]; fuente += `; junto a una construcción: de 0 a 4${nomL} con el valor de 2${nomL} a 4${nomL} (Comentarios)`; }
      direcciones.push({ theta: 90, fuente, e: null, zonas: zonasPor(L, b, v.map((x) => [-x, x])) });
    }

    for (const d of direcciones) {
      for (const z of d.zonas) z.pn = z.Cpn.map(pnDe);
      const n = Math.max(...d.zonas.map((z) => z.Cpn.length));
      d.casos = Array.from({ length: n }, (_, k) => {
        let F = 0, M = 0;
        for (const z of d.zonas) {
          const p = z.pn[Math.min(k, z.pn.length - 1)];
          const f = p * (z.hasta - z.desde) * alturaCarga / 1000; // kN
          F += f; M += f * (z.desde + z.hasta) / 2;
        }
        let x = Math.abs(F) > 1e-12 ? M / F : b / 2;
        if (d.e) x = b / 2 - d.e; // Tabla 4.3.18(b): la resultante se corre e hacia el borde de barlovento
        return { F, x, z: zF };
      });
    }
    const geometria = { tipo, b, h, H, phi, KP, bh, hH, comoMuro, L, zF, esquina: !!g.esquina, adyacente: !!g.adyacente, periodo: g.periodo || null };
    return { tipo: 'letrero', geometria, qz, Frz, VD, KP, direcciones, avisos };
  }

  /** Lista plana de presiones netas (tablas, Excel y extremos). */
  function filas(res) {
    const out = [];
    for (const d of res.direcciones) {
      for (const z of d.zonas) z.Cpn.forEach((c, k) => out.push({ theta: d.theta, parte: d.zonas.length === 1 && z.desde === 0 ? 'toda la cara' : `de ${z.desde.toFixed(2)} a ${z.hasta.toFixed(2)} m`,
        desde: z.desde, hasta: z.hasta, caso: k + 1, Cpn: c, pn: z.pn[k], fuente: d.fuente }));
    }
    return out;
  }

  /**
   * Presión neta en la distancia x (desde el borde de barlovento) para la dirección y el caso dados. Con excentricidad
   * (Tabla 4.3.18(b)) se usa una distribución lineal con la misma resultante y el mismo punto de aplicación.
   */
  function presionEn(d, k, x, b) {
    if (d.e) {
      const pn = d.zonas[0].pn[0];
      const s = (-12 * d.e) / (b * b);
      return pn * (1 + s * (x - b / 2));
    }
    for (const z of d.zonas) if (x <= z.hasta + 1e-9) return z.pn[Math.min(k, z.pn.length - 1)];
    const u = d.zonas[d.zonas.length - 1];
    return u.pn[Math.min(k, u.pn.length - 1)];
  }

  /** Integral de la presión entre a y c (N/m por metro de altura). */
  function integral(d, k, a, c, b) {
    if (c - a < 1e-12) return 0;
    if (d.e) return presionEn(d, k, (a + c) / 2, b) * (c - a); // lineal: valor medio exacto
    let s = 0;
    for (const z of d.zonas) {
      const lo = Math.max(a, z.desde), hi = Math.min(c, z.hasta);
      if (hi > lo) s += (hi - lo) * z.pn[Math.min(k, z.pn.length - 1)];
    }
    return s;
  }

  /**
   * Modelo para SAP2000: postes en voladizo (empotrados) a lo largo de b, a cada `separacion`, en el plano YZ; el viento
   * normal a la cara actúa en Y. Cada poste lleva, en la altura cargada (de H - h a H en letreros, de 0 a H en muros),
   * la presión integrada en su ancho tributario. Patrones: W0; W45 y W315 (borde de barlovento en x = 0 y en x = b);
   * W90 y W270 con sus casos 1 y 2. Misma forma que V.marcos.modelo.
   */
  function modelo(res, op) {
    const geo = res.geometria;
    const sep = val.positivo('separación de postes', op.separacion);
    if (sep > geo.b + 1e-9) throw new EntradaInvalida('separación de postes', `no puede ser mayor que el largo b (${geo.b} m)`);
    const apoyos = op.apoyos === 'articulados' ? 'articulados' : 'empotrados';
    const marcos = V.marcos.posiciones(geo.b, sep);
    const nudos = [], barras = [];
    const nudo = (x, y, z) => { const n = { id: nudos.length + 1, x, y, z }; nudos.push(n); return n; };
    const barra = (i, j, tipo, marco, parte) => { const br = { id: barras.length + 1, i: i.id, j: j.id, tipo, marco, parte }; barras.push(br); return br; };
    const zInf = geo.tipo === 'muro' ? 0 : geo.H - geo.h;
    marcos.forEach((m, im) => {
      const base = nudo(m.x, 0, 0);
      m.nudosBase = [base.id];
      m.barras = [];
      let arriba = base;
      if (zInf > 1e-9) { const n = nudo(m.x, 0, zInf); m.barras.push(barra(base, n, 'columna', im, 'pata').id); arriba = n; }
      const tope = nudo(m.x, 0, geo.H);
      m.barras.push(barra(arriba, tope, 'columna', im, 'cara').id);
    });
    const patrones = [], cargas = [];
    const agrega = (nombre, theta, caso, desc, d, k, espejo) => {
      patrones.push({ nombre, theta, caso, cpi: 0, descripcion: desc });
      for (const m of marcos) {
        const [a, c] = espejo ? [geo.b - m.hasta, geo.b - m.desde] : [m.desde, m.hasta];
        const w = integral(d, k, a, c, geo.b) / 1000; // kN/m a lo alto del poste
        const br = barras[m.barras[m.barras.length - 1] - 1];
        if (Math.abs(w) > 1e-12) cargas.push({ barra: br.id, patron: nombre, dir: 'Y', a: 0, b: 1, w });
      }
    };
    for (const d of res.direcciones) {
      if (d.theta === 0) agrega('W0', 0, 1, 'Viento normal a la cara (0 grados)', d, 0, false);
      else if (d.theta === 45) {
        agrega('W45', 45, 1, 'Viento a 45 grados, borde de barlovento en x = 0', d, 0, false);
        agrega('W315', 315, 1, 'Viento a 45 grados, borde de barlovento en x = b', d, 0, true);
      } else {
        d.casos.forEach((_, k) => agrega(`W90_C${k + 1}`, 90, k + 1, `Viento paralelo a la cara desde x = 0, caso ${k + 1}`, d, k, false));
        d.casos.forEach((_, k) => agrega(`W270_C${k + 1}`, 270, k + 1, `Viento paralelo a la cara desde x = b, caso ${k + 1}`, d, k, true));
      }
    }
    return { geometria: geo, separacion: marcos.length > 1 ? marcos[1].x : geo.b, apoyos, marcos, nudos, barras, patrones, cargas,
      notas: [
        `Postes en voladizo a lo largo de b; la presión neta (inciso 4.3.5.8) por el ancho tributario de cada poste actúa en Y sobre ${geo.tipo === 'muro' ? 'toda la altura del muro' : 'la altura del letrero, de H - h a H'}.`,
        'Con viento a 45 grados y b/h de 0.5 a 5, la presión uniforme se reparte en forma lineal con la misma resultante y la misma excentricidad e = 0.2 b (Tabla 4.3.18(b)).',
        'Con viento por la cara de atrás las cargas cambian de signo; las cargas no incluyen factores de carga.',
      ] };
  }

  V.letreros = { calcular, filas, modelo, presionEn, cpnUniforme };
})(globalThis.Viento = globalThis.Viento || {});
