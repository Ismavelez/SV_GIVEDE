// Navegación de la página (versión 0.10.0): menú lateral con el sitio y los tipos de estructura, pasos dentro de cada
// estructura y una dirección por pantalla (#sitio, #naves/presiones, #edificio, ...). Funciona sin servidor: solo
// cambia la parte después de #, así que el botón Atrás del navegador y los enlaces directos funcionan.
//
// Cada <section> de la página lleva data-ruta con la pantalla a la que pertenece. Con #todo se ven todas a la vez
// (para imprimir la página completa y para las pruebas de interfaz). Las secciones fuera de la pantalla actual llevan
// el atributo data-fuera-de-ruta, que el CSS oculta.

(function (V) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const fmt = (x, d = 2) => (Number.isFinite(x) ? x.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');

  /** Estructuras del menú. Las que tienen pasos se recorren con la barra de pasos; estado = sello de validación. */
  const ESTRUCTURAS = [
    {
      id: 'naves', titulo: 'Naves y construcciones cerradas', inciso: '4.3.5.1 y 4.3.5.2', sello: 'Validado con el Sistema Viento y SAP2000', estado: 'ok',
      pasos: [
        { id: 'presiones', titulo: 'Geometría y presiones' },
        { id: 'recubrimientos', titulo: 'Recubrimientos y anclajes' },
        { id: 'presentacion', titulo: '3D, memoria y SAP2000' },
      ],
    },
    {
      id: 'multiples', titulo: 'Naves de claros múltiples', inciso: '4.3.5.3', sello: 'Validado con el Sistema Viento y SAP2000', estado: 'ok',
      pasos: [
        { id: 'presiones', titulo: 'Geometría y presiones' },
        { id: 'recubrimientos', titulo: 'Recubrimientos y anclajes' },
        { id: 'presentacion', titulo: 'Memoria, Excel y SAP2000' },
      ],
    },
    {
      id: 'aislados', titulo: 'Cubiertas aisladas y toldos', inciso: '4.3.5.5 y 4.3.5.6', sello: 'Validado con el Sistema Viento y SAP2000', estado: 'ok',
      pasos: [
        { id: 'presiones', titulo: 'Geometría y presiones' },
        { id: 'presentacion', titulo: 'Memoria, Excel y SAP2000' },
      ],
    },
    {
      id: 'letreros', titulo: 'Letreros y muros aislados', inciso: '4.3.5.8', sello: 'Validado con el Sistema Viento y SAP2000', estado: 'ok',
      pasos: [
        { id: 'presiones', titulo: 'Geometría y presiones' },
        { id: 'presentacion', titulo: 'Memoria, Excel y SAP2000' },
      ],
    },
    {
      id: 'silos', titulo: 'Silos y tanques cilíndricos', inciso: '4.3.5.9', sello: 'Comparado con el Sistema Viento (4 diferencias de criterio documentadas)', estado: 'ok',
      pasos: [
        { id: 'presiones', titulo: 'Geometría y presiones' },
        { id: 'presentacion', titulo: 'Memoria y Excel' },
      ],
    },
    {
      id: 'chimeneas', titulo: 'Chimeneas y estructuras de soporte', inciso: '4.3.5.11 y 4.4', sello: 'Validado con el Sistema Viento y SAP2000', estado: 'ok',
      pasos: [
        { id: 'presiones', titulo: 'Geometría y fuerzas' },
        { id: 'presentacion', titulo: 'Memoria, Excel y SAP2000' },
      ],
    },
    {
      id: 'elementos', titulo: 'Elementos individuales y banderas', inciso: '4.3.5.10 y 4.3.5.14', sello: 'Comparado con el Sistema Viento (diferencias de criterio documentadas)', estado: 'ok',
      pasos: [
        { id: 'calculo', titulo: 'Datos y fuerzas' },
        { id: 'presentacion', titulo: 'Memoria y Excel' },
      ],
    },
    {
      id: 'torres', titulo: 'Torres y anuncios espectaculares', inciso: '4.3.5.12, 4.3.5.13 y 4.4.5', sello: 'Comparado con el Sistema Viento y SAP2000 (diferencias de criterio documentadas)', estado: 'ok',
      pasos: [
        { id: 'calculo', titulo: 'Datos y fuerzas' },
        { id: 'presentacion', titulo: 'Memoria, Excel y SAP2000' },
      ],
    },
    { id: 'edificio', titulo: 'Edificio alto', inciso: '4.4', sello: 'Validado con el Ejemplo 5 del MDOC', estado: 'ok', pasos: [] },
  ];
  /** Estructuras que vienen en la etapa 6 y en lo que falta de la 7 (aparecen en el menú, desactivadas). */
  const PROXIMAS = [];
  const OTRAS = { sitio: 'Sitio', validacion: 'Validación', acerca: 'Acerca de', todo: 'Todo en una página' };

  /** Normaliza la dirección: '' → sitio; 'naves' → su primer paso. Devuelve { ruta, estructura, paso }. */
  function resolver(hash) {
    const h = (hash || '').replace(/^#\/?/, '').trim();
    if (!h) return { ruta: 'sitio' };
    if (OTRAS[h]) return { ruta: h };
    const [id, pasoPedido] = h.split('/');
    const est = ESTRUCTURAS.find((x) => x.id === id);
    if (!est) return { ruta: 'sitio' };
    if (!est.pasos.length) return { ruta: est.id, estructura: est };
    const paso = est.pasos.find((p) => p.id === pasoPedido) || est.pasos[0];
    return { ruta: `${est.id}/${paso.id}`, estructura: est, paso };
  }

  function armarMenu() {
    const menu = $('menu-estructuras');
    menu.replaceChildren();
    for (const est of ESTRUCTURAS) {
      const a = document.createElement('a');
      a.href = `#${est.id}`;
      a.dataset.estructura = est.id;
      a.className = 'menu-item';
      a.innerHTML = '<span class="menu-titulo"></span><small class="sello"></small>';
      a.querySelector('.menu-titulo').textContent = est.titulo;
      a.querySelector('.sello').textContent = `Inciso ${est.inciso} · ${est.sello}`;
      a.querySelector('.sello').classList.add(est.estado);
      menu.append(a);
    }
    for (const t of PROXIMAS) {
      const s = document.createElement('span');
      s.className = 'menu-item proximo';
      s.textContent = `${t} (próximamente)`;
      menu.append(s);
    }
  }

  function armarPasos(sel) {
    const barra = $('pasos'), pie = $('pasos-pie');
    barra.replaceChildren();
    pie.replaceChildren();
    const est = sel.estructura;
    const hay = Boolean(est && est.pasos.length);
    barra.hidden = !hay;
    pie.hidden = !hay;
    if (!hay) return;
    const i = est.pasos.indexOf(sel.paso);
    est.pasos.forEach((p, k) => {
      const a = document.createElement('a');
      a.href = `#${est.id}/${p.id}`;
      a.textContent = `${k + 1}. ${p.titulo}`;
      if (k === i) a.setAttribute('aria-current', 'step');
      barra.append(a);
    });
    const boton = (paso, texto) => {
      const a = document.createElement('a');
      a.className = 'boton';
      a.href = `#${est.id}/${paso.id}`;
      a.textContent = texto;
      return a;
    };
    if (i > 0) pie.append(boton(est.pasos[i - 1], `← ${est.pasos[i - 1].titulo}`));
    if (i < est.pasos.length - 1) pie.append(boton(est.pasos[i + 1], `${est.pasos[i + 1].titulo} →`));
  }

  let rutaActual = null;

  function aplicar() {
    const sel = resolver(location.hash);
    const todo = sel.ruta === 'todo';
    for (const s of document.querySelectorAll('main section[data-ruta]')) {
      const rutas = s.dataset.ruta.split(' ');
      // Atributo propio (no hidden) para no pisar las secciones que se ocultan por otra razón, como Primeros pasos
      s.toggleAttribute('data-fuera-de-ruta', !todo && !rutas.includes(sel.ruta));
    }
    for (const a of document.querySelectorAll('#menu a')) {
      const destino = a.dataset.estructura || a.getAttribute('href').slice(1);
      const activo = sel.estructura ? destino === sel.estructura.id : destino === sel.ruta;
      if (activo) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    armarPasos(todo ? {} : sel);
    const titulo = sel.estructura ? sel.estructura.titulo + (sel.paso ? ` · ${sel.paso.titulo}` : '') : OTRAS[sel.ruta];
    document.title = `${titulo} · App de viento MDOC 2020`;
    if (rutaActual !== null && rutaActual !== sel.ruta) window.scrollTo(0, 0);
    rutaActual = sel.ruta;
    document.dispatchEvent(new CustomEvent('ruta-cambiada', { detail: sel }));
  }

  /** Resumen del sitio en el menú y en la pantalla del sitio; copia del error del sitio en las otras pantallas. */
  function resumirSitio() {
    const v = V.interfaz.ultimoViento;
    const caja = $('menu-sitio-resumen');
    const errorSitio = $('error');
    // El error de la cadena puede venir del sitio o de las alturas de la nave (he y H, en el paso 1 de Naves)
    const deNave = /Revisa los datos\. (he|H):/.test(errorSitio.textContent);
    const donde = deNave ? 'Corrígelo en las alturas de la nave (Naves, paso 1).' : 'Corrígelo en la pantalla Sitio.';
    for (const c of document.querySelectorAll('.error-sitio')) {
      c.textContent = errorSitio.hidden ? '' : `${errorSitio.textContent} ${donde}`;
      c.hidden = errorSitio.hidden;
    }
    $('error-donde').textContent = !errorSitio.hidden && deNave ? donde : '';
    if (!v) {
      caja.textContent = 'Datos del sitio incompletos o inválidos';
      caja.classList.add('falla');
      $('sitio-resumen').textContent = '';
      return;
    }
    caja.classList.remove('falla');
    const { entradas: e, resultado: r, sitio } = v;
    const lugar = sitio.nombre && !sitio.nombre.startsWith('Sitio ') ? sitio.nombre : sitio.lat != null ? `${fmt(sitio.lat, 4)}, ${fmt(sitio.lon, 4)}` : 'Sitio capturado';
    caja.textContent = '';
    const lineas = [lugar, `Grupo ${sitio.grupo} · categoría ${e.categoria}`, `VR = ${fmt(e.VR, 1)} km/h · FT = ${fmt(e.FT, 2)}`, `G = ${fmt(r.G, 4)}`];
    for (const t of lineas) {
      const d = document.createElement('div');
      d.textContent = t;
      caja.append(d);
    }
    $('sitio-resumen').textContent = `VR = ${fmt(e.VR, 1)} km/h${sitio.Tr ? ` (${sitio.Tr} años)` : ''} · FT = ${fmt(e.FT, 3)} · Ω = ${fmt(r.Omega, 2)} mm Hg · G = ${fmt(r.G, 4)}`;
  }

  V.interfaz = V.interfaz || {};
  V.interfaz.iniciarNavegacion = function () {
    armarMenu();
    window.addEventListener('hashchange', aplicar);
    document.addEventListener('viento-actualizado', resumirSitio);
    aplicar();
    resumirSitio();
  };
  V.navegacion = { resolver, ESTRUCTURAS, PROXIMAS };
})(globalThis.Viento = globalThis.Viento || {});
