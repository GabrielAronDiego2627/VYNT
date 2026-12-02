// VYNT · informe mensual en PDF
// Generador de PDF propio (sin librerías): fuentes estándar Helvetica, rectángulos, polígonos y una imagen JPEG.
// Recibe un objeto con los datos ya calculados por app.js y devuelve los bytes del PDF.
const ANCHO = [[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,350,556,350,222,556,333,1000,556,556,333,1000,667,333,1000,350,611,350,350,222,222,333,333,350,556,1000,333,1000,500,333,944,350,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,350,556,350,278,556,500,1000,556,556,333,1000,667,333,1000,350,611,350,350,278,278,500,500,350,556,1000,333,1000,556,333,944,350,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556]];
const PW = 595.28, PH = 841.89, M = 40, CW = PW - 2 * M, PIE = PH - 46;
const COL = { ink: '#121815', mut: '#5F6B64', lima: '#3DBB2E', verde: '#1F7D1A', tile: '#F1F4F2', linea: '#D8DED9', bajo: '#B08A1E', alto: '#3D8BC9', mal: '#C0392B' };
const WIN = { 0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F };
const SUST = { 0x00A0: ' ', 0x202F: ' ', 0x2009: ' ', 0x2212: '-', 0x2192: '>', 0x2190: '<', 0x2265: '>=', 0x2264: '<=', 0x00D7: 'x', 0x2011: '-' };
// texto -> códigos WinAnsi (lo que no existe en la fuente se sustituye o se quita)
function codigos(s) {
  const out = [];
  for (const ch of String(s ?? '')) {
    const c = ch.codePointAt(0);
    if (SUST[c] && c !== 0x00D7) { for (const x of SUST[c]) out.push(x.charCodeAt(0)); continue; }
    if (c >= 0x20 && c <= 0x7E) out.push(c);
    else if (c >= 0xA0 && c <= 0xFF) out.push(c);
    else if (WIN[c]) out.push(WIN[c]);
    else if (c === 0x0A || c === 0x09) out.push(0x20);
    // emojis y otros símbolos: se omiten
  }
  return out;
}
const ancho = (s, t, b) => codigos(s).reduce((a, c) => a + (ANCHO[b ? 1 : 0][c] || 556), 0) / 1000 * t;
function partir(s, max, t, b) { // reparte un texto en líneas que caben en max
  const lineas = []; let l = '';
  for (const p of String(s ?? '').split(/\s+/).filter(Boolean)) {
    const prueba = l ? l + ' ' + p : p;
    if (ancho(prueba, t, b) <= max || !l) l = prueba; else { lineas.push(l); l = p; }
  }
  if (l) lineas.push(l);
  return lineas.length ? lineas : [''];
}
const rgb = h => { const n = parseInt(String(h || '#000').replace('#', '').padEnd(6, '0').slice(0, 6), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255].map(v => +v.toFixed(3)).join(' '); };
const lum = h => { const n = parseInt(String(h).replace('#', ''), 16); return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; };
const n2 = v => +(+v).toFixed(2);
const cad = s => codigos(s).map(c => c === 0x28 || c === 0x29 || c === 0x5C ? '\\' + String.fromCharCode(c) : String.fromCharCode(c)).join('');

class Pdf {
  constructor() { this.pags = []; this.imgs = []; this.nueva(); }
  nueva() { this.c = []; this.pags.push(this.c); }
  Y(y) { return n2(PH - y); }
  texto(x, y, s, o = {}) {
    const t = o.t || 10, b = !!o.b; let xx = x;
    if (o.al === 'r') xx = x - ancho(s, t, b); else if (o.al === 'c') xx = x - ancho(s, t, b) / 2;
    this.c.push(`BT /${b ? 'F2' : 'F1'} ${t} Tf ${rgb(o.c || COL.ink)} rg ${n2(xx)} ${this.Y(y)} Td (${cad(s)}) Tj ET`);
  }
  rect(x, y, w, h, c) { this.c.push(`${rgb(c)} rg ${n2(x)} ${this.Y(y + h)} ${n2(w)} ${n2(h)} re f`); }
  linea(x1, y1, x2, y2, c, g = 1) { this.c.push(`${rgb(c)} RG ${g} w ${n2(x1)} ${this.Y(y1)} m ${n2(x2)} ${this.Y(y2)} l S`); }
  poli(pts, c) { this.c.push(`${rgb(c)} rg ` + pts.map((p, i) => `${n2(p[0])} ${this.Y(p[1])} ${i ? 'l' : 'm'}`).join(' ') + ' h f'); }
  biselado(x, y, w, h, c, k = 7) { this.poli([[x, y], [x + w - k, y], [x + w, y + k], [x + w, y + h], [x + k, y + h], [x, y + h - k]], c); }
  imagen(img, x, y, w, h) {
    let i = this.imgs.indexOf(img); if (i < 0) { this.imgs.push(img); i = this.imgs.length - 1; }
    this.c.push(`q ${n2(w)} 0 0 ${n2(h)} ${n2(x)} ${this.Y(y + h)} cm /Im${i + 1} Do Q`);
  }
  bytes(titulo) {
    const enc = new TextEncoder(), partes = [], offs = [];
    let len = 0;
    const lat = s => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };
    const put = u => { partes.push(u); len += u.length; };
    const objs = []; // [id, partes]
    const nIm = this.imgs.length, nPg = this.pags.length;
    // ids: 1 catálogo, 2 páginas, 3 y 4 fuentes, 5 info, luego imágenes, luego (página, contenido) de cada página
    const idIm = i => 6 + i, idPg = i => 6 + nIm + i * 2, idCt = i => 7 + nIm + i * 2;
    const total = 5 + nIm + nPg * 2;
    put(lat('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'));
    const obj = (id, cuerpo, flujo) => {
      offs[id] = len;
      if (flujo) { put(lat(`${id} 0 obj\n${cuerpo}\nstream\n`)); put(flujo); put(lat('\nendstream\nendobj\n')); }
      else put(lat(`${id} 0 obj\n${cuerpo}\nendobj\n`));
    };
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Count ${nPg} /Kids [${this.pags.map((_, i) => idPg(i) + ' 0 R').join(' ')}] >>`);
    obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    obj(5, `<< /Title (${cad(titulo)}) /Producer (VYNT) /Creator (VYNT) >>`);
    this.imgs.forEach((im, i) => obj(idIm(i), `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.datos.length} >>`, im.datos));
    const xo = nIm ? `/XObject << ${this.imgs.map((_, i) => `/Im${i + 1} ${idIm(i)} 0 R`).join(' ')} >>` : '';
    this.pags.forEach((c, i) => {
      const flujo = lat(c.join('\n'));
      obj(idPg(i), `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> ${xo} >> /Contents ${idCt(i)} 0 R >>`);
      obj(idCt(i), `<< /Length ${flujo.length} >>`, flujo);
    });
    const xref = len;
    let x = `xref\n0 ${total + 1}\n0000000000 65535 f \n`;
    for (let id = 1; id <= total; id++) x += String(offs[id]).padStart(10, '0') + ' 00000 n \n';
    x += `trailer\n<< /Size ${total + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    put(lat(x));
    const out = new Uint8Array(len); let p = 0; partes.forEach(u => { out.set(u, p); p += u.length; });
    void enc; return out;
  }
}

// SVG del mapa muscular -> JPEG (fondo blanco). Si el navegador no lo permite, el informe sale sin mapa.
function svgAJpeg(svg, w, h) {
  return new Promise(res => {
    try {
      const img = new Image(), esc = 3;
      const fin = setTimeout(() => res(null), 4000);
      img.onload = () => {
        try {
          const cv = document.createElement('canvas'); cv.width = w * esc; cv.height = h * esc;
          const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(img, 0, 0, cv.width, cv.height);
          const b64 = cv.toDataURL('image/jpeg', 0.9).split(',')[1], bin = atob(b64), u = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          clearTimeout(fin); res({ datos: u, w: cv.width, h: cv.height });
        } catch (e) { clearTimeout(fin); res(null); }
      };
      img.onerror = () => { clearTimeout(fin); res(null); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    } catch (e) { res(null); }
  });
}

export async function crearInforme(D) {
  const pdf = new Pdf();
  let y = 0;
  const cabecera = () => {
    pdf.texto(M, 34, 'VYNT', { t: 11, b: true, c: COL.verde });
    pdf.texto(PW - M, 34, `Informe de ${D.mes.toLowerCase()} · ${D.nombre}`, { t: 8.5, c: COL.mut, al: 'r' });
    pdf.linea(M, 42, PW - M, 42, COL.lima, 1.2);
    y = 62;
  };
  const sitio = h => { if (y + h > PIE - 10) { pdf.nueva(); cabecera(); } };
  const seccion = (titulo, sub, alto = 60) => {
    sitio(alto + 34);
    y += 22; pdf.rect(M, y - 9, 4, 11, COL.lima); pdf.texto(M + 10, y, titulo, { t: 13, b: true });
    if (sub) { y += 14; partir(sub, CW, 8.5).forEach((l, i) => { if (i) y += 11; pdf.texto(M, y, l, { t: 8.5, c: COL.mut }); }); }
    y += 12;
  };
  const parrafo = (s, x, w, t = 9, c = COL.ink, b = false, int = 1.35) => { const ls = partir(s, w, t, b); ls.forEach((l, i) => pdf.texto(x, y + i * t * int, l, { t, c, b })); return ls.length * t * int; };

  // portada (cabecera grande)
  pdf.texto(M, 52, 'VYNT', { t: 30, b: true, c: COL.verde });
  pdf.texto(M + ancho('VYNT', 30, true) + 12, 52, 'INFORME MENSUAL', { t: 10, b: true, c: COL.mut });
  pdf.texto(M, 84, D.mes, { t: 22, b: true });
  y = 102;
  y += parrafo(`${D.nombre} · Objetivo del mes: ${D.objetivo.n} · Generado el ${D.generado}`, M, CW, 9, COL.mut);
  pdf.rect(M, y, CW, 2.2, COL.lima); y += 4;

  // 1. resumen
  seccion('Resumen del mes', D.mesPrev ? `Entre paréntesis, la diferencia con ${D.mesPrev}.` : null, 70);
  const n = D.kpis.length, gap = 8, tw = (CW - gap * (n - 1)) / n;
  D.kpis.forEach((k, i) => {
    const x = M + i * (tw + gap);
    pdf.biselado(x, y, tw, 64, COL.tile);
    pdf.texto(x + 9, y + 16, k.l, { t: 7.5, c: COL.mut, b: true });
    pdf.texto(x + 9, y + 40, k.v, { t: ancho(k.v, 19, true) > tw - 16 ? 14 : 19, b: true });
    if (k.d != null) pdf.texto(x + 9, y + 55, k.d, { t: 7.5, b: true, c: k.dn > 0 ? COL.verde : k.dn < 0 ? COL.mal : COL.mut });
  });
  y += 64;

  // 2. constancia
  seccion('Constancia', null, 160);
  const cw = 24, ch = 19, x0 = M;
  ['L', 'M', 'X', 'J', 'V', 'S', 'D'].forEach((d, i) => pdf.texto(x0 + i * cw + cw / 2 - 1, y + 8, d, { t: 7.5, b: true, c: COL.mut, al: 'c' }));
  const yc = y + 14;
  let filas = 0;
  for (let d = 1; d <= D.cal.nd; d++) {
    const pos = D.cal.ini + d - 1, f = Math.floor(pos / 7), c = pos % 7; filas = Math.max(filas, f + 1);
    const on = D.cal.dias.includes(d), xx = x0 + c * cw, yy = yc + f * ch;
    pdf.rect(xx + 1, yy + 1, cw - 2, ch - 2, on ? COL.lima : COL.tile);
    pdf.texto(xx + cw / 2, yy + 12.5, String(d), { t: 7.5, b: on, c: on ? '#FFFFFF' : COL.mut, al: 'c' });
  }
  const xr = M + 7 * cw + 24, wr = CW - 7 * cw - 24; let yr = y + 10;
  D.constancia.forEach(([l, v]) => { pdf.texto(xr, yr, l, { t: 9, c: COL.mut }); pdf.texto(xr + wr, yr, v, { t: 9.5, b: true, al: 'r' }); pdf.linea(xr, yr + 5, xr + wr, yr + 5, COL.linea, 0.5); yr += 18; });
  const ysave = y; y = yr + 4; const hp = parrafo(D.acsm, xr, wr, 8, COL.mut); y = ysave;
  y = Math.max(yc + filas * ch, yr + 4 + hp) + 4;

  // 3. fuerza
  seccion('Fuerza', 'Tus ejercicios con más series este mes. El 1RM se estima con la fórmula de Epley a partir de tus series.', 40 + Math.min(3, D.ejercicios.length) * 20);
  if (!D.ejercicios.length) { pdf.texto(M, y + 4, 'Este mes no hay series efectivas registradas.', { t: 9, c: COL.mut }); y += 14; }
  else {
    const cols = [[M + 6, 'Ejercicio', 'l'], [M + 268, 'Sesiones', 'r'], [M + 338, '1RM inicio', 'r'], [M + 408, '1RM final', 'r'], [M + 456, 'Cambio', 'r'], [M + CW - 2, 'Rango', 'r']];
    cols.forEach(([x, t, al]) => pdf.texto(x, y + 6, t, { t: 7.5, b: true, c: COL.mut, al: al === 'r' ? 'r' : undefined }));
    y += 12;
    D.ejercicios.forEach((e, i) => {
      sitio(20);
      if (i % 2 === 0) pdf.rect(M, y, CW, 20, COL.tile);
      let nom = e.n; while (ancho(nom, 9, true) > 200 && nom.length > 4) nom = nom.slice(0, -2).trim() + '…';
      pdf.texto(M + 6, y + 13.5, nom, { t: 9, b: true });
      pdf.texto(M + 268, y + 13.5, String(e.ses), { t: 9, al: 'r' });
      pdf.texto(M + 338, y + 13.5, e.ini, { t: 9, al: 'r', c: COL.mut });
      pdf.texto(M + 408, y + 13.5, e.fin, { t: 9, al: 'r', b: true });
      pdf.texto(M + 456, y + 13.5, e.cambio, { t: 9, al: 'r', b: true, c: e.cn > 0 ? COL.verde : e.cn < 0 ? COL.mal : COL.mut });
      if (e.rango) {
        const tr = ancho(e.rango.n, 7.5, true) + 12, xp = M + CW - 2 - tr;
        pdf.biselado(xp, y + 4, tr, 12, e.rango.c, 4);
        pdf.texto(xp + tr / 2, y + 12.6, e.rango.n, { t: 7.5, b: true, c: lum(e.rango.c) > 0.6 ? COL.ink : '#FFFFFF', al: 'c' });
      }
      y += 20;
    });
    y += 8; pdf.texto(M, y + 4, D.records, { t: 8.5, c: COL.mut }); y += 8;
  }

  // 4. rangos y logros (mapa)
  const mapa = D.mapaSvg ? await svgAJpeg(D.mapaSvg, 262, 372) : null;
  const mw = 200, mh = mw * 372 / 262;
  seccion('Rangos y logros', null, mh + 30);
  const ym = y;
  if (mapa) pdf.imagen(mapa, M, ym, mw, mh);
  else pdf.texto(M, ym + 12, 'Mapa muscular no disponible en este navegador.', { t: 8, c: COL.mut });
  let yl = ym + mh + 10;
  D.leyenda.forEach((r, i) => { const xx = M + (i % 2) * 100, yy = yl + Math.floor(i / 2) * 13; pdf.rect(xx, yy - 7, 9, 9, r.c); pdf.texto(xx + 13, yy + 0.5, r.n, { t: 7.5, c: COL.mut }); });
  yl += Math.ceil(D.leyenda.length / 2) * 13;
  const xl = M + mw + 30, wl = CW - mw - 30; y = ym + 4;
  pdf.texto(xl, y + 6, 'Músculos que han subido de rango', { t: 10, b: true }); y += 20;
  if (!D.subidas.length) { y += parrafo('Este mes no has subido de rango en ningún músculo. Sigue sumando: la progresión llega con constancia.', xl, wl, 8.5, COL.mut); }
  D.subidas.slice(0, 10).forEach(s => { pdf.texto(xl, y, s.m, { t: 9, b: true }); const t = `${s.de} > ${s.a}`; pdf.texto(xl + wl, y, t, { t: 8.5, c: COL.verde, b: true, al: 'r' }); pdf.linea(xl, y + 5, xl + wl, y + 5, COL.linea, 0.5); y += 16; });
  if (D.subidas.length > 10) { pdf.texto(xl, y, `y ${D.subidas.length - 10} más`, { t: 8, c: COL.mut }); y += 14; }
  y += 14; pdf.texto(xl, y, 'Logros conseguidos', { t: 10, b: true }); y += 16;
  if (!D.logros.length) y += parrafo('Ningún logro nuevo este mes.', xl, wl, 8.5, COL.mut);
  D.logros.slice(0, 8).forEach(l => { pdf.rect(xl, y - 7, 6, 6, COL.lima); pdf.texto(xl + 12, y, l.n, { t: 9, b: true }); y += 11; if (l.d) { y += parrafo(l.d, xl + 12, wl - 12, 7.5, COL.mut) - 2; } y += 5; });
  y = Math.max(y, yl) + 4;

  // 5. volumen por músculo
  const colW = (CW - 20) / 2, filasV = Math.ceil(D.volumen.length / 2), escala = D.volEscala;
  seccion('Volumen semanal por músculo', `Series efectivas por semana (principal 1, secundario 0,5). Referencia para ${D.objetivo.n.toLowerCase()}: ${D.objetivo.smin}-${D.objetivo.smax} series. La franja verde clara es el rango recomendado.`, filasV * 17 + 40);
  D.volumen.forEach((v, i) => {
    const cx = M + (i >= filasV ? colW + 20 : 0), yy = y + (i % filasV) * 17;
    pdf.texto(cx, yy + 9, v.z, { t: 8.5, b: v.v > 0, c: v.v > 0 ? COL.ink : COL.mut });
    const bx = cx + 110, bw = colW - 150, k = bw / escala;
    pdf.rect(bx, yy + 2, bw, 8, COL.tile);
    pdf.rect(bx + D.objetivo.smin * k, yy + 2, (D.objetivo.smax - D.objetivo.smin) * k, 8, '#CDEBC8');
    if (v.v > 0) pdf.rect(bx, yy + 4, Math.min(bw, v.v * k), 4, v.est === 'ok' ? COL.lima : v.est === 'bajo' ? COL.bajo : COL.alto);
    pdf.texto(cx + colW, yy + 9, v.txt, { t: 8.5, b: true, al: 'r', c: v.est === 'ok' ? COL.verde : v.est === 'bajo' ? COL.bajo : v.est === 'alto' ? COL.alto : COL.mut });
  });
  y += filasV * 17 + 2;
  [['En rango', COL.lima], ['Por debajo', COL.bajo], ['Por encima', COL.alto]].forEach(([t, c], i) => { const xx = M + i * 90; pdf.rect(xx, y + 2, 9, 5, c); pdf.texto(xx + 13, y + 7.5, t, { t: 7.5, c: COL.mut }); });
  y += 12;

  // 6. equilibrio
  seccion('Equilibrio muscular', 'Compara músculos que trabajan en sentidos opuestos. Lo ideal es una relación entre 0,8 y 1,25.', 90);
  D.equilibrio.forEach((p, i) => {
    sitio(24);
    if (i % 2 === 0) pdf.rect(M, y, CW, 22, COL.tile);
    pdf.texto(M + 6, y + 14, p.n, { t: 9, b: true });
    pdf.texto(M + 190, y + 14, p.ratio, { t: 8.5, c: COL.mut });
    pdf.texto(M + 320, y + 14, p.nota, { t: 8.5, c: COL.mut });
    pdf.texto(M + CW - 6, y + 14, p.estado, { t: 9, b: true, al: 'r', c: p.e === 'ok' ? COL.verde : p.e === 'des' ? COL.bajo : COL.mut });
    y += 22;
  });

  // 7. recomendaciones
  seccion('Para el mes que viene', 'Recomendaciones automáticas a partir de tus datos de este mes.', 80);
  D.recs.forEach((r, i) => {
    const wt = CW - 44, lti = partir(r.t, wt, 10, true), lt = partir(r.txt, wt, 9), ls = partir('Fuente: ' + r.src, wt, 7.5);
    const h = 16 + (lti.length - 1) * 13 + lt.length * 12 + ls.length * 10 + 12;
    sitio(h + 6);
    pdf.biselado(M, y, CW, h, COL.tile, 8);
    pdf.rect(M + 10, y + 10, 16, 16, COL.lima); pdf.texto(M + 18, y + 21.5, String(i + 1), { t: 9.5, b: true, c: '#FFFFFF', al: 'c' });
    lti.forEach((l, j) => pdf.texto(M + 34, y + 21 + j * 13, l, { t: 10, b: true }));
    let yy = y + 21 + (lti.length - 1) * 13 + 13; lt.forEach(l => { pdf.texto(M + 34, yy, l, { t: 9 }); yy += 12; });
    yy += 1; ls.forEach(l => { pdf.texto(M + 34, yy, l, { t: 7.5, c: COL.mut }); yy += 10; });
    y += h + 6;
  });
  sitio(30); y += 10;
  y += parrafo('Los 1RM son estimaciones. Los rangos se ajustan a tu sexo, tu peso corporal del día de cada sesión y tu edad. Este informe es orientativo y no sustituye el consejo de un profesional de las Ciencias de la Actividad Física y del Deporte.', M, CW, 7.5, COL.mut);

  // pie de página con número de página
  const tot = pdf.pags.length;
  pdf.pags.forEach((c, i) => {
    pdf.c = c;
    pdf.linea(M, PIE + 10, PW - M, PIE + 10, COL.linea, 0.6);
    pdf.texto(M, PIE + 24, 'VYNT · vynt-fit.vercel.app', { t: 7.5, c: COL.mut });
    pdf.texto(PW - M, PIE + 24, `Página ${i + 1} de ${tot}`, { t: 7.5, c: COL.mut, al: 'r' });
  });
  return pdf.bytes(`VYNT · Informe de ${D.mes.toLowerCase()}`);
}
