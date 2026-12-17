// Libro de Excel (.xlsx) sin librerías: hojas con texto y números, encabezados en negritas y columnas con ancho.
// Las cifras se guardan como números (con 2 o más decimales a la vista), así que se pueden usar en fórmulas.
// Requiere: zip.js.

(function (V) {
  'use strict';

  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    // Caracteres de control no permitidos en XML 1.0.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

  /** Letra de la columna (0 → A, 26 → AA). */
  function columna(i) {
    let s = '';
    for (i += 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
    return s;
  }

  /** Nombre de hoja válido: sin : \ / ? * [ ] y de 31 caracteres o menos, sin repetir. */
  function nombreHoja(n, usados) {
    let base = String(n || 'Hoja').replace(/[:\\/?*[\]]/g, ' ').trim().slice(0, 31) || 'Hoja';
    let nombre = base, k = 2;
    while (usados.has(nombre.toLowerCase())) nombre = `${base.slice(0, 28)} ${k++}`;
    usados.add(nombre.toLowerCase());
    return nombre;
  }

  /**
   * Celda: número → número con formato 0.00 (o el que diga `decimales`); texto → texto; {v, b:true} → negritas;
   * null/undefined/'' → vacía. Fila `titulo` en negritas grandes; filas en `encabezados` en negritas con fondo.
   */
  function hojaXml(h) {
    const filasXml = [];
    const anchos = [];
    h.filas.forEach((fila, r) => {
      const celdas = [];
      const esEnc = (h.encabezados || []).includes(r);
      fila.forEach((valor, c) => {
        let v = valor, estilo = esEnc ? 2 : 0;
        if (v && typeof v === 'object' && 'v' in v) {
          if (v.b) estilo = 2;
          if (v.titulo) estilo = 1;
          v = v.v;
        }
        if (v === null || v === undefined || v === '') return;
        const ref = `${columna(c)}${r + 1}`;
        const largo = typeof v === 'number' ? 10 : String(v).length;
        anchos[c] = Math.max(anchos[c] || 8, Math.min(60, largo + 2));
        if (typeof v === 'number' && Number.isFinite(v)) {
          const est = estilo === 2 ? 2 : Number.isInteger(v) && Math.abs(v) < 1e6 && h.enteros ? 0 : 3;
          celdas.push(`<c r="${ref}"${est ? ` s="${est}"` : ''}><v>${v}</v></c>`);
        } else {
          celdas.push(`<c r="${ref}" t="inlineStr"${estilo ? ` s="${estilo}"` : ''}><is><t xml:space="preserve">${esc(v)}</t></is></c>`);
        }
      });
      filasXml.push(`<row r="${r + 1}">${celdas.join('')}</row>`);
    });
    const cols = anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w || 8}" customWidth="1"/>`).join('');
    const congelar = h.congelar ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${h.congelar}" topLeftCell="A${h.congelar + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` : '';
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      congelar + (cols ? `<cols>${cols}</cols>` : '') + `<sheetData>${filasXml.join('')}</sheetData></worksheet>`;
  }

  const ESTILOS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<numFmts count="1"><numFmt numFmtId="164" formatCode="0.00##"/></numFmts>' +
    '<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
    '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFDCE6F2"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>' +
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

  /**
   * @param {{nombre:string, filas:any[][], encabezados?:number[], congelar?:number}[]} hojas
   * @param {{titulo?:string, autor?:string}} op
   * @returns {Uint8Array} contenido del .xlsx
   */
  function crear(hojas, op = {}) {
    if (!hojas.length) throw new Error('el libro necesita al menos una hoja');
    const usados = new Set();
    const nombres = hojas.map((h) => nombreHoja(h.nombre, usados));
    const archivos = [
      { nombre: '[Content_Types].xml', datos: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
        hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') + '</Types>' },
      { nombre: '_rels/.rels', datos: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>' },
      { nombre: 'docProps/core.xml', datos: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">' +
        `<dc:title>${esc(op.titulo || 'Cargas por viento')}</dc:title><dc:creator>${esc(op.autor || 'App de viento MDOC 2020 (ISHERVEL)')}</dc:creator></cp:coreProperties>` },
      { nombre: 'xl/workbook.xml', datos: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
        nombres.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>' },
      { nombre: 'xl/_rels/workbook.xml.rels', datos: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
        `<Relationship Id="rId${hojas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
      { nombre: 'xl/styles.xml', datos: ESTILOS },
      ...hojas.map((h, i) => ({ nombre: `xl/worksheets/sheet${i + 1}.xml`, datos: hojaXml(h) })),
    ];
    return V.zip.crear(archivos);
  }

  /** Redondea para Excel sin perder precisión útil (evita 0.30000000000000004). */
  const num = (x, d = 4) => (Number.isFinite(x) ? Math.round(x * 10 ** d) / 10 ** d : '');

  V.xlsx = { crear, columna, num };
})(globalThis.Viento = globalThis.Viento || {});
