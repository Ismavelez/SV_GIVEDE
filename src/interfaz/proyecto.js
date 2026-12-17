// Guardar y abrir proyectos (versión 0.7.0). Un proyecto es un archivo de texto JSON con extensión .viento que
// guarda los datos capturados en la página; al abrirlo, la app vuelve a calcular todo con su versión actual.
// La parte de formato (crear, leer) no toca el DOM y se prueba en Node; la de la página va en iniciarProyecto.

(function (V) {
  'use strict';
  const FORMATO = 'app-viento-mdoc2020/proyecto';
  const VERSION_FORMATO = 1;

  /** Objeto del archivo a partir de los campos de la página ({id: valor o true/false}) y el estado del sitio. */
  function crear(campos, sitio, titulo) {
    return { formato: FORMATO, versionFormato: VERSION_FORMATO, app: V.VERSION, guardado: new Date().toISOString(), titulo: titulo || '', sitio, campos };
  }

  /** Revisa y devuelve el contenido de un archivo de proyecto; lanza EntradaInvalida si no es válido. */
  function leer(texto) {
    const { EntradaInvalida } = V.errores;
    let obj;
    try {
      obj = JSON.parse(texto);
    } catch {
      throw new EntradaInvalida('proyecto', 'el archivo no es un proyecto de la app (no es JSON)');
    }
    if (!obj || obj.formato !== FORMATO) throw new EntradaInvalida('proyecto', 'el archivo no es un proyecto de la app de viento');
    if (obj.versionFormato > VERSION_FORMATO) throw new EntradaInvalida('proyecto', `el archivo es de una versión más nueva de la app (${obj.app}); actualiza la app`);
    if (!obj.campos || typeof obj.campos !== 'object') throw new EntradaInvalida('proyecto', 'el archivo no trae datos');
    for (const [k, v] of Object.entries(obj.campos)) {
      if (!/^[\w-]+$/.test(k) || !['string', 'boolean'].includes(typeof v)) throw new EntradaInvalida('proyecto', `dato no válido: ${k}`);
    }
    return obj;
  }

  // ───────────── Página ─────────────

  const $ = (id) => document.getElementById(id);

  /** Campos que guarda un proyecto: todos los datos de la página con id, salvo los de abrir archivos. */
  function camposDePagina() {
    return [...document.querySelectorAll('main input[id], main select[id]')].filter((el) => el.type !== 'file');
  }

  function guardar() {
    const campos = {};
    for (const el of camposDePagina()) campos[el.id] = el.type === 'checkbox' ? el.checked : el.value;
    const titulo = $('pres-titulo').value.trim() || 'Nave';
    const texto = JSON.stringify(crear(campos, V.interfaz.estadoSitio(), titulo), null, 2);
    const nombre = `${titulo.normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim() || 'Nave'}.viento`;
    const url = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    aviso(`Proyecto guardado como ${nombre}.`);
  }

  function aviso(texto, error = false) {
    const el = $('proyecto-aviso');
    el.textContent = texto;
    el.className = error ? 'error' : 'nota';
    el.hidden = false;
  }

  /** Pone los datos del proyecto en la página y recalcula en el orden de la página. */
  function aplicar(obj) {
    const campos = camposDePagina();
    for (const el of campos) {
      if (!(el.id in obj.campos)) continue;
      const v = obj.campos[el.id];
      if (el.type === 'checkbox') el.checked = Boolean(v);
      else el.value = String(v);
    }
    V.interfaz.restaurarSitio(obj.sitio || {});
    // Solo eventos change (no input), para que la altitud y la temperatura guardadas no se marquen como del mapa.
    for (const el of campos) el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  async function abrir(archivo) {
    try {
      const obj = leer(await archivo.text());
      aplicar(obj);
      aviso(`Proyecto abierto: ${obj.titulo || archivo.name} (guardado con la versión ${obj.app}). Los resultados se recalcularon con la versión ${V.VERSION}.`);
    } catch (err) {
      if (!(err instanceof V.errores.EntradaInvalida)) throw err;
      aviso(`No se pudo abrir ${archivo.name}: ${err.message}.`, true);
    }
  }

  V.proyecto = { crear, leer, FORMATO };
  V.interfaz = V.interfaz || {};
  /** Recuadro de primeros pasos: se cierra y la app recuerda que se cerró (si el navegador lo permite). */
  function iniciarPrimerosPasos() {
    const CLAVE = 'app-viento.primerosPasosCerrado';
    const caja = $('primeros-pasos');
    let cerrado = false;
    try { cerrado = localStorage.getItem(CLAVE) === '1'; } catch { /* sin almacenamiento: siempre se muestra */ }
    caja.hidden = cerrado;
    $('cerrar-primeros').addEventListener('click', () => {
      caja.hidden = true;
      try { localStorage.setItem(CLAVE, '1'); } catch { /* nada */ }
    });
    $('btn-primeros').addEventListener('click', () => {
      caja.hidden = false;
      try { localStorage.removeItem(CLAVE); } catch { /* nada */ }
      // El recuadro vive en la pantalla Sitio (0.10.0): si estás en otra pantalla, primero se va al Sitio
      if (!/^#?(sitio|todo)?$/.test(location.hash)) location.hash = '#sitio';
      requestAnimationFrame(() => caja.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    });
  }

  V.interfaz.iniciarProyecto = function () {
    iniciarPrimerosPasos();
    $('btn-guardar').addEventListener('click', guardar);
    $('btn-abrir').addEventListener('click', () => $('archivo-proyecto').click());
    $('archivo-proyecto').addEventListener('change', (ev) => {
      const f = ev.target.files[0];
      if (f) abrir(f);
      ev.target.value = '';
    });
  };
  V.interfaz.abrirProyectoTexto = (texto) => aplicar(leer(texto)); // para pruebas en el navegador
})(globalThis.Viento = globalThis.Viento || {});
