// ZIP mínimo sin compresión (método "stored"), suficiente para armar un .docx en el navegador sin librerías.
// Etapa 5. Funciona igual en Node (pruebas) que en el navegador.

(function (V) {
  'use strict';

  const TABLA_CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = TABLA_CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  /**
   * @param {{nombre:string, datos:(string|Uint8Array)}[]} archivos
   * @returns {Uint8Array}
   */
  function crear(archivos) {
    const enc = new TextEncoder();
    const partes = [], central = [];
    let desplazamiento = 0;
    const u16 = (v) => [v & 0xff, (v >>> 8) & 0xff];
    const u32 = (v) => [v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff];
    for (const a of archivos) {
      const nombre = enc.encode(a.nombre);
      const datos = typeof a.datos === 'string' ? enc.encode(a.datos) : a.datos;
      const crc = crc32(datos);
      // Hora fija (1 ene 2026) para que el mismo contenido dé el mismo archivo.
      const hora = 0, fecha = ((2026 - 1980) << 9) | (1 << 5) | 1;
      const local = [...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(hora), ...u16(fecha),
        ...u32(crc), ...u32(datos.length), ...u32(datos.length), ...u16(nombre.length), ...u16(0)];
      partes.push(Uint8Array.from(local), nombre, datos);
      central.push(Uint8Array.from([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(hora), ...u16(fecha),
        ...u32(crc), ...u32(datos.length), ...u32(datos.length), ...u16(nombre.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0),
        ...u32(0), ...u32(desplazamiento)]), nombre);
      desplazamiento += local.length + nombre.length + datos.length;
    }
    const tamCentral = central.reduce((s, p) => s + p.length, 0);
    const fin = Uint8Array.from([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(archivos.length), ...u16(archivos.length),
      ...u32(tamCentral), ...u32(desplazamiento), ...u16(0)]);
    const todo = [...partes, ...central, fin];
    const salida = new Uint8Array(todo.reduce((s, p) => s + p.length, 0));
    let i = 0;
    for (const p of todo) { salida.set(p, i); i += p.length; }
    return salida;
  }

  V.zip = { crear, crc32 };
})(globalThis.Viento = globalThis.Viento || {});
