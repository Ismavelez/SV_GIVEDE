// Mapas de velocidad regional y de altitud: sitio por coordenadas (MDOC 2020, inciso 4.2.2, Figuras 4.2.1 a 4.2.3).
// Las rejillas vienen del Sistema Viento V2.0 (archivos NetCDF de INEEL-CFE) convertidas por
// herramientas/convertir-mapas.py a src/datos/mapas/mapa-<clave>.js. Cada mapa pesa de 0.8 a 2.5 MB, así que se
// carga solo cuando hace falta, con una etiqueta <script> (funciona con doble clic, sin servidor).
//
// Rejilla: 2000 × 2000 nodos, longitud -118° a -84° y latitud 12° a 35°; un nodo cada 0.017° (1.8 km) por 0.0115° (1.3 km).
// La app interpola bilinealmente entre los 4 nodos que rodean el punto. El Sistema Viento no interpola: toma un solo
// nodo, con la regla que reproduce celdaSistemaViento (se usa en las pruebas para verificar que los datos son los mismos).

(function (V) {
  'use strict';
  const { EntradaInvalida } = V.errores;

  const CLAVES = { msnm: 'msnm', 10: 'P10', 50: 'P50', 200: 'P200', Q5: 'Q5', Q15: 'Q15' };
  const decodificados = {};
  const enCurso = {};

  /** Carga el script de datos de un mapa. En el navegador agrega una etiqueta <script>; en Node, las pruebas lo reemplazan. */
  let cargadorScript = function (clave) {
    return new Promise((resolver, rechazar) => {
      const s = document.createElement('script');
      s.src = `src/datos/mapas/mapa-${clave}.js`;
      s.onload = () => resolver();
      s.onerror = () => rechazar(new Error(`No se pudo cargar el mapa ${clave} (src/datos/mapas/mapa-${clave}.js)`));
      document.head.append(s);
    });
  };

  async function base64AGzipBytes(b64) {
    let bytes;
    if (typeof atob === 'function') {
      const bin = atob(b64);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    } else {
      bytes = Uint8Array.from(Buffer.from(b64, 'base64'));
    }
    const flujo = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(flujo).arrayBuffer());
  }

  /** Decodifica un mapa: q[i·ny + j] = (valor · escala) + 1, con 0 = sin dato. */
  async function decodificar(meta) {
    const crudo = await base64AGzipBytes(meta.datos);
    const dif = meta.tipo === 'int16' ? new Int16Array(crudo.buffer, crudo.byteOffset, crudo.byteLength / 2)
                                      : new Int32Array(crudo.buffer, crudo.byteOffset, crudo.byteLength / 4);
    const { nx, ny } = meta;
    if (dif.length !== nx * ny) throw new Error(`Mapa ${meta.clave}: se esperaban ${nx * ny} valores y hay ${dif.length}`);
    const q = new Uint16Array(nx * ny);
    for (let i = 0; i < nx; i++) {
      let acum = 0;
      const base = i * ny;
      for (let j = 0; j < ny; j++) {
        acum += dif[base + j];
        q[base + j] = acum;
      }
    }
    return { ...meta, datos: undefined, q };
  }

  /** Deja listo un mapa ('msnm', 10, 50 o 200). Devuelve una promesa. */
  async function cargar(cual) {
    const clave = CLAVES[cual];
    if (!clave) throw new EntradaInvalida('mapa', `no existe el mapa "${cual}"; usa msnm, 10, 50, 200, Q5 o Q15`);
    if (decodificados[clave]) return decodificados[clave];
    if (!enCurso[clave]) {
      enCurso[clave] = (async () => {
        if (!(V.datosMapas && V.datosMapas[clave])) await cargadorScript(clave);
        const m = await decodificar(V.datosMapas[clave]);
        delete V.datosMapas[clave].datos; // libera la cadena base64
        decodificados[clave] = m;
        return m;
      })();
    }
    return enCurso[clave];
  }

  function listo(cual) {
    const m = decodificados[CLAVES[cual]];
    if (!m) throw new Error(`El mapa ${cual} no está cargado; llama primero a Viento.mapas.cargar(${JSON.stringify(cual)})`);
    return m;
  }

  function nodo(m, i, j) {
    if (i < 0 || j < 0 || i >= m.nx || j >= m.ny) return null;
    const q = m.q[i * m.ny + j];
    return q === 0 ? null : (q - 1) / m.escala;
  }

  /**
   * Valor del mapa en (lon, lat) por interpolación bilineal. Si alguno de los 4 nodos no tiene dato (costa),
   * promedia los que sí tienen con sus pesos. Devuelve { valor, nodos, completo } o null si el punto queda fuera.
   */
  function valor(cual, lon, lat) {
    const m = listo(cual);
    const fx = (lon - m.x0) / m.dx;
    const fy = (lat - m.y0) / m.dy;
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    const tx = fx - i;
    const ty = fy - j;
    const esquinas = [[i, j, (1 - tx) * (1 - ty)], [i + 1, j, tx * (1 - ty)], [i, j + 1, (1 - tx) * ty], [i + 1, j + 1, tx * ty]];
    let suma = 0;
    let peso = 0;
    let nodos = 0;
    for (const [a, b, w] of esquinas) {
      const v = nodo(m, a, b);
      if (v === null) continue;
      suma += v * w;
      peso += w;
      nodos++;
    }
    if (nodos === 0 || peso < 1e-9) return null;
    return { valor: suma / peso, nodos, completo: nodos === 4 };
  }

  /**
   * Nodo que usa el Sistema Viento V2.0 para (lon, lat): i = piso((lon + 118) / 0.017) − 1, j = piso((lat − 12) / 0.0115).
   * Deducido corriendo el programa en 6 puntos (memoria técnica). Solo para pruebas y comparación.
   */
  function celdaSistemaViento(cual, lon, lat) {
    const m = listo(cual);
    const i = Math.floor((lon + 118) / 0.017) - 1;
    const j = Math.floor((lat - 12) / 0.0115);
    return { i, j, valor: nodo(m, i, j) };
  }

  /** Distancia en km entre dos puntos (haversine, radio medio de 6371 km). */
  function distanciaKm(lon1, lat1, lon2, lat2) {
    const r = Math.PI / 180;
    const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(a));
  }

  /** La ciudad del Apéndice 4C más cercana a (lon, lat), con su distancia en km. */
  function ciudadCercana(lon, lat) {
    let mejor = null;
    for (const c of V.datos.ciudades) {
      const d = distanciaKm(lon, lat, c.lon, c.lat);
      if (!mejor || d < mejor.distanciaKm) mejor = { ciudad: c, distanciaKm: d };
    }
    return mejor;
  }

  function validarCoordenadas(lon, lat) {
    V.validar.numero('longitud', lon);
    V.validar.numero('latitud', lat);
    if (lon > 0) throw new EntradaInvalida('longitud', 'en México la longitud es negativa (oeste), por ejemplo -103.4');
    if (lon < -118 || lon > -84 || lat < 12 || lat > 35) {
      throw new EntradaInvalida('coordenadas', 'el punto está fuera de los mapas del MDOC (longitud -118° a -84°, latitud 12° a 35°)');
    }
  }

  /**
   * Datos del sitio por coordenadas: VR del mapa del periodo de retorno del grupo y altitud del mapa de altitud.
   * Requiere cargados el mapa de altitud y el de ese periodo. La temperatura no está en los mapas: la da el usuario.
   */
  function sitioPorCoordenadas(lon, lat, grupo) {
    validarCoordenadas(lon, lat);
    const Tr = V.velocidad.periodoRetorno(grupo);
    const vr = valor(Tr, lon, lat);
    const alt = valor('msnm', lon, lat);
    if (!vr || !alt) throw new EntradaInvalida('coordenadas', 'el punto cae en el mar o fuera del territorio cubierto por los mapas');
    const cerca = ciudadCercana(lon, lat);
    const fig = { 10: '4.2.3', 50: '4.2.2', 200: '4.2.1' }[Tr];
    return {
      VR: vr.valor,
      Tr,
      msnm: alt.valor,
      completo: vr.completo && alt.completo,
      fuenteVR: `Mapa de isotacas de ${Tr} años (Figura ${fig}), interpolado en ${lat.toFixed(4)}°, ${lon.toFixed(4)}°`,
      fuenteMsnm: 'Mapa de altitud del Sistema Viento V2.0, interpolado',
      ciudadCercana: cerca,
    };
  }

  /** Velocidad regional óptima por coordenadas: mapa de Q = 5 (Figura 4.2.5) o Q = 15 (Figura 4.2.4). Requiere el mapa cargado. */
  function optimaPorCoordenadas(lon, lat, Q) {
    validarCoordenadas(lon, lat);
    const v = valor(`Q${Q}`, lon, lat);
    if (!v) throw new EntradaInvalida('coordenadas', 'el punto cae en el mar o fuera del territorio cubierto por los mapas');
    return { VR: v.valor, Q, completo: v.completo,
      fuenteVR: `Mapa de velocidades regionales óptimas con Q = ${Q} (Figura ${Q === 15 ? '4.2.4' : '4.2.5'}), interpolado en ${lat.toFixed(4)}°, ${lon.toFixed(4)}°` };
  }

  V.mapas = {
    optimaPorCoordenadas,
    cargar,
    valor,
    celdaSistemaViento,
    distanciaKm,
    ciudadCercana,
    sitioPorCoordenadas,
    validarCoordenadas,
    /** Solo para pruebas en Node: reemplaza la forma de cargar el script de datos. */
    usarCargador(fn) {
      cargadorScript = fn;
    },
  };
})(globalThis.Viento = globalThis.Viento || {});
