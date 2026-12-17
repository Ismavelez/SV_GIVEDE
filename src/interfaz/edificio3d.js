// Edificio alto en 3D (versión 0.9.1): caras pintadas con la presión neta por nivel, flechas de fuerza por nivel
// y deformación del primer modo para la animación. Proyección ortogonal propia en canvas 2D, como la vista 3D de
// la nave (vista3d.js), sin librerías.
//
// Ejes: x a lo largo de la fachada B, y a lo largo de la fachada D, z hacia arriba. La fachada B está en y = 0 y
// recibe el viento a 0° (viento hacia +y); la fachada D está en x = 0 y recibe el viento a 90° (viento hacia +x).
// La parte geométrica (carasEdificio) no toca el DOM y se prueba en Node.

(function (V) {
  'use strict';

  /** Agrupa los niveles en a lo más maxBandas franjas; cada franja lleva el promedio de su presión. */
  function franjas(filas, valor, maxBandas = 30) {
    const n = filas.length;
    const paso = Math.max(1, Math.ceil((n - 1) / maxBandas));
    const res = [];
    for (let i = 0; i < n - 1; i += paso) {
      const j = Math.min(i + paso, n - 1);
      let s = 0;
      for (let k = i; k <= j; k++) s += valor(filas[k], k);
      res.push({ z0: filas[i].z, z1: filas[j].z, valor: s / (j - i + 1) });
    }
    return res;
  }

  /**
   * Caras del edificio con su presión neta (Pa; positiva = empuje hacia la cara).
   * @param {object} e  entradas del edificio (H, B, D)
   * @param {object} r  resultado de Viento.dinamico.edificio
   * @param {{theta:0|90, k:number, mezcla:number, despl?:(z:number)=>number}} op
   *        k: índice de Cpi; mezcla: 0 estático, 1 dinámico; despl(z): desplazamiento en la dirección del viento, m
   */
  function carasEdificio(e, r, op) {
    const d = r.direcciones[op.theta === 90 ? 1 : 0];
    const caso = d.casos[Math.min(op.k || 0, d.casos.length - 1)];
    const pi = caso.pi;
    const f = 1 + (d.amplif - 1) * (op.mezcla ?? 1); // factor de las presiones exteriores de barlovento y sotavento
    const { H, B, D } = e;
    const despl = op.despl || (() => 0);
    // Coordenadas locales: s en la dirección del viento (0 en barlovento, d en sotavento), t a lo ancho (0 a b)
    const b = d.b, prof = d.d;
    const aGlobal = (s, t, z) => {
      const ds = despl(z);
      return op.theta === 90 ? [s + ds, t, z] : [t, s + ds, z];
    };
    const caras = [];
    const cara = (pts, valor, superficie) => caras.push({ poli: pts.map(([s, t, z]) => aGlobal(s, t, z)), valor, superficie });

    // Barlovento: franjas por altura con pe(z)
    for (const fr of franjas(caso.filas, (x) => x.pe * f - pi)) {
      cara([[0, 0, fr.z0], [0, b, fr.z0], [0, b, fr.z1], [0, 0, fr.z1]], fr.valor, 'barlovento');
    }
    // Sotavento: presión constante; también en franjas para que se doble con el modo
    for (const fr of franjas(caso.filas, () => d.pSot * f - pi)) {
      cara([[prof, 0, fr.z0], [prof, b, fr.z0], [prof, b, fr.z1], [prof, 0, fr.z1]], fr.valor, 'sotavento');
    }
    // Muros laterales: zonas de la Tabla 4.3.3 a lo largo de s, con qz(H)
    const lc = r.lateralesYCubierta[op.theta === 90 ? 1 : 0];
    const zonasZ = franjas(caso.filas, () => 0);
    for (const zl of lc.laterales) {
      const s0 = zl.desde, s1 = Math.min(zl.hasta, prof);
      for (const fr of zonasZ) {
        for (const t of [0, b]) cara([[s0, t, fr.z0], [s1, t, fr.z0], [s1, t, fr.z1], [s0, t, fr.z1]], zl.pe - pi, 'lateral');
      }
    }
    // Cubierta: zonas de la Tabla 4.3.4(b), caso 1
    for (const zc of lc.cubierta) {
      const s0 = zc.desde, s1 = Math.min(zc.hasta, prof);
      cara([[s0, 0, H], [s1, 0, H], [s1, b, H], [s0, b, H]], zc.pe1 - pi, 'cubierta');
    }
    return { caras, B, D, H, b, prof };
  }

  /**
   * Dibuja el edificio en un área del canvas.
   * @param {CanvasRenderingContext2D} g
   * @param {{x:number,y:number,w:number,h:number}} zona
   * @param {object} m  resultado de carasEdificio
   * @param {{theta:number, giro:number, elevacion:number, max:number, flechas?:{z:number, F:number}[], maxF?:number,
   *          particulas?:{s:number,t:number,z:number}[]}} op
   */
  function dibujar(g, zona, m, op) {
    const { B, D, H } = m;
    const cx = B / 2, cy = D / 2, cz = H / 2;
    const az = (op.giro * Math.PI) / 180, el = (op.elevacion * Math.PI) / 180;
    const proyectar = ([x, y, z]) => {
      const X = x - cx, Y = y - cy, Z = z - cz;
      const u = X * Math.cos(az) + Y * Math.sin(az);
      const s = X * Math.sin(az) - Y * Math.cos(az);
      return [u, Z * Math.cos(el) - s * Math.sin(el), Z * Math.sin(el) + s * Math.cos(el)];
    };
    // Encuadre fijo (no cambia con la deformación): caja ampliada con la zona de flechas de barlovento
    const margen = Math.max(B, D) * 0.9;
    const pts = [];
    for (const x of [-margen, B + margen]) for (const y of [-margen, D + margen]) for (const z of [0, H]) pts.push(proyectar([x, y, z]));
    const us = pts.map((p) => p[0]), vs = pts.map((p) => p[1]);
    const esc = Math.min(zona.w / (Math.max(...us) - Math.min(...us)), zona.h / (Math.max(...vs) - Math.min(...vs))) * 0.95;
    const mu = (Math.max(...us) + Math.min(...us)) / 2, mv = (Math.max(...vs) + Math.min(...vs)) / 2;
    const pantalla = (p) => {
      const [u, v] = proyectar(p);
      return [zona.x + zona.w / 2 + (u - mu) * esc, zona.y + zona.h / 2 - (v - mv) * esc];
    };
    const enGlobal = (s, t, z) => (op.theta === 90 ? [s, t, z] : [t, s, z]);

    // Suelo
    g.fillStyle = '#eef1f5';
    g.beginPath();
    [[-margen, -margen], [B + margen, -margen], [B + margen, D + margen], [-margen, D + margen]].forEach(([x, y], i) => {
      const [sx, sy] = pantalla([x, y, 0]);
      if (i) g.lineTo(sx, sy);
      else g.moveTo(sx, sy);
    });
    g.closePath();
    g.fill();

    // Partículas de viento detrás del edificio (las de adelante se dibujan después)
    const prof = (p) => proyectar(p)[2];
    const centroW = prof([cx, cy, cz]);
    const particulas = (op.particulas || []).map((p) => ({ ...p, g: enGlobal(p.s, p.t, p.z) }));
    const dibujarParticulas = (delante) => {
      g.lineWidth = 1.3;
      for (const p of particulas) {
        if ((prof(p.g) > centroW) !== delante) continue;
        const [x0, y0] = pantalla(p.g);
        const [x1, y1] = pantalla(enGlobal(p.s + p.largo, p.t, p.z));
        g.strokeStyle = `rgba(27,95,168,${p.alfa})`;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      }
    };
    dibujarParticulas(false);

    // Caras ordenadas por profundidad
    const ordenadas = m.caras.map((c) => ({ ...c, w: c.poli.reduce((s, p) => s + prof(p), 0) / c.poli.length })).sort((a, b2) => a.w - b2.w);
    g.lineJoin = 'round';
    for (const c of ordenadas) {
      g.beginPath();
      c.poli.forEach((p, i) => {
        const [sx, sy] = pantalla(p);
        if (i) g.lineTo(sx, sy);
        else g.moveTo(sx, sy);
      });
      g.closePath();
      g.fillStyle = V.vista3d.colorPresion(c.valor, op.max);
      g.fill();
      g.strokeStyle = 'rgba(29,35,48,0.28)';
      g.lineWidth = 0.6;
      g.stroke();
    }

    // Flechas de fuerza por nivel, llegando a la fachada de barlovento por su eje
    if (op.flechas) {
      const largoMax = margen * 0.85;
      for (const fl of op.flechas) {
        const L = (Math.abs(fl.F) / op.maxF) * largoMax;
        const a = pantalla(enGlobal(-L - fl.despl, m.b / 2, fl.z)), bb = pantalla(enGlobal(fl.despl, m.b / 2, fl.z));
        g.strokeStyle = '#1d4f91';
        g.fillStyle = '#1d4f91';
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(a[0], a[1]);
        g.lineTo(bb[0], bb[1]);
        g.stroke();
        const ang = Math.atan2(bb[1] - a[1], bb[0] - a[0]);
        g.beginPath();
        g.moveTo(bb[0], bb[1]);
        g.lineTo(bb[0] - 7 * Math.cos(ang - 0.4), bb[1] - 7 * Math.sin(ang - 0.4));
        g.lineTo(bb[0] - 7 * Math.cos(ang + 0.4), bb[1] - 7 * Math.sin(ang + 0.4));
        g.closePath();
        g.fill();
      }
    }
    dibujarParticulas(true);

    // Etiquetas de fachadas
    g.font = '12px system-ui, sans-serif';
    g.fillStyle = '#1d2330';
    g.textAlign = 'center';
    for (const [t, p] of [['Fachada B', [B / 2, 0, H * 0.04]], ['Fachada D', [0, D / 2, H * 0.04]]]) {
      if (prof(p) < centroW - 0.01) continue;
      const [sx, sy] = pantalla(p);
      g.fillText(t, sx, sy - 4);
    }
    g.textAlign = 'left';
    return { pantalla };
  }

  V.edificio3d = { franjas, carasEdificio, dibujar };
})(globalThis.Viento = globalThis.Viento || {});
