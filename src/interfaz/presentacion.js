// Pantalla de la etapa 5: vista 3D con presiones, memoria de cálculo (imprimible/PDF y Word) y archivo para SAP2000.
// Toma los resultados de las pantallas de velocidad y de presiones (V.interfaz.ultimoViento y ultimasPresiones).

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const $ = (id) => document.getElementById(id);
  const fmt = (x, d = 2) => V.memoria.fmt(x, d);
  const vista = { giro: -35, elevacion: 24, arrastre: null };
  let modeloMarcos = null;

  function estado() {
    const v = V.interfaz.ultimoViento, p = V.interfaz.ultimasPresiones;
    return v && p ? { v, p } : null;
  }

  function opcionesVista() {
    return { theta: Number($('v3-theta').value), k: Number($('v3-cpi').value), caso: Number($('v3-caso').value) };
  }

  /** Ajusta las listas de Cpi y de caso de techo a la dirección elegida. */
  function actualizarSelectores(P) {
    const d = P.direcciones.find((x) => x.theta === Number($('v3-theta').value));
    const kPrev = $('v3-cpi').value;
    $('v3-cpi').replaceChildren(...d.Cpi.map((c, i) => new Option(`Cpi = ${fmt(c, 2)}`, String(i))));
    if (Number(kPrev) < d.Cpi.length) $('v3-cpi').value = kPrev;
    const dosCasos = d.techo.zonas.some((z) => z.caso1 !== z.caso2) || d.techo.cubiertas.some((c) => c.caso1 !== c.caso2);
    $('v3-caso').disabled = !dosCasos;
    if (!dosCasos) $('v3-caso').value = '0';
  }

  function calcularMarcos(P) {
    $('marcos-error').hidden = true;
    modeloMarcos = null;
    try {
      modeloMarcos = V.marcos.modelo(P, { separacion: Number($('pres-sep').value), apoyos: $('pres-apoyos').value });
      const M = modeloMarcos;
      const im = Math.floor((M.marcos.length - 1) / 2);
      const r0 = V.marcos.resultantes(M, M.patrones[0].nombre, im);
      $('marcos-resumen').textContent = `${M.marcos.length} marcos a cada ${fmt(M.separacion, 3)} m, ${M.nudos.length} nudos, ${M.barras.length} barras y ${M.patrones.length} patrones de viento. ` +
        `Marco ${im + 1} con ${M.patrones[0].nombre} (${M.patrones[0].descripcion}): Fy = ${fmt(r0.Fy, 2)} kN, Fz = ${fmt(r0.Fz, 2)} kN.`;
    } catch (err) {
      if (!(err instanceof EntradaInvalida)) throw err;
      $('marcos-resumen').textContent = '';
      $('marcos-error').textContent = `Revisa los datos de los marcos. ${err.message}`;
      $('marcos-error').hidden = false;
    }
  }

  function dibujar() {
    const s = estado();
    const lienzo = $('vista3d');
    const hay = Boolean(s);
    for (const id of ['btn-pdf', 'btn-word', 'btn-sap']) $(id).disabled = !hay || (id === 'btn-sap' && !modeloMarcos);
    $('pres-aviso').hidden = hay;
    if (!hay) {
      lienzo.getContext('2d').clearRect(0, 0, lienzo.width, lienzo.height);
      return;
    }
    V.vista3d.dibujar(lienzo, s.p.principal, { ...opcionesVista(), giro: vista.giro, elevacion: vista.elevacion, marcos: $('v3-marcos').checked ? modeloMarcos : null });
  }

  function actualizar() {
    const s = estado();
    if (s) {
      actualizarSelectores(s.p.principal);
      calcularMarcos(s.p.principal);
    } else {
      modeloMarcos = null;
      $('marcos-resumen').textContent = '';
    }
    dibujar();
  }

  // ───────────── Archivos ─────────────

  function nombreArchivo(base, ext) {
    const limpio = (base || 'Nave').normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim() || 'Nave';
    return `${limpio}.${ext}`;
  }

  function descargar(nombre, datos, tipo) {
    const url = URL.createObjectURL(new Blob([datos], { type: tipo }));
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function figurasPorDireccion(P) {
    const lienzo = document.createElement('canvas');
    lienzo.width = 1000;
    lienzo.height = 600;
    const figs = {};
    for (const d of P.direcciones) {
      // Vista fija para la memoria: isométrica desde el lado de barlovento.
      V.vista3d.dibujar(lienzo, P, { theta: d.theta, k: 0, caso: 0, giro: d.theta < 180 ? -35 : 145, elevacion: 24,
        etiqueta: `Viento a ${d.theta} grados, Cpi = ${fmt(d.Cpi[0], 2)}, techo caso 1` });
      figs[d.theta] = { titulo: `Figura: presión neta pz con viento a ${d.theta} grados, Cpi = ${fmt(d.Cpi[0], 2)} y techo caso 1 (azul: empuje; naranja: succión).`, png: V.vista3d.png(lienzo), ancho: lienzo.width, alto: lienzo.height };
    }
    return figs;
  }

  async function proyecto() {
    const { v, p } = estado();
    const hoy = new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
    return {
      titulo: $('pres-titulo').value.trim() || 'Nave industrial',
      responsable: $('pres-responsable').value.trim(),
      fecha: hoy,
      sitio: v.sitio,
      entradas: v.entradas,
      resultado: v.resultado,
      geometria: p.geo,
      areas: p.areas,
      permeabilidad: p.perm,
      principal: p.principal,
      elementos: p.elementos,
      aleros: p.aleros,
      marcos: modeloMarcos,
      imagenesDireccion: figurasPorDireccion(p.principal),
      imagenSitio: await V.interfaz.figuraMapa(),
    };
  }

  async function memoriaPdf() {
    // La pestaña se abre antes de esperar los mapas, para que el navegador no la tome como ventana emergente.
    const w = window.open('', '_blank');
    const pr = await proyecto();
    const html = V.memoria.html(V.memoria.construir(pr), `Memoria de cálculo - ${pr.titulo}`);
    if (w) {
      w.document.open();
      w.document.write(html);
      w.document.close();
    } else {
      descargar(nombreArchivo(`Memoria ${pr.titulo}`, 'html'), html, 'text/html');
    }
  }

  async function memoriaWord() {
    const pr = await proyecto();
    const bytes = V.memoria.docx(V.memoria.construir(pr), `Memoria de cálculo - ${pr.titulo}`);
    descargar(nombreArchivo(`Memoria ${pr.titulo}`, 'docx'), bytes, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  }

  async function excel() {
    const pr = await proyecto();
    descargar(nombreArchivo(`Tablas ${pr.titulo}`, 'xlsx'), V.libros.nave(pr), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }

  function sap() {
    if (!modeloMarcos) return;
    const titulo = $('pres-titulo').value.trim() || 'Nave';
    const nombre = nombreArchivo(titulo, 's2k');
    descargar(nombre, V.sap2000.s2k(modeloMarcos, { archivo: nombre }), 'text/plain');
  }

  // ───────────── Arranque ─────────────

  V.interfaz = V.interfaz || {};
  V.interfaz.descargar = descargar;
  V.interfaz.nombreArchivo = nombreArchivo;
  V.interfaz.iniciarPresentacion = function () {
    for (const id of ['v3-theta', 'v3-cpi', 'v3-caso', 'v3-marcos']) $(id).addEventListener('change', () => { if (id === 'v3-theta') actualizar(); else dibujar(); });
    for (const id of ['pres-sep', 'pres-apoyos']) {
      $(id).addEventListener('input', actualizar);
      $(id).addEventListener('change', actualizar);
    }
    $('btn-pdf').addEventListener('click', memoriaPdf);
    $('btn-word').addEventListener('click', memoriaWord);
    $('btn-sap').addEventListener('click', sap);
    $('btn-excel').addEventListener('click', excel);
    $('v3-vistas').addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-giro]');
      if (!b) return;
      vista.giro = Number(b.dataset.giro);
      vista.elevacion = Number(b.dataset.elev);
      dibujar();
    });
    const lienzo = $('vista3d');
    lienzo.addEventListener('pointerdown', (ev) => { vista.arrastre = { x: ev.clientX, y: ev.clientY, giro: vista.giro, elev: vista.elevacion }; lienzo.setPointerCapture(ev.pointerId); });
    lienzo.addEventListener('pointermove', (ev) => {
      if (!vista.arrastre) return;
      vista.giro = vista.arrastre.giro + (ev.clientX - vista.arrastre.x) * 0.5;
      vista.elevacion = Math.max(-5, Math.min(85, vista.arrastre.elev + (ev.clientY - vista.arrastre.y) * 0.4));
      dibujar();
    });
    lienzo.addEventListener('pointerup', () => { vista.arrastre = null; });
    document.addEventListener('presiones-actualizadas', actualizar);
    actualizar();
  };
  V.interfaz.modeloMarcos = () => modeloMarcos;
})(globalThis.Viento = globalThis.Viento || {});
