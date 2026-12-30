// Marcos transversales de una nave y sus cargas de viento (etapa 5).
// Lleva las presiones netas de la estructura principal (inciso 4.3.5.1, Viento.cerradas) a cargas
// distribuidas sobre columnas y trabes de marcos planos, para analizarlos en SAP2000 u otro programa.
// Requiere: errores.js, validar.js, cerradas.js.
//
// Ejes: x a lo largo de la nave (muro 2 en x = 0, muro 4 en x = largo), y a lo ancho (muro 1 en y = 0,
// muro 3 en y = ancho), z hacia arriba. Cada marco está en un plano x = constante.
// Signos: pz positiva es empuje hacia el interior de la construcción (convención del MDOC).
// Unidades: m y kN/m (la presión en Pa por el ancho tributario en m, entre 1000).

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const val = V.validar;

  /** Posiciones de los marcos y su ancho tributario. La separación real reparte el largo en partes iguales. */
  function posiciones(largo, separacion) {
    const n = Math.max(1, Math.ceil(largo / separacion - 1e-9));
    const s = largo / n;
    return Array.from({ length: n + 1 }, (_, i) => ({ x: i * s, trib: i === 0 || i === n ? s / 2 : s, desde: Math.max(0, i * s - s / 2), hasta: Math.min(largo, i * s + s / 2) }));
  }

  /** Valor de una zona (desde/hasta medidos desde la arista de barlovento) en la distancia s. */
  function enZona(zonas, s, valor) {
    for (const z of zonas) if (s >= z.desde - 1e-9 && s <= z.hasta + 1e-9) return valor(z);
    return valor(zonas[zonas.length - 1]);
  }

  /** Promedio de una función escalonada por zonas sobre el intervalo [a, b] de distancias. */
  function promedioZonas(zonas, a, b, valor) {
    if (b - a < 1e-9) return enZona(zonas, a, valor);
    let suma = 0;
    for (const z of zonas) {
      const lo = Math.max(a, z.desde), hi = Math.min(b, z.hasta);
      if (hi > lo) suma += (hi - lo) * valor(z);
    }
    return suma / (b - a);
  }

  /** ¿Las zonas o cubiertas del techo tienen caso 2 distinto del caso 1 en esta dirección? */
  function casosTecho(d) {
    const distinto = (x) => Math.abs(x.caso1 - x.caso2) > 1e-12;
    return d.techo.zonas.some(distinto) || d.techo.cubiertas.some(distinto) ? 2 : 1;
  }

  /**
   * Presión neta en un muro largo (1 o 3) a la altura z, promediada a lo largo del ancho tributario del marco.
   * @returns {number} pz en Pa
   */
  function presionMuroLargo(d, geo, muro, marco, z, k) {
    if (d.barlovento.muro === muro) {
      // Perfil escalonado: de la altura anterior a z_i vale la presión calculada en z_i (lado conservador).
      for (const p of d.barlovento.perfil) if (z <= p.z + 1e-9) return p.pz[k];
      return d.barlovento.perfil[d.barlovento.perfil.length - 1].pz[k];
    }
    if (d.sotavento.muro === muro) return d.sotavento.pz[k];
    const lat = d.laterales.find((l) => l.muro === muro);
    const [a, b] = d.theta === 90 ? [marco.desde, marco.hasta] : [geo.largo - marco.hasta, geo.largo - marco.desde];
    return promedioZonas(lat.zonas, a, b, (zn) => zn.pz[k]);
  }

  /** Presión neta en el techo en la posición y (a lo ancho), para el marco dado. */
  function presionTecho(d, geo, marco, y, caso, k) {
    const valor = (x) => x.pz[caso][k];
    if (V.cerradas.ESPECIAL(geo)) {
      // Techo especial: la cara se busca en la planta; con viento a 90° o 270° se promedia en el ancho tributario.
      const C = V.cerradas;
      if (d.theta === 0 || d.theta === 180) {
        const s = d.theta === 0 ? y : geo.ancho - y;
        return C.presionTechoEspecial(d.techo, C.caraEn(geo, marco.x, y), s, caso, k);
      }
      const n = 24;
      let suma = 0;
      for (let i = 0; i < n; i++) {
        const x = marco.desde + ((i + 0.5) / n) * (marco.hasta - marco.desde);
        const s = d.theta === 90 ? x : geo.largo - x;
        suma += C.presionTechoEspecial(d.techo, C.caraEn(geo, x, y), s, caso, k);
      }
      return suma / n;
    }
    if (d.theta === 0 || d.theta === 180) {
      const s = d.theta === 0 ? y : geo.ancho - y;
      if (d.techo.zonas.length) return enZona(d.techo.zonas, s, valor);
      const cubs = d.techo.cubiertas;
      if (cubs.length === 1) return valor(cubs[0]);
      const cb = cubs.find((c) => /\(CB\)/.test(c.nombre)) || cubs[0];
      const cs = cubs.find((c) => /\(CS\)/.test(c.nombre)) || cubs[cubs.length - 1];
      return valor(s < geo.ancho / 2 ? cb : cs);
    }
    const [a, b] = d.theta === 90 ? [marco.desde, marco.hasta] : [geo.largo - marco.hasta, geo.largo - marco.desde];
    return promedioZonas(d.techo.zonas, a, b, valor);
  }

  /** Distancias (en y) donde cambia la presión del techo para esta dirección. */
  function cortesTecho(d, geo) {
    const cortes = new Set();
    if (d.theta === 0 || d.theta === 180) {
      if (d.techo.zonas.length) for (const z of d.techo.zonas) cortes.add(d.theta === 0 ? z.hasta : geo.ancho - z.hasta);
      else if (d.techo.cubiertas.length > 1) cortes.add(geo.ancho / 2);
    }
    if (geo.techo === '2 aguas') cortes.add(geo.ancho / 2);
    if (geo.techo === 'extremos') { cortes.add(geo.Bh); cortes.add(geo.ancho - geo.Sh); }
    return [...cortes].filter((c) => c > 1e-9 && c < geo.ancho - 1e-9);
  }

  /** Puntos intermedios (y, z) del techo especial en el marco x: los quiebres entre el alero del muro 1 y el del muro 3. */
  function perfilEspecial(geo, x) {
    const W = geo.ancho, z = (y) => V.cerradas.alturaTechoEn(geo, x, y);
    let ys;
    if (geo.techo === 'extremos') ys = [geo.Bh, W - geo.Sh];
    else {
      const zr = z(W / 2);
      const y1 = (zr - geo.he) / Math.tan((geo.gamma * Math.PI) / 180);
      ys = [y1, W - y1];
    }
    const pts = [];
    for (const y of ys) {
      if (y <= 1e-6 || y >= W - 1e-6) continue;
      if (pts.length && Math.abs(pts[pts.length - 1][0] - y) < 1e-6) continue;
      pts.push([y, z(y)]);
    }
    return pts;
  }

  /**
   * Modelo de marcos con cargas de viento.
   * @param {object} principal  resultado de Viento.cerradas.presionesEstructuraPrincipal
   * @param {{separacion:number, apoyos?:'empotrados'|'articulados'}} op
   */
  function modelo(principal, op) {
    const geo = principal.geometria;
    const separacion = val.positivo('separación de marcos', op.separacion);
    if (separacion > geo.largo) throw new EntradaInvalida('separación de marcos', `no puede ser mayor que el largo (${geo.largo} m)`);
    const apoyos = op.apoyos === 'articulados' ? 'articulados' : 'empotrados';
    const marcos = posiciones(geo.largo, separacion);
    const nudos = [], barras = [];
    const nudo = (x, y, z) => { const n = { id: nudos.length + 1, x, y, z }; nudos.push(n); return n; };
    const barra = (i, j, tipo, marco, muro) => { const b = { id: barras.length + 1, i: i.id, j: j.id, tipo, marco, muro }; barras.push(b); return b; };

    const alturaMuro3 = geo.techo === '1 agua' ? geo.H : geo.he;
    marcos.forEach((m, im) => {
      const b1 = nudo(m.x, 0, 0), a1 = nudo(m.x, 0, geo.he);
      const b3 = nudo(m.x, geo.ancho, 0), a3 = nudo(m.x, geo.ancho, alturaMuro3);
      m.nudosBase = [b1.id, b3.id];
      m.barras = [];
      m.barras.push(barra(b1, a1, 'columna', im, 1).id);
      if (V.cerradas.ESPECIAL(geo)) {
        // Perfil del techo en este marco: puntos donde cambia la pendiente (de cada cara del techo especial).
        const perfil = perfilEspecial(geo, m.x);
        let ant = a1;
        for (const [y, z] of perfil) { const n = nudo(m.x, y, z); m.barras.push(barra(ant, n, 'trabe', im).id); ant = n; }
        m.barras.push(barra(ant, a3, 'trabe', im).id);
      } else if (geo.techo === '2 aguas') {
        const c = nudo(m.x, geo.ancho / 2, geo.H);
        m.barras.push(barra(a1, c, 'trabe', im).id, barra(c, a3, 'trabe', im).id);
      } else {
        m.barras.push(barra(a1, a3, 'trabe', im).id);
      }
      m.barras.push(barra(b3, a3, 'columna', im, 3).id);
    });

    const patrones = [], cargas = [];
    const porId = (id) => nudos[id - 1];
    for (const d of principal.direcciones) {
      const nc = casosTecho(d);
      for (let caso = 0; caso < nc; caso++) {
        for (let k = 0; k < d.Cpi.length; k++) {
          const nombre = `W${d.theta}` + (nc > 1 ? `_T${caso + 1}` : '') + (d.Cpi.length > 1 ? `_I${k + 1}` : '');
          patrones.push({
            nombre, theta: d.theta, caso: caso + 1, cpi: d.Cpi[k],
            descripcion: `Viento a ${d.theta} grados` + (nc > 1 ? `, techo caso ${caso + 1}` : '') + `, Cpi = ${d.Cpi[k].toFixed(2)}`,
          });
          for (const m of marcos) {
            for (const idb of m.barras) {
              const b = barras[idb - 1];
              const I = porId(b.i), J = porId(b.j);
              const L = Math.hypot(J.y - I.y, J.z - I.z);
              if (b.tipo === 'columna') {
                // Tramos de presión constante a lo alto de la columna.
                const sentido = b.muro === 1 ? 1 : -1; // empuje hacia el interior: +y en el muro 1, -y en el muro 3
                const cortes = [0];
                if (d.barlovento.muro === b.muro) for (const p of d.barlovento.perfil) if (p.z < L - 1e-9) cortes.push(p.z);
                cortes.push(L);
                for (let t = 0; t < cortes.length - 1; t++) {
                  const z0 = cortes[t], z1 = cortes[t + 1];
                  const p = presionMuroLargo(d, geo, b.muro, m, (z0 + z1) / 2, k);
                  const w = (sentido * p * m.trib) / 1000;
                  if (Math.abs(w) > 1e-12) cargas.push({ barra: b.id, patron: nombre, dir: 'Y', a: z0 / L, b: z1 / L, w });
                }
              } else {
                // Normal hacia el interior (hacia abajo) de la trabe y tramos según las zonas del techo.
                const ty = (J.y - I.y) / L, tz = (J.z - I.z) / L;
                let ny = tz, nz = -ty;
                if (nz > 0) { ny = -ny; nz = -nz; }
                const y0 = Math.min(I.y, J.y), y1 = Math.max(I.y, J.y);
                const ys = [y0, ...cortesTecho(d, geo).filter((c) => c > y0 + 1e-9 && c < y1 - 1e-9), y1];
                for (let t = 0; t < ys.length - 1; t++) {
                  const p = presionTecho(d, geo, m, (ys[t] + ys[t + 1]) / 2, caso, k);
                  const w = (p * m.trib) / 1000;
                  const ra = (ys[t] - I.y) / (J.y - I.y), rb = (ys[t + 1] - I.y) / (J.y - I.y);
                  const [a, bb] = ra < rb ? [ra, rb] : [rb, ra];
                  if (Math.abs(w * ny) > 1e-12) cargas.push({ barra: b.id, patron: nombre, dir: 'Y', a, b: bb, w: w * ny });
                  if (Math.abs(w * nz) > 1e-12) cargas.push({ barra: b.id, patron: nombre, dir: 'Z', a, b: bb, w: w * nz });
                }
              }
            }
          }
        }
      }
    }
    return {
      geometria: geo, separacion: marcos.length > 1 ? marcos[1].x : geo.largo, apoyos, marcos, nudos, barras, patrones, cargas,
      notas: [
        'Cargas de viento de la estructura principal (inciso 4.3.5.1) sobre columnas y trabes de los marcos transversales, por ancho tributario.',
        'Los muros de cabecera (2 y 4) no se cargan en este modelo: su presión la toman columnas de cabecera y contravientos, que se diseñan aparte.',
        'Las cargas no incluyen factores de carga; se combinan en el programa de análisis.',
      ],
    };
  }

  /**
   * Áreas tributarias del marco típico para KA (Tabla 4.3.5): muros largos = altura × separación real; techo =
   * longitud de las aguas × separación real. La separación real reparte el largo en partes iguales.
   */
  function areasTributarias(geo, separacion) {
    const n = Math.max(1, Math.ceil(geo.largo / separacion - 1e-9));
    const s = geo.largo / n;
    const unaAgua = geo.techo === '1 agua';
    let aguas = unaAgua ? Math.hypot(geo.ancho, geo.H - geo.he) : 2 * Math.hypot(geo.ancho / 2, geo.H - geo.he);
    if (V.cerradas.ESPECIAL(geo)) {
      // Largo del perfil del techo en el marco central.
      const G = geo.gamma === undefined || geo.href === undefined ? V.cerradas.geometria(geo) : geo;
      const pts = [[0, G.he], ...perfilEspecial(G, G.largo / 2), [G.ancho, G.he]];
      aguas = 0;
      for (let i = 1; i < pts.length; i++) aguas += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    }
    return { separacion: s, muro1: geo.he * s, muro3: (unaAgua ? geo.H : geo.he) * s, techo: aguas * s };
  }

  /** Resultantes horizontal (Fy) y vertical (Fz) de un patrón en un marco, en kN. Sirve para revisar. */
  function resultantes(mod, patron, im) {
    let Fy = 0, Fz = 0;
    for (const c of mod.cargas) {
      if (c.patron !== patron) continue;
      const b = mod.barras[c.barra - 1];
      if (b.marco !== im) continue;
      const I = mod.nudos[b.i - 1], J = mod.nudos[b.j - 1];
      const L = Math.hypot(J.y - I.y, J.z - I.z);
      const F = c.w * (c.b - c.a) * L;
      if (c.dir === 'Y') Fy += F; else Fz += F;
    }
    return { Fy, Fz };
  }

  V.marcos = { modelo, posiciones, resultantes, areasTributarias, perfilEspecial };
})(globalThis.Viento = globalThis.Viento || {});
