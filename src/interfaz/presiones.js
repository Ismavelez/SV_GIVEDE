// Pantalla de la etapa 2: presiones de diseño de la estructura principal (inciso 4.3.5.1) y de elementos
// secundarios, recubrimientos y anclajes (inciso 4.3.5.1.1, Tabla 4.3.6).
// Toma VR, FT, G, categoría y alturas de la pantalla de la etapa 1; todo el cálculo lo hace Viento.cerradas.

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const $ = (id) => document.getElementById(id);
  const fmt = (x, d = 2) => x.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d });
  const num = (id) => ($(id).value.trim() === '' ? NaN : Number($(id).value));
  const NOMBRE_MURO = { 1: 'Muro 1 (largo)', 2: 'Muro 2 (cabecera)', 3: 'Muro 3 (largo)', 4: 'Muro 4 (cabecera)' };

  function permeabilidad() {
    const tipo = $('perm-tipo').value;
    const conAbertura = tipo === 'abertura';
    for (const id of ['fila-ab-muro', 'fila-ab-rel', 'fila-ab-dist', 'nota-dist']) $(id).hidden = !conAbertura;
    $('fila-permeables').hidden = tipo !== 'muros';
    if (tipo === 'muros') return { tipo, permeables: [1, 2, 3, 4].filter((m) => $(`perm-${m}`).checked) };
    if (!conAbertura) return { tipo };
    return { tipo, muro: Number($('ab-muro').value), relacion: $('ab-rel').value, distancia: num('ab-dist') };
  }

  function celda(tr, texto, clase) {
    const td = document.createElement('td');
    td.textContent = texto;
    if (clase) td.className = clase;
    tr.append(td);
    return td;
  }

  /** Una fila por superficie o zona: concepto, Cpe, KA, qz y pz para cada Cpi. */
  function filaSuperficie(cuerpo, superficie, zona, cpe, KA, qz, pzLista, nCpi) {
    const tr = document.createElement('tr');
    celda(tr, superficie);
    celda(tr, zona, 'ref');
    celda(tr, cpe, 'num');
    celda(tr, KA === null ? '' : fmt(KA, 3), 'num');
    celda(tr, fmt(qz), 'num');
    for (let i = 0; i < nCpi; i++) {
      const v = pzLista[i];
      const td = celda(tr, v === undefined ? '' : fmt(v), 'num');
      if (v !== undefined) td.classList.add(v >= 0 ? 'empuje' : 'succion');
    }
    cuerpo.append(tr);
  }

  function tablaDireccion(d, qh) {
    const caja = document.createElement('details');
    if (d.theta === 0) caja.open = true;
    const resumen = document.createElement('summary');
    resumen.textContent = `Viento a ${d.theta}° (contra el muro ${d.barlovento.muro}) · Cpi = ${d.Cpi.map((c) => fmt(c, 2)).join(' y ')}`;
    caja.append(resumen);
    const nota = document.createElement('p');
    nota.className = 'nota';
    nota.textContent = `${d.fuenteCpi}. Presión interior pi = ${d.pi.map((p) => fmt(p)).join(' y ')} Pa. ` +
      'Las columnas pz son la presión neta pe − pi para cada Cpi; positivo es empuje y negativo succión.';
    caja.append(nota);

    const tabla = document.createElement('table');
    const cab = document.createElement('tr');
    for (const t of ['Superficie', 'Zona o altura', 'Cpe', 'KA', 'qz (Pa)', ...d.Cpi.map((c) => `pz con Cpi = ${fmt(c, 2)} (Pa)`)]) {
      const th = document.createElement('th');
      th.textContent = t;
      cab.append(th);
    }
    const thead = document.createElement('thead');
    thead.append(cab);
    const cuerpo = document.createElement('tbody');
    tabla.append(thead, cuerpo);
    const n = d.Cpi.length;

    for (const p of d.barlovento.perfil) {
      filaSuperficie(cuerpo, `${NOMBRE_MURO[d.barlovento.muro]}, barlovento`, `z = ${fmt(p.z)} m${p.nota ? ' (' + p.nota + ')' : ''}`,
        fmt(d.barlovento.Cpe), 1, p.qz, p.pz, n);
    }
    filaSuperficie(cuerpo, `${NOMBRE_MURO[d.sotavento.muro]}, sotavento`, 'todo el muro', fmt(d.sotavento.Cpe), 1, qh, d.sotavento.pz, n);
    for (const lat of d.laterales) {
      for (const z of lat.zonas) {
        filaSuperficie(cuerpo, `${NOMBRE_MURO[lat.muro]}, lateral`, `${fmt(z.desde)} a ${fmt(z.hasta)} m`, fmt(z.Cpe), lat.KA, qh, z.pz, n);
      }
    }
    for (const z of d.techo.zonas) {
      filaSuperficie(cuerpo, 'Techo, caso 1', `${fmt(z.desde)} a ${fmt(z.hasta)} m`, fmt(z.caso1), d.techo.KA, qh, z.pz[0], n);
      filaSuperficie(cuerpo, 'Techo, caso 2', `${fmt(z.desde)} a ${fmt(z.hasta)} m`, fmt(z.caso2), d.techo.KA, qh, z.pz[1], n);
    }
    for (const cub of d.techo.cubiertas) {
      if (cub.zonas) {
        for (const z of cub.zonas) {
          filaSuperficie(cuerpo, `${cub.nombre}, caso 1`, `${fmt(z.desde)} a ${fmt(z.hasta)} m`, fmt(z.caso1), d.techo.KA, qh, z.pz[0], n);
          filaSuperficie(cuerpo, `${cub.nombre}, caso 2`, `${fmt(z.desde)} a ${fmt(z.hasta)} m`, fmt(z.caso2), d.techo.KA, qh, z.pz[1], n);
        }
        continue;
      }
      filaSuperficie(cuerpo, `${cub.nombre}, caso 1`, cub.fuente, fmt(cub.caso1), d.techo.KA, qh, cub.pz[0], n);
      if (cub.caso2 !== cub.caso1) filaSuperficie(cuerpo, `${cub.nombre}, caso 2`, cub.fuente, fmt(cub.caso2), d.techo.KA, qh, cub.pz[1], n);
    }
    const envoltura = document.createElement('div');
    envoltura.className = 'desplazable';
    envoltura.append(tabla);
    caja.append(envoltura);
    const fuenteTecho = document.createElement('p');
    fuenteTecho.className = 'nota';
    fuenteTecho.textContent = `Techo: ${d.techo.tipo}. Zonas medidas desde la arista de barlovento. Muros de barlovento y sotavento con KA = 1 (inciso 4.3.5.1.1).`;
    caja.append(fuenteTecho);
    return caja;
  }

  /** Máximo empuje y máxima succión de toda la construcción, para el resumen. */
  function extremos(res) {
    let maxE = { v: -Infinity }, maxS = { v: Infinity };
    const ver = (v, donde) => {
      if (v > maxE.v) maxE = { v, donde };
      if (v < maxS.v) maxS = { v, donde };
    };
    for (const d of res.direcciones) {
      const t = `${d.theta}°`;
      d.barlovento.perfil.forEach((p) => p.pz.forEach((v) => ver(v, `${NOMBRE_MURO[d.barlovento.muro]} en barlovento, z = ${fmt(p.z)} m, viento a ${t}`)));
      d.sotavento.pz.forEach((v) => ver(v, `${NOMBRE_MURO[d.sotavento.muro]} en sotavento, viento a ${t}`));
      d.laterales.forEach((l) => l.zonas.forEach((z) => z.pz.forEach((v) => ver(v, `${NOMBRE_MURO[l.muro]} lateral, ${fmt(z.desde)} a ${fmt(z.hasta)} m, viento a ${t}`))));
      d.techo.zonas.forEach((z) => z.pz.flat().forEach((v) => ver(v, `techo, ${fmt(z.desde)} a ${fmt(z.hasta)} m, viento a ${t}`)));
      d.techo.cubiertas.forEach((c) => (c.zonas || [c]).forEach((z) => z.pz.flat().forEach((v) => ver(v, `${c.nombre}, viento a ${t}`))));
    }
    return { maxE, maxS };
  }

  // ───────────── Elementos secundarios, recubrimientos y anclajes ─────────────

  const NOMBRE_SUP = { barlovento: 'barlovento', sotavento: 'sotavento', lateral: 'lateral', techo: 'Techo' };

  function nombreSuperficie(s) {
    if (s.tipo === 'techo') return 'Techo';
    if (s.tipo === 'lateral') return `Muros ${s.muros.join(' y ')}, laterales`;
    return `${NOMBRE_MURO[s.muros[0]]}, ${NOMBRE_SUP[s.tipo]}`;
  }

  function tablaElementos(d, grupo) {
    const caja = document.createElement('details');
    if (d.theta === 0) caja.open = true;
    const resumen = document.createElement('summary');
    resumen.textContent = `Viento a ${d.theta}° (contra el muro ${d.superficies[0].muros[0]}) · a0 = ${fmt(d.a0)} m`;
    caja.append(resumen);
    const pi = d.pi[grupo.clave];
    const nota = document.createElement('p');
    nota.className = 'nota';
    nota.textContent = `${d.fuenteCpi}. pi = Cpi · Kra · qz(h) = ${pi.map((p) => fmt(p)).join(' y ')} Pa.`;
    caja.append(nota);
    const tabla = document.createElement('table');
    const cab = document.createElement('tr');
    for (const t of ['Superficie', 'Zona (Tabla 4.3.6)', 'Área máx. (m²)', 'Cpe', 'KL', 'qz (Pa)', 'pe (Pa)', ...d.Cpi.map((c) => `pz con Cpi = ${fmt(c, 2)} (Pa)`)]) {
      const th = document.createElement('th');
      th.textContent = t;
      cab.append(th);
    }
    const thead = document.createElement('thead');
    thead.append(cab);
    const cuerpo = document.createElement('tbody');
    tabla.append(thead, cuerpo);
    for (const s of d.superficies) {
      for (const f of s.filas) {
        const { pe, pz } = V.cerradas.presionesFila(f, grupo.Kra, pi);
        f.Cpe.forEach((cpe, i) => {
          const tr = document.createElement('tr');
          celda(tr, nombreSuperficie(s));
          const franja = f.franja ? `, ancho ${fmt(f.franja)} m` : '';
          celda(tr, `${f.ref ? f.ref + ': ' : ''}${f.donde}${franja}`, 'ref');
          celda(tr, f.areaMax ? `≤ ${fmt(f.areaMax, 1)}` : 'cualquiera', 'num');
          celda(tr, fmt(cpe), 'num');
          celda(tr, fmt(f.KL, 1), 'num');
          celda(tr, fmt(f.qz), 'num');
          const tdPe = celda(tr, fmt(pe[i]), 'num');
          tdPe.classList.add(pe[i] >= 0 ? 'empuje' : 'succion');
          for (const v of pz[i]) celda(tr, fmt(v), 'num').classList.add(v >= 0 ? 'empuje' : 'succion');
          cuerpo.append(tr);
        });
      }
    }
    const envoltura = document.createElement('div');
    envoltura.className = 'desplazable';
    envoltura.append(tabla);
    caja.append(envoltura);
    return caja;
  }

  function extremosElementos(res, grupo) {
    let maxE = { v: -Infinity }, maxS = { v: Infinity };
    for (const d of res.direcciones) {
      for (const s of d.superficies) {
        for (const f of s.filas) {
          const { pz } = V.cerradas.presionesFila(f, grupo.Kra, d.pi[grupo.clave]);
          const donde = `${nombreSuperficie(s)}, ${f.ref ? f.ref + ' ' : ''}${f.donde}, viento a ${d.theta}°`;
          for (const v of pz.flat()) {
            if (v > maxE.v) maxE = { v, donde };
            if (v < maxS.v) maxS = { v, donde };
          }
        }
      }
    }
    return { maxE, maxS };
  }

  function calcularElementos(geo, viento, perm) {
    const salida = $('elementos-salida');
    salida.replaceChildren();
    $('elementos-resumen').textContent = '';
    $('elementos-a0').textContent = '';
    if (!geo) return;
    const res = V.cerradas.presionesElementos(geo, viento, perm);
    const grupo = res.grupos.find((g) => g.clave === $('grupo-elem').value);
    const a0s = [...new Set(res.direcciones.map((d) => fmt(d.a0)))];
    $('elementos-a0').textContent = `a0 = mín(0.2b, 0.2d, h) = ${a0s.join(' / ')} m; D = ${fmt(res.D)} m; h/D = ${fmt(res.hD, 3)}` +
      (res.hD > 1 ? ' (mayor que 1: muros laterales con MLA3 a MLA5).' : ' (hasta 1: muros laterales con MLA1 y MLA2).') +
      (res.Kr && res.Kr.relacion > 0 ? ` Parapeto: ${res.Kr.texto}, Kr = ${fmt(res.Kr.Kr, 3)} (Tabla 4.3.7).` : '');
    const { maxE, maxS } = extremosElementos(res, grupo);
    $('elementos-resumen').textContent = `${grupo.titulo}. Máximo empuje: ${fmt(maxE.v)} Pa (${maxE.donde}). Máxima succión: ${fmt(maxS.v)} Pa (${maxS.donde}).`;
    for (const d of res.direcciones) salida.append(tablaElementos(d, grupo));
    return res;
  }

  /**
   * Con la casilla marcada, llena las áreas tributarias de los muros largos y del techo con la separación real de
   * los marcos (el largo repartido en partes iguales, como en Viento.marcos). Las cabeceras se quedan como estén.
   */
  function areasAutomaticas(geo) {
    const auto = $('a-auto').checked;
    for (const id of ['a-muro1', 'a-muro3', 'a-techo']) $(id).readOnly = auto;
    if (!auto) return;
    const s = num('pres-sep');
    if (!(s > 0) || !(geo.largo > 0) || !(geo.ancho > 0) || !(geo.H >= geo.he)) return;
    const a = V.marcos.areasTributarias(geo, s);
    $('a-muro1').value = Math.round(a.muro1 * 100) / 100;
    $('a-muro3').value = Math.round(a.muro3 * 100) / 100;
    $('a-techo').value = Math.round(a.techo * 100) / 100;
  }

  /** Avisa a la pantalla de presentación (etapa 5) que cambiaron las presiones. */
  function publicar(estado) {
    V.interfaz.ultimasPresiones = estado;
    document.dispatchEvent(new CustomEvent('presiones-actualizadas'));
  }

  /** Tabla de aleros (nave de un claro y claros múltiples). */
  function pintarAleros(aleros, idCaja = 'aleros-caja', idTabla = 'aleros-tabla') {
    $(idCaja).hidden = !aleros.length;
    const cuerpo = $(idTabla);
    cuerpo.replaceChildren();
    for (const a of aleros) {
      for (const f of a.filas) {
        f.cpeArriba.forEach((c, i) => {
          const tr = document.createElement('tr');
          celda(tr, `${a.theta}°${f.cpeArriba.length > 1 ? `, techo caso ${i + 1}` : ''}`);
          celda(tr, `Muro ${f.muro} (${f.papel})`);
          celda(tr, fmt(c), 'num');
          celda(tr, fmt(f.cpeAbajo), 'num');
          for (const v of [f.principal[i], f.recubrimientos[i], f.borde[i]]) celda(tr, fmt(v), 'num').classList.add(v >= 0 ? 'empuje' : 'succion');
          cuerpo.append(tr);
        });
      }
    }
  }

  function calcular() {
    const salida = $('presiones-salida');
    salida.replaceChildren();
    calcularElementos(null);
    pintarAleros([]);
    $('presiones-error').hidden = true;
    $('presiones-resumen').textContent = '';
    $('presiones-avisos').replaceChildren();
    const v = V.interfaz.ultimoViento;
    if (!v) {
      $('presiones-error').textContent = 'Primero corrige los datos de velocidad de diseño (arriba).';
      $('presiones-error').hidden = false;
      publicar(null);
      return;
    }
    try {
      const e = v.entradas;
      const geo = { largo: num('largo'), ancho: num('ancho'), he: e.he, H: e.H, techo: $('techo').value, hp: num('hp') || 0,
        gammaT: num('t-gammaT'), gamma: num('t-gamma'), B: num('t-B'), S: num('t-S') };
      const tt = geo.techo;
      $('t-bloque-gammaT').hidden = !(tt === '4 aguas' || tt === '4 extremos');
      $('t-bloque-gamma').hidden = tt !== '4 extremos';
      $('t-bloque-B').hidden = tt !== 'extremos';
      $('t-bloque-S').hidden = tt !== 'extremos';
      const viento = { VR: e.VR, FT: e.FT, G: v.resultado.G, categoria: e.categoria };
      const perm = permeabilidad();
      areasAutomaticas(geo);
      const areas = { muro1: num('a-muro1'), muro2: num('a-muro2'), muro3: num('a-muro3'), muro4: num('a-muro4'), techo: num('a-techo') };
      const res = V.cerradas.presionesEstructuraPrincipal(geo, viento, areas, perm);
      const gg = res.geometria;
      $('pendiente').textContent = `Inclinación del techo γ = ${fmt(gg.gamma)}°` + (gg.gammaT ? `; cabeceras γ' = ${fmt(gg.gammaT)}°` : '') + (gg.techo === 'extremos' ? `; extremo del muro 3: ${fmt(gg.gammaS)}°` : '') + `; altura de referencia h = ${fmt(gg.href, 3)} m; qz(h) = ${fmt(res.qh)} Pa.`;
      const { maxE, maxS } = extremos(res);
      $('presiones-resumen').textContent = `Máximo empuje: ${fmt(maxE.v)} Pa (${maxE.donde}). Máxima succión: ${fmt(maxS.v)} Pa (${maxS.donde}).`;
      for (const a of res.avisos || []) {
        const li = document.createElement('li');
        li.textContent = a;
        $('presiones-avisos').append(li);
      }
      for (const d of res.direcciones) salida.append(tablaDireccion(d, res.qh));
      const elementos = calcularElementos(geo, e.VRfijo ? { ...viento, VR: e.VRfijo } : viento, perm); // con velocidad óptima, VR fija (Comentarios 4.3.5.1)
      const vuelo = num('alero') || 0;
      const aleros = V.multiples.alerosNave(res, vuelo);
      pintarAleros(aleros);
      publicar({ geo, viento, perm, areas, principal: res, elementos, aleros });
    } catch (err) {
      calcularElementos(null);
      publicar(null);
      if (!(err instanceof EntradaInvalida)) throw err;
      $('presiones-error').textContent = `Revisa los datos. ${err.message}`;
      $('presiones-error').hidden = false;
    }
  }

  V.interfaz = V.interfaz || {};
  V.interfaz.tablaElementos = tablaElementos;
  V.interfaz.extremosElementos = extremosElementos;
  V.interfaz.pintarAleros = pintarAleros;
  V.interfaz.iniciarPresiones = function () {
    for (const el of document.querySelectorAll('#form-presiones input, #form-presiones select, #grupo-elem')) {
      el.addEventListener('input', calcular);
      el.addEventListener('change', calcular);
    }
    document.addEventListener('viento-actualizado', calcular);
    calcular();
  };
})(globalThis.Viento = globalThis.Viento || {});
