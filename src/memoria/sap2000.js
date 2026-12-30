// Exportación del modelo de marcos con cargas de viento a SAP2000 (archivo de texto .s2k, etapa 5).
// SAP2000 lo abre con File > Import > SAP2000 .s2k Text File. Unidades del archivo: kN, m, C.
// Requiere: marcos.js (el modelo que se exporta).
//
// El modelo es de marcos planos en el plano YZ: se activan solo UY, UZ y RX, así que no hace falta
// modelar contravientos para que el análisis corra. Las secciones son propuestas de arranque que el
// usuario cambia en SAP2000.

(function (V) {
  'use strict';

  /** Propiedades de una sección I simétrica a partir de sus dimensiones, en m. */
  function propiedadesI({ d, bf, tf, tw }) {
    const hw = d - 2 * tf;
    const A = 2 * bf * tf + hw * tw;
    const I33 = (bf * d ** 3 - (bf - tw) * hw ** 3) / 12;
    const I22 = (2 * tf * bf ** 3 + hw * tw ** 3) / 12;
    const J = (2 * bf * tf ** 3 + (d - tf) * tw ** 3) / 3;
    const Z33 = bf * tf * (d - tf) + (tw * hw ** 2) / 4;
    const Z22 = (tf * bf ** 2) / 2 + (hw * tw ** 2) / 4;
    return {
      A, J, I33, I22, AS2: d * tw, AS3: (5 / 3) * bf * tf,
      S33: I33 / (d / 2), S22: I22 / (bf / 2), Z33, Z22, R33: Math.sqrt(I33 / A), R22: Math.sqrt(I22 / A),
    };
  }

  /** Propiedades de un tubo circular de diámetro exterior d y espesor tw, en m. */
  function propiedadesTubo({ d, tw }) {
    const di = d - 2 * tw;
    const A = (Math.PI / 4) * (d ** 2 - di ** 2);
    const I = (Math.PI / 64) * (d ** 4 - di ** 4);
    const Z = (d ** 3 - di ** 3) / 6;
    return { A, J: 2 * I, I33: I, I22: I, AS2: A / 2, AS3: A / 2, S33: I / (d / 2), S22: I / (d / 2), Z33: Z, Z22: Z, R33: Math.sqrt(I / A), R22: Math.sqrt(I / A) };
  }

  /** Secciones de arranque (perfiles IR comunes en naves); el usuario las cambia en SAP2000. */
  const SECCIONES = {
    COLUMNA: { d: 0.457, bf: 0.191, tf: 0.0145, tw: 0.009 },
    TRABE: { d: 0.406, bf: 0.178, tf: 0.0128, tw: 0.0077 },
  };

  const n = (x) => {
    if (Math.abs(x) < 1e-12) return '0';
    const s = Number(x.toPrecision(10)).toString();
    return s.includes('e') ? x.toExponential(6).toUpperCase() : s;
  };
  const fila = (pares) => '   ' + pares.map(([k, v]) => `${k}=${v}`).join('   ');

  /**
   * El archivo no lleva comentarios propios (SAP2000 solo lee tablas); el origen queda en la memoria de cálculo.
   * @param {object} mod  resultado de Viento.marcos.modelo
   * @param {{titulo?:string, secciones?:object}} op
   * @returns {string} contenido del archivo .s2k
   */
  function s2k(mod, op = {}) {
    const secciones = { ...SECCIONES, ...(mod.secciones || {}), ...(op.secciones || {}) };
    const forma = (s) => (s.tipo === 'tubo' ? 'Pipe' : '"I/Wide Flange"');
    const L = [];
    const tabla = (nombre, filas) => {
      L.push(`TABLE:  "${nombre}"`);
      for (const f of filas) L.push(fila(f));
      L.push('');
    };
    const ahora = new Date();
    L.push(`File ${op.archivo || 'nave.s2k'} was saved on ${ahora.getMonth() + 1}/${ahora.getDate()}/${String(ahora.getFullYear()).slice(2)} at ${ahora.toTimeString().slice(0, 8)}`);
    L.push('');

    // Sin SteelCode: SAP2000 26 no reconoce los nombres de versiones anteriores y marca errores; se usa el de la instalación.
    tabla('PROGRAM CONTROL', [[['ProgramName', 'SAP2000'], ['Version', '26.3.0'], ['CurrUnits', '"KN, m, C"']]]);
    const e3 = mod.espacial ? 'Yes' : 'No'; // modelos espaciales (chimeneas): los 6 grados de libertad
    tabla('ACTIVE DEGREES OF FREEDOM', [[['UX', e3], ['UY', 'Yes'], ['UZ', 'Yes'], ['RX', 'Yes'], ['RY', e3], ['RZ', e3]]]);
    tabla('COORDINATE SYSTEMS', [[['Name', 'GLOBAL'], ['Type', 'Cartesian'], ['X', 0], ['Y', 0], ['Z', 0], ['AboutZ', 0], ['AboutY', 0], ['AboutX', 0]]]);

    tabla('MATERIAL PROPERTIES 01 - GENERAL', [[['Material', 'A992Fy50'], ['Type', 'Steel'], ['SymType', 'Isotropic'], ['TempDepend', 'No'], ['Color', 'Yellow']]]);
    tabla('MATERIAL PROPERTIES 02 - BASIC MECHANICAL PROPERTIES', [[['Material', 'A992Fy50'], ['UnitWeight', '76.9729'], ['UnitMass', '7.849'], ['E1', '199947978.8'], ['G12', '76903068.77'], ['U12', '0.3'], ['A1', '1.17E-05']]]);
    tabla('MATERIAL PROPERTIES 03A - STEEL DATA', [[['Material', 'A992Fy50'], ['Fy', '344737.9'], ['Fu', '448159.3'], ['EffFy', '379211.6'], ['EffFu', '492975.2'], ['SSCurveOpt', 'Simple'], ['SSHysType', 'Kinematic'], ['CoupModType', '"Von Mises"'], ['SHard', '0.02'], ['SMax', '0.14'], ['SRup', '0.2'], ['FinalSlope', '-0.1']]]);

    tabla('FRAME SECTION PROPERTIES 01 - GENERAL', Object.entries(secciones).map(([nombre, s]) => {
      const p = s.tipo === 'tubo' ? propiedadesTubo(s) : propiedadesI(s);
      const dims = s.tipo === 'tubo' ? [['t3', n(s.d)], ['tw', n(s.tw)]] : [['t3', n(s.d)], ['t2', n(s.bf)], ['tf', n(s.tf)], ['tw', n(s.tw)], ['t2b', n(s.bf)], ['tfb', n(s.tf)]];
      return [['SectionName', nombre], ['Material', 'A992Fy50'], ['Shape', forma(s)], ...dims,
        ['Area', n(p.A)], ['TorsConst', n(p.J)], ['I33', n(p.I33)], ['I22', n(p.I22)], ['AS2', n(p.AS2)], ['AS3', n(p.AS3)],
        ['S33', n(p.S33)], ['S22', n(p.S22)], ['Z33', n(p.Z33)], ['Z22', n(p.Z22)], ['R33', n(p.R33)], ['R22', n(p.R22)]];
    }));

    tabla('JOINT COORDINATES', mod.nudos.map((j) => [['Joint', j.id], ['CoordSys', 'GLOBAL'], ['CoordType', 'Cartesian'], ['XorR', n(j.x)], ['Y', n(j.y)], ['Z', n(j.z)], ['SpecialJt', 'No'], ['GlobalX', n(j.x)], ['GlobalY', n(j.y)], ['GlobalZ', n(j.z)]]));

    const fijo = mod.apoyos === 'empotrados';
    tabla('JOINT RESTRAINT ASSIGNMENTS', mod.marcos.flatMap((m) => m.nudosBase).map((id) => [['Joint', id], ['U1', 'Yes'], ['U2', 'Yes'], ['U3', 'Yes'], ['R1', fijo ? 'Yes' : 'No'], ['R2', fijo ? 'Yes' : 'No'], ['R3', fijo ? 'Yes' : 'No']]));

    tabla('CONNECTIVITY - FRAME', mod.barras.map((b) => [['Frame', b.id], ['JointI', b.i], ['JointJ', b.j], ['IsCurved', 'No']]));
    const secDe = (b) => b.seccion || (b.tipo === 'columna' ? 'COLUMNA' : 'TRABE');
    tabla('FRAME SECTION ASSIGNMENTS', mod.barras.map((b) => [['Frame', b.id], ['SectionType', forma(secciones[secDe(b)])], ['AutoSelect', 'N.A.'], ['AnalSect', secDe(b)], ['DesignSect', secDe(b)], ['MatProp', 'Default']]));

    tabla('LOAD PATTERN DEFINITIONS', [
      [['LoadPat', 'DEAD'], ['DesignType', 'Dead'], ['SelfWtMult', '1']],
      ...mod.patrones.map((p) => [['LoadPat', p.nombre], ['DesignType', 'Wind'], ['SelfWtMult', '0'], ['AutoLoad', 'None']]),
    ]);
    tabla('LOAD CASE DEFINITIONS', [
      [['Case', 'DEAD'], ['Type', 'LinStatic'], ['InitialCond', 'Zero'], ['DesignType', 'Dead'], ['RunCase', 'Yes']],
      ...mod.patrones.map((p) => [['Case', p.nombre], ['Type', 'LinStatic'], ['InitialCond', 'Zero'], ['DesignType', 'Wind'], ['RunCase', 'Yes']]),
    ]);
    tabla('CASE - STATIC 1 - LOAD ASSIGNMENTS', [
      [['Case', 'DEAD'], ['LoadType', '"Load pattern"'], ['LoadName', 'DEAD'], ['LoadSF', '1']],
      ...mod.patrones.map((p) => [['Case', p.nombre], ['LoadType', '"Load pattern"'], ['LoadName', p.nombre], ['LoadSF', '1']]),
    ]);

    if (mod.cargas.length) tabla('FRAME LOADS - DISTRIBUTED', mod.cargas.map((c) => {
      const b = mod.barras[c.barra - 1];
      const I = mod.nudos[b.i - 1], J = mod.nudos[b.j - 1];
      const Lb = Math.hypot(J.x - I.x, J.y - I.y, J.z - I.z);
      return [['Frame', c.barra], ['LoadPat', c.patron], ['CoordSys', 'GLOBAL'], ['Type', 'Force'], ['Dir', c.dir], ['DistType', 'RelDist'],
        ['RelDistA', n(c.a)], ['RelDistB', n(c.b)], ['AbsDistA', n(c.a * Lb)], ['AbsDistB', n(c.b * Lb)], ['FOverLA', n(c.w)], ['FOverLB', n(c.w)]];
    }));

    if (mod.cargasNudo && mod.cargasNudo.length) {
      tabla('JOINT LOADS - FORCE', mod.cargasNudo.map((c) => [['Joint', c.nudo], ['LoadPat', c.patron], ['CoordSys', 'GLOBAL'],
        ['F1', n(c.F1 || 0)], ['F2', n(c.F2 || 0)], ['F3', n(c.F3 || 0)], ['M1', n(c.M1 || 0)], ['M2', n(c.M2 || 0)], ['M3', n(c.M3 || 0)]]));
    }

    L.push('END TABLE DATA');
    return L.join('\r\n') + '\r\n';
  }

  /** Lee de vuelta las tablas de un .s2k (para pruebas y para revisar archivos). */
  function leer(texto) {
    const tablas = {};
    let actual = null;
    for (const linea of texto.split(/\r?\n/)) {
      const m = linea.match(/^TABLE:\s+"(.+)"/);
      if (m) { actual = tablas[m[1]] = []; continue; }
      if (!actual || !/^\s+\S/.test(linea)) continue;
      const fila = {};
      for (const [, k, v] of linea.matchAll(/(\w+)=("[^"]*"|\S+)/g)) fila[k] = v.replace(/^"|"$/g, '');
      actual.push(fila);
    }
    return tablas;
  }

  V.sap2000 = { s2k, leer, propiedadesI, propiedadesTubo, SECCIONES };
})(globalThis.Viento = globalThis.Viento || {});
