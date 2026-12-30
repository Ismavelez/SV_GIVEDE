// Análisis dinámico de edificios altos de planta rectangular (estructuras prismáticas Tipo 2).
// MDOC CFE Diseño por Viento 2020, inciso 4.4 y Apéndice 4B.
//
//   V'D = FT F'rz VR / 3.6                                       (4.4.1), en m/s, promedio de 10 min
//   FRR = 1 + 2 kp Iv(zs) √(B² + R²)                             (4.4.5)
//   Feq(z) = [ pe / (1 + 7 Iv(zs)) · FRR − pi ] Aexp             (4.4.4.a)
//   Vórtices: se desprecian si V'D(H) < 0.8 Vcrít, Vcrít = b n1,y / St          (4.4.44 y 4.4.45)
//   Servicio: aceleración (B.11 a B.13) y desplazamiento (B.9) con la VR de servicio
//
// Convención: θ = 0° es el viento normal a la fachada de ancho B (muro 1); θ = 90°, normal a la fachada
// de ancho D (muro 2). En cada dirección, b es el ancho perpendicular al viento y d el fondo.
// Muros de barlovento y sotavento llevan FRR; muros laterales y cubierta, no (Ejemplo de aplicación 5).
// La masa se supone uniforme en la altura, así que la masa equivalente me (4.4.51) es igual a m.
//
// Requiere: errores.js, validar.js, interpolar.js, datos/tablas-mdoc.js, velocidad.js, presion.js, cerradas.js

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const val = V.validar;
  const T = () => V.datos;
  const RHO_ESTANDAR = 1.225; // kg/m³, densidad del aire del Apéndice 4B
  const G_TIERRA = 9.81; // m/s², para expresar aceleraciones en mili-g

  // ───────────── Inciso 4.4.2: velocidad media ─────────────

  /** F'rz, ecuaciones 4.4.2.a a 4.4.2.c (Tabla 4.4.1; δ de la Tabla 4.2.2). */
  function factorExposicionMedia(z, categoria) {
    val.noNegativo('z', z);
    const { b, alfa } = T().tabla441[val.categoria(categoria)];
    const { delta } = T().tabla422[categoria];
    if (z <= 10) return 0.702 * b;
    return 0.702 * b * Math.pow(Math.min(z, delta) / 10, alfa);
  }

  /** V'D en m/s, ecuación 4.4.1. */
  function velocidadMedia({ VR, FT, z, categoria }) {
    return (val.positivo('FT', FT) * factorExposicionMedia(z, categoria) * val.positivo('VR', VR)) / 3.6;
  }

  // ───────────── Inciso 4.4.4.1: factor de respuesta de ráfaga ─────────────

  /** Iv(zs), ecuación 4.4.6 (Tabla 4.4.2). */
  function indiceTurbulencia(zs, categoria) {
    const { d, z0, zmin } = T().tabla442[val.categoria(categoria)];
    const { alfa } = T().tabla441[categoria];
    if (zs <= zmin) return 1 / Math.log(zmin / z0);
    return d * Math.pow(zs / 10, -alfa);
  }

  /** L(zs) en m, ecuación 4.4.8. */
  function escalaTurbulencia(zs, categoria) {
    const { alfa, zmin } = T().tabla442[val.categoria(categoria)];
    return 300 * Math.pow(Math.max(zs, zmin) / 200, alfa);
  }

  /** B², ecuación 4.4.7. */
  const respuestaFondo = (b, h, L) => 1 / (1 + 0.9 * Math.pow((b + h) / L, 0.63));

  /** SL(zs, n), ecuación 4.4.10. */
  function espectro(n, L, Vm) {
    const f = (n * L) / Vm;
    return (6.8 * f) / Math.pow(1 + 10.2 * f, 5 / 3);
  }

  /** Rh(ηh) o Rb(ηb), ecuaciones 4.4.11.a y 4.4.12.a. */
  function admitancia(eta) {
    if (eta === 0) return 1;
    return 1 / eta - (1 / (2 * eta * eta)) * (1 - Math.exp(-2 * eta));
  }

  /** kp, ecuación 4.4.14, con v de la ecuación 4.4.15 (v >= 0.08 Hz, kp >= 3.0). */
  function factorPico(v) {
    const x = Math.sqrt(2 * Math.log(600 * v));
    return Math.max(x + 0.6 / x, 3.0);
  }

  /**
   * Factor de respuesta de ráfaga de una estructura prismática vertical (Figura 4.4.2 a): zs = 0.6 H >= zmín.
   * @param {{b:number, H:number, categoria:1|2|3|4, VR:number, FT:number, n:number, zeta:number}} e
   */
  function factorRafaga({ b, H, categoria, VR, FT, n, zeta, zs: zsDado }) {
    val.positivo('b', b);
    val.positivo('H', H);
    val.positivo('frecuencia', n);
    val.positivo('amortiguamiento', zeta);
    const { zmin } = T().tabla442[val.categoria(categoria)];
    // zs = 0.6 H (Figura 4.4.2 a) o el que da quien llama (Figura 4.4.2 b: masas concentradas, zs = h1 + h/2), nunca menor que zmín.
    const zs = Math.max(zsDado ?? 0.6 * H, zmin);
    const Frzp = factorExposicionMedia(zs, categoria);
    const Vm = velocidadMedia({ VR, FT, z: zs, categoria });
    const Iv = indiceTurbulencia(zs, categoria);
    const L = escalaTurbulencia(zs, categoria);
    const B2 = respuestaFondo(b, H, L);
    const etaH = (4.6 * H * n) / Vm;
    const etaB = (4.6 * b * n) / Vm;
    const Rh = admitancia(etaH);
    const Rb = admitancia(etaB);
    const SL = espectro(n, L, Vm);
    const R2 = (Math.PI / (4 * zeta)) * SL * Rh * Rb;
    const v = Math.max(n * Math.sqrt(R2 / (B2 + R2)), 0.08);
    const kp = factorPico(v);
    const FRR = 1 + 2 * kp * Iv * Math.sqrt(B2 + R2);
    return { zs, Frzp, Vm, Iv, L, B2, etaH, etaB, Rh, Rb, SL, R2, v, kp, FRR };
  }

  // ───────────── Inciso 4.4.1 e inciso 4.1.4: clasificación ─────────────

  /**
   * Tipo de estructura según su respuesta ante el viento (inciso 4.1.4) y si aplica el procedimiento del 4.4.
   * @param {{H:number, B:number, D:number, n0:number, n90:number}} e
   */
  function clasificar({ H, B, D, n0, n90 }) {
    const esbeltez = H / Math.min(B, D);
    const T1 = 1 / Math.min(n0, n90);
    const motivos = [];
    if (esbeltez > 5) motivos.push(`H/D = ${esbeltez.toFixed(2)} > 5`);
    if (T1 > 1 && T1 <= 5) motivos.push(`periodo T = ${T1.toFixed(2)} s, entre 1 y 5 s`);
    const fuera = [];
    if (H > 200) fuera.push(`la altura de ${H} m pasa de 200 m`);
    if (T1 > 5) fuera.push(`el periodo de ${T1.toFixed(2)} s pasa de 5 s`);
    if (fuera.length) {
      return { esbeltez, T: T1, tipo: null, aplica: false, motivos, texto: `Fuera del alcance del inciso 4.4: ${fuera.join(' y ')}. El MDOC pide pruebas en túnel de viento (inciso 4.1.5.2) o un estudio de dinámica de fluidos computacional avalado por expertos.` };
    }
    if (motivos.length) {
      return { esbeltez, T: T1, tipo: 2, aplica: true, motivos, texto: `Tipo 2 (inciso 4.1.4): ${motivos.join(' y ')}. Se diseña con el análisis dinámico del inciso 4.4.` };
    }
    return { esbeltez, T: T1, tipo: 1, aplica: true, motivos, texto: `Tipo 1 (H/D = ${esbeltez.toFixed(2)} <= 5 y T = ${T1.toFixed(2)} s <= 1 s): basta el análisis estático; el dinámico se muestra como comparación.` };
  }

  // ───────────── Niveles y presiones ─────────────

  /** Alturas de los niveles (0, h, 2h, ..., H) y su altura tributaria (la mitad en los extremos). */
  function niveles(H, hEntrepiso) {
    val.positivo('altura de entrepiso', hEntrepiso);
    if (hEntrepiso > H) throw new EntradaInvalida('altura de entrepiso', `no puede ser mayor que la altura del edificio (${H} m)`);
    const z = [];
    for (let k = 0; k * hEntrepiso < H - 1e-9; k++) z.push(k * hEntrepiso);
    z.push(H);
    const trib = z.map((_, i) => ((i < z.length - 1 ? z[i + 1] : z[i]) - (i > 0 ? z[i - 1] : z[i])) / 2);
    return { z, trib };
  }

  /** Forma modal φ(z) = (z/H)^λ (Apéndice 4B, ecuación B.10b). */
  const formaModal = (z, H, lambda) => Math.pow(Math.max(z, 0) / H, lambda);

  /** Kb, ecuación B.10b. */
  function factorKb(alfa, lambda) {
    return Math.pow(1.67, 2 * alfa) / (1 + (2 * alfa - lambda) / (1 + 2 * lambda));
  }

  /** Límite de aceleración de la Tabla B.4, en mili-g. */
  function limiteAceleracion(uso, n) {
    const t = T().tablaB4;
    const fila = t[uso];
    if (!fila) throw new EntradaInvalida('uso', `debe ser oficinas o residencial, se recibió ${uso}`);
    return { limite: fila.a * Math.log(n) + fila.c, enIntervalo: n >= t.nMin && n <= t.nMax, uso: fila.texto };
  }

  // ───────────── Cálculo completo de un edificio ─────────────

  function validarEntradas(e) {
    for (const k of ['VR', 'VRserv', 'FT', 'H', 'B', 'D', 'hEntrepiso', 'n0', 'n90', 'zeta', 'densidad', 'lambda']) {
      val.positivo(k, e[k]);
    }
    val.categoria(e.categoria);
    if (e.zeta >= 0.2) throw new EntradaInvalida('zeta', `una relación de amortiguamiento de ${e.zeta} no es razonable (la Tabla 4.4.3 va de 0.002 a 0.016)`);
    if (e.lambda > 3) throw new EntradaInvalida('lambda', `el exponente de la forma modal debe estar entre 0.5 y 2 (B.10b usa 1.0 o 1.5), se recibió ${e.lambda}`);
  }

  /**
   * Análisis estático y dinámico de un edificio de planta rectangular, en las direcciones 0° y 90°.
   * @param {object} e  VR y VRserv (km/h), FT, categoria, msnm, tau (o G), H, B, D, hEntrepiso (m),
   *                    n0 y n90 (Hz), zeta, densidad (kg/m³), lambda, uso ('oficinas'|'residencial'),
   *                    cpi (lista de Cpi, por omisión sellado: -0.2 y 0)
   */
  function edificio(e) {
    validarEntradas(e);
    const clasificacion = clasificar(e);
    if (!clasificacion.aplica) throw new EntradaInvalida('H', clasificacion.texto);
    const G = e.G != null ? val.positivo('G', e.G) : V.presion.factorG(e.msnm, e.tau);
    const rho = RHO_ESTANDAR * G; // densidad del aire del sitio, para vórtices (inciso 4.4.9)
    const cpi = e.cpi || T().tabla438a.sellada.cpi;
    const { z, trib } = niveles(e.H, e.hEntrepiso);
    const uso = e.uso || 'oficinas';

    const perfil = z.map((zi) => {
      const Frz = V.velocidad.factorExposicion(zi, e.categoria);
      const VD = V.velocidad.velocidadDiseno({ VR: e.VR, Frz, FT: e.FT });
      return { z: zi, Frz, VD, qz: V.presion.presionDinamica(G, VD), Vm: velocidadMedia({ VR: e.VR, FT: e.FT, z: zi, categoria: e.categoria }) };
    });
    const qH = perfil[perfil.length - 1].qz;
    const pis = cpi.map((c) => ({ Cpi: c, pi: c * qH }));

    const direcciones = [0, 90].map((theta) => {
      const b = theta === 0 ? e.B : e.D;
      const d = theta === 0 ? e.D : e.B;
      const n = theta === 0 ? e.n0 : e.n90; // en la dirección del viento
      const nT = theta === 0 ? e.n90 : e.n0; // perpendicular al viento
      const fr = factorRafaga({ b, H: e.H, categoria: e.categoria, VR: e.VR, FT: e.FT, n, zeta: e.zeta });
      const amplif = fr.FRR / (1 + 7 * fr.Iv);
      const CpeSot = V.cerradas.cpeSotavento({ normal: true, gamma: 0, db: d / b });
      const pSot = CpeSot * qH;

      // Fuerzas por nivel para cada Cpi (caso 1, 2, ...): barlovento, sotavento y neta (empuje total en la dirección del viento)
      const casos = pis.map(({ Cpi, pi }) => {
        const filas = perfil.map((p, i) => {
          const A = b * trib[i];
          const pe = 0.8 * p.qz;
          const Fbar = (pe * amplif - pi) * A;
          const Fsot = (pSot * amplif - pi) * A;
          const FbarE = (pe - pi) * A;
          const FsotE = (pSot - pi) * A;
          return { z: p.z, A, pe, Fbar, Fsot, F: Fbar - Fsot, FbarE, FsotE, FE: FbarE - FsotE };
        });
        return { Cpi, pi, filas, ...acumulados(filas) };
      });

      // Vórtices periódicos, inciso 4.4.9 (prisma de sección rectangular, St = 0.12)
      const vortices = calcularVortices({ e, b, nT, rho, G });

      // Servicio, Apéndice 4B: aceleración y desplazamiento con la VR de servicio
      const servicio = calcularServicio({ e, b, n, nT, CpeSot, uso });

      return { theta, b, d, n, nT, ...fr, amplif, CpeSot, pSot, casos, vortices, servicio };
    });

    // Muros laterales (Tabla 4.3.3) y cubierta (Tabla 4.3.4 b), estáticos, con qz a la altura H y KA = 1
    const lateralesYCubierta = [0, 90].map((theta) => {
      const d = theta === 0 ? e.D : e.B;
      return {
        theta,
        laterales: V.cerradas.zonasLateral(e.H, d).map((zona) => ({ ...zona, pe: zona.Cpe * qH })),
        cubierta: V.cerradas.zonasTecho434b(e.H, d, d).map((zona) => ({ ...zona, pe1: zona.caso1 * qH, pe2: zona.caso2 * qH })),
      };
    });

    return { clasificacion, G, rho, cpi, perfil, qH, pis, direcciones, lateralesYCubierta, uso };
  }

  /** Cortante y momento de volteo acumulados desde la azotea (fuerza neta F y la estática FE). */
  function acumulados(filas) {
    let V0 = 0, M0 = 0, VE = 0, ME = 0;
    const cortante = new Array(filas.length);
    for (let i = filas.length - 1; i >= 0; i--) {
      V0 += filas[i].F;
      VE += filas[i].FE;
      cortante[i] = V0;
    }
    for (const f of filas) {
      M0 += f.F * f.z;
      ME += f.FE * f.z;
    }
    return { cortante, Vbase: V0, Mbase: M0, VbaseE: VE, MbaseE: ME };
  }

  function calcularVortices({ e, b, nT, rho }) {
    const { Car, Kamax, aL, St } = T().tabla445prisma;
    const VmH = velocidadMedia({ VR: e.VR, FT: e.FT, z: e.H, categoria: e.categoria });
    const Vcrit = (b * nT) / St;
    const desprecia = VmH < 0.8 * Vcrit;
    const m = e.densidad * e.B * e.D; // masa por unidad de altura, kg/m
    const Iv = indiceTurbulencia(e.H, e.categoria);
    const Ka = Kamax * (Iv <= 0.25 ? 1 - 3 * Iv : 0.25);
    const sc = (e.zeta * m) / (Ka * rho * b * b);
    const c1 = ((aL * aL) / 2) * (1 - sc);
    const c2 = ((aL * aL) / Ka) * ((rho * b * b) / m) * ((Car * Car) / Math.pow(St, 4)) * (b / e.H);
    const sigma = b * Math.sqrt(c1 + Math.sqrt(c1 * c1 + c2));
    const kp = Math.SQRT2 * (1 + 1.2 * Math.atan(0.75 * Math.pow(sc, 4)));
    const YF = sigma * kp;
    const omega2 = Math.pow(2 * Math.PI * nT, 2);
    const Fw = (z) => omega2 * m * formaModal(z, e.H, e.lambda) * YF; // N/m, ecuación 4.4.46
    const scruton = (4 * Math.PI * e.zeta * m) / (rho * b * b); // ecuación 4.4.56
    // Con c1 > 0 (poca masa o amortiguamiento) la amplitud tiende al límite aL·b de enclavamiento: se marca para revisión
    const amplitudGrande = YF > 0.02 * b;
    return { VmH, Vcrit, desprecia, m, Iv, Ka, sc, c1, c2, sigma, kp, YF, FwH: Fw(e.H), Fw, scruton, amplitudGrande };
  }

  function calcularServicio({ e, b, n, nT, CpeSot, uso }) {
    const fr = factorRafaga({ b, H: e.H, categoria: e.categoria, VR: e.VRserv, FT: e.FT, n, zeta: e.zeta });
    const R = Math.sqrt(fr.R2);
    const x = Math.sqrt(2 * Math.log(n * 600));
    const kp = x + 0.6 / x; // ecuación B.12, v = n1,x y T = 600 s
    const { alfa } = T().tabla441[e.categoria];
    const Kb = factorKb(alfa, e.lambda);
    const Ca = 0.8 + Math.abs(CpeSot);
    const me = e.densidad * e.B * e.D;
    const base = (RHO_ESTANDAR * b * Ca * fr.Vm * fr.Vm) / me;
    const sigmaA = (z) => base * fr.Iv * R * Kb * formaModal(z, e.H, e.lambda); // B.13
    const aMax = (z) => kp * sigmaA(z); // B.11
    const XMax = (z) => formaModal(z, e.H, e.lambda) * (RHO_ESTANDAR * b * Ca * fr.Vm * fr.Vm) / (2 * me * Math.pow(2 * Math.PI * n, 2)) * fr.FRR * Kb; // B.9
    const aH = aMax(e.H);
    const miliG = (aH / G_TIERRA) * 1000;
    const lim = limiteAceleracion(uso, nT);
    return {
      ...fr, R, kpA: kp, Kb, Ca, me,
      sigmaA, aMax, XMax,
      sigmaH: sigmaA(e.H), aH, miliG, limite: lim.limite, limiteEnIntervalo: lim.enIntervalo, uso: lim.uso,
      cumpleAceleracion: miliG <= lim.limite,
      XH: XMax(e.H), XLimite: e.H / 500, cumpleDesplazamiento: XMax(e.H) <= e.H / 500,
    };
  }

  V.dinamico = {
    factorExposicionMedia,
    velocidadMedia,
    indiceTurbulencia,
    escalaTurbulencia,
    respuestaFondo,
    espectro,
    admitancia,
    factorPico,
    factorRafaga,
    clasificar,
    niveles,
    formaModal,
    factorKb,
    limiteAceleracion,
    edificio,
    RHO_ESTANDAR,
  };
})(globalThis.Viento = globalThis.Viento || {});
