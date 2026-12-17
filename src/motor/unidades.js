// Conversiones de unidades del motor de cálculo.
//
// Regla del proyecto: el motor trabaja en las unidades del MDOC CFE Viento 2020
// (m, km/h, Pa, °C, msnm). Las conversiones viven SOLO en este archivo.
// Nada aquí redondea: la interfaz y la memoria redondean al mostrar.

(function (V) {
  'use strict';

  /** Aceleración de la gravedad estándar, m/s². Se usa para pasar de kgf a N. */
  const GRAVEDAD = 9.80665;

  V.unidades = {
    GRAVEDAD,
    /** km/h → m/s */
    kmhAms: (v) => v / 3.6,
    /** m/s → km/h */
    msAkmh: (v) => v * 3.6,
    /** Pa → kgf/m² */
    paAkgfm2: (p) => p / GRAVEDAD,
    /** kgf/m² → Pa */
    kgfm2Apa: (p) => p * GRAVEDAD,
    /** grados → radianes */
    gradosArad: (g) => (g * Math.PI) / 180,
    /** radianes → grados */
    radAgrados: (r) => (r * 180) / Math.PI,
  };
})(globalThis.Viento = globalThis.Viento || {});
