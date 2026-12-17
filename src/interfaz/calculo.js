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

    const FT = V.velocidad.factorTopografia(sitio, num('ft'));
    if (sitio !== 'expuesto') $('ft').value = FT;
    $('desc-categoria').textContent = V.datos.tabla421[Number($('categoria').value)];

    const fuenteMsnm = porCoord && mapa.msnmAuto ? 'mapa de altitud' : porCoord || manual ? 'capturada' : 'Tabla C.3';
    return {
      entradas: { VR, msnm: num('msnm'), tau: num('tau'), categoria: Number($('categoria').value), he: num('he'), H: num('H'), FT },
      Tr, fuenteVR, fuenteMsnm, sitio, avisos,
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
      const { entradas: e, Tr, fuenteVR, fuenteMsnm, sitio, avisos, lugar } = leer();
      const r = V.calcularCadena(e);
      const filas = [
        ['VR', 'Velocidad regional', fmt(e.VR, 2), 'km/h', fuenteVR],
        ['FT', 'Factor de topografía', fmt(e.FT, 3), '', `Tabla 4.2.3, sitio ${sitio}`],
        ['h', 'Altura de referencia (he + H) / 2', fmt(r.href, 3), 'm', 'Figura 4.3.2'],
        ['Frz', 'Factor de exposición', fmt(r.Frz, 4), '', `Ec. ${r.href <= 10 ? '4.2.3 (h <= 10 m)' : '4.2.4'}, Tabla 4.2.2, categoría ${e.categoria}`],
        ['VD', 'Velocidad de diseño FT · Frz · VR', `${fmt(r.VD, 2)}  (${fmt(V.unidades.kmhAms(r.VD), 2)} m/s)`, 'km/h', 'Inciso 4.2'],
        ['Ω', 'Presión barométrica', fmt(r.Omega, 2), 'mm Hg', `Tabla 4.3.1, ${fmt(e.msnm, 0)} msnm (${fuenteMsnm})`],
        ['G', 'Factor de corrección 0.392 Ω / (273 + τ)', fmt(r.G, 4), '', `Ec. 4.3.2, τ = ${fmt(e.tau, 1)} °C`],
        ['qz', 'Presión dinámica de base 0.047 G VD²', `${fmt(r.qz, 2)}  (${fmt(V.unidades.paAkgfm2(r.qz), 2)} kgf/m²)`, 'Pa', 'Ec. 4.3.1'],
      ];
      for (const f of filas) cuerpo.append(fila(...f));
      $('resumen-calculo').textContent =
        `qz = ${fmt(r.qz, 2)} Pa con VD = ${fmt(r.VD, 2)} km/h` + (Tr ? ` (periodo de retorno de ${Tr} años)` : '');
      V.interfaz.ultimoViento = {
        entradas: e, resultado: r,
        sitio: { ...lugar, Tr, fuenteVR, fuenteMsnm, topografia: sitio, avisos },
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
    if ($('ciudad').value !== COORD) return;
    const lon = num('lon');
    const lat = num('lat');
    const Tr = trDelGrupo();
    const clave = `${lon}|${lat}|${Tr}`;
    const coordCambio = !mapa.clave.startsWith(`${lon}|${lat}|`);
    if (clave === mapa.clave && mapa.sitio) return calcular();
    mapa.clave = clave;
    mapa.cargando = true;
    mapa.sitio = null;
    mapa.error = null;
    calcular();
    try {
      await Promise.all([V.mapas.cargar('msnm'), V.mapas.cargar(Tr), V.mapas.cargar(200)]);
      if (mapa.clave !== clave) return; // el usuario cambió el punto mientras cargaba
      const grupo = { 10: 'C', 50: 'B', 200: 'A' }[Tr];
      const s = V.mapas.sitioPorCoordenadas(lon, lat, grupo);
      const s200 = V.mapas.valor(200, lon, lat);
      s.VR200 = s200 ? s200.valor : NaN;
      mapa.sitio = s;
      if (coordCambio || origen === 'modo') {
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

  /** Dibuja el mapa de isotacas del periodo de retorno del grupo, las ciudades y el punto elegido. */
  async function dibujarMapa() {
    const lienzo = $('mapa');
    if (!lienzo || $('ciudad').value !== COORD) return;
    const Tr = trDelGrupo();
    await V.mapas.cargar(Tr);
    const ctx = lienzo.getContext('2d');
    const W = lienzo.width;
    const H = lienzo.height;
    const lonMin = -118, lonMax = -86, latMin = 14, latMax = 33;
    const aPx = (lon, lat) => [((lon - lonMin) / (lonMax - lonMin)) * W, ((latMax - lat) / (latMax - latMin)) * H];
    if (mapa.dibujado !== Tr) {
      const img = ctx.createImageData(W, H);
      for (let y = 0; y < H; y++) {
        const lat = latMax - ((y + 0.5) / H) * (latMax - latMin);
        for (let x = 0; x < W; x++) {
          const lon = lonMin + ((x + 0.5) / W) * (lonMax - lonMin);
          const v = V.mapas.valor(Tr, lon, lat);
          const k = (y * W + x) * 4;
          if (!v) {
            img.data[k] = 220; img.data[k + 1] = 233; img.data[k + 2] = 245; img.data[k + 3] = 255;
          } else {
            const c = colorPara(v.valor);
            img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2]; img.data[k + 3] = 255;
          }
        }
      }
      mapa.fondo = img;
      mapa.dibujado = Tr;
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
      $('mapa-titulo').textContent = `Velocidad regional, periodo de retorno de ${Tr} años (km/h)`;
    }
    ctx.putImageData(mapa.fondo, 0, 0);
    ctx.fillStyle = 'rgba(29,35,48,0.55)';
    for (const c of V.datos.ciudades) {
      const [x, y] = aPx(c.lon, c.lat);
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
    const lon = num('lon');
    const lat = num('lat');
    if (Number.isFinite(lon) && Number.isFinite(lat)) {
      const [x, y] = aPx(lon, lat);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, 7, 0, 2 * Math.PI); ctx.stroke();
      ctx.strokeStyle = '#1d2330';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, 7, 0, 2 * Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 11, y); ctx.lineTo(x + 11, y); ctx.moveTo(x, y - 11); ctx.lineTo(x, y + 11); ctx.stroke();
    }
    lienzo.onclick = (ev) => {
      const r = lienzo.getBoundingClientRect();
      const px = ((ev.clientX - r.left) / r.width) * W;
      const py = ((ev.clientY - r.top) / r.height) * H;
      $('lon').value = (lonMin + (px / W) * (lonMax - lonMin)).toFixed(4);
      $('lat').value = (latMax - (py / H) * (latMax - latMin)).toFixed(4);
      actualizarSitioMapa('clic');
    };
  }

  V.interfaz = V.interfaz || {};
  V.interfaz.iniciarCalculo = function () {
    llenarCiudades();
    llenarCategorias();
    for (const el of document.querySelectorAll('#form-calculo input, #form-calculo select')) {
      el.addEventListener('input', calcular);
      el.addEventListener('change', calcular);
    }
    $('msnm').addEventListener('input', () => { mapa.msnmAuto = false; });
    $('tau').addEventListener('input', () => { mapa.tauAuto = false; });
    $('ciudad').addEventListener('change', () => actualizarSitioMapa('modo'));
    $('grupo').addEventListener('change', () => actualizarSitioMapa('grupo'));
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
})(globalThis.Viento = globalThis.Viento || {});
