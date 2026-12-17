// Validación de datos de entrada del motor.
// Cada función devuelve el valor si es válido o lanza EntradaInvalida con un mensaje claro.
// Requiere: errores.js

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;

  V.validar = {
    /** Número finito. */
    numero(campo, x) {
      if (typeof x === 'number' && Number.isNaN(x)) {
        throw new EntradaInvalida(campo, 'falta capturar este dato');
      }
      if (typeof x !== 'number' || !Number.isFinite(x)) {
        throw new EntradaInvalida(campo, `debe ser un número, se recibió ${x}`);
      }
      return x;
    },

    /** Número mayor que cero. */
    positivo(campo, x) {
      V.validar.numero(campo, x);
      if (x <= 0) throw new EntradaInvalida(campo, `debe ser mayor que cero, se recibió ${x}`);
      return x;
    },

    /** Número mayor o igual que cero. */
    noNegativo(campo, x) {
      V.validar.numero(campo, x);
      if (x < 0) throw new EntradaInvalida(campo, `no puede ser negativo, se recibió ${x}`);
      return x;
    },

    /** Categoría de terreno 1 a 4 (Tabla 4.2.1). */
    categoria(x) {
      if (![1, 2, 3, 4].includes(x)) {
        throw new EntradaInvalida('categoria', `debe ser 1, 2, 3 o 4 (Tabla 4.2.1), se recibió ${x}`);
      }
      return x;
    },
  };
})(globalThis.Viento = globalThis.Viento || {});
