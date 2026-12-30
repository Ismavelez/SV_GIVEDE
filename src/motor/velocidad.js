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
     * Factor de importancia de las pérdidas Q para la velocidad regional óptima. Inciso 4.2.2.2: Q = 15 para el grupo A y
     * Q = 5 para el B. El grupo C sigue con periodo de retorno fijo de 10 años y el A+ con su estudio de peligro eólico.
     * @returns {5|15}
     */
    factorQ(grupo) {
      if (grupo === 'A') return 15;
      if (grupo === 'B') return 5;
      throw new EntradaInvalida('velocidad óptima', grupo === 'C'
        ? 'el grupo C usa siempre el periodo de retorno fijo de 10 años (inciso 4.2.2.2)'
        : 'el grupo A+ usa la VR de su estudio de peligro eólico; la velocidad óptima es para los grupos A (Q = 15) y B (Q = 5)');
    },

    /**
     * Velocidad regional óptima VRO de una ciudad del Apéndice 4C (Tabla C.2), en km/h. Inciso 4.2.2.2.
     * @returns {{VR:number, Q:number, fuente:string}}
     */
    velocidadOptimaCiudad(nombre, grupo) {
      const c = ciudad(nombre);
      const Q = V.velocidad.factorQ(grupo);
      return { VR: c.VRO[`Q${Q}`], Q, fuente: `MDOC 2020, Apéndice 4C, Tabla C.2, ${c.nombre}, velocidad óptima con Q = ${Q} (grupo ${grupo})` };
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
     * Factor de topografía de sitios expuestos: promontorios y terraplenes. Inciso 4.2.4, ecuaciones 4.2.6 a 4.2.8 y
     * Figuras 4.2.7(a) a (c).
     *   r = Ht / (2 Lu);  L1 = máx(0.36 Lu, 0.4 Ht);  L2 = 4 L1 (barlovento, y sotavento de promontorios) o 10 L1
     *   (sotavento de terraplenes). Fuera de la zona de afectación (|Xt| > L2) FT = 1.
     *   a) r < 0.05: FT = 1                                         (4.2.6)
     *   b) 0.05 <= r <= 0.45: FT = 1 + [Ht / (3.5 (zt + L1))] (1 − |Xt| / L2)        (4.2.7)
     *   c) r > 0.45: en la zona de separación (0 <= Xt <= Ls = Ht/4 y zt <= Ht/10, Figura 4.2.7(c))
     *      FT = 1 + 0.71 (1 − |Xt| / L2) (4.2.8); en el resto de la zona de afectación, la ecuación 4.2.7.
     * @param {{tipo:'promontorio'|'terraplen', Ht:number, Lu:number, Xt:number, zt:number}} e
     *   Xt negativo en barlovento de la cresta y positivo en sotavento; zt altura de referencia de la estructura (H o h).
     */
    factorTopografiaExpuesto({ tipo, Ht, Lu, Xt, zt }) {
      if (tipo !== 'promontorio' && tipo !== 'terraplen') throw new EntradaInvalida('topografía', 'debe ser promontorio o terraplén');
      val.positivo('altura del promontorio o terraplén Ht', Ht);
      val.positivo('distancia Lu (de Ht/2 a la cresta)', Lu);
      val.numero('distancia a la cresta Xt', Xt);
      val.noNegativo('altura de referencia de la estructura zt', zt);
      const r = Ht / (2 * Lu);
      const L1 = Math.max(0.36 * Lu, 0.4 * Ht);
      const sotavento = Xt > 0;
      const L2 = sotavento && tipo === 'terraplen' ? 10 * L1 : 4 * L1;
      const Ls = Ht / 4;
      const base = { tipo, Ht, Lu, Xt, zt, r, L1, L2, Ls };
      const avisos = [];
      if (tipo === 'terraplen' && sotavento) avisos.push('Terraplén: el MDOC pide que en sotavento, a lo largo de L2, la pendiente promedio no pase de 0.05 (Figura 4.2.7(b)).');
      if (r < 0.05) return { ...base, FT: 1, caso: 'a', ecuacion: '4.2.6', zona: 'pendiente menor que 0.05', avisos };
      if (Math.abs(Xt) > L2) return { ...base, FT: 1, caso: 'fuera', ecuacion: '-', zona: `fuera de la zona de afectación local (|Xt| > L2 = ${L2.toFixed(2)} m)`, avisos };
      const k = 1 - Math.abs(Xt) / L2;
      if (r > 0.45) {
        avisos.push(`Pendiente ${r.toFixed(3)} mayor que 0.45: si el sitio no se ajusta a la Figura 4.2.7(c), el MDOC pide túnel de viento o mediciones en el sitio validadas por expertos.`);
        if (Xt >= 0 && Xt <= Ls && zt <= Ht / 10) {
          return { ...base, FT: 1 + 0.71 * k, caso: 'c', ecuacion: '4.2.8', zona: `zona de separación del flujo (0 <= Xt <= Ls = ${Ls.toFixed(2)} m, zt <= Ht/10)`, avisos };
        }
      }
      const FT = 1 + (Ht / (3.5 * (zt + L1))) * k;
      return { ...base, FT, caso: r > 0.45 ? 'c-afectacion' : 'b', ecuacion: '4.2.7', zona: 'zona de afectación local', avisos };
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
