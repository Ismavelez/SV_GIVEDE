// Elementos individuales, estructuras abiertas y banderas (etapa 6, bloque 5, tanda 1).
// MDOC CFE Diseño por Viento 2020:
//   Elementos individuales, inciso 4.3.5.10 (Le/b >= 8): Fa = Ki Kre Ca b Le qz (ec. 4.3.16), qz a la altura del punto medio.
//     Ki = 1 con viento normal al miembro; sen² θm en cilindros (sección circular o elíptica); sen θm en prismas.
//     Kre de la Tabla A.4 con Le/b. Ca de las Tablas A.1 (cilíndricos y esquinas redondeadas, con b VD) y A.2 (aristas agudas).
//     Prismas rectangulares (Figuras A.1 y A.2) y perfiles estructurales (Tabla A.3): Fx = Ki Kre CFx by qz y
//     Fy = Ki Kre CFy bx qz por metro (ec. 4.3.17).
//   Estructuras abiertas en un plano, inciso 4.3.5.10.1, con 0.20 < φe < 0.80 y 1/3 < Lec/b < 3: Fa = Ca b Lec qz (ec. 4.3.18),
//     φe = φ (lados planos) o 1.2 φ^1.75 (circulares), Ca = 1.2 + 0.26 (1 - φe); qz a la mitad del ancho b.
//   Estructuras abiertas múltiples, inciso 4.3.5.10.2: Ca = Ca,1 + Ke Ca,1 por cada estructura detrás (ec. 4.3.19),
//     Ke de las Tablas 4.3.20 (0°) y 4.3.21 (45°) con φe y σ = s/b, interpolado.
//   Banderas, inciso 4.3.5.14: Fb = Cpn Aref qz(H) (ec. 4.3.37), aplicada a H - hb/2. Fija: Cpn de letreros (inciso 4.3.5.8).
//     Libre: Cpn = 0.05 + 0.7 (mf / (ρ hb)) (Aref / hb²)^-1.25, no mayor que 0.76 (ec. 4.3.38). Aref = hb Lf o 0.5 hb Lf.
// Las tablas se leyeron en las páginas del MDOC como imagen.
//
// Requiere: errores.js, validar.js, velocidad.js, presion.js, letreros.js, dinamico.js, chimeneas.js.

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const val = V.validar;
  const rad = (g) => (g * Math.PI) / 180;

  /** Tabla A.1: cilíndricos y prismas con esquinas redondeadas. ca1 con b VD < 4, ca2 con b VD > 10 (null: nota 4). */
  const TABLA_A1 = {
    circular: { texto: 'Circular', ca1: 1.2, ca2: null, cilindro: true },
    elipseH: { texto: 'Elipse, b/d = 1/2', ca1: 0.7, ca2: 0.3, cilindro: true },
    elipseV: { texto: 'Elipse, b/d = 2', ca1: 1.7, ca2: 1.5, cilindro: true },
    cuadR3: { texto: 'Cuadrada redondeada, r/b = 1/3', ca1: 1.2, ca2: 0.6 },
    cuadR16: { texto: 'Cuadrada redondeada, r/b = 1/16', ca1: 1.3, ca2: 0.7 },
    rectR2: { texto: 'Rectangular redondeada b/d = 1/2, r/b = 1/2', ca1: 0.4, ca2: 0.3 },
    rectR6: { texto: 'Rectangular redondeada b/d = 1/2, r/b = 1/6', ca1: 0.7, ca2: 0.7 },
    rect2R12: { texto: 'Rectangular redondeada b/d = 2, r/b = 1/12', ca1: 1.9, ca2: 1.9 },
    rect2R4: { texto: 'Rectangular redondeada b/d = 2, r/b = 1/4', ca1: 1.6, ca2: 0.6 },
    rombo3: { texto: 'Cuadrada al vértice, r/a = 1/3', ca1: 1.2, ca2: 0.5 },
    rombo12: { texto: 'Cuadrada al vértice, r/a = 1/12', ca1: 1.6, ca2: 1.6 },
    rombo48: { texto: 'Cuadrada al vértice, r/a = 1/48 (nota 5)', ca1: 1.6, ca2: 1.6 },
    triV4: { texto: 'Triangular con vértice al viento, r/b = 1/4', ca1: 1.2, ca2: 0.5 },
    triV12: { texto: 'Triangular con vértice al viento, r/b = 1/12', ca1: 1.4, ca2: 1.4 },
    triV48: { texto: 'Triangular con vértice al viento, r/b = 1/48 (nota 5)', ca1: 1.3, ca2: 1.3 },
    triL4: { texto: 'Triangular con lado al viento, r/b = 1/4', ca1: 1.3, ca2: 0.5 },
    triL12: { texto: 'Triangular con lado al viento, 1/12 > r/b > 1/48 (nota 5)', ca1: 2.1, ca2: 2.1 },
  };

  /** Figura A.1: CFx de prismas rectangulares con d/b; Figura A.2: |CFy| máximo con d/b. */
  const FIG_A1 = [[0.1, 2.2], [0.65, 3.0], [1, 2.2], [2, 1.6], [4, 1.3], [10, 1.1]];
  const FIG_A2 = [[0.5, 1.2], [1.5, 0.8], [2.5, 0.6], [4, 0.8], [20, 1.0]];

  /** Tabla A.3: perfiles estructurales; d/b de la figura y [θ, CFx, CFy]. */
  const TABLA_A3 = {
    anguloAbierto: { texto: 'Ángulo con lados desiguales (d = 0.5b)', db: 0.5, filas: [[0, 1.9, 0.95], [45, 1.8, 0.8], [90, 2.0, 1.7], [135, -1.8, -0.1], [180, -2.0, 0.1]] },
    anguloIgual: { texto: 'Ángulo de lados iguales (d = b)', db: 1, filas: [[0, 1.8, 1.8], [45, 2.1, 1.8], [90, -1.9, -1.0], [135, -2.0, 0.3], [180, -1.4, -1.4]] },
    dobleAngulo: { texto: 'Dos ángulos en cruz (d = b)', db: 1, filas: [[0, 1.75, 0.1], [45, 0.85, 0.85], [90, 0.1, 1.75], [135, -0.75, 0.75], [180, -1.75, -0.1]] },
    teeCorta: { texto: 'Tee con alma corta (d = 0.45b)', db: 0.45, filas: [[0, 1.6, 0], [45, 1.5, -0.1], [90, -0.95, 0.7], [135, -0.5, 1.05], [180, -1.5, 0]] },
    tee: { texto: 'Tee (d = 1.1b)', db: 1.1, filas: [[0, 2.0, 0], [45, 1.2, 0.9], [90, -1.6, 2.15], [135, -1.1, 2.4], [180, -1.7, 2.1]] },
    canal: { texto: 'Canal (d = 0.43b)', db: 0.43, filas: [[0, 2.05, 0], [45, 1.85, 0.6], [90, 0, 0.6], [135, -1.6, 0.4], [180, -1.8, 0]] },
    placa: { texto: 'Placa o solera (d = 0.1b)', db: 0.1, filas: [[0, 2.0, 0], [45, 1.8, 0.1], [90, 0, 0.1]] },
    iAngosta: { texto: 'Sección I angosta (d = 0.48b)', db: 0.48, filas: [[0, 2.05, 0], [45, 1.95, 0.6], [90, 0.5, 0.9]] },
    iCuadrada: { texto: 'Sección I (d = b)', db: 1, filas: [[0, 1.6, 0], [45, 1.5, 1.5], [90, 0, 1.9]] },
    iAncha: { texto: 'Sección I ancha (d = 1.6b)', db: 1.6, filas: [[0, 1.4, 0], [45, 1.2, 1.6], [90, 0, 2.2]] },
  };

  /** Tablas 4.3.20 (θ = 0°) y 4.3.21 (θ = 45°): Ke con φe (filas) y σ = s/b (columnas). */
  const KE = {
    0: { sigma: [0.2, 0.5, 1, 2, 4, 8], filas: [
      [0, [1, 1, 1, 1, 1, 1]], [0.1, [0.8, 1, 1, 1, 1, 1]], [0.2, [0.5, 0.8, 0.8, 0.9, 1, 1]], [0.3, [0.3, 0.6, 0.7, 0.7, 0.8, 1]],
      [0.4, [0.2, 0.4, 0.5, 0.6, 0.7, 1]], [0.5, [0.2, 0.2, 0.3, 0.4, 0.6, 1]], [0.7, [0.2, 0.2, 0.2, 0.2, 0.4, 1]], [1, [0.2, 0.2, 0.2, 0.2, 0.2, 1]]] },
    45: { sigma: [0.5, 1, 2, 4], filas: [
      [0, [1, 1, 1, 1]], [0.1, [0.9, 1, 1, 1]], [0.2, [0.8, 0.9, 1, 1]], [0.3, [0.7, 0.8, 1, 1]],
      [0.4, [0.6, 0.7, 1, 1]], [0.5, [0.5, 0.6, 0.9, 1]], [0.7, [0.3, 0.6, 0.8, 0.9]], [1, [0.3, 0.6, 0.6, 0.8]]] },
  };

  /** Interpolación lineal en una lista ordenada de pares [x, y], con los extremos fijos. */
  function lineal(t, x) {
    if (x <= t[0][0]) return t[0][1];
    for (let i = 1; i < t.length; i++) if (x <= t[i][0]) return t[i - 1][1] + ((t[i][1] - t[i - 1][1]) * (x - t[i - 1][0])) / (t[i][0] - t[i - 1][0]);
    return t[t.length - 1][1];
  }

  function factorKe(phiE, sigma, theta) {
    const T = KE[theta];
    if (!T) throw new EntradaInvalida('dirección', 'las Tablas 4.3.20 y 4.3.21 son para 0° y 45°');
    const fila = (r) => lineal(T.sigma.map((s, i) => [s, r[i]]), sigma);
    return lineal(T.filas.map(([p, r]) => [p, fila(r)]), phiE);
  }

  function qzEn(viento, z) {
    const Frz = V.velocidad.factorExposicion(z, viento.categoria);
    const VD = V.velocidad.velocidadDiseno({ VR: viento.VR, Frz, FT: viento.FT });
    return { z, Frz, VD, qz: V.presion.presionDinamica(viento.G, VD) };
  }

  /**
   * Elemento individual (inciso 4.3.5.10).
   * @param {{forma:string, b:number, Le:number, z:number, thetaM?:number, hr?:number, d?:number, thetaPerfil?:number}} e
   *   forma: clave de TABLA_A1, de V.chimeneas.PRISMAS (Tabla A.2), 'rectangular' o de TABLA_A3; z = altura del punto medio;
   *   thetaM = ángulo entre el viento y el eje del miembro (90 = normal); d = fondo del rectángulo; thetaPerfil = θ de la Tabla A.3.
   */
  function elemento(e, viento) {
    val.positivo('ancho b', e.b);
    val.positivo('longitud Le', e.Le);
    val.noNegativo('altura del punto medio', e.z);
    const thetaM = e.thetaM ?? 90;
    if (!(thetaM > 0 && thetaM <= 90)) throw new EntradaInvalida('ángulo θm', 'debe estar entre 0° (viento a lo largo del miembro) y 90° (normal)');
    const avisos = [];
    const LeB = e.Le / e.b;
    if (LeB < 8) avisos.push(`Le/b = ${LeB.toFixed(2)} es menor que 8: el inciso 4.3.5.10 es para elementos esbeltos (Le/b >= 8); revisa con otro inciso.`);
    const Kre = V.chimeneas.kre(LeB);
    const q = qzEn(viento, e.z);
    const A1 = TABLA_A1[e.forma], A2 = V.chimeneas.PRISMAS[e.forma], A3 = TABLA_A3[e.forma];
    const s = Math.sin(rad(thetaM));
    let Ki, tipoKi;
    if (thetaM === 90) { Ki = 1; tipoKi = 'viento normal al miembro'; }
    else if (A1 && A1.cilindro) { Ki = s * s; tipoKi = 'sen² θm (forma cilíndrica)'; }
    else { Ki = s; tipoKi = 'sen θm (prisma)'; }
    const base = { forma: e.forma, b: e.b, Le: e.Le, LeB, Kre, thetaM, Ki, tipoKi, ...q, avisos };

    if (A1 || A2) {
      let Ca, fuente;
      if (A2) { Ca = A2.Ca; fuente = 'Tabla A.2'; }
      else {
        const bVD = (e.b * q.VD) / 3.6;
        base.bVD = bVD;
        if (e.forma === 'circular') {
          const r = V.chimeneas.coeficienteArrastre({ forma: 'circular', bVD, VDz: q.VD / 3.6, hr: e.hr });
          Ca = r.Ca; fuente = r.fuente.replace('4.3.22', 'A.1');
        } else if (bVD <= 4) { Ca = A1.ca1; fuente = 'Tabla A.1, b VD <= 4 m²/s'; }
        else if (bVD >= 10) { Ca = A1.ca2; fuente = 'Tabla A.1, b VD >= 10 m²/s'; }
        else { Ca = A1.ca1 + ((A1.ca2 - A1.ca1) * (bVD - 4)) / 6; fuente = 'Tabla A.1, interpolado en b VD'; }
      }
      const Fa = Ki * Kre * Ca * e.b * e.Le * q.qz;
      return { ...base, tipo: 'arrastre', texto: (A1 || A2).texto, Ca, fuente, Fa, w: Fa / e.Le };
    }
    if (e.forma === 'rectangular') {
      val.positivo('fondo d', e.d);
      const db = e.d / e.b;
      const CFx = lineal(FIG_A1, db), CFy = lineal(FIG_A2, db);
      if (db < 0.1 || db > 20) avisos.push(`d/b = ${db.toFixed(2)} está fuera de las Figuras A.1 y A.2: se usa el valor del extremo.`);
      const Fx = Ki * Kre * CFx * e.b * q.qz, Fy = Ki * Kre * CFy * e.d * q.qz;
      return { ...base, tipo: 'fuerzas', texto: `Prisma rectangular, d/b = ${db.toFixed(3)}`, d: e.d, db, CFx, CFy, Fx, Fy, FxTotal: Fx * e.Le, FyTotal: Fy * e.Le, fuente: 'Figuras A.1 y A.2 (CFy es el máximo, con signo ±)' };
    }
    if (A3) {
      const th = e.thetaPerfil ?? 0;
      const f = A3.filas.find((x) => x[0] === th);
      if (!f) throw new EntradaInvalida('θ del perfil', `la Tabla A.3 da para este perfil ${A3.filas.map((x) => x[0] + '°').join(', ')}`);
      const d = A3.db * e.b;
      const Fx = Ki * Kre * f[1] * e.b * q.qz, Fy = Ki * Kre * f[2] * d * q.qz;
      return { ...base, tipo: 'fuerzas', texto: A3.texto, d, thetaPerfil: th, CFx: f[1], CFy: f[2], Fx, Fy, FxTotal: Fx * e.Le, FyTotal: Fy * e.Le, fuente: 'Tabla A.3' };
    }
    throw new EntradaInvalida('forma', `forma desconocida: ${e.forma}`);
  }

  /**
   * Estructura abierta en un plano (4.3.5.10.1) y múltiple (4.3.5.10.2).
   * @param {{phi:number, circular?:boolean, b:number, Lec:number, zBase?:number, n?:number, s?:number, theta?:0|45}} e
   *   b = ancho (vertical en la Figura 4.3.19), Lec = longitud, zBase = altura de la parte baja; qz a zBase + b/2.
   */
  function abierta(e, viento) {
    val.positivo('solidez φ', e.phi);
    if (e.phi > 1) throw new EntradaInvalida('solidez φ', 'no puede ser mayor que 1');
    val.positivo('ancho b', e.b);
    val.positivo('longitud Lec', e.Lec);
    const phiE = e.circular ? 1.2 * Math.pow(e.phi, 1.75) : e.phi;
    const asp = e.Lec / e.b;
    if (!(phiE > 0.2 && phiE < 0.8)) throw new EntradaInvalida('solidez φ', `φe = ${phiE.toFixed(3)} está fuera de 0.20 a 0.80: el MDOC pide sumar las fuerzas de cada miembro (inciso 4.3.5.10, caso b)`);
    if (!(asp > 1 / 3 && asp < 3)) throw new EntradaInvalida('longitud Lec', `Lec/b = ${asp.toFixed(3)} está fuera de 1/3 a 3: el MDOC pide sumar las fuerzas de cada miembro (inciso 4.3.5.10, caso b)`);
    const n = e.n ?? 1;
    if (!Number.isInteger(n) || n < 1) throw new EntradaInvalida('número de estructuras', 'debe ser un entero de 1 o más');
    const theta = e.theta ?? 0;
    const z = (e.zBase ?? 0) + e.b / 2;
    const q = qzEn(viento, z);
    const Ca1 = 1.2 + 0.26 * (1 - phiE);
    let Ke = null, sigma = null, Ca = Ca1;
    if (n > 1) {
      val.positivo('separación s', e.s);
      sigma = e.s / e.b;
      Ke = factorKe(phiE, sigma, theta);
      Ca = Ca1 + (n - 1) * Ke * Ca1;
    }
    const Fa = Ca * e.b * e.Lec * q.qz;
    const F1 = Ca1 * e.b * e.Lec * q.qz;
    return { phi: e.phi, circular: !!e.circular, phiE, b: e.b, Lec: e.Lec, asp, n, theta, sigma, Ke, Ca1, Ca, ...q, F1, Fsiguiente: n > 1 ? Ke * F1 : null, Fa, avisos: [] };
  }

  /**
   * Bandera (inciso 4.3.5.14).
   * @param {{tipo:'libre'|'fija', forma:'rectangular'|'triangular', hb:number, Lf:number, H:number, mf?:number}} e
   */
  function bandera(e, viento) {
    val.positivo('altura de la bandera hb', e.hb);
    val.positivo('largo de la bandera Lf', e.Lf);
    val.positivo('altura total H', e.H);
    if (e.hb > e.H) throw new EntradaInvalida('altura de la bandera hb', `no puede ser mayor que H (${e.H} m)`);
    const Aref = (e.forma === 'triangular' ? 0.5 : 1) * e.hb * e.Lf;
    const q = qzEn(viento, e.H);
    const rho = V.dinamico.RHO_ESTANDAR * viento.G;
    let Cpn, regla, sinTope = null;
    if (e.tipo === 'fija') {
      const r = V.letreros.cpnUniforme(e.Lf / e.hb, e.hb / e.H);
      Cpn = r.Cpn; regla = `Letreros, Tabla 4.3.18(a): ${r.regla}, con b = Lf y h = hb`;
    } else {
      val.positivo('masa por unidad de área mf', e.mf);
      sinTope = 0.05 + 0.7 * (e.mf / (rho * e.hb)) * Math.pow(Aref / (e.hb * e.hb), -1.25);
      Cpn = Math.min(sinTope, 0.76);
      regla = 'Ec. 4.3.38 (incluye el aleteo), no mayor que 0.76';
    }
    const Fb = Cpn * Aref * q.qz;
    return { ...e, Aref, rho, ...q, Cpn, sinTope, regla, Fb, zF: e.H - e.hb / 2, M: (Fb * (e.H - e.hb / 2)) / 1000, avisos: [] };
  }

  V.elementos = { elemento, abierta, bandera, factorKe, TABLA_A1, TABLA_A3, FIG_A1, FIG_A2, KE, lineal };
})(globalThis.Viento = globalThis.Viento || {});
