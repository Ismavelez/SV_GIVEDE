// Pantalla de velocidad de diseño: sitio y clasificación → VR, Frz, Ω, G, VD y qz.
// El sitio puede ser una ciudad del Apéndice 4C, un punto por coordenadas (mapas, etapa 4) u otro sitio capturado a mano.
// Solo interfaz: todo el cálculo lo hace el motor (Viento.velocidad, Viento.presion, Viento.mapas).

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const $ = (id) => document.getElementById(id);
  const fmt = (x, d) => x.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d });
  const COORD = '__coordenadas__';

  // Estado del sitio por coordenadas (los mapas se cargan de forma asíncrona).
  const mapa = { sitio: null, error: null, clave: '', cargando: false, dibujado: null, tauAuto: true, msnmAuto: true };

  function llenarCiudades() {
    const sel = $('ciudad');
    for (const [valor, texto] of [[COORD, 'Por coordenadas (mapas de isotacas)'], ['', 'Otro sitio (capturar datos)']]) {
      const o = document.createElement('option');
      o.value = valor;
      o.textContent = texto;
      sel.append(o);
    }
    for (const c of V.datos.ciudades) {
      const o = document.createElement('option');
      o.value = c.nombre;
      o.textContent = c.nombre;
      sel.append(o);
    }
    sel.value = 'Ciudad de México';
  }

  function llenarCategorias() {
    const sel = $('categoria');
    for (const k of [1, 2, 3, 4]) {
      const o = document.createElement('option');
      o.value = String(k);
      o.textContent = `Categoría ${k}`;
      sel.append(o);
    }
    sel.value = '3';
  }

  const num = (id) => ($(id).value.trim() === '' ? NaN : Number($(id).value));

  /** Lee el formulario y deja los campos del sitio coherentes con el modo elegido. */
  function leer() {
    const nombre = $('ciudad').value;
    const porCoord = nombre === COORD;
    const manual = nombre === '';
    const grupo = $('grupo').value;
    const sitio = $('topografia').value;
    const grupoAmas = grupo === 'A+';

    $('bloque-coordenadas').hidden = !porCoord;
    for (const id of ['msnm', 'tau']) $(id).readOnly = !(manual || porCoord);
    $('vr').readOnly = !(manual || grupoAmas);
    $('ft').readOnly = sitio !== 'expuesto';
    const topoCalc = sitio === 'promontorio' || sitio === 'terraplen';
    $('bloque-topo').hidden = !topoCalc;
    $('fila-vr200').hidden = !(manual && grupoAmas);

    const avisos = [];
    let VR, Tr = null, fuenteVR, VR200 = NaN;

    if (porCoord) {
      if (mapa.error) throw mapa.error;
      if (!mapa.sitio) throw new EntradaInvalida('mapa', mapa.cargando ? 'cargando los mapas de velocidad y altitud…' : 'captura la latitud y la longitud, o haz clic en el mapa');
      const s = mapa.sitio;
      const c = s.ciudadCercana;
      if (c.distanciaKm < 10) {
        avisos.push(`A ${fmt(c.distanciaKm, 1)} km de ${c.ciudad.nombre.replace(/\.$/, '')}. Para la ciudad, el Apéndice 4C da VR de ${fmt(c.ciudad.VR[String(s.Tr || 50)], 1)} km/h (${s.Tr || 50} años) y ${c.ciudad.msnm} msnm; si el sitio está en la ciudad, puedes elegirla en la lista. El Sistema Viento cambia solo a la ciudad a menos de unos 5 km.`);
      }
      if (!s.completo) avisos.push('El punto está junto a la costa: algunos nodos del mapa no tienen dato y la app usa solo los que sí tienen.');
      if (mapa.tauAuto) avisos.push(`La temperatura no está en los mapas: se tomó τ = ${fmt(c.ciudad.tau, 1)} °C de ${c.ciudad.nombre} (Tabla C.3), a ${fmt(c.distanciaKm, 0)} km. Cámbiala si tienes el dato del sitio.`);
      if (V.datos.ciudadesConAdvertencia[c.ciudad.nombre] && mapa.tauAuto) avisos.push(V.datos.ciudadesConAdvertencia[c.ciudad.nombre]);
      VR200 = s.VR200;
    } else if (!manual) {
      const c = V.velocidad.ciudad(nombre);
      $('msnm').value = c.msnm;
      $('tau').value = c.tau;
      if (V.datos.ciudadesConAdvertencia[nombre]) avisos.push(V.datos.ciudadesConAdvertencia[nombre]);
      if (c.origen === 'mapa') avisos.push(`${nombre}: el MDOC indica registros de viento escasos; sus velocidades se leyeron de los mapas de isotacas.`);
      VR200 = c.VR['200'];
    } else {
      VR200 = num('vr200');
    }

    if (grupoAmas) {
      VR = num('vr');
      const minimo = Number.isFinite(VR200) ? V.velocidad.velocidadMinimaGrupoAmas(VR200) : NaN;
      fuenteVR = 'Estudio de peligro eólico del sitio (grupo A+, inciso 4.2.2.1)';
      if (Number.isFinite(minimo) && VR < minimo) {
        throw new EntradaInvalida('VR', `para el grupo A+ no puede ser menor que 1.2 × VR200 = ${fmt(minimo, 2)} km/h (inciso 4.2.2.1)`);
      }
    } else if (porCoord) {
      VR = mapa.sitio.VR;
      Tr = mapa.sitio.Tr;
      fuenteVR = mapa.sitio.fuenteVR;
      $('vr').value = Math.round(VR * 100) / 100;
    } else if (manual) {
      VR = num('vr');
      Tr = V.velocidad.periodoRetorno(grupo);
      fuenteVR = `Capturada por el usuario para Tr = ${Tr} años (mapa de isotacas, Figuras 4.2.1 a 4.2.3)`;
    } else {
      const r = V.velocidad.velocidadRegionalCiudad(nombre, grupo);
      VR = r.VR;
      Tr = r.Tr;
      fuenteVR = r.fuente;
      $('vr').value = VR;
    }

    // Velocidad regional óptima (inciso 4.2.2.2): la VR de periodo fijo se conserva para recubrimientos, anclajes y
    // elementos secundarios (el criterio óptimo solo aplica a la estructura principal; Comentarios del inciso 4.3.5.1).
    const optima = $('criterio-vr').value === 'optima';
    $('fila-vrfijo').hidden = !(optima && manual);
    let VRfijo = null, Q = null;
    if (optima) {
      Q = V.velocidad.factorQ(grupo);
      VRfijo = manual ? V.validar.positivo('VR de periodo de retorno fijo', num('vrfijo')) : VR;
      let fuenteO;
      if (porCoord) {
        if (!mapa.sitio || !mapa.sitio.optima) throw new EntradaInvalida('mapa', 'cargando el mapa de velocidades óptimas…');
        VR = mapa.sitio.optima.VR;
        fuenteO = mapa.sitio.optima.fuenteVR;
        if (!mapa.sitio.optima.completo) avisos.push('El punto está junto a la costa: algunos nodos del mapa de velocidades óptimas no tienen dato.');
      } else if (manual) {
        VR = V.validar.positivo('VR óptima', num('vr'));
        fuenteO = `Velocidad regional óptima capturada por el usuario, Q = ${Q} (mapas de las Figuras 4.2.4 y 4.2.5)`;
      } else {
        const o = V.velocidad.velocidadOptimaCiudad(nombre, grupo);
        VR = o.VR;
        fuenteO = o.fuente;
        $('vr').value = VR;
      }
      fuenteVR = `${fuenteO}. Para recubrimientos, anclajes y elementos secundarios se usa la VR de periodo fijo, ${fmt(VRfijo, 2)} km/h`;
      avisos.push('Velocidad óptima: el MDOC la recomienda para estructuras que trabajan sobre todo a flexión (aerogeneradores, letreros elevados, chimeneas, edificios flexibles) y solo para la estructura principal (inciso 4.2.2.2).');
    }

    let FT, fuenteFT = `Tabla 4.2.3, sitio ${sitio}`, topo = null;
    $('topo-resultado').textContent = '';
    if (topoCalc) {
      topo = V.velocidad.factorTopografiaExpuesto({ tipo: sitio, Ht: num('topo-Ht'), Lu: num('topo-Lu'), Xt: num('topo-Xt'), zt: num('topo-zt') });
      FT = topo.FT;
      fuenteFT = `Inciso 4.2.4, ${sitio === 'terraplen' ? 'terraplén' : 'promontorio'}, ec. ${topo.ecuacion}`;
      $('topo-resultado').textContent = `Pendiente Ht/(2Lu) = ${fmt(topo.r, 3)}; L1 = ${fmt(topo.L1, 2)} m; L2 = ${fmt(topo.L2, 2)} m; ${topo.zona}; ecuación ${topo.ecuacion}: FT = ${fmt(FT, 3)}.`;
      avisos.push(...topo.avisos);
      $('ft').value = Math.round(FT * 1000) / 1000;
    } else {
      FT = V.velocidad.factorTopografia(sitio, num('ft'));
      if (sitio !== 'expuesto') $('ft').value = FT;
    }
    $('desc-categoria').textContent = V.datos.tabla421[Number($('categoria').value)];

    const fuenteMsnm = porCoord && mapa.msnmAuto ? 'mapa de altitud' : porCoord || manual ? 'capturada' : 'Tabla C.3';
    return {
      entradas: { VR, VRfijo, Q, msnm: num('msnm'), tau: num('tau'), categoria: Number($('categoria').value), he: num('he'), H: num('H'), FT },
      Tr, fuenteVR, fuenteMsnm, sitio, avisos, fuenteFT, topo,
      lugar: {
        nombre: porCoord ? 'Sitio por coordenadas (mapas de isotacas y de altitud)' : manual ? 'Sitio capturado por el usuario' : nombre,
        lat: porCoord ? num('lat') : null, lon: porCoord ? num('lon') : null, grupo,
      },
    };
  }

  function fila(simbolo, nombre, valor, unidad, referencia) {
    const tr = document.createElement('tr');
    for (const [t, cls] of [[simbolo, 'simbolo'], [nombre, ''], [valor, 'num'], [unidad, ''], [referencia, 'ref']]) {
      const td = document.createElement('td');
      td.textContent = t;
      if (cls) td.className = cls;
      tr.append(td);
    }
    return tr;
  }

  function calcular() {
    const cuerpo = $('tabla-resultados');
    cuerpo.replaceChildren();
    $('error').hidden = true;
    $('avisos').replaceChildren();
    try {
      const { entradas: e, Tr, fuenteVR, fuenteMsnm, sitio, avisos, lugar, fuenteFT, topo } = leer();
      const r = V.calcularCadena(e);
      const filas = [
        ['VR', 'Velocidad regional', fmt(e.VR, 2), 'km/h', fuenteVR],
        ['FT', 'Factor de topografía', fmt(e.FT, 3), '', fuenteFT],
        ['h', 'Altura de referencia (he + H) / 2', fmt(r.href, 3), 'm', 'Figura 4.3.2'],
        ['Frz', 'Factor de exposición', fmt(r.Frz, 4), '', `Ec. ${r.href <= 10 ? '4.2.3 (h <= 10 m)' : '4.2.4'}, Tabla 4.2.2, categoría ${e.categoria}`],
        ['VD', 'Velocidad de diseño FT · Frz · VR', `${fmt(r.VD, 2)}  (${fmt(V.unidades.kmhAms(r.VD), 2)} m/s)`, 'km/h', 'Inciso 4.2'],
        ['Ω', 'Presión barométrica', fmt(r.Omega, 2), 'mm Hg', `Tabla 4.3.1, ${fmt(e.msnm, 0)} msnm (${fuenteMsnm})`],
        ['G', 'Factor de corrección 0.392 Ω / (273 + τ)', fmt(r.G, 4), '', `Ec. 4.3.2, τ = ${fmt(e.tau, 1)} °C`],
        ['qz', 'Presión dinámica de base 0.047 G VD²', `${fmt(r.qz, 2)}  (${fmt(V.unidades.paAkgfm2(r.qz), 2)} kgf/m²)`, 'Pa', 'Ec. 4.3.1'],
      ];
      for (const f of filas) cuerpo.append(fila(...f));
      $('resumen-calculo').textContent =
        `qz = ${fmt(r.qz, 2)} Pa con VD = ${fmt(r.VD, 2)} km/h` + (e.Q ? ` (velocidad óptima, Q = ${e.Q})` : Tr ? ` (periodo de retorno de ${Tr} años)` : '');
      V.interfaz.ultimoViento = {
        entradas: e, resultado: r,
        sitio: { ...lugar, Tr, fuenteVR, fuenteMsnm, topografia: sitio, avisos, topo },
      };
      document.dispatchEvent(new CustomEvent('viento-actualizado'));
      for (const a of avisos) {
        const li = document.createElement('li');
        li.textContent = a;
        $('avisos').append(li);
      }
    } catch (err) {
      if (!(err instanceof EntradaInvalida)) throw err;
      $('resumen-calculo').textContent = '';
      $('error').textContent = `Revisa los datos. ${err.message}`;
      $('error').hidden = false;
      V.interfaz.ultimoViento = null;
      document.dispatchEvent(new CustomEvent('viento-actualizado'));
    }
  }

  // ───────────── Sitio por coordenadas ─────────────

  function trDelGrupo() {
    const g = $('grupo').value;
    return g === 'A+' ? 200 : V.velocidad.periodoRetorno(g);
  }

  /** Carga los mapas que hacen falta, lee VR y altitud en el punto y vuelve a calcular. */
  async function actualizarSitioMapa(origen) {
    if ($('ciudad').value !== COORD) {
      mapa.conservar = false;
      return;
    }
    const lon = num('lon');
    const lat = num('lat');
    const Tr = trDelGrupo();
    const optima = $('criterio-vr').value === 'optima' && ($('grupo').value === 'A' || $('grupo').value === 'B');
    const Qm = optima ? ($('grupo').value === 'A' ? 15 : 5) : 0;
    const clave = `${lon}|${lat}|${Tr}|${Qm}`;
    const coordCambio = !mapa.clave.startsWith(`${lon}|${lat}|`);
    if (clave === mapa.clave && mapa.sitio) return calcular();
    mapa.clave = clave;
    mapa.cargando = true;
    mapa.sitio = null;
    mapa.error = null;
    calcular();
    try {
      await Promise.all([V.mapas.cargar('msnm'), V.mapas.cargar(Tr), V.mapas.cargar(200), ...(Qm ? [V.mapas.cargar(`Q${Qm}`)] : [])]);
      if (mapa.clave !== clave) return; // el usuario cambió el punto mientras cargaba
      const grupo = { 10: 'C', 50: 'B', 200: 'A' }[Tr];
      const s = V.mapas.sitioPorCoordenadas(lon, lat, grupo);
      if (Qm) s.optima = V.mapas.optimaPorCoordenadas(lon, lat, Qm);
      const s200 = V.mapas.valor(200, lon, lat);
      s.VR200 = s200 ? s200.valor : NaN;
      mapa.sitio = s;
      if (mapa.conservar) {
        mapa.conservar = false; // proyecto abierto de un archivo: se respetan su altitud y su temperatura
      } else if (coordCambio || origen === 'modo') {
        if (mapa.msnmAuto || coordCambio) {
          $('msnm').value = Math.round(s.msnm);
          mapa.msnmAuto = true;
        }
        if (mapa.tauAuto || coordCambio) {
          $('tau').value = s.ciudadCercana.ciudad.tau;
          mapa.tauAuto = true;
        }
      }
    } catch (err) {
      if (!(err instanceof EntradaInvalida)) {
        mapa.error = new EntradaInvalida('mapa', err.message);
      } else {
        mapa.error = err;
      }
    } finally {
      if (mapa.clave === clave) mapa.cargando = false;
    }
    await dibujarMapa();
    calcular();
  }

  // Colores de las isotacas (km/h), en la línea de las figuras del MDOC.
  const RAMPA = [
    [80, [46, 125, 50]], [100, [124, 179, 66]], [120, [205, 220, 57]], [140, [255, 213, 79]],
    [160, [255, 152, 0]], [180, [230, 81, 0]], [Infinity, [183, 28, 28]],
  ];

  function colorPara(v) {
    for (const [hasta, c] of RAMPA) if (v < hasta) return c;
    return RAMPA[RAMPA.length - 1][1];
  }

  /** Punto del sitio para marcar en el mapa: coordenadas capturadas o las de la ciudad de la lista. */
  function puntoSitio() {
    const nombre = $('ciudad').value;
    if (nombre === COORD) {
      const lon = num('lon'), lat = num('lat');
      return Number.isFinite(lon) && Number.isFinite(lat) ? { lon, lat, nombre: 'Sitio' } : null;
    }
    if (nombre === '') return null;
    const c = V.velocidad.ciudad(nombre);
    return { lon: c.lon, lat: c.lat, nombre: c.nombre.replace(/\.$/, '') };
  }

  function vistaActual() {
    const p = puntoSitio();
    return mapa.vista === 'sitio' && p ? V.isotacas.vistaSitio(p.lon, p.lat) : V.isotacas.PAIS;
  }

  /**
   * Dibuja en un lienzo el mapa de velocidad regional del periodo de retorno Tr: bandas de color, líneas de
   * isotacas cada 10 km/h con su valor, ciudades del Apéndice 4C y el sitio. Lo usan la pantalla y la memoria.
   */
  function pintarMapa(lienzo, Tr, vista, punto, cache = {}) {
    const ctx = lienzo.getContext('2d');
    const W = lienzo.width, H = lienzo.height;
    const { lonMin, lonMax, latMin, latMax } = vista;
    const aPx = (lon, lat) => [((lon - lonMin) / (lonMax - lonMin)) * W, ((latMax - lat) / (latMax - latMin)) * H];
    const clave = `${Tr}|${lonMin}|${latMax}|${W}`;
    if (cache.clave !== clave) {
      const img = ctx.createImageData(W, H);
      for (let y = 0; y < H; y++) {
        const lat = latMax - ((y + 0.5) / H) * (latMax - latMin);
        for (let x = 0; x < W; x++) {
          const lon = lonMin + ((x + 0.5) / W) * (lonMax - lonMin);
          const v = V.mapas.valor(Tr, lon, lat);
          const k = (y * W + x) * 4;
          const c = v ? colorPara(v.valor) : [220, 233, 245];
          img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2]; img.data[k + 3] = 255;
        }
      }
      const rej = V.isotacas.rejilla(Tr, vista, Math.round(W / 3), Math.round(H / 3));
      cache.clave = clave;
      cache.fondo = img;
      cache.lineas = V.isotacas.lineas(rej, V.isotacas.niveles(rej, 10));
    }
    ctx.putImageData(cache.fondo, 0, 0);

    // Isotacas: líneas cada 10 km/h, más marcadas cada 20, con etiquetas separadas entre sí.
    const etiquetas = [];
    for (const { nivel, segmentos } of cache.lineas) {
      ctx.strokeStyle = nivel % 20 === 0 ? 'rgba(29,35,48,0.75)' : 'rgba(29,35,48,0.4)';
      ctx.lineWidth = nivel % 20 === 0 ? 1.2 : 0.8;
      ctx.beginPath();
      for (const [x1, y1, x2, y2] of segmentos) {
        const [a, b] = aPx(x1, y1), [c, d] = aPx(x2, y2);
        ctx.moveTo(a, b); ctx.lineTo(c, d);
      }
      ctx.stroke();
      const separacion = Math.max(70, W / 7);
      for (let k = 0; k < segmentos.length; k += 9) {
        const [x1, y1, x2, y2] = segmentos[k];
        const [px, py] = aPx((x1 + x2) / 2, (y1 + y2) / 2);
        if (px < 18 || py < 12 || px > W - 18 || py > H - 8) continue;
        if (etiquetas.some(([qx, qy]) => Math.hypot(px - qx, py - qy) < separacion)) continue;
        etiquetas.push([px, py, nivel]);
      }
    }
    ctx.font = `600 ${Math.max(10, Math.round(W / 64))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [px, py, nivel] of etiquetas) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.strokeText(String(nivel), px, py);
      ctx.fillStyle = '#1d2330';
      ctx.fillText(String(nivel), px, py);
    }

    // Ciudades del Apéndice 4C
    const acercado = lonMax - lonMin < 10;
    ctx.fillStyle = 'rgba(29,35,48,0.6)';
    ctx.textAlign = 'left';
    ctx.font = `${Math.max(10, Math.round(W / 70))}px system-ui, sans-serif`;
    // Nombres solo donde no se enciman con otro nombre, con una etiqueta de isotaca ni con la marca del sitio.
    const ocupado = etiquetas.map(([px, py]) => [px - 14, py - 8, px + 14, py + 8]);
    if (punto) {
      const [sx, sy] = aPx(punto.lon, punto.lat);
      ocupado.push([sx - 14, sy - 14, sx + 14, sy + 14]);
    }
    const choca = (r) => ocupado.some((o) => r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1]);
    for (const c of V.datos.ciudades) {
      const [x, y] = aPx(c.lon, c.lat);
      if (x < 0 || y < 0 || x > W || y > H) continue;
      ctx.fillRect(x - (acercado ? 2 : 1), y - (acercado ? 2 : 1), acercado ? 4 : 2, acercado ? 4 : 2);
      if (!acercado) continue;
      const texto = c.nombre.replace(/, .*$/, '');
      const ancho = ctx.measureText(texto).width;
      const caja = [x + 4, y - 16, x + 6 + ancho, y - 2];
      if (choca(caja)) continue;
      ocupado.push(caja);
      ctx.fillText(texto, x + 5, y - 5);
    }

    // Sitio
    if (punto) {
      const [x, y] = aPx(punto.lon, punto.lat);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, 7, 0, 2 * Math.PI); ctx.stroke();
      ctx.strokeStyle = '#1d2330';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, 7, 0, 2 * Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 11, y); ctx.lineTo(x + 11, y); ctx.moveTo(x, y - 11); ctx.lineTo(x, y + 11); ctx.stroke();
    }
    ctx.textBaseline = 'alphabetic';
    return aPx;
  }

  function leyenda() {
    const ley = $('mapa-leyenda');
    ley.replaceChildren();
    let desde = 0;
    for (const [hasta, c] of RAMPA) {
      const s = document.createElement('span');
      s.innerHTML = `<i style="background:rgb(${c.join(',')})"></i>`;
      s.append(hasta === Infinity ? `${desde} o más` : `${desde ? desde + ' a ' : 'menos de '}${hasta}`);
      ley.append(s);
      desde = hasta;
    }
  }

  /** Dibuja el mapa de la pantalla (cualquier modo de sitio) y atiende el clic. */
  async function dibujarMapa() {
    const lienzo = $('mapa');
    if (!lienzo) return;
    const Tr = trDelGrupo();
    await V.mapas.cargar(Tr);
    const vista = vistaActual();
    const punto = puntoSitio();
    mapa.cacheLienzo = mapa.cacheLienzo || {};
    pintarMapa(lienzo, Tr, vista, punto, mapa.cacheLienzo);
    $('mapa-titulo').textContent = `Velocidad regional, periodo de retorno de ${Tr} años (km/h). Isotacas cada 10 km/h.` +
      (punto ? ` Marca: ${punto.nombre === 'Sitio' ? 'sitio por coordenadas' : punto.nombre}.` : ' Haz clic en el mapa para elegir el sitio por coordenadas.');
    $('mapa-sitio').disabled = !punto;
    $('mapa-pais').disabled = mapa.vista !== 'sitio' || !punto;
    lienzo.onclick = (ev) => {
      const r = lienzo.getBoundingClientRect();
      const px = ((ev.clientX - r.left) / r.width) * lienzo.width;
      const py = ((ev.clientY - r.top) / r.height) * lienzo.height;
      const v = vistaActual();
      if ($('ciudad').value !== COORD) {
        $('ciudad').value = COORD;
        mapa.msnmAuto = true;
        mapa.tauAuto = true;
      }
      $('lon').value = (v.lonMin + (px / lienzo.width) * (v.lonMax - v.lonMin)).toFixed(4);
      $('lat').value = (v.latMax - (py / lienzo.height) * (v.latMax - v.latMin)).toFixed(4);
      actualizarSitioMapa('clic');
    };
  }

  /**
   * Figura del mapa para la memoria de cálculo: acercamiento al sitio con isotacas y la marca del sitio.
   * @returns {Promise<{titulo:string, png:Uint8Array, ancho:number, alto:number}|null>}
   */
  async function figuraMapa() {
    const punto = puntoSitio();
    if (!punto) return null;
    const Tr = trDelGrupo();
    await V.mapas.cargar(Tr);
    const lienzo = document.createElement('canvas');
    lienzo.width = 1000;
    lienzo.height = Math.round(1000 / ((V.isotacas.PAIS.lonMax - V.isotacas.PAIS.lonMin) / (V.isotacas.PAIS.latMax - V.isotacas.PAIS.latMin)));
    pintarMapa(lienzo, Tr, V.isotacas.vistaSitio(punto.lon, punto.lat), punto);
    const v = V.mapas.valor(Tr, punto.lon, punto.lat);
    return {
      titulo: `Figura: mapa de isotacas del MDOC 2020 para periodo de retorno de ${Tr} años, con líneas cada 10 km/h; la cruz marca ${punto.nombre === 'Sitio' ? 'el sitio' : punto.nombre} (latitud ${punto.lat.toFixed(4)}, longitud ${punto.lon.toFixed(4)}${v ? `; el mapa da ${v.valor.toFixed(1)} km/h en ese punto` : ''}).`,
      png: V.vista3d.png(lienzo), ancho: lienzo.width, alto: lienzo.height,
    };
  }

  V.interfaz = V.interfaz || {};
  V.interfaz.iniciarCalculo = function () {
    llenarCiudades();
    llenarCategorias();
    for (const el of document.querySelectorAll('#form-calculo input, #form-calculo select, #he, #H')) {
      el.addEventListener('input', calcular);
      el.addEventListener('change', calcular);
    }
    $('msnm').addEventListener('input', () => { mapa.msnmAuto = false; });
    $('tau').addEventListener('input', () => { mapa.tauAuto = false; });
    $('ciudad').addEventListener('change', () => actualizarSitioMapa('modo'));
    $('grupo').addEventListener('change', () => actualizarSitioMapa('grupo'));
    $('criterio-vr').addEventListener('change', () => actualizarSitioMapa('grupo'));
    for (const id of ['ciudad', 'grupo']) $(id).addEventListener('change', () => dibujarMapa());
    $('mapa-sitio').addEventListener('click', () => { mapa.vista = 'sitio'; dibujarMapa(); });
    $('mapa-pais').addEventListener('click', () => { mapa.vista = 'pais'; dibujarMapa(); });
    leyenda();
    dibujarMapa();
    let espera = null;
    for (const id of ['lat', 'lon']) {
      $(id).addEventListener('change', () => actualizarSitioMapa('coordenadas'));
      $(id).addEventListener('input', () => {
        clearTimeout(espera);
        espera = setTimeout(() => actualizarSitioMapa('coordenadas'), 500);
      });
    }
    calcular();
  };
  V.interfaz.sitioMapa = () => mapa.sitio;
  V.interfaz.figuraMapa = figuraMapa;
  /** Estado del sitio que guarda un proyecto (si la altitud y la temperatura vienen del mapa o del usuario). */
  V.interfaz.estadoSitio = () => ({ msnmAuto: mapa.msnmAuto, tauAuto: mapa.tauAuto, vista: mapa.vista || 'pais' });
  V.interfaz.restaurarSitio = (e) => {
    mapa.msnmAuto = e.msnmAuto !== false;
    mapa.tauAuto = e.tauAuto !== false;
    mapa.vista = e.vista === 'sitio' ? 'sitio' : 'pais';
    mapa.clave = '';
    mapa.conservar = true;
  };
})(globalThis.Viento = globalThis.Viento || {});
