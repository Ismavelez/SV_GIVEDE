// Velocidad de diseño. MDOC CFE Diseño por Viento 2020, inciso 4.2.
// Unidades: alturas en m, velocidades en km/h. Nada se redondea aquí.
// Requiere: errores.js, validar.js, datos/tablas-mdoc.js, datos/ciudades.js

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;
  const val = V.validar;

  /** Busca una ciudad del Apéndice 4C por su nombre exacto. */
  function ciudad(nombre) {
    const c = V.datos.ciudades.find((x) => x.nombre === nombre);
    if (!c) throw new EntradaInvalida('ciudad', `"${nombre}" no está en la tabla del Apéndice 4C`);
    return c;
  }

  V.velocidad = {
    ciudad,

    /**
     * Periodo de retorno, en años, del grupo de importancia. Inciso 4.2.2.1.
     * @param {'A'|'B'|'C'} grupo
     * @returns {number} 200, 50 o 10
     */
    periodoRetorno(grupo) {
      if (grupo === 'A+') {
        throw new EntradaInvalida(
          'grupo',
          'el grupo A+ no tiene periodo de retorno fijo: su VR sale de un estudio de peligro eólico del sitio (inciso 4.2.2.1). Captura la VR del estudio.'
        );
      }
      const Tr = V.datos.periodoRetornoPorGrupo[grupo];
      if (!Tr) throw new EntradaInvalida('grupo', `debe ser A+, A, B o C, se recibió ${grupo}`);
      return Tr;
    },

    /**
     * Velocidad regional VR de una ciudad del Apéndice 4C (Tabla C.1), en km/h.
     * @param {string} nombre  ciudad, tal como aparece en la tabla
     * @param {'A'|'B'|'C'} grupo
     * @returns {{VR:number, Tr:number, fuente:string}}
     */
    velocidadRegionalCiudad(nombre, grupo) {
      const c = ciudad(nombre);
      const Tr = V.velocidad.periodoRetorno(grupo);
      return { VR: c.VR[String(Tr)], Tr, fuente: `MDOC 2020, Apéndice 4C, Tabla C.1, ${c.nombre}, Tr = ${Tr} años` };
    },

    /**
     * Velocidad regional mínima para el grupo A+: 1.2 veces la VR de 200 años. Inciso 4.2.2.1.
     * @param {number} VR200 velocidad regional de 200 años del sitio, en km/h
     */
    velocidadMinimaGrupoAmas(VR200) {
      return V.datos.factorMinimoGrupoAmas * val.positivo('VR200', VR200);
    },

    /**
     * Factor de topografía FT. Tabla 4.2.3.
     * @param {'protegido'|'normal'|'expuesto'} sitio
     * @param {number} [FTcapturado] obligatorio para sitio expuesto (ecuaciones 4.2.6 a 4.2.8, etapa posterior)
     */
    factorTopografia(sitio, FTcapturado) {
      const fila = V.datos.tabla423[sitio];
      if (!fila) throw new EntradaInvalida('sitio', `debe ser protegido, normal o expuesto, se recibió ${sitio}`);
      if (fila.FT !== null) return fila.FT;
      return val.positivo('FT (sitio expuesto, ecuaciones 4.2.6 a 4.2.8)', FTcapturado);
    },

    /**
     * Altura de referencia de construcciones cerradas, en m: promedio de alero y cumbrera.
     * MDOC Figura 4.3.2. Validado con los casos 1, 5 y 7.
     * @param {number} he altura de alero, en m
     * @param {number} H  altura de cumbrera, en m (H >= he)
     */
    alturaReferencia(he, H) {
      val.positivo('he', he);
      val.positivo('H', H);
      if (H < he) throw new EntradaInvalida('H', `la cumbrera (${H} m) no puede ser más baja que el alero (${he} m)`);
      return (he + H) / 2;
    },

    /**
     * Factor de exposición Frz, adimensional. Inciso 4.2.3, ecuaciones 4.2.3 a 4.2.5, Tabla 4.2.2.
     *   z <= 10        Frz = c
     *   10 < z < δ     Frz = c (z/10)^α
     *   z >= δ         Frz = c (δ/10)^α
     * @param {number} z altura sobre el terreno, en m
     * @param {1|2|3|4} categoria
     */
    factorExposicion(z, categoria) {
      val.noNegativo('z', z);
      const { c, alfa, delta } = V.datos.tabla422[val.categoria(categoria)];
      if (z <= 10) return c;
      return c * Math.pow(Math.min(z, delta) / 10, alfa);
    },

    /**
     * Velocidad de diseño VD = FT · Frz · VR, en km/h. Inciso 4.2.
     * @param {{VR:number, Frz:number, FT:number}} d
     */
    velocidadDiseno({ VR, Frz, FT }) {
      return val.positivo('FT', FT) * val.positivo('Frz', Frz) * val.positivo('VR', VR);
    },
  };
})(globalThis.Viento = globalThis.Viento || {});
