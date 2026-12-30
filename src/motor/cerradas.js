// Presiones de diseño de construcciones con planta rectangular cerrada, techo a una o dos aguas.
// MDOC CFE Diseño por Viento 2020, inciso 4.3.5.1: estructura principal, elementos secundarios,
// recubrimientos y anclajes.
//
//   pe = Cpe · KA · KL · Kra · qz    (ec. 4.3.5)   estructura principal: KL = 1, Kra = 1
//   pi = Cpi · Kra · qz              (ec. 4.3.6)   qz a la altura de referencia h
//   pz = pe − pi                     (ec. 4.3.3.a) positivo = empuje, negativo = succión
//
// Convención de muros (igual que el Sistema Viento):
//   muros 1 y 3 son los largos (paralelos a la cumbrera); muros 2 y 4 son las cabeceras.
//   En techo a una agua, el muro 1 es el alero bajo (he) y el muro 3 el alto (H).
//   θ = 0°: viento contra el muro 1;  90°: contra el muro 2;  180°: contra el muro 3;  270°: contra el muro 4.
// Se calculan las 4 direcciones: con una abertura, el viento contrario cambia la presión interior.
//
// Requiere: errores.js, validar.js, interpolar.js, datos/tablas-mdoc.js, velocidad.js, presion.js

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const val = V.validar;
  const { lineal, bilineal } = V.interpolar;
  const T = () => V.datos;

  // ───────────── Coeficientes (tablas) ─────────────

  /** KA, Tabla 4.3.5. */
  function factorKA(area) {
    val.positivo('área tributaria', area);
    return lineal(T().tabla435.area, T().tabla435.KA, area);
  }

  /** Cpe del muro de sotavento, Tabla 4.3.2. */
  function cpeSotavento({ normal, gamma, db }) {
    const t = T().tabla432;
    if (!normal) return lineal(t.sotaventoParalelo.db, t.sotaventoParalelo.cpe, db);
    if (gamma < 10) return lineal(t.sotaventoMenor10.db, t.sotaventoMenor10.cpe, db);
    const c25 = lineal(t.sotaventoMayor25.db, t.sotaventoMayor25.cpe, db);
    if (gamma >= 25) return c25;
    if (gamma <= 20) return lineal(t.sotaventoPendiente.gamma, t.sotaventoPendiente.cpe, gamma);
    return lineal([20, 25], [-0.4, c25], gamma); // nota 2: interpolación entre 20° y 25°
  }

  /** Zonas de muro lateral, Tabla 4.3.3: [{desde, hasta, Cpe}] en m, a partir de la arista de barlovento. */
  function zonasLateral(h, longitud) {
    const { limites, cpe } = T().tabla433;
    const cortes = [0, ...limites.map((k) => k * h), Infinity];
    const zonas = [];
    for (let i = 0; i < cpe.length; i++) {
      const desde = cortes[i];
      if (desde >= longitud) break;
      zonas.push({ desde, hasta: Math.min(cortes[i + 1], longitud), Cpe: cpe[i] });
    }
    return zonas;
  }

  /** Cpe del muro lateral en un punto a la distancia x de la arista de barlovento. */
  function cpeLateralEn(h, x) {
    const { limites, cpe } = T().tabla433;
    const i = limites.findIndex((k) => x < k * h);
    return cpe[i === -1 ? cpe.length - 1 : i];
  }

  /** Zonas de techo, Tabla 4.3.4(b): [{desde, hasta, caso1, caso2}], interpolando en h/d entre 0.5 y 1.0. */
  function zonasTecho434b(h, d, longitud) {
    const t = T().tabla434b;
    const hd = h / d;
    const cortes = [0, ...t.limites.map((k) => k * h), Infinity];
    const zonas = [];
    for (let i = 0; i < t.menor05.caso1.length; i++) {
      const desde = cortes[i];
      if (desde >= longitud) break;
      zonas.push({
        desde,
        hasta: Math.min(cortes[i + 1], longitud),
        caso1: lineal([0.5, 1.0], [t.menor05.caso1[i], t.mayor1.caso1[i]], hd),
        caso2: lineal([0.5, 1.0], [t.menor05.caso2[i], t.mayor1.caso2[i]], hd),
      });
    }
    return zonas;
  }

  /** Cubierta de barlovento, Tabla 4.3.4(a), γ >= 10°: {caso1, caso2}. */
  function cpeCubiertaBarlovento(gamma, hd) {
    const t = T().tabla434a;
    const g45 = { caso1: 0, caso2: 0.8 * Math.sin((45 * Math.PI) / 180) };
    if (gamma >= 45) return { caso1: 0, caso2: 0.8 * Math.sin((gamma * Math.PI) / 180) };
    if (gamma > 35) {
      const c35 = { caso1: bilineal(t.hd, t.gamma, t.caso1, hd, 35), caso2: bilineal(t.hd, t.gamma, t.caso2, hd, 35) };
      return {
        caso1: lineal([35, 45], [c35.caso1, g45.caso1], gamma),
        caso2: lineal([35, 45], [c35.caso2, g45.caso2], gamma),
      };
    }
    return { caso1: bilineal(t.hd, t.gamma, t.caso1, hd, gamma), caso2: bilineal(t.hd, t.gamma, t.caso2, hd, gamma) };
  }

  /** Cubierta de sotavento, Tabla 4.3.4(c), γ >= 10°. */
  function cpeCubiertaSotavento(gamma, hd, bd) {
    const t = T().tabla434c;
    const c25 = bd <= 3 ? -0.6 : bd >= 8 ? -0.9 : -0.06 * (7 + bd);
    if (gamma >= 25) return c25;
    const c20 = bilineal(t.hd, t.gamma, t.cpe, hd, 20);
    if (gamma > 20) return lineal([20, 25], [c20, c25], gamma);
    return bilineal(t.hd, t.gamma, t.cpe, hd, gamma);
  }

  // ───────────── Geometría ─────────────

  /** Techos de la app: 1 y 2 aguas (inciso 4.3.5.1), 4 aguas (Figura 4.3.2, Tablas 4.3.2 y 4.3.4(c)), techo horizontal con
   *  extremos inclinados (inciso 4.3.5.2) y con cuatro extremos inclinados (como el Sistema Viento). */
  const TECHOS = ['1 agua', '2 aguas', '4 aguas', 'extremos', '4 extremos'];
  const NOMBRE_TECHO = { '1 agua': 'una agua', '2 aguas': 'dos aguas', '4 aguas': 'cuatro aguas',
    'extremos': 'techo horizontal con extremos inclinados', '4 extremos': 'techo horizontal con cuatro extremos inclinados' };
  const rad = (gr) => (gr * Math.PI) / 180, gra = (r) => (r * 180) / Math.PI;

  /**
   * Revisa la geometría y calcula la inclinación γ del techo, en grados.
   * 4 aguas: γ sale de H, he y el ancho; γ' (inclinación de las cabeceras) es dato: gammaT.
   * extremos: B y S son las longitudes inclinadas de los extremos de los muros 1 y 3 (como el Sistema Viento):
   *   sen γ = (H - he) / B.  4 extremos: γ y γ' son datos (faldones de los muros largos y de las cabeceras).
   */
  function geometria(g) {
    const largo = val.positivo('largo', g.largo);
    const ancho = val.positivo('ancho', g.ancho);
    const he = val.positivo('he', g.he);
    const H = val.positivo('H', g.H);
    if (H < he) throw new EntradaInvalida('H', `la cumbrera (${H} m) no puede ser más baja que el alero (${he} m)`);
    if (!TECHOS.includes(g.techo)) throw new EntradaInvalida('techo', `debe ser uno de: ${TECHOS.join(', ')}`);
    const geo = { largo, ancho, he, H, techo: g.techo, href: V.velocidad.alturaReferencia(he, H) };
    const dz = H - he;
    if (g.techo === '1 agua' || g.techo === '2 aguas') {
      const recorrido = g.techo === '2 aguas' ? ancho / 2 : ancho;
      geo.gamma = gra(Math.atan(dz / recorrido));
      return geo;
    }
    if (dz <= 0) throw new EntradaInvalida('H', 'en este techo la altura máxima H debe ser mayor que la del alero he');
    if (g.techo === '4 aguas') {
      geo.gamma = gra(Math.atan(dz / (ancho / 2)));
      const gT = val.positivo("inclinación de las cabeceras γ'", g.gammaT);
      if (gT >= 90) throw new EntradaInvalida("inclinación de las cabeceras γ'", 'debe ser menor de 90°');
      geo.gammaT = gT;
      geo.cT = dz / Math.tan(rad(gT));
      if (2 * geo.cT > largo + 1e-9) throw new EntradaInvalida("inclinación de las cabeceras γ'", `con ${gT}° las cabeceras miden ${(geo.cT).toFixed(2)} m cada una y no caben en el largo de ${largo} m`);
      geo.yB = ancho / 2;
    } else if (g.techo === 'extremos') {
      const B = val.positivo('longitud inclinada B', g.B);
      const S = val.positivo('longitud inclinada S', g.S);
      if (dz > B + 1e-9 || dz > S + 1e-9) throw new EntradaInvalida('longitud inclinada B o S', `debe ser mayor que la altura del techo H - he = ${dz.toFixed(2)} m`);
      geo.B = B; geo.S = S;
      geo.gamma = gra(Math.asin(Math.min(1, dz / B)));
      geo.gammaS = gra(Math.asin(Math.min(1, dz / S)));
      geo.Bh = Math.sqrt(Math.max(0, B * B - dz * dz));
      geo.Sh = Math.sqrt(Math.max(0, S * S - dz * dz));
      if (geo.Bh + geo.Sh > ancho + 1e-9) throw new EntradaInvalida('longitud inclinada B o S', `los dos extremos (${(geo.Bh + geo.Sh).toFixed(2)} m en planta) no caben en el ancho de ${ancho} m`);
    } else {
      const ga = val.positivo('inclinación γ', g.gamma);
      const gT = val.positivo("inclinación de las cabeceras γ'", g.gammaT);
      if (ga >= 90 || gT >= 90) throw new EntradaInvalida('inclinación', 'debe ser menor de 90°');
      geo.gamma = ga; geo.gammaT = gT;
      geo.yB = dz / Math.tan(rad(ga));
      geo.cT = dz / Math.tan(rad(gT));
      if (2 * geo.yB > ancho + 1e-9) throw new EntradaInvalida('inclinación γ', `con ${ga}° los faldones miden ${geo.yB.toFixed(2)} m en planta y no caben en el ancho de ${ancho} m`);
      if (2 * geo.cT > largo + 1e-9) throw new EntradaInvalida("inclinación de las cabeceras γ'", `con ${gT}° las cabeceras miden ${geo.cT.toFixed(2)} m en planta y no caben en el largo de ${largo} m`);
    }
    return geo;
  }

  const ESPECIAL = (geo) => geo.techo === '4 aguas' || geo.techo === 'extremos' || geo.techo === '4 extremos';

  /** Caras del techo especial (puntos [x, y, z]), con su clave: L1 y L3 (faldones de los muros 1 y 3), E2 y E4 (cabeceras), C (parte horizontal). */
  function carasTecho(geo) {
    const { largo: L, ancho: W, he, H } = geo;
    if (geo.techo === 'extremos') {
      return [
        { cara: 'L1', poli: [[0, 0, he], [L, 0, he], [L, geo.Bh, H], [0, geo.Bh, H]] },
        { cara: 'C', poli: [[0, geo.Bh, H], [L, geo.Bh, H], [L, W - geo.Sh, H], [0, W - geo.Sh, H]] },
        { cara: 'L3', poli: [[0, W - geo.Sh, H], [L, W - geo.Sh, H], [L, W, he], [0, W, he]] },
      ].filter((c) => area3(c.poli) > 1e-9);
    }
    const c = geo.cT, y = geo.yB;
    return [
      { cara: 'L1', poli: [[0, 0, he], [L, 0, he], [L - c, y, H], [c, y, H]] },
      { cara: 'L3', poli: [[0, W, he], [c, W - y, H], [L - c, W - y, H], [L, W, he]] },
      { cara: 'E2', poli: [[0, 0, he], [c, y, H], [c, W - y, H], [0, W, he]] },
      { cara: 'E4', poli: [[L, 0, he], [L, W, he], [L - c, W - y, H], [L - c, y, H]] },
      { cara: 'C', poli: [[c, y, H], [L - c, y, H], [L - c, W - y, H], [c, W - y, H]] },
    ].map((f) => ({ ...f, poli: sinRepetidos(f.poli) })).filter((f) => f.poli.length >= 3 && area3(f.poli) > 1e-9);
  }
  function sinRepetidos(p) {
    return p.filter((q, i) => { const r = p[(i + 1) % p.length]; return Math.hypot(q[0] - r[0], q[1] - r[1], q[2] - r[2]) > 1e-9; });
  }
  function area3(p) {
    let ax = 0, ay = 0, az = 0;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      ax += a[1] * b[2] - a[2] * b[1]; ay += a[2] * b[0] - a[0] * b[2]; az += a[0] * b[1] - a[1] * b[0];
    }
    return Math.hypot(ax, ay, az) / 2;
  }

  /** Cara del techo especial sobre el punto (x, y) de la planta. */
  function caraEn(geo, x, y) {
    const { largo: L, ancho: W } = geo;
    if (geo.techo === 'extremos') return y < geo.Bh - 1e-9 ? 'L1' : y > W - geo.Sh + 1e-9 ? 'L3' : 'C';
    const tg = Math.tan(rad(geo.gamma)), tt = Math.tan(rad(geo.gammaT)), dz = geo.H - geo.he;
    const alt = [['L1', y * tg], ['L3', (W - y) * tg], ['E2', x * tt], ['E4', (L - x) * tt], ['C', dz]];
    alt.sort((a, b) => a[1] - b[1]);
    return alt[0][0];
  }

  /** Altura del techo especial en el punto (x, y) de la planta. */
  function alturaTechoEn(geo, x, y) {
    const { largo: L, ancho: W, he, H } = geo;
    if (geo.techo === 'extremos') {
      if (y < geo.Bh) return he + (H - he) * (y / geo.Bh);
      if (y > W - geo.Sh) return he + (H - he) * ((W - y) / geo.Sh);
      return H;
    }
    const tg = Math.tan(rad(geo.gamma)), tt = Math.tan(rad(geo.gammaT));
    return he + Math.min(H - he, y * tg, (W - y) * tg, x * tt, (L - x) * tt);
  }

  /** Muro de cabecera (en x = 0 o x = largo) del techo especial. */
  function cabeceraEspecial(geo, x) {
    const { ancho: W, he, H } = geo;
    if (geo.techo === 'extremos') return sinRepetidos([[x, 0, 0], [x, W, 0], [x, W, he], [x, W - geo.Sh, H], [x, geo.Bh, H], [x, 0, he]]);
    return [[x, 0, 0], [x, W, 0], [x, W, he], [x, 0, he]];
  }

  /**
   * Techo especial para una dirección. Cara que da al viento: θ = 0° L1, 180° L3, 90° E2, 270° E4; la opuesta es de
   * sotavento y las otras dos son transversales (CT); la parte horizontal C lleva los valores de sotavento (inciso 4.3.5.2).
   * Con la inclinación de barlovento menor de 10° (o extremos inclinados con viento paralelo a la cumbrera) todo el techo
   * se trata con las zonas de la Tabla 4.3.4(b), a lo largo del viento.
   */
  const BARL = { 0: 'L1', 180: 'L3', 90: 'E2', 270: 'E4' };
  const OPUESTA = { L1: 'L3', L3: 'L1', E2: 'E4', E4: 'E2' };
  function anguloCara(geo, cara) {
    if (geo.techo === 'extremos') return cara === 'L3' ? geo.gammaS : geo.gamma;
    return cara === 'E2' || cara === 'E4' ? geo.gammaT : geo.gamma;
  }
  function techoEspecial(geo, theta, d, b, KA, conCasos, qh) {
    const normal = theta === 0 || theta === 180;
    const presentes = new Set(carasTecho(geo).map((c) => c.cara));
    const cb = BARL[theta];
    const gw = geo.techo === 'extremos' && !normal ? 0 : anguloCara(geo, cb);
    const hd = geo.href / d, bd = b / d;
    const techo = { tipo: '', KA, zonas: [], cubiertas: [], especial: true, gammaBarlovento: gw };
    if (gw < 10) {
      techo.tipo = geo.techo === 'extremos' && !normal
        ? 'Tabla 4.3.4(b): con viento paralelo a la cumbrera las zonas B, C y S son cubiertas transversales (inciso 4.3.5.2)'
        : `Tabla 4.3.4(b), inclinación de barlovento menor de 10° (${gw.toFixed(1)}°)`;
      techo.zonas = zonasTecho434b(geo.href, d, d).map((zn) => conCasos(zn, KA));
      return techo;
    }
    techo.tipo = 'Tablas 4.3.4(a) y 4.3.4(c) por cara' + (geo.techo === 'extremos' ? ' (inciso 4.3.5.2)' : '');
    const caras = [...presentes];
    const sot = OPUESTA[cb];
    const trans = caras.filter((c) => c !== cb && c !== sot && c !== 'C');
    const a = cpeCubiertaBarlovento(gw, hd);
    if (presentes.has(cb)) techo.cubiertas.push(conCasos({ nombre: 'Cubierta de barlovento (CB)', clave: 'CB', caras: [cb], fuente: 'Tabla 4.3.4(a)', angulo: gw, caso1: a.caso1, caso2: a.caso2 }, KA));
    const csCaras = [sot, 'C'].filter((c) => presentes.has(c));
    if (csCaras.length) {
      const c = cpeCubiertaSotavento(gw, hd, bd); // mismo γ que la de barlovento (inciso 4.3.5.2)
      techo.cubiertas.push(conCasos({ nombre: presentes.has('C') ? 'Cubierta de sotavento y parte horizontal (CS)' : 'Cubierta de sotavento (CS)', clave: 'CS', caras: csCaras, fuente: 'Tabla 4.3.4(c)', angulo: gw, caso1: c, caso2: c }, KA));
    }
    if (trans.length) {
      const gt = anguloCara(geo, trans[0]);
      if (gt >= 10) {
        const c = cpeCubiertaSotavento(gt, hd, bd);
        techo.cubiertas.push(conCasos({ nombre: 'Cubiertas transversales (CT)', clave: 'CT', caras: trans, fuente: 'Tabla 4.3.4(c)', angulo: gt, caso1: c, caso2: c }, KA));
      } else {
        const zonas = zonasTecho434b(geo.href, d, d).map((zn) => conCasos(zn, KA));
        techo.cubiertas.push({ nombre: 'Cubiertas transversales (CT)', clave: 'CT', caras: trans, fuente: 'Tabla 4.3.4(b)', angulo: gt, zonas, caso1: zonas[0].caso1, caso2: zonas[0].caso2, pe: zonas[0].pe, pz: zonas[0].pz });
      }
    }
    void qh;
    return techo;
  }

  /** Presión neta del techo especial en la cara dada, a la distancia s del borde de barlovento. */
  function presionTechoEspecial(t, cara, s, caso, k) {
    const valor = (x) => x.pz[caso][k];
    const enZ = (zonas) => { for (const z of zonas) if (s <= z.hasta + 1e-9) return valor(z); return valor(zonas[zonas.length - 1]); };
    if (t.zonas.length) return enZ(t.zonas);
    const c = t.cubiertas.find((x) => x.caras.includes(cara)) || t.cubiertas[t.cubiertas.length - 1];
    return c.zonas ? enZ(c.zonas) : valor(c);
  }

  /** Qué muro hace qué papel en cada dirección. */
  const DIRECCIONES = {
    0: { barlovento: 1, sotavento: 3, laterales: [2, 4], normal: true },
    90: { barlovento: 2, sotavento: 4, laterales: [1, 3], normal: false },
    180: { barlovento: 3, sotavento: 1, laterales: [2, 4], normal: true },
    270: { barlovento: 4, sotavento: 2, laterales: [1, 3], normal: false },
  };

  /** Altura máxima del muro de barlovento (donde la presión es mayor). */
  function alturaMuro(geo, muro) {
    if (muro === 2 || muro === 4) return geo.techo === '4 aguas' || geo.techo === '4 extremos' ? geo.he : geo.H; // cabecera: hasta la cumbrera
    if (geo.techo === '1 agua' && muro === 3) return geo.H; // muro alto de techo a una agua
    return geo.he;
  }

  // ───────────── Presión interior ─────────────

  /**
   * Coeficientes Cpi para una dirección. Tabla 4.3.8(a) o 4.3.8(b).
   * @param {object} perm  {tipo:'sellada'|'todosPermeables'}, {tipo:'muros', permeables:[1..4]}
   *   o {tipo:'abertura', muro, relacion, distancia}
   *   distancia: posición del centroide de la abertura a lo largo del muro, en m, medida desde la arista
   *   con el muro 2 (muros 1 y 3) o con el muro 1 (muros 2 y 4).
   */
  function coeficientesCpi(perm, dir, theta, geo, cpeSot) {
    if (perm.tipo === 'sellada' || perm.tipo === 'todosPermeables') {
      return { cpi: T().tabla438a[perm.tipo].cpi.slice(), fuente: `Tabla 4.3.8(a): ${T().tabla438a[perm.tipo].texto}` };
    }
    if (perm.tipo === 'muros') {
      const lista = [...new Set(perm.permeables || [])];
      if (lista.some((m) => ![1, 2, 3, 4].includes(m))) throw new EntradaInvalida('muros permeables', 'deben ser 1, 2, 3 o 4');
      if (lista.length === 0) throw new EntradaInvalida('muros permeables', 'marca al menos un muro permeable, o elige "sellada"');
      const t = T().tabla438a;
      if (lista.length === 4) return { cpi: t.todosPermeables.cpi.slice(), fuente: `Tabla 4.3.8(a): ${t.todosPermeables.texto}` };
      const barlPerm = lista.includes(dir.barlovento);
      const clave = lista.length === 1
        ? (barlPerm ? 'unoBarloventoPermeable' : 'unoBarloventoImpermeable')
        : (barlPerm ? 'variosBarloventoPermeable' : 'variosBarloventoImpermeable');
      const cpi = t[clave].cpi.map((v) => (v === 'Cpe' ? T().tabla432.barlovento : v));
      return { cpi, fuente: `Tabla 4.3.8(a): ${t[clave].texto}; muros permeables: ${lista.sort().join(', ')}` };
    }
    if (perm.tipo !== 'abertura') throw new EntradaInvalida('permeabilidad', `tipo desconocido: ${perm.tipo}`);
    const muro = perm.muro;
    if (![1, 2, 3, 4].includes(muro)) throw new EntradaInvalida('muro con abertura', 'debe ser 1, 2, 3 o 4');
    const r = String(perm.relacion);
    if (!T().tabla438b.relaciones.includes(r)) {
      throw new EntradaInvalida('relación de aberturas', `debe ser una columna de la Tabla 4.3.8(b): ${T().tabla438b.relaciones.join(', ')}`);
    }
    let papel, cpeSup;
    if (muro === dir.barlovento) {
      papel = 'barlovento';
      cpeSup = T().tabla432.barlovento;
    } else if (muro === dir.sotavento) {
      papel = 'sotavento';
      cpeSup = cpeSot;
    } else {
      papel = 'lateral';
      const longitud = muro === 1 || muro === 3 ? geo.largo : geo.ancho;
      const dist = val.noNegativo('distancia del centroide', perm.distancia);
      if (dist > longitud) throw new EntradaInvalida('distancia del centroide', `no puede pasar del largo del muro (${longitud} m)`);
      // La distancia se capturó desde la arista con el muro 2 (o 1); en 270° (o 180°) la arista de barlovento es la opuesta.
      const desdeBarlovento = theta === 270 || theta === 180 ? longitud - dist : dist;
      cpeSup = cpeLateralEn(geo.href, desdeBarlovento);
    }
    const fila = T().tabla438b[papel === 'barlovento' ? 'barlovento' : 'otra'][r];
    const cpi = fila.map((v) => (typeof v === 'number' ? v : v.k * cpeSup));
    return {
      cpi,
      fuente: `Tabla 4.3.8(b): abertura dominante en el muro ${muro} (${papel} en ${theta}°), relación ${r === '6' ? '>= 6' : r}` +
        (fila.some((v) => typeof v !== 'number') ? `, Cpe de la superficie = ${cpeSup}` : ''),
    };
  }

  // ───────────── Cálculo completo ─────────────

  /**
   * Presiones de diseño de la estructura principal en las 4 direcciones.
   * @param {object} g    geometría: {largo, ancho, he, H, techo: '1 agua'|'2 aguas'}
   * @param {object} viento {VR, FT, G, categoria}: datos para calcular qz a cualquier altura
   * @param {object} areas  áreas tributarias de la estructura principal, m²: {muro1, muro2, muro3, muro4, techo}
   * @param {object} perm   permeabilidad (ver coeficientesCpi)
   */
  function presionesEstructuraPrincipal(g, viento, areas, perm) {
    const geo = geometria(g);
    const qEn = (z) => {
      const Frz = V.velocidad.factorExposicion(z, viento.categoria);
      const VD = V.velocidad.velocidadDiseno({ VR: viento.VR, Frz, FT: viento.FT });
      return V.presion.presionDinamica(viento.G, VD);
    };
    const qh = qEn(geo.href);
    const KAde = (muro) => factorKA(areas[`muro${muro}`]);
    const resultados = [];

    for (const theta of [0, 90, 180, 270]) {
      const dir = DIRECCIONES[theta];
      const d = dir.normal ? geo.ancho : geo.largo; // dimensión paralela al viento
      const b = dir.normal ? geo.largo : geo.ancho; // dimensión normal al viento
      // Techos a 4 aguas (y 4 extremos): fila de la Tabla 4.3.2 con la inclinación de la cara de barlovento en ambas direcciones.
      const cuatro = geo.techo === '4 aguas' || geo.techo === '4 extremos';
      const cpeSot = cuatro
        ? cpeSotavento({ normal: true, gamma: anguloCara(geo, BARL[theta]), db: d / b })
        : cpeSotavento({ normal: dir.normal, gamma: geo.gamma, db: d / b });
      const { cpi, fuente: fuenteCpi } = coeficientesCpi(perm, dir, theta, geo, cpeSot);
      const pi = cpi.map((c) => c * qh);
      const netas = (pe) => pi.map((p) => pe - p);

      // Muro de barlovento: qz varía con la altura z (inciso 4.3.5.1.1). Se reporta en z = 10 m y en lo alto del muro.
      const zTope = alturaMuro(geo, dir.barlovento);
      const alturas = zTope > 10 ? [10, zTope] : [zTope];
      const barlovento = {
        muro: dir.barlovento,
        Cpe: T().tabla432.barlovento,
        KA: 1,
        perfil: alturas.map((z) => {
          const q = qEn(z);
          const pe = T().tabla432.barlovento * q;
          return { z, qz: q, pe, pz: netas(pe), nota: z === 10 && zTope > 10 ? 'qz constante de 0 a 10 m' : '' };
        }),
      };

      const sotavento = { muro: dir.sotavento, Cpe: cpeSot, KA: 1, qz: qh, pe: cpeSot * qh, pz: netas(cpeSot * qh) };

      const laterales = dir.laterales.map((muro) => {
        const KA = KAde(muro);
        return {
          muro,
          KA,
          area: areas[`muro${muro}`],
          zonas: zonasLateral(geo.href, d).map((zn) => ({ ...zn, pe: zn.Cpe * KA * qh, pz: netas(zn.Cpe * KA * qh) })),
        };
      });

      // Techo.
      const techo = { tipo: '', KA: null, zonas: [], cubiertas: [] };
      const conCasos = (zn, KA) => ({
        ...zn,
        pe: [zn.caso1 * KA * qh, zn.caso2 * KA * qh],
        pz: [netas(zn.caso1 * KA * qh), netas(zn.caso2 * KA * qh)],
      });
      if (ESPECIAL(geo)) {
        Object.assign(techo, techoEspecial(geo, theta, d, b, factorKA(areas.techo), conCasos, qh));
      } else if (!dir.normal) {
        const KA = factorKA(areas.techo);
        techo.tipo = 'Tabla 4.3.4(b), viento paralelo a la cumbrera';
        techo.KA = KA;
        techo.zonas = zonasTecho434b(geo.href, d, d).map((zn) => conCasos(zn, KA));
      } else if (geo.gamma < 10) {
        const KA = factorKA(geo.techo === '2 aguas' ? areas.techo / 2 : areas.techo);
        techo.tipo = 'Tabla 4.3.4(b), inclinación menor de 10°';
        techo.KA = KA;
        techo.zonas = zonasTecho434b(geo.href, d, d).map((zn) => conCasos(zn, KA));
      } else {
        const hd = geo.href / d;
        const bd = b / d;
        const unaAgua = geo.techo === '1 agua';
        const KA = factorKA(unaAgua ? areas.techo : areas.techo / 2);
        techo.KA = KA;
        techo.tipo = 'Tablas 4.3.4(a) y 4.3.4(c), inclinación de 10° o más';
        const cb = () => {
          const c = cpeCubiertaBarlovento(geo.gamma, hd);
          return conCasos({ nombre: 'Cubierta de barlovento (CB)', fuente: 'Tabla 4.3.4(a)', caso1: c.caso1, caso2: c.caso2 }, KA);
        };
        const cs = () => {
          const c = cpeCubiertaSotavento(geo.gamma, hd, bd);
          return conCasos({ nombre: 'Cubierta de sotavento (CS)', fuente: 'Tabla 4.3.4(c)', caso1: c, caso2: c }, KA);
        };
        // Una agua: con viento por el alero bajo (0°) la cubierta es de barlovento; por el alto (180°), de sotavento.
        if (!unaAgua) techo.cubiertas = [cb(), cs()];
        else techo.cubiertas = theta === 0 ? [cb()] : [cs()];
      }

      resultados.push({ theta, d, b, Cpi: cpi, pi, fuenteCpi, barlovento, sotavento, laterales, techo });
    }

    const avisos = limitacionesEstatico({ tipo: 'cerrada', H: geo.H, D: Math.min(geo.largo, geo.ancho), gamma: Math.max(geo.gamma || 0, geo.gammaT || 0), FT: viento.FT });
    return { geometria: geo, qh, direcciones: resultados, avisos };
  }



  // ───────────── Limitaciones del análisis estático (inciso 4.3.1) ─────────────

  /**
   * Avisos del inciso 4.3.1. El análisis estático es para estructuras Tipo 1: λ = H/D <= 5, periodo de 1 s o menos y
   * altura menor que 200 m. El periodo no hace falta calcularlo si se cumplen todas las condiciones a) a e).
   * @param {{tipo:'cerrada'|'multiples'|'aislado'|'toldo', H:number, D:number, gamma:number, FT?:number, claro?:number}} e
   * @returns {string[]}
   */
  function limitacionesEstatico({ tipo, H, D, gamma, FT = 1, claro = null }) {
    const avisos = [];
    const lambda = H / D;
    const f = (x, n = 2) => (Math.round(x * 10 ** n) / 10 ** n).toString();
    if (H >= 200) avisos.push(`La altura de ${f(H)} m no es menor que 200 m: el análisis estático no aplica (inciso 4.3.1 c).`);
    if (lambda > 5) {
      avisos.push(`λ = H/D = ${f(lambda)} pasa de 5: la estructura no es Tipo 1 y el análisis estático no aplica (inciso 4.3.1 a); se requiere el análisis dinámico (inciso 4.4).`);
      return avisos;
    }
    const falla = [];
    if (H > 15) falla.push(`la altura H = ${f(H)} m pasa de 15 m`);
    if (FT > 1) falla.push(`el sitio está expuesto (FT = ${f(FT, 3)})`);
    const lmax = tipo === 'aislado' || tipo === 'toldo' ? 1 : 4;
    if (lambda >= lmax) falla.push(`λ = H/D = ${f(lambda)} no es menor que ${lmax}`);
    if (tipo === 'toldo' && claro !== null && claro > 5) falla.push(`el vuelo de ${f(claro)} m pasa de 5 m`);
    const gmax = tipo === 'toldo' ? 5 : tipo === 'multiples' ? 60 : 20;
    const fuera = tipo === 'multiples' ? gamma >= gmax : gamma > gmax + 1e-9;
    if (fuera) falla.push(`la pendiente de ${f(gamma, 1)}° ${tipo === 'multiples' ? 'no es menor que' : 'pasa de'} ${gmax}°`);
    if (falla.length) {
      avisos.push(`Inciso 4.3.1: ${falla.join('; ')}. Para usar el análisis estático, verifica que el periodo fundamental de la estructura sea de 1 s o menos (y λ <= 5); si pasa de 1 s, se requiere el análisis dinámico (inciso 4.4).`);
    }
    return avisos;
  }

  // ───────────── Elementos secundarios, recubrimientos y anclajes ─────────────

  /** KL·Cpe con el KL de la zona: solo amplifica la presión del signo que indica la Tabla 4.3.6; límite −3.0. */
  function cpeLocal(Cpe, ref, KL = null) {
    if (!ref) return Cpe;
    const t = T().tabla436[ref];
    const aplica = t.presion === 'empuje' ? Cpe > 0 : Cpe < 0;
    if (!aplica) return Cpe;
    return Math.max((KL ?? t.KL) * Cpe, T().tabla436.limiteKLCpe);
  }

  /** Fila de la tabla de elementos: una zona de afectación local (ref de Tabla 4.3.6) o el resto de la superficie. */
  function fila({ ref = null, a0, donde, Cpe, qz, z = null, desde = null, hasta = null, extra = '' }) {
    const t = ref ? T().tabla436[ref] : null;
    return {
      ref,
      KL: t ? t.KL : 1,
      areaMax: t ? t.area * a0 * a0 : null,
      franja: t && typeof t.franja === 'number' ? t.franja * a0 : null,
      donde: donde + extra,
      Cpe: Array.isArray(Cpe) ? Cpe : [Cpe],
      qz,
      z,
      desde,
      hasta,
    };
  }

  /**
   * Presiones de diseño para elementos secundarios (largueros, Kra = 1) y para recubrimientos y anclajes (Kra = 1.5),
   * inciso 4.3.5.1.1 y Tabla 4.3.6. Con KA = 1 (el lado conservador: KA solo reduce para áreas de 10 m² o más).
   * Devuelve, por dirección, las filas de cada superficie con Cpe, KL y qz; las presiones las da `presionesFila`.
   */
  function presionesElementos(g, viento, perm) {
    const base = presionesEstructuraPrincipal(g, viento, { muro1: 1, muro2: 1, muro3: 1, muro4: 1, techo: 1 }, perm);
    const geo = base.geometria;
    const qh = base.qh;
    const D = Math.min(geo.largo, geo.ancho);
    const hD = geo.href / D;
    const t436 = T().tabla436;
    const grupos = [
      { clave: 'secundarios', titulo: 'Elementos secundarios (largueros y soportes)', Kra: T().Kra.estructura },
      { clave: 'recubrimientos', titulo: 'Recubrimientos y anclajes', Kra: T().Kra.recubrimientos },
    ];

    const direcciones = base.direcciones.map((dp) => {
      const theta = dp.theta;
      const dir = DIRECCIONES[theta];
      const a0 = Math.min(0.2 * dp.b, 0.2 * dp.d, geo.href);
      const sup = [];

      // Muro de barlovento: MBA1 (empuje) en cualquier parte del muro para áreas pequeñas.
      const barl = [];
      for (const p of dp.barlovento.perfil) {
        const zTxt = `z = ${Math.round(p.z * 100) / 100} m`;
        barl.push(fila({ ref: 'MBA1', a0, donde: `cualquier parte del muro, ${zTxt}`, Cpe: dp.barlovento.Cpe, qz: p.qz, z: p.z }));
        barl.push(fila({ a0, donde: `elementos con área mayor, ${zTxt}`, Cpe: dp.barlovento.Cpe, qz: p.qz, z: p.z }));
      }
      sup.push({ tipo: 'barlovento', muros: [dir.barlovento], filas: barl });

      sup.push({ tipo: 'sotavento', muros: [dir.sotavento], filas: [fila({ a0, donde: 'todo el muro', Cpe: dp.sotavento.Cpe, qz: qh })] });

      // Muros laterales: franjas junto a la arista de barlovento (Figura 4.3.4).
      const zonas = zonasLateral(geo.href, dp.d);
      const cpe0 = zonas[0].Cpe;
      const lat = [];
      if (hD <= 1) {
        lat.push(fila({ ref: 'MLA2', a0, donde: 'franja junto a la arista de barlovento', Cpe: cpe0, qz: qh }));
        lat.push(fila({ ref: 'MLA1', a0, donde: 'franja junto a la arista de barlovento', Cpe: cpe0, qz: qh }));
      } else {
        lat.push(fila({ ref: 'MLA5', a0, donde: 'franja junto a la arista de barlovento', Cpe: cpe0, qz: qh }));
        lat.push(fila({ ref: 'MLA4', a0, donde: 'franja junto a la arista de barlovento', Cpe: cpe0, qz: qh }));
      }
      for (const zn of zonas) {
        if (hD > 1) {
          lat.push(fila({ ref: 'MLA3', a0, donde: `a más de a0 de la arista, de ${fmtM(zn.desde)} a ${fmtM(zn.hasta)} m`, Cpe: zn.Cpe, qz: qh, desde: zn.desde, hasta: zn.hasta }));
        }
        lat.push(fila({ a0, donde: `de ${fmtM(zn.desde)} a ${fmtM(zn.hasta)} m`, Cpe: zn.Cpe, qz: qh, desde: zn.desde, hasta: zn.hasta }));
      }
      sup.push({ tipo: 'lateral', muros: dir.laterales.slice(), filas: lat });

      // Techo.
      const techo = [];
      const t = dp.techo;
      if (t.zonas.length) {
        // Viento paralelo a la cumbrera, o techo con γ < 10° (se trata como plano, nota 5): franjas en la arista de barlovento.
        const z0 = [t.zonas[0].caso1, t.zonas[0].caso2];
        if ((t.especial ? t.gammaBarlovento : geo.gamma) < 10) techo.push(fila({ ref: 'CBC1', a0, donde: 'esquinas de barlovento', Cpe: z0, qz: qh }));
        techo.push(fila({ ref: 'CBA2', a0, donde: 'franja junto al borde de barlovento', Cpe: z0, qz: qh }));
        techo.push(fila({ ref: 'CBA1', a0, donde: 'franja junto al borde de barlovento', Cpe: z0, qz: qh }));
        for (const zn of t.zonas) {
          techo.push(fila({ a0, donde: `de ${fmtM(zn.desde)} a ${fmtM(zn.hasta)} m`, Cpe: [zn.caso1, zn.caso2], qz: qh, desde: zn.desde, hasta: zn.hasta }));
        }
      } else {
        for (const c of t.cubiertas) {
          if (c.zonas) {
            for (const zn of c.zonas) techo.push(fila({ a0, donde: `${c.nombre.toLowerCase()}, de ${fmtM(zn.desde)} a ${fmtM(zn.hasta)} m (Tabla 4.3.4(b))`, Cpe: [zn.caso1, zn.caso2], qz: qh, desde: zn.desde, hasta: zn.hasta }));
            continue;
          }
          const esCB = c.fuente === 'Tabla 4.3.4(a)';
          const Cpe = c.caso1 === c.caso2 ? [c.caso1] : [c.caso1, c.caso2];
          // CB: franja en el alero de barlovento. CS: franja junto a la cumbrera (en una agua con viento a 180°, el alero alto).
          const borde = esCB ? 'franja junto al alero de barlovento' : geo.techo === '1 agua' ? 'franja junto al alero alto (borde de barlovento)' : c.clave === 'CT' ? 'franja junto a la arista superior' : 'franja junto a la cumbrera';
          const [r2, r1] = esCB ? ['CBA2', 'CBA1'] : ['CSA4', 'CSA3'];
          techo.push(fila({ ref: r2, a0, donde: borde, Cpe, qz: qh, extra: `, ${c.nombre.charAt(0).toLowerCase() + c.nombre.slice(1)}` }));
          techo.push(fila({ ref: r1, a0, donde: borde, Cpe, qz: qh, extra: `, ${c.nombre.charAt(0).toLowerCase() + c.nombre.slice(1)}` }));
          techo.push(fila({ a0, donde: `resto de la ${c.nombre.toLowerCase()}`, Cpe, qz: qh }));
        }
      }
      sup.push({ tipo: 'techo', muros: [], fuente: t.tipo, filas: techo });

      const pi = {};
      for (const gr of grupos) pi[gr.clave] = dp.Cpi.map((c) => c * gr.Kra * qh);
      return { theta, d: dp.d, b: dp.b, a0, Cpi: dp.Cpi, fuenteCpi: dp.fuenteCpi, pi, superficies: sup };
    });

    // Parapetos (Tabla 4.3.7): con γ < 10°, el KL de CBA1, CBA2 y CBC1 se multiplica por Kr (solo donde KL > 1).
    let Kr = { Kr: 1, relacion: 0, texto: 'sin parapeto' };
    if (g.hp && V.multiples) {
      Kr = V.multiples.factorKr(g.hp, geo.href, D);
      if (geo.gamma >= 10) Kr = { ...Kr, Kr: 1, texto: `${Kr.texto}; no aplica: γ = ${geo.gamma.toFixed(1)}° (solo techos con γ < 10°)` };
      if (Kr.Kr < 1) {
        for (const d of direcciones) {
          for (const su of d.superficies) {
            if (su.tipo !== 'techo') continue;
            for (const f of su.filas) {
              if (f.ref && V.multiples.ZONAS_KR.includes(f.ref) && f.KL > 1) {
                f.Kr = Kr.Kr;
                f.donde += ` (KL × Kr = ${f.KL} × ${Kr.Kr.toFixed(2)})`;
                f.KL = f.KL * Kr.Kr;
              }
            }
          }
        }
      }
    }
    return { geometria: geo, qh, D, hD, grupos, direcciones, tabla436: t436, Kr };
  }

  function fmtM(x) {
    return Number.isFinite(x) ? String(Math.round(x * 100) / 100) : 'el final';
  }

  /** pe = KL·Cpe·KA·Kra·qz (KA = 1) para cada Cpe de la fila, y pz = pe − pi para cada pi. */
  function presionesFila(f, Kra, pi) {
    const pe = f.Cpe.map((c) => cpeLocal(c, f.ref, f.KL) * Kra * f.qz);
    return { pe, pz: pe.map((p) => pi.map((x) => p - x)) };
  }

  V.cerradas = {
    factorKA,
    limitacionesEstatico,
    cpeSotavento,
    zonasLateral,
    cpeLateralEn,
    zonasTecho434b,
    cpeCubiertaBarlovento,
    cpeCubiertaSotavento,
    geometria,
    TECHOS,
    NOMBRE_TECHO,
    ESPECIAL,
    carasTecho,
    caraEn,
    alturaTechoEn,
    cabeceraEspecial,
    presionTechoEspecial,
    anguloCara,
    coeficientesCpi,
    presionesEstructuraPrincipal,
    presionesElementos,
    presionesFila,
    cpeLocal,
    DIRECCIONES,
  };
})(globalThis.Viento = globalThis.Viento || {});
