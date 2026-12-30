// Pantallas de techos aislados y toldos (etapa 6, bloque 2). Todo el cálculo lo hace Viento.aislados.

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const $ = (id) => document.getElementById(id);
  const fmt = (x, d = 2) => (Number.isFinite(x) ? x.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');
  const num = (id) => ($(id).value.trim() === '' ? NaN : Number($(id).value));
  let ultimo = null; // { res, modelo }

  const TEXTO_TIPO = { 'aislado': 'Techo aislado', 'toldo': 'Toldo o cubierta adyacente' };

  function nombreDir(d, res) {
    if (res.tipo === 'toldo') return d.theta === 0 ? '0° (normal al muro)' : `${d.theta}° (paralelo al muro)`;
    return d.theta === 90 ? '90° (paralelo a la cumbrera)' : `${d.theta}° (normal a la cumbrera)`;
  }

  // ───────────── Tablas ─────────────

  function tablaDireccion(d, res) {
    const caja = document.createElement('details');
    caja.open = d.theta === res.direcciones[0].theta;
    const s = document.createElement('summary');
    s.textContent = `Viento a ${nombreDir(d, res)} · qz = ${fmt(d.qz)} Pa`;
    const nota = document.createElement('p');
    nota.className = 'nota';
    nota.textContent = d.fuente + '.';
    const t = document.createElement('table');
    t.innerHTML = '<thead><tr><th>Parte</th><th>Caso</th><th>Cpn</th><th>pn (Pa)</th></tr></thead>';
    const tb = document.createElement('tbody');
    for (const f of V.aislados.filas({ direcciones: [d] })) {
      const tr = document.createElement('tr');
      for (const [v, c] of [[f.parte, ''], [String(f.caso), ''], [fmt(f.Cpn, 3), 'num'], [fmt(f.pn), `num ${f.pn >= 0 ? 'empuje' : 'succion'}`]]) {
        const td = document.createElement('td');
        td.textContent = v;
        if (c) td.className = c;
        tr.append(td);
      }
      tb.append(tr);
    }
    t.append(tb);
    const env = document.createElement('div');
    env.className = 'desplazable';
    env.append(t);
    caja.append(s, nota, env);
    return caja;
  }

  function extremos(res) {
    const f = V.aislados.filas(res);
    const maxE = f.reduce((a, x) => (x.pn > a.pn ? x : a), { pn: -Infinity });
    const maxS = f.reduce((a, x) => (x.pn < a.pn ? x : a), { pn: Infinity });
    return { maxE, maxS };
  }

  /** Filas de la Tabla 4.3.15: pn extremas por KL (las de la dirección y parte más desfavorables). */
  function filasKL(res) {
    const { maxE, maxS } = extremos(res);
    return res.KL.filas.map((k) => ({ ...k, empuje: Math.max(0, maxE.pn) * k.KL, succion: Math.min(0, maxS.pn) * k.KL }));
  }

  // ───────────── Dibujo ─────────────

  function dibujar(lienzo, res, op) {
    const W = lienzo.width;
    const geo = res.geometria;
    const d = res.direcciones.find((x) => x.theta === op.theta) || res.direcciones[0];
    const esToldo = res.tipo === 'toldo';
    // Perfil a dibujar (en el plano del viento): ancho L y alturas en los extremos y a la mitad.
    let L, z0, zm, z1, edificio = null;
    if (esToldo) {
      L = d.theta === 0 ? geo.Lc : geo.ancho;
      z0 = zm = z1 = geo.hc;
      if (d.theta === 0) edificio = geo.hEdificio;
    } else if (d.theta === 90) {
      L = geo.b; z0 = zm = z1 = geo.href;
    } else {
      L = geo.d;
      const zEn = (y) => (geo.forma === '1 agua' ? geo.H - (geo.H - geo.he) * (y / geo.d)
        : geo.forma === '2 aguas' ? geo.H - (geo.H - geo.he) * Math.abs(y - geo.d / 2) / (geo.d / 2)
          : geo.he + (geo.H - geo.he) * Math.abs(y - geo.d / 2) / (geo.d / 2));
      [z0, zm, z1] = [zEn(0), zEn(geo.d / 2), zEn(geo.d)];
      if (d.theta === 180) [z0, z1] = [z1, z0];
    }
    const Hmax = Math.max(z0, zm, z1, edificio || 0);
    const anchoTotal = L + (edificio ? L * 0.6 : 0);
    const margen = 90, arriba = 130, abajo = 50;
    let esc = (W - 2 * margen) / anchoTotal;
    const Hc = Math.max(300, Math.min(520, Math.round(Hmax * esc + arriba + abajo)));
    esc = Math.min(esc, (Hc - arriba - abajo) / Hmax);
    if (lienzo.height !== Hc) lienzo.height = Hc;
    const ctx = lienzo.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, Hc);
    const x0 = margen + (W - 2 * margen - anchoTotal * esc) / 2;
    const X = (y) => x0 + y * esc, Y = (z) => Hc - abajo - z * esc;
    ctx.strokeStyle = '#9aa3b2';
    ctx.beginPath(); ctx.moveTo(X(0) - 30, Y(0)); ctx.lineTo(X(anchoTotal) + 30, Y(0)); ctx.stroke();
    if (edificio) {
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(X(L), Y(edificio), L * 0.6 * esc, edificio * esc);
      ctx.fillStyle = '#4b5563';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('Edificio', X(L) + 8, Y(edificio) + 18);
    }
    // Columnas.
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(0), Y(z0));
    if (!edificio) { ctx.moveTo(X(L), Y(0)); ctx.lineTo(X(L), Y(z1)); }
    ctx.stroke();
    // Techo y presiones de las dos mitades (o zonas).
    const k = op.caso;
    let partes;
    if (d.zonas) partes = d.zonas.map((z) => ({ a: z.desde, b: z.hasta, pn: z.pn[Math.min(k, z.pn.length - 1)], et: '' }));
    else if (d.casos[0].Cpb !== undefined) {
      const c = d.casos[Math.min(k, d.casos.length - 1)];
      partes = [{ a: 0, b: L / 2, pn: c.pb, et: 'Cpb' }, { a: L / 2, b: L, pn: c.ps, et: 'Cps' }];
    } else {
      const c = d.casos[Math.min(k, d.casos.length - 1)];
      partes = [{ a: 0, b: L, pn: c.pn, et: 'Cpn' }];
    }
    const zDe = (y) => (y <= L / 2 ? z0 + (zm - z0) * (y / (L / 2)) : zm + (z1 - zm) * ((y - L / 2) / (L / 2)));
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(X(0), Y(z0)); ctx.lineTo(X(L / 2), Y(zm)); ctx.lineTo(X(L), Y(z1)); ctx.stroke();
    const maxAbs = Math.max(1, ...partes.map((p) => Math.abs(p.pn)));
    ctx.font = '13px system-ui, sans-serif';
    for (const p of partes) {
      const col = V.vista3d.colorPresion(p.pn, maxAbs); // azul: hacia abajo (empuje); naranja: hacia arriba (succión)
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2;
      const largo = (Math.abs(p.pn) / maxAbs) * 55;
      const n = Math.max(2, Math.round(((p.b - p.a) * esc) / 45));
      for (let i = 0; i < n; i++) {
        const y = p.a + ((i + 0.5) / n) * (p.b - p.a);
        const bx = X(y), by = Y(zDe(y));
        // pn > 0: flecha que baja hasta la superficie; pn < 0: flecha que sube desde la superficie.
        const [ya, yb] = p.pn >= 0 ? [by - largo, by] : [by, by - largo];
        ctx.beginPath(); ctx.moveTo(bx, ya); ctx.lineTo(bx, yb); ctx.stroke();
        const dir = Math.sign(yb - ya) || 1;
        ctx.beginPath(); ctx.moveTo(bx, yb); ctx.lineTo(bx - 5, yb - 7 * dir); ctx.lineTo(bx + 5, yb - 7 * dir); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#111827';
      ctx.textAlign = 'center';
      const ym = (p.a + p.b) / 2;
      ctx.fillText(`${p.et ? p.et + ': ' : ''}${Math.round(p.pn)} Pa`, X(ym), Math.max(52, Y(zDe(ym)) - largo - 14));
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#111827';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`Viento a ${nombreDir(d, res)}, caso ${k + 1}. pn positiva hacia abajo (azul), negativa hacia arriba (naranja)`, 16, 26);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#4b5563';
    ctx.fillText(esToldo ? `Toldo ${geo.tipo}: hc = ${fmt(geo.hc)} m, Lc = ${fmt(geo.Lc)} m, ancho ${fmt(geo.ancho)} m`
      : `Techo aislado ${geo.forma}: d = ${fmt(geo.d)} m, b = ${fmt(geo.b)} m, γ = ${fmt(geo.gamma, 1)}°, h = ${fmt(geo.href)} m`, 16, Hc - 14);
  }

  function opciones() {
    if (!ultimo) return;
    const res = ultimo.res;
    const antes = $('ta-theta').value;
    $('ta-theta').replaceChildren(...res.direcciones.map((d) => new Option(nombreDir(d, res), String(d.theta))));
    if (res.direcciones.some((d) => String(d.theta) === antes)) $('ta-theta').value = antes;
    const d = res.direcciones.find((x) => String(x.theta) === $('ta-theta').value);
    const n = d.zonas ? Math.max(...d.zonas.map((z) => z.Cpn.length)) : d.casos.length;
    const casoAntes = $('ta-caso').value;
    $('ta-caso').replaceChildren(...Array.from({ length: n }, (_, i) => new Option(`Caso ${i + 1}`, String(i))));
    if (Number(casoAntes) < n) $('ta-caso').value = casoAntes;
  }

  function redibujar() {
    if (!ultimo) return;
    dibujar($('ta-lienzo'), ultimo.res, { theta: Number($('ta-theta').value), caso: Number($('ta-caso').value || 0) });
    V.escenas3d.mostrar($('ta-3d'), V.escenas3d.aislado(ultimo.res, Number($('ta-caso').value || 0)));
  }

  // ───────────── Cálculo ─────────────

  function calcular() {
    const tipo = $('ta-tipo').value;
    $('ta-bloque-aislado').hidden = tipo !== 'aislado';
    $('ta-bloque-toldo').hidden = tipo !== 'toldo';
    for (const id of ['ta-salida', 'ta-avisos', 'ta-kl']) $(id).replaceChildren();
    for (const id of ['ta-resumen', 'ta-geo', 'ta-kl-nota', 'ta-marcos-resumen']) $(id).textContent = '';
    $('ta-error').hidden = true;
    ultimo = null;
    try {
      const v = V.interfaz.ultimoViento;
      if (!v) throw new EntradaInvalida('sitio', 'primero completa sin errores los datos de la pantalla Sitio.');
      const viento = { VR: v.entradas.VR, FT: v.entradas.FT, G: v.resultado.G, categoria: v.entradas.categoria };
      let res, modelo = null;
      if (tipo === 'aislado') {
        res = V.aislados.techoAislado({ forma: $('ta-forma').value, d: num('ta-d'), b: num('ta-b'), he: num('ta-he'), H: num('ta-H'), obstruccion: num('ta-obs') || 0 }, viento);
        modelo = V.aislados.modelo(res, { separacion: num('ta-sep'), apoyos: $('ta-apoyos').value });
        const g = res.geometria;
        $('ta-geo').textContent = `Inclinación γ = ${fmt(g.gamma)}°; altura de referencia h = (${fmt(g.he)} + ${fmt(g.H)}) / 2 = ${fmt(g.href, 3)} m; qz(h) = ${fmt(res.qh)} Pa.`;
        $('ta-marcos-resumen').textContent = `${modelo.marcos.length} marcos a cada ${fmt(modelo.separacion, 3)} m, ${modelo.patrones.length} patrones de carga.`;
      } else {
        res = V.aislados.toldo({ tipo: $('to-tipo').value, hc: num('to-hc'), Lc: num('to-Lc'), ancho: num('to-ancho'), hEdificio: num('to-hed'), obstruccion: 0 }, viento);
        const g = res.geometria;
        $('ta-geo').textContent = `hc/h = ${fmt(g.hcH, 3)}; hc/Lc = ${fmt(g.hcLc, 3)}; qz a la altura del edificio = ${fmt(res.qh)} Pa.`;
      }
      ultimo = { res, modelo };
      for (const a of res.avisos) {
        const li = document.createElement('li');
        li.textContent = a;
        $('ta-avisos').append(li);
      }
      const { maxE, maxS } = extremos(res);
      $('ta-resumen').textContent = `Máxima presión hacia abajo: ${fmt(maxE.pn)} Pa (${maxE.parte}, viento a ${maxE.theta}°). Máxima hacia arriba: ${fmt(maxS.pn)} Pa (${maxS.parte}, viento a ${maxS.theta}°).`;
      for (const d of res.direcciones) $('ta-salida').append(tablaDireccion(d, res));
      $('ta-kl-nota').textContent = `a1 = 0.2 × ${fmt(Math.min(res.geometria.b, res.geometria.d))} m = ${fmt(res.KL.a1)} m. Cada KL multiplica la presión neta más desfavorable para elementos con área tributaria no mayor que la indicada; fuera de esas franjas KL = 1.` +
        (res.geometria.forma === 'invertido' ? ' En techos invertidos no aplican los casos 1 y 2.' : '');
      for (const k of filasKL(res)) {
        const tr = document.createElement('tr');
        for (const [txt, cl] of [[String(k.caso), ''], [`${k.donde} (franja de ${fmt(k.franja)} m)`, 'ref'], [fmt(k.areaMax), 'num'], [fmt(k.KL, 1), 'num'], [fmt(k.empuje), 'num empuje'], [fmt(k.succion), 'num succion']]) {
          const td = document.createElement('td'); td.textContent = txt; if (cl) td.className = cl; tr.append(td);
        }
        $('ta-kl').append(tr);
      }
    } catch (err) {
      if (!(err instanceof EntradaInvalida)) throw err;
      $('ta-error').textContent = `Revisa los datos. ${err.message}`;
      $('ta-error').hidden = false;
    }
    $('ta-pres-aviso').hidden = !!ultimo;
    for (const id of ['ta-pdf', 'ta-word', 'ta-excel']) $(id).disabled = !ultimo;
    $('ta-sap').disabled = !(ultimo && ultimo.modelo);
    if ($('ta-titulo').value === 'Cubierta aislada' || $('ta-titulo').value === 'Toldo') $('ta-titulo').value = tipo === 'toldo' ? 'Toldo' : 'Cubierta aislada';
    opciones();
    redibujar();
  }

  // ───────────── Memoria, Excel y SAP2000 ─────────────

  function figuras() {
    const c = document.createElement('canvas');
    c.width = 1000;
    c.height = 400;
    return ultimo.res.direcciones.map((d) => {
      dibujar(c, ultimo.res, { theta: d.theta, caso: 0 });
      return { theta: d.theta, titulo: `Figura: presión neta con viento a ${d.theta} grados, caso 1 (positiva hacia abajo).`, png: V.vista3d.png(c), ancho: c.width, alto: c.height };
    });
  }

  async function proyecto() {
    const v = V.interfaz.ultimoViento;
    return {
      titulo: $('ta-titulo').value.trim() || TEXTO_TIPO[ultimo.res.tipo],
      responsable: $('ta-responsable').value.trim(),
      fecha: new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }),
      sitio: v.sitio, entradas: v.entradas, resultado: v.resultado,
      res: ultimo.res, marcos: ultimo.modelo, figuras: figuras(), figura3d: V.escenas3d.figura(V.escenas3d.aislado(ultimo.res, 0), 'Figura: vista 3D con la presión sobre cada superficie (azul: empuje; naranja: succión).'), imagenSitio: await V.interfaz.figuraMapa(),
    };
  }

  function construir(p) {
    const B = [];
    let n1 = 0;
    const h1 = (t) => B.push({ t: 'h1', texto: `${++n1}. ${t}` });
    const R = p.res, g = R.geometria;
    const esToldo = R.tipo === 'toldo';
    B.push({ t: 'titulo', texto: 'Memoria de cálculo de cargas por viento' });
    B.push({ t: 'subtitulo', texto: p.titulo });
    B.push({ t: 'tabla', clase: 'datos', cab: null, filas: [
      ['Norma', V.NORMA],
      ['Estructura', esToldo ? `Toldo o cubierta adyacente a una construcción cerrada, ${g.tipo === 'libre' ? 'libre debajo' : 'con muro en ' + g.tipo} (inciso 4.3.5.6)` : `Techo aislado a ${g.forma} (inciso 4.3.5.5)`],
      ['Responsable', p.responsable || ''], ['Fecha', p.fecha || ''],
      ['Programa', `App de viento MDOC 2020, versión ${V.VERSION} (desarrollo: ISHERVEL)`],
    ] });
    const zref = esToldo ? g.hEdificio : g.href;
    const Frz = V.velocidad.factorExposicion(zref, p.entradas.categoria);
    V.memoria.sitioYVelocidad(B, h1, { ...p, entradas: { ...p.entradas, he: esToldo ? g.hEdificio : g.he, H: esToldo ? g.hEdificio : g.H },
      resultado: { ...p.resultado, href: zref, Frz, VD: V.velocidad.velocidadDiseno({ VR: p.entradas.VR, Frz, FT: p.entradas.FT }), qz: R.qh } }, R.qh);
    h1('Geometría');
    B.push({ t: 'tabla', clase: 'datos', cab: null, filas: esToldo ? [
      ['Debajo del toldo', g.tipo === 'libre' ? 'libre' : `muro en ${g.tipo}`],
      ['Altura del toldo h_{c}', `${fmt(g.hc, 3)} m`], ['Vuelo L_{c}', `${fmt(g.Lc, 3)} m`], ['Ancho a lo largo del muro', `${fmt(g.ancho, 3)} m`],
      ['Altura de referencia del edificio h', `${fmt(g.hEdificio, 3)} m`], ['Relaciones', `h_{c}/h = ${fmt(g.hcH, 3)}; h_{c}/L_{c} = ${fmt(g.hcLc, 3)}`],
    ] : [
      ['Forma', g.forma], ['Ancho d, normal a la cumbrera', `${fmt(g.d, 3)} m`], ['Largo b', `${fmt(g.b, 3)} m`],
      ['Altura baja y alta', `${fmt(g.he, 3)} m y ${fmt(g.H, 3)} m`], ['Inclinación', `${fmt(g.gamma)} grados`],
      ['Altura de referencia h', `${fmt(g.href, 3)} m`], ['Obstrucción debajo', `${fmt(g.obstruccion, 0)} % del área transversal`],
    ] });
    if (R.avisos.length) B.push({ t: 'lista', titulo: 'Avisos:', items: R.avisos });
    h1('Presiones netas');
    B.push({ t: 'p', texto: esToldo
      ? 'Inciso 4.3.5.6: p_{n} = C_{pn} K_{A} K_{L} q_{z} con K_{A} = 1 y K_{L} = 1 para la estructura; con viento normal al muro, q_{z} a la altura de referencia del edificio; en las otras direcciones el toldo se trata como techo aislado (inciso 4.3.5.5). Positiva empuja hacia abajo.'
      : 'Inciso 4.3.5.5: p_{n} = C_{pn} K_{A} K_{L} q_{z} con K_{A} = 1; C_{pn} es C_{pb} en la mitad de barlovento y C_{ps} en la de sotavento (Figura 4.3.12). Positiva empuja hacia abajo. Entre pendientes se interpola solo entre valores del mismo signo; si cambian de signo se interpola con cero y se conservan los dos resultados (nota 2). Los casos combinan el valor más negativo y el más positivo de cada mitad.' });
    if (p.figura3d) B.push({ t: 'imagen', ...p.figura3d });
    for (const d of R.direcciones) {
      B.push({ t: 'h2', texto: `Viento a ${d.theta} grados` });
      const fig = p.figuras.find((f) => f.theta === d.theta);
      if (fig) B.push({ t: 'imagen', ...fig });
      B.push({ t: 'p', texto: `${d.fuente}. q_{z} = ${fmt(d.qz)} Pa.` });
      B.push({ t: 'tabla', cab: ['Parte', 'Caso', 'C_{pn}', 'p_{n} (Pa)'], numericas: 2,
        filas: V.aislados.filas({ direcciones: [d] }).map((f) => [f.parte, String(f.caso), fmt(f.Cpn, 3), fmt(f.pn)]) });
    }
    const { maxE, maxS } = extremos(R);
    B.push({ t: 'p', texto: `**Resumen.** Máxima hacia abajo: ${fmt(maxE.pn)} Pa (${maxE.parte}, ${maxE.theta} grados). Máxima hacia arriba: ${fmt(maxS.pn)} Pa (${maxS.parte}, ${maxS.theta} grados).` });
    h1('Recubrimientos y sus soportes');
    B.push({ t: 'p', texto: `Tabla 4.3.15 y Figura 4.3.13. a_{1} = 0.2 por la menor dimensión en planta = ${fmt(R.KL.a1)} m. K_{L} multiplica la presión neta para elementos con área tributaria no mayor que la indicada.` });
    B.push({ t: 'tabla', cab: ['Caso', 'Zona', 'Área máx. (m^{2})', 'K_{L}', 'Empuje (Pa)', 'Succión (Pa)'], numericas: 2,
      filas: filasKL(R).map((k) => [String(k.caso), k.donde, fmt(k.areaMax), fmt(k.KL, 1), fmt(k.empuje), fmt(k.succion)]) });
    if (p.marcos) V.memoria.seccionMarcos(B, h1, p.marcos);
    h1('Notas');
    B.push({ t: 'lista', items: [
      'Las presiones son de servicio (sin factor de carga).',
      'Los toldos y cubiertas libres o parcialmente cerrados se diseñan tanto para la presión hacia abajo como hacia arriba (inciso 4.3.5.6).',
      'Para techos de membrana (cubierta flexible) y para voladizos de más de 5 m deben revisarse además los incisos 4.4.7 y 4.3.5.7.',
      `Cálculo hecho con la App de viento MDOC 2020, versión ${V.VERSION}.`,
    ] });
    return B;
  }

  function libro(p) {
    const R = p.res;
    const hojas = [V.libros.hojaSitio(p, TEXTO_TIPO[R.tipo], [['qz de referencia', V.xlsx.num(R.qh, 2), 'Pa']])];
    const filas = [['Viento (grados)', 'Parte', 'Caso', 'Cpn', 'qz (Pa)', 'pn (Pa)', 'Fuente']];
    for (const f of V.aislados.filas(R)) filas.push([f.theta, f.parte, f.caso, V.xlsx.num(f.Cpn, 4), V.xlsx.num(f.qz, 2), V.xlsx.num(f.pn, 2), f.fuente]);
    hojas.push({ nombre: 'Presiones netas', filas, encabezados: [0], congelar: 1 });
    const kl = [['Caso', 'Zona', 'Área máx. (m²)', 'Franja (m)', 'KL', 'Empuje (Pa)', 'Succión (Pa)']];
    for (const k of filasKL(R)) kl.push([k.caso, k.donde, V.xlsx.num(k.areaMax, 3), V.xlsx.num(k.franja, 3), k.KL, V.xlsx.num(k.empuje, 2), V.xlsx.num(k.succion, 2)]);
    hojas.push({ nombre: 'Recubrimientos', filas: kl, encabezados: [0] });
    if (p.marcos) {
      const c = [['Patrón', 'Marco', 'x (m)', 'Barra', 'Dirección', 'w (kN/m)']];
      for (const q of p.marcos.cargas) { const br = p.marcos.barras[q.barra - 1]; c.push([q.patron, br.marco + 1, V.xlsx.num(p.marcos.nudos[br.i - 1].x, 3), br.id, q.dir, V.xlsx.num(q.w, 4)]); }
      hojas.push({ nombre: 'Cargas en barras', filas: c, encabezados: [0], congelar: 1 });
    }
    return V.xlsx.crear(hojas, { titulo: p.titulo });
  }

  const nombre = (ext, pre = '') => V.interfaz.nombreArchivo(`${pre}${$('ta-titulo').value.trim() || 'Cubierta'}`, ext);

  async function memoriaPdf() {
    const w = window.open('', '_blank');
    const pr = await proyecto();
    const html = V.memoria.html(construir(pr), `Memoria de cálculo - ${pr.titulo}`);
    if (w) { w.document.open(); w.document.write(html); w.document.close(); }
    else V.interfaz.descargar(nombre('html', 'Memoria '), html, 'text/html');
  }
  async function memoriaWord() {
    const pr = await proyecto();
    V.interfaz.descargar(nombre('docx', 'Memoria '), V.memoria.docx(construir(pr), `Memoria de cálculo - ${pr.titulo}`), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  }
  async function excel() {
    const pr = await proyecto();
    V.interfaz.descargar(nombre('xlsx', 'Tablas '), libro(pr), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }
  function sap() {
    if (!ultimo || !ultimo.modelo) return;
    const n = nombre('s2k');
    V.interfaz.descargar(n, V.sap2000.s2k(ultimo.modelo, { archivo: n }), 'text/plain');
  }

  V.interfaz = V.interfaz || {};
  V.interfaz.iniciarAislados = function () {
    for (const el of document.querySelectorAll('#form-ta input, #form-ta select, #ta-apoyos')) {
      el.addEventListener('input', calcular);
      el.addEventListener('change', calcular);
    }
    $('ta-theta').addEventListener('change', () => { opciones(); redibujar(); });
    $('ta-caso').addEventListener('change', redibujar);
    $('ta-pdf').addEventListener('click', memoriaPdf);
    $('ta-word').addEventListener('click', memoriaWord);
    $('ta-excel').addEventListener('click', excel);
    $('ta-sap').addEventListener('click', sap);
    document.addEventListener('viento-actualizado', calcular);
    calcular();
  };
  V.interfaz.aislados = { construir, libro, dibujar, ultimo: () => ultimo };
})(globalThis.Viento = globalThis.Viento || {});
