// Memoria de cálculo (etapa 5): arma el contenido una sola vez, como una lista de bloques, y lo entrega
// como página imprimible (HTML, que el navegador guarda en PDF) o como documento de Word (.docx).
// Requiere: zip.js; usa los resultados de cadena.js, cerradas.js y marcos.js.
//
// Texto con marcas: "V_{D}" es subíndice, "^{2}" superíndice y "**texto**" negritas. No se usan símbolos
// Unicode especiales (letras griegas, subíndices Unicode, signos de comparación): en Word algunos equipos
// los muestran como otros caracteres. Las letras griegas se escriben con su nombre.

(function (V) {
  'use strict';

  // ───────────── Formato de números ─────────────

  function fmt(x, d = 2) {
    if (!Number.isFinite(x)) return '';
    const f = 10 ** d;
    const s = (Math.round(Math.abs(x) * f * (1 + Number.EPSILON)) / f).toFixed(d);
    const [ent, dec] = s.split('.');
    const miles = ent.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const neg = x < 0 && Number(s) !== 0 ? '-' : '';
    return neg + miles + (dec ? '.' + dec : '');
  }

  const MURO = { 1: 'Muro 1 (largo)', 2: 'Muro 2 (cabecera)', 3: 'Muro 3 (largo)', 4: 'Muro 4 (cabecera)' };
  const GRUPO = { A: 'A (periodo de retorno de 200 años)', 'A+': 'A+ (estudio de peligro eólico)', B: 'B (periodo de retorno de 50 años)', C: 'C (periodo de retorno de 10 años)' };

  function describirPermeabilidad(p) {
    if (!p || p.tipo === 'sellada') return 'Construcción sellada eficientemente, ventanas que no abren';
    if (p.tipo === 'todosPermeables') return 'Los cuatro muros igualmente permeables';
    if (p.tipo === 'muros') return `Muros permeables: ${p.permeables.join(', ')}; el resto impermeables`;
    if (p.tipo === 'abertura') return `Abertura dominante en el muro ${p.muro}, relación de aberturas ${p.relacion === '6' ? '6 o más' : p.relacion}, centroide a ${fmt(p.distancia)} m`;
    return String(p.tipo);
  }

  // ───────────── Contenido ─────────────

  /**
   * @param {object} p  proyecto: titulo, responsable, fecha, sitio, entradas, resultado, geometria, areas,
   *   permeabilidad, principal, elementos, marcos (o null), imagenes e imagenesDireccion (opcionales; figuras
   *   {titulo, png: Uint8Array, ancho, alto}; las de dirección van con la tabla de su dirección)
   * @returns {object[]} bloques
   */
  /** Secciones 1 y 2 de toda memoria: sitio, velocidad de diseño y presión dinámica de base. */
  function sitioYVelocidad(B, h1, p, qh) {
    const e = p.entradas, r = p.resultado, s = p.sitio;
    const t422 = V.datos.tabla422[e.categoria];
    // 1. Sitio
    h1('Datos del sitio');
    const filasSitio = [['Sitio', s.nombre || 'Capturado por el usuario']];
    if (s.lat !== undefined && s.lat !== null) filasSitio.push(['Coordenadas', `latitud ${fmt(s.lat, 4)}, longitud ${fmt(s.lon, 4)}`]);
    filasSitio.push(
      ['Grupo de la estructura', GRUPO[s.grupo] || s.grupo || ''],
      ['Velocidad regional V_{R}', `${fmt(e.VR, 2)} km/h. ${s.fuenteVR || ''}`],
      ['Altitud', `${fmt(e.msnm, 0)} msnm (${s.fuenteMsnm || ''})`],
      ['Temperatura media anual de las mínimas, tau', `${fmt(e.tau, 1)} °C`],
      ['Categoría de terreno', `${e.categoria}: ${V.datos.tabla421[e.categoria]} (Tabla 4.2.1)`],
      ['Topografía local', s.topo
        ? `${s.topo.tipo === 'terraplen' ? 'terraplén' : 'promontorio'}: H_{t} = ${fmt(s.topo.Ht, 2)} m, L_{u} = ${fmt(s.topo.Lu, 2)} m, X_{t} = ${fmt(s.topo.Xt, 2)} m, z_{t} = ${fmt(s.topo.zt, 2)} m; H_{t}/(2L_{u}) = ${fmt(s.topo.r, 3)}, L_{1} = ${fmt(s.topo.L1, 2)} m, L_{2} = ${fmt(s.topo.L2, 2)} m, ${s.topo.zona}; F_{T} = ${fmt(e.FT, 3)} (inciso 4.2.4, ecuación ${s.topo.ecuacion})`
        : `sitio ${s.topografia || 'normal'}, F_{T} = ${fmt(e.FT, 3)} (Tabla 4.2.3)`],
    );
    B.push({ t: 'tabla', clase: 'datos', cab: null, filas: filasSitio });
    if (s.avisos && s.avisos.length) B.push({ t: 'lista', titulo: 'Avisos sobre el sitio:', items: s.avisos });
    if (p.imagenSitio) B.push({ t: 'imagen', ...p.imagenSitio });

    // 2. Velocidad y presión dinámica
    h1('Velocidad de diseño y presión dinámica de base');
    if (p.alturaRef) {
      B.push({ t: 'p', texto: p.alturaRef });
    } else {
      B.push({ t: 'p', texto: 'Altura de referencia (Figura 4.3.2), promedio de las alturas de alero y cumbrera:' });
      B.push({ t: 'formula', texto: `h = (h_{e} + H) / 2 = (${fmt(e.he, 3)} + ${fmt(e.H, 3)}) / 2 = **${fmt(r.href, 3)} m**` });
    }
    B.push({ t: 'p', texto: `Factor de exposición (inciso 4.2.3, Tabla 4.2.2, categoría ${e.categoria}: c = ${fmt(t422.c, 3)}, alfa = ${fmt(t422.alfa, 3)}, delta = ${fmt(t422.delta, 0)} m):` });
    B.push({ t: 'formula', texto: r.href <= 10
      ? `F_{rz} = c = **${fmt(r.Frz, 4)}** (h hasta 10 m, ecuación 4.2.3)`
      : `F_{rz} = c (h / 10)^{alfa} = ${fmt(t422.c, 3)} (${fmt(Math.min(r.href, t422.delta), 3)} / 10)^{${fmt(t422.alfa, 3)}} = **${fmt(r.Frz, 4)}** (ecuación 4.2.4)` });
    B.push({ t: 'p', texto: 'Velocidad de diseño (inciso 4.2):' });
    B.push({ t: 'formula', texto: `V_{D} = F_{T} F_{rz} V_{R} = (${fmt(e.FT, 3)}) (${fmt(r.Frz, 4)}) (${fmt(e.VR, 2)}) = **${fmt(r.VD, 2)} km/h** (${fmt(r.VD / 3.6, 2)} m/s)` });
    B.push({ t: 'p', texto: `Presión barométrica para ${fmt(e.msnm, 0)} msnm, interpolada en la Tabla 4.3.1: Omega = ${fmt(r.Omega, 2)} mm de Hg. Factor de corrección por temperatura y altitud (ecuación 4.3.2):` });
    B.push({ t: 'formula', texto: `G = 0.392 Omega / (273 + tau) = 0.392 (${fmt(r.Omega, 2)}) / (273 + ${fmt(e.tau, 1)}) = **${fmt(r.G, 4)}**` });
    B.push({ t: 'p', texto: 'Presión dinámica de base (ecuación 4.3.1), con V_{D} en km/h:' });
    B.push({ t: 'formula', texto: `q_{z} = 0.047 G V_{D}^{2} = 0.047 (${fmt(r.G, 4)}) (${fmt(r.VD, 2)})^{2} = **${fmt(r.qz, 2)} Pa** (${fmt(r.qz / 9.80665, 2)} kgf/m^{2})` });
    if (Math.abs(qh - r.qz) > 1e-6) B.push({ t: 'p', texto: `Para las presiones se usa q_{z} a la altura h: ${fmt(qh, 2)} Pa.` });
  }

  /** Sección de elementos secundarios, recubrimientos y anclajes. */
  function seccionElementos(B, h1, El) {
    // 5. Elementos secundarios, recubrimientos y anclajes
    {
      h1('Presiones en elementos secundarios, recubrimientos y anclajes');
      B.push({ t: 'p', texto: `Inciso 4.3.5.1.1 y Tabla 4.3.6. p_{e} = C_{pe} K_{A} K_{L} K_{ra} q_{z} con K_{A} = 1 (lado conservador). K_{ra} = 1 para elementos secundarios (largueros, montenes) y 1.5 para recubrimientos y sus anclajes; el mismo K_{ra} multiplica la presión interior. a_{0} = mínimo de 0.2b, 0.2d y h = ${[...new Set(El.direcciones.map((d) => fmt(d.a0, 2)))].join(' / ')} m. h/D = ${fmt(El.hD, 3)}.` });
      if (El.Kr && El.Kr.Kr < 1) B.push({ t: 'p', texto: `Parapeto (Tabla 4.3.7): ${El.Kr.texto}, K_{r} = ${fmt(El.Kr.Kr, 3)}. Multiplica el K_{L} de las zonas CBA1, CBA2 y CBC1 del techo.` });
      else if (El.Kr && El.Kr.relacion > 0) B.push({ t: 'p', texto: `Parapeto (Tabla 4.3.7): ${El.Kr.texto}; K_{r} = 1.` });
      B.push({ t: 'p', texto: 'Cada franja con K_{L} mayor que 1 aplica solo a elementos cuya área tributaria no pase del área máxima indicada; los demás usan la fila con K_{L} = 1. K_{L} multiplica solo la presión del signo que indica la Tabla 4.3.6, y K_{L} C_{pe} no baja de -3.0.' });
      for (const g of El.grupos) {
        B.push({ t: 'h2', texto: `${g.titulo}` });
        for (const d of El.direcciones) {
          const pi = d.pi[g.clave];
          B.push({ t: 'p', texto: `**Viento a ${d.theta} grados.** p_{i} = C_{pi} K_{ra} q_{z} = ${pi.map((x) => fmt(x, 2)).join(' y ')} Pa.` });
          const cab = ['Superficie', 'Zona (Tabla 4.3.6)', 'Área máx. (m^{2})', 'C_{pe}', 'K_{L}', 'p_{e} (Pa)', ...d.Cpi.map((c) => `p_{z}, C_{pi} = ${fmt(c, 2)} (Pa)`)];
          const filas = [];
          for (const su of d.superficies) {
            for (const f of su.filas) {
              const { pe, pz } = V.cerradas.presionesFila(f, g.Kra, pi);
              f.Cpe.forEach((cpe, i) => filas.push([nombreSuperficie(su), `${f.ref ? f.ref + ': ' : ''}${f.donde}${f.franja ? ', ancho ' + fmt(f.franja, 2) + ' m' : ''}`,
                f.areaMax ? `hasta ${fmt(f.areaMax, 1)}` : 'cualquiera', fmt(cpe, 3), fmt(f.KL, 1), fmt(pe[i], 2), ...pz[i].map((v) => fmt(v, 2))]));
            }
          }
          B.push({ t: 'tabla', cab, filas, numericas: 3 });
        }
      }
    }
  }

  /** Sección de marcos y sus cargas. */
  function seccionMarcos(B, h1, M) {
    // 6. Marcos
    {
      h1('Cargas de viento en los marcos transversales');
      B.push({ t: 'p', texto: `${M.marcos.length} marcos a cada ${fmt(M.separacion, 3)} m; los marcos extremos llevan medio ancho tributario. Apoyos ${M.apoyos}. Las presiones netas de la estructura principal se multiplican por el ancho tributario y se aplican normales a cada superficie como cargas distribuidas en kN/m (Y horizontal, positivo del muro 1 al muro 3; Z vertical, positivo hacia arriba). Las zonas que cambian a lo largo de la nave se promedian en el ancho tributario de cada marco.` });
      B.push({ t: 'lista', items: M.notas });
      const im = Math.floor((M.marcos.length - 1) / 2);
      B.push({ t: 'p', texto: `Patrones de carga y resultantes en el marco ${im + 1} (x = ${fmt(M.marcos[im].x, 2)} m, ancho tributario ${fmt(M.marcos[im].trib, 3)} m):` });
      B.push({ t: 'tabla', cab: ['Patrón', 'Descripción', 'F_{y} (kN)', 'F_{z} (kN)'], numericas: 2, filas: M.patrones.map((pt) => {
        const rr = V.marcos.resultantes(M, pt.nombre, im);
        return [pt.nombre, pt.descripcion, fmt(rr.Fy, 2), fmt(rr.Fz, 2)];
      }) });
      const nombreBarra = (b) => (b.tipo === 'columna' ? (b.muro ? `Columna del muro ${b.muro}` : 'Columna o cara vertical') : 'Trabe');
      const filas = [];
      for (const pt of M.patrones) {
        for (const c of M.cargas) {
          const b = M.barras[c.barra - 1];
          if (c.patron !== pt.nombre || b.marco !== im) continue;
          const I = M.nudos[b.i - 1], J = M.nudos[b.j - 1];
          const L = Math.hypot(J.y - I.y, J.z - I.z);
          filas.push([pt.nombre, `${nombreBarra(b)} ${b.id} (${fmt(I.y, 2)}, ${fmt(I.z, 2)}) a (${fmt(J.y, 2)}, ${fmt(J.z, 2)})`, c.dir, `${fmt(c.a * L, 2)} a ${fmt(c.b * L, 2)}`, fmt(c.w, 3)]);
        }
      }
      B.push({ t: 'p', texto: `Cargas distribuidas en el marco ${im + 1}. La distancia se mide a lo largo de la barra desde su primer nudo (coordenadas y, z en m). El archivo de SAP2000 trae las de todos los marcos.` });
      B.push({ t: 'tabla', cab: ['Patrón', 'Barra', 'Dirección', 'De a (m)', 'w (kN/m)'], filas, numericas: 4 });
    }
  }

  /** Sección de aleros (Figura 4.3.2): presión neta, positiva hacia abajo. */
  function seccionAleros(B, h1, aleros) {
    h1('Aleros');
    B.push({ t: 'p', texto: `Vuelo de los aleros sobre los muros 1 y 3: ${fmt(aleros[0].vuelo, 2)} m. Inciso 4.3.5.1 (Figura 4.3.2): en la cara inferior del alero actúa el C_{pe} del muro que está debajo y en la superior el del techo. La presión neta es p_{arriba} - p_{abajo}, positiva hacia abajo; no lleva presión interior. Para recubrimientos se usa K_{ra} = 1.5 y, en la franja del borde, K_{L} = 2.0 (CBA2) sobre la succión de arriba.` });
    const filas = [];
    for (const a of aleros) for (const f of a.filas) {
      f.cpeArriba.forEach((c, i) => filas.push([`${a.theta}`, `muro ${f.muro} (${f.papel})`, fmt(c, 3), fmt(f.cpeAbajo, 3), fmt(f.principal[i], 2), fmt(f.recubrimientos[i], 2), fmt(f.borde[i], 2)]));
    }
    B.push({ t: 'tabla', cab: ['Viento (grados)', 'Alero', 'C_{pe} arriba', 'C_{pe} abajo', 'Neta, estructura (Pa)', 'Neta, recubrimiento (Pa)', 'Neta, borde K_{L} (Pa)'], filas, numericas: 2 });
  }

  function construir(p) {
    const B = [];
    const e = p.entradas, r = p.resultado, s = p.sitio, P = p.principal;
    const geo = P.geometria;
    const t422 = V.datos.tabla422[e.categoria];
    let n1 = 0;
    const h1 = (texto) => B.push({ t: 'h1', texto: `${++n1}. ${texto}` });

    B.push({ t: 'titulo', texto: 'Memoria de cálculo de cargas por viento' });
    B.push({ t: 'subtitulo', texto: p.titulo || 'Nave industrial' });
    B.push({ t: 'tabla', clase: 'datos', cab: null, filas: [
      ['Norma', V.NORMA],
      ['Estructura', `Construcción cerrada de planta rectangular, ${V.cerradas.ESPECIAL(geo) ? V.cerradas.NOMBRE_TECHO[geo.techo] : `techo a ${geo.techo === '2 aguas' ? 'dos aguas' : 'una agua'}`}`],
      ['Responsable', p.responsable || ''],
      ['Fecha', p.fecha || ''],
      ['Programa', `App de viento MDOC 2020, versión ${V.VERSION} (desarrollo: ISHERVEL)`],
    ] });

    sitioYVelocidad(B, h1, p, P.qh);

    // 3. Geometría y permeabilidad
    h1('Geometría y permeabilidad');
    B.push({ t: 'tabla', clase: 'datos', cab: null, filas: [
      ['Largo, paralelo a la cumbrera', `${fmt(geo.largo, 2)} m`],
      ['Ancho, normal a la cumbrera', `${fmt(geo.ancho, 2)} m`],
      ['Altura de alero h_{e}', `${fmt(geo.he, 3)} m`],
      ['Altura de cumbrera H', `${fmt(geo.H, 3)} m`],
      ['Techo', geo.techo === '2 aguas' ? 'Dos aguas' : geo.techo === '1 agua' ? 'Una agua (muro 1 bajo, muro 3 alto)' : V.cerradas.NOMBRE_TECHO[geo.techo].replace(/^./, (c) => c.toUpperCase())],
      ['Inclinación del techo', `${fmt(geo.gamma, 2)} grados` + (geo.gammaT ? `; cabeceras: ${fmt(geo.gammaT, 2)} grados` : '') + (geo.techo === 'extremos' ? `; extremo del muro 3: ${fmt(geo.gammaS, 2)} grados (B = ${fmt(geo.B, 2)} m y S = ${fmt(geo.S, 2)} m inclinados)` : '')],
      ['Áreas tributarias para K_{A} (m^{2})', `muro 1: ${fmt(p.areas.muro1, 1)}; muro 2: ${fmt(p.areas.muro2, 1)}; muro 3: ${fmt(p.areas.muro3, 1)}; muro 4: ${fmt(p.areas.muro4, 1)}; techo: ${fmt(p.areas.techo, 1)}`],
      ['Permeabilidad', describirPermeabilidad(p.permeabilidad)],
    ] });
    B.push({ t: 'p', texto: 'Convención: el muro 1 y el muro 3 son los muros largos; el 2 y el 4, las cabeceras. El viento a 0 grados llega contra el muro 1, a 90 contra el muro 2, a 180 contra el muro 3 y a 270 contra el muro 4. Las presiones positivas empujan hacia la superficie y las negativas son succiones.' });
    for (const img of p.imagenes || []) B.push({ t: 'imagen', ...img });

    // 4. Estructura principal
    h1('Presiones de diseño en la estructura principal');
    if (P.avisos && P.avisos.length) B.push({ t: 'lista', titulo: 'Avisos:', items: P.avisos });
    B.push({ t: 'p', texto: 'Inciso 4.3.5.1. Presión exterior p_{e} = C_{pe} K_{A} K_{L} q_{z} con K_{L} = 1; presión interior p_{i} = C_{pi} q_{z}; presión neta p_{z} = p_{e} - p_{i}. Los coeficientes vienen de las Tablas 4.3.2 (sotavento), 4.3.3 (muros laterales), 4.3.4 (techo), 4.3.5 (K_{A}) y 4.3.8 (C_{pi}).' });
    for (const d of P.direcciones) {
      B.push({ t: 'h2', texto: `Viento a ${d.theta} grados, contra el ${MURO[d.barlovento.muro].toLowerCase()}` });
      const fig = (p.imagenesDireccion || {})[d.theta];
      if (fig) B.push({ t: 'imagen', ...fig });
      B.push({ t: 'p', texto: `${d.fuenteCpi}. C_{pi} = ${d.Cpi.map((c) => fmt(c, 2)).join(' y ')}; p_{i} = ${d.pi.map((x) => fmt(x, 2)).join(' y ')} Pa. Techo: ${d.techo.tipo}.` });
      const cab = ['Superficie', 'Zona o altura', 'C_{pe}', 'K_{A}', 'q_{z} (Pa)', ...d.Cpi.map((c) => `p_{z} con C_{pi} = ${fmt(c, 2)} (Pa)`)];
      const filas = [];
      const pz = (lista) => d.Cpi.map((_, i) => (lista[i] === undefined ? '' : fmt(lista[i], 2)));
      for (const q of d.barlovento.perfil) filas.push([`${MURO[d.barlovento.muro]}, barlovento`, `hasta z = ${fmt(q.z, 2)} m`, fmt(d.barlovento.Cpe, 2), '1.000', fmt(q.qz, 2), ...pz(q.pz)]);
      filas.push([`${MURO[d.sotavento.muro]}, sotavento`, 'todo el muro', fmt(d.sotavento.Cpe, 3), '1.000', fmt(P.qh, 2), ...pz(d.sotavento.pz)]);
      for (const l of d.laterales) for (const z of l.zonas) filas.push([`${MURO[l.muro]}, lateral`, `${fmt(z.desde, 2)} a ${fmt(z.hasta, 2)} m`, fmt(z.Cpe, 2), fmt(l.KA, 3), fmt(P.qh, 2), ...pz(z.pz)]);
      for (const z of d.techo.zonas) for (const c of [0, 1]) filas.push([`Techo, caso ${c + 1}`, `${fmt(z.desde, 2)} a ${fmt(z.hasta, 2)} m`, fmt(c ? z.caso2 : z.caso1, 2), fmt(d.techo.KA, 3), fmt(P.qh, 2), ...pz(z.pz[c])]);
      for (const cb of d.techo.cubiertas) {
        if (cb.zonas) {
          for (const z of cb.zonas) for (const c of [0, 1]) filas.push([`${cb.nombre}, caso ${c + 1}`, `${fmt(z.desde, 2)} a ${fmt(z.hasta, 2)} m (Tabla 4.3.4(b))`, fmt(c ? z.caso2 : z.caso1, 2), fmt(d.techo.KA, 3), fmt(P.qh, 2), ...pz(z.pz[c])]);
          continue;
        }
        for (const c of cb.caso1 === cb.caso2 ? [0] : [0, 1]) filas.push([`${cb.nombre}${cb.caso1 === cb.caso2 ? '' : ', caso ' + (c + 1)}`, cb.fuente, fmt(c ? cb.caso2 : cb.caso1, 3), fmt(d.techo.KA, 3), fmt(P.qh, 2), ...pz(cb.pz[c])]);
      }
      B.push({ t: 'tabla', cab, filas, numericas: 2 });
    }
    const ext = extremosPrincipal(P);
    B.push({ t: 'p', texto: `**Resumen.** Máximo empuje: ${fmt(ext.maxE.v, 2)} Pa (${ext.maxE.donde}). Máxima succión: ${fmt(ext.maxS.v, 2)} Pa (${ext.maxS.donde}).` });

    if (p.elementos) seccionElementos(B, h1, p.elementos);
    if (p.aleros && p.aleros.length) seccionAleros(B, h1, p.aleros);
    if (p.marcos) seccionMarcos(B, h1, p.marcos);

    // 7. Notas
    h1('Notas');
    B.push({ t: 'lista', items: [
      'Las presiones son de servicio (sin factor de carga); el factor de carga lo aplica la norma de diseño del material.',
      'Se revisan las cuatro direcciones ortogonales del viento. Para cada dirección, los dos valores de C_{pi} y los dos casos de techo de la Tabla 4.3.4 se consideran por separado; el diseño toma la combinación más desfavorable.',
      'Los coeficientes de los muros laterales y del techo con viento paralelo a la cumbrera cambian por zonas medidas desde la arista de barlovento.',
      `Cálculo hecho con la App de viento MDOC 2020, versión ${V.VERSION}, validada contra el Sistema Viento V2.0 de CFE e INEEL en 14 casos.`,
    ] });
    return B;
  }

  function nombreSuperficie(su) {
    if (su.tipo === 'techo') return 'Techo';
    if (su.tipo === 'lateral') return `Muros ${su.muros.join(' y ')}, laterales`;
    return `${MURO[su.muros[0]]}, ${su.tipo}`;
  }

  function extremosPrincipal(P) {
    let maxE = { v: -Infinity }, maxS = { v: Infinity };
    const ver = (v, donde) => {
      if (v > maxE.v) maxE = { v, donde };
      if (v < maxS.v) maxS = { v, donde };
    };
    for (const d of P.direcciones) {
      const t = `viento a ${d.theta} grados`;
      d.barlovento.perfil.forEach((q) => q.pz.forEach((v) => ver(v, `${MURO[d.barlovento.muro]} en barlovento, ${t}`)));
      d.sotavento.pz.forEach((v) => ver(v, `${MURO[d.sotavento.muro]} en sotavento, ${t}`));
      d.laterales.forEach((l) => l.zonas.forEach((z) => z.pz.forEach((v) => ver(v, `${MURO[l.muro]} lateral, de ${fmt(z.desde, 2)} a ${fmt(z.hasta, 2)} m, ${t}`))));
      d.techo.zonas.forEach((z) => z.pz.flat().forEach((v) => ver(v, `techo, de ${fmt(z.desde, 2)} a ${fmt(z.hasta, 2)} m, ${t}`)));
      d.techo.cubiertas.forEach((c) => c.pz.flat().forEach((v) => ver(v, `${c.nombre.toLowerCase()}, ${t}`)));
    }
    return { maxE, maxS };
  }

  // ───────────── Texto con marcas ─────────────

  /** "V_{D}", "^{2}" y "**negritas**" → fragmentos {t, sub, sup, b}. */
  function fragmentos(texto) {
    const out = [];
    let negrita = false;
    const re = /(\*\*)|_\{([^}]*)\}|\^\{([^}]*)\}/g;
    let i = 0, m;
    const push = (t, extra = {}) => { if (t) out.push({ t, b: negrita, ...extra }); };
    while ((m = re.exec(texto))) {
      push(texto.slice(i, m.index));
      if (m[1]) negrita = !negrita;
      else if (m[2] !== undefined) push(m[2], { sub: true });
      else push(m[3], { sup: true });
      i = re.lastIndex;
    }
    push(texto.slice(i));
    return out;
  }

  function textoPlano(texto) {
    return fragmentos(texto).map((f) => f.t).join('');
  }

  // ───────────── HTML imprimible ─────────────

  const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function enHtml(texto) {
    return fragmentos(texto).map((f) => {
      let h = escHtml(f.t);
      if (f.sub) h = `<sub>${h}</sub>`;
      if (f.sup) h = `<sup>${h}</sup>`;
      if (f.b) h = `<b>${h}</b>`;
      return h;
    }).join('');
  }

  function base64(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return typeof btoa === 'function' ? btoa(s) : Buffer.from(bytes).toString('base64');
  }

  /** Página HTML completa, lista para imprimir o guardar como PDF desde el navegador. */
  function html(bloques, titulo = 'Memoria de cálculo') {
    const cuerpo = bloques.map((b) => {
      switch (b.t) {
        case 'titulo': return `<h1 class="titulo">${enHtml(b.texto)}</h1>`;
        case 'subtitulo': return `<p class="subtitulo">${enHtml(b.texto)}</p>`;
        case 'h1': return `<h2>${enHtml(b.texto)}</h2>`;
        case 'h2': return `<h3>${enHtml(b.texto)}</h3>`;
        case 'p': return `<p>${enHtml(b.texto)}</p>`;
        case 'formula': return `<p class="formula">${enHtml(b.texto)}</p>`;
        case 'lista': return `${b.titulo ? `<p>${enHtml(b.titulo)}</p>` : ''}<ul>${b.items.map((i) => `<li>${enHtml(i)}</li>`).join('')}</ul>`;
        case 'imagen': return `<figure><img src="data:image/png;base64,${base64(b.png)}" alt=""><figcaption>${enHtml(b.titulo)}</figcaption></figure>`;
        case 'tabla': {
          const num = b.numericas ?? 99;
          const cab = b.cab ? `<thead><tr>${b.cab.map((c, i) => `<th${i >= num ? ' class="n"' : ''}>${enHtml(c)}</th>`).join('')}</tr></thead>` : '';
          const filas = b.filas.map((f) => `<tr>${f.map((c, i) => `<td${i >= num ? ' class="n"' : ''}>${enHtml(c)}</td>`).join('')}</tr>`).join('');
          return `<table class="${b.clase || ''}">${cab}<tbody>${filas}</tbody></table>`;
        }
        default: return '';
      }
    }).join('\n');
    return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>${escHtml(titulo)}</title>
<style>
  @page { size: letter; margin: 20mm 18mm; }
  body { font: 11pt/1.45 "Segoe UI", Arial, sans-serif; color: #1d2330; max-width: 820px; margin: 24px auto; padding: 0 20px; }
  h1.titulo { font-size: 20pt; margin: 0 0 4px; } .subtitulo { font-size: 13pt; color: #5b6475; margin: 0 0 14px; }
  h2 { font-size: 13.5pt; margin: 22px 0 6px; border-bottom: 1px solid #c9ced8; padding-bottom: 3px; break-after: avoid; }
  h3 { font-size: 11.5pt; margin: 16px 0 4px; break-after: avoid; }
  p { margin: 5px 0; } .formula { margin: 4px 0 8px 24px; font-family: Cambria, Georgia, serif; }
  table { border-collapse: collapse; width: 100%; margin: 6px 0 10px; font-size: 8.5pt; }
  th, td { border: 1px solid #c9ced8; padding: 3px 5px; text-align: left; vertical-align: top; }
  th { background: #eef1f5; } td.n, th.n { text-align: right; white-space: nowrap; }
  table.datos { font-size: 10pt; } table.datos td:first-child { width: 34%; color: #5b6475; }
  tr { break-inside: avoid; } thead { display: table-header-group; }
  figure { margin: 10px 0; text-align: center; break-inside: avoid; } figure img { max-width: 100%; border: 1px solid #c9ced8; } figcaption { font-size: 9pt; color: #5b6475; }
  .barra { position: sticky; top: 0; background: #fff; padding: 8px 0; border-bottom: 1px solid #c9ced8; margin-bottom: 12px; }
  .barra button { font: inherit; padding: 6px 14px; }
  @media print { .barra { display: none; } body { margin: 0; max-width: none; padding: 0; } }
</style></head><body>
<div class="barra"><button onclick="window.print()">Imprimir o guardar como PDF</button></div>
${cuerpo}
</body></html>`;
  }

  // ───────────── Word (.docx) ─────────────

  const escXml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  /** Cambia los símbolos que algunos equipos muestran mal en Word por texto equivalente. */
  const REEMPLAZOS = { 'τ': 'tau', 'Ω': 'Omega', 'γ': 'gamma', 'α': 'alfa', 'δ': 'delta', '²': '^{2}', '³': '^{3}', '≤': '<=', '≥': '>=',
    '−': '-', '·': '-', '…': '...', '×': 'x', '→': '->', '\u202f': ' ', '–': '-', '—': '-' };
  const limpiar = (t) => t.replace(/[τΩγαδ²³≤≥−·…×→\u202f–—]/g, (c) => REEMPLAZOS[c]);

  /** Separa la última palabra antes de un subíndice o superíndice (la "C" de C_{pe}) para no revisarla. */
  function separarBases(frs) {
    const out = [];
    frs.forEach((f, i) => {
      const sig = frs[i + 1];
      const m = !f.sub && !f.sup && sig && (sig.sub || sig.sup) ? f.t.match(/^(.*?)(\S+)$/s) : null;
      if (m) {
        if (m[1]) out.push({ ...f, t: m[1] });
        out.push({ ...f, t: m[2], base: true });
      } else out.push(f);
    });
    return out;
  }

  function runs(texto, { tam = null, b = false, color = null, sinRevisar = false } = {}) {
    return separarBases(fragmentos(limpiar(texto))).map((f) => {
      const pr = [];
      // Las variables con subíndice y las fórmulas no pasan por el corrector ortográfico de Word.
      if (sinRevisar || f.sub || f.sup || f.base) pr.push('<w:noProof/>');
      if (f.b || b) pr.push('<w:b/>');
      if (color) pr.push(`<w:color w:val="${color}"/>`);
      if (tam) pr.push(`<w:sz w:val="${tam}"/><w:szCs w:val="${tam}"/>`);
      if (f.sub) pr.push('<w:vertAlign w:val="subscript"/>');
      if (f.sup) pr.push('<w:vertAlign w:val="superscript"/>');
      return `<w:r>${pr.length ? `<w:rPr>${pr.join('')}</w:rPr>` : ''}<w:t xml:space="preserve">${escXml(f.t)}</w:t></w:r>`;
    }).join('');
  }

  const parrafo = (contenido, pPr = '') => `<w:p>${pPr ? `<w:pPr>${pPr}</w:pPr>` : ''}${contenido}</w:p>`;
  const ANCHO_UTIL = 9360; // carta con márgenes de 1.25 in, en veinteavos de punto

  function tablaDocx(b) {
    const ncol = (b.cab || b.filas[0]).length;
    const datos = b.clase === 'datos';
    const anchos = datos ? [3200, ANCHO_UTIL - 3200] : Array.from({ length: ncol }, (_, i) => (i < 2 ? Math.round(ANCHO_UTIL * 0.22) : Math.round((ANCHO_UTIL * 0.56) / (ncol - 2))));
    const num = b.numericas ?? 99;
    const tam = datos ? 20 : 16;
    const celda = (texto, i, cab) => {
      const sh = cab ? '<w:shd w:val="clear" w:color="auto" w:fill="EEF1F5"/>' : '';
      const jc = i >= num ? '<w:jc w:val="right"/>' : '';
      return `<w:tc><w:tcPr><w:tcW w:w="${anchos[i] || 1000}" w:type="dxa"/>${sh}</w:tcPr>${parrafo(runs(texto, { tam, b: cab, color: datos && i === 0 ? '5B6475' : null }), `<w:spacing w:before="20" w:after="20"/>${jc}`)}</w:tc>`;
    };
    const filaXml = (f, cab) => `<w:tr>${cab ? '<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' : '<w:trPr><w:cantSplit/></w:trPr>'}${f.map((c, i) => celda(c, i, cab)).join('')}</w:tr>`;
    const borde = (n) => `<w:${n} w:val="single" w:sz="4" w:space="0" w:color="C9CED8"/>`;
    return `<w:tbl><w:tblPr><w:tblW w:w="${ANCHO_UTIL}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(borde).join('')}</w:tblBorders><w:tblCellMar><w:left w:w="70" w:type="dxa"/><w:right w:w="70" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
      `<w:tblGrid>${anchos.map((a) => `<w:gridCol w:w="${a}"/>`).join('')}</w:tblGrid>` +
      (b.cab ? filaXml(b.cab, true) : '') + b.filas.map((f) => filaXml(f, false)).join('') + '</w:tbl>' + parrafo('', '<w:spacing w:after="60"/>');
  }

  function imagenDocx(b, rid, idImg) {
    const emuAncho = 5486400; // 6 in
    const emuAlto = Math.round((emuAncho * b.alto) / b.ancho);
    const dibujo = `<w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${emuAncho}" cy="${emuAlto}"/><wp:docPr id="${idImg}" name="Figura ${idImg}"/>` +
      '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
      `<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${idImg}" name="figura${idImg}.png"/><pic:cNvPicPr/></pic:nvPicPr>` +
      `<pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
      `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${emuAncho}" cy="${emuAlto}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing>`;
    return parrafo(`<w:r>${dibujo}</w:r>`, '<w:jc w:val="center"/><w:keepNext/>') + parrafo(runs(b.titulo, { tam: 18, color: '5B6475' }), '<w:jc w:val="center"/>');
  }

  /** Documento de Word (.docx) como bytes. */
  function docx(bloques, titulo = 'Memoria de cálculo') {
    const imagenes = [];
    const cuerpo = bloques.map((b) => {
      switch (b.t) {
        case 'titulo': return parrafo(runs(b.texto), '<w:pStyle w:val="Title"/>');
        case 'subtitulo': return parrafo(runs(b.texto), '<w:pStyle w:val="Subtitle"/>');
        case 'h1': return parrafo(runs(b.texto), '<w:pStyle w:val="Heading1"/>');
        case 'h2': return parrafo(runs(b.texto), '<w:pStyle w:val="Heading2"/>');
        case 'p': return parrafo(runs(b.texto));
        case 'formula': return parrafo(runs(b.texto, { sinRevisar: true }), '<w:ind w:left="567"/><w:spacing w:before="40" w:after="120"/>');
        case 'lista': return (b.titulo ? parrafo(runs(b.titulo)) : '') + b.items.map((i) => parrafo(runs(i), '<w:pStyle w:val="ListParagraph"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>')).join('');
        case 'tabla': return tablaDocx(b);
        case 'imagen': {
          imagenes.push(b.png);
          return imagenDocx(b, `rIdImg${imagenes.length}`, imagenes.length);
        }
        default: return '';
      }
    }).join('');

    const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
    const pie = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${NS}>` +
      parrafo(`${runs(`${titulo} · App de viento MDOC 2020, versión ${V.VERSION} · ISHERVEL · Página `, { tam: 16, color: '5B6475' })}<w:r><w:rPr><w:color w:val="5B6475"/><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:color w:val="5B6475"/><w:sz w:val="16"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r>`, '<w:jc w:val="right"/>') +
      '</w:ftr>';
    const documento = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${cuerpo}` +
      '<w:sectPr><w:footerReference w:type="default" r:id="rIdPie"/><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1134" w:right="1440" w:bottom="1134" w:left="1440" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>';
    const estilos = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:eastAsia="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="es-MX"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="40"/></w:pPr><w:rPr><w:b/><w:sz w:val="40"/><w:szCs w:val="40"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="240"/></w:pPr><w:rPr><w:color w:val="5B6475"/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="360" w:after="120"/><w:pBdr><w:bottom w:val="single" w:sz="4" w:space="2" w:color="C9CED8"/></w:pBdr><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="23"/><w:szCs w:val="23"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="720"/></w:pPr></w:style>
</w:styles>`;
    const numeracion = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      '<w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="-"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum>' +
      '<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>';
    // compatibilityMode 15: Word abre el archivo como documento actual, no en modo de compatibilidad.
    const ajustes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      '<w:defaultTabStop w:val="708"/><w:characterSpacingControl w:val="doNotCompress"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>';
    const relsDoc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rIdEstilos" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '<Relationship Id="rIdNum" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>' +
      '<Relationship Id="rIdPie" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' +
      '<Relationship Id="rIdAjustes" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>' +
      imagenes.map((_, i) => `<Relationship Id="rIdImg${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/figura${i + 1}.png"/>`).join('') +
      '</Relationships>';
    const tipos = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>' +
      '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' +
      '<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>' +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>';
    const rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>';
    const core = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">' +
      `<dc:title>${escXml(titulo)}</dc:title><dc:creator>App de viento MDOC 2020</dc:creator></cp:coreProperties>`;
    return V.zip.crear([
      { nombre: '[Content_Types].xml', datos: tipos },
      { nombre: '_rels/.rels', datos: rels },
      { nombre: 'docProps/core.xml', datos: core },
      { nombre: 'word/document.xml', datos: documento },
      { nombre: 'word/styles.xml', datos: estilos },
      { nombre: 'word/numbering.xml', datos: numeracion },
      { nombre: 'word/footer1.xml', datos: pie },
      { nombre: 'word/settings.xml', datos: ajustes },
      { nombre: 'word/_rels/document.xml.rels', datos: relsDoc },
      ...imagenes.map((png, i) => ({ nombre: `word/media/figura${i + 1}.png`, datos: png })),
    ]);
  }

  V.memoria = { construir, sitioYVelocidad, seccionElementos, seccionMarcos, seccionAleros, html, docx, fragmentos, textoPlano, fmt, describirPermeabilidad, limpiar };
})(globalThis.Viento = globalThis.Viento || {});
