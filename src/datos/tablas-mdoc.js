// Tablas del MDOC CFE Diseño por Viento 2020 que usa la etapa 1.
// Capturadas del PDF de trabajo el 16 dic 2026 y verificadas con los 8 casos de validación.

(function (V) {
  'use strict';
  V.datos = V.datos || {};

  /**
   * Tabla 4.2.2 — Valores de c, α y δ por categoría de terreno.
   * c: coeficiente de escala de rugosidad; alfa: exponente de la variación con la altura;
   * delta: altura gradiente, en m.
   */
  V.datos.tabla422 = {
    1: { c: 1.142, alfa: 0.061, delta: 280 },
    2: { c: 1.0, alfa: 0.095, delta: 350 },
    3: { c: 0.832, alfa: 0.14, delta: 410 },
    4: { c: 0.668, alfa: 0.192, delta: 470 },
  };

  /** Tabla 4.2.1 — Categorías de terreno, resumidas para la interfaz. */
  V.datos.tabla421 = {
    1: 'Terreno abierto, prácticamente plano, sin obstrucciones (costas planas, lagos, pastizales, campos aéreos)',
    2: 'Terreno plano u ondulado con pocas obstrucciones (campos de cultivo con setos, árboles o construcciones dispersas)',
    3: 'Terreno cubierto por numerosas obstrucciones estrechamente espaciadas (áreas urbanas, suburbanas y de bosques; construcciones del tamaño de casas)',
    4: 'Terreno con numerosas obstrucciones largas, altas y estrechamente espaciadas (grandes centros urbanos y complejos industriales)',
  };

  /** Tabla 4.3.1 — Presión barométrica Ω (mm de Hg) según la altitud (msnm). */
  V.datos.tabla431 = {
    altitud: [0, 500, 1000, 1500, 2000, 2500, 3000, 3500],
    omega: [760, 720, 675, 635, 600, 565, 530, 495],
  };

  /**
   * Tabla 4.2.3 — Factor de topografía local FT.
   * Para sitios expuestos (promontorios, terraplenes) se calcula con las ecuaciones 4.2.6 a 4.2.8,
   * que se implementan en una etapa posterior; mientras, el usuario captura el valor.
   */
  V.datos.tabla423 = {
    protegido: { FT: 0.9, ejemplos: 'Valles cerrados' },
    normal: { FT: 1.0, ejemplos: 'Terreno prácticamente plano, pendientes menores de 5%' },
    expuesto: { FT: null, ejemplos: 'Promontorios y terraplenes: ecuaciones 4.2.6 a 4.2.8' },
  };

  /**
   * Inciso 4.2.2.1 — Periodo de retorno, en años, según el grupo de importancia.
   * El grupo A+ no tiene periodo fijo: su VR sale de un estudio de peligro eólico del sitio
   * y no debe ser menor que 1.2 veces la VR de 200 años (factorMinimoGrupoAmas).
   */
  V.datos.periodoRetornoPorGrupo = { A: 200, B: 50, C: 10 };
  V.datos.factorMinimoGrupoAmas = 1.2;

  // ───────────── Etapa 2: construcciones con planta rectangular cerrada (inciso 4.3.5.1) ─────────────

  /**
   * Tabla 4.3.2 — Cpe de muros de barlovento (MB) y sotavento (MS). Techos a una o dos aguas.
   * barlovento: 0.80 para cualquier dirección, inclinación y d/b.
   * sotaventoNormal (θ = 0°, viento normal a la cumbrera), según la inclinación γ del techo:
   *   γ < 10°: interpolar en d/b entre (1, -0.50), (2, -0.30), (4, -0.20)
   *   10° <= γ <= 15°: -0.30;  γ = 20°: -0.40
   *   γ >= 25°: interpolar en d/b entre (0.1, -0.75) y (0.3, -0.50)
   * sotaventoParalelo (θ = 90°): interpolar en d/b entre (1, -0.50), (2, -0.30), (4, -0.20)
   * Nota 2 de la tabla: se permite interpolar linealmente en d/b y en γ.
   */
  V.datos.tabla432 = {
    barlovento: 0.8,
    sotaventoMenor10: { db: [1, 2, 4], cpe: [-0.5, -0.3, -0.2] },
    sotaventoPendiente: { gamma: [10, 15, 20], cpe: [-0.3, -0.3, -0.4] },
    sotaventoMayor25: { db: [0.1, 0.3], cpe: [-0.75, -0.5] },
    sotaventoParalelo: { db: [1, 2, 4], cpe: [-0.5, -0.3, -0.2] },
  };

  /** Tabla 4.3.3 — Cpe de muros laterales por distancia desde la arista de barlovento, en múltiplos de h. */
  V.datos.tabla433 = { limites: [1, 2, 3], cpe: [-0.65, -0.5, -0.3, -0.2] };

  /**
   * Tabla 4.3.4(a) — Cpe de la cubierta de barlovento (CB) para γ >= 10°. Casos 1 y 2.
   * Filas por h/d (0.25, 0.50, 1.00); columnas por γ (10 a 35°). Para γ >= 45°: caso 1 = 0, caso 2 = 0.8 sen γ.
   */
  V.datos.tabla434a = {
    hd: [0.25, 0.5, 1.0],
    gamma: [10, 15, 20, 25, 30, 35],
    caso1: [
      [-0.7, -0.5, -0.3, -0.2, -0.2, 0.0],
      [-0.9, -0.7, -0.4, -0.3, -0.2, -0.2],
      [-1.3, -1.0, -0.7, -0.5, -0.3, -0.2],
    ],
    caso2: [
      [-0.3, 0.0, 0.2, 0.3, 0.4, 0.5],
      [-0.4, -0.3, 0.0, 0.2, 0.3, 0.4],
      [-0.6, -0.5, -0.3, 0.0, 0.2, 0.3],
    ],
  };

  /**
   * Tabla 4.3.4(b) — Cpe por zonas de techo: CB y CS para γ < 10° y cubiertas transversales (viento paralelo
   * a la cumbrera) de techos a una o dos aguas con cualquier inclinación. Zonas por distancia desde la arista
   * superior del muro de barlovento, en múltiplos de h. Filas para h/d <= 0.5 y h/d >= 1.0 (los valores entre
   * paréntesis del manual se incluyen para interpolar).
   */
  V.datos.tabla434b = {
    limites: [0.5, 1, 2, 3],
    menor05: { caso1: [-0.9, -0.9, -0.5, -0.3, -0.2], caso2: [-0.4, -0.4, 0.0, 0.1, 0.2] },
    mayor1: { caso1: [-1.3, -0.7, -0.7, -0.7, -0.7], caso2: [-0.6, -0.3, -0.3, -0.3, -0.3] },
  };

  /**
   * Tabla 4.3.4(c) — Cpe de la cubierta de sotavento (CS) para γ >= 10°.
   * Filas por h/d (0.25, 0.50, 1.00); columnas γ = 10, 15, 20°. Para γ >= 25°:
   * b/d <= 3: -0.60;  3 < b/d < 8: -0.06 (7 + b/d);  b/d >= 8: -0.90 (sin depender de h/d).
   */
  V.datos.tabla434c = {
    hd: [0.25, 0.5, 1.0],
    gamma: [10, 15, 20],
    cpe: [
      [-0.3, -0.5, -0.6],
      [-0.5, -0.5, -0.6],
      [-0.7, -0.6, -0.6],
    ],
  };

  /** Tabla 4.3.5 — Factor de reducción KA por área tributaria A (m²): interpolar entre 10, 25 y 100 m². */
  V.datos.tabla435 = { area: [10, 25, 100], KA: [1.0, 0.9, 0.8] };

  /** Inciso 4.3.5.1.1 — Factor Kra para recubrimientos y anclajes (1.0 para estructura principal y secundarios). */
  V.datos.Kra = { recubrimientos: 1.5, estructura: 1.0 };

  /**
   * Tabla 4.3.8(a) — Cpi sin aberturas dominantes (permeabilidad). Varios valores = casos de carga separados.
   * Los casos 1 y 2 dependen de si el muro de barlovento es permeable; 'Cpe' significa Cpi = Cpe del muro de barlovento.
   */
  V.datos.tabla438a = {
    sellada: { cpi: [-0.2, 0.0], texto: 'Construcción sellada eficientemente, ventanas que no abren (caso 4, Figura 4.3.6 f)' },
    todosPermeables: { cpi: [-0.3, 0.0], texto: 'Todos los muros igualmente permeables (caso 3, Figura 4.3.6 e)' },
    unoBarloventoPermeable: { cpi: ['Cpe'], texto: 'Un muro permeable, el de barlovento (caso 1a, Figura 4.3.6 a)' },
    unoBarloventoImpermeable: { cpi: [-0.3], texto: 'Un muro permeable, el de barlovento impermeable (caso 1b, Figura 4.3.6 b)' },
    variosBarloventoPermeable: { cpi: [-0.1, 0.2], texto: 'Dos o tres muros permeables, entre ellos el de barlovento (caso 2a, Figura 4.3.6 c)' },
    variosBarloventoImpermeable: { cpi: [-0.3], texto: 'Dos o tres muros permeables, el de barlovento impermeable (caso 2b, Figura 4.3.6 d)' },
  };

  /**
   * Tabla 4.3.6 — Factor de presión local KL para recubrimientos y sus soportes (Figuras 4.3.4(a) a (e)).
   * a0 = mín(0.2 b, 0.2 d, h). area: área de afectación máxima en múltiplos de a0²; franja: proximidad al borde
   * en múltiplos de a0 (null = cualquiera; 'mas' = a más de a0). presion: 'empuje' o 'succion'. Límite KL·Cpe >= -3.0.
   */
  // Tabla 4.3.9: techos a dos aguas en claros múltiples (θ = 0° y 180°). c y g se toman de la Tabla 4.3.4.
  V.datos.tabla439 = { a: 0.70, s: -0.20, mMenor10: [-0.30, 0.20], mMayor10: [-0.50, 0.30] };

  // Tabla 4.3.10: techos dentados en forma de sierra. [caso 1, caso 2] (un solo valor si no cambia).
  V.datos.tabla4310 = {
    a0: { a: [0.70], c: [-0.90], g: [-0.90], j: [-0.50, 0.20], m: [-0.50, 0.50], n: [-0.50, 0.30], x: [-0.30, 0.50], y: [-0.40], s: [-0.20] },
    a180: { a: [-0.20], c: [-0.20, 0.20], g: [-0.30], j: [-0.20, 0.20], m: [-0.40], n: [-0.40], x: [-0.70], y: [-0.30], s: [0.70] },
  };

  // Tabla 4.3.7: factor de reducción Kr por parapetos.
  V.datos.tabla437 = { hHasta25: { hp_h: [0.07, 0.10, 0.20], Kr: [1.0, 0.8, 0.5] }, hMayor25: { hp_D: [0.02, 0.03, 0.05], Kr: [1.0, 0.8, 0.5] } };

  V.datos.tabla436 = {
    MBA1: { caso: 1, presion: 'empuje', area: 0.25, franja: null, KL: 1.5 },
    CBC1: { caso: 2, presion: 'succion', area: 0.25, franja: 1, KL: 3.0 },
    CBA1: { caso: 3, presion: 'succion', area: 1, franja: 1, KL: 1.5 },
    CBA2: { caso: 4, presion: 'succion', area: 0.25, franja: 0.5, KL: 2.0 },
    CSA3: { caso: 5, presion: 'succion', area: 1, franja: 1, KL: 1.5 },
    CSA4: { caso: 6, presion: 'succion', area: 0.25, franja: 0.5, KL: 2.0 },
    MLA1: { caso: 7, presion: 'succion', area: 1, franja: 1, KL: 1.5, hD: 'hasta1' },
    MLA2: { caso: 8, presion: 'succion', area: 0.25, franja: 0.5, KL: 2.0, hD: 'hasta1' },
    MLA3: { caso: 9, presion: 'succion', area: 0.25, franja: 'mas', KL: 1.5, hD: 'mayor1' },
    MLA4: { caso: 10, presion: 'succion', area: 1, franja: 1, KL: 2.0, hD: 'mayor1' },
    MLA5: { caso: 11, presion: 'succion', area: 0.25, franja: 0.5, KL: 3.0, hD: 'mayor1' },
    limiteKLCpe: -3.0,
  };

  /**
   * Tabla 4.3.8(b) — Cpi con abertura dominante (mayor al 0.5% del área de la superficie), según la relación r
   * entre el área de aberturas dominantes de una superficie y la suma de aberturas del resto (con permeabilidad).
   * Columnas exactas del manual: r = 0.5, 1, 2, 3, >= 6. Se usa la columna elegida; no se interpola.
   * 'k' significa Cpi = k · Cpe de la superficie con la abertura, en el centroide de la abertura (nota 2).
   */
  V.datos.tabla438b = {
    relaciones: ['0.5', '1', '2', '3', '6'],
    barlovento: { '0.5': [-0.3, 0.0], 1: [-0.1, 0.2], 2: [{ k: 0.7 }], 3: [{ k: 0.85 }], 6: [{ k: 1 }] },
    otra: { '0.5': [-0.3, 0.0], 1: [-0.3, 0.0], 2: [{ k: 1 }], 3: [{ k: 1 }], 6: [{ k: 1 }] },
  };

  // ───────────── Etapa 7: análisis dinámico de edificios (inciso 4.4 y Apéndice 4B) ─────────────

  /** Tabla 4.4.1 — Velocidad media: b̄ (escala de rugosidad) y α' (exponente), por categoría de terreno. */
  V.datos.tabla441 = {
    1: { b: 1.17, alfa: 0.1 },
    2: { b: 1.0, alfa: 0.14 },
    3: { b: 0.82, alfa: 0.19 },
    4: { b: 0.61, alfa: 0.26 },
  };

  /** Tabla 4.4.2 — Turbulencia: d̄, ᾱ (escala de longitud), z0, zmín y zmáx en m, por categoría de terreno. */
  V.datos.tabla442 = {
    1: { d: 0.12, alfa: 0.44, z0: 0.001, zmin: 1, zmax: 200 },
    2: { d: 0.17, alfa: 0.52, z0: 0.02, zmin: 2, zmax: 200 },
    3: { d: 0.25, alfa: 0.61, z0: 0.2, zmin: 5, zmax: 200 },
    4: { d: 0.39, alfa: 0.67, z0: 1.0, zmin: 10, zmax: 200 },
  };

  /** Tabla 4.4.3 — Relación de amortiguamiento estructural de edificios. */
  V.datos.tabla443 = {
    concreto: { zeta: 0.016, texto: 'Edificio de concreto reforzado o presforzado' },
    acero: { zeta: 0.008, texto: 'Edificio de acero' },
    mixto: { zeta: 0.013, texto: 'Estructura mixta de concreto y acero' },
  };

  /** Tabla 4.4.5 — Constantes de vórtices periódicos para prismas cuadrados; St del inciso 4.4.9.1. */
  V.datos.tabla445prisma = { Car: 0.04, Kamax: 6.0, aL: 0.4, St: 0.12 };

  /** Tabla B.4 — Límite de aceleración de edificios, en mili-g: a ln(n1,y) + c, válido para 0.20 <= n1,y <= 1.00 Hz. */
  V.datos.tablaB4 = {
    oficinas: { a: -4.35, c: 5.5, texto: 'Oficinas' },
    residencial: { a: -2.36, c: 3.0, texto: 'Residencial' },
    nMin: 0.2,
    nMax: 1.0,
  };
})(globalThis.Viento = globalThis.Viento || {});
