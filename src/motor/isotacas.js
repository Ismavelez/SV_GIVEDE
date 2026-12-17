// Líneas de isotacas (curvas de igual velocidad regional) a partir de los mapas del MDOC (versión 0.7.0).
// Muestrea el mapa en una rejilla regular de la vista y traza las curvas con el método de los cuadrados
// marchantes (marching squares). No toca el DOM: se prueba en Node y la pantalla solo dibuja los segmentos.
// Requiere: mapas.js (y el mapa ya cargado con Viento.mapas.cargar).

(function (V) {
  'use strict';

  /**
   * Valores del mapa en una rejilla de nx por ny puntos que cubre la vista.
   * @param {'msnm'|10|50|200} cual
   * @param {{lonMin:number, lonMax:number, latMin:number, latMax:number}} vista
   * @returns {{nx:number, ny:number, vista:object, lon:(i:number)=>number, lat:(j:number)=>number, v:Float64Array}}
   *   v[j * nx + i] es el valor en (lon(i), lat(j)); NaN donde no hay dato (mar)
   */
  function rejilla(cual, vista, nx, ny) {
    const lon = (i) => vista.lonMin + (i / (nx - 1)) * (vista.lonMax - vista.lonMin);
    const lat = (j) => vista.latMax - (j / (ny - 1)) * (vista.latMax - vista.latMin);
    const v = new Float64Array(nx * ny);
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const r = V.mapas.valor(cual, lon(i), lat(j));
        v[j * nx + i] = r ? r.valor : NaN;
      }
    }
    return { nx, ny, vista, lon, lat, v };
  }

  /** Niveles múltiplos de paso entre el mínimo y el máximo de la rejilla. */
  function niveles(rej, paso = 10) {
    let min = Infinity, max = -Infinity;
    for (const x of rej.v) if (Number.isFinite(x)) { if (x < min) min = x; if (x > max) max = x; }
    if (!Number.isFinite(min)) return [];
    const out = [];
    for (let n = Math.ceil(min / paso) * paso; n <= max; n += paso) out.push(n);
    return out;
  }

  // Aristas de la celda: 0 arriba (a-b), 1 derecha (b-c), 2 abajo (d-c), 3 izquierda (a-d).
  // Esquinas: a arriba-izquierda, b arriba-derecha, c abajo-derecha, d abajo-izquierda.
  const TABLA = {
    1: [[3, 2]], 2: [[2, 1]], 3: [[3, 1]], 4: [[0, 1]], 5: [[3, 0], [2, 1]], 6: [[0, 2]], 7: [[3, 0]],
    8: [[3, 0]], 9: [[0, 2]], 10: [[0, 1], [3, 2]], 11: [[0, 1]], 12: [[3, 1]], 13: [[2, 1]], 14: [[3, 2]],
  };

  /**
   * Segmentos de las curvas de nivel, en grados.
   * @returns {{nivel:number, segmentos:number[][]}[]} cada segmento es [lon1, lat1, lon2, lat2]
   */
  function lineas(rej, lista) {
    const { nx, ny, v, lon, lat } = rej;
    return lista.map((nivel) => {
      const segmentos = [];
      for (let j = 0; j < ny - 1; j++) {
        for (let i = 0; i < nx - 1; i++) {
          const a = v[j * nx + i], b = v[j * nx + i + 1], c = v[(j + 1) * nx + i + 1], d = v[(j + 1) * nx + i];
          if (!(Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c) && Number.isFinite(d))) continue;
          const caso = (a >= nivel ? 8 : 0) | (b >= nivel ? 4 : 0) | (c >= nivel ? 2 : 0) | (d >= nivel ? 1 : 0);
          const pares = TABLA[caso];
          if (!pares) continue;
          const t = (p, q) => (nivel - p) / (q - p);
          const punto = (arista) => {
            switch (arista) {
              case 0: return [lon(i) + t(a, b) * (lon(i + 1) - lon(i)), lat(j)];
              case 1: return [lon(i + 1), lat(j) + t(b, c) * (lat(j + 1) - lat(j))];
              case 2: return [lon(i) + t(d, c) * (lon(i + 1) - lon(i)), lat(j + 1)];
              default: return [lon(i), lat(j) + t(a, d) * (lat(j + 1) - lat(j))];
            }
          };
          for (const [e1, e2] of pares) {
            const p1 = punto(e1), p2 = punto(e2);
            segmentos.push([p1[0], p1[1], p2[0], p2[1]]);
          }
        }
      }
      return { nivel, segmentos };
    });
  }

  /** Vista del país completo y vista acercada al sitio, con la proporción del lienzo (ancho / alto). */
  const PAIS = { lonMin: -118, lonMax: -86, latMin: 14, latMax: 33 };
  function vistaSitio(lon, lat, proporcion = (PAIS.lonMax - PAIS.lonMin) / (PAIS.latMax - PAIS.latMin), anchoGrados = 5) {
    const alto = anchoGrados / proporcion;
    return { lonMin: lon - anchoGrados / 2, lonMax: lon + anchoGrados / 2, latMin: lat - alto / 2, latMax: lat + alto / 2 };
  }

  V.isotacas = { rejilla, niveles, lineas, PAIS, vistaSitio };
})(globalThis.Viento = globalThis.Viento || {});
