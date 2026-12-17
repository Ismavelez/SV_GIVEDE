// Simulación en el tiempo del primer modo de un edificio ante viento turbulento, para la animación del botón
// "Ver cargas en altura y efecto dinámico". NO es parte del cálculo de diseño: las cifras de diseño son las del
// inciso 4.4 y del Apéndice 4B. Sirve para ver el fenómeno y para comparar su orden de magnitud con el MDOC.
//
// Modelo (un grado de libertad, desplazamiento q de la azotea, forma modal φ(z) = (z/H)^λ):
//   M* q'' + 2 ζ ω M* q' + ω² M* q = P̄ + P'(t)
//   M* = m ∫ φ² dz = m H / (2λ + 1)
//   P̄  = ½ ρ b Ca ∫ V̄(z)² φ dz                 (fuerza media)
//   P'(t) = ρ b Ca u(t) ∫ V̄(z) φ dz             (fuerza de ráfaga, linealizada)
// u(t) se sintetiza sumando armónicos con el espectro del MDOC (ecuación 4.4.10), σu = Iv(zs) V̄(zs), y cada
// armónico se reduce con las admitancias Rh y Rb (ecuaciones 4.4.11 y 4.4.12), como en el factor R² del manual.
// Se integra con el método de Newmark de aceleración promedio (incondicionalmente estable).
// Sin DOM: se prueba en Node.

(function (V) {
  'use strict';

  /** Generador de números aleatorios con semilla (mulberry32), para que la animación sea repetible. */
  function aleatorio(semilla) {
    let s = semilla >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * Turbulencia longitudinal u(t), en m/s, ya filtrada por las admitancias. Devuelve un Float64Array de N valores.
   * @param {{Vm:number, Iv:number, L:number, H:number, b:number, dt:number, N:number, nMax?:number, semilla?:number}} p
   */
  function turbulencia({ Vm, Iv, L, H, b, dt, N, nMax = 2, semilla = 1 }) {
    const dur = N * dt;
    const dn = 1 / dur;
    const K = Math.floor(nMax / dn);
    const azar = aleatorio(semilla);
    const sigma2 = Math.pow(Iv * Vm, 2);
    const u = new Float64Array(N);
    const { espectro, admitancia } = V.dinamico;
    for (let k = 1; k <= K; k++) {
      const n = k * dn;
      const Su = (sigma2 * espectro(n, L, Vm)) / n; // densidad espectral, m²/s² por Hz
      const chi = admitancia((4.6 * H * n) / Vm) * admitancia((4.6 * b * n) / Vm);
      const a = Math.sqrt(2 * Su * dn * chi);
      const fase = 2 * Math.PI * azar();
      const w = 2 * Math.PI * n * dt;
      // recurrencia de seno para no llamar Math.sin N veces por armónico
      let s0 = Math.sin(fase - w), s1 = Math.sin(fase);
      const c2 = 2 * Math.cos(w);
      u[0] += a * s1;
      for (let i = 1; i < N; i++) {
        const s2 = c2 * s1 - s0;
        u[i] += a * s2;
        s0 = s1;
        s1 = s2;
      }
    }
    return u;
  }

  /**
   * Respuesta del primer modo. Entradas en unidades SI.
   * @param {object} p  m (kg/m), H, b (m), Ca, lambda, n (Hz), zeta, rho (kg/m³), perfil [{z, Vm}] (m, m/s),
   *                    Vm, Iv, L (en zs), duracion (s, por omisión 600), dt (s), semilla
   * @returns {{t:Float64Array, q:Float64Array, a:Float64Array, u:Float64Array, qMedia:number, sigmaA:number,
   *            aPico:number, sigmaQ:number, qPico:number, Mg:number, Pmedia:number, J:number}}
   */
  function responder(p) {
    const { m, H, b, Ca, lambda, n, zeta, rho = 1.225, perfil, Vm, Iv, L, duracion = 600, semilla = 7 } = p;
    const dt = p.dt || Math.min(0.05, 1 / (20 * n));
    const arranque = 60; // s que se descartan para quitar el transitorio
    const N = Math.round((duracion + arranque) / dt);
    const phi = (z) => Math.pow(Math.max(z, 0) / H, lambda);
    // Integrales por la regla del trapecio sobre el perfil
    let I2 = 0, I1 = 0;
    for (let i = 1; i < perfil.length; i++) {
      const [p0, p1] = [perfil[i - 1], perfil[i]];
      const h = p1.z - p0.z;
      I2 += (h * (p0.Vm * p0.Vm * phi(p0.z) + p1.Vm * p1.Vm * phi(p1.z))) / 2;
      I1 += (h * (p0.Vm * phi(p0.z) + p1.Vm * phi(p1.z))) / 2;
    }
    const Mg = (m * H) / (2 * lambda + 1);
    const w = 2 * Math.PI * n;
    const Kg = Mg * w * w;
    const Cg = 2 * zeta * w * Mg;
    const Pmedia = 0.5 * rho * b * Ca * I2;
    const J = rho * b * Ca * I1;
    const u = turbulencia({ Vm, Iv, L, H, b, dt, N, nMax: Math.max(2, 4 * n), semilla });

    // Newmark, aceleración promedio (γ = 1/2, β = 1/4)
    const qMedia = Pmedia / Kg;
    let q = qMedia, v = 0, acc = (J * u[0]) / Mg;
    const Kef = Kg + (2 * Cg) / dt + (4 * Mg) / (dt * dt);
    const i0 = Math.round(arranque / dt);
    const M = N - i0;
    const t = new Float64Array(M), qs = new Float64Array(M), as = new Float64Array(M), us = new Float64Array(M);
    for (let i = 1; i < N; i++) {
      const P = Pmedia + J * u[i];
      const Pef = P + Mg * ((4 / (dt * dt)) * q + (4 / dt) * v + acc) + Cg * ((2 / dt) * q + v);
      const qN = Pef / Kef;
      const vN = (2 / dt) * (qN - q) - v;
      const aN = (4 / (dt * dt)) * (qN - q) - (4 / dt) * v - acc;
      q = qN;
      v = vN;
      acc = aN;
      if (i >= i0) {
        const k = i - i0;
        t[k] = k * dt;
        qs[k] = q;
        as[k] = acc;
        us[k] = u[i];
      }
    }
    let sa = 0, sq = 0, aPico = 0, qPico = 0;
    for (let k = 0; k < M; k++) {
      sa += as[k] * as[k];
      sq += (qs[k] - qMedia) * (qs[k] - qMedia);
      aPico = Math.max(aPico, Math.abs(as[k]));
      qPico = Math.max(qPico, qs[k]);
    }
    return { t, q: qs, a: as, u: us, dt, qMedia, sigmaA: Math.sqrt(sa / M), aPico, sigmaQ: Math.sqrt(sq / M), qPico, Mg, Pmedia, J };
  }

  V.simulacion = { aleatorio, turbulencia, responder };
})(globalThis.Viento = globalThis.Viento || {});
