// Vista 3D de la nave con las presiones netas de la estructura principal (etapa 5).
// Dibuja en un canvas 2D con proyección ortogonal propia, sin librerías: así la app sigue abriendo
// con doble clic y sin internet. Las caras se ordenan por profundidad (algoritmo del pintor).
//
// La parte geométrica (caras con su presión) no toca el DOM y se prueba en Node: Viento.vista3d.caras.

(function (V) {
  'use strict';

  // ───────────── Geometría: caras con presión ─────────────

  /** Recorta un polígono (lista de puntos) al semiplano f(p) >= 0, con f lineal. Sutherland–Hodgman. */
  function recortar(poli, f) {
    const out = [];
    for (let i = 0; i < poli.length; i++) {
      const a = poli[i], b = poli[(i + 1) % poli.length];
      const fa = f(a), fb = f(b);
      if (fa >= 0) out.push(a);
      if ((fa >= 0) !== (fb >= 0)) {
        const t = fa / (fa - fb);
        out.push(a.map((v, k) => v + t * (b[k] - v)));
      }
    }
    return out;
  }

  /** Parte un polígono en bandas [desde, hasta] de una coordenada dada por coord(p). */
  function bandas(poli, coord, cortes) {
    const res = [];
    for (const c of cortes) {
      let p = recortar(poli, (q) => coord(q) - c.desde);
      p = recortar(p, (q) => c.hasta - coord(q));
      if (p.length >= 3) res.push({ poli: p, valor: c.valor });
    }
    return res;
  }

  /**
   * Caras de la nave para una dirección, con la presión neta de cada parte.
   * @param {object} P  resultado de presionesEstructuraPrincipal
   * @param {{theta:number, k:number, caso:number}} op  k: índice de Cpi; caso: 0 o 1 (techo)
   * @returns {{poli:number[][], valor:number, superficie:string}[]}  puntos [x, y, z] en m, valor en Pa
   */
  function caras(P, op) {
    const g = P.geometria;
    const d = P.direcciones.find((x) => x.theta === op.theta);
    const k = Math.min(op.k || 0, d.Cpi.length - 1);
    const caso = op.caso || 0;
    const L = g.largo, W = g.ancho, he = g.he, H = g.H;
    const h3 = g.techo === '1 agua' ? H : he;
    const dosAguas = g.techo === '2 aguas';
    const out = [];
    const agregar = (lista, superficie) => lista.forEach((c) => out.push({ ...c, superficie }));

    // Presión de un muro según su papel en esta dirección; coordenada a lo largo para muros laterales.
    function partesMuro(muro, poli, aLoLargo) {
      if (d.barlovento.muro === muro) {
        let z0 = 0;
        const cortes = d.barlovento.perfil.map((p, i, arr) => {
          const c = { desde: z0, hasta: i === arr.length - 1 ? Infinity : p.z, valor: p.pz[k] };
          z0 = p.z;
          return c;
        });
        return bandas(poli, (q) => q[2], cortes);
      }
      if (d.sotavento.muro === muro) return [{ poli, valor: d.sotavento.pz[k] }];
      const lat = d.laterales.find((l) => l.muro === muro);
      return bandas(poli, aLoLargo, lat.zonas.map((z, i, arr) => ({ desde: z.desde, hasta: i === arr.length - 1 ? Infinity : z.hasta, valor: z.pz[k] })));
    }

    // Distancia desde la arista de barlovento, a lo largo (x) o a lo ancho (y).
    const sX = (q) => (d.theta === 90 ? q[0] : L - q[0]);
    const sY = (q) => (d.theta === 0 ? q[1] : W - q[1]);

    agregar(partesMuro(1, [[0, 0, 0], [L, 0, 0], [L, 0, he], [0, 0, he]], sX), 'Muro 1');
    agregar(partesMuro(3, [[0, W, 0], [0, W, h3], [L, W, h3], [L, W, 0]], sX), 'Muro 3');
    const C = V.cerradas;
    const especial = C && C.ESPECIAL && C.ESPECIAL(g);
    const gable = (x) => (especial ? C.cabeceraEspecial(g, x) : dosAguas ? [[x, 0, 0], [x, W, 0], [x, W, he], [x, W / 2, H], [x, 0, he]] : [[x, 0, 0], [x, W, 0], [x, W, H], [x, 0, he]]);
    agregar(partesMuro(2, gable(0), sY), 'Muro 2');
    agregar(partesMuro(4, gable(L), sY), 'Muro 4');

    if (especial) {
      // Techo especial: cada cara con su cubierta (CB, CS o CT); con zonas de la Tabla 4.3.4(b), en bandas a lo largo del viento.
      const t = d.techo;
      const coord = d.theta === 0 || d.theta === 180 ? sY : sX;
      const enBandas = (poli, zonas) => bandas(poli, coord, zonas.map((z, i, arr) => ({ desde: z.desde, hasta: i === arr.length - 1 ? Infinity : z.hasta, valor: z.pz[caso][k] })));
      for (const f of C.carasTecho(g)) {
        if (t.zonas.length) { agregar(enBandas(f.poli, t.zonas), 'Techo'); continue; }
        const cub = t.cubiertas.find((c) => c.caras.includes(f.cara)) || t.cubiertas[t.cubiertas.length - 1];
        if (cub.zonas) agregar(enBandas(f.poli, cub.zonas), 'Techo');
        else out.push({ poli: f.poli, valor: cub.pz[caso][k], superficie: 'Techo' });
      }
      return out;
    }

    // Techo
    const aguas = dosAguas
      ? [[[0, 0, he], [L, 0, he], [L, W / 2, H], [0, W / 2, H]], [[0, W / 2, H], [L, W / 2, H], [L, W, he], [0, W, he]]]
      : [[[0, 0, he], [L, 0, he], [L, W, H], [0, W, H]]];
    const t = d.techo;
    const valorZ = (z) => z.pz[caso][k];
    aguas.forEach((poli, ia) => {
      if (t.zonas.length) {
        const coord = d.theta === 0 || d.theta === 180 ? sY : sX;
        agregar(bandas(poli, coord, t.zonas.map((z, i, arr) => ({ desde: z.desde, hasta: i === arr.length - 1 ? Infinity : z.hasta, valor: valorZ(z) }))), 'Techo');
      } else {
        let cub = t.cubiertas[0];
        if (t.cubiertas.length > 1) {
          const barlovento = (d.theta === 0 && ia === 0) || (d.theta === 180 && ia === 1);
          cub = t.cubiertas.find((c) => /\((CB|CS)\)/.test(c.nombre) && c.nombre.includes(barlovento ? '(CB)' : '(CS)')) || cub;
        }
        out.push({ poli, valor: valorZ(cub), superficie: 'Techo' });
      }
    });
    return out;
  }

  // ───────────── Dibujo ─────────────

  function colorPresion(v, max) {
    const t = Math.max(-1, Math.min(1, max > 0 ? v / max : 0));
    const mezcla = (a, b, s) => a.map((x, i) => Math.round(x + (b[i] - x) * s));
    const blanco = [246, 247, 249], azul = [29, 79, 145], naranja = [194, 65, 12];
    const c = t >= 0 ? mezcla(blanco, azul, t) : mezcla(blanco, naranja, -t);
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  }

  /**
   * Dibuja la nave en el canvas.
   * @param {HTMLCanvasElement} canvas
   * @param {object} P  presiones de la estructura principal
   * @param {{theta:number,k:number,caso:number,giro:number,elevacion:number,marcos?:object,etiqueta?:string}} op
   */
  function dibujar(canvas, P, op) {
    const ctx = canvas.getContext('2d');
    const Wc = canvas.width, Hc = canvas.height;
    ctx.clearRect(0, 0, Wc, Hc);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, Wc, Hc);
    const g = P.geometria;
    const lista = caras(P, op);
    const max = Math.max(1e-9, ...lista.map((c) => Math.abs(c.valor)));

    const cx = g.largo / 2, cy = g.ancho / 2, cz = g.H / 2;
    const az = (op.giro * Math.PI) / 180, el = (op.elevacion * Math.PI) / 180;
    // Cámara: giro alrededor de z y elevación. Con giro 0 el observador está frente al muro 1 (lado y negativo);
    // con giro -90, frente al muro 2. Pantalla: u a la derecha, v hacia arriba, w hacia el observador.
    const proyectar = ([x, y, z]) => {
      const X = x - cx, Y = y - cy, Z = z - cz;
      const u = X * Math.cos(az) + Y * Math.sin(az);
      const s = X * Math.sin(az) - Y * Math.cos(az);
      const v = Z * Math.cos(el) - s * Math.sin(el);
      const w = Z * Math.sin(el) + s * Math.cos(el);
      return [u, v, w];
    };
    // Flecha del viento: llega desde fuera del muro de barlovento.
    const flechas = { 0: [[cx, -0.45 * g.ancho - 4, g.he / 2], [cx, -4, g.he / 2]], 180: [[cx, 1.45 * g.ancho + 4, g.he / 2], [cx, g.ancho + 4, g.he / 2]],
      90: [[-0.25 * g.largo - 4, cy, g.he / 2], [-4, cy, g.he / 2]], 270: [[1.25 * g.largo + 4, cy, g.he / 2], [g.largo + 4, cy, g.he / 2]] };
    const esquinas = [proyectar(flechas[op.theta][0])];
    for (const x of [0, g.largo]) for (const y of [0, g.ancho]) for (const z of [0, g.H]) esquinas.push(proyectar([x, y, z]));
    const anchoU = Math.max(...esquinas.map((p) => p[0])) - Math.min(...esquinas.map((p) => p[0]));
    const altoV = Math.max(...esquinas.map((p) => p[1])) - Math.min(...esquinas.map((p) => p[1]));
    const zonaDibujo = { x: 20, y: 40, w: Wc - 40, h: Hc - 110 };
    const esc = Math.min(zonaDibujo.w / anchoU, zonaDibujo.h / altoV) * 0.9;
    const mu = (Math.max(...esquinas.map((p) => p[0])) + Math.min(...esquinas.map((p) => p[0]))) / 2;
    const mv = (Math.max(...esquinas.map((p) => p[1])) + Math.min(...esquinas.map((p) => p[1]))) / 2;
    const pantalla = (p3) => {
      const [u, v] = proyectar(p3);
      return [zonaDibujo.x + zonaDibujo.w / 2 + (u - mu) * esc, zonaDibujo.y + zonaDibujo.h / 2 - (v - mv) * esc];
    };
    const prof = (poli) => poli.reduce((s, p) => s + proyectar(p)[2], 0) / poli.length;

    const ordenadas = lista.map((c) => ({ ...c, z: prof(c.poli) })).sort((a, b) => a.z - b.z);
    ctx.lineJoin = 'round';
    for (const c of ordenadas) {
      ctx.beginPath();
      c.poli.forEach((p, i) => { const [sx, sy] = pantalla(p); if (i) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy); });
      ctx.closePath();
      ctx.fillStyle = colorPresion(c.valor, max);
      ctx.globalAlpha = 0.93;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(29,35,48,0.55)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // Marcos
    if (op.marcos) {
      ctx.strokeStyle = 'rgba(29,35,48,0.75)';
      ctx.lineWidth = 1.4;
      for (const b of op.marcos.barras) {
        const I = op.marcos.nudos[b.i - 1], J = op.marcos.nudos[b.j - 1];
        const [x1, y1] = pantalla([I.x, I.y, I.z]), [x2, y2] = pantalla([J.x, J.y, J.z]);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
    }

    // Nombres de los muros
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#1d2330';
    ctx.textAlign = 'center';
    const h3 = g.techo === '1 agua' ? g.H : g.he;
    const etiquetas = [['Muro 1', [g.largo / 2, 0, g.he / 2]], ['Muro 3', [g.largo / 2, g.ancho, h3 / 2]], ['Muro 2', [0, g.ancho / 2, g.he / 2]], ['Muro 4', [g.largo, g.ancho / 2, g.he / 2]]];
    for (const [t, p] of etiquetas) {
      const [, , w] = proyectar(p);
      const centro = proyectar([cx, cy, p[2]])[2];
      if (w < centro - 0.01) continue; // del lado de atrás
      const [sx, sy] = pantalla(p);
      ctx.fillText(t, sx, sy);
    }

    const d = P.direcciones.find((x) => x.theta === op.theta);
    const [a3, b3] = flechas[op.theta];
    const [ax, ay] = pantalla(a3), [bx, by] = pantalla(b3);
    ctx.strokeStyle = '#1b5fa8';
    ctx.fillStyle = '#1b5fa8';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    const ang = Math.atan2(by - ay, bx - ax);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx - 12 * Math.cos(ang - 0.4), by - 12 * Math.sin(ang - 0.4));
    ctx.lineTo(bx - 12 * Math.cos(ang + 0.4), by - 12 * Math.sin(ang + 0.4));
    ctx.closePath(); ctx.fill();
    ctx.fillText('Viento', ax, ay - 8);

    // Título y escala de colores
    ctx.textAlign = 'left';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillStyle = '#1d2330';
    const k = Math.min(op.k || 0, d.Cpi.length - 1);
    ctx.fillText(op.etiqueta || `Viento a ${op.theta} grados · Cpi = ${d.Cpi[k].toFixed(2)} · techo caso ${(op.caso || 0) + 1}`, 20, 24);
    const ly = Hc - 46, lw = Math.min(360, Wc - 200), lx = 20;
    for (let i = 0; i < lw; i++) {
      ctx.fillStyle = colorPresion(-max + (2 * max * i) / lw, max);
      ctx.fillRect(lx + i, ly, 1, 14);
    }
    ctx.strokeStyle = '#c9ced8'; ctx.lineWidth = 1; ctx.strokeRect(lx, ly, lw, 14);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#1d2330';
    const f0 = (x) => Math.round(x).toLocaleString('es-MX');
    ctx.fillText(`${f0(-max)} Pa (succión)`, lx, ly + 30);
    ctx.textAlign = 'right';
    ctx.fillText(`${f0(max)} Pa (empuje)`, lx + lw, ly + 30);
    ctx.textAlign = 'center';
    ctx.fillText('0', lx + lw / 2, ly + 30);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5b6475';
    ctx.fillText('Presión neta pz sobre cada superficie', lx + lw + 16, ly + 11);
    return { max, caras: lista.length };
  }

  /** Bytes PNG de un canvas (para la memoria de Word). */
  function png(canvas) {
    const b64 = canvas.toDataURL('image/png').split(',')[1];
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  V.vista3d = { caras, dibujar, png, colorPresion, recortar };
})(globalThis.Viento = globalThis.Viento || {});
