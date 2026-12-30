// Naves de claros múltiples, aleros y parapetos (etapa 6, bloque 1).
// MDOC CFE Diseño por Viento 2020:
//   inciso 4.3.5.3, Tablas 4.3.9 (techos a dos aguas) y 4.3.10 (dientes de sierra), Figuras 4.3.9 y 4.3.10;
//   inciso 4.3.5.1: aleros (Figura 4.3.2: abajo, el Cpe del muro; arriba, el del techo);
//   Tabla 4.3.7: factor Kr de reducción del KL por parapetos (techos con γ < 10°).
//
// Convenciones iguales a las de la nave de un claro (cerradas.js):
//   muros 1 y 3 son los largos (paralelos a las cumbreras), muros 2 y 4 las cabeceras;
//   θ = 0°: viento contra el muro 1; 90°: contra el muro 2; 180°: contra el muro 3; 270°: contra el muro 4.
//   Sección transversal en el plano (y, z): muro 1 en y = 0, muro 3 en y = n·s.
//   Dos aguas: cada claro sube del valle (he) a la cumbrera (H) y baja al siguiente valle.
//   Dientes de sierra: cada claro baja de H (lado del muro 1) a he; entre claros hay una cara vertical de he a H
//   que mira al muro 1 (Figura 4.3.10). El muro 1 mide H y el muro 3 mide he.
//
// Requiere: errores.js, validar.js, interpolar.js, datos/tablas-mdoc.js, velocidad.js, presion.js, cerradas.js.

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const val = V.validar;
  const { lineal } = V.interpolar;
  const T = () => V.datos;
  const C = () => V.cerradas;
  const r2 = (x) => Math.round(x * 100) / 100;

  // ───────────── Parapetos, Tabla 4.3.7 ─────────────

  /**
   * Kr por parapetos. h: altura de referencia; D: menor dimensión horizontal; hp: altura del parapeto sobre la cubierta.
   * Para h <= 25 m se usa hp/h (0.07, 0.10, 0.20 → 1.0, 0.8, 0.5); para h > 25 m, hp/D (0.02, 0.03, 0.05).
   * Fuera de la tabla: abajo vale 1.0 y arriba 0.5 (no se extrapola). Interpolación lineal (nota 2).
   */
  function factorKr(hp, h, D) {
    if (!hp) return { Kr: 1, relacion: 0, texto: 'sin parapeto' };
    val.positivo('altura del parapeto', hp);
    const porH = h <= 25;
    const rel = porH ? hp / h : hp / D;
    const xs = porH ? [0.07, 0.10, 0.20] : [0.02, 0.03, 0.05];
    const Kr = rel <= xs[0] ? 1 : rel >= xs[2] ? 0.5 : lineal(xs, [1.0, 0.8, 0.5], rel);
    return { Kr, relacion: rel, texto: porH ? `hp/h = ${rel.toFixed(3)} (h <= 25 m)` : `hp/D = ${rel.toFixed(3)} (h > 25 m)` };
  }

  /** Zonas de la Tabla 4.3.6 a las que se aplica Kr (texto del inciso 4.3.5.1, factor KL). */
  const ZONAS_KR = ['CBA1', 'CBA2', 'CBC1'];

  // ───────────── Aleros ─────────────

  /**
   * Presión neta sobre un alero (Figura 4.3.2): arriba actúa la presión del techo y abajo la del muro adyacente.
   * Positiva hacia abajo. No lleva presión interior (el alero está fuera de la construcción).
   * @param {number[]} cpeArriba Cpe del techo junto al alero (uno o dos casos)
   * @param {number} cpeAbajo    Cpe del muro bajo el alero
   * @param {number} qArriba     qz del techo (altura de referencia)
   * @param {number} qAbajo      qz del muro (en barlovento, a la altura del alero)
   */
  function aleroNeto(cpeArriba, cpeAbajo, qArriba, qAbajo, Kra = 1, KL = 1) {
    const peAbajo = cpeAbajo * Kra * qAbajo;
    return cpeArriba.map((c) => {
      const cl = KL > 1 && c < 0 ? Math.max(KL * c, T().tabla436.limiteKLCpe) : c;
      return cl * Kra * qArriba - peAbajo;
    });
  }

  /**
   * Aleros de la nave de un claro sobre los muros largos (1 y 3), por dirección.
   * @param {object} P resultado de V.cerradas.presionesEstructuraPrincipal
   * @param {number} vuelo longitud del alero en m (0 = sin aleros)
   */
  function alerosNave(P, vuelo) {
    if (!vuelo) return [];
    val.positivo('vuelo del alero', vuelo);
    const geo = P.geometria;
    const salida = [];
    for (const d of P.direcciones) {
      const filas = [];
      for (const muro of [1, 3]) {
        let cpeAbajo, qAbajo, papel;
        if (d.barlovento.muro === muro) {
          papel = 'barlovento';
          cpeAbajo = d.barlovento.Cpe;
          const zA = muro === 3 && geo.techo === '1 agua' ? geo.H : geo.he;
          qAbajo = V.velocidad && P.qEn ? P.qEn(zA) : d.barlovento.perfil[d.barlovento.perfil.length - 1].qz;
        } else if (d.sotavento.muro === muro) {
          papel = 'sotavento';
          cpeAbajo = d.sotavento.Cpe;
          qAbajo = P.qh;
        } else {
          papel = 'lateral';
          const lat = d.laterales.find((l) => l.muro === muro);
          cpeAbajo = lat.zonas[0].Cpe; // la zona más desfavorable, junto a la arista de barlovento
          qAbajo = P.qh;
        }
        // Techo junto a ese borde.
        let arriba;
        const t = d.techo;
        if (t.zonas.length) {
          if (d.theta === 0 || d.theta === 180) {
            const z = d.barlovento.muro === muro ? t.zonas[0] : t.zonas[t.zonas.length - 1];
            arriba = [z.caso1, z.caso2];
          } else arriba = [t.zonas[0].caso1, t.zonas[0].caso2];
        } else if (t.especial) {
          const c = t.cubiertas.find((x) => x.caras.includes(muro === 1 ? 'L1' : 'L3')) || t.cubiertas[0];
          const z = c.zonas ? c.zonas[0] : c;
          arriba = [z.caso1, z.caso2];
        } else {
          const cb = t.cubiertas.find((c) => /\(CB\)/.test(c.nombre));
          const cs = t.cubiertas.find((c) => /\(CS\)/.test(c.nombre));
          const c = d.barlovento.muro === muro ? (cb || cs) : (cs || cb);
          arriba = [c.caso1, c.caso2];
        }
        if (Math.abs(arriba[0] - arriba[1]) < 1e-12) arriba = [arriba[0]];
        filas.push({
          muro, papel, cpeArriba: arriba, cpeAbajo, qArriba: P.qh, qAbajo,
          principal: aleroNeto(arriba, cpeAbajo, P.qh, qAbajo),
          recubrimientos: aleroNeto(arriba, cpeAbajo, P.qh, qAbajo, T().Kra.recubrimientos),
          borde: aleroNeto(arriba, cpeAbajo, P.qh, qAbajo, T().Kra.recubrimientos, T().tabla436.CBA2.KL),
        });
      }
      salida.push({ theta: d.theta, vuelo, filas });
    }
    return salida;
  }

  // ───────────── Claros múltiples: geometría ─────────────

  const FORMAS = ['dos aguas', 'sierra'];

  function geometria(g) {
    const n = Math.round(val.positivo('número de claros', g.claros));
    if (n < 2) throw new EntradaInvalida('número de claros', 'deben ser 2 o más (con uno, usa la nave de un claro)');
    if (n > 30) throw new EntradaInvalida('número de claros', 'el máximo en la app es 30');
    const s = val.positivo('ancho de cada claro', g.claro);
    const largo = val.positivo('largo', g.largo);
    const he = val.positivo('he', g.he);
    const H = val.positivo('H', g.H);
    if (!FORMAS.includes(g.forma)) throw new EntradaInvalida('forma del techo', 'debe ser "dos aguas" o "sierra"');
    if (H <= he) throw new EntradaInvalida('H', `la cumbrera (${H} m) debe ser más alta que el alero (${he} m)`);
    const recorrido = g.forma === 'dos aguas' ? s / 2 : s;
    const gamma = (Math.atan((H - he) / recorrido) * 180) / Math.PI;
    if (gamma >= 60) throw new EntradaInvalida('H', `la inclinación (${gamma.toFixed(1)}°) debe ser menor de 60° (inciso 4.3.5.3)`);
    const ancho = n * s;
    const hp = g.hp ? val.noNegativo('altura del parapeto', g.hp) : 0;
    const vuelo = g.vuelo ? val.noNegativo('vuelo del alero', g.vuelo) : 0;
    return { n, claro: s, largo, ancho, he, H, forma: g.forma, gamma, href: V.velocidad.alturaReferencia(he, H), hp, vuelo };
  }

  /** Tramos de la sección transversal: muros largos, aguas y caras verticales, de y = 0 a y = n·s. */
  function seccion(geo) {
    const { n, claro: s, he, H, forma } = geo;
    const t = [];
    if (forma === 'dos aguas') {
      t.push({ tipo: 'muro', muro: 1, y0: 0, z0: 0, y1: 0, z1: he });
      for (let k = 0; k < n; k++) {
        t.push({ tipo: 'agua', claro: k, lado: 'sube', y0: k * s, z0: he, y1: k * s + s / 2, z1: H });
        t.push({ tipo: 'agua', claro: k, lado: 'baja', y0: k * s + s / 2, z0: H, y1: (k + 1) * s, z1: he });
      }
      t.push({ tipo: 'muro', muro: 3, y0: n * s, z0: 0, y1: n * s, z1: he });
    } else {
      t.push({ tipo: 'muro', muro: 1, y0: 0, z0: 0, y1: 0, z1: H });
      for (let k = 0; k < n; k++) {
        t.push({ tipo: 'agua', claro: k, y0: k * s, z0: H, y1: (k + 1) * s, z1: he });
        if (k < n - 1) t.push({ tipo: 'vertical', claro: k + 1, y0: (k + 1) * s, z0: he, y1: (k + 1) * s, z1: H });
      }
      t.push({ tipo: 'muro', muro: 3, y0: n * s, z0: 0, y1: n * s, z1: he });
    }
    return t.map((x, i) => ({ ...x, i, longitud: Math.hypot(x.y1 - x.y0, x.z1 - x.z0) }));
  }

  // ───────────── Claros múltiples: coeficientes por superficie ─────────────

  /** Envolvente de las zonas de la Tabla 4.3.4(b) entre las distancias a y b desde el borde de barlovento. */
  function envolvente434b(zonas, a, b) {
    const en = zonas.filter((z) => z.hasta > a + 1e-9 && z.desde < b - 1e-9);
    return [Math.min(...en.map((z) => z.caso1)), Math.max(...en.map((z) => z.caso2))];
  }

  /**
   * Letra de la Figura 4.3.9 (dos aguas) para la superficie que ocupa el lugar `orden` contando desde barlovento
   * (0 = primera agua). Devuelve 'c', 'g' o 'm'.
   */
  function letraDosAguas(orden) {
    return orden === 0 ? 'c' : orden <= 2 ? 'g' : 'm';
  }

  /** Cpe [caso1, caso2] de los tramos de la sección para viento normal a las cumbreras (θ = 0° o 180°). */
  function coeficientesNormal(geo, tramos, theta) {
    const tab = T().tabla439;
    const hd = geo.href / geo.claro;
    const bd = geo.largo / geo.claro;
    const ancho = geo.ancho;
    const zonasB = C().zonasTecho434b(geo.href, ancho, ancho);
    const res = [];
    if (geo.forma === 'dos aguas') {
      // Las aguas se cuentan desde barlovento; a 180° la figura se invierte (nota de la Figura 4.3.9).
      const aguas = tramos.filter((t) => t.tipo === 'agua');
      const orden = (t) => {
        const i = aguas.indexOf(t);
        return theta === 0 ? i : aguas.length - 1 - i;
      };
      for (const t of tramos) {
        if (t.tipo === 'muro') {
          const barl = (t.muro === 1) === (theta === 0);
          res.push({ ...t, letra: barl ? 'a' : 's', cpe: [barl ? tab.a : tab.s], fuente: 'Tabla 4.3.9' });
          continue;
        }
        const o = orden(t);
        const letra = letraDosAguas(o);
        let cpe, fuente;
        if (letra === 'm') {
          cpe = geo.gamma < 10 ? tab.mMenor10.slice() : tab.mMayor10.slice();
          fuente = `Tabla 4.3.9, γ ${geo.gamma < 10 ? '< 10°' : '>= 10°'}`;
        } else if (geo.gamma >= 10) {
          if (letra === 'c') {
            const c = C().cpeCubiertaBarlovento(geo.gamma, hd);
            cpe = [c.caso1, c.caso2];
            fuente = `Tabla 4.3.4(a) con h/d = ${hd.toFixed(3)} (d = un claro)`;
          } else {
            cpe = [C().cpeCubiertaSotavento(geo.gamma, hd, bd)];
            fuente = `Tabla 4.3.4(c) con h/d = ${hd.toFixed(3)}, b/d = ${bd.toFixed(2)}`;
          }
        } else {
          // γ < 10°: la Tabla 4.3.4 da el techo como plano (Tabla 4.3.4(b)); se toma la envolvente sobre el tramo.
          const a = o * geo.claro / 2, b = (o + 1) * geo.claro / 2;
          cpe = envolvente434b(zonasB, a, b);
          fuente = `Tabla 4.3.4(b), envolvente de ${r2(a)} a ${r2(b)} m desde el borde de barlovento`;
        }
        if (cpe.length === 2 && Math.abs(cpe[0] - cpe[1]) < 1e-12) cpe = [cpe[0]];
        res.push({ ...t, letra, cpe, fuente });
      }
      return res;
    }
    // Dientes de sierra, Tabla 4.3.10: las letras quedan en su lugar; la fila de 180° ya considera el viento contrario.
    const fila = T().tabla4310[theta === 0 ? 'a0' : 'a180'];
    const n = geo.n;
    for (const t of tramos) {
      let letra;
      if (t.tipo === 'muro') letra = t.muro === 1 ? 'a' : 's';
      else if (t.tipo === 'agua') letra = t.claro === 0 ? 'c' : t.claro === n - 1 ? 'y' : t.claro === 1 ? 'j' : 'n';
      else letra = t.claro === n - 1 ? 'x' : t.claro === 1 ? 'g' : 'm';
      let cpe = fila[letra].slice();
      if (cpe.length === 2 && Math.abs(cpe[0] - cpe[1]) < 1e-12) cpe = [cpe[0]];
      res.push({ ...t, letra, cpe, fuente: `Tabla 4.3.10, ${theta}°` });
    }
    return res;
  }

  // ───────────── Claros múltiples: cálculo completo ─────────────

  const NOMBRES = {
    a: 'a', c: 'c', g: 'g', m: 'm', s: 's', j: 'j', n: 'n', x: 'x', y: 'y',
  };

  function nombreTramo(t) {
    if (t.tipo === 'muro') return `Muro ${t.muro}`;
    if (t.tipo === 'vertical') return `Cara vertical entre los claros ${t.claro} y ${t.claro + 1}`;
    if (t.lado) return `Claro ${t.claro + 1}, agua que ${t.lado === 'sube' ? 'sube desde el muro 1' : 'baja hacia el muro 3'}`;
    return `Claro ${t.claro + 1}, cubierta`;
  }

  /**
   * Presiones de la estructura principal de una nave de claros múltiples, en las 4 direcciones.
   * @param {object} g      {claros, claro, largo, he, H, forma: 'dos aguas'|'sierra', hp?, vuelo?}
   * @param {object} viento {VR, FT, G, categoria}
   * @param {object} perm   permeabilidad como en V.cerradas.coeficientesCpi, o {tipo:'techo'} (abertura dominante
   *                        en el techo: Cpi = +0.8 y −0.8, inciso 4.3.5.3)
   * @param {number} separacion separación de marcos (m), para las áreas tributarias de KA
   */
  function calcular(g, viento, perm, separacion) {
    const geo = geometria(g);
    const sep = separacion ? V.marcos.posiciones(geo.largo, val.positivo('separación de marcos', separacion))[1]?.x || geo.largo : geo.largo;
    const qEn = (z) => {
      const Frz = V.velocidad.factorExposicion(z, viento.categoria);
      const VD = V.velocidad.velocidadDiseno({ VR: viento.VR, Frz, FT: viento.FT });
      return V.presion.presionDinamica(viento.G, VD);
    };
    const qh = qEn(geo.href);
    const tramos = seccion(geo);
    const KAde = (area) => C().factorKA(area);
    const geoCpi = { largo: geo.largo, ancho: geo.ancho, href: geo.href };
    const direcciones = [];

    for (const theta of [0, 90, 180, 270]) {
      const dir = C().DIRECCIONES[theta];
      const normal = dir.normal;
      const d = normal ? geo.ancho : geo.largo;
      const b = normal ? geo.largo : geo.ancho;
      let cpeSot;
      let sup = [];
      if (normal) {
        sup = coeficientesNormal(geo, tramos, theta);
        cpeSot = sup.find((t) => t.tipo === 'muro' && t.muro === dir.sotavento).cpe[0];
      } else {
        cpeSot = C().cpeSotavento({ normal: false, gamma: geo.gamma, db: d / b });
      }
      // Presión interior.
      let Cpi, fuenteCpi;
      if (perm.tipo === 'techo') {
        Cpi = [0.8, -0.8];
        fuenteCpi = 'Inciso 4.3.5.3: abertura dominante en el techo, Cpi = +0.8 o −0.8';
      } else {
        const r = C().coeficientesCpi(perm, dir, theta, geoCpi, cpeSot);
        Cpi = r.cpi;
        fuenteCpi = r.fuente;
      }
      const pi = Cpi.map((c) => c * qh);
      const netas = (pe) => pi.map((p) => pe - p);

      // Superficies: cada una con zonas a lo largo de la nave (desde la arista de barlovento) y, si es el muro de
      // barlovento, con perfil de qz en la altura.
      const superficies = [];
      const unaZona = (cpe) => [{ desde: 0, hasta: Infinity, cpe }];
      if (normal) {
        for (const t of sup) {
          const esBarl = t.tipo === 'muro' && t.muro === dir.barlovento;
          const esMuro = t.tipo === 'muro';
          // Caras verticales de los dientes de sierra: el KA de las aguas (son parte del techo, como en el Sistema Viento).
          const aguaRef = tramos.find((x) => x.tipo === 'agua');
          const KA = esMuro ? 1 : KAde((t.tipo === 'vertical' ? aguaRef.longitud : t.longitud) * sep);
          const zTope = t.z1;
          const perfil = esBarl ? (zTope > 10 ? [10, zTope] : [zTope]).map((z) => ({ z, qz: qEn(z) })) : null;
          superficies.push({ ...t, nombre: nombreTramo(t), KA, zonas: unaZona(t.cpe), perfil });
        }
        // Cabeceras (muros 2 y 4): laterales, Tabla 4.3.3, a lo ancho.
        for (const muro of dir.laterales) {
          const KA = KAde(geo.he * sep);
          const zonas = C().zonasLateral(geo.href, d).map((z) => ({ desde: z.desde, hasta: z.hasta, cpe: [z.Cpe] }));
          superficies.push({ tipo: 'cabecera', muro, nombre: `Muro ${muro} (lateral)`, letra: '', KA, zonas, fuente: 'Tabla 4.3.3' });
        }
      } else {
        // Viento paralelo a las cumbreras: techo con la Tabla 4.3.4(b) más −0.05(n − 1) de 0 a 1h, n <= 4.
        const extra = -0.05 * (Math.min(geo.n, 4) - 1);
        const zonasT = C().zonasTecho434b(geo.href, d, d);
        const zonasTecho = [];
        for (const z of zonasT) {
          const corte = geo.href;
          const partes = z.desde < corte && z.hasta > corte ? [[z.desde, corte], [corte, z.hasta]] : [[z.desde, z.hasta]];
          for (const [a, bb] of partes) {
            const add = a < corte - 1e-9 ? extra : 0;
            zonasTecho.push({ desde: a, hasta: bb, cpe: [z.caso1 + add, z.caso2 + add] });
          }
        }
        for (const t of tramos) {
          if (t.tipo === 'muro') {
            // Muros largos: laterales (Tabla 4.3.3) a lo largo de la nave.
            const KA = KAde(t.z1 * sep);
            const zonas = C().zonasLateral(geo.href, d).map((z) => ({ desde: z.desde, hasta: z.hasta, cpe: [z.Cpe] }));
            superficies.push({ ...t, nombre: `${nombreTramo(t)} (lateral)`, letra: '', KA, zonas, fuente: 'Tabla 4.3.3' });
          } else {
            const KA = KAde((t.tipo === 'vertical' ? tramos.find((x) => x.tipo === 'agua').longitud : t.longitud) * sep);
            superficies.push({ ...t, nombre: nombreTramo(t), letra: '', KA, zonas: zonasTecho.map((z) => ({ ...z, cpe: z.cpe.slice() })),
              fuente: `Tabla 4.3.4(b) más ${extra.toFixed(2)} de 0 a 1h (inciso 4.3.5.3, n = ${geo.n})` });
          }
        }
        const zB = geo.H > 10 ? [10, geo.H] : [geo.H];
        superficies.push({ tipo: 'cabecera', muro: dir.barlovento, nombre: `Muro ${dir.barlovento} (barlovento)`, letra: '', KA: 1,
          zonas: unaZona([T().tabla432.barlovento]), perfil: zB.map((z) => ({ z, qz: qEn(z) })), fuente: 'Tabla 4.3.2' });
        superficies.push({ tipo: 'cabecera', muro: dir.sotavento, nombre: `Muro ${dir.sotavento} (sotavento)`, letra: '', KA: 1,
          zonas: unaZona([cpeSot]), fuente: `Tabla 4.3.2, d/b = ${(d / b).toFixed(2)}` });
      }
      // Número de casos del techo en esta dirección y presiones.
      const casos = superficies.some((s) => s.zonas.some((z) => z.cpe.length > 1)) ? 2 : 1;
      for (const s of superficies) {
        for (const z of s.zonas) {
          const c = (k) => z.cpe[Math.min(k, z.cpe.length - 1)];
          z.pe = Array.from({ length: casos }, (_, k) => c(k) * s.KA * qh);
          z.pz = z.pe.map((pe) => netas(pe));
        }
        if (s.perfil) {
          for (const p of s.perfil) {
            p.pe = s.zonas[0].cpe[0] * p.qz;
            p.pz = netas(p.pe);
          }
        }
      }
      direcciones.push({ theta, d, b, Cpi, pi, fuenteCpi, casos, superficies });
    }
    const Kr = factorKr(geo.hp, geo.href, Math.min(geo.largo, geo.ancho));
    const aleros = geo.vuelo ? alerosMultiples(geo, direcciones, qh, qEn) : [];
    const avisos = C().limitacionesEstatico({ tipo: 'multiples', H: geo.H, D: Math.min(geo.largo, geo.ancho), gamma: geo.gamma, FT: viento.FT });
    return { geometria: geo, qh, separacion: sep, tramos, direcciones, Kr, aleros, qEn, avisos };
  }

  /** Aleros sobre los muros 1 y 3 de la nave de claros múltiples (arriba: la primera o la última agua). */
  function alerosMultiples(geo, direcciones, qh, qEn) {
    return direcciones.map((d) => {
      const filas = [1, 3].map((muro) => {
        const pared = d.superficies.find((s) => s.tipo === 'muro' && s.muro === muro);
        const techo = d.superficies.filter((s) => s.tipo === 'agua');
        const junto = muro === 1 ? techo[0] : techo[techo.length - 1];
        const cpeAbajo = pared.zonas[0].cpe[0];
        const qAbajo = pared.perfil ? qEn(pared.z1) : qh;
        let arriba = junto.zonas[0].cpe.slice();
        if (arriba.length === 2 && Math.abs(arriba[0] - arriba[1]) < 1e-12) arriba = [arriba[0]];
        const papel = d.theta === 0 ? (muro === 1 ? 'barlovento' : 'sotavento') : d.theta === 180 ? (muro === 3 ? 'barlovento' : 'sotavento') : 'lateral';
        return {
          muro, papel, cpeArriba: arriba, cpeAbajo, qArriba: qh, qAbajo,
          principal: aleroNeto(arriba, cpeAbajo, qh, qAbajo),
          recubrimientos: aleroNeto(arriba, cpeAbajo, qh, qAbajo, T().Kra.recubrimientos),
          borde: aleroNeto(arriba, cpeAbajo, qh, qAbajo, T().Kra.recubrimientos, T().tabla436.CBA2.KL),
        };
      });
      return { theta: d.theta, vuelo: geo.vuelo, filas };
    });
  }

  // ───────────── Recubrimientos y elementos secundarios ─────────────

  /**
   * Filas para recubrimientos (Kra = 1.5) y elementos secundarios (Kra = 1), con KA = 1 y los KL de la Tabla 4.3.6.
   * En el techo, los KL se determinan como si fuera plano y horizontal (inciso 4.3.5.3): CBC1, CBA2 y CBA1 en el
   * borde de barlovento, con Kr si hay parapeto. Misma forma que V.cerradas.presionesElementos.
   */
  function elementos(res) {
    const geo = res.geometria;
    const qh = res.qh;
    const D = Math.min(geo.largo, geo.ancho);
    const hD = geo.href / D;
    const Kr = res.Kr.Kr;
    const grupos = [
      { clave: 'secundarios', titulo: 'Elementos secundarios (largueros y soportes)', Kra: T().Kra.estructura },
      { clave: 'recubrimientos', titulo: 'Recubrimientos y anclajes', Kra: T().Kra.recubrimientos },
    ];
    const t436 = T().tabla436;
    const fila = ({ ref = null, a0, donde, Cpe, qz, z = null }) => {
      const t = ref ? t436[ref] : null;
      const kr = ref && ZONAS_KR.includes(ref) && t.KL > 1 ? Kr : 1;
      return {
        ref, KL: t ? t.KL * kr : 1, Kr: kr, areaMax: t ? t.area * a0 * a0 : null,
        franja: t && typeof t.franja === 'number' ? t.franja * a0 : null,
        donde: donde + (kr < 1 ? ` (KL × Kr = ${t.KL} × ${kr.toFixed(2)})` : ''),
        Cpe: Array.isArray(Cpe) ? Cpe : [Cpe], qz, z, desde: null, hasta: null,
      };
    };
    const direcciones = res.direcciones.map((dp) => {
      const dir = C().DIRECCIONES[dp.theta];
      const a0 = Math.min(0.2 * dp.b, 0.2 * dp.d, geo.href);
      const supOut = [];
      const barlS = dp.superficies.find((s) => s.muro === dir.barlovento && s.perfil);
      const filasB = [];
      for (const p of barlS.perfil) {
        const zTxt = `z = ${r2(p.z)} m`;
        filasB.push(fila({ ref: 'MBA1', a0, donde: `cualquier parte del muro, ${zTxt}`, Cpe: barlS.zonas[0].cpe[0], qz: p.qz, z: p.z }));
        filasB.push(fila({ a0, donde: `elementos con área mayor, ${zTxt}`, Cpe: barlS.zonas[0].cpe[0], qz: p.qz, z: p.z }));
      }
      supOut.push({ tipo: 'barlovento', muros: [dir.barlovento], filas: filasB });
      const sotS = dp.superficies.find((s) => (s.tipo === 'muro' || s.tipo === 'cabecera') && s.muro === dir.sotavento);
      supOut.push({ tipo: 'sotavento', muros: [dir.sotavento], filas: [fila({ a0, donde: 'todo el muro', Cpe: sotS.zonas[0].cpe[0], qz: qh })] });
      const latS = dp.superficies.find((s) => s.muro === dir.laterales[0]);
      const lat = [];
      const cpe0 = latS.zonas[0].cpe[0];
      const [rA, rB] = hD <= 1 ? ['MLA2', 'MLA1'] : ['MLA5', 'MLA4'];
      lat.push(fila({ ref: rA, a0, donde: 'franja junto a la arista de barlovento', Cpe: cpe0, qz: qh }));
      lat.push(fila({ ref: rB, a0, donde: 'franja junto a la arista de barlovento', Cpe: cpe0, qz: qh }));
      for (const z of latS.zonas) {
        if (hD > 1) lat.push({ ...fila({ ref: 'MLA3', a0, donde: `a más de a0 de la arista, de ${r2(z.desde)} a ${Number.isFinite(z.hasta) ? r2(z.hasta) : 'el final'} m`, Cpe: z.cpe[0], qz: qh }), desde: z.desde, hasta: z.hasta });
        lat.push({ ...fila({ a0, donde: `de ${r2(z.desde)} a ${Number.isFinite(z.hasta) ? r2(z.hasta) : 'el final'} m`, Cpe: z.cpe[0], qz: qh }), desde: z.desde, hasta: z.hasta });
      }
      supOut.push({ tipo: 'lateral', muros: dir.laterales.slice(), filas: lat });
      // Techo (como plano y horizontal para los KL).
      const techo = [];
      // Techo plano y horizontal: Tabla 4.3.4(b) a lo largo de d más −0.05(n − 1) de 0 a 1h, en todas las
      // direcciones (lado conservador; es como lo calcula el Sistema Viento).
      const extra = -0.05 * (Math.min(geo.n, 4) - 1);
      const plano = [];
      for (const z of C().zonasTecho434b(geo.href, dp.d, dp.d)) {
        const partes = z.desde < geo.href && z.hasta > geo.href ? [[z.desde, geo.href], [geo.href, z.hasta]] : [[z.desde, z.hasta]];
        for (const [a, bb] of partes) {
          const add = a < geo.href - 1e-9 ? extra : 0;
          plano.push({ desde: a, hasta: bb, cpe: [z.caso1 + add, z.caso2 + add] });
        }
      }
      // Viento normal a las cumbreras (0° y 180°): el inciso 4.3.5.3 da los Cpe del techo con las Tablas 4.3.9 y 4.3.10;
      // solo las zonas de KL se trazan como techo plano. Se toma la envolvente: las filas de techo plano (como el
      // Sistema Viento) y, además, una fila por cada agua o cara con su Cpe de la Tabla 4.3.9 o 4.3.10.
      const normal = dp.theta === 0 || dp.theta === 180;
      const tramosTecho = normal ? dp.superficies.filter((s) => s.letra && s.tipo !== 'muro' && s.tipo !== 'cabecera' && s.zonas) : [];
      for (const ref of ['CBC1', 'CBA2', 'CBA1']) {
        techo.push(fila({ ref, a0, donde: ref === 'CBC1' ? 'esquinas de barlovento del techo' : 'franja junto al borde de barlovento del techo', Cpe: plano[0].cpe, qz: qh }));
      }
      // Las mismas franjas con el Cpe de la primera agua (Tabla 4.3.9 o 4.3.10), si es más desfavorable que el de techo plano.
      if (tramosTecho.length) {
        // Agua de barlovento: la junto al muro 1 con viento a 0° y la junto al muro 3 con viento a 180°.
        const tb = dp.theta === 0 ? tramosTecho[0] : tramosTecho[tramosTecho.length - 1];
        const c = tb.zonas[0].cpe, p0 = plano[0].cpe;
        if (Math.min(...c) < Math.min(...p0) - 1e-12 || Math.max(...c) > Math.max(...p0) + 1e-12) {
          for (const ref of ['CBC1', 'CBA2', 'CBA1']) {
            techo.push({ ...fila({ ref, a0, donde: `${ref === 'CBC1' ? 'esquinas de barlovento del techo' : 'franja junto al borde de barlovento del techo'}, con el Cpe de la zona ${tb.letra}`, Cpe: c, qz: qh }), tramo: tb.letra });
          }
        }
      }
      for (const z of plano) {
        techo.push({ ...fila({ a0, donde: `de ${r2(z.desde)} a ${Number.isFinite(z.hasta) ? r2(z.hasta) : 'el final'} m (como techo plano)`, Cpe: z.cpe, qz: qh }), desde: z.desde, hasta: z.hasta });
      }
      // Una fila por grupo de aguas o caras consecutivas con la misma zona y el mismo Cpe.
      const fuenteT = geo.forma === 'sierra' ? 'Tabla 4.3.10' : 'Tabla 4.3.9';
      const gruposT = [];
      for (const s of tramosTecho) {
        const ult = gruposT[gruposT.length - 1];
        const mismo = ult && ult.letra === s.letra && ult.cpe.length === s.zonas[0].cpe.length && ult.cpe.every((v, i) => Math.abs(v - s.zonas[0].cpe[i]) < 1e-12);
        if (mismo) ult.nombres.push(s.nombre); else gruposT.push({ letra: s.letra, cpe: s.zonas[0].cpe, nombres: [s.nombre] });
      }
      for (const gT of gruposT) {
        const minus = (t) => t.charAt(0).toLowerCase() + t.slice(1);
        const txt = gT.nombres.length === 1 ? minus(gT.nombres[0]) : `${minus(gT.nombres[0])} a ${minus(gT.nombres[gT.nombres.length - 1])} (${gT.nombres.length} aguas o caras)`;
        techo.push({ ...fila({ a0, donde: `${txt}, zona ${gT.letra} (${fuenteT})`, Cpe: gT.cpe, qz: qh }), tramo: gT.letra });
      }
      const fuenteTecho = normal
        ? `Envolvente: Tabla 4.3.4(b) como techo plano, más ${extra.toFixed(2)} de 0 a 1h, y Cpe de cada agua con la ${geo.forma === 'sierra' ? 'Tabla 4.3.10' : 'Tabla 4.3.9'} (inciso 4.3.5.3); KL con el techo como plano`
        : `Tabla 4.3.4(b) como techo plano, más ${extra.toFixed(2)} de 0 a 1h (inciso 4.3.5.3)`;
      supOut.push({ tipo: 'techo', muros: [], fuente: fuenteTecho, filas: techo });
      const pi = {};
      for (const gr of grupos) pi[gr.clave] = dp.Cpi.map((c) => c * gr.Kra * qh);
      return { theta: dp.theta, d: dp.d, b: dp.b, a0, Cpi: dp.Cpi, fuenteCpi: dp.fuenteCpi, pi, superficies: supOut };
    });
    return { geometria: geo, qh, D, hD, grupos, direcciones, Kr: res.Kr };
  }

  /** pe y pz de una fila de `elementos` (el KL de la fila ya trae Kr). */
  function presionesFila(f, Kra, pi) {
    const pe = f.Cpe.map((c) => {
      let cl = c;
      if (f.ref) {
        const t = T().tabla436[f.ref];
        const aplica = t.presion === 'empuje' ? c > 0 : c < 0;
        if (aplica) cl = Math.max(f.KL * c, T().tabla436.limiteKLCpe);
      }
      return cl * Kra * f.qz;
    });
    return { pe, pz: pe.map((p) => pi.map((x) => p - x)) };
  }

  // ───────────── Marcos para SAP2000 ─────────────

  /** Promedio de pz sobre [a, b] (distancias desde la arista de barlovento a lo largo de la nave). */
  function promedio(zonas, a, b, caso, k) {
    const v = (z) => z.pz[Math.min(caso, z.pz.length - 1)][k];
    if (b - a < 1e-9) return v(zonas.find((z) => a >= z.desde - 1e-9 && a <= z.hasta + 1e-9) || zonas[zonas.length - 1]);
    let s = 0;
    for (const z of zonas) {
      const lo = Math.max(a, z.desde), hi = Math.min(b, z.hasta);
      if (hi > lo) s += (hi - lo) * v(z);
    }
    return s / (b - a);
  }

  /**
   * Marcos transversales con columnas en los muros y en cada valle (o cada cara vertical) y las cargas de viento de
   * la estructura principal por ancho tributario. Misma forma que V.marcos.modelo, para V.sap2000.s2k.
   */
  function modelo(res, op) {
    const geo = res.geometria;
    const separacion = val.positivo('separación de marcos', op.separacion);
    if (separacion > geo.largo) throw new EntradaInvalida('separación de marcos', `no puede ser mayor que el largo (${geo.largo} m)`);
    const apoyos = op.apoyos === 'articulados' ? 'articulados' : 'empotrados';
    const marcos = V.marcos.posiciones(geo.largo, separacion);
    const nudos = [], barras = [];
    const clave = (y, z) => `${r2(y * 1000)}|${r2(z * 1000)}`;
    const nudo = (x, y, z, mapa) => {
      const k = clave(y, z);
      if (mapa.has(k)) return mapa.get(k);
      const n = { id: nudos.length + 1, x, y, z };
      nudos.push(n);
      mapa.set(k, n);
      return n;
    };
    const barra = (i, j, tipo, marco, tramo) => { const b = { id: barras.length + 1, i: i.id, j: j.id, tipo, marco, tramo }; barras.push(b); return b; };
    marcos.forEach((m, im) => {
      const mapa = new Map();
      m.barras = [];
      m.nudosBase = [];
      for (const t of res.tramos) {
        const I = nudo(m.x, t.y0, t.z0, mapa), J = nudo(m.x, t.y1, t.z1, mapa);
        m.barras.push(barra(I, J, t.tipo === 'agua' ? 'trabe' : 'columna', im, t.i).id);
        if (t.tipo === 'muro') m.nudosBase.push(I.id);
      }
      // Columnas interiores: en cada valle (dos aguas) o bajo cada cara vertical (sierra), del piso a he.
      for (let k = 1; k < geo.n; k++) {
        const y = k * geo.claro;
        const B = nudo(m.x, y, 0, mapa), A = nudo(m.x, y, geo.he, mapa);
        m.barras.push(barra(B, A, 'columna', im, null).id);
        m.nudosBase.push(B.id);
      }
    });

    const patrones = [], cargas = [];
    for (const d of res.direcciones) {
      for (let caso = 0; caso < d.casos; caso++) {
        for (let k = 0; k < d.Cpi.length; k++) {
          const nombre = `W${d.theta}` + (d.casos > 1 ? `_T${caso + 1}` : '') + (d.Cpi.length > 1 ? `_I${k + 1}` : '');
          patrones.push({ nombre, theta: d.theta, caso: caso + 1, cpi: d.Cpi[k],
            descripcion: `Viento a ${d.theta} grados` + (d.casos > 1 ? `, techo caso ${caso + 1}` : '') + `, Cpi = ${d.Cpi[k].toFixed(2)}` });
          for (const m of marcos) {
            const [a, b] = d.theta === 270 ? [geo.largo - m.hasta, geo.largo - m.desde] : [m.desde, m.hasta];
            for (const idb of m.barras) {
              const br = barras[idb - 1];
              if (br.tramo === null) continue;
              const t = res.tramos[br.tramo];
              const s = d.superficies.find((x) => x.i === t.i);
              const I = nudos[br.i - 1], J = nudos[br.j - 1];
              const L = Math.hypot(J.y - I.y, J.z - I.z);
              if (t.tipo !== 'agua') {
                // Muro o cara vertical: carga horizontal; empuje hacia el interior = +y en el muro 1 y en las caras
                // verticales (miran al muro 1), −y en el muro 3.
                const sentido = t.tipo === 'muro' && t.muro === 3 ? -1 : 1;
                const z0b = Math.min(I.z, J.z);
                const cortes = [0];
                if (s.perfil) for (const p of s.perfil) if (p.z - z0b > 1e-9 && p.z - z0b < L - 1e-9) cortes.push(p.z - z0b);
                cortes.push(L);
                for (let q = 0; q < cortes.length - 1; q++) {
                  let p;
                  if (s.perfil) {
                    const zm = z0b + (cortes[q] + cortes[q + 1]) / 2;
                    const pp = s.perfil.find((x) => zm <= x.z + 1e-9) || s.perfil[s.perfil.length - 1];
                    p = pp.pz[k];
                  } else p = promedio(s.zonas, a, b, caso, k);
                  const w = (sentido * p * m.trib) / 1000;
                  if (Math.abs(w) > 1e-12) cargas.push({ barra: br.id, patron: nombre, dir: 'Y', a: cortes[q] / L, b: cortes[q + 1] / L, w });
                }
              } else {
                const ty = (J.y - I.y) / L, tz = (J.z - I.z) / L;
                let ny = tz, nz = -ty;
                if (nz > 0) { ny = -ny; nz = -nz; }
                const p = promedio(s.zonas, a, b, caso, k);
                const w = (p * m.trib) / 1000;
                if (Math.abs(w * ny) > 1e-12) cargas.push({ barra: br.id, patron: nombre, dir: 'Y', a: 0, b: 1, w: w * ny });
                if (Math.abs(w * nz) > 1e-12) cargas.push({ barra: br.id, patron: nombre, dir: 'Z', a: 0, b: 1, w: w * nz });
              }
            }
          }
        }
      }
    }
    return {
      geometria: geo, separacion: marcos.length > 1 ? marcos[1].x : geo.largo, apoyos, marcos, nudos, barras, patrones, cargas,
      notas: [
        'Cargas de viento de la estructura principal (inciso 4.3.5.3) sobre columnas, trabes y caras verticales de los marcos transversales, por ancho tributario.',
        'Las columnas interiores van del piso al valle (o a la base de la cara vertical); en los dientes de sierra la cara vertical se modela como columna que continúa hasta H.',
        'Los muros de cabecera (2 y 4) no se cargan en este modelo; las cargas no incluyen factores de carga.',
      ],
    };
  }

  V.multiples = {
    factorKr, ZONAS_KR, aleroNeto, alerosNave, geometria, seccion, coeficientesNormal, calcular, elementos, presionesFila, modelo, nombreTramo,
  };
})(globalThis.Viento = globalThis.Viento || {});
