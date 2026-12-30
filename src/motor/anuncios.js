// Anuncio espectacular: letrero sobre un poste (etapa 6, bloque 5, tanda 2).
// El MDOC no tiene un inciso propio; se arma con dos incisos que sí tiene:
//   Letrero, inciso 4.3.5.8 (V.letreros): pn = Cpn KP qz(H), con 0°, 45° y 90°.
//   Poste, inciso 4.3.5.11 (V.chimeneas): pn = Kre Ca qz por tramos de dz, qz en la parte alta de cada tramo, Kre de la
//   Tabla A.4 con Le/b = Hp/D, Ca de la Tabla 4.3.22 o 4.3.23. El poste va de 0 a la base del letrero (Hp = H - h); la parte
//   que queda detrás del letrero no se carga (la tapa el letrero). Rugosidad por omisión: acero galvanizado (0.15 mm).
// Elementos mecánicos en la base del poste: cortante y momento con el letrero a su altura zF y el poste por tramos; torsión
// con la excentricidad de la resultante del letrero respecto al eje del poste (que se supone a la mitad del largo b).
//
// Requiere: letreros.js, chimeneas.js.

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const val = V.validar;

  /**
   * @param {{b, h, H, solidez?, forma?, D, hr?, dz?, periodo?}} g  forma del poste: llave de V.chimeneas.REDONDAS o PRISMAS
   * @param {{VR, FT, G, categoria}} viento
   */
  function calcular(g, viento, din = null) {
    const letrero = V.letreros.calcular({ tipo: 'letrero', b: g.b, h: g.h, H: g.H, solidez: g.solidez, periodo: g.periodo }, viento);
    const D = val.positivo('diámetro o ancho del poste D', g.D);
    const forma = g.forma || 'circular';
    const Hp = g.H - g.h;
    if (Hp <= 0) throw new EntradaInvalida('altura del letrero h', 'debe ser menor que la altura total H: el poste necesita algo de altura');
    const dz = g.dz ? val.positivo('altura de los tramos dz', g.dz) : Math.max(Hp / 10, 0.5);
    const avisos = [...letrero.avisos];
    const LeB = Hp / D;
    const Kre = V.chimeneas.kre(LeB);
    if (LeB < 8) avisos.push(`Hp/D = ${LeB.toFixed(2)} es menor que 8, el primer valor de la Tabla A.4: se toma Kre = 0.7.`);
    const VDk = (z) => V.velocidad.velocidadDiseno({ VR: viento.VR, Frz: V.velocidad.factorExposicion(z, viento.categoria), FT: viento.FT });
    const bVD = (D * VDk(Hp)) / 3.6;
    const tramos = [];
    for (let z0 = 0; z0 < Hp - 1e-9; z0 += dz) {
      const z1 = Math.min(z0 + dz, Hp);
      const VD = VDk(z1);
      const qz = V.presion.presionDinamica(viento.G, VD);
      const ca = V.chimeneas.coeficienteArrastre({ forma, bVD, VDz: VD / 3.6, hr: g.hr ?? V.chimeneas.RUGOSIDAD.aceroGalv.hr });
      const pn = Kre * ca.Ca * qz;
      const A = D * (z1 - z0);
      tramos.push({ z0, z1, zc: (z0 + z1) / 2, VD, qz, Ca: ca.Ca, fuenteCa: ca.fuente, pn, A, F: (pn * A) / 1000 });
    }
    // Análisis dinámico (inciso 4.4.4.1 con la Figura 4.4.2 b, masa concentrada): zs = h1 + h/2 (h1 = altura del poste), con el
    // largo b y la altura h del letrero en B² y en las admitancias. Feq = F FRR / (1 + 7 Iv(zs)) en el letrero y en el poste.
    let dinamico = null;
    if (din) {
      const fr = V.dinamico.factorRafaga({ b: g.b, H: g.h, zs: Hp + g.h / 2, categoria: viento.categoria, VR: viento.VR, FT: viento.FT, n: din.n1, zeta: din.zeta });
      if (1 / din.n1 > 5) throw new EntradaInvalida('frecuencia n1', 'el periodo pasa de 5 s: fuera del alcance del inciso 4.4');
      dinamico = { ...fr, n1: din.n1, zeta: din.zeta, amplif: fr.FRR / (1 + 7 * fr.Iv) };
      for (const t of tramos) t.Feq = t.F * dinamico.amplif;
    }
    const k = dinamico ? dinamico.amplif : 1;
    const Vp = tramos.reduce((s, t) => s + t.F, 0) * k;
    const Mp = tramos.reduce((s, t) => s + t.F * t.zc, 0) * k;
    // Combinaciones en la base por dirección y caso del letrero (kN, kN·m).
    const base = [];
    for (const d of letrero.direcciones) {
      d.casos.forEach((c, j) => {
        const e = c.x - g.b / 2; // excentricidad respecto al poste
        const Fl = c.F * k;
        const Vl = Math.abs(Fl);
        base.push({ theta: d.theta, caso: j + 1, Fletrero: Fl, Fest: c.F, zF: c.z, e,
          V: (d.theta === 90 ? 0 : Vp) + Vl, M: (d.theta === 90 ? 0 : Mp) + Vl * c.z, T: Math.abs(Fl * e) });
      });
    }
    avisos.push('El viento sobre el poste se suma con 0° y 45° (llega de frente); con 90° el letrero recibe presiones paralelas a su plano y el poste se carga en la otra dirección: revísalo aparte si rige.');
    if (!din && !g.periodo) avisos.push('Captura el periodo del anuncio: si pasa de 1 s no es Tipo 1 y necesita el análisis dinámico (inciso 4.4).');
    if (!din && g.periodo > 1) avisos.push('Con periodo mayor que 1 s activa el análisis dinámico (inciso 4.4.4.1, Figura 4.4.2 b).');
    return { tipo: 'anuncio', geometria: { ...g, forma, Hp, dz, LeB }, letrero, poste: { Kre, bVD, tramos, V: Vp, M: Mp }, dinamico, base, avisos };
  }

  /** Poste empotrado con una barra por tramo y un nudo a la altura de la resultante del letrero (patrones por dirección). */
  function modelo(res, op = {}) {
    const g = res.geometria;
    const nudos = [], barras = [];
    const nudo = (z) => { const n = { id: nudos.length + 1, x: 0, y: 0, z }; nudos.push(n); return n; };
    let ant = nudo(0);
    for (const t of res.poste.tramos) { const n = nudo(t.z1); barras.push({ id: barras.length + 1, i: ant.id, j: n.id, tipo: 'columna', marco: 0 }); ant = n; }
    const zF = res.letrero.geometria.zF;
    const arriba = nudo(zF);
    barras.push({ id: barras.length + 1, i: ant.id, j: arriba.id, tipo: 'columna', marco: 0 });
    const patrones = [], cargas = [], cargasNudo = [];
    for (const b of res.base) {
      const nombre = b.theta === 90 ? `W90C${b.caso}` : `W${b.theta}`;
      patrones.push({ nombre, theta: b.theta, caso: b.caso, cpi: 0, descripcion: `Viento a ${b.theta} grados${b.theta === 90 ? `, caso ${b.caso}` : ''}` });
      res.poste.tramos.forEach((t, i) => cargas.push({ barra: i + 1, patron: nombre, dir: b.theta === 90 ? 'X' : 'Y', a: 0, b: 1, w: (res.dinamico ? t.Feq : t.F) / (t.z1 - t.z0) }));
      cargasNudo.push({ nudo: arriba.id, patron: nombre, F2: b.Fletrero, M3: -b.Fletrero * b.e });
    }
    const D = g.D, tw = op.espesor ?? Math.max(D / 100, 0.006);
    return {
      geometria: g, apoyos: 'empotrados', espacial: true,
      marcos: [{ x: 0, nudosBase: [1], barras: barras.map((b) => b.id) }], nudos, barras, patrones, cargas, cargasNudo,
      secciones: { COLUMNA: { tipo: 'tubo', d: D, tw } },
      notas: ['Poste empotrado; el letrero se representa con su fuerza resultante y la torsión por excentricidad en el nudo de la altura zF.'],
    };
  }

  V.anuncios = { calcular, modelo };
})(globalThis.Viento = globalThis.Viento || {});
