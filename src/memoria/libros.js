// Libros de Excel de cada estructura (sitio, presiones, recubrimientos, aleros y cargas en marcos o por nivel).
// Requiere: xlsx.js, memoria.js (fmt y describirPermeabilidad), cerradas.js, marcos.js.

(function (V) {
  'use strict';
  const n = (x, d = 4) => V.xlsx.num(x, d);
  const b = (v) => ({ v, b: true });
  const titulo = (v) => ({ v, titulo: true });

  /** Hoja del sitio y la velocidad de diseño (común a todas las estructuras). */
  function hojaSitio(pr, estructura, extra = []) {
    const e = pr.entradas, r = pr.resultado, s = pr.sitio || {};
    return {
      nombre: 'Sitio',
      filas: [
        [titulo(`Cargas por viento: ${pr.titulo || estructura}`)],
        ['Norma', V.NORMA],
        ['Estructura', estructura],
        ['Programa', `App de viento MDOC 2020, versión ${V.VERSION} (desarrollo: ISHERVEL)`],
        ['Responsable', pr.responsable || ''],
        ['Fecha', pr.fecha || ''],
        [],
        [b('Dato'), b('Valor'), b('Unidad'), b('Referencia')],
        ['Sitio', s.nombre || ''],
        ['Grupo', s.grupo || ''],
        ['Velocidad regional VR', n(e.VR, 2), 'km/h', s.fuenteVR || ''],
        ['Altitud', n(e.msnm, 0), 'msnm', s.fuenteMsnm || ''],
        ['Temperatura tau', n(e.tau, 1), '°C', 'Tabla C.3'],
        ['Categoría de terreno', e.categoria, '', 'Tabla 4.2.1'],
        ['Factor de topografía FT', n(e.FT, 3), '', 'Tabla 4.2.3'],
        ['Factor G', n(r.G, 4), '', 'Ec. 4.3.2'],
        ...extra,
      ],
    };
  }

  /** Filas de recubrimientos (forma de V.cerradas.presionesElementos o V.multiples.elementos). */
  function hojaElementos(El, nombreSup) {
    const filas = [[titulo('Elementos secundarios, recubrimientos y anclajes (Tabla 4.3.6)')],
      ['KA = 1; Kra = 1 para elementos secundarios y 1.5 para recubrimientos; el mismo Kra multiplica la presión interior.']];
    if (El.Kr && El.Kr.Kr < 1) filas.push([`Parapeto (Tabla 4.3.7): ${El.Kr.texto}, Kr = ${El.Kr.Kr.toFixed(3)} sobre el KL de CBA1, CBA2 y CBC1.`]);
    filas.push([]);
    const encabezados = [];
    for (const g of El.grupos) {
      for (const d of El.direcciones) {
        const pi = d.pi[g.clave];
        filas.push([b(`${g.titulo}, viento a ${d.theta} grados`), '', '', '', '', '', '', `a0 = ${d.a0.toFixed(2)} m`]);
        encabezados.push(filas.length);
        filas.push(['Superficie', 'Zona (Tabla 4.3.6)', 'Área máx. (m²)', 'Cpe', 'KL', 'qz (Pa)', 'pe (Pa)', ...d.Cpi.map((c) => `pz con Cpi = ${c.toFixed(2)} (Pa)`)]);
        for (const su of d.superficies) {
          for (const f of su.filas) {
            const { pe, pz } = V.cerradas.presionesFila(f, g.Kra, pi);
            f.Cpe.forEach((cpe, i) => filas.push([nombreSup(su), `${f.ref ? f.ref + ': ' : ''}${f.donde}`, f.areaMax ? n(f.areaMax, 2) : 'cualquiera',
              n(cpe, 3), n(f.KL, 3), n(f.qz, 2), n(pe[i], 2), ...pz[i].map((v) => n(v, 2))]));
          }
        }
        filas.push([]);
      }
    }
    return { nombre: 'Recubrimientos', filas, encabezados };
  }

  function hojaAleros(aleros) {
    const filas = [[titulo('Aleros (Figura 4.3.2): presión neta positiva hacia abajo')], [`Vuelo: ${aleros[0].vuelo} m`], []];
    filas.push(['Viento (grados)', 'Alero', 'Cpe arriba', 'Cpe abajo', 'qz arriba (Pa)', 'qz abajo (Pa)', 'Neta, estructura (Pa)', 'Neta, recubrimiento (Pa)', 'Neta, borde con KL (Pa)']);
    const enc = [filas.length - 1];
    for (const a of aleros) for (const f of a.filas) {
      f.cpeArriba.forEach((c, i) => filas.push([a.theta, `muro ${f.muro} (${f.papel})`, n(c, 3), n(f.cpeAbajo, 3), n(f.qArriba, 2), n(f.qAbajo, 2), n(f.principal[i], 2), n(f.recubrimientos[i], 2), n(f.borde[i], 2)]));
    }
    return { nombre: 'Aleros', filas, encabezados: enc, congelar: enc[0] + 1 };
  }

  function hojasMarcos(M, nombreBarra) {
    const im = Math.floor((M.marcos.length - 1) / 2);
    const res = [[titulo('Marcos transversales: patrones de carga')],
      [`${M.marcos.length} marcos a cada ${M.separacion.toFixed(3)} m; apoyos ${M.apoyos}. Resultantes en el marco ${im + 1}.`], [],
      ['Patrón', 'Descripción', 'Fy (kN)', 'Fz (kN)']];
    for (const pt of M.patrones) {
      const rr = V.marcos.resultantes(M, pt.nombre, im);
      res.push([pt.nombre, pt.descripcion, n(rr.Fy, 3), n(rr.Fz, 3)]);
    }
    const cargas = [['Patrón', 'Marco', 'x (m)', 'Barra', 'Elemento', 'y inicial (m)', 'z inicial (m)', 'y final (m)', 'z final (m)', 'Dirección', 'Desde (m)', 'Hasta (m)', 'w (kN/m)']];
    for (const c of M.cargas) {
      const br = M.barras[c.barra - 1];
      const I = M.nudos[br.i - 1], J = M.nudos[br.j - 1];
      const L = Math.hypot(J.y - I.y, J.z - I.z);
      cargas.push([c.patron, br.marco + 1, n(I.x, 3), br.id, nombreBarra(br), n(I.y, 3), n(I.z, 3), n(J.y, 3), n(J.z, 3), c.dir, n(c.a * L, 3), n(c.b * L, 3), n(c.w, 4)]);
    }
    return [
      { nombre: 'Marcos', filas: res, encabezados: [3] },
      { nombre: 'Cargas en barras', filas: cargas, encabezados: [0], congelar: 1 },
    ];
  }

  const MURO = { 1: 'Muro 1 (largo)', 2: 'Muro 2 (cabecera)', 3: 'Muro 3 (largo)', 4: 'Muro 4 (cabecera)' };
  const nombreSupNave = (su) => (su.tipo === 'techo' ? 'Techo' : su.tipo === 'lateral' ? `Muros ${su.muros.join(' y ')}, laterales` : `${MURO[su.muros[0]]}, ${su.tipo}`);

  /** Libro de la nave de un claro. pr: el objeto de la memoria (presentacion.js). */
  function nave(pr) {
    const P = pr.principal, geo = P.geometria;
    const hojas = [hojaSitio(pr, `Nave de un claro, ${V.cerradas.ESPECIAL(geo) ? V.cerradas.NOMBRE_TECHO[geo.techo] : `techo a ${geo.techo === '2 aguas' ? 'dos aguas' : 'una agua'}`}`, [
      ['Altura de referencia h', n(geo.href, 3), 'm', 'Figura 4.3.2'],
      ['qz(h)', n(P.qh, 2), 'Pa', 'Ec. 4.3.1'],
      ['Largo', n(geo.largo, 3), 'm'], ['Ancho', n(geo.ancho, 3), 'm'], ['he', n(geo.he, 3), 'm'], ['H', n(geo.H, 3), 'm'],
      ['Inclinación γ', n(geo.gamma, 3), 'grados'],
      ['Permeabilidad', V.memoria.describirPermeabilidad(pr.permeabilidad)],
    ])];
    const filas = [[titulo('Estructura principal (inciso 4.3.5.1): pz = pe - pi, positivo empuje')], []];
    const enc = [];
    for (const d of P.direcciones) {
      filas.push([b(`Viento a ${d.theta} grados`), '', '', '', '', d.fuenteCpi]);
      enc.push(filas.length);
      filas.push(['Superficie', 'Zona o altura', 'Cpe', 'KA', 'qz (Pa)', ...d.Cpi.map((c) => `pz con Cpi = ${c.toFixed(2)} (Pa)`)]);
      const pz = (l) => d.Cpi.map((_, i) => n(l[i], 2));
      for (const q of d.barlovento.perfil) filas.push([`${MURO[d.barlovento.muro]}, barlovento`, `hasta z = ${q.z.toFixed(2)} m`, n(d.barlovento.Cpe, 3), 1, n(q.qz, 2), ...pz(q.pz)]);
      filas.push([`${MURO[d.sotavento.muro]}, sotavento`, 'todo el muro', n(d.sotavento.Cpe, 3), 1, n(P.qh, 2), ...pz(d.sotavento.pz)]);
      for (const l of d.laterales) for (const z of l.zonas) filas.push([`${MURO[l.muro]}, lateral`, `${z.desde.toFixed(2)} a ${Number.isFinite(z.hasta) ? z.hasta.toFixed(2) : 'final'} m`, n(z.Cpe, 3), n(l.KA, 3), n(P.qh, 2), ...pz(z.pz)]);
      for (const z of d.techo.zonas) for (const c of [0, 1]) filas.push([`Techo, caso ${c + 1}`, `${z.desde.toFixed(2)} a ${Number.isFinite(z.hasta) ? z.hasta.toFixed(2) : 'final'} m`, n(c ? z.caso2 : z.caso1, 3), n(d.techo.KA, 3), n(P.qh, 2), ...pz(z.pz[c])]);
      for (const cb of d.techo.cubiertas) if (cb.zonas) for (const z of cb.zonas) for (const c of [0, 1]) filas.push([`${cb.nombre}, caso ${c + 1}`, `${n(z.desde, 2)} a ${n(z.hasta, 2)} m`, n(c ? z.caso2 : z.caso1, 3), n(d.techo.KA, 3), n(P.qh, 2), ...pz(z.pz[c])]);
      for (const cb of d.techo.cubiertas.filter((x) => !x.zonas)) for (const c of cb.caso1 === cb.caso2 ? [0] : [0, 1]) filas.push([`${cb.nombre}${cb.caso1 === cb.caso2 ? '' : ', caso ' + (c + 1)}`, cb.fuente, n(c ? cb.caso2 : cb.caso1, 3), n(d.techo.KA, 3), n(P.qh, 2), ...pz(cb.pz[c])]);
      filas.push([]);
    }
    hojas.push({ nombre: 'Estructura principal', filas, encabezados: enc });
    if (pr.elementos) hojas.push(hojaElementos(pr.elementos, nombreSupNave));
    if (pr.aleros && pr.aleros.length) hojas.push(hojaAleros(pr.aleros));
    if (pr.marcos) hojas.push(...hojasMarcos(pr.marcos, (br) => (br.tipo === 'columna' ? `Columna muro ${br.muro}` : 'Trabe')));
    return V.xlsx.crear(hojas, { titulo: pr.titulo });
  }

  /** Libro de la nave de claros múltiples. */
  function multiples(pr) {
    const R = pr.multiples, geo = R.geometria;
    const hojas = [hojaSitio(pr, `Nave de ${geo.n} claros, techo ${geo.forma === 'sierra' ? 'en dientes de sierra' : 'a dos aguas'}`, [
      ['Altura de referencia h', n(geo.href, 3), 'm', 'Figura 4.3.2'],
      ['qz(h)', n(R.qh, 2), 'Pa', 'Ec. 4.3.1'],
      ['Número de claros', geo.n, ''], ['Ancho de cada claro', n(geo.claro, 3), 'm'], ['Largo', n(geo.largo, 3), 'm'],
      ['he', n(geo.he, 3), 'm'], ['H', n(geo.H, 3), 'm'], ['Inclinación γ', n(geo.gamma, 3), 'grados'],
      ['Parapeto hp', n(geo.hp, 3), 'm', 'Tabla 4.3.7'], ['Vuelo de aleros', n(geo.vuelo, 3), 'm'],
      ['Permeabilidad', pr.permTexto || ''],
    ])];
    const filas = [[titulo('Estructura principal (inciso 4.3.5.3): pz = pe - pi, positivo empuje')], []];
    const enc = [];
    for (const d of R.direcciones) {
      filas.push([b(`Viento a ${d.theta} grados`), '', '', '', '', '', d.fuenteCpi]);
      enc.push(filas.length);
      const cab = ['Superficie', 'Letra', 'Zona o altura', 'Caso', 'Cpe', 'KA', 'qz (Pa)', ...d.Cpi.map((c) => `pz con Cpi = ${c.toFixed(2)} (Pa)`), 'Fuente'];
      filas.push(cab);
      for (const s of d.superficies) {
        if (s.perfil) {
          for (const p of s.perfil) filas.push([s.nombre, s.letra || '', `hasta z = ${p.z.toFixed(2)} m`, 1, n(s.zonas[0].cpe[0], 3), n(s.KA, 3), n(p.qz, 2), ...p.pz.map((v) => n(v, 2)), s.fuente || '']);
          continue;
        }
        for (const z of s.zonas) {
          const tramo = s.zonas.length > 1 ? `${z.desde.toFixed(2)} a ${Number.isFinite(z.hasta) ? z.hasta.toFixed(2) : 'final'} m` : 'toda';
          z.pz.forEach((lista, c) => {
            if (c > 0 && z.cpe.length === 1) return;
            filas.push([s.nombre, s.letra || '', tramo, z.cpe.length > 1 ? c + 1 : 'ambos', n(z.cpe[Math.min(c, z.cpe.length - 1)], 3), n(s.KA, 3), n(R.qh, 2), ...lista.map((v) => n(v, 2)), s.fuente || '']);
          });
        }
      }
      filas.push([]);
    }
    hojas.push({ nombre: 'Estructura principal', filas, encabezados: enc });
    if (pr.elementos) hojas.push(hojaElementos(pr.elementos, nombreSupNave));
    if (R.aleros && R.aleros.length) hojas.push(hojaAleros(R.aleros));
    if (pr.marcos) {
      const nombre = (br) => (br.tramo === null ? 'Columna interior' : V.multiples.nombreTramo(R.tramos[br.tramo]));
      hojas.push(...hojasMarcos(pr.marcos, nombre));
    }
    return V.xlsx.crear(hojas, { titulo: pr.titulo });
  }

  /** Libro del edificio alto: resumen, factores y fuerzas por nivel. */
  function edificio(pr) {
    const { e, r } = pr;
    const hojas = [hojaSitio(pr, 'Edificio alto (análisis dinámico, inciso 4.4)', [
      ['Altura H', n(e.H, 3), 'm'], ['Ancho B', n(e.B, 3), 'm'], ['Fondo D', n(e.D, 3), 'm'],
      ['Frecuencia n (0 grados)', n(e.n0, 4), 'Hz'], ['Frecuencia n (90 grados)', n(e.n90, 4), 'Hz'], ['Amortiguamiento ζ', n(e.zeta, 4), ''],
      ['Clasificación', r.clasificacion.texto || r.clasificacion.tipo || ''],
    ])];
    const fac = [[titulo('Factores de respuesta dinámica por dirección')], [], ['Concepto', ...r.direcciones.map((d) => `${d.theta} grados`)]];
    const campos = [['zs (m)', 'zs'], ["V'D(zs) (m/s)", 'Vm'], ['Iv(zs)', 'Iv'], ['L(zs) (m)', 'L'], ['B²', 'B2'], ['R²', 'R2'], ['kp', 'kp'], ['FRR', 'FRR']];
    for (const [t, k] of campos) fac.push([t, ...r.direcciones.map((d) => n(d[k] ?? d.factores?.[k], 4))]);
    fac.push(['Aceleración (mili-g)', ...r.direcciones.map((d) => n(d.servicio?.miliG, 3))]);
    fac.push(['Límite (mili-g)', ...r.direcciones.map((d) => n(d.servicio?.limite, 3))]);
    hojas.push({ nombre: 'Factores', filas: fac, encabezados: [2] });
    const filas = [['Viento (grados)', 'Cpi', 'z (m)', 'Área (m²)', 'qz (Pa)', 'F barlovento (kN)', 'F sotavento (kN)', 'F neta (kN)', 'F estática (kN)', 'Cortante (kN)']];
    for (const d of r.direcciones) for (const c of d.casos) c.filas.forEach((f, i) => {
      filas.push([d.theta, c.Cpi, n(f.z, 3), n(f.A, 3), n(r.perfil[i].qz, 3), n(f.Fbar / 1000, 4), n(f.Fsot / 1000, 4), n(f.F / 1000, 4), n(f.FE / 1000, 4), n(c.cortante[i] / 1000, 3)]);
    });
    hojas.push({ nombre: 'Fuerzas por nivel', filas, encabezados: [0], congelar: 1 });
    return V.xlsx.crear(hojas, { titulo: pr.titulo });
  }

  V.libros = { nave, multiples, edificio, hojaSitio };
})(globalThis.Viento = globalThis.Viento || {});
