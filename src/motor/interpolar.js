// Interpolación lineal en tablas del MDOC.
// Regla: fuera del rango de la tabla se toma el valor del extremo (el manual da los extremos como "<=" y ">=").

(function (V) {
  'use strict';

  /**
   * Interpolación lineal 1D con extremos constantes.
   * @param {number[]} xs abscisas crecientes
   * @param {number[]} ys ordenadas
   * @param {number} x
   */
  function lineal(xs, ys, x) {
    if (x <= xs[0]) return ys[0];
    const n = xs.length - 1;
    if (x >= xs[n]) return ys[n];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const t = (x - xs[i]) / (xs[i + 1] - xs[i]);
    return ys[i] + t * (ys[i + 1] - ys[i]);
  }

  /**
   * Interpolación bilineal en una tabla con filas (r) y columnas (c), con extremos constantes.
   * Primero interpola en columnas dentro de cada fila y luego entre filas.
   * @param {number[]} filas abscisas de las filas (crecientes)
   * @param {number[]} columnas abscisas de las columnas (crecientes)
   * @param {number[][]} valores valores[fila][columna]
   */
  function bilineal(filas, columnas, valores, xFila, xColumna) {
    const porFila = valores.map((fila) => lineal(columnas, fila, xColumna));
    return lineal(filas, porFila, xFila);
  }

  V.interpolar = { lineal, bilineal };
})(globalThis.Viento = globalThis.Viento || {});
