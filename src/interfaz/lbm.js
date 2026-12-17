// Flujo 2D en planta alrededor de la sección del edificio (método de Lattice Boltzmann D2Q9, BGK), para ilustrar
// el desprendimiento de vórtices periódicos (estela de von Kármán). NO es un cálculo de diseño: es 2D y con un
// número de Reynolds de 100 a 200, miles de veces menor que el real. El efecto de diseño sale del inciso 4.4.9.
// Sin DOM: se prueba en Node.

(function (V) {
  'use strict';
  const EX = [0, 1, 0, -1, 0, 1, -1, -1, 1];
  const EY = [0, 0, 1, 0, -1, 1, 1, -1, -1];
  const W = [4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36];
  const OPUESTO = [0, 3, 4, 1, 2, 7, 8, 5, 6];

  /**
   * Crea la simulación. La sección es un rectángulo de lado b (perpendicular al flujo) por d (en el flujo), en celdas.
   * @param {{nx:number, ny:number, b:number, d:number, Re?:number, u0?:number}} p
   */
  function crear({ nx, ny, b, d, Re = 120, u0 = 0.08 }) {
    const N = nx * ny;
    const nu = (u0 * b) / Re;
    const omega = 1 / (3 * nu + 0.5);
    const f = new Float32Array(9 * N), g = new Float32Array(9 * N);
    const solido = new Uint8Array(N);
    const x0 = Math.round(nx * 0.25), y0 = Math.round(ny / 2 - b / 2);
    for (let y = y0; y < y0 + b; y++) for (let x = x0; x < x0 + d; x++) solido[y * nx + x] = 1;
    for (let c = 0; c < N; c++) {
      for (let k = 0; k < 9; k++) {
        const eu = EX[k] * u0;
        f[k * N + c] = W[k] * (1 + 3 * eu + 4.5 * eu * eu - 1.5 * u0 * u0);
      }
    }
    // pequeña asimetría para que el desprendimiento empiece pronto
    for (let y = 0; y < ny / 2; y++) for (let x = 0; x < x0; x++) f[2 * N + y * nx + x] *= 1.01;
    return { nx, ny, N, f, g, solido, omega, u0, nu, Re, b, d, x0, y0, pasos: 0, ux: new Float32Array(N), uy: new Float32Array(N) };
  }

  /** Avanza n pasos: colisión BGK, rebote en el sólido, entrada con velocidad u0 y salida libre. */
  function avanzar(s, n = 1) {
    const { nx, ny, N, solido, omega, u0, ux, uy } = s;
    for (let paso = 0; paso < n; paso++) {
      const f = s.f, g = s.g;
      for (let c = 0; c < N; c++) {
        if (solido[c]) continue;
        let rho = 0, mx = 0, my = 0;
        for (let k = 0; k < 9; k++) {
          const v = f[k * N + c];
          rho += v;
          mx += v * EX[k];
          my += v * EY[k];
        }
        const u = mx / rho, w = my / rho;
        ux[c] = u;
        uy[c] = w;
        const uu = 1.5 * (u * u + w * w);
        for (let k = 0; k < 9; k++) {
          const eu = EX[k] * u + EY[k] * w;
          const feq = W[k] * rho * (1 + 3 * eu + 4.5 * eu * eu - uu);
          f[k * N + c] += omega * (feq - f[k * N + c]);
        }
      }
      // propagación (con fronteras periódicas arriba y abajo) y rebote en el sólido
      for (let y = 0; y < ny; y++) {
        for (let x = 0; x < nx; x++) {
          const c = y * nx + x;
          if (solido[c]) continue;
          for (let k = 0; k < 9; k++) {
            let xd = x + EX[k], yd = (y + EY[k] + ny) % ny;
            if (xd < 0 || xd >= nx) continue;
            const cd = yd * nx + xd;
            if (solido[cd]) g[OPUESTO[k] * N + c] = f[k * N + c];
            else g[k * N + cd] = f[k * N + c];
          }
        }
      }
      // entrada (x = 0) con velocidad uniforme y salida (x = nx - 1) copiando la columna anterior
      for (let y = 0; y < ny; y++) {
        const c0 = y * nx, c1 = y * nx + nx - 1, c2 = y * nx + nx - 2;
        for (let k = 0; k < 9; k++) {
          const eu = EX[k] * u0;
          g[k * N + c0] = W[k] * (1 + 3 * eu + 4.5 * eu * eu - 1.5 * u0 * u0);
          g[k * N + c1] = g[k * N + c2];
        }
      }
      s.f = g;
      s.g = f;
      s.pasos++;
    }
  }

  /** Vorticidad ∂v/∂x − ∂u/∂y en cada celda (cero en el sólido). */
  function vorticidad(s) {
    const { nx, ny, ux, uy, solido } = s;
    const out = new Float32Array(nx * ny);
    for (let y = 1; y < ny - 1; y++) {
      for (let x = 1; x < nx - 1; x++) {
        const c = y * nx + x;
        if (solido[c]) continue;
        out[c] = (uy[c + 1] - uy[c - 1]) / 2 - (ux[c + nx] - ux[c - nx]) / 2;
      }
    }
    return out;
  }

  V.lbm = { crear, avanzar, vorticidad };
})(globalThis.Viento = globalThis.Viento || {});
