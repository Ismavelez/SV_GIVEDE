// Cadena de cálculo VR → VD → qz para construcciones cerradas, y datos de la versión.
// Es la función que comparan los casos de validación.
// Requiere: velocidad.js y presion.js.

(function (V) {
  'use strict';

  V.VERSION = '0.12.0';
  V.NORMA = 'MDOC CFE Diseño por Viento 2020';

  /**
   * @param {{VR:number, msnm:number, tau:number, categoria:1|2|3|4,
   *          he:number, H:number, FT:number}} e  entradas, en unidades del MDOC
   * @returns {{href:number, Frz:number, Omega:number, G:number, VD:number, qz:number}}
   */
  V.calcularCadena = function (e) {
    const href = V.velocidad.alturaReferencia(e.he, e.H);
    const Frz = V.velocidad.factorExposicion(href, e.categoria);
    const VD = V.velocidad.velocidadDiseno({ VR: e.VR, Frz, FT: e.FT });
    const Omega = V.presion.presionBarometrica(e.msnm);
    const G = V.presion.factorG(e.msnm, e.tau);
    const qz = V.presion.presionDinamica(G, VD);
    return { href, Frz, Omega, G, VD, qz };
  };
})(globalThis.Viento = globalThis.Viento || {});
