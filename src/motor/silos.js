// Silos y tanques cilíndricos (etapa 6, bloque 4).
// MDOC CFE Diseño por Viento 2020, inciso 4.3.5.9, Figuras 4.3.18(a) y (b), Tabla 4.3.19:
//   Paredes: pe = Cpe KA KL qz(z) (ec. 4.3.12) con KA = 1 y KL = 1; Cpe = Ks Cpc (ec. 4.3.13),
//     Cpc = -0.5 + 0.4 cos β + 0.8 cos 2β + 0.3 cos 3β - 0.1 cos 4β - 0.05 cos 5β,
//     Ks = 1 si Cpc >= -0.15; si no, Ks = 1 - 0.55 (Cpc + 0.15) log10(he/b). qz a la altura z.
//   Techo (0° <= γ <= 30°): zona A -0.80, zona B -0.50 (Tabla 4.3.19); con γ < 10° la zona A es la franja de barlovento
//     de ancho 0.25 he; con 10° <= γ <= 30°, A = 0.6b de barlovento y B = 0.4b de sotavento (Figura 4.3.18(b)).
//     KA del inciso 4.3.5.1.1; KL de la Tabla 4.3.6 en la franja de barlovento de ancho a = 0.1b (45° a cada lado) y,
//     con γ > 15°, también junto a la punta del cono (0.2b x 0.5b). qz a la altura de referencia h.
//   Superficie inferior de tanques elevados: Cpe = 0.8 o -0.6; elevados menos de he/3, interpolado con 0.
//   Fuerza de arrastre global: Fa = 0.63 b he qz(h) (ec. 4.3.14).
//   Sin techo: Cpi = -0.9 - 0.35 log10(he/b) (ec. 4.3.15). Con techo cerrado se usa la Tabla 4.3.8 (sellado: -0.2 o 0).
// Alcance: 0.25 <= he/b <= 4; silos aislados o separados más de 2b; soportes no más altos que he para los Cpe.
//
// Requiere: errores.js, validar.js, velocidad.js, presion.js, cerradas.js.

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const val = V.validar;
  const rad = (g) => (g * Math.PI) / 180;

  function qzEn(viento, z) {
    const Frz = V.velocidad.factorExposicion(z, viento.categoria);
    const VD = V.velocidad.velocidadDiseno({ VR: viento.VR, Frz, FT: viento.FT });
    return { qz: V.presion.presionDinamica(viento.G, VD), Frz, VD };
  }

  /** Cpc de depósitos cilíndricos (ec. 4.3.13), β en grados desde la dirección del viento. */
  function cpc(beta) {
    const b = rad(beta);
    return -0.5 + 0.4 * Math.cos(b) + 0.8 * Math.cos(2 * b) + 0.3 * Math.cos(3 * b) - 0.1 * Math.cos(4 * b) - 0.05 * Math.cos(5 * b);
  }

  /** Ks, factor de corrección por esbeltez (ec. 4.3.13). */
  function ks(Cpc, heb) {
    return Cpc >= -0.15 ? 1 : 1 - 0.55 * (Cpc + 0.15) * Math.log10(heb);
  }

  /** Cpe de la pared en el ángulo β (también sirve para la presión radial de chimeneas, inciso 4.3.5.11). */
  function cpePared(beta, heb) {
    const c = cpc(beta);
    const k = ks(c, heb);
    return { beta, Cpc: c, Ks: k, Cpe: k * c };
  }

  function geometria(g) {
    val.positivo('diámetro b', g.b);
    val.positivo('altura de los muros he', g.he);
    const gamma = g.gamma ?? 0;
    val.noNegativo('inclinación del techo γ', gamma);
    const elev = g.elevacion ?? 0;
    val.noNegativo('altura del fondo sobre el terreno', elev);
    const techo = g.techo || 'cerrado';
    if (techo !== 'cerrado' && techo !== 'abierto') throw new EntradaInvalida('techo', 'debe ser cerrado o abierto');
    const heb = g.he / g.b;
    if (heb < 0.25 - 1e-9 || heb > 4 + 1e-9) {
      throw new EntradaInvalida('he/b', `vale ${heb.toFixed(2)}; el inciso 4.3.5.9 solo cubre 0.25 <= he/b <= 4 (fuera de ese intervalo, túnel de viento o un experto)`);
    }
    if (techo === 'cerrado' && gamma > 30 + 1e-9) {
      throw new EntradaInvalida('inclinación del techo', `de ${gamma}°; la Tabla 4.3.19 cubre de 0° a 30° (para más, túnel de viento o un experto)`);
    }
    const hc = techo === 'cerrado' ? (g.b / 2) * Math.tan(rad(gamma)) : 0;
    const H = elev + g.he + hc;
    const href = elev + g.he + hc / 2;
    return { b: g.b, he: g.he, gamma: techo === 'cerrado' ? gamma : 0, elevacion: elev, techo, heb, hc, H, href, areaTecho: (Math.PI * g.b * g.b) / 4 };
  }

  /**
   * Cálculo completo.
   * @param {{b:number, he:number, gamma?:number, elevacion?:number, techo?:'cerrado'|'abierto', areaTecho?:number}} g
   * @param {{VR:number, FT:number, G:number, categoria:number}} viento
   * @param {{cpi?:number[]}} [opciones] cpi para techo cerrado (por omisión sellado: -0.2 y 0, Tabla 4.3.8(a)).
   */
  function calcular(g, viento, opciones = {}) {
    const geo = geometria(g);
    const avisos = [];
    const pared = qzEn(viento, geo.elevacion + geo.he); // qz en lo alto de la pared
    const ref = qzEn(viento, geo.href);
    const qh = ref.qz;

    // Paredes: β de 0° a 180° cada 15° (simétrico), qz en lo alto de la pared (varía con z).
    const angulos = [];
    for (let beta = 0; beta <= 180; beta += 15) {
      const c = cpePared(beta, geo.heb);
      angulos.push({ ...c, pe: c.Cpe * pared.qz });
    }
    const zPared = [geo.elevacion + Math.min(10, geo.he), geo.elevacion + geo.he].filter((z, i, a) => a.indexOf(z) === i);
    const qPared = zPared.map((z) => ({ z, ...qzEn(viento, z) }));

    // Presión interior.
    let cpi, fuenteCpi;
    if (geo.techo === 'abierto') {
      cpi = [-0.9 - 0.35 * Math.log10(geo.heb)];
      fuenteCpi = 'Ec. 4.3.15 (silo o tanque sin techo)';
    } else {
      cpi = opciones.cpi && opciones.cpi.length ? opciones.cpi : [-0.2, 0];
      fuenteCpi = opciones.cpi && opciones.cpi.length ? 'Capturado (Tabla 4.3.8 con aberturas en el techo, inciso 4.3.5.1.2)' : 'Tabla 4.3.8(a), sellado: -0.2 o 0';
    }
    const pi = cpi.map((c) => c * qh);

    // Techo.
    let techo = null;
    if (geo.techo === 'cerrado') {
      const areaKA = g.areaTecho ?? geo.areaTecho;
      const KA = V.cerradas.factorKA(areaKA);
      const a = 0.1 * geo.b;
      const zonas = geo.gamma < 10
        ? [{ zona: 'A', donde: `franja de barlovento de ancho 0.25 he = ${(0.25 * geo.he).toFixed(2)} m`, Cpe: -0.8 },
          { zona: 'B', donde: 'resto del techo', Cpe: -0.5 }]
        : [{ zona: 'A', donde: `0.6b = ${(0.6 * geo.b).toFixed(2)} m de barlovento`, Cpe: -0.8 },
          { zona: 'B', donde: `0.4b = ${(0.4 * geo.b).toFixed(2)} m de sotavento`, Cpe: -0.5 }];
      for (const z of zonas) z.pe = z.Cpe * KA * qh;
      // Recubrimientos: KL de la Tabla 4.3.6 (como CBA1 y CBA2) con a = 0.1b; KL Cpe no menor que -3.0.
      const locales = [];
      const franjas = [{ KL: 1.5, area: a * a, txt: `área de hasta a² = ${(a * a).toFixed(3)} m²` }, { KL: 2.0, area: 0.25 * a * a, txt: `área de hasta 0.25 a² = ${(0.25 * a * a).toFixed(3)} m²` }];
      const sitios = [{ donde: 'franja del borde de barlovento (a = 0.1b, 45° a cada lado)', Cpe: -0.8 }];
      if (geo.gamma > 15) sitios.push({ donde: 'junto a la punta del cono (0.2b x 0.5b, zona B)', Cpe: -0.5 });
      for (const s of sitios) {
        for (const f of franjas) {
          const KLCpe = Math.max(f.KL * s.Cpe, -3.0);
          locales.push({ donde: `${s.donde}, ${f.txt}`, Cpe: s.Cpe, KL: f.KL, KLCpe, pe: KLCpe * qh });
        }
      }
      techo = { KA, areaKA, a, zonas, locales, fuente: geo.gamma < 10 ? 'Tabla 4.3.19 y Figura 4.3.18(b), γ < 10°' : 'Tabla 4.3.19 y Figura 4.3.18(b), 10° <= γ <= 30°' };
    }

    // Superficie inferior de tanques elevados.
    let fondo = null;
    if (geo.elevacion > 0) {
      const f = Math.min(1, geo.elevacion / (geo.he / 3));
      const Cpe = [0.8 * f, -0.6 * f];
      fondo = { factor: f, Cpe, pe: Cpe.map((c) => c * qh), nota: f < 1 ? `elevado menos de he/3: Cpe interpolado con 0 (factor ${f.toFixed(3)})` : 'Cpe = 0.8 o -0.6' };
      if (geo.elevacion > geo.he + 1e-9) {
        avisos.push(`Los soportes (${geo.elevacion} m) son más altos que el tanque (he = ${geo.he} m): los Cpe de la Figura 4.3.18 solo valen con soportes no más altos que he; la fuerza de arrastre Fa sí aplica. Consulta túnel de viento o un experto para las presiones.`);
      }
    }

    // Fuerza de arrastre global.
    const Fa = 0.63 * geo.b * geo.he * qh; // N
    const zFa = geo.elevacion + geo.he / 2;

    avisos.push(...V.cerradas.limitacionesEstatico({ tipo: 'cerrada', H: geo.H, D: geo.b, gamma: geo.gamma, FT: viento.FT }));

    return {
      tipo: 'silo', geometria: geo, qh, qRef: ref, qPared: qPared, paredZ: geo.elevacion + geo.he, qParedTope: pared.qz,
      pared: angulos, cpi, fuenteCpi, pi, techo, fondo,
      arrastre: { Fa, kN: Fa / 1000, z: zFa, M: (Fa / 1000) * zFa, ecuacion: 'Fa = 0.63 b he qz(h) (ec. 4.3.14)' },
      avisos,
    };
  }

  V.silos = { calcular, cpc, ks, cpePared, geometria, qzEn };
})(globalThis.Viento = globalThis.Viento || {});
