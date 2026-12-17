// Presión dinámica de base. MDOC CFE Diseño por Viento 2020, incisos 4.3.1 y 4.3.2.
// Unidades: altitud en msnm, temperatura en °C, VD en km/h, presión en Pa. Nada se redondea aquí.
// Requiere: errores.js, validar.js, datos/tablas-mdoc.js

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const val = V.validar;

  V.presion = {
    /**
     * Presión barométrica Ω, en mm de Hg, interpolada linealmente en la Tabla 4.3.1 (0 a 3500 msnm).
     * @param {number} msnm altitud del sitio
     */
    presionBarometrica(msnm) {
      val.noNegativo('msnm', msnm);
      const { altitud, omega } = V.datos.tabla431;
      const tope = altitud[altitud.length - 1];
      if (msnm > tope) {
        throw new EntradaInvalida('msnm', `la Tabla 4.3.1 llega a ${tope} msnm, se recibió ${msnm}`);
      }
      let i = 0;
      while (i < altitud.length - 2 && msnm > altitud[i + 1]) i++;
      const t = (msnm - altitud[i]) / (altitud[i + 1] - altitud[i]);
      return omega[i] + t * (omega[i + 1] - omega[i]);
    },

    /**
     * Factor de corrección por temperatura y altitud G = 0.392 Ω / (273 + τ). Ecuación 4.3.2.
     * τ es el valor medio anual de las temperaturas mínimas diarias (Apéndice 4C, Tabla C.3).
     * @param {number} msnm altitud del sitio
     * @param {number} tau  temperatura, en °C
     */
    factorG(msnm, tau) {
      val.numero('tau', tau);
      if (tau <= -273) throw new EntradaInvalida('tau', `temperatura imposible: ${tau} °C`);
      // Temperatura media anual (Tabla C.3): en México va de unos 5 a 30 °C; fuera de -30 a 50 °C es un error de captura.
      if (tau < -30 || tau > 50) throw new EntradaInvalida('tau', `la temperatura media anual de ${tau} °C está fuera del intervalo razonable de -30 a 50 °C; revisa el dato`);
      return (0.392 * V.presion.presionBarometrica(msnm)) / (273 + tau);
    },

    /**
     * Presión dinámica de base qz = 0.047 · G · VD², en Pa, con VD en km/h. Ecuación 4.3.1.
     * @param {number} G
     * @param {number} VD velocidad de diseño, en km/h
     */
    presionDinamica(G, VD) {
      return 0.047 * val.positivo('G', G) * Math.pow(val.positivo('VD', VD), 2);
    },
  };
})(globalThis.Viento = globalThis.Viento || {});
