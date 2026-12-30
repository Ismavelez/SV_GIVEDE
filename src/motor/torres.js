// Torres de celosía aisladas y de telecomunicaciones con accesorios (etapa 6, bloque 5, tanda 2).
// MDOC CFE Diseño por Viento 2020 (ecuaciones leídas en las páginas del MDOC como imagen):
//   Estático, incisos 4.3.5.12 y 4.3.5.13: por tramo (mínimo 10), Fat = Cat AAt qz(zta) (ec. 4.3.21 y 4.3.22), qz a la mitad del tramo.
//     Cat de la Tabla 4.3.24 (miembros planos; cuadrada sobre una cara o una esquina, triangular), 4.3.25 (cuadrada con
//     miembros circulares) o 4.3.26 (triangular con miembros circulares), con la solidez φ de la cara frontal y, en circulares,
//     b VD del miembro (interpolado entre 3 y 6 m²/s).
//   Accesorios, inciso 4.3.5.13.2: simétricos en todas las caras, su área se suma a AAt con el mismo Cat; si no,
//     Cate = Cat + ΔCat (ec. 4.3.23), ΔCat = Cau Kre Kin Aa / AAt (ec. 4.3.24); Kin de las ec. 4.3.25 a 4.3.32.
//   Dinámico, inciso 4.4.5: Feq(z) = qz / (1 + 7 Iv(zs)) Cat AAt FRRT (ec. 4.4.20) con zs = H y
//     FRRT = 1 + 2 Iv kp √(Bta² + Rta²) [CRG / CG] FM (ec. 4.4.21);
//     Bta² = 1 / (1 + 2 √(H b) / L(zs)) (4.4.22); Rta² = π / (4 ζest) SL Rh Rb (4.4.23);
//     SL = 4 (n L / V'D) / (1 + 71 (n L / V'D)²)^(5/6) (4.4.24); Rh = 1 / (1 + 2 n H / V'D), Rb = 1 / (1 + 3.5 n b / V'D) (4.4.25 a 4.4.28);
//     kp de 4.4.29 con v de 4.4.30; CRG = (1 - 3/4 λB) / (α' + 3), CG = 1/(2α' + 3) - λB/(2α' + 4), λB = 1 - bH/b0 (4.4.31 a 4.4.33);
//     FM = mtotal / (5 mr) [(0.5 bH/b0 - 0.3)(λm - 2) + 0.14] (1 - 0.4 ln λm) (4.4.34.a), mr = ∫ m φ² dz con φ = (z/H)^λm,
//     λm = 2 (cuadradas) o 1.75 (triangulares).
// Supuestos: ancho y solidez varían linealmente entre la base y la punta; la masa por metro es proporcional al ancho.
//
// Requiere: errores.js, validar.js, velocidad.js, presion.js, dinamico.js, chimeneas.js, elementos.js.

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const val = V.validar;
  const lin = (t, x) => V.elementos.lineal(t, x);

  /** Tablas 4.3.24 a 4.3.26 como [φ, Cat]. */
  const T24 = {
    cara: [[0.1, 3.5], [0.2, 2.8], [0.3, 2.5], [0.4, 2.1], [0.5, 1.8]],
    esquina: [[0.1, 3.9], [0.2, 3.2], [0.3, 2.9], [0.4, 2.6], [0.5, 2.3]],
    triangular: [[0.1, 3.1], [0.2, 2.7], [0.3, 2.3], [0.4, 2.1], [0.5, 1.9]],
  };
  const T25 = {
    sub: { cara: [[0.05, 2.2], [0.1, 2.0], [0.2, 1.9], [0.3, 1.9]], esquina: [[0.05, 2.5], [0.1, 2.3], [0.2, 2.3], [0.3, 2.3]] },
    super: { cara: [[0.05, 1.4], [0.1, 1.4], [0.2, 1.5], [0.3, 1.7]], esquina: [[0.05, 1.6], [0.1, 1.6], [0.2, 1.7], [0.3, 1.9]] },
  };
  const T26 = { sub: [[0.05, 1.8], [0.1, 1.7], [0.2, 1.7], [0.3, 1.7]], super: [[0.05, 1.2], [0.1, 1.2], [0.2, 1.3], [0.3, 1.4]] };

  /** Cat de un tramo. */
  function coeficienteCat({ seccion, direccion, miembros, phi, bVD }) {
    if (miembros !== 'circulares') {
      const t = seccion === 'triangular' ? T24.triangular : T24[direccion === 'esquina' ? 'esquina' : 'cara'];
      return { Cat: lin(t, phi), fuente: 'Tabla 4.3.24' };
    }
    const pick = (sub, sup, tabla) => {
      if (bVD <= 3) return { Cat: lin(sub, phi), fuente: `${tabla}, flujo subcrítico (b VD < 3 m²/s)` };
      if (bVD >= 6) return { Cat: lin(sup, phi), fuente: `${tabla}, flujo supercrítico (b VD >= 6 m²/s)` };
      const a = lin(sub, phi), c = lin(sup, phi);
      return { Cat: a + ((c - a) * (bVD - 3)) / 3, fuente: `${tabla}, interpolado en b VD (nota 4)` };
    };
    if (seccion === 'triangular') return pick(T26.sub, T26.super, 'Tabla 4.3.26');
    const d = direccion === 'esquina' ? 'esquina' : 'cara';
    return pick(T25.sub[d], T25.super[d], 'Tabla 4.3.25');
  }

  /** Kin, ec. 4.3.25 a 4.3.32. tipo: 'cara' | 'enrejado' | 'cilindrico'. */
  function factorKin({ tipo, seccion, Cat, phi, thetaA = 90, bw = 0 }) {
    const x = Cat * phi;
    const tri = seccion === 'triangular';
    if (tipo === 'cara') return (1.5 + 0.5 * Math.cos((2 * (thetaA - 90) * Math.PI) / 180)) * Math.exp(-(tri ? 1.8 : 1.2) * x * x);
    if (tipo === 'enrejado') return Math.exp(-(tri ? 1.8 : 1.4) * Math.pow(x, 1.5));
    if (tipo === 'cilindrico') {
      const k = tri ? 6.8 - 5 * Math.exp(-40 * bw ** 3) : 2.7 - 1.3 * Math.exp(-3 * bw * bw);
      return Math.exp(-k * Math.pow(x, 1.5));
    }
    throw new EntradaInvalida('accesorio', `tipo de accesorio desconocido: ${tipo}`);
  }

  function validar(g) {
    val.positivo('altura H', g.H);
    val.positivo('ancho en la base b0', g.b0);
    val.positivo('ancho en la punta bH', g.bH);
    if (g.bH > g.b0) throw new EntradaInvalida('ancho en la punta bH', 'no puede ser mayor que el de la base b0');
    if (g.H > 200) throw new EntradaInvalida('altura H', 'el MDOC limita el diseño a 200 m de altura (inciso 4.1.1)');
    if (!Number.isInteger(g.n) || g.n < 1) throw new EntradaInvalida('número de tramos', 'debe ser un entero de 1 o más');
    for (const [k, v] of [['solidez en la base', g.phi0], ['solidez en la punta', g.phiH]]) {
      val.positivo(k, v);
      if (v > 1) throw new EntradaInvalida(k, 'no puede ser mayor que 1');
    }
    if (g.miembros === 'circulares') val.positivo('diámetro de los miembros', g.dMiembro);
  }

  /**
   * @param {{H, b0, bH, n, seccion:'cuadrada'|'triangular', direccion?:'cara'|'esquina', miembros:'planos'|'circulares', dMiembro?,
   *          phi0, phiH, accesorios?:Array<{z, Aa, simetrico?, tipo?, Cau?, LeB?, thetaA?, b?}>}} g
   * @param {{VR, FT, G, categoria}} viento
   * @param {{n1, zeta, masa}|null} din  masa total en kg
   */
  function calcular(g, viento, din) {
    validar(g);
    const avisos = [];
    if (g.n < 10) avisos.push(`El MDOC pide dividir la torre en 10 tramos como mínimo (incisos 4.3.5.12 y 4.4.5); usas ${g.n}.`);
    const h = g.H / g.n;
    const tramos = [];
    for (let i = 0; i < g.n; i++) {
      const z0 = i * h, z1 = (i + 1) * h, zc = (z0 + z1) / 2;
      const b = g.b0 + ((g.bH - g.b0) * zc) / g.H;
      const phi = g.phi0 + ((g.phiH - g.phi0) * zc) / g.H;
      const Frz = V.velocidad.factorExposicion(zc, viento.categoria);
      const VD = V.velocidad.velocidadDiseno({ VR: viento.VR, Frz, FT: viento.FT });
      const qz = V.presion.presionDinamica(viento.G, VD);
      const bVD = g.miembros === 'circulares' ? (g.dMiembro * VD) / 3.6 : null;
      const c = coeficienteCat({ seccion: g.seccion, direccion: g.direccion, miembros: g.miembros, phi, bVD });
      const AAt = phi * b * h;
      tramos.push({ i: i + 1, z0, z1, zc, b, phi, Frz, VD, qz, bVD, Cat: c.Cat, fuente: c.fuente, AAt, Aac: 0, dCat: 0, Cate: c.Cat, accesorios: [] });
    }
    // Accesorios en el tramo que contiene su altura.
    for (const a of g.accesorios || []) {
      val.noNegativo('altura del accesorio', a.z);
      val.positivo('área del accesorio Aa', a.Aa);
      const t = tramos[Math.min(g.n - 1, Math.floor(a.z / h))];
      if (a.simetrico) { t.Aac += a.Aa; t.accesorios.push({ ...a, nota: 'simétrico: su área se suma a AAt con el mismo Cat' }); continue; }
      val.positivo('Cau del accesorio', a.Cau);
      const Kre = a.LeB ? V.chimeneas.kre(a.LeB) : 1;
      const Kin = factorKin({ tipo: a.tipo, seccion: g.seccion, Cat: t.Cat, phi: t.phi, thetaA: a.thetaA, bw: a.b ? a.b / t.b : 0 });
      const dCat = (a.Cau * Kre * Kin * a.Aa) / t.AAt;
      t.dCat += dCat;
      t.accesorios.push({ ...a, Kre, Kin, dCat });
    }
    for (const t of tramos) {
      t.Cate = t.Cat + t.dCat;
      t.Aef = t.AAt + t.Aac;
      t.F = t.Cate * t.Aef * t.qz;
      if (t.phi > 0.5 && g.miembros !== 'circulares') avisos.push(`Tramo ${t.i}: φ = ${t.phi.toFixed(2)} pasa de 0.5; se usa el último valor de la Tabla 4.3.24.`);
    }

    let dinamico = null;
    if (din) {
      val.positivo('frecuencia n1', din.n1);
      val.positivo('amortiguamiento', din.zeta);
      val.positivo('masa total', din.masa);
      const D = V.dinamico;
      const zs = g.H;
      const Vm = D.velocidadMedia({ VR: viento.VR, FT: viento.FT, z: zs, categoria: viento.categoria });
      const Iv = D.indiceTurbulencia(zs, viento.categoria);
      const L = D.escalaTurbulencia(zs, viento.categoria);
      const bm = (g.b0 + g.bH) / 2;
      const B2 = 1 / (1 + (2 * Math.sqrt(g.H * bm)) / L);
      const f = (din.n1 * L) / Vm;
      const SL = (4 * f) / Math.pow(1 + 71 * f * f, 5 / 6);
      const Rh = 1 / (1 + (2 * din.n1 * g.H) / Vm), Rb = 1 / (1 + (3.5 * din.n1 * bm) / Vm);
      const R2 = (Math.PI / (4 * din.zeta)) * SL * Rh * Rb;
      const v = Math.max(din.n1 * Math.sqrt(R2 / (B2 + R2)), 0.08);
      const kp = D.factorPico(v);
      const { alfa } = V.datos.tabla441[viento.categoria];
      const lamB = 1 - g.bH / g.b0;
      const CRG = (1 - 0.75 * lamB) / (alfa + 3);
      const CG = 1 / (2 * alfa + 3) - lamB / (2 * alfa + 4);
      const lamM = g.seccion === 'triangular' ? 1.75 : 2;
      // Masa por metro proporcional al ancho: m(z) = k b(z); mr = ∫ m φ² dz con φ = (z/H)^λm (integración numérica).
      const N = 400;
      let sb = 0, sbp = 0;
      for (let k = 0; k < N; k++) {
        const z = ((k + 0.5) * g.H) / N;
        const b = g.b0 + ((g.bH - g.b0) * z) / g.H;
        sb += b; sbp += b * Math.pow(z / g.H, 2 * lamM);
      }
      const razon = sb / sbp; // mtotal / mr
      // La ec. 4.4.34.a impresa dice 0.14; con ella FM vale 0.10 en una torre uniforme y Feq queda por debajo de la fuerza
      // estática. La fórmula original (Holmes, AS/NZS 1170.2) usa 1.4, que da FM = 1.0. Se usa 1.4 y se avisa.
      const cteFM = din.cteFM ?? 1.4;
      const FM = (razon / 5) * ((0.5 * g.bH / g.b0 - 0.3) * (lamM - 2) + cteFM) * (1 - 0.4 * Math.log(lamM));
      if (cteFM !== 0.14) avisos.push('Factor de masa FM (ec. 4.4.34.a): el MDOC impreso dice 0.14, que daría FM de 0.10 y una fuerza dinámica menor que la estática; se usa 1.4, como en la fórmula original de Holmes (AS/NZS 1170.2). Es una pregunta para la CFE.');
      const FRRT = 1 + 2 * Iv * kp * Math.sqrt(B2 + R2) * (CRG / CG) * FM;
      const amplif = FRRT / (1 + 7 * Iv);
      for (const t of tramos) t.Feq = t.F * amplif;
      if (1 / din.n1 > 5) throw new EntradaInvalida('frecuencia n1', 'el periodo pasa de 5 s: fuera del alcance del inciso 4.4');
      dinamico = { zs, Vm, Iv, L, bm, B2, SL, Rh, Rb, R2, v, kp, alfa, lamB, CRG, CG, lamM, razon, cteFM, FM, FRRT, amplif, n1: din.n1, zeta: din.zeta, masa: din.masa };
    } else {
      avisos.push('Las torres de celosía son estructuras Tipo 2 (inciso 4.1.4): falta el análisis dinámico del inciso 4.4.5 (frecuencia, amortiguamiento y masa).');
    }
    // Antenas: fuerzas puntuales en su centroide. Para la torre Gh = FRRT / (1 + 7 Iv) (inciso 4.3.5.13.5); en la antena, Gh = 1.
    // La fuerza que empuja la torre en la dirección del viento es Fa (UHF) o Fam cos θ + Fsm sen θ (microondas, eje a θ del viento).
    const antenas = (g.antenas || []).map((a) => {
      const r = a.tipo === 'uhf' ? antenaUHF(a, viento) : antenaMicroondas({ ...a, tipo: a.subtipo }, viento, 1);
      const th = ((r.theta || 0) * Math.PI) / 180;
      r.Fviento = a.tipo === 'uhf' ? r.Fa : r.Fam * Math.cos(th) + r.Fsm * Math.sin(th);
      if (dinamico) r.FvientoEq = r.Fviento * dinamico.amplif;
      return r;
    });
    const suma = (k) => tramos.reduce((s, t) => s + (t[k] || 0), 0) + antenas.reduce((s, a) => s + (a[k === 'F' ? 'Fviento' : 'FvientoEq'] || 0), 0);
    const momento = (k) => tramos.reduce((s, t) => s + (t[k] || 0) * t.zc, 0) + antenas.reduce((s, a) => s + (a[k === 'F' ? 'Fviento' : 'FvientoEq'] || 0) * a.z, 0);
    const base = { V: suma('F'), M: momento('F'), Veq: dinamico ? suma('Feq') : null, Meq: dinamico ? momento('Feq') : null };
    return { tipo: 'torre', geometria: { ...g, h }, tramos, antenas, dinamico, base, avisos };
  }


  // ───────────── Antenas, incisos 4.3.5.13.4 y 4.3.5.13.5 ─────────────

  /** Tabla 4.3.27. */
  const UHF = { cuadrada: 1.4, pentagonal: 1.5, hexagonal: 1.9 };

  /** Tablas A.5 a A.8, de 0° a 180° cada 10° como [Ca, Cs, Cm]; de 190° a 350° Ca es simétrico y Cs, Cm cambian de signo
   *  (así se leen las tablas; se corrigen tres erratas de impresión: A.5 Cm a 210° y A.6 Cm a 20°, que pierden el signo
   *  o el punto, y A.7 Cm a 250°). */
  const MICROONDAS = {
    sinReflector: [[1.5508, 0, 0], [1.5391, -0.0469, -0.0254], [1.5469, -0.0508, -0.0379], [1.5547, -0.0313, -0.0422], [1.5938, 0.0078, -0.0535], [1.6641, 0.0898, -0.0691], [1.6484, 0.2422, -0.0871], [1.3672, 0.457, -0.0078], [0.7617, 0.3789, 0.1], [-0.0117, 0.3438, 0.1313], [-0.4023, 0.3828, 0.132], [-0.4609, 0.4141, 0.134], [-0.457, 0.457, 0.143], [-0.4688, 0.4688, 0.1461], [-0.5742, 0.4453, 0.132], [-0.7734, 0.3906, 0.1086], [-0.8672, 0.293, 0.0836], [-0.9453, 0.1445, 0.0508], [-1.0547, 0, 0]],
    conReflector: [[0.8633, 0, 0], [0.8594, 0.1484, -0.0797], [0.8203, 0.2969, -0.1113], [0.7617, 0.4102, -0.1082], [0.6641, 0.4883, -0.0801], [0.5469, 0.5313, -0.0445], [0.418, 0.5, -0.0008], [0.3125, 0.4609, 0.0508], [0.2266, 0.4375, 0.1047], [0.1328, 0.4063, 0.1523], [0.0313, 0.3906, 0.1695], [-0.0664, 0.3711, 0.1648], [-0.1641, 0.3477, 0.1578], [-0.293, 0.3203, 0.1395], [-0.4102, 0.3047, 0.0906], [-0.5195, 0.2734, 0.0516], [-0.6016, 0.2266, 0.0246], [-0.6563, 0.1484, 0.0086], [-0.6914, 0, 0]],
    tambor: [[1.2617, 0, 0], [1.2617, 0.0977, -0.0281], [1.25, 0.1758, -0.0453], [1.2109, 0.2344, -0.052], [1.1563, 0.2813, -0.0488], [1.0859, 0.3047, -0.0324], [0.9453, 0.3672, -0.0086], [0.6719, 0.4766, 0.0227], [0.2734, 0.582, 0.0695], [-0.1094, 0.625, 0.098], [-0.3438, 0.6016, 0.1125], [-0.5391, 0.5313, 0.1141], [-0.7109, 0.4375, 0.1039], [-0.8594, 0.3125, 0.0926], [-0.9336, 0.2305, 0.0777], [-0.957, 0.1758, 0.0617], [-0.9727, 0.1484, 0.0438], [-0.9961, 0.0977, 0.023], [-1.0156, 0, 0]],
    rejilla: [[0.5352, 0, 0], [0.5234, 0.1016, 0.0168], [0.5078, 0.1797, 0.0289], [0.4609, 0.2305, 0.0383], [0.4063, 0.2617, 0.0449], [0.3438, 0.2734, 0.0496], [0.2344, 0.2813, 0.0527], [0.1289, 0.2734, 0.0555], [0.0391, 0.25, 0.0492], [-0.0508, 0.2422, 0.0434], [-0.1172, 0.2734, 0.0469], [-0.1875, 0.2852, 0.0504], [-0.2656, 0.2773, 0.0512], [-0.3359, 0.2617, 0.0496], [-0.4063, 0.2344, 0.0445], [-0.4766, 0.2031, 0.0371], [-0.5469, 0.1563, 0.0273], [-0.5859, 0.0859, 0.0148], [-0.5938, 0, 0]],
  };

  /** Ca, Cs, Cm de una antena de microondas a θ grados (interpolados cada 10°). */
  function coeficientesMicroondas(tipo, theta) {
    const t = MICROONDAS[tipo];
    if (!t) throw new EntradaInvalida('tipo de antena', `desconocido: ${tipo}`);
    let a = ((theta % 360) + 360) % 360, signo = 1;
    if (a > 180) { a = 360 - a; signo = -1; }
    const i = Math.min(17, Math.floor(a / 10)), u = (a - 10 * i) / 10;
    const c = [0, 1, 2].map((k) => t[i][k] + (t[i + 1][k] - t[i][k]) * u);
    return { Ca: c[0], Cs: signo * c[1], Cm: signo * c[2] };
  }

  const qzEn = (z, viento) => {
    const Frz = V.velocidad.factorExposicion(z, viento.categoria);
    return V.presion.presionDinamica(viento.G, V.velocidad.velocidadDiseno({ VR: viento.VR, Frz, FT: viento.FT }));
  };

  /** Antena UHF: Fa = Kre Ca AA qz (ec. 4.3.33), Kre con longitud = 2 h (Tabla A.4), AA = b h. */
  function antenaUHF({ seccion, b, h, z }, viento) {
    val.positivo('ancho de la antena UHF', b);
    val.positivo('altura de la antena UHF', h);
    val.noNegativo('altura del centroide', z);
    const Ca = UHF[seccion];
    if (!Ca) throw new EntradaInvalida('sección de la antena UHF', 'cuadrada, pentagonal o hexagonal (Tabla 4.3.27); para otras secciones se necesita túnel de viento');
    const Kre = V.chimeneas.kre((2 * h) / b);
    const AA = b * h, qz = qzEn(z, viento);
    return { tipo: 'uhf', seccion, b, h, z, Ca, Kre, AA, qz, Fa: Kre * Ca * AA * qz };
  }

  /** Antena de microondas: Fam = Gh Ca Aa qz, Fsm = Gh Cs Aa qz, Mm = Gh Cm Aa D1 qz (ec. 4.3.34 a 4.3.36). */
  function antenaMicroondas({ tipo, D1, theta = 0, z, Aa }, viento, Gh = 1) {
    val.positivo('diámetro de la antena D1', D1);
    val.noNegativo('altura del centroide', z);
    const A = Aa ?? (Math.PI * D1 * D1) / 4;
    const c = coeficientesMicroondas(tipo, theta);
    const qz = qzEn(z, viento);
    return { tipo: 'microondas', subtipo: tipo, D1, theta, z, Aa: A, ...c, qz, Gh, Fam: Gh * c.Ca * A * qz, Fsm: Gh * c.Cs * A * qz, Mm: Gh * c.Cm * A * D1 * qz };
  }

  // ───────────── Modelo para SAP2000 ─────────────

  /**
   * Torre espacial de barras: patas, horizontales en cada nivel y cruces en cada cara de cada tramo. Viento en +Y; con
   * viento sobre una esquina la torre se gira 45° (una esquina hacia el viento). La fuerza de cada tramo (Feq si hay
   * análisis dinámico) se reparte por mitades entre los nudos de su nivel bajo y su nivel alto, por partes iguales entre las
   * patas; la de cada antena va a los nudos del nivel más cercano.
   */
  function modelo(res, op = {}) {
    const g = res.geometria;
    const nPatas = g.seccion === 'triangular' ? 3 : 4;
    const giro = g.seccion !== 'triangular' && g.direccion === 'esquina' ? Math.PI / 4 : 0;
    const esquinas = (b) => {
      if (nPatas === 4) return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => {
        const X = (x * b) / 2, Y = (y * b) / 2;
        return [X * Math.cos(giro) - Y * Math.sin(giro), X * Math.sin(giro) + Y * Math.cos(giro)];
      });
      const r = b / Math.sqrt(3); // triángulo equilátero de lado b, una cara de frente al viento (lado y = -r/2)
      return [[-b / 2, -r / 2], [b / 2, -r / 2], [0, r]];
    };
    const nudos = [], barras = [], niveles = [];
    for (let k = 0; k <= g.n; k++) {
      const z = k * g.h, b = g.b0 + ((g.bH - g.b0) * z) / g.H;
      niveles.push(esquinas(b).map(([x, y]) => { const n = { id: nudos.length + 1, x, y, z }; nudos.push(n); return n.id; }));
    }
    const barra = (i, j, seccion) => barras.push({ id: barras.length + 1, i, j, tipo: seccion === 'PATA' ? 'columna' : 'trabe', seccion, marco: 0 });
    for (let k = 0; k < g.n; k++) {
      const A = niveles[k], B = niveles[k + 1];
      for (let p = 0; p < nPatas; p++) barra(A[p], B[p], 'PATA');
      for (let p = 0; p < nPatas; p++) { const q = (p + 1) % nPatas; barra(A[p], B[q], 'DIAGONAL'); barra(A[q], B[p], 'DIAGONAL'); }
      for (let p = 0; p < nPatas; p++) barra(B[p], B[(p + 1) % nPatas], 'HORIZONTAL');
    }
    const usar = res.dinamico ? 'Feq' : 'F';
    const cargasNudo = [];
    const aNivel = (k, F) => niveles[k].forEach((id) => cargasNudo.push({ nudo: id, patron: 'W', F2: F / nPatas }));
    res.tramos.forEach((t, i) => { aNivel(i, t[usar] / 2000); aNivel(i + 1, t[usar] / 2000); });
    // Cada antena se reparte en línea recta entre los dos niveles que la rodean: así se conservan su fuerza y su momento en la base.
    for (const a of res.antenas || []) {
      const F = (res.dinamico ? a.FvientoEq : a.Fviento) / 1000, x = Math.min(a.z / g.h, g.n);
      const k0 = Math.min(Math.floor(x), g.n - 1), u = x - k0;
      aNivel(k0, F * (1 - u)); aNivel(k0 + 1, F * u);
    }
    // Las cargas de un mismo nudo se suman (SAP2000 acepta una fila por nudo y patrón).
    const suma = new Map();
    for (const c of cargasNudo) suma.set(c.nudo, (suma.get(c.nudo) || 0) + c.F2);
    return {
      geometria: g, apoyos: 'empotrados', espacial: true,
      marcos: [{ x: 0, nudosBase: niveles[0], barras: barras.map((b) => b.id) }], nudos, barras, cargas: [],
      cargasNudo: [...suma].map(([nudo, F2]) => ({ nudo, patron: 'W', F2 })),
      patrones: [{ nombre: 'W', theta: 0, caso: 1, cpi: 0, descripcion: res.dinamico ? 'Viento, Feq (ec. 4.4.20)' : 'Viento, Fat (ec. 4.3.21)' }],
      secciones: {
        PATA: { tipo: 'tubo', d: op.dPata || 0.168, tw: 0.0071 },
        DIAGONAL: { tipo: 'tubo', d: 0.073, tw: 0.0052 },
        HORIZONTAL: { tipo: 'tubo', d: 0.073, tw: 0.0052 },
      },
      notas: ['Torre de barras con patas, horizontales y cruces; secciones de arranque en tubo que el usuario cambia en SAP2000.'],
    };
  }

  V.torres = { calcular, modelo, coeficienteCat, factorKin, antenaUHF, antenaMicroondas, coeficientesMicroondas, T24, T25, T26, UHF, MICROONDAS };
})(globalThis.Viento = globalThis.Viento || {});
