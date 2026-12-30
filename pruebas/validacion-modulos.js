// Validación de los módulos de la etapa 6 y 7 contra sus referencias: corridas del Sistema Viento V2.0 (17 dic 2026,
// computadora del autor), el Ejemplo de aplicación 5 del MDOC 2020 y SAP2000 26 (reacciones de los .s2k de la app).
// Fuente única: la usan el tablero de la pantalla Validación (index.html) y las pruebas de Node
// (pruebas/validacion-modulos.test.js). Cada comparación calcula el valor de la app en vivo con el motor.
//
// tipo: 'abs' (diferencia absoluta) o 'rel' (relativa). diferenciaSV: diferencia documentada de la referencia; la
// comparación se informa pero no cuenta como falla (ver la bitácora y la memoria técnica).

(function (V) {
  'use strict';
  const viento = { VR: 118.8, FT: 1, G: 0.8382, categoria: 3 }; // Ciudad de México, grupo B, categoría 3, FT = 1
  const memo = new Map();
  const una = (clave, f) => { if (!memo.has(clave)) memo.set(clave, f()); return memo.get(clave); };

  // Corridas de la app equivalentes a cada reporte.
  const sierra = () => una('sierra', () => V.multiples.calcular({ claros: 4, claro: 20, largo: 60, he: 8, H: 11, forma: 'sierra' }, viento, { tipo: 'sellada' }, 6));
  const dos80 = () => una('dos80', () => V.multiples.calcular({ claros: 4, claro: 80, largo: 60, he: 8, H: 10, forma: 'dos aguas' }, viento, { tipo: 'sellada' }, 6));
  const dos20 = () => una('dos20', () => V.multiples.calcular({ claros: 4, claro: 20, largo: 60, he: 8, H: 10, forma: 'dos aguas' }, viento, { tipo: 'sellada' }, 6));
  const ta2 = () => una('ta2', () => V.aislados.techoAislado({ forma: '2 aguas', d: 12, b: 30, he: 4, H: 6 }, viento));
  const ta1 = () => una('ta1', () => V.aislados.techoAislado({ forma: '1 agua', d: 12, b: 30, he: 5, H: 7 }, viento));
  const toldo = (tipo) => una('toldo ' + tipo, () => V.aislados.toldo({ tipo, hc: 3, Lc: 4, ancho: 10, hEdificio: 9 }, viento));
  const letr = (clave, g) => una('letrero ' + clave, () => V.letreros.calcular(g, viento));
  const L1 = () => letr('L1', { tipo: 'letrero', b: 6, h: 3, H: 8, solidez: 0.8 });
  const L2 = () => letr('L2', { tipo: 'letrero', b: 20, h: 2, H: 6 });
  const L3 = () => letr('L3', { tipo: 'letrero', b: 2, h: 5, H: 12 });
  const L4 = () => letr('L4', { tipo: 'letrero', b: 4, h: 1, H: 10 });
  const M1 = () => letr('M1', { tipo: 'muro', b: 30, H: 3 });
  const M2 = () => letr('M2', { tipo: 'muro', b: 10, H: 4, solidez: 0.7 });
  const pl = (r, t, i, k = 0) => dir(r, t).zonas[i].pn[k];
  const reaccionPoste = (r, sep, patron, i) => -V.marcos.resultantes(una(`modelo ${r === L2() ? 'L2' : 'M2'}`, () => V.letreros.modelo(r, { separacion: sep })), patron, i).Fy;
  const A10 = { muro1: 10, muro2: 10, muro3: 10, muro4: 10, techo: 10 };
  const nave = (clave, g, VR = 118.8) => una('nave ' + clave, () => V.cerradas.presionesEstructuraPrincipal(g, { ...viento, VR }, A10, { tipo: 'sellada' }));
  const N4 = () => nave('4aguas', { largo: 40, ancho: 20, he: 6, H: 10, techo: '4 aguas', gammaT: 30 }, 161.0);
  const N4e = () => una('nave 4aguas elem', () => V.cerradas.presionesElementos({ largo: 40, ancho: 20, he: 6, H: 10, techo: '4 aguas', gammaT: 30 }, viento, { tipo: 'sellada' }));
  const NE = () => nave('extremos', { largo: 40, ancho: 20, he: 6, H: 8, techo: 'extremos', B: 4, S: 4 });
  const N4X = () => nave('4extremos', { largo: 40, ancho: 20, he: 6, H: 6.8, techo: '4 extremos', gamma: 8, gammaT: 8 });
  const dn = (r, t) => r.direcciones.find((d) => d.theta === t);
  const cub = (r, t, clave) => dn(r, t).techo.cubiertas.find((c) => c.clave === clave);
  const M4 = () => una('modelo 4aguas', () => V.marcos.modelo(nave('4aguasFija', { largo: 40, ancho: 20, he: 6, H: 10, techo: '4 aguas', gammaT: 30 }), { separacion: 8 }));
  const reac4 = (patron, i, comp) => -V.marcos.resultantes(M4(), patron, i)[comp];
  const ta5 = () => una('ta5', () => V.aislados.techoAislado({ forma: '1 agua', d: 10, b: 20, he: 4, H: 5 }, viento));
  const klCaso = (r, caso) => { const f = r.KL.filas.find((x) => x.caso === caso); return f ? f.KL : NaN; };
  const zonaMRec = () => {
    const E = V.multiples.elementos(dos20());
    const t = E.direcciones.find((d) => d.theta === 0).superficies.find((x) => x.tipo === 'techo').filas;
    return t.find((f) => f.tramo === 'm' && !f.ref).Cpe;
  };
  const ej5 = () => una('ej5', () => V.dinamico.edificio({ VR: 164.2, VRserv: 123.1, FT: 1, categoria: 3, msnm: 12, tau: 9.2, G: 1.05, H: 183, B: 46, D: 30, hEntrepiso: 3, n0: 0.25, n90: 0.25, zeta: 0.008, densidad: 160, lambda: 0.6, uso: 'oficinas' }));

  const dir = (r, t) => r.direcciones.find((d) => d.theta === t);
  const letra = (r, t, l) => dir(r, t).superficies.find((s) => s.letra === l);
  const pz = (s, caso, k) => s.zonas[0].pz[caso][k];
  const elemTecho = (r, ref) => {
    const E = V.multiples.elementos(r);
    const f = E.direcciones[0].superficies.find((s) => s.tipo === 'techo').filas.find((x) => x.ref === ref);
    return V.cerradas.presionesFila(f, 1.5, E.direcciones[0].pi.recubrimientos).pe[0];
  };
  const cpn = (r, t, campo, cual) => { const v = dir(r, t).casos.map((k) => k[campo]); return cual === 'min' ? Math.min(...v) : Math.max(...v); };
  const reaccion = (M, patron, comp) => {
    let s = 0;
    M.marcos.forEach((_, i) => { s += V.marcos.resultantes(M, patron, i)[comp]; });
    return -s; // la reacción es igual y contraria a la carga
  };

  const SV = 'Sistema Viento V2.0';
  // Silo y chimenea del 29 dic 2026 (etapa 6, bloque 4).
  const SL1 = () => una('silo S1', () => V.silos.calcular({ b: 10, he: 20, gamma: 20 }, viento));
  const CH1 = () => una('chimenea C1', () => V.chimeneas.calcular({ H: 60, b: 4, forma: 'circular', hr: 60e-6, dz: 5 }, viento, { n1: 0.7, zeta: 0.01, m: 7500, lambda: 1.5 }));
  const CH1sap = (patron) => una('chimenea C1 sap ' + patron, () => {
    const mod = V.chimeneas.modelo(CH1(), { espesor: 0.012 });
    let F = 0, M = 0;
    for (const c of mod.cargas.filter((x) => x.patron === patron)) {
      const b = mod.barras[c.barra - 1], zi = mod.nudos[b.i - 1].z, zj = mod.nudos[b.j - 1].z;
      F += c.w * (zj - zi); M += c.w * (zj - zi) * (zi + zj) / 2;
    }
    return { F, M };
  });
  // Tanda 2: torres de celosía, de telecomunicaciones y anuncio espectacular (reportes Torre_T1, Telecom_T2 y Anuncio_A1 del SV).
  const torreG = { H: 40, b0: 4, bH: 1.5, n: 10, seccion: 'cuadrada', direccion: 'cara', miembros: 'planos', phi0: 0.2, phiH: 0.3 };
  const T1 = () => una('T1', () => V.torres.calcular(torreG, viento, { n1: 1.2, zeta: 0.005, masa: 15000 }));
  const T2g = { ...torreG, seccion: 'triangular', accesorios: [{ tipo: 'cara', z: 36, Aa: 0.4, Cau: 1.2, LeB: 40, thetaA: 90 }],
    antenas: [{ tipo: 'uhf', seccion: 'cuadrada', b: 0.5, h: 2, z: 39 }, { tipo: 'microondas', subtipo: 'conReflector', D1: 1.2, theta: 0, z: 34 }] };
  const T2 = () => una('T2', () => V.torres.calcular(T2g, viento, { n1: 1.2, zeta: 0.005, masa: 15000 }));
  const A1 = () => una('A1', () => V.anuncios.calcular({ b: 12.9, h: 7.2, H: 20, D: 1.2, dz: 1, hr: 1.5e-4 }, viento, { n1: 1 / 1.5, zeta: 0.01 }));
  const nudosT2 = () => una('nudos T2', () => {
    const m = V.torres.modelo(T2());
    const t = V.sap2000.leer(V.sap2000.s2k(m));
    let F = 0, M = 0;
    for (const f of t['JOINT LOADS - FORCE']) { F += Number(f.F2); M += Number(f.F2) * m.nudos[Number(f.Joint) - 1].z; }
    return { F, M };
  });
  const FRRT_SV = 'El SV arma FRRT = [1 + 2 Iv kp raíz(B² + R²)] (CRG/CG) FM: multiplica también el 1 por CRG/CG y por FM (comprobado con tres corridas: al duplicar la masa, la fuerza del SV se duplica). La ec. 4.4.21 dice FRRT = 1 + 2 Iv kp raíz(B² + R²) (CRG/CG) FM; la app la sigue tal cual. Todos los factores intermedios coinciden.';
  V.validacionModulos = [
    {
      modulo: 'Naves de claros múltiples', caso: 'Dientes de sierra, 4 claros de 20 m', referencia: SV, reporte: 'Sierra_4x20.htm',
      comparaciones: [
        { que: 'a (muro 1), pz con Cpi = -0.2 (Pa)', ref: 346.4, app: () => letra(sierra(), 0, 'a').perfil[0].pz[0], tol: 0.05 },
        { que: 'c, pz con Cpi = 0 (Pa)', ref: -277.12, app: () => pz(letra(sierra(), 0, 'c'), 0, 1), tol: 0.05 },
        { que: 'j caso 2, pz con Cpi = -0.2 (Pa)', ref: 138.56, app: () => pz(letra(sierra(), 0, 'j'), 1, 0), tol: 0.05 },
        { que: 'm caso 2, pz con Cpi = -0.2 (Pa)', ref: 230.93, app: () => pz(letra(sierra(), 0, 'm'), 1, 0), tol: 0.05 },
        { que: 'n caso 2, pz con Cpi = 0 (Pa)', ref: 92.37, app: () => pz(letra(sierra(), 0, 'n'), 1, 1), tol: 0.05 },
        { que: 'x caso 1, pz con Cpi = 0 (Pa)', ref: -92.37, app: () => pz(letra(sierra(), 0, 'x'), 0, 1), tol: 0.05 },
        { que: 's (muro 3), pz con Cpi = 0 (Pa)', ref: -76.98, app: () => pz(letra(sierra(), 0, 's'), 0, 1), tol: 0.05 },
        { que: 'Muro 2 lateral a 0°, pz con Cpi = -0.2 (Pa)', ref: -140.51, app: () => dir(sierra(), 0).superficies.find((s) => s.muro === 2).zonas[0].pz[0][0], tol: 0.1 },
        { que: 'Muro 4 sotavento a 90°, pz con Cpi = 0 (Pa)', ref: -192.44, app: () => dir(sierra(), 90).superficies.find((s) => s.muro === 4).zonas[0].pz[0][1], tol: 0.05 },
        { que: 'Techo a 90°, Cpe de 0 a 1h con -0.05(n - 1)', ref: -1.05, app: () => dir(sierra(), 90).superficies.find((s) => s.tipo === 'agua').zonas[0].cpe[0], tol: 1e-9 },
      ],
    },
    {
      modulo: 'Naves de claros múltiples', caso: 'Dos aguas, 4 claros de 80 m (γ = 2.9°)', referencia: SV, reporte: 'CM_dosaguas_4claros.htm',
      comparaciones: [
        { que: 'm, Cpe caso 1', ref: -0.3, app: () => letra(dos80(), 0, 'm').zonas[0].cpe[0], tol: 1e-9 },
        { que: 'm, Cpe caso 2', ref: 0.2, app: () => letra(dos80(), 0, 'm').zonas[0].cpe[1], tol: 1e-9 },
        { que: 'Recubrimiento CBA2, pe (Pa)', ref: -1212.4, app: () => elemTecho(dos80(), 'CBA2'), tol: 0.1 },
        { que: 'Recubrimiento CBA1, pe (Pa)', ref: -909.3, app: () => elemTecho(dos80(), 'CBA1'), tol: 0.1 },
        { que: 'Recubrimiento CBC1, pe (Pa)', ref: -1818.6, app: () => elemTecho(dos80(), 'CBC1'), tol: 0.1,
          diferenciaSV: 'El SV usa KL·Cpe = -3.15; el MDOC limita el producto a -3.0 (inciso 4.3.5.1).' },
      ],
    },
    {
      modulo: 'Naves de claros múltiples', caso: 'Dos aguas, 4 claros de 20 m (γ = 11.3°)', referencia: SV, reporte: 'CM_dosaguas_4x20.htm',
      comparaciones: [
        { que: 'a (muro 1), pz con Cpi = -0.2 (Pa)', ref: 346.4, app: () => letra(dos20(), 0, 'a').perfil[0].pz[0], tol: 0.05 },
        { que: 's (muro 3), pz con Cpi = 0 (Pa)', ref: -76.98, app: () => pz(letra(dos20(), 0, 's'), 0, 1), tol: 0.05 },
        { que: 'Techo a 90°, Cpe de 0 a 1h', ref: -1.05, app: () => dir(dos20(), 90).superficies.find((s) => s.tipo === 'agua').zonas[0].cpe[0], tol: 1e-9 },
        { que: 'c, Cpe caso 1', ref: 0.0, app: () => letra(dos20(), 0, 'c').zonas[0].cpe[0], tol: 0.005,
          diferenciaSV: 'El SV da c = 0.0 y -0.47, que no salen de la Tabla 4.3.4(a); la app usa la Tabla 4.3.4(a) con h/d del claro. Pregunta para CFE.' },
        { que: 'g, Cpe', ref: 0.0, app: () => letra(dos20(), 0, 'g').zonas[0].cpe[0], tol: 0.005,
          diferenciaSV: 'El SV da g = 0.0; la app usa la Tabla 4.3.4(c). Pregunta para CFE.' },
      ],
    },
    {
      modulo: 'Cubiertas aisladas y toldos', caso: 'Techo aislado a dos aguas 12 × 30 m (γ = 18.43°)', referencia: SV, reporte: 'TA_2aguas.htm',
      comparaciones: [
        { que: 'Cpb, valor negativo', ref: -0.3, app: () => cpn(ta2(), 0, 'Cpb', 'min'), tol: 0.005 },
        { que: 'Cpb, valor positivo', ref: 0.49, app: () => cpn(ta2(), 0, 'Cpb', 'max'), tol: 0.005 },
        { que: 'Cps, valor negativo', ref: -0.49, app: () => cpn(ta2(), 0, 'Cps', 'min'), tol: 0.005 },
        { que: 'Cps, valor positivo', ref: 0.0, app: () => cpn(ta2(), 0, 'Cps', 'max'), tol: 0.005 },
        { que: '90°, fin de la zona 0 a 1h (m)', ref: 5.0003, app: () => dir(ta2(), 90).zonas[0].hasta, tol: 0.001 },
        { que: '90°, Cpn de 1h a 2h, caso 1', ref: -0.4, app: () => dir(ta2(), 90).zonas[1].Cpn[0], tol: 1e-9 },
      ],
    },
    {
      modulo: 'Cubiertas aisladas y toldos', caso: 'Techo aislado a una agua 12 × 30 m (γ = 9.46°)', referencia: SV, reporte: 'TA_1agua.htm',
      comparaciones: [
        { que: '0°, Cpb negativo', ref: -0.74, app: () => cpn(ta1(), 0, 'Cpb', 'min'), tol: 0.005 },
        { que: '0°, Cpb positivo (interpolado con cero)', ref: 0.15, app: () => cpn(ta1(), 0, 'Cpb', 'max'), tol: 0.005 },
        { que: '0°, Cps negativo', ref: -0.53, app: () => cpn(ta1(), 0, 'Cps', 'min'), tol: 0.005 },
        { que: '180°, Cpb negativo (interpolado con cero)', ref: -0.11, app: () => cpn(ta1(), 180, 'Cpb', 'min'), tol: 0.005 },
        { que: '180°, Cpb positivo', ref: 0.65, app: () => cpn(ta1(), 180, 'Cpb', 'max'), tol: 0.005 },
        { que: '180°, Cps negativo', ref: -0.15, app: () => cpn(ta1(), 180, 'Cps', 'min'), tol: 0.005 },
        { que: '180°, Cps positivo', ref: 0.25, app: () => cpn(ta1(), 180, 'Cps', 'max'), tol: 0.005 },
      ],
    },
    {
      modulo: 'Cubiertas aisladas y toldos', caso: 'Toldo libre debajo, hc = 3, Lc = 4, ancho 10, edificio h = 9 m', referencia: SV, reporte: 'Toldo_libre.htm',
      comparaciones: [
        { que: 'qz a la altura del edificio (Pa)', ref: 384.89, app: () => toldo('libre').qh, tol: 0.02 },
        { que: '0°, Cpn caso 1 (Tabla 4.3.16(a))', ref: -0.2, app: () => cpn(toldo('libre'), 0, 'Cpn', 'min'), tol: 0.005 },
        { que: '0°, Cpn caso 2 (Tabla 4.3.16(a))', ref: 0.57, app: () => cpn(toldo('libre'), 0, 'Cpn', 'max'), tol: 0.005 },
        { que: '90°, Cpb negativo (como techo aislado)', ref: -0.3, app: () => cpn(toldo('libre'), 90, 'Cpb', 'min'), tol: 0.005 },
        { que: '90°, Cpb positivo', ref: 0.4, app: () => cpn(toldo('libre'), 90, 'Cpb', 'max'), tol: 0.005 },
        { que: '90°, Cps negativo', ref: -0.4, app: () => cpn(toldo('libre'), 90, 'Cps', 'min'), tol: 0.005 },
        { que: '90°, Cps positivo', ref: 0.0, app: () => cpn(toldo('libre'), 90, 'Cps', 'max'), tol: 0.005 },
      ],
    },
    {
      modulo: 'Cubiertas aisladas y toldos', caso: 'Toldo con un muro lateral (mismas medidas)', referencia: SV, reporte: 'Toldo_1muro.htm',
      comparaciones: [
        { que: '0°, pn (Pa)', ref: -269.42, app: () => dir(toldo('un lado'), 0).casos[0].pn, tol: 0.05 },
        { que: '90°, pn (Pa)', ref: -384.89, app: () => dir(toldo('un lado'), 90).casos[0].pn, tol: 0.05 },
      ],
    },
    {
      modulo: 'Cubiertas aisladas y toldos', caso: 'Toldo con dos muros laterales (mismas medidas)', referencia: SV, reporte: 'Toldo_2muros.htm',
      comparaciones: [
        { que: '0°, pn (Pa)', ref: -230.93, app: () => dir(toldo('dos lados'), 0).casos[0].pn, tol: 0.05 },
        { que: '270°, pn (Pa)', ref: -461.87, app: () => dir(toldo('dos lados'), 270).casos[0].pn, tol: 0.05 },
      ],
    },
    {
      modulo: 'Letreros y muros aislados', caso: 'Letrero 6 × 3 m a H = 8 m, solidez 0.8 (b/h = 2, h/H = 0.375)', referencia: SV, reporte: 'Letrero_L1.htm',
      comparaciones: [
        { que: 'qz a la altura H (Pa)', ref: 384.89, app: () => L1().qz, tol: 0.02 },
        { que: 'KP = 1 - (1 - φ)²', ref: 0.96, app: () => L1().KP, tol: 1e-9 },
        { que: '0°, pn (Pa)', ref: 527.53, app: () => pl(L1(), 0, 0), tol: 0.05 },
        { que: '45°, pn (Pa)', ref: 527.53, app: () => pl(L1(), 45, 0), tol: 0.05 },
        { que: '45°, excentricidad e (m)', ref: 1.2, app: () => dir(L1(), 45).e, tol: 1e-9 },
        { que: '90°, pn caso 2 de 0 a 6 m (Pa)', ref: 443.39, app: () => pl(L1(), 90, 0, 1), tol: 0.05 },
      ],
    },
    {
      modulo: 'Letreros y muros aislados', caso: 'Letrero 20 × 2 m a H = 6 m (b/h = 10)', referencia: SV, reporte: 'Letrero_L2.htm',
      comparaciones: [
        { que: '0°, pn (Pa)', ref: 590.16, app: () => pl(L2(), 0, 0), tol: 0.05 },
        { que: '45°, pn de 0 a 4 m (Pa)', ref: 1154.67, app: () => pl(L2(), 45, 0), tol: 0.05 },
        { que: '45°, pn de 4 a 8 m (Pa)', ref: 577.33, app: () => pl(L2(), 45, 1), tol: 0.05 },
        { que: '45°, pn de 8 a 20 m (Pa)', ref: 288.67, app: () => pl(L2(), 45, 2), tol: 0.05 },
        { que: '90°, pn de 0 a 4 m (Pa)', ref: 461.87, app: () => pl(L2(), 90, 0, 1), tol: 0.05 },
        { que: '90°, pn de 4 a 8 m (Pa)', ref: 230.93, app: () => pl(L2(), 90, 1, 1), tol: 0.05 },
        { que: '90°, pn de 8 a 20 m (Pa)', ref: 115.47, app: () => pl(L2(), 90, 2, 1), tol: 0.05 },
      ],
    },
    {
      modulo: 'Letreros y muros aislados', caso: 'Letrero 2 × 5 m a H = 12 m (b/h = 0.4, fuera de la tabla)', referencia: SV, reporte: 'Letrero_L3.htm',
      comparaciones: [
        { que: 'qz a la altura H = 12 m (Pa)', ref: 405.05, app: () => L3().qz, tol: 0.02 },
        { que: '0°, pn con la fila de b/h > 5 (Pa)', ref: 604.2, app: () => pl(L3(), 0, 0), tol: 0.05 },
        { que: '45°, pn de 0 a 2 m (Pa)', ref: 1215.14, app: () => pl(L3(), 45, 0), tol: 0.05 },
        { que: '90°, pn de 0 a 2 m (Pa)', ref: 486.06, app: () => pl(L3(), 90, 0, 1), tol: 0.05 },
      ],
    },
    {
      modulo: 'Letreros y muros aislados', caso: 'Letrero 4 × 1 m a H = 10 m (h/H = 0.1)', referencia: SV, reporte: 'Letrero_L4.htm',
      comparaciones: [
        { que: '0°, pn (Pa)', ref: 886.04, app: () => pl(L4(), 0, 0), tol: 0.05,
          diferenciaSV: 'El SV da Cpn = 2.30 = 1.40 + 0.30 + log10(b/h); la Tabla 4.3.18(a) pide 1.40 + 0.30·log10(b/h) = 1.58 (el mismo SV lo calcula bien a 45°). Pregunta para CFE.' },
        { que: '45°, pn (Pa)', ref: 608.36, app: () => pl(L4(), 45, 0), tol: 0.05 },
        { que: '45°, excentricidad e (m)', ref: 0.8, app: () => dir(L4(), 45).e, tol: 1e-9 },
        { que: '90°, pn de 0 a 2 m (Pa)', ref: 461.87, app: () => pl(L4(), 90, 0, 1), tol: 0.05 },
        { que: '90°, pn de 2 a 4 m (Pa)', ref: 230.93, app: () => pl(L4(), 90, 1, 1), tol: 0.05 },
      ],
    },
    {
      modulo: 'Letreros y muros aislados', caso: 'Muro 30 m de largo y 3 m de alto (b/H = 10)', referencia: SV, reporte: 'Muro_M1.htm',
      comparaciones: [
        { que: '0°, pn (Pa)', ref: 461.87, app: () => pl(M1(), 0, 0), tol: 0.05 },
        { que: '45°, pn de 0 a 6 m (Pa)', ref: 923.73, app: () => pl(M1(), 45, 0), tol: 0.05 },
        { que: '45°, pn de 6 a 12 m (Pa)', ref: 461.87, app: () => pl(M1(), 45, 1), tol: 0.05 },
        { que: '45°, pn de 12 a 30 m (Pa)', ref: 230.93, app: () => pl(M1(), 45, 2), tol: 0.05 },
        { que: '90°, pn de 0 a 6 m (Pa)', ref: 384.89, app: () => pl(M1(), 90, 0, 1), tol: 0.05 },
        { que: '90°, pn de 6 a 12 m (Pa)', ref: 96.22, app: () => pl(M1(), 90, 1, 1), tol: 0.05 },
      ],
    },
    {
      modulo: 'Letreros y muros aislados', caso: 'Muro 10 m de largo y 4 m de alto, solidez 0.7 (b/H = 2.5)', referencia: SV, reporte: 'Muro_M2.htm',
      comparaciones: [
        { que: 'KP = 1 - (1 - φ)²', ref: 0.91, app: () => M2().KP, tol: 1e-9 },
        { que: '0°, pn (Pa)', ref: 430.88, app: () => pl(M2(), 0, 0), tol: 0.05 },
        { que: '45°, pn (Pa)', ref: 430.88, app: () => pl(M2(), 45, 0), tol: 0.05 },
        { que: '45°, excentricidad e (m)', ref: 2.0, app: () => dir(M2(), 45).e, tol: 1e-9 },
        { que: '90°, pn de 0 a 8 m (Pa)', ref: 350.25, app: () => pl(M2(), 90, 0, 1), tol: 0.05 },
        { que: '90°, pn de 8 a 10 m (Pa)', ref: 87.56, app: () => pl(M2(), 90, 1, 1), tol: 0.05 },
      ],
    },
    {
      modulo: 'Naves: techos nuevos y velocidad óptima', caso: 'Velocidad regional óptima, Ciudad de México, grupo B (Q = 5)', referencia: SV, reporte: 'Nave_4aguas_opt.htm',
      comparaciones: [
        { que: 'VRO de la Tabla C.2 (km/h)', ref: 161.0, app: () => V.velocidad.velocidadOptimaCiudad('Ciudad de México', 'B').VR, tol: 1e-9 },
        { que: 'qz a h = 8 m con VRO (Pa)', ref: 706.89, app: () => N4().qh, tol: 0.02 },
        { que: 'qz de recubrimientos con la VR fija (Pa)', ref: 384.89, app: () => N4e().qh, tol: 0.02 },
        { que: 'pi de recubrimientos, Cpi = -0.2 y Kra = 1.5 (Pa)', ref: -115.47, app: () => N4e().direcciones[0].pi.recubrimientos[0], tol: 0.02 },
      ],
    },
    {
      modulo: 'Naves: techos nuevos y velocidad óptima', caso: 'Nave a 4 aguas 40 × 20 m, he 6, H 10, γ = 21.8°, γ\' = 30°', referencia: SV, reporte: 'Nave_4aguas_opt.htm',
      comparaciones: [
        { que: '0°, muro de barlovento pz con Cpi = -0.2 (Pa)', ref: 706.89, app: () => dn(N4(), 0).barlovento.perfil[0].pz[0], tol: 0.05 },
        { que: '0°, muro de sotavento Cpe (fila de 4 aguas, γ = 21.8°)', ref: -0.44, app: () => dn(N4(), 0).sotavento.Cpe, tol: 0.005 },
        { que: '0°, muro de sotavento pz con Cpi = 0 (Pa)', ref: -308.21, app: () => dn(N4(), 0).sotavento.pz[1], tol: 0.05 },
        { que: '90°, muro de sotavento Cpe (fila de 4 aguas con γ\' = 30°)', ref: -0.5, app: () => dn(N4(), 90).sotavento.Cpe, tol: 1e-9 },
        { que: '90°, muro de sotavento pz con Cpi = -0.2 (Pa)', ref: -212.07, app: () => dn(N4(), 90).sotavento.pz[0], tol: 0.05 },
        { que: '0°, muro lateral de 0 a 1h, Cpe', ref: -0.65, app: () => dn(N4(), 0).laterales[0].zonas[0].Cpe, tol: 1e-9 },
        { que: '0°, cubierta de barlovento Cpe caso 1', ref: 0.0, app: () => cub(N4(), 0, 'CB').caso1, tol: 0.005,
          diferenciaSV: 'El SV da 0.0 y -0.6 en la cubierta de barlovento de los techos de 4 aguas y de extremos inclinados con γ >= 10°; la Tabla 4.3.4(a) da -0.32 y 0.14 (h/d = 0.4, γ = 21.8°). Igual que c y g en claros múltiples. Pregunta para CFE.' },
        { que: '0°, cubierta de sotavento Cpe', ref: 0.0, app: () => cub(N4(), 0, 'CS').caso1, tol: 0.005,
          diferenciaSV: 'El SV da 0.0 en la cubierta de sotavento y las transversales; la Tabla 4.3.4(c) da -0.6 (b/d <= 3, γ >= 25° o h/d <= 0.25 y 20°). Pregunta para CFE.' },
      ],
    },
    {
      modulo: 'Naves: techos nuevos y velocidad óptima', caso: 'Nave con extremos inclinados 40 × 20 m, he 6, H 8, B = S = 4 m (γ = 30°)', referencia: SV, reporte: 'Nave_extremos.htm',
      comparaciones: [
        { que: 'γ con sen γ = (H - he) / B (grados)', ref: 30.0, app: () => NE().geometria.gamma, tol: 1e-6 },
        { que: 'Altura de referencia h (m)', ref: 7.0, app: () => NE().geometria.href, tol: 1e-9 },
        { que: '0°, muro de sotavento pz con Cpi = 0 (Pa)', ref: -192.44, app: () => dn(NE(), 0).sotavento.pz[1], tol: 0.05 },
        { que: '90°, muro de sotavento Cpe', ref: -0.3, app: () => dn(NE(), 90).sotavento.Cpe, tol: 1e-9 },
        { que: '90°, techo de 0 a 0.5h, Cpe caso 1 (Tabla 4.3.4(b))', ref: -0.9, app: () => dn(NE(), 90).techo.zonas[0].caso1, tol: 1e-9 },
        { que: '90°, techo de 1h a 2h, Cpe caso 2', ref: 0.0, app: () => dn(NE(), 90).techo.zonas[2].caso2, tol: 1e-9 },
        { que: '90°, techo a más de 3h, Cpe caso 2', ref: 0.2, app: () => dn(NE(), 90).techo.zonas[4].caso2, tol: 1e-9 },
        { que: '0°, zona inclinada de barlovento B, Cpe caso 2', ref: -0.6, app: () => cub(NE(), 0, 'CB').caso2, tol: 0.005,
          diferenciaSV: 'El SV da 0.0 y -0.6 en la zona B; la Tabla 4.3.4(a) con γ = 30° y h/d = 0.35 da -0.2 y 0.36. Pregunta para CFE.' },
      ],
    },
    {
      modulo: 'Naves: techos nuevos y velocidad óptima', caso: 'Nave con cuatro extremos inclinados 40 × 20 m, he 6, H 6.8, γ = γ\' = 8°', referencia: SV, reporte: 'Nave_4extremos.htm',
      comparaciones: [
        { que: 'Altura de referencia h (m)', ref: 6.4, app: () => N4X().geometria.href, tol: 1e-9 },
        { que: '0°, muro de sotavento Cpe (γ < 10°, d/b = 0.5)', ref: -0.5, app: () => dn(N4X(), 0).sotavento.Cpe, tol: 1e-9 },
        { que: '90°, muro de sotavento Cpe (d/b = 2)', ref: -0.3, app: () => dn(N4X(), 90).sotavento.Cpe, tol: 1e-9 },
        { que: '0°, techo de 0 a 0.5h (0 a 3.2 m), Cpe caso 1', ref: -0.9, app: () => dn(N4X(), 0).techo.zonas[0].caso1, tol: 1e-9 },
        { que: '0°, techo de 2h a 3h (12.8 a 19.2 m), Cpe caso 2', ref: 0.1, app: () => dn(N4X(), 0).techo.zonas[3].caso2, tol: 1e-9 },
        { que: '0°, fin de la zona de 2h a 3h (m)', ref: 19.2, app: () => dn(N4X(), 0).techo.zonas[3].hasta, tol: 1e-9 },
        { que: '90°, techo de 0 a 0.5h, Cpe caso 2', ref: -0.4, app: () => dn(N4X(), 90).techo.zonas[0].caso2, tol: 1e-9 },
        { que: '0°, techo de 0 a 0.5h, pz con Cpi = -0.2 (Pa)', ref: -200.14, app: () => dn(N4X(), 0).techo.zonas[0].pz[0][0], tol: 0.05,
          diferenciaSV: 'El SV aplica KA = 0.8 al techo con viento a 0° aunque el área tributaria capturada es de 10 m² (KA = 1); con KA = 1 la app da -269.42 Pa. Los Cpe coinciden.' },
      ],
    },
    {
      modulo: 'Edificio alto', caso: 'Ejemplo de aplicación 5 (Mérida, 183 m)', referencia: 'MDOC 2020, Ayudas de diseño', reporte: 'Ejemplo 5',
      comparaciones: [
        { que: 'FRR a 0°', ref: 2.256, app: () => ej5().direcciones[0].FRR, tol: 0.005, tipo: 'rel' },
        { que: 'FRR a 90°', ref: 2.355, app: () => ej5().direcciones[1].FRR, tol: 0.005, tipo: 'rel' },
        { que: 'Aceleración de servicio a 0° (mili-g)', ref: 16.79, app: () => ej5().direcciones[0].servicio.miliG, tol: 0.005, tipo: 'rel' },
        { que: 'Aceleración de servicio a 90° (mili-g)', ref: 11.38, app: () => ej5().direcciones[1].servicio.miliG, tol: 0.006, tipo: 'rel' },
      ],
    },
    {
      modulo: 'SAP2000 26', caso: 'Dientes de sierra, 4 claros (.s2k de la app)', referencia: 'SAP2000 26.3.0', reporte: 'Prueba_sierra_4claros.s2k',
      comparaciones: [
        { que: 'Reacción Fy, W0_T1_I1 (kN)', ref: -248.454, app: () => reaccion(V.multiples.modelo(sierra(), { separacion: 6 }), 'W0_T1_I1', 'Fy'), tol: 0.01 },
        { que: 'Reacción Fz, W0_T1_I1 (kN)', ref: -480.33, app: () => reaccion(V.multiples.modelo(sierra(), { separacion: 6 }), 'W0_T1_I1', 'Fz'), tol: 0.01 },
        { que: 'Reacción Fz, W0_T2_I1 (kN)', ref: 73.897, app: () => reaccion(V.multiples.modelo(sierra(), { separacion: 6 }), 'W0_T2_I1', 'Fz'), tol: 0.01 },
      ],
    },
    {
      modulo: 'SAP2000 26', caso: 'Techo aislado a dos aguas (.s2k de la app)', referencia: 'SAP2000 26.3.0', reporte: 'Prueba_techo_aislado.s2k',
      comparaciones: [
        { que: 'Reacción Fz, W0_C1 (kN)', ref: -54.841, app: () => reaccion(V.aislados.modelo(V.aislados.techoAislado({ forma: '2 aguas', d: 12, b: 30, he: 5, H: 7 }, viento), { separacion: 6 }), 'W0_C1', 'Fz'), tol: 0.01 },
        { que: 'Reacción Fy, W0_C3 (kN)', ref: -22.705, app: () => reaccion(V.aislados.modelo(V.aislados.techoAislado({ forma: '2 aguas', d: 12, b: 30, he: 5, H: 7 }, viento), { separacion: 6 }), 'W0_C3', 'Fy'), tol: 0.01 },
        { que: 'Reacción Fz, W90_C1 (kN)', ref: -36.025, app: () => reaccion(V.aislados.modelo(V.aislados.techoAislado({ forma: '2 aguas', d: 12, b: 30, he: 5, H: 7 }, viento), { separacion: 6 }), 'W90_C1', 'Fz'), tol: 0.01 },
      ],
    },
    {
      modulo: 'SAP2000 26', caso: 'Letrero 20 × 2 m, 5 postes (.s2k de la app)', referencia: 'SAP2000 26.3.0', reporte: 'Prueba_letrero_L2.s2k',
      comparaciones: [
        { que: 'Reacción F2 del poste 1, W0 (kN)', ref: -2.951, app: () => reaccionPoste(L2(), 5, 'W0', 0), tol: 0.001 },
        { que: 'Reacción F2 del poste 1, W45 (kN)', ref: -5.773, app: () => reaccionPoste(L2(), 5, 'W45', 0), tol: 0.001 },
        { que: 'Reacción F2 del poste 1, W315 (kN)', ref: -1.443, app: () => reaccionPoste(L2(), 5, 'W315', 0), tol: 0.001 },
        { que: 'Reacción F2 del poste 1, W90_C1 (kN)', ref: 2.309, app: () => reaccionPoste(L2(), 5, 'W90_C1', 0), tol: 0.001 },
        { que: 'Reacción F2 del poste 2, W45 (kN)', ref: -7.505, app: () => reaccionPoste(L2(), 5, 'W45', 1), tol: 0.001 },
        { que: 'Momento M1 del poste 1, W0 (kN·m), carga a H - h/2', ref: 14.7537, app: () => -reaccionPoste(L2(), 5, 'W0', 0) * (6 - 2 / 2), tol: 0.002 },
      ],
    },
    {
      modulo: 'SAP2000 26', caso: 'Muro 10 × 4 m, 5 postes (.s2k de la app)', referencia: 'SAP2000 26.3.0', reporte: 'Prueba_muro_M2.s2k',
      comparaciones: [
        { que: 'Reacción F2 del poste 1, W0 (kN)', ref: -2.154, app: () => reaccionPoste(M2(), 2.5, 'W0', 0), tol: 0.001 },
        { que: 'Reacción F2 del poste 1, W45 (kN)', ref: -4.416, app: () => reaccionPoste(M2(), 2.5, 'W45', 0), tol: 0.001 },
        { que: 'Reacción F2 del poste 1, W315 (kN)', ref: 0.108, app: () => reaccionPoste(M2(), 2.5, 'W315', 0), tol: 0.001 },
        { que: 'Reacción F2 del poste 2, W45 (kN)', ref: -6.894, app: () => reaccionPoste(M2(), 2.5, 'W45', 1), tol: 0.001 },
        { que: 'Reacción F2 del poste 2, W90_C1 (kN)', ref: 3.502, app: () => reaccionPoste(M2(), 2.5, 'W90_C1', 1), tol: 0.001 },
        { que: 'Momento M1 del poste 1, W0 (kN·m), carga a H/2', ref: 4.3087, app: () => -reaccionPoste(M2(), 2.5, 'W0', 0) * 2, tol: 0.002 },
      ],
    },
    {
      modulo: 'Sitio: factor de topografía', caso: 'Promontorio con Xt = 0 y zt = 0 (versión 0.15.0)', referencia: 'MDOC 2020, Tomo de Comentarios', reporte: 'Tabla 4.2.3 de Comentarios',
      comparaciones: [[0.05, 1.08], [0.10, 1.16], [0.20, 1.32], [0.30, 1.48], [0.45, 1.71], [0.60, 1.71], [0.03, 1.00]].map(([r, FT]) => ({
        que: `FT con Ht/(2Lu) = ${r}`, ref: FT, tol: 0.005,
        app: () => V.velocidad.factorTopografiaExpuesto({ tipo: 'promontorio', Ht: 50, Lu: 50 / (2 * r), Xt: 0, zt: 0 }).FT,
      })),
    },
    {
      modulo: 'Cubiertas aisladas y toldos', caso: 'KL de recubrimientos con menos de 10° (corrección de la versión 0.14.1)', referencia: 'MDOC 2020, Tabla 4.3.15', reporte: 'Tabla 4.3.15 y Figura 4.3.13',
      comparaciones: [
        { que: 'Techo a una agua de 5.7°: KL del caso 1 (borde)', ref: 1.5, tol: 1e-9, app: () => klCaso(ta5(), 1) },
        { que: 'Techo a una agua de 5.7°: KL del caso 2 (borde)', ref: 2.0, tol: 1e-9, app: () => klCaso(ta5(), 2) },
        { que: 'Techo a una agua de 5.7°: KL del caso 3 (esquina de barlovento)', ref: 3.0, tol: 1e-9, app: () => klCaso(ta5(), 3) },
        { que: 'Techo invertido de 4.8°: número de casos 1 y 2 (nota 3: no aplican)', ref: 0, tol: 1e-9,
          app: () => V.aislados.techoAislado({ forma: 'invertido', d: 12, b: 12, he: 5, H: 5.5 }, viento).KL.filas.filter((f) => f.caso < 3).length },
      ],
    },
    {
      modulo: 'Naves de claros múltiples', caso: 'Recubrimientos a 0°, 4 claros de 20 m (γ = 11.3°), zona m (corrección de la versión 0.14.2)', referencia: 'MDOC 2020, Tabla 4.3.9', reporte: 'Inciso 4.3.5.3 y Tabla 4.3.9',
      comparaciones: [
        { que: 'Cpe de la zona m en recubrimientos, caso 1', ref: -0.5, tol: 1e-9, app: () => zonaMRec()[0] },
        { que: 'Cpe de la zona m en recubrimientos, caso 2', ref: 0.3, tol: 1e-9, app: () => zonaMRec()[1] },
      ],
    },
    {
      modulo: 'SAP2000 26', caso: 'Nave a 4 aguas 40 × 20 m, 6 marcos (.s2k de la app)', referencia: 'SAP2000 26.3.0', reporte: 'Prueba_nave_4aguas.s2k',
      comparaciones: [
        { que: 'Marco 4 (x = 24 m), suma de F2, W0_T1_I1 (kN)', ref: -26.234, app: () => reac4('W0_T1_I1', 3, 'Fy'), tol: 0.002 },
        { que: 'Marco 4, suma de F3, W0_T1_I1 (kN)', ref: -16.133, app: () => reac4('W0_T1_I1', 3, 'Fz'), tol: 0.002 },
        { que: 'Marco 4, suma de F2, W0_T2_I2 (kN)', ref: -31.919, app: () => reac4('W0_T2_I2', 3, 'Fy'), tol: 0.002 },
        { que: 'Marco 4, suma de F3, W0_T2_I2 (kN)', ref: -14.236, app: () => reac4('W0_T2_I2', 3, 'Fz'), tol: 0.002 },
        { que: 'Marco 4, suma de F3, W90_T1_I1 (kN)', ref: -24.632, app: () => reac4('W90_T1_I1', 3, 'Fz'), tol: 0.002 },
        { que: 'Marco 1 (cabecera, x = 0), suma de F2, W0_T1_I1 (kN)', ref: -11.417, app: () => reac4('W0_T1_I1', 0, 'Fy'), tol: 0.002 },
      ],
    },
    {
      modulo: 'Silos y tanques cilíndricos', caso: 'Silo desplantado de 10 m de diámetro, he = 20 m, techo cónico de 20°', referencia: SV, reporte: 'Silo_S1.htm',
      comparaciones: [
        { que: 'qz a 2.5 m (Pa)', ref: 384.89, app: () => V.silos.qzEn(viento, 2.5).qz, tol: 0.02 },
        { que: 'qz a 12.5 m (Pa)', ref: 409.7, app: () => V.silos.qzEn(viento, 12.5).qz, tol: 0.02 },
        { que: 'qz a 17.5 m (Pa)', ref: 450.18, app: () => V.silos.qzEn(viento, 17.5).qz, tol: 0.02 },
        { que: 'qz en lo alto del muro, z = 20 m (Pa)', ref: 467.33, app: () => SL1().qParedTope, tol: 0.02 },
        { que: 'qz del techo (Pa)', ref: 467.33, app: () => SL1().qh, tol: 0.02,
          diferenciaSV: 'El SV evalúa qz en lo alto del muro (20 m) aunque reporta la altura promedio de 20.91 m; la Figura 4.3.18(a) pide la altura de referencia h a media altura del techo: qz(20.91 m) = 473.18 Pa (+1.3%).' },
        { que: 'Cpe del muro de barlovento (β = 0°)', ref: 0.63, app: () => SL1().pared[0].Cpe, tol: 0.005,
          diferenciaSV: 'El SV usa Cpe = 0.63 constante en todo el muro (el coeficiente de arrastre de la ec. 4.3.14); el MDOC da Cpe = Ks Cpc(β) con la ec. 4.3.13: 0.85 a 0°, -1.69 a 90° y -0.47 a 180°. Además el SV dice que he/b está fuera de 0.25 a 4 con he/b = 2. Pregunta para CFE.' },
        { que: 'KA del techo (área en planta de 78.5 m²)', ref: 0.8, app: () => SL1().techo.KA, tol: 0.005,
          diferenciaSV: 'El SV usa KA = 0.8; la Tabla 4.3.5 interpolada para 78.5 m² da 0.829.' },
        { que: 'Fuerza de arrastre global Fa (kN)', ref: 51.334, app: () => SL1().arrastre.kN, tol: 0.05,
          diferenciaSV: 'El SV suma Fa por niveles de 5 m con qz a media altura de cada nivel (51.33 kN); la ec. 4.3.14 da Fa = 0.63 b he qz(h) con qz a la altura de referencia: 59.62 kN.' },
      ],
    },
    {
      modulo: 'Chimeneas y estructuras de soporte', caso: 'Chimenea circular de concreto liso H = 60 m, b = 4 m, n1 = 0.7 Hz, ζ = 0.01, tramos de 5 m', referencia: SV, reporte: 'Chimenea_C1.htm',
      comparaciones: [
        { que: 'Kre (Tabla A.4, H/b = 15)', ref: 0.81, app: () => CH1().Kre, tol: 0.005 },
        { que: 'B² (ec. 4.4.17)', ref: 0.54, app: () => CH1().dinamico.B2, tol: 0.005 },
        { que: 'Ksc (ec. 4.4.19)', ref: 0.14, app: () => CH1().dinamico.Ksc, tol: 0.005 },
        { que: 'R² (ec. 4.4.18)', ref: 0.71, app: () => CH1().dinamico.R2, tol: 0.005 },
        { que: 'kp (ec. 4.4.14)', ref: 3.57, app: () => CH1().dinamico.kp, tol: 0.005 },
        { que: 'FRR / (1 + 7 Iv)', ref: 1.08, app: () => CH1().dinamico.amplif, tol: 0.005 },
        { que: 'Tramo 1: pn = Kre Ca qz (Pa)', ref: 221.72, app: () => CH1().tramos[0].pn, tol: 0.02 },
        { que: 'Tramo 4: pn = Kre Ca qz (Pa)', ref: 271.93, app: () => CH1().tramos[3].pn, tol: 0.02 },
        { que: 'Tramo 8: pn = Kre Ca qz (Pa)', ref: 333.43, app: () => CH1().tramos[7].pn, tol: 0.02 },
        { que: 'Tramo 12: pn = Kre Ca qz (Pa)', ref: 375.63, app: () => CH1().tramos[11].pn, tol: 0.02 },
        { que: 'Tramo 1 (0 a 5 m): Feq (N)', ref: 4798.01, app: () => CH1().tramos[0].Feq, tol: 0.001, tipo: 'rel' },
        { que: 'Tramo 2 (5 a 10 m): Feq (N)', ref: 4798.01, app: () => CH1().tramos[1].Feq, tol: 0.001, tipo: 'rel' },
        { que: 'Tramo 3 (10 a 15 m): Feq (N)', ref: 5406.67, app: () => CH1().tramos[2].Feq, tol: 0.001, tipo: 'rel' },
        { que: 'Tramo 4 (15 a 20 m): Feq (N)', ref: 5884.52, app: () => CH1().tramos[3].Feq, tol: 0.001, tipo: 'rel' },
        { que: 'Tramo 5 (20 a 25 m): Feq (N)', ref: 6283.9, app: () => CH1().tramos[4].Feq, tol: 0.001, tipo: 'rel' },
        { que: 'Tramo 6 (25 a 30 m): Feq (N)', ref: 6630.14, app: () => CH1().tramos[5].Feq, tol: 0.001, tipo: 'rel' },
        { que: 'Tramo 7 (30 a 35 m): Feq (N)', ref: 6937.65, app: () => CH1().tramos[6].Feq, tol: 0.001, tipo: 'rel' },
        { que: 'Tramo 8 (35 a 40 m): Feq (N)', ref: 7215.47, app: () => CH1().tramos[7].Feq, tol: 0.001, tipo: 'rel' },
        { que: 'Tramo 9 (40 a 45 m): Feq (N)', ref: 7469.69, app: () => CH1().tramos[8].Feq, tol: 0.001, tipo: 'rel' },
        { que: 'Tramo 10 (45 a 50 m): Feq (N)', ref: 7704.64, app: () => CH1().tramos[9].Feq, tol: 0.001, tipo: 'rel' },
        { que: 'Tramo 11 (50 a 55 m): Feq (N)', ref: 7923.5, app: () => CH1().tramos[10].Feq, tol: 0.001, tipo: 'rel' },
        { que: 'Tramo 12 (55 a 60 m): Feq (N)', ref: 8128.7, app: () => CH1().tramos[11].Feq, tol: 0.001, tipo: 'rel' },
        { que: 'Momento en la base Meq (kN·m), 265 558.51 kg·m con g = 9.81', ref: 2605.129, app: () => CH1().base.Meq / 1000, tol: 0.0005, tipo: 'rel' },
      ],
    },
    {
      modulo: 'SAP2000 26', caso: 'Chimenea C1, voladizo con 12 barras (.s2k de la app)', referencia: 'SAP2000 26.3.0', reporte: 'Chimenea_C1.s2k',
      comparaciones: [
        { que: 'Patrón W: reacción F2 (kN)', ref: 79.179, app: () => CH1sap('W').F, tol: 0.002 },
        { que: 'Patrón W: momento M1 (kN·m)', ref: 2605.0685, app: () => CH1sap('W').M, tol: 0.002 },
        { que: 'Patrón VORT: reacción F1 (kN)', ref: 84.707, app: () => CH1sap('VORT').F, tol: 0.002 },
        { que: 'Patrón VORT: momento M2 (kN·m)', ref: 3624.7264, app: () => CH1sap('VORT').M, tol: 0.002 },
      ],
    },
    {
      modulo: 'Elementos individuales y banderas', caso: 'Miembro de sección cuadrada con aristas agudas, b = 0.3 m, Le = 6 m, z = 12 m', referencia: SV, reporte: 'Miembro_E1.htm',
      comparaciones: [
        { que: 'qz a 12 m (Pa)', ref: 405.05, app: () => V.elementos.elemento({ forma: 'cuadradaLado', b: 0.3, Le: 6, z: 12 }, viento).qz, tol: 0.02 },
        { que: 'Kre (Le/b = 20)', ref: 0.84, app: () => V.elementos.elemento({ forma: 'cuadradaLado', b: 0.3, Le: 6, z: 12 }, viento).Kre, tol: 0.005 },
        { que: 'Ca de la sección cuadrada con un lado al viento', ref: 1.2, app: () => V.elementos.elemento({ forma: 'cuadradaLado', b: 0.3, Le: 6, z: 12 }, viento).Ca, tol: 0.005,
          diferenciaSV: 'El SV usa Ca = 1.2 para la sección cuadrada con un lado al viento; la Tabla A.2 (igual que la 4.3.23) da 2.2. Fa del SV: 732.73 N; de la app: 1343.31 N. Pregunta para CFE.' },
        { que: 'Ki con el viento a 45° del eje (prisma de aristas agudas)', ref: 0.5, app: () => V.elementos.elemento({ forma: 'cuadradaLado', b: 0.3, Le: 6, z: 12, thetaM: 45 }, viento).Ki, tol: 0.005,
          diferenciaSV: 'El SV usa Ki = sen² 45° = 0.5 en todas las secciones; la ec. 4.3.16 pide sen θm = 0.707 en prismas con aristas agudas (sen² solo en formas cilíndricas).' },
      ],
    },
    {
      modulo: 'Elementos individuales y banderas', caso: 'Miembro cuadrado con esquinas redondeadas r/b = 1/16, b = 0.2 m, Le = 4 m, z = 5 m', referencia: SV, reporte: 'Miembro_E2.htm',
      comparaciones: [
        { que: 'qz a 5 m (Pa)', ref: 384.89, app: () => V.elementos.elemento({ forma: 'cuadR16', b: 0.2, Le: 4, z: 5 }, viento).qz, tol: 0.02 },
        { que: 'Kre (Le/b = 20)', ref: 0.84, app: () => V.elementos.elemento({ forma: 'cuadR16', b: 0.2, Le: 4, z: 5 }, viento).Kre, tol: 0.005 },
        { que: 'Ca interpolado con b VD = 5.49 m²/s (Tabla A.1)', ref: 1.15, app: () => V.elementos.elemento({ forma: 'cuadR16', b: 0.2, Le: 4, z: 5 }, viento).Ca, tol: 0.005 },
        { que: 'Fa con viento normal al miembro (N)', ref: 296.78, app: () => V.elementos.elemento({ forma: 'cuadR16', b: 0.2, Le: 4, z: 5 }, viento).Fa, tol: 0.05 },
        { que: 'Fa con el viento a 45° del eje (N)', ref: 148.39, app: () => V.elementos.elemento({ forma: 'cuadR16', b: 0.2, Le: 4, z: 5, thetaM: 45 }, viento).Fa, tol: 0.05,
          diferenciaSV: 'El SV usa Ki = sen² 45° también en prismas redondeados; la app usa sen θm en todo lo que no es cilíndrico (lado de la seguridad, el MDOC solo da sen² para formas cilíndricas).' },
      ],
    },
    {
      modulo: 'Elementos individuales y banderas', caso: 'Tubo circular liso de 1 m, Le = 12 m, z = 5 m (b VD > 10)', referencia: SV, reporte: 'Miembro_E3.htm',
      comparaciones: [
        { que: 'Kre (Le/b = 12)', ref: 0.77, app: () => V.elementos.elemento({ forma: 'circular', b: 1, Le: 12, z: 5, hr: 1.5e-6 }, viento).Kre, tol: 0.005 },
        { que: 'Fa con superficie muy lisa, Ca = 0.6 (N)', ref: 2124.59, app: () => V.elementos.elemento({ forma: 'circular', b: 1, Le: 12, z: 5, hr: 1.5e-6 }, viento).Fa, tol: 0.1 },
      ],
    },
    {
      modulo: 'Elementos individuales y banderas', caso: 'Bandera libre de 2 x 3 m, H = 12 m, mf = 0.25 kg/m² (rectangular y triangular)', referencia: SV, reporte: 'Bandera_B1.htm y Bandera_B2.htm',
      comparaciones: [
        { que: 'qz a la altura total H (Pa)', ref: 405.05, app: () => V.elementos.bandera({ tipo: 'libre', forma: 'rectangular', hb: 2, Lf: 3, H: 12, mf: 0.25 }, viento).qz, tol: 0.02 },
        { que: 'Altura de aplicación H - hb/2 (m)', ref: 11, app: () => V.elementos.bandera({ tipo: 'libre', forma: 'rectangular', hb: 2, Lf: 3, H: 12, mf: 0.25 }, viento).zF, tol: 1e-9 },
        { que: 'Cpn de la bandera rectangular (ec. 4.3.38)', ref: 0.093, app: () => V.elementos.bandera({ tipo: 'libre', forma: 'rectangular', hb: 2, Lf: 3, H: 12, mf: 0.25 }, viento).Cpn, tol: 0.001,
          diferenciaSV: 'El SV usa la densidad estándar de 1.225 kg/m³ (Cpn = 0.093, Fb = 226.09 N); la ec. 4.3.38 pide la densidad del aire del sitio, 1.225 G = 1.027 kg/m³ en la Ciudad de México (Cpn = 0.101, Fb = 246.27 N).' },
        { que: 'Fb de la bandera triangular (N)', ref: 185.11, app: () => V.elementos.bandera({ tipo: 'libre', forma: 'triangular', hb: 2, Lf: 3, H: 12, mf: 0.25 }, viento).Fb, tol: 0.1,
          diferenciaSV: 'Misma diferencia de densidad del aire: el SV da 185.11 N y la app 209.12 N (Aref = 0.5 hb Lf en los dos).' },
      ],
    },
    {
      modulo: 'Torres y anuncios espectaculares', caso: 'Torre de celosía cuadrada, 40 m, b0 = 4, bH = 1.5, 10 tramos, n1 = 1.2 Hz, ζ = 0.005', referencia: SV, reporte: 'Torre_T1.htm (y Torre_T1z, Torre_T1m)',
      comparaciones: [
        { que: 'qz del tramo 10, a 38 m (Pa)', ref: 559.34, app: () => T1().tramos[9].qz, tol: 0.02 },
        { que: 'Cat del tramo 1 (Tabla 4.3.24, φ = 0.205)', ref: 2.785, app: () => T1().tramos[0].Cat, tol: 0.005 },
        { que: 'Cat del tramo 10 (φ = 0.295)', ref: 2.515, app: () => T1().tramos[9].Cat, tol: 0.005 },
        { que: 'L(zs) (m)', ref: 112.4, app: () => T1().dinamico.L, tol: 0.05 },
        { que: 'Bta²', ref: 0.84, app: () => T1().dinamico.B2, tol: 0.005 },
        { que: 'Rta²', ref: 0.81, app: () => T1().dinamico.R2, tol: 0.005 },
        { que: 'CRG y CG (CRG)', ref: 0.17, app: () => T1().dinamico.CRG, tol: 0.005 },
        { que: 'FM (ec. 4.4.34.a con 1.4)', ref: 1.45, app: () => T1().dinamico.FM, tol: 0.005 },
        { que: 'FRRT / (1 + 7 Iv)', ref: 1.899, app: () => T1().dinamico.amplif, tol: 0.005, diferenciaSV: FRRT_SV + ' App: 1.656.' },
      ],
    },
    {
      modulo: 'Torres y anuncios espectaculares', caso: 'Torre de telecomunicaciones triangular, 40 m, accesorio lineal en una cara del tramo 10 (Aa = 0.4 m², Cau = 1.2, θa = 90°)', referencia: SV, reporte: 'Telecom_T2.htm',
      comparaciones: [
        { que: 'Cat del tramo 1 (triangular, Tabla 4.3.24)', ref: 2.68, app: () => T2().tramos[0].Cat, tol: 0.005 },
        { que: 'ΔCat del accesorio (ec. 4.3.24 y 4.3.26)', ref: 0.22, app: () => T2().tramos[9].dCat, tol: 0.005 },
        { que: 'Cate del tramo 10 (ec. 4.3.23)', ref: 2.54, app: () => T2().tramos[9].Cate, tol: 0.005 },
        { que: 'FM con λm = 1.75', ref: 1.40, app: () => T2().dinamico.FM, tol: 0.005 },
        { que: 'FRRT / (1 + 7 Iv)', ref: 1.84, app: () => T2().dinamico.amplif, tol: 0.005, diferenciaSV: FRRT_SV + ' App: 1.616. El SV no tiene antenas UHF ni de microondas: esas se prueban con cálculos a mano.' },
      ],
    },
    {
      modulo: 'Torres y anuncios espectaculares', caso: 'Anuncio espectacular 12.9 × 7.2 m, H = 20 m, poste circular de 1.2 m, T = 1.5 s, ζ = 0.01', referencia: SV, reporte: 'Anuncio_A1.htm',
      comparaciones: [
        { que: 'zs = h1 + h/2 (Figura 4.4.2 b) (m)', ref: 16.4, app: () => A1().dinamico.zs, tol: 1e-9 },
        { que: 'B² con el largo y la altura del letrero', ref: 0.70, app: () => A1().dinamico.B2, tol: 0.005 },
        { que: 'R²', ref: 1.37, app: () => A1().dinamico.R2, tol: 0.005 },
        { que: 'FRR / (1 + 7 Iv)', ref: 1.29, app: () => A1().dinamico.amplif, tol: 0.005 },
        { que: 'Cpn del letrero a 0° (Tabla 4.3.18 a)', ref: 1.42, app: () => A1().letrero.direcciones[0].zonas[0].Cpn[0], tol: 0.005 },
        { que: 'Excentricidad a 45° (m)', ref: 2.58, app: () => Math.abs(A1().base.find((b) => b.theta === 45).e), tol: 0.005 },
        { que: 'Feq del letrero a 0° (N)', ref: 75211.29, app: () => A1().base[0].Fletrero * 1000, tol: 0.01, tipo: 'rel',
          diferenciaSV: 'En el análisis dinámico el SV toma qz a la altura zs = 16.4 m (442.07 Pa); la app conserva qz a la altura total H = 20 m (467.32 Pa), que es lo que pide el inciso 4.3.5.8 para letreros. Con el mismo qz coinciden: Cpn, KP, área y FRR / (1 + 7 Iv) son iguales.' },
        { que: 'Ca del poste en el último tramo (nota 4 de la Tabla 4.3.22)', ref: 0.79, app: () => A1().poste.tramos.at(-1).Ca, tol: 0.005,
          diferenciaSV: 'El SV calcula el Ca del poste con la velocidad regional (33 m/s) en lugar de la VD del tramo, no aplica Kre y toma qz a la mitad de cada tramo; la app usa VD del tramo, Kre de la Tabla A.4 (inciso 4.3.5.11) y qz en lo alto del tramo, como en chimeneas. El poste aporta menos del 6% del cortante.' },
      ],
    },
    {
      modulo: 'SAP2000 26', caso: 'Torre de telecomunicaciones triangular con antenas (.s2k de la app)', referencia: 'SAP2000 26.3.0', reporte: 'Torre_T2.s2k y Torre_T2b.s2k',
      comparaciones: [
        { que: 'Cortante en la base, patrón W (kN)', ref: 51.11, app: () => nudosT2().F, tol: 0.01 },
        { que: 'Momento en la base, patrón W (kN m); Torre_T2b.s2k, antenas repartidas entre niveles', ref: 1022.4467, app: () => nudosT2().M, tol: 0.01 },
      ],
    },
    {
      modulo: 'SAP2000 26', caso: 'Anuncio espectacular con análisis dinámico (.s2k de la app)', referencia: 'SAP2000 26.3.0', reporte: 'Anuncio_A1.s2k',
      comparaciones: [
        { que: 'Cortante en la base a 0° (kN)', ref: 83.974, app: () => A1().base[0].V, tol: 0.001 },
        { que: 'Momento en la base a 0° (kN m)', ref: 1332.7602, app: () => A1().base[0].M, tol: 0.001 },
        { que: 'Torsión en la base a 45° (kN m)', ref: 205.1279, app: () => A1().base.find((b) => b.theta === 45).T, tol: 0.001 },
        { que: 'Momento en la base a 90° (kN m)', ref: 1100.5686, app: () => A1().base.find((b) => b.theta === 90).M, tol: 0.001 },
      ],
    },
  ];

  /** Evalúa todas las comparaciones: estado 'pasa', 'falla' o 'diferencia' (diferencia documentada de la referencia). */
  V.evaluarValidacionModulos = function () {
    memo.clear();
    const filas = [];
    for (const g of V.validacionModulos) {
      for (const c of g.comparaciones) {
        let app = NaN, error = '';
        try { app = c.app(); } catch (e) { error = e.message; }
        const dif = c.tipo === 'rel' ? Math.abs(app - c.ref) / Math.max(Math.abs(c.ref), 1e-12) : Math.abs(app - c.ref);
        const coincide = Number.isFinite(app) && dif <= c.tol;
        const estado = c.diferenciaSV ? (coincide ? 'pasa' : 'diferencia') : coincide ? 'pasa' : 'falla';
        filas.push({ modulo: g.modulo, caso: g.caso, referencia: g.referencia, reporte: g.reporte, que: c.que, ref: c.ref, app, dif, tipo: c.tipo || 'abs', estado, nota: c.diferenciaSV || error });
      }
    }
    return filas;
  };
})(globalThis.Viento = globalThis.Viento || {});
