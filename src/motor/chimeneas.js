// Chimeneas y estructuras de soporte (etapa 6, bloque 4).
// MDOC CFE Diseño por Viento 2020:
//   Estático, inciso 4.3.5.11: pn = Kre Ca qz (ec. 4.3.20); F = pn x área proyectada en un plano vertical.
//     Kre de la Tabla A.4 con Le/b = H/b (8: 0.7, 14: 0.8, 30: 0.9, 40 o más: 1.0, interpolado).
//     Ca de la Tabla 4.3.22 (formas redondas, según b VD con VD a la altura total, en m/s) o 4.3.23 (aristas agudas).
//     Cilindro con b VD > 10 m²/s: Ca = 1.0 + 0.033 log10(VD hr) - 0.025 [log10(VD hr)]², no menor que 0.6 (nota 4),
//     con VD variable con la altura; entre 4 y 10 m²/s se interpola suponiendo 0.6 en 10 (nota 3);
//     accesorios de más del 1% del diámetro: Ca = 1.2 (nota 6).
//     Presión radial de la pared circular: como la pared de silos (inciso 4.3.5.9, Cpe = Ks Cpc).
//   Dinámico (las chimeneas son Tipo 2 y Tipo 3, inciso 4.1.4):
//     Feq(z) = pn / (1 + 7 Iv(zs)) FRR Aexp (ec. 4.4.4.b).
//     Sección circular: FRR del inciso 4.4.4.2 (ec. 4.4.16 a 4.4.19), zs = 0.6 H.
//     Otras secciones: FRR del inciso 4.4.4.1 (estructura prismática, Figura 4.4.2 a).
//     Vórtices, inciso 4.4.9: se desprecian si V'D(H) < 0.8 Vcrít, Vcrít = b n1,y / St (St = 0.20 circular, 0.12 cuadrada);
//     YF,máx = σy kp (ec. 4.4.47 a 4.4.55, Tabla 4.4.5 con Re = b Vcrít / 15e-6); Fw(z) = (2π n1,y)² m φ(z) YF,máx (ec. 4.4.46).
// Las fuerzas se dan por tramos de altura dz; en cada tramo se usa qz en su parte alta (del lado de la seguridad).
//
// Requiere: errores.js, validar.js, interpolar.js, datos/tablas-mdoc.js, velocidad.js, presion.js, silos.js, dinamico.js.

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const val = V.validar;
  const NU_AIRE = 15e-6; // m²/s, viscosidad cinemática del aire a 20 °C (ec. 4.4.52)

  /** Tabla 4.3.22: formas redondas. ca1 para b VD < 4 m²/s, ca2 para b VD > 10 m²/s (null: nota 4). */
  const REDONDAS = {
    circular: { texto: 'Cilíndrica (circular)', ca1: 1.2, ca2: null },
    elipseH: { texto: 'Elipse horizontal (b/d = 1/2)', ca1: 0.7, ca2: 0.3 },
    elipseV: { texto: 'Elipse vertical (b/d = 2)', ca1: 1.7, ca2: 1.5 },
    cuadradaRed: { texto: 'Cuadrada con esquinas redondeadas (r/b = 1/3)', ca1: 1.2, ca2: 0.6 },
  };

  /** Tabla 4.3.23: formas prismáticas con aristas agudas. */
  const PRISMAS = {
    trianguloVertice: { texto: 'Triángulo equilátero, vértice hacia el viento', Ca: 1.2 },
    trianguloLado: { texto: 'Triángulo equilátero, lado hacia el viento', Ca: 2.0 },
    trianguloRect: { texto: 'Triángulo rectángulo', Ca: 1.55 },
    cuadradaLado: { texto: 'Cuadrada, lado hacia el viento', Ca: 2.2 },
    cuadradaVertice: { texto: 'Cuadrada, vértice hacia el viento', Ca: 1.5 },
    pentagonoVertice: { texto: 'Pentágono, vértice hacia el viento', Ca: 1.7 },
    pentagonoLado: { texto: 'Pentágono, lado hacia el viento', Ca: 1.1 },
    hexagonoLado: { texto: 'Hexágono, lado hacia el viento', Ca: 1.2 },
    hexagonoVertice: { texto: 'Hexágono, vértice hacia el viento', Ca: 1.5 },
    octagono: { texto: 'Octágono', Ca: 1.4 },
    poligono12: { texto: 'Polígono de doce lados', Ca: 1.3 },
    poligono16: { texto: 'Polígono de dieciséis lados', Ca: 1.0 },
  };

  /** Tabla 4.3.22, nota 5: rugosidad hr, en m. */
  const RUGOSIDAD = {
    vidrio: { hr: 1.5e-6, texto: 'Vidrio o plástico' },
    aceroGalv: { hr: 150e-6, texto: 'Acero galvanizado' },
    aceroPoca: { hr: 2.5e-3, texto: 'Acero con poca corrosión' },
    aceroMucha: { hr: 15e-3, texto: 'Acero con mucha corrosión' },
    concretoLiso: { hr: 60e-6, texto: 'Concreto liso' },
    concretoRugoso: { hr: 1e-3, texto: 'Concreto rugoso' },
    metalPintado: { hr: 30e-6, texto: 'Metal pintado' },
    madera: { hr: 2e-3, texto: 'Madera' },
  };

  /** Tabla 4.4.3: amortiguamiento estructural de chimeneas y soportes. */
  const AMORTIGUAMIENTO = {
    concreto: { zeta: 0.010, texto: 'Chimenea o torre de concreto reforzado' },
    aceroSin: { zeta: 0.002, texto: 'Acero soldada, sin recubrimientos, sin aislamiento exterior' },
    aceroAisl: { zeta: 0.003, texto: 'Acero soldada, sin recubrimientos, con aislamiento exterior' },
    aceroTabique: { zeta: 0.011, texto: 'Acero con recubrimiento interior de tabiques' },
    aceroLanzado: { zeta: 0.005, texto: 'Acero con recubrimiento interior de concreto lanzado' },
    soporteConcreto: { zeta: 0.006, texto: 'Soporte de aerogenerador de concreto' },
    soporteAcero: { zeta: 0.002, texto: 'Soporte de aerogenerador de acero' },
  };

  /** Kre, Tabla A.4, con Le/b; abajo de 8 se toma 0.7 (último valor de la tabla). */
  function kre(LeB) {
    val.positivo('Le/b', LeB);
    const t = [[8, 0.7], [14, 0.8], [30, 0.9], [40, 1.0]];
    if (LeB <= 8) return 0.7;
    if (LeB >= 40) return 1.0;
    for (let i = 1; i < t.length; i++) {
      if (LeB <= t[i][0]) {
        const [x0, y0] = t[i - 1], [x1, y1] = t[i];
        return y0 + ((y1 - y0) * (LeB - x0)) / (x1 - x0);
      }
    }
    return 1.0;
  }

  /** Ca del cilindro con b VD > 10 m²/s (nota 4); VD en m/s, hr en m. */
  function caCilindroRugoso(VDms, hr) {
    const L = Math.log10(VDms * hr);
    return Math.max(1.0 + 0.033 * L - 0.025 * L * L, 0.6);
  }

  /**
   * Ca de la Tabla 4.3.22 o 4.3.23.
   * @param {{forma:string, bVD:number, VDz?:number, hr?:number, accesorios?:boolean}} e  bVD con VD a la altura total (m²/s);
   *   VDz es la VD en m/s a la altura del tramo (solo para el cilindro con b VD > 4).
   */
  function coeficienteArrastre({ forma, bVD, VDz, hr, accesorios }) {
    if (PRISMAS[forma]) return { Ca: PRISMAS[forma].Ca, fuente: 'Tabla 4.3.23' };
    const f = REDONDAS[forma];
    if (!f) throw new EntradaInvalida('forma', `forma de sección desconocida: ${forma}`);
    if (forma === 'circular' && accesorios) return { Ca: 1.2, fuente: 'Tabla 4.3.22, nota 6 (accesorios de más del 1% del diámetro)' };
    if (bVD <= 4) return { Ca: f.ca1, fuente: 'Tabla 4.3.22, b VD <= 4 m²/s' };
    if (forma === 'circular') {
      if (bVD < 10) return { Ca: 1.2 + ((0.6 - 1.2) * (bVD - 4)) / 6, fuente: 'Tabla 4.3.22, nota 3 (interpolado con 0.6 en b VD = 10 m²/s)' };
      val.positivo('rugosidad hr', hr);
      return { Ca: caCilindroRugoso(VDz, hr), fuente: 'Tabla 4.3.22, nota 4 (Ca con VD a la altura del tramo y hr)' };
    }
    if (bVD < 10) return { Ca: f.ca1 + ((f.ca2 - f.ca1) * (bVD - 4)) / 6, fuente: 'Tabla 4.3.22, nota 3 (interpolado)' };
    return { Ca: f.ca2, fuente: 'Tabla 4.3.22, b VD >= 10 m²/s' };
  }

  /** Bc², ec. 4.4.17. */
  const fondoCilindro = (b, H, L) => 1 / (1 + 1.5 * Math.sqrt((b / L) ** 2 + (H / L) ** 2 + ((b * H) / (L * L)) ** 2));

  /** Ksc, ec. 4.4.19. */
  const reduccionTamano = (b, H, n, Vm) => 1 / (1 + Math.sqrt(((5.75 * b * n) / Vm) ** 2 + ((3.19 * H * n) / Vm) ** 2 + ((11.69 * n * n * b * H) / (Vm * Vm)) ** 2));

  /** FRR de una estructura cilíndrica, inciso 4.4.4.2. */
  function factorRafagaCilindro({ b, H, categoria, VR, FT, n, zeta }) {
    const D = V.dinamico;
    val.positivo('b', b);
    val.positivo('H', H);
    val.positivo('frecuencia', n);
    val.positivo('amortiguamiento', zeta);
    const { zmin } = V.datos.tabla442[val.categoria(categoria)];
    const zs = Math.max(0.6 * H, zmin);
    const Vm = D.velocidadMedia({ VR, FT, z: zs, categoria });
    const Iv = D.indiceTurbulencia(zs, categoria);
    const L = D.escalaTurbulencia(zs, categoria);
    const B2 = fondoCilindro(b, H, L);
    const SL = D.espectro(n, L, Vm);
    const Ksc = reduccionTamano(b, H, n, Vm);
    const R2 = (Math.PI / (4 * zeta)) * SL * Ksc;
    const v = Math.max(n * Math.sqrt(R2 / (B2 + R2)), 0.08);
    const kp = D.factorPico(v);
    const FRR = 1 + 2 * kp * Iv * Math.sqrt(B2 + R2);
    return { procedimiento: '4.4.4.2 (estructura cilíndrica)', zs, Vm, Iv, L, B2, SL, Ksc, R2, v, kp, FRR };
  }

  /** Car y Ka,máx de la Tabla 4.4.5 para cilindros, interpolados con log10(Re). */
  function constantesCilindro(Re) {
    const lr = Math.log10(Re);
    const lin = (x, x0, x1, y0, y1) => y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    const a = 5, b = Math.log10(5e5), c = 6;
    if (lr <= a) return { Car: 0.02, Kamax: 2.0, aL: 0.4, tramo: 'Re <= 1e5' };
    if (lr <= b) return { Car: lin(lr, a, b, 0.02, 0.005), Kamax: lin(lr, a, b, 2.0, 0.5), aL: 0.4, tramo: '1e5 < Re < 5e5 (interpolado)' };
    if (lr < c) return { Car: lin(lr, b, c, 0.005, 0.01), Kamax: lin(lr, b, c, 0.5, 1.0), aL: 0.4, tramo: '5e5 < Re < 1e6 (interpolado)' };
    return { Car: 0.01, Kamax: 1.0, aL: 0.4, tramo: 'Re >= 1e6' };
  }

  /** Vórtices periódicos, inciso 4.4.9, con masa uniforme m (me = m, ec. 4.4.51) y φ = (z/H)^λ. */
  function vortices({ H, b, circular, nY, zeta, m, lambda, VR, FT, categoria, rho }) {
    const D = V.dinamico;
    const St = circular ? 0.2 : 0.12;
    const VmH = D.velocidadMedia({ VR, FT, z: H, categoria });
    const Vcrit = (b * nY) / St;
    const desprecia = VmH < 0.8 * Vcrit;
    const Re = (b * Vcrit) / NU_AIRE;
    const k = circular ? constantesCilindro(Re) : { ...V.datos.tabla445prisma, tramo: 'prisma cuadrado' };
    const Iv = D.indiceTurbulencia(H, categoria);
    const Ka = k.Kamax * (Iv <= 0.25 ? 1 - 3 * Iv : 0.25);
    const sc = (zeta * m) / (Ka * rho * b * b);
    const c1 = ((k.aL * k.aL) / 2) * (1 - sc);
    const c2 = ((k.aL * k.aL) / Ka) * ((rho * b * b) / m) * ((k.Car * k.Car) / Math.pow(St, 4)) * (b / H);
    const sigma = b * Math.sqrt(c1 + Math.sqrt(c1 * c1 + c2));
    const kp = Math.SQRT2 * (1 + 1.2 * Math.atan(0.75 * Math.pow(sc, 4)));
    const YF = sigma * kp;
    const omega2 = Math.pow(2 * Math.PI * nY, 2);
    const Fw = (z) => omega2 * m * Math.pow(Math.max(z, 0) / H, lambda) * YF; // N/m
    const scruton = (4 * Math.PI * zeta * m) / (rho * b * b); // ec. 4.4.56
    return { St, VmH, Vcrit, desprecia, Re, ...k, Iv, Ka, sc, c1, c2, sigma, kp, YF, FwH: Fw(H), Fw, scruton, amplitudGrande: YF > 0.02 * b };
  }

  function validar(g) {
    val.positivo('altura H', g.H);
    val.positivo('ancho o diámetro b', g.b);
    if (g.H > 200) throw new EntradaInvalida('altura H', 'el MDOC limita el diseño a 200 m de altura (inciso 4.1.1)');
    if (!REDONDAS[g.forma] && !PRISMAS[g.forma]) throw new EntradaInvalida('forma', `forma de sección desconocida: ${g.forma}`);
    val.positivo('altura de tramo', g.dz);
    if (g.dz > g.H) throw new EntradaInvalida('altura de tramo', `no puede ser mayor que H (${g.H} m)`);
  }

  /**
   * @param {{H:number, b:number, forma:string, hr?:number, accesorios?:boolean, dz:number}} g
   * @param {{VR:number, FT:number, G:number, categoria:1|2|3|4}} viento
   * @param {{n1:number, nY?:number, zeta:number, m:number, lambda?:number}|null} din  datos dinámicos (m en kg/m)
   */
  function calcular(g, viento, din) {
    validar(g);
    const avisos = [];
    const { H, b, forma } = g;
    const circular = forma === 'circular';
    const Frz = (z) => V.velocidad.factorExposicion(z, viento.categoria);
    const VDkmh = (z) => V.velocidad.velocidadDiseno({ VR: viento.VR, Frz: Frz(z), FT: viento.FT });
    const VDH = VDkmh(H) / 3.6;
    const bVD = b * VDH;
    const LeB = H / b;
    const Kre = kre(LeB);
    if (LeB < 8) avisos.push(`H/b = ${LeB.toFixed(2)} es menor que 8, el primer valor de la Tabla A.4: se toma Kre = 0.7.`);
    if (circular && bVD > 4 && !g.accesorios && !(g.hr > 0)) throw new EntradaInvalida('rugosidad hr', 'con b VD > 4 m²/s el cilindro necesita la rugosidad de su superficie (Tabla 4.3.22, nota 5)');
    if (REDONDAS[forma] && !circular) avisos.push('El MDOC da la presión radial (pared de silos) solo para secciones circulares; aquí no se calcula.');

    // Tramos de abajo hacia arriba: [z0, z1], qz en z1.
    const tramos = [];
    for (let z0 = 0; z0 < H - 1e-9; z0 += g.dz) {
      const z1 = Math.min(z0 + g.dz, H);
      const VD = VDkmh(z1);
      const qz = V.presion.presionDinamica(viento.G, VD);
      const ca = coeficienteArrastre({ forma, bVD, VDz: VD / 3.6, hr: g.hr, accesorios: g.accesorios });
      const pn = Kre * ca.Ca * qz;
      const A = b * (z1 - z0);
      tramos.push({ z0, z1, zc: (z0 + z1) / 2, Frz: Frz(z1), VD, qz, Ca: ca.Ca, fuenteCa: ca.fuente, pn, A, F: pn * A });
    }

    // Dinámico.
    let dinamico = null;
    if (din) {
      val.positivo('frecuencia n1', din.n1);
      val.positivo('amortiguamiento', din.zeta);
      val.positivo('masa por unidad de altura', din.m);
      const nY = din.nY ?? din.n1;
      const lambda = din.lambda ?? 1.5;
      const T = 1 / Math.min(din.n1, nY);
      if (T > 5) throw new EntradaInvalida('frecuencia n1', `el periodo de ${T.toFixed(2)} s pasa de 5 s: fuera del alcance del inciso 4.4 (el MDOC pide túnel de viento)`);
      const ent = { b, H, categoria: viento.categoria, VR: viento.VR, FT: viento.FT, n: din.n1, zeta: din.zeta };
      const fr = circular ? factorRafagaCilindro(ent) : { procedimiento: '4.4.4.1 (estructura prismática)', ...V.dinamico.factorRafaga(ent) };
      if (!circular) avisos.push('El inciso 4.4.4.2 es para secciones circulares; para esta sección el FRR se calcula como estructura prismática (inciso 4.4.4.1).');
      const amplif = fr.FRR / (1 + 7 * fr.Iv);
      for (const t of tramos) { t.Feq = t.F * amplif; t.peq = t.pn * amplif; }
      const rho = V.dinamico.RHO_ESTANDAR * viento.G;
      const vor = vortices({ H, b, circular, nY, zeta: din.zeta, m: din.m, lambda, VR: viento.VR, FT: viento.FT, categoria: viento.categoria, rho });
      if (!circular && forma !== 'cuadradaLado' && forma !== 'cuadradaVertice') avisos.push('La Tabla 4.4.5 da constantes de vórtices solo para cilindros y prismas cuadrados; para esta sección se usan las del prisma cuadrado.');
      if (!vor.desprecia) {
        for (const t of tramos) t.Fw = vor.Fw(t.zc) * (t.z1 - t.z0);
        if (vor.amplitudGrande) avisos.push(`El desplazamiento transversal por vórtices (${(vor.YF * 1000).toFixed(1)} mm) pasa del 2% del diámetro: conviene revisar con un especialista o agregar amortiguamiento (inciso 4.4.9.4).`);
      }
      dinamico = { ...fr, amplif, nY, lambda, zeta: din.zeta, m: din.m, T, rho, vortices: vor };
    } else {
      avisos.push('Las chimeneas son estructuras Tipo 2 y Tipo 3 (inciso 4.1.4): falta el análisis dinámico (frecuencia, amortiguamiento y masa) y la revisión por vórtices.');
    }

    // Resultantes en la base.
    const suma = (k) => tramos.reduce((s, t) => s + (t[k] || 0), 0);
    const momento = (k) => tramos.reduce((s, t) => s + (t[k] || 0) * t.zc, 0);
    const base = { V: suma('F'), M: momento('F'), Veq: din ? suma('Feq') : null, Meq: din ? momento('Feq') : null, Vw: din && !dinamico.vortices.desprecia ? suma('Fw') : null, Mw: din && !dinamico.vortices.desprecia ? momento('Fw') : null };

    // Presión radial de la pared (sección circular): Cpe de silos con he/b limitado a 4 (alcance de la ec. 4.3.13).
    let radial = null;
    if (circular) {
      const heb = Math.min(LeB, 4);
      if (LeB > 4) avisos.push(`La presión radial usa el Cpe de la pared de silos (inciso 4.3.5.9), cuya ec. 4.3.13 llega hasta he/b = 4; con H/b = ${LeB.toFixed(2)} se evalúa con he/b = 4.`);
      const qH = tramos[tramos.length - 1].qz;
      radial = { heb, qH, angulos: [] };
      for (let beta = 0; beta <= 180; beta += 15) {
        const c = V.silos.cpePared(beta, heb);
        radial.angulos.push({ ...c, pe: c.Cpe * qH });
      }
    }

    return {
      tipo: 'chimenea',
      geometria: { H, b, forma, textoForma: (REDONDAS[forma] || PRISMAS[forma]).texto, hr: g.hr ?? null, accesorios: !!g.accesorios, dz: g.dz, LeB },
      VDH, bVD, Kre, tramos, dinamico, base, radial, avisos,
    };
  }

  /** Modelo para SAP2000: voladizo vertical empotrado en la base, una barra por tramo, cargas en Y (y vórtices en X). */
  function modelo(res, op = {}) {
    const nudos = [], barras = [];
    const nudo = (z) => { const n = { id: nudos.length + 1, x: 0, y: 0, z }; nudos.push(n); return n; };
    let ant = nudo(0);
    for (const t of res.tramos) {
      const n = nudo(t.z1);
      barras.push({ id: barras.length + 1, i: ant.id, j: n.id, tipo: 'columna', marco: 0, parte: 'fuste' });
      ant = n;
    }
    const patrones = [], cargas = [];
    const usar = res.dinamico ? 'Feq' : 'F';
    patrones.push({ nombre: 'W', theta: 0, caso: 1, cpi: 0, descripcion: res.dinamico ? 'Viento, fuerza estática equivalente Feq (ec. 4.4.4.b)' : 'Viento, presión neta estática (ec. 4.3.20)' });
    res.tramos.forEach((t, i) => cargas.push({ barra: i + 1, patron: 'W', dir: 'Y', a: 0, b: 1, w: t[usar] / (t.z1 - t.z0) / 1000 }));
    if (res.dinamico && !res.dinamico.vortices.desprecia) {
      patrones.push({ nombre: 'VORT', theta: 90, caso: 1, cpi: 0, descripcion: 'Vórtices periódicos, fuerza transversal Fw (ec. 4.4.46)' });
      res.tramos.forEach((t, i) => cargas.push({ barra: i + 1, patron: 'VORT', dir: 'X', a: 0, b: 1, w: t.Fw / (t.z1 - t.z0) / 1000 }));
    }
    const D = res.geometria.b;
    const tw = op.espesor ?? Math.max(D / 100, 0.006);
    return {
      geometria: res.geometria, apoyos: 'empotrados', espacial: true,
      marcos: [{ x: 0, nudosBase: [1], barras: barras.map((b) => b.id) }], nudos, barras, patrones, cargas,
      secciones: { COLUMNA: { tipo: 'tubo', d: D, tw } },
      notas: [
        'Voladizo vertical empotrado en la base; una barra por tramo con la carga uniforme del tramo (kN/m).',
        `Sección de arranque: tubo de acero de ${D} m de diámetro y ${(tw * 1000).toFixed(0)} mm de espesor; el usuario la cambia en SAP2000.`,
        'Las cargas no incluyen factores de carga; el viento puede venir de cualquier dirección.',
      ],
    };
  }

  V.chimeneas = { calcular, modelo, kre, coeficienteArrastre, caCilindroRugoso, factorRafagaCilindro, constantesCilindro, vortices, REDONDAS, PRISMAS, RUGOSIDAD, AMORTIGUAMIENTO };
})(globalThis.Viento = globalThis.Viento || {});
