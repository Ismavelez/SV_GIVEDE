// Pantalla de edificio alto: análisis dinámico del inciso 4.4 y revisión de servicio del Apéndice 4B (versión 0.9.0).
// Toma el sitio de la pantalla de velocidad (V.interfaz.ultimoViento). El botón "Ver cargas en altura y efecto
// dinámico" abre una ventana con dos vistas:
//   1. Cargas en altura: fuerzas por nivel en barlovento y sotavento, estáticas y dinámicas, con cortante y momento.
//   2. Efecto dinámico: el edificio oscilando en su primer modo ante una ráfaga simulada (simulacion.js) y la
//      aceleración de la azotea contra el límite de la Tabla B.4. Es una ilustración; las cifras de diseño son las del MDOC.

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const $ = (id) => document.getElementById(id);
  const fmt = (x, d = 2) => (Number.isFinite(x) ? x.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');
  const num = (id) => {
    const t = $(id).value.trim();
    return t === '' ? NaN : Number(t);
  };

  let ultimo = null; // { e, r }
  let vrservAuto = true;
  let consultaMapa = 0;

  // ───────────── Datos ─────────────

  /** VR de servicio (10 años) del sitio de la pantalla de velocidad, si se conoce. Puede ser asíncrona (mapa). */
  async function vrServicioDelSitio() {
    const nombre = $('ciudad').value;
    if (nombre && nombre !== '__coordenadas__') {
      const c = V.datos.ciudades.find((x) => x.nombre === nombre);
      return c ? { VR: c.VR['10'], fuente: `Tabla C.1, ${c.nombre}, 10 años` } : null;
    }
    if (nombre === '__coordenadas__') {
      const lat = num('lat'), lon = num('lon');
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
      await V.mapas.cargar(10);
      const v = V.mapas.valor(10, lon, lat);
      return v ? { VR: Math.round(v.valor * 10) / 10, fuente: 'mapa de isotacas de 10 años' } : null;
    }
    return null; // otro sitio: la captura el usuario
  }

  async function actualizarVrServicio() {
    if (!vrservAuto) return;
    const turno = ++consultaMapa;
    let r = null;
    try {
      r = await vrServicioDelSitio();
    } catch {
      r = null;
    }
    if (turno !== consultaMapa || !vrservAuto) return;
    $('ed-vrserv-fuente').textContent = r ? `De ${r.fuente}. Puedes cambiarla.` : 'Captúrala: VR de 10 años del sitio (Figura 4.2.3).';
    if (r) $('ed-vrserv').value = r.VR;
    calcular();
  }

  function leer() {
    const v = V.interfaz.ultimoViento;
    if (!v) throw new EntradaInvalida('sitio', 'primero completa sin errores los datos de la pantalla Sitio.');
    const { VR, FT, categoria, msnm, tau } = v.entradas;
    return {
      VR, FT, categoria, msnm, tau,
      VRserv: num('ed-vrserv'),
      H: num('ed-H'), B: num('ed-B'), D: num('ed-D'), hEntrepiso: num('ed-he'),
      n0: num('ed-n0'), n90: num('ed-n90'), zeta: num('ed-zeta'), densidad: num('ed-densidad'),
      lambda: Number($('ed-lambda').value), uso: $('ed-uso').value,
    };
  }

  // ───────────── Cálculo y tablas ─────────────

  function calcular() {
    $('ed-error').hidden = true;
    try {
      const e = leer();
      const r = V.dinamico.edificio(e);
      ultimo = { e, r };
      pintar(e, r);
      $('ed-resultados').hidden = false;
      $('ed-ver').disabled = false;
      $('ed-csv').disabled = false;
      $('ed-excel').disabled = false;
      document.dispatchEvent(new CustomEvent('edificio-actualizado'));
    } catch (err) {
      if (!(err instanceof EntradaInvalida)) throw err;
      ultimo = null;
      $('ed-resultados').hidden = true;
      $('ed-ver').disabled = true;
      $('ed-csv').disabled = true;
      $('ed-excel').disabled = true;
      $('ed-error').textContent = `Revisa los datos. ${err.message}`;
      $('ed-error').hidden = false;
      if (dialogo.abierto) cerrarDialogo();
    }
  }

  function celdas(tr, valores, clases = []) {
    valores.forEach((t, i) => {
      const td = document.createElement('td');
      td.textContent = t;
      if (clases[i]) td.className = clases[i];
      tr.append(td);
    });
    return tr;
  }

  /** Diferencia del dinámico contra el estático, en palabras. */
  function difPorcentaje(din, est) {
    const p = (din / est - 1) * 100;
    if (Math.abs(p) < 0.5) return 'prácticamente igual';
    return `${fmt(Math.abs(p), 0)} % ${p > 0 ? 'más' : 'menos'}`;
  }

  function pintar(e, r) {
    $('ed-clasif').textContent = r.clasificacion.texto;
    const [d0, d90] = r.direcciones;

    // Resumen por dirección
    const res = $('ed-resumen');
    res.replaceChildren();
    for (const d of r.direcciones) {
      const c = d.casos[0];
      const s = d.servicio;
      const caja = document.createElement('div');
      caja.className = 'ed-tarjeta';
      const lineas = [
        [`Viento a ${d.theta}° (fachada de ${fmt(d.b, 1)} m)`, 'titulo'],
        [`FRR = ${fmt(d.FRR, 3)}: las presiones de barlovento y sotavento se multiplican por FRR / (1 + 7 Iv) = ${fmt(d.amplif, 3)}`, ''],
        [`Cortante en la base: ${fmt(c.Vbase / 1000, 0)} kN (estático ${fmt(c.VbaseE / 1000, 0)} kN; ${difPorcentaje(c.Vbase, c.VbaseE)})`, ''],
        [`Momento de volteo: ${fmt(c.Mbase / 1e6, 1)} MN·m`, ''],
        [`Aceleración en la azotea (${fmt(e.VRserv, 1)} km/h): ${fmt(s.miliG, 2)} mili-g; límite ${s.uso.toLowerCase()} ${fmt(s.limite, 2)} mili-g: ${s.cumpleAceleracion ? 'cumple' : 'no cumple'}`, s.cumpleAceleracion ? 'pasa' : 'falla'],
        [`Desplazamiento en la azotea: ${fmt(s.XH * 100, 1)} cm; límite H/500 = ${fmt(s.XLimite * 100, 1)} cm: ${s.cumpleDesplazamiento ? 'cumple' : 'no cumple'}`, s.cumpleDesplazamiento ? 'pasa' : 'falla'],
        [d.vortices.desprecia
          ? `Vórtices: V'D(H) = ${fmt(d.vortices.VmH, 2)} m/s < 0.8 Vcrít = ${fmt(0.8 * d.vortices.Vcrit, 2)} m/s; se desprecian (4.4.44)`
          : `Vórtices: V'D(H) = ${fmt(d.vortices.VmH, 2)} m/s >= 0.8 Vcrít = ${fmt(0.8 * d.vortices.Vcrit, 2)} m/s; desplazamiento transversal ${fmt(d.vortices.YF * 100, 1)} cm y fuerza en la azotea ${fmt(d.vortices.FwH / 1000, 1)} kN/m${d.vortices.amplitudGrande ? '. Amplitud grande: consulta a un especialista y revisa el inciso 4.4.9.4' : ''}`,
          d.vortices.desprecia ? 'pasa' : 'falla'],
      ];
      for (const [t, cls] of lineas) {
        const p = document.createElement('p');
        p.textContent = t;
        if (cls === 'titulo') p.className = 'etiqueta';
        else if (cls) p.className = `estado ${cls}`;
        caja.append(p);
      }
      if (!s.limiteEnIntervalo) {
        const p = document.createElement('p');
        p.className = 'nota';
        p.textContent = `La Tabla B.4 vale para n1,y entre 0.20 y 1.00 Hz; aquí n1,y = ${fmt(d.nT, 3)} Hz.`;
        caja.append(p);
      }
      res.append(caja);
    }

    // Factores del inciso 4.4.4.1
    const filas = [
      ['zs', 'Altura de referencia 0.6 H', 'zs', 2, 'm', 'Figura 4.4.2'],
      ["F'rz", 'Factor de exposición para la velocidad media', 'Frzp', 4, '', 'Ec. 4.4.2, Tabla 4.4.1'],
      ["V'D(zs)", 'Velocidad media (10 min)', 'Vm', 3, 'm/s', 'Ec. 4.4.1'],
      ['Iv(zs)', 'Índice de turbulencia', 'Iv', 4, '', 'Ec. 4.4.6, Tabla 4.4.2'],
      ['L(zs)', 'Longitud de escala de turbulencia', 'L', 3, 'm', 'Ec. 4.4.8'],
      ['B²', 'Factor de respuesta de fondo', 'B2', 4, '', 'Ec. 4.4.7'],
      ['ηh, ηb', 'Frecuencias reducidas', null, 3, '', 'Ec. 4.4.11.b y 4.4.12.b'],
      ['Rh, Rb', 'Admitancias aerodinámicas', null, 4, '', 'Ec. 4.4.11.a y 4.4.12.a'],
      ['SL', 'Densidad de potencia espectral', 'SL', 4, '', 'Ec. 4.4.10'],
      ['R²', 'Factor de respuesta en resonancia', 'R2', 4, '', `Ec. 4.4.9, ζ = ${fmt(e.zeta, 3)}`],
      ['v', 'Frecuencia de cruces por cero', 'v', 4, 'Hz', 'Ec. 4.4.15'],
      ['kp', 'Factor pico', 'kp', 4, '', 'Ec. 4.4.14'],
      ['FRR', 'Factor de respuesta de ráfaga', 'FRR', 4, '', 'Ec. 4.4.5'],
      ['Cpe', 'Muro de sotavento (Tabla 4.3.2, d/b)', 'CpeSot', 3, '', 'Barlovento: 0.80'],
    ];
    const cuerpo = $('ed-factores');
    cuerpo.replaceChildren();
    for (const [sim, nombre, k, dec, uni, ref] of filas) {
      const val = (d) => (k ? fmt(d[k], dec) : sim.startsWith('η') ? `${fmt(d.etaH, dec)}; ${fmt(d.etaB, dec)}` : `${fmt(d.Rh, dec)}; ${fmt(d.Rb, dec)}`);
      cuerpo.append(celdas(document.createElement('tr'), [sim, nombre, val(d0), val(d90), uni, ref], ['simbolo', '', 'num', 'num', '', 'ref']));
    }
    pintarNiveles();
    pintarLaterales(r);
  }

  function pintarNiveles() {
    if (!ultimo) return;
    const { r } = ultimo;
    const d = r.direcciones[Number($('ed-niv-theta').value) === 90 ? 1 : 0];
    const caso = d.casos[Number($('ed-niv-caso').value)] || d.casos[0];
    $('ed-niv-caso').replaceChildren(...d.casos.map((c, i) => new Option(`Cpi = ${fmt(c.Cpi, 2)} (pi = ${fmt(c.pi, 1)} Pa)`, String(i))));
    $('ed-niv-caso').value = String(d.casos.indexOf(caso));
    const cuerpo = $('ed-niveles');
    cuerpo.replaceChildren();
    const q = (i) => r.perfil[i].qz;
    caso.filas.forEach((f, i) => {
      cuerpo.append(celdas(document.createElement('tr'), [
        fmt(f.z, 2), fmt(q(i), 2), fmt(f.A, 2), fmt(f.Fbar / 1000, 2), fmt(f.Fsot / 1000, 2), fmt(f.F / 1000, 2), fmt(f.FE / 1000, 2), fmt(caso.cortante[i] / 1000, 1),
      ], ['num', 'num', 'num', 'num empuje', 'num succion', 'num', 'num', 'num']));
    });
  }

  function pintarLaterales(r) {
    const cuerpo = $('ed-laterales');
    cuerpo.replaceChildren();
    for (const lc of r.lateralesYCubierta) {
      for (const z of lc.laterales) {
        cuerpo.append(celdas(document.createElement('tr'), [`${lc.theta}°`, 'Muros laterales', `${fmt(z.desde, 2)} a ${Number.isFinite(z.hasta) ? fmt(z.hasta, 2) : 'el final'}`, fmt(z.Cpe, 2), fmt(z.pe, 2)], ['', '', '', 'num', 'num succion']));
      }
      for (const z of lc.cubierta) {
        cuerpo.append(celdas(document.createElement('tr'), [`${lc.theta}°`, 'Cubierta (casos 1 y 2)', `${fmt(z.desde, 2)} a ${Number.isFinite(z.hasta) ? fmt(z.hasta, 2) : 'el final'}`, `${fmt(z.caso1, 2)}; ${fmt(z.caso2, 2)}`, `${fmt(z.pe1, 2)}; ${fmt(z.pe2, 2)}`], ['', '', '', 'num', 'num succion']));
      }
    }
  }

  // ───────────── Excel ─────────────

  function excel() {
    if (!ultimo) return;
    const v = V.interfaz.ultimoViento;
    const titulo = $('pres-titulo').value.trim() || 'Edificio';
    const pr = { titulo, responsable: $('pres-responsable').value.trim(), fecha: new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }),
      e: ultimo.e, r: ultimo.r, entradas: v.entradas, resultado: { ...v.resultado, G: ultimo.r.G }, sitio: v.sitio };
    V.interfaz.descargar(V.interfaz.nombreArchivo(`Tablas edificio ${titulo}`, 'xlsx'), V.libros.edificio(pr), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }

  // ───────────── CSV para el programa de análisis ─────────────

  function csv() {
    if (!ultimo) return;
    const { e, r } = ultimo;
    const lineas = [
      `# Fuerzas estáticas equivalentes por nivel, MDOC CFE Diseño por Viento 2020, inciso 4.4 (app de viento ${V.VERSION})`,
      `# H = ${e.H} m; B = ${e.B} m; D = ${e.D} m; VR = ${e.VR} km/h; categoría ${e.categoria}; FT = ${e.FT}; G = ${r.G.toFixed(4)}`,
      '# Fuerzas en kN, positivas en la dirección del viento para la neta; barlovento y sotavento con su signo (empuje +, succión -)',
      'theta,Cpi,z_m,area_m2,qz_Pa,F_barlovento_kN,F_sotavento_kN,F_neta_kN,F_neta_estatica_kN,cortante_kN',
    ];
    for (const d of r.direcciones) {
      for (const c of d.casos) {
        c.filas.forEach((f, i) => {
          lineas.push([d.theta, c.Cpi, f.z, f.A.toFixed(3), r.perfil[i].qz.toFixed(3), (f.Fbar / 1000).toFixed(4), (f.Fsot / 1000).toFixed(4), (f.F / 1000).toFixed(4), (f.FE / 1000).toFixed(4), (c.cortante[i] / 1000).toFixed(3)].join(','));
        });
      }
    }
    const titulo = ($('pres-titulo').value.trim() || 'Edificio').replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'Edificio';
    const url = URL.createObjectURL(new Blob([lineas.join('\r\n') + '\r\n'], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `Fuerzas por nivel ${titulo}.csv`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  // ───────────── Ventana de visualización ─────────────

  const dialogo = { giro: -35, elev: 18, arrastre: null, abierto: false, vista: 'cargas', mezcla: 1, objetivo: 1, sim: null, simClave: '', t: 0, jugando: true, velocidad: 1, cuadro: 0, ultimoT: 0, particulas: [], semilla: 7 };

  function abrirDialogo() {
    if (!ultimo) return;
    const dlg = $('dlg-edificio');
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
    dialogo.abierto = true;
    dialogo.jugando = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    $('ed-play').textContent = dialogo.jugando ? 'Pausa' : 'Reproducir';
    ajustarLienzo();
    elegirVista(dialogo.vista);
    dialogo.ultimoT = performance.now();
    cancelAnimationFrame(dialogo.cuadro);
    dialogo.cuadro = requestAnimationFrame(cuadro);
  }

  function cerrarDialogo() {
    const dlg = $('dlg-edificio');
    if (dlg.open) {
      if (typeof dlg.close === 'function') dlg.close();
      else dlg.removeAttribute('open');
    }
    dialogo.abierto = false;
    cancelAnimationFrame(dialogo.cuadro);
  }

  function ajustarLienzo() {
    const c = $('ed-lienzo');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const ancho = Math.max(320, c.clientWidth || 900);
    const alto = Math.round(ancho * (ancho < 600 ? 1.25 : 0.58));
    c.width = Math.round(ancho * dpr);
    c.height = Math.round(alto * dpr);
    c.style.height = `${alto}px`;
    dialogo.dpr = dpr;
  }

  function elegirVista(v) {
    dialogo.vista = v;
    for (const b of document.querySelectorAll('#ed-pestanas button')) b.setAttribute('aria-pressed', String(b.dataset.vista === v));
    $('ed-ctrl-cargas').hidden = v !== 'cargas';
    $('ed-ctrl-dinamico').hidden = v !== 'dinamico';
    if (v === 'dinamico') prepararSimulacion();
    if (v === 'vortices') prepararVortices();
    dibujar();
  }

  function direccionActual() {
    return ultimo.r.direcciones[Number($('ed-v-theta').value) === 90 ? 1 : 0];
  }

  function prepararSimulacion() {
    if (!ultimo || !dialogo.abierto) return;
    const { e, r } = ultimo;
    const d = direccionActual();
    const servicio = $('ed-v-viento').value === 'servicio';
    const VR = servicio ? e.VRserv : e.VR;
    const clave = JSON.stringify([e, d.theta, servicio, dialogo.semilla]);
    if (dialogo.simClave === clave) return;
    const fr = servicio ? d.servicio : d;
    const perfil = r.perfil.map((p) => ({ z: p.z, Vm: V.dinamico.velocidadMedia({ VR, FT: e.FT, z: p.z, categoria: e.categoria }) }));
    const sim = V.simulacion.responder({
      m: d.servicio.me, H: e.H, b: d.b, Ca: d.servicio.Ca, lambda: e.lambda, n: d.n, zeta: e.zeta, rho: 1.225,
      perfil, Vm: fr.Vm, Iv: fr.Iv, L: fr.L, semilla: dialogo.semilla,
    });
    // Referencia del MDOC con el mismo viento: σ y pico de aceleración (B.11 a B.13)
    const R = Math.sqrt(fr.R2);
    const x = Math.sqrt(2 * Math.log(d.n * 600));
    const kpA = x + 0.6 / x;
    const sigmaMdoc = (1.225 * d.b * d.servicio.Ca * fr.Vm * fr.Vm * fr.Iv * R * d.servicio.Kb) / d.servicio.me;
    dialogo.sim = { ...sim, perfil, VR, servicio, sigmaMdoc, picoMdoc: kpA * sigmaMdoc, limite: d.servicio.limite, H: e.H, d };
    dialogo.simClave = clave;
    dialogo.t = 0;
    dialogo.particulas = [];
  }

  function cuadro(ahora) {
    if (!dialogo.abierto) return;
    const dt = Math.min((ahora - dialogo.ultimoT) / 1000, 0.1);
    dialogo.ultimoT = ahora;
    // transición suave entre estático y dinámico
    if (dialogo.mezcla !== dialogo.objetivo) {
      const paso = dt * 2.5;
      dialogo.mezcla = dialogo.objetivo > dialogo.mezcla ? Math.min(dialogo.objetivo, dialogo.mezcla + paso) : Math.max(dialogo.objetivo, dialogo.mezcla - paso);
    }
    if (dialogo.vista === 'vortices' && dialogo.lbm) V.lbm.avanzar(dialogo.lbm, 6);
    if (dialogo.vista === 'dinamico' && dialogo.jugando && dialogo.sim) {
      const dur = dialogo.sim.t.length * dialogo.sim.dt;
      dialogo.t = (dialogo.t + dt * dialogo.velocidad) % dur;
    }
    dibujar(dt);
    dialogo.cuadro = requestAnimationFrame(cuadro);
  }

  // ───────────── Dibujo ─────────────

  const COLOR = { tinta: '#1d2330', suave: '#5b6475', linea: '#d9dde5', empuje: '#1d4f91', succion: '#c2410c', estatico: '#9aa3b2', edificio: '#e8ecf2', limite: '#b42318', ok: '#1f7a4d' };

  function dibujar(dt = 0) {
    if (!ultimo || !dialogo.abierto) return;
    const c = $('ed-lienzo');
    const g = c.getContext('2d');
    const dpr = dialogo.dpr || 1;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = c.width / dpr, Hc = c.height / dpr;
    g.clearRect(0, 0, W, Hc);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, W, Hc);
    g.font = '12px system-ui, sans-serif';
    if (dialogo.vista === 'cargas') dibujarCargas(g, W, Hc);
    else if (dialogo.vista === 'vortices') dibujarVortices(g, W, Hc);
    else dibujarDinamico(g, W, Hc, dt);
  }

  function flecha(g, x0, y, x1, color, ancho = 1.6) {
    const L = x1 - x0;
    if (Math.abs(L) < 1) return;
    const s = Math.sign(L), punta = Math.min(7, Math.abs(L) * 0.45);
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = ancho;
    g.beginPath();
    g.moveTo(x0, y);
    g.lineTo(x1 - s * punta, y);
    g.stroke();
    g.beginPath();
    g.moveTo(x1, y);
    g.lineTo(x1 - s * punta, y - punta * 0.55);
    g.lineTo(x1 - s * punta, y + punta * 0.55);
    g.closePath();
    g.fill();
  }

  /** Distribución de áreas: en celular las gráficas van abajo del edificio. */
  function zonas(W, Hc) {
    const vertical = W < 600;
    if (vertical) return { edif: { x: 10, y: 34, w: W - 20, h: Hc * 0.52 }, graf: { x: 10, y: 60 + Hc * 0.55, w: W - 20, h: Hc * 0.42 - 60 } };
    return { edif: { x: 16, y: 34, w: W * 0.5, h: Hc - 60 }, graf: { x: W * 0.53, y: 34, w: W * 0.45, h: Hc - 60 } };
  }

  function dibujarCargas(g, W, Hc) {
    const { e, r } = ultimo;
    const d = direccionActual();
    const caso = d.casos[Number($('ed-v-caso').value)] || d.casos[0];
    const k = dialogo.mezcla; // 0 = estático, 1 = dinámico
    const { edif, graf } = zonas(W, Hc);
    // fuerza neta por metro de altura en cada nivel, mezclando estático y dinámico
    const filas = caso.filas.map((f) => {
      const h = Math.max(f.A / d.b, 1e-9);
      return { z: f.z, F: (f.FE + (f.F - f.FE) * k) / h };
    });
    const maxF = Math.max(...caso.filas.map((f) => Math.max(Math.abs(f.F), Math.abs(f.FE)) / Math.max(f.A / d.b, 1e-9)));
    const kCaso = d.casos.indexOf(caso);
    const modelo = V.edificio3d.carasEdificio(e, r, { theta: d.theta, k: kCaso, mezcla: k });
    const maxP = Math.max(...V.edificio3d.carasEdificio(e, r, { theta: d.theta, k: kCaso, mezcla: 1 }).caras.map((c) => Math.abs(c.valor)));
    const paso = Math.max(1, Math.ceil(filas.length / 22));
    const flechas = filas.filter((_, i) => i % paso === 0 || i === filas.length - 1).map((f) => ({ ...f, despl: 0 }));
    V.edificio3d.dibujar(g, { x: edif.x, y: edif.y + 6, w: edif.w, h: edif.h - 46 }, modelo, { theta: d.theta, giro: dialogo.giro, elevacion: dialogo.elev, max: maxP, flechas, maxF });
    g.fillStyle = COLOR.tinta;
    g.font = '600 13px system-ui, sans-serif';
    g.textAlign = 'left';
    g.fillText(`Viento a ${d.theta}° →   ${k > 0.5 ? 'Análisis dinámico (4.4)' : 'Análisis estático (4.3)'}`, edif.x, 18);
    leyendaColores(g, edif.x, edif.y + edif.h - 30, Math.min(260, edif.w - 10), maxP);
    g.font = '12px system-ui, sans-serif';
    g.fillStyle = COLOR.suave;
    const fTop = filas[filas.length - 1];
    g.fillText(`Flechas: fuerza neta por metro de altura; azotea ${fmt(fTop.F / 1000, 1)} kN/m. Arrastra para girar.`, edif.x, edif.y + edif.h + 2, edif.w);

    // gráficas: presión exterior de barlovento, cortante y momento (estático gris, dinámico azul)
    const n = 3, sep = 12;
    const anchoG = (graf.w - sep * (n - 1)) / n;
    const zs = caso.filas.map((f) => f.z);
    const presE = caso.filas.map((f) => f.pe);
    const presD = caso.filas.map((f) => f.pe * d.amplif);
    const cortE = acumular(caso.filas.map((f) => f.FE));
    const cortD = caso.cortante;
    const momE = momentos(caso.filas.map((f) => f.FE), zs);
    const momD = momentos(caso.filas.map((f) => f.F), zs);
    const corto = anchoG < 150;
    const series = [
      [corto ? 'Presión (Pa)' : 'Presión de barlovento (Pa)', presE, presD, 1],
      ['Cortante (kN)', cortE, cortD, 1e-3],
      ['Momento (MN·m)', momE, momD, 1e-6],
    ];
    series.forEach(([titulo, sE, sD, f], j) => {
      const gx = graf.x + j * (anchoG + sep);
      grafica(g, { x: gx, y: graf.y, w: anchoG, h: graf.h }, titulo, zs, sE.map((v) => v * f), sD.map((v) => v * f), k, e.H);
    });
  }

  function leyendaColores(g, x, y, w, max) {
    for (let i = 0; i < w; i++) {
      g.fillStyle = V.vista3d.colorPresion(-max + (2 * max * i) / w, max);
      g.fillRect(x + i, y, 1, 10);
    }
    g.strokeStyle = COLOR.linea;
    g.strokeRect(x, y, w, 10);
    g.font = '11px system-ui, sans-serif';
    g.fillStyle = COLOR.suave;
    g.textAlign = 'left';
    g.fillText(`${fmt(-max, 0)} Pa succión`, x, y + 22);
    g.textAlign = 'right';
    g.fillText(`${fmt(max, 0)} Pa empuje`, x + w, y + 22);
    g.textAlign = 'left';
  }

  const acumular = (F) => {
    const s = new Array(F.length);
    let a = 0;
    for (let i = F.length - 1; i >= 0; i--) s[i] = a += F[i];
    return s;
  };
  function momentos(F, z) {
    return z.map((zi) => F.reduce((m, Fk, k) => (z[k] > zi ? m + Fk * (z[k] - zi) : m), 0));
  }

  function grafica(g, caja, titulo, z, sE, sD, k, H) {
    const max = Math.max(...sE.map(Math.abs), ...sD.map(Math.abs)) || 1;
    const x0 = caja.x + 4, y0 = caja.y + 20, w = caja.w - 8, h = caja.h - (caja.w < 158 ? 58 : 44);
    g.fillStyle = COLOR.tinta;
    g.font = '600 12px system-ui, sans-serif';
    g.textAlign = 'left';
    g.fillText(titulo, caja.x, caja.y + 10);
    g.font = '11px system-ui, sans-serif';
    g.strokeStyle = COLOR.linea;
    g.lineWidth = 1;
    g.strokeRect(x0, y0, w, h);
    const px = (v) => x0 + (v / max) * (w - 4);
    const py = (zi) => y0 + h - (zi / H) * h;
    const linea = (s, color, discontinua) => {
      g.strokeStyle = color;
      g.lineWidth = 2;
      g.setLineDash(discontinua ? [4, 3] : []);
      g.beginPath();
      s.forEach((v, i) => (i ? g.lineTo(px(v), py(z[i])) : g.moveTo(px(v), py(z[i]))));
      g.stroke();
      g.setLineDash([]);
    };
    linea(sE, COLOR.estatico, true);
    linea(sE.map((v, i) => v + (sD[i] - v) * k), COLOR.empuje, false);
    g.fillStyle = COLOR.suave;
    g.textAlign = 'right';
    g.fillText(fmt(max, max >= 100 ? 0 : 1), x0 + w, y0 + h + 13);
    g.textAlign = 'left';
    g.fillText('0', x0, y0 + h + 13);
    const iD = sD.reduce((im, v, i) => (Math.abs(v) > Math.abs(sD[im]) ? i : im), 0);
    const angosta = w < 150;
    g.fillStyle = COLOR.empuje;
    g.fillText(`${fmt(sD[iD], Math.abs(sD[iD]) >= 100 ? 0 : 1)} din.`, x0, y0 + h + 26);
    g.fillStyle = COLOR.estatico;
    g.textAlign = angosta ? 'left' : 'right';
    g.fillText(`${fmt(sE[iD], Math.abs(sE[iD]) >= 100 ? 0 : 1)} est.`, angosta ? x0 : x0 + w, y0 + h + (angosta ? 39 : 26));
    g.textAlign = 'left';
  }

  // ───────────── Vórtices en planta (Lattice Boltzmann 2D, ilustración) ─────────────

  function prepararVortices() {
    if (!ultimo || !dialogo.abierto) return;
    const d = direccionActual();
    const clave = JSON.stringify([d.b, d.d]);
    if (dialogo.lbmClave === clave) return;
    const b = 14;
    const dd = Math.max(4, Math.min(40, Math.round((b * d.d) / d.b)));
    dialogo.lbm = V.lbm.crear({ nx: 200, ny: 80, b, d: dd, Re: 120 });
    dialogo.lbmClave = clave;
  }

  function dibujarVortices(g, W, Hc) {
    const s = dialogo.lbm;
    if (!s) return;
    const d = direccionActual();
    const vertical = W < 600;
    const zona = vertical ? { x: 10, y: 34, w: W - 20, h: (W - 20) * (s.ny / s.nx) } : { x: 16, y: 34, w: W * 0.62, h: W * 0.62 * (s.ny / s.nx) };
    const vort = V.lbm.vorticidad(s);
    if (!dialogo.lbmImg || dialogo.lbmImg.width !== s.nx) {
      dialogo.lbmLienzo = document.createElement('canvas');
      dialogo.lbmLienzo.width = s.nx;
      dialogo.lbmLienzo.height = s.ny;
      dialogo.lbmImg = dialogo.lbmLienzo.getContext('2d').createImageData(s.nx, s.ny);
    }
    const img = dialogo.lbmImg.data;
    const escala = 0.012;
    for (let c = 0; c < s.N; c++) {
      const o = c * 4;
      if (s.solido[c]) {
        img[o] = 120; img[o + 1] = 128; img[o + 2] = 140; img[o + 3] = 255;
        continue;
      }
      const t = Math.max(-1, Math.min(1, vort[c] / escala));
      const base = [248, 249, 251];
      const col = t >= 0 ? [29, 79, 145] : [194, 65, 12];
      const a = Math.abs(t);
      img[o] = base[0] + (col[0] - base[0]) * a;
      img[o + 1] = base[1] + (col[1] - base[1]) * a;
      img[o + 2] = base[2] + (col[2] - base[2]) * a;
      img[o + 3] = 255;
    }
    dialogo.lbmLienzo.getContext('2d').putImageData(dialogo.lbmImg, 0, 0);
    g.imageSmoothingEnabled = true;
    g.drawImage(dialogo.lbmLienzo, 0, 0, s.nx - 3, s.ny, zona.x, zona.y, zona.w, zona.h); // sin las columnas de la salida
    g.strokeStyle = COLOR.linea;
    g.strokeRect(zona.x, zona.y, zona.w, zona.h);
    g.fillStyle = COLOR.tinta;
    g.font = '600 13px system-ui, sans-serif';
    g.textAlign = 'left';
    g.fillText(`Planta: viento a ${d.theta}° →  estela de vórtices detrás de la fachada de ${fmt(d.b, 1)} m`, zona.x, 18);
    g.font = '12px system-ui, sans-serif';
    g.fillStyle = COLOR.suave;
    g.fillText('Azul: giro antihorario; naranja: giro horario. Flujo 2D ilustrativo (Lattice Boltzmann, Re = 120).', zona.x, zona.y + zona.h + 16, zona.w);
    if (s.pasos < 3000) g.fillText('La estela tarda unos segundos en formarse…', zona.x, zona.y + zona.h + 31, zona.w);

    // Cifras del MDOC (inciso 4.4.9)
    const v = d.vortices;
    const St = V.datos.tabla445prisma.St;
    const fV = (St * v.VmH) / d.b;
    const tx = vertical ? zona.x : zona.x + zona.w + 18;
    let ty = vertical ? zona.y + zona.h + 56 : zona.y + 6;
    const tw = vertical ? W - 20 : W - tx - 12;
    const lineas = [
      ['Inciso 4.4.9 del MDOC', 'titulo'],
      [`Strouhal de sección cuadrada: St = ${St}`, ''],
      [`Viento medio en la azotea: V'D(H) = ${fmt(v.VmH, 2)} m/s`, ''],
      [`Frecuencia de desprendimiento a esa velocidad: St V'D(H) / b = ${fmt(fV, 3)} Hz`, ''],
      [`Frecuencia del edificio perpendicular al viento: n1,y = ${fmt(d.nT, 3)} Hz`, ''],
      [`Resuena cuando el viento llega a Vcrít = b n1,y / St = ${fmt(v.Vcrit, 2)} m/s`, ''],
      [v.desprecia ? `V'D(H) < 0.8 Vcrít = ${fmt(0.8 * v.Vcrit, 2)} m/s: los vórtices se desprecian` : `V'D(H) >= 0.8 Vcrít = ${fmt(0.8 * v.Vcrit, 2)} m/s: hay fuerza transversal de ${fmt(v.FwH / 1000, 1)} kN/m en la azotea`, v.desprecia ? 'ok' : 'mal'],
      ['En la simulación el St sale de 0.14 a 0.15 (sección cuadrada a bajo Reynolds); el MDOC usa 0.12, que da una Vcrít menor, del lado conservador.', ''],
    ];
    for (const [t, tipo] of lineas) {
      g.font = tipo === 'titulo' ? '600 12px system-ui, sans-serif' : '12px system-ui, sans-serif';
      g.fillStyle = tipo === 'ok' ? COLOR.ok : tipo === 'mal' ? COLOR.limite : tipo === 'titulo' ? COLOR.tinta : COLOR.suave;
      ty = textoEnRenglones(g, t, tx, ty, tw) + 4;
    }
  }

  function textoEnRenglones(g, texto, x, y, ancho) {
    const palabras = texto.split(' ');
    let linea = '';
    for (const p of palabras) {
      const prueba = linea ? `${linea} ${p}` : p;
      if (g.measureText(prueba).width > ancho && linea) {
        g.fillText(linea, x, y + 12);
        y += 15;
        linea = p;
      } else linea = prueba;
    }
    if (linea) {
      g.fillText(linea, x, y + 12);
      y += 15;
    }
    return y;
  }

  function dibujarDinamico(g, W, Hc, dt) {
    const s = dialogo.sim;
    if (!s) return;
    const { e } = ultimo;
    const { edif, graf } = zonas(W, Hc);
    const i = Math.min(s.t.length - 1, Math.floor(dialogo.t / s.dt));
    const q = s.q[i], a = s.a[i], u = s.u[i];
    const d = s.d;
    const { r } = ultimo;
    const amp = (0.05 * e.H) / Math.max(s.qPico, 1e-6); // el pico de la simulación se ve como 5 % de la altura
    const factor = amp;
    const despl = (z) => q * amp * Math.pow(Math.max(z, 0) / e.H, e.lambda);
    const Vtop = s.perfil[s.perfil.length - 1].Vm;
    const vel = (zm) => {
      let j = 1;
      while (j < s.perfil.length - 1 && s.perfil[j].z < zm) j++;
      const p0 = s.perfil[j - 1], p1 = s.perfil[j];
      const t = (zm - p0.z) / Math.max(p1.z - p0.z, 1e-9);
      return p0.Vm + (p1.Vm - p0.Vm) * Math.min(Math.max(t, 0), 1);
    };
    // partículas de viento en 3D (ilustración del perfil de velocidades, no es un cálculo de flujo)
    const margen = Math.max(e.B, e.D) * 0.9;
    const largoTotal = d.d + 2 * margen;
    while (dialogo.particulas.length < 140) dialogo.particulas.push({ s: -margen + Math.random() * largoTotal, t: -0.4 * d.b + Math.random() * 1.8 * d.b, z: Math.random() * e.H * 1.1 });
    const escala = largoTotal / Math.max(Vtop, 1) / 6; // en la azotea una partícula cruza en unos 6 s
    for (const p of dialogo.particulas) {
      const v = vel(Math.min(p.z, e.H * 1.1)) * (1 + (u / Math.max(Vtop, 1)) * 1.5);
      p.largo = (v / Math.max(Vtop, 1)) * margen * 0.18;
      p.alfa = 0.2 + 0.4 * (v / Math.max(Vtop, 1));
      if (dialogo.jugando) p.s += v * escala * dt * Math.min(dialogo.velocidad, 3);
      const dentro = p.z < e.H && p.t > 0 && p.t < d.b;
      if ((dentro && p.s + p.largo > 0 && p.s < d.d) || p.s > d.d + margen) {
        p.s = -margen;
        p.t = -0.4 * d.b + Math.random() * 1.8 * d.b;
        p.z = Math.random() * e.H * 1.1;
      }
    }
    const modelo = V.edificio3d.carasEdificio(e, r, { theta: d.theta, k: 0, mezcla: 1, despl });
    const maxP = Math.max(...modelo.caras.map((c) => Math.abs(c.valor)));
    V.edificio3d.dibujar(g, { x: edif.x, y: edif.y + 50, w: edif.w, h: edif.h - 70 }, modelo, { theta: d.theta, giro: dialogo.giro, elevacion: dialogo.elev, max: maxP, particulas: dialogo.particulas });

    g.fillStyle = COLOR.tinta;
    g.font = '600 13px system-ui, sans-serif';
    g.textAlign = 'left';
    g.fillText(`Viento a ${d.theta}°, VR = ${fmt(s.VR, 1)} km/h (${s.servicio ? 'servicio' : 'diseño'})  →`, edif.x, 18);
    g.font = '12px system-ui, sans-serif';
    g.fillStyle = COLOR.suave;
    const lineasTexto = [
      `t = ${fmt(dialogo.t, 1)} s de 600 s;  velocidad ×${dialogo.velocidad}`,
      `Azotea: ${fmt(q * 100, 1)} cm (medio ${fmt(s.qMedia * 100, 1)} cm); desplazamientos dibujados ×${fmt(factor, 0)}`,
      `Ráfaga a ${fmt(0.6 * e.H, 0)} m: ${u >= 0 ? '+' : ''}${fmt(u, 1)} m/s sobre ${fmt(vel(0.6 * e.H), 1)} m/s`,
    ];
    lineasTexto.forEach((t, k) => g.fillText(t, edif.x, edif.y + 6 + k * 15, edif.w));

    // gráfica de aceleración de la azotea en mili-g, últimos 60 s
    const ventana = 60;
    const gx = graf.x, gy = graf.y + 18, gw = graf.w - 6, gh = graf.h - 70;
    const miliG = (v) => (v / 9.81) * 1000;
    const lim = s.limite, pico = miliG(s.picoMdoc);
    const maxY = Math.max(lim, pico, miliG(s.aPico)) * 1.15;
    g.fillStyle = COLOR.tinta;
    g.font = '600 12px system-ui, sans-serif';
    g.fillText('Aceleración en la azotea (mili-g)', gx, graf.y + 8);
    g.font = '11px system-ui, sans-serif';
    g.strokeStyle = COLOR.linea;
    g.strokeRect(gx, gy, gw, gh);
    const py = (v) => gy + gh / 2 - (v / maxY) * (gh / 2);
    const hLinea = (v, color, texto) => {
      g.strokeStyle = color;
      g.setLineDash([5, 4]);
      g.beginPath();
      g.moveTo(gx, py(v));
      g.lineTo(gx + gw, py(v));
      g.moveTo(gx, py(-v));
      g.lineTo(gx + gw, py(-v));
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = color;
      g.fillText(texto, gx + 4, py(v) - 3);
    };
    hLinea(lim, COLOR.limite, `límite Tabla B.4: ${fmt(lim, 2)}`);
    hLinea(pico, COLOR.empuje, `pico MDOC (B.11): ${fmt(pico, 2)}`);
    const i0 = Math.max(0, i - Math.round(ventana / s.dt));
    g.strokeStyle = COLOR.tinta;
    g.lineWidth = 1.2;
    g.beginPath();
    const salto = Math.max(1, Math.floor((i - i0) / gw));
    for (let k = i0; k <= i; k += salto) {
      const x = gx + ((k - i0) / Math.max(1, Math.round(ventana / s.dt))) * gw;
      const y = py(miliG(s.a[k]));
      if (k === i0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    g.fillStyle = COLOR.suave;
    const resumen = [
      `Ahora: ${fmt(miliG(a), 2)} mili-g.  Desviación estándar: simulación ${fmt(miliG(s.sigmaA), 2)}, MDOC (B.13) ${fmt(miliG(s.sigmaMdoc), 2)}`,
      `Pico de esta ráfaga de 10 min: ${fmt(miliG(s.aPico), 2)} mili-g; el MDOC da el pico esperado: ${fmt(pico, 2)}`,
      'Ilustración con el espectro del MDOC (4.4.10); las cifras de diseño son las del manual.',
    ];
    resumen.forEach((t, k) => g.fillText(t, gx, gy + gh + 16 + k * 15, gw));
  }

  // ───────────── Ejemplo 5 del MDOC ─────────────

  function cargarEjemplo5() {
    const poner = (id, v) => {
      const el = $(id);
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    poner('ciudad', 'Mérida, Yuc.');
    poner('grupo', 'B');
    poner('categoria', '3');
    poner('topografia', 'normal');
    vrservAuto = true;
    const datos = { 'ed-H': 183, 'ed-B': 46, 'ed-D': 30, 'ed-he': 3, 'ed-n0': 0.25, 'ed-n90': 0.25, 'ed-material': 'acero', 'ed-zeta': 0.008, 'ed-densidad': 160, 'ed-lambda': '0.6', 'ed-uso': 'oficinas' };
    for (const [id, v] of Object.entries(datos)) $(id).value = v;
    actualizarVrServicio();
    $('ed-aviso').textContent = 'Datos del Ejemplo de aplicación 5 del MDOC (edificio de 61 niveles en Mérida). El ejemplo redondea G a 1.05 y otros valores intermedios; la app no redondea, así que sus resultados difieren menos de 0.5 %.';
    $('ed-aviso').hidden = false;
  }

  // ───────────── Inicio ─────────────

  V.interfaz.iniciarEdificio = function () {
    for (const id of ['ed-H', 'ed-B', 'ed-D', 'ed-he', 'ed-n0', 'ed-n90', 'ed-zeta', 'ed-densidad', 'ed-lambda', 'ed-uso']) {
      $(id).addEventListener('input', calcular);
      $(id).addEventListener('change', calcular);
    }
    $('ed-material').addEventListener('change', () => {
      const t = V.datos.tabla443[$('ed-material').value];
      if (t) $('ed-zeta').value = t.zeta;
      $('ed-zeta').readOnly = Boolean(t);
      calcular();
    });
    $('ed-vrserv').addEventListener('input', () => {
      vrservAuto = false;
      $('ed-vrserv-fuente').textContent = 'Capturada por ti.';
      calcular();
    });
    for (const id of ['ciudad', 'lat', 'lon']) {
      $(id).addEventListener('change', () => {
        vrservAuto = true;
        actualizarVrServicio();
      });
    }
    document.addEventListener('viento-actualizado', calcular);
    $('ed-niv-theta').addEventListener('change', pintarNiveles);
    $('ed-niv-caso').addEventListener('change', pintarNiveles);
    $('ed-csv').addEventListener('click', csv);
    $('ed-excel').addEventListener('click', excel);
    $('ed-ejemplo5').addEventListener('click', cargarEjemplo5);
    $('ed-ver').addEventListener('click', abrirDialogo);
    $('ed-cerrar').addEventListener('click', cerrarDialogo);
    $('dlg-edificio').addEventListener('close', () => {
      dialogo.abierto = false;
      cancelAnimationFrame(dialogo.cuadro);
    });
    for (const b of document.querySelectorAll('#ed-pestanas button')) b.addEventListener('click', () => elegirVista(b.dataset.vista));
    $('ed-v-theta').addEventListener('change', () => (dialogo.vista === 'dinamico' ? prepararSimulacion() : dialogo.vista === 'vortices' ? prepararVortices() : null));
    $('ed-v-caso').addEventListener('change', () => dibujar());
    $('ed-v-viento').addEventListener('change', prepararSimulacion);
    $('ed-v-modo').addEventListener('click', () => {
      dialogo.objetivo = dialogo.objetivo === 1 ? 0 : 1;
      $('ed-v-modo').textContent = dialogo.objetivo === 1 ? 'Ver estático' : 'Ver dinámico';
    });
    $('ed-play').addEventListener('click', () => {
      dialogo.jugando = !dialogo.jugando;
      $('ed-play').textContent = dialogo.jugando ? 'Pausa' : 'Reproducir';
    });
    $('ed-otra').addEventListener('click', () => {
      dialogo.semilla = (dialogo.semilla * 7919 + 13) % 100003;
      prepararSimulacion();
    });
    $('ed-vel').addEventListener('change', () => (dialogo.velocidad = Number($('ed-vel').value)));
    window.addEventListener('resize', () => dialogo.abierto && ajustarLienzo());
    const lienzo = $('ed-lienzo');
    lienzo.style.touchAction = 'none';
    lienzo.addEventListener('pointerdown', (ev) => {
      dialogo.arrastre = { x: ev.clientX, y: ev.clientY, giro: dialogo.giro, elev: dialogo.elev };
      lienzo.setPointerCapture(ev.pointerId);
    });
    lienzo.addEventListener('pointermove', (ev) => {
      const a = dialogo.arrastre;
      if (!a) return;
      dialogo.giro = a.giro + (ev.clientX - a.x) * 0.5;
      dialogo.elev = Math.max(0, Math.min(85, a.elev + (ev.clientY - a.y) * 0.4));
      dibujar();
    });
    const soltar = () => (dialogo.arrastre = null);
    lienzo.addEventListener('pointerup', soltar);
    lienzo.addEventListener('pointercancel', soltar);
    if (V.datos.tabla443[$('ed-material').value]) $('ed-zeta').readOnly = true;
    actualizarVrServicio();
  };

  V.interfaz.ultimoEdificio = () => ultimo;
  V.interfaz.estadoDialogoEdificio = () => ({ abierto: dialogo.abierto, vista: dialogo.vista, t: dialogo.t, lbmPasos: dialogo.lbm ? dialogo.lbm.pasos : 0, sim: dialogo.sim && { sigmaA: dialogo.sim.sigmaA, sigmaMdoc: dialogo.sim.sigmaMdoc, aPico: dialogo.sim.aPico, picoMdoc: dialogo.sim.picoMdoc } });
})(globalThis.Viento = globalThis.Viento || {});
