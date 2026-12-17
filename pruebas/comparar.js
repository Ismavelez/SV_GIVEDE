// Criterio de aceptación contra los casos de validación.
// Lo usan las pruebas de Node y el tablero de index.html, para que ambos juzguen igual.

(function (V) {
  'use strict';

  /** Magnitudes que la cadena VR → qz debe reproducir. */
  const MAGNITUDES = ['Frz', 'G', 'VD', 'qz'];

  /** Diferencia relativa |obtenido - esperado| / |esperado|. */
  function diferenciaRelativa(obtenido, esperado) {
    if (esperado === 0) return Math.abs(obtenido);
    return Math.abs(obtenido - esperado) / Math.abs(esperado);
  }

  /**
   * Compara el resultado del motor con lo esperado en un caso.
   * @returns {{pasa:boolean, filas:Array<{magnitud:string, esperado:number, obtenido:number, diferencia:number, pasa:boolean}>}}
   */
  function compararCaso(caso, resultado) {
    const tol = caso.tolerancia_relativa;
    const filas = MAGNITUDES.map((m) => {
      const esperado = caso.esperado[m];
      const obtenido = resultado[m];
      const diferencia = diferenciaRelativa(obtenido, esperado);
      return { magnitud: m, esperado, obtenido, diferencia, pasa: Number.isFinite(obtenido) && diferencia <= tol };
    });
    return { pasa: filas.every((f) => f.pasa), filas };
  }

  V.comparar = { MAGNITUDES, diferenciaRelativa, compararCaso };
})(globalThis.Viento = globalThis.Viento || {});
