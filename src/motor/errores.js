// Errores propios del motor.
// Script clásico (sin import/export) para que la app abra con doble clic.
// Registra todo dentro del objeto global Viento.

(function (V) {
  'use strict';

  /** Se lanza cuando una función está declarada pero aún no se implementa. */
  class NoImplementado extends Error {
    /**
     * @param {string} funcion nombre de la función
     * @param {number} etapa   etapa del plan en la que se implementa
     */
    constructor(funcion, etapa) {
      super(`${funcion}: pendiente, se implementa en la etapa ${etapa}`);
      this.name = 'NoImplementado';
      this.funcion = funcion;
      this.etapa = etapa;
    }
  }

  /** Se lanza cuando un dato de entrada está fuera de lo que admite el MDOC. */
  class EntradaInvalida extends Error {
    /**
     * @param {string} campo   nombre del dato
     * @param {string} detalle qué está mal y qué se esperaba
     */
    constructor(campo, detalle) {
      super(`${campo}: ${detalle}`);
      this.name = 'EntradaInvalida';
      this.campo = campo;
    }
  }

  V.errores = { NoImplementado, EntradaInvalida };
})(globalThis.Viento = globalThis.Viento || {});
