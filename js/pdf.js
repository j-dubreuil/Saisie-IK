/*
 * Générateur PDF minimal pour la demande d'IK : une page A4, polices standard
 * Helvetica (non incorporées), un logo JPEG, tracés vectoriels. Sans dépendance.
 * Les coordonnées sont celles de la feuille A4 : origine en haut à gauche, unité = 1 pt.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.IKPdf = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const PAGE = { w: 596, h: 842 };

  // Largeurs des caractères WinAnsi 32 à 255, en millièmes d'em. Mesurées sur Liberation Sans,
  // police métriquement compatible avec Helvetica/Arial : elles servent à centrer, aligner et souligner.
  const WIDTHS = {
    regular: [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,0,556,0,222,556,333,1000,556,556,333,1000,667,333,1000,0,611,0,0,222,222,333,333,350,556,1000,333,1000,500,333,944,0,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,552,400,549,333,333,333,576,537,333,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,549,611,556,556,556,556,500,556,500],
    bold: [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,0,556,0,278,556,500,1000,556,556,333,1000,667,333,1000,0,611,0,0,278,278,500,500,350,556,1000,333,1000,556,333,944,0,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,552,400,549,333,333,333,576,556,333,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,549,611,611,611,611,611,556,611,556],
  };

  // Caractères Unicode hors Latin-1 présents dans l'encodage WinAnsi (Windows-1252).
  const CP1252 = { 0x20ac: 0x80, 0x2013: 0x96, 0x2014: 0x97, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2026: 0x85, 0x0152: 0x8c, 0x0153: 0x9c };

  /** Texte -> octets WinAnsi ; les caractères non représentables deviennent « ? ». */
  function toBytes(str) {
    const out = [];
    for (const ch of String(str)) {
      const c = ch.codePointAt(0);
      if (c >= 32 && c < 127) out.push(c);
      else if (c >= 160 && c < 256) out.push(c);
      else if (CP1252[c] !== undefined) out.push(CP1252[c]);
      else out.push(63);
    }
    return out;
  }

  /** Largeur d'un texte en pt. font = "regular" ou "bold". */
  function textWidth(str, font, size) {
    let w = 0;
    for (const b of toBytes(str)) w += WIDTHS[font][b - 32] || 0;
    return (w * size) / 1000;
  }

  /** Géométrie du tableau : début des lignes, hauteur de ligne, fin du tableau. */
  // Les lignes commencent à y = 215 et doivent finir avant y = 598 : en dessous viennent les totaux
  // (+38), le trait (+48), la signature (jusqu'à +146 = 782) puis le pied de page à y = 816, sans
  // jamais se toucher. Au-delà, la hauteur de ligne diminue (plancher de 13).
  function layout(n) {
    const top = 215, maxEnd = 598;
    let rh = 23.25;
    if (top + rh * (n + 1) > maxEnd) rh = Math.max(13, (maxEnd - top) / (n + 1));
    return { top, rh, end: top + rh * (n + 1) };
  }

  const hex = (bytes) => bytes.map((b) => b.toString(16).padStart(2, "0")).join("");
  const num = (x) => (Math.round(x * 100) / 100).toString();
  function rgb(c) {
    const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
    return v.map((x) => num(x * 1000) / 1000).join(" ");
  }

  /** Lit la taille et le nombre de composantes d'un JPEG (marqueurs SOFn). */
  function jpegInfo(b) {
    if (b[0] !== 0xff || b[1] !== 0xd8) throw new Error("Logo : ce n'est pas un JPEG");
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i += 1; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8], comps: b[i + 9] };
      }
      i += 2 + ((b[i + 2] << 8) | b[i + 3]);
    }
    throw new Error("Logo : dimensions introuvables");
  }

  /** Page en cours de construction : accumule les opérateurs du flux de contenu. */
  function createPage() {
    const ops = [];
    const Y = (y) => PAGE.h - y;
    const api = {
      rect(x, y, w, h, fill, stroke, lw) {
        if (fill) ops.push(`${rgb(fill)} rg`);
        if (stroke) ops.push(`${rgb(stroke)} RG ${num(lw || 1)} w`);
        ops.push(`${num(x)} ${num(Y(y + h))} ${num(w)} ${num(h)} re ${fill && stroke ? "B" : fill ? "f" : "S"}`);
      },
      line(x1, y1, x2, y2, color, lw) {
        ops.push(`${rgb(color)} RG ${num(lw)} w ${num(x1)} ${num(Y(y1))} m ${num(x2)} ${num(Y(y2))} l S`);
      },
      polygon(points, fill) {
        const p = points.map(([x, y], i) => `${num(x)} ${num(Y(y))} ${i ? "l" : "m"}`).join(" ");
        ops.push(`${rgb(fill)} rg ${p} f`);
      },
      /** y = ligne de base. align : "left" | "center" | "right". maxWidth : réduit la taille pour tenir. */
      text(str, x, y, o) {
        let size = o.size;
        if (o.maxWidth) {
          const w = textWidth(str, o.font, size);
          if (w > o.maxWidth) size = (size * o.maxWidth) / w;
        }
        const w = textWidth(str, o.font, size);
        const x0 = o.align === "center" ? x - w / 2 : o.align === "right" ? x - w : x;
        ops.push(`BT ${rgb(o.color || "#000000")} rg /${o.font === "bold" ? "F2" : "F1"} ${num(size)} Tf ${num(x0)} ${num(Y(y))} Td <${hex(toBytes(str))}> Tj ET`);
        return { x: x0, w, size };
      },
      image(x, y, w, h) {
        ops.push(`q ${num(w)} 0 0 ${num(h)} ${num(x)} ${num(Y(y + h))} cm /Im1 Do Q`);
      },
      content: () => ops.join("\n"),
    };
    return api;
  }

  /** Assemble le fichier PDF (objets, table des références, fin de fichier). */
  function assemble(page, jpeg, title) {
    const info = jpegInfo(jpeg);
    const cs = info.comps === 1 ? "/DeviceGray" : info.comps === 3 ? "/DeviceRGB" : null;
    if (!cs) throw new Error("Logo : JPEG CMYK non pris en charge");
    const enc = new TextEncoder();
    const content = enc.encode(page.content());
    const utf16 = [0xfe, 0xff];
    for (let i = 0; i < title.length; i++) utf16.push(title.charCodeAt(i) >> 8, title.charCodeAt(i) & 255);
    const font = (name) => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
    const objs = [
      enc.encode("<< /Type /Catalog /Pages 2 0 R >>"),
      enc.encode("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"),
      enc.encode(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.w} ${PAGE.h}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> /XObject << /Im1 7 0 R >> >> /Contents 4 0 R >>`),
      concat([enc.encode(`<< /Length ${content.length} >>\nstream\n`), content, enc.encode("\nendstream")]),
      enc.encode(font("Helvetica")),
      enc.encode(font("Helvetica-Bold")),
      concat([enc.encode(`<< /Type /XObject /Subtype /Image /Width ${info.w} /Height ${info.h} /ColorSpace ${cs} /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`), jpeg, enc.encode("\nendstream")]),
      enc.encode(`<< /Title <${hex(utf16)}> /Producer (Saisie IK) >>`),
    ];
    const parts = [enc.encode("%PDF-1.4\n")];
    const offsets = [];
    let pos = parts[0].length;
    objs.forEach((o, i) => {
      offsets.push(pos);
      const chunk = concat([enc.encode(`${i + 1} 0 obj\n`), o, enc.encode("\nendobj\n")]);
      parts.push(chunk);
      pos += chunk.length;
    });
    let xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
    for (const o of offsets) xref += `${String(o).padStart(10, "0")} 00000 n \n`;
    xref += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 8 0 R >>\nstartxref\n${pos}\n%%EOF\n`;
    parts.push(enc.encode(xref));
    return concat(parts);
  }

  function concat(chunks) {
    const out = new Uint8Array(chunks.reduce((s, c) => s + c.length, 0));
    let o = 0;
    for (const c of chunks) { out.set(c, o); o += c.length; }
    return out;
  }

  /**
   * Dessine la demande d'IK.
   * model : { name, cv, rows:[[date, km, libellé]], totalKm, amount, sigDate, address, title }
   * jpeg : octets du logo (Uint8Array).
   */
  function build(model, jpeg) {
    const GREEN = "#6aa84f", ORANGE = "#ff9900", WHITE = "#ffffff", BLUE = "#1155cc";
    const p = createPage();
    const L = layout(model.rows.length);
    const s = L.end + 38;
    const logo = jpegInfo(jpeg);

    p.rect(31, 28, 525, 63, GREEN);
    p.image(41, 32, (54 * logo.w) / logo.h, 54);
    p.text("CPTS DES COTEAUX RHODANIENS", 313.5, 66, { font: "bold", size: 21, color: WHITE, align: "center" });
    p.rect(31, 91, 525, 29, ORANGE, GREEN, 0.6);
    p.text("Demande Indemnités kilométriques", 293.5, 110, { font: "bold", size: 13, color: WHITE, align: "center" });

    const tri = (x, y) => p.polygon([[x, y - 4.6], [x + 5, y - 4.6], [x + 2.5, y - 1.4]], "#000000");
    const lab = { font: "bold", size: 10.5 }, val = { font: "regular", size: 10.5 };
    p.text("Nom :", 31, 154, lab);
    const n = p.text(model.name, 80, 154, val);
    tri(n.x + n.w + 4, 154);
    const t = p.text("Type de véhicule :", 31, 172.5, lab);
    const v = p.text("100% électrique", 31 + t.w + 5, 172.5, val);
    tri(v.x + v.w + 4, 172.5);
    p.text("CV :", 382, 154, lab);
    const c = p.text(model.cv, 431, 154, val);
    tri(c.x + c.w + 4, 154);
    p.line(382, 169, 391, 169, "#000000", 1.2);
    p.polygon([[390, 165.5], [395, 169], [390, 172.5]], "#000000");
    const link = p.text("Calcul des IK", 398, 172.5, { font: "regular", size: 10.5, color: BLUE });
    p.line(link.x, 174.4, link.x + link.w, 174.4, BLUE, 0.6);

    p.rect(31, 197, 525, 18, GREEN);
    const head = { font: "bold", size: 9.3, color: WHITE };
    p.text("Date", 71, 209.5, { ...head, align: "center" });
    p.text("Distance (Km)", 166, 209.5, { ...head, align: "center" });
    p.text("Déplacement", 346, 209.5, { ...head, align: "center" });
    p.text("Montant", 548, 209.5, { ...head, align: "right" });
    const rows = model.rows.concat([["", "", ""]]);
    rows.forEach((r, i) => {
      const { size, labelSize } = rowFont(String(r[2]), L.rh);
      const y = L.top + i * L.rh;
      p.rect(31, y, 525, L.rh, i % 2 ? "#d9ead3" : WHITE);
      const base = y + L.rh / 2 + size * 0.35;
      const o = { font: "regular", size, align: "center" };
      p.text(String(r[0]), 71, base, o);
      p.text(String(r[1]), 166, base, o);
      p.text(String(r[2]), 346, base, { ...o, size: labelSize });
    });

    p.text(`TOTAL KM : ${model.totalKm}`, 31, s + 10, lab);
    p.text(`TOTAL en EUR : ${model.amount}`, 382, s + 10, lab);
    p.line(33, s + 48, 554, s + 48, "#888888", 0.8);
    p.text("Transmis au Trésorier de la CPTS", 31, s + 76, val);
    p.text("Date et signature :", 31, s + 120, lab);
    p.text(`Le ${model.sigDate}`, 31, s + 146, val);
    p.text(model.address, 298, 816, { font: "bold", size: 10, align: "center" });

    return assemble(p, jpeg, model.title);
  }

  /** Taille de police d'une ligne du tableau, et taille réduite pour que le libellé tienne dans la colonne. */
  const COL_WIDTH = 240;
  function rowFont(label, rh) {
    const size = Math.min(7.5, rh * 0.42);
    const w = textWidth(label, "regular", size);
    return { size, labelSize: w > COL_WIDTH ? (size * COL_WIDTH) / w : size };
  }

  return { PAGE, layout, rowFont, textWidth, toBytes, jpegInfo, build };
});
