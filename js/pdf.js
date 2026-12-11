/**
 * Lightweight offline PDF generator for the customer request recap.
 * No CDN, tracking, server, data upload or third-party dependency.
 * Creates real A4 PDF bytes with standard PDF fonts; V4 sends them in memory.
 * The generated PDF is a REQUEST, never a contractual contractor quote.
 */
(function () {
  "use strict";

  const PAGE_WIDTH = 595.28;
  const PAGE_HEIGHT = 841.89;
  const LEFT = 49;
  const RIGHT = 49;
  const CONTENT_WIDTH = PAGE_WIDTH - LEFT - RIGHT;
  const BOTTOM_LIMIT = 753;

  const PALETTE = {
    blue: [0.03, 0.37, 0.59],
    navy: [0.04, 0.20, 0.31],
    cyan: [0.17, 0.74, 0.78],
    yellow: [1.0, 0.81, 0.32],
    dark: [0.11, 0.19, 0.24],
    muted: [0.32, 0.42, 0.47],
    light: [0.89, 0.94, 0.96],
    white: [1, 1, 1]
  };

  // WinAnsi encoding supports Western European letters and common punctuation.
  const CP1252 = {
    "€": 128, "‚": 130, "ƒ": 131, "„": 132, "…": 133,
    "†": 134, "‡": 135, "ˆ": 136, "‰": 137, "Š": 138,
    "‹": 139, "Œ": 140, "Ž": 142, "‘": 145, "’": 146,
    "“": 147, "”": 148, "•": 149, "–": 150, "—": 151,
    "˜": 152, "™": 153, "š": 154, "›": 155, "œ": 156,
    "ž": 158, "Ÿ": 159
  };

  function toByteString(value) {
    let bytes = "";
    for (const char of String(value == null ? "" : value)) {
      const code = char.codePointAt(0);
      if ((code >= 32 && code <= 126) || (code >= 160 && code <= 255)) {
        bytes += String.fromCharCode(code);
      } else if (char === "\t" || char === "\n" || char === "\r") {
        bytes += " ";
      } else if (Object.prototype.hasOwnProperty.call(CP1252, char)) {
        bytes += String.fromCharCode(CP1252[char]);
      } else {
        bytes += "?";
      }
    }
    return bytes;
  }

  function pdfEscape(text) {
    return toByteString(text).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  }

  function rgb(values) {
    return values.map((v) => Number(v).toFixed(3)).join(" ");
  }

  function safe(value, fallback = "Non précisé") {
    const text = String(value == null ? "" : value).replace(/\s+/g, " ").trim();
    return text || fallback;
  }

  function wrapWords(value, maxWidth, fontSize, bold = false) {
    const normalized = safe(value);
    const words = normalized.split(/\s+/);
    const approximateUnit = (bold ? 0.56 : 0.515) * fontSize;
    const lines = [];
    let current = "";

    // Estimate widths conservatively; never allow a single word to overflow.
    function fits(str) {
      let score = 0;
      for (const char of str) {
        if ("iIl'.,:;!| ".includes(char)) score += approximateUnit * 0.46;
        else if ("MW@%Q".includes(char)) score += approximateUnit * 1.53;
        else score += approximateUnit;
      }
      return score <= maxWidth;
    }

    for (const word of words) {
      let remainder = word;
      while (remainder && !fits(remainder)) {
        let cut = remainder.length;
        while (cut > 1 && !fits(remainder.slice(0, cut) + "-")) cut--;
        if (current) {
          lines.push(current);
          current = "";
        }
        lines.push(remainder.slice(0, cut) + "-");
        remainder = remainder.slice(cut);
      }
      if (!remainder) continue;
      const candidate = current ? current + " " + remainder : remainder;
      if (fits(candidate)) current = candidate;
      else {
        if (current) lines.push(current);
        current = remainder;
      }
    }

    if (current) lines.push(current);
    return lines.length ? lines : [""];
  }

  class OfflinePdf {
    constructor() {
      this.pages = [];
      this.page = null;
      this.cursor = 0;
      this.newPage();
    }

    command(cmd) {
      this.page.push(cmd);
    }

    rect(x, top, width, height, color) {
      this.command(`${rgb(color)} rg ${x.toFixed(2)} ${(PAGE_HEIGHT - top - height).toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re f`);
    }

    line(x1, top1, x2, top2, color, width = 1) {
      this.command(`${rgb(color)} RG ${width.toFixed(2)} w ${x1.toFixed(2)} ${(PAGE_HEIGHT - top1).toFixed(2)} m ${x2.toFixed(2)} ${(PAGE_HEIGHT - top2).toFixed(2)} l S`);
    }

    text(x, top, value, size = 10, color = PALETTE.dark, bold = false) {
      const font = bold ? "F2" : "F1";
      this.command(`BT /${font} ${size.toFixed(2)} Tf ${rgb(color)} rg 1 0 0 1 ${x.toFixed(2)} ${(PAGE_HEIGHT - top).toFixed(2)} Tm (${pdfEscape(value)}) Tj ET`);
    }

    newPage() {
      this.page = [];
      this.pages.push(this.page);
      this.cursor = 161;
      this.rect(0, 0, PAGE_WIDTH, 13, PALETTE.blue);
      this.rect(LEFT, 33, 55, 49, PALETTE.blue);
      this.text(58, 67, "67", 30, PALETTE.yellow, true);
      this.text(116, 49, "ALSACE INNOVE", 17, PALETTE.navy, true);
      this.text(116, 66, "Rénovation • Aménagement • Entretien", 9, PALETTE.muted);
      this.line(LEFT, 100, PAGE_WIDTH - RIGHT, 100, PALETTE.light, 1.5);
      this.text(LEFT, 125, "DEMANDE DE DEVIS", 21, PALETTE.navy, true);
      this.text(LEFT, 143, "Document de demande — non contractuel", 9, PALETTE.muted);
    }

    ensure(height) {
      if (this.cursor + height > BOTTOM_LIMIT) {
        this.newPage();
      }
    }

    heading(label) {
      this.ensure(39);
      this.cursor += 12;
      this.rect(LEFT, this.cursor - 10, 4, 15, PALETTE.cyan);
      this.text(LEFT + 14, this.cursor + 1, label.toUpperCase(), 11, PALETTE.blue, true);
      this.cursor += 24;
    }

    field(label, value) {
      const safeValue = safe(value);
      const lines = wrapWords(safeValue, CONTENT_WIDTH - 163, 10);
      const height = Math.max(21, lines.length * 14 + 5);
      this.ensure(height + 1);
      this.text(LEFT, this.cursor + 11, label, 9, PALETTE.muted, true);
      lines.forEach((line, index) => {
        this.text(LEFT + 158, this.cursor + 11 + index * 14, line, 10, PALETTE.dark);
      });
      this.cursor += height;
      this.line(LEFT, this.cursor, PAGE_WIDTH - RIGHT, this.cursor, PALETTE.light, 0.5);
    }

    paragraph(value) {
      const lines = wrapWords(value, CONTENT_WIDTH - 9, 10);
      for (const line of lines) {
        this.ensure(17);
        this.text(LEFT + 2, this.cursor + 10, line, 10, PALETTE.dark);
        this.cursor += 16;
      }
      this.cursor += 8;
    }

    finish() {
      const pageCount = this.pages.length;
      this.pages.forEach((page, index) => {
        const footerTop = 782;
        page.push(`${rgb(PALETTE.light)} RG 0.75 w ${LEFT.toFixed(2)} ${(PAGE_HEIGHT - footerTop).toFixed(2)} m ${(PAGE_WIDTH - RIGHT).toFixed(2)} ${(PAGE_HEIGHT - footerTop).toFixed(2)} l S`);
        page.push(`BT /F1 8 Tf ${rgb(PALETTE.muted)} rg 1 0 0 1 ${LEFT} ${(PAGE_HEIGHT - 800).toFixed(2)} Tm (67 Alsace innove - 07 77 07 45 26 - alsace-innove67@hotmail.com) Tj ET`);
        page.push(`BT /F1 8 Tf ${rgb(PALETTE.muted)} rg 1 0 0 1 492 ${(PAGE_HEIGHT - 800).toFixed(2)} Tm (Page ${index + 1}/${pageCount}) Tj ET`);
      });
      return this.build();
    }

    build() {
      const objects = [null];
      const add = (content) => {
        objects.push(content);
        return objects.length - 1;
      };

      const catalogId = add("");
      const pagesId = add("");
      const regularFontId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
      const boldFontId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
      const pageIds = [];

      for (const pageCommands of this.pages) {
        const stream = pageCommands.join("\n") + "\n";
        const contentId = add(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
        const pageId = add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_WIDTH.toFixed(2)} ${PAGE_HEIGHT.toFixed(2)}] /Resources << /Font << /F1 ${regularFontId} 0 R /F2 ${boldFontId} 0 R >> >> /Contents ${contentId} 0 R >>`);
        pageIds.push(pageId);
      }

      objects[catalogId] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
      objects[pagesId] = `<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] >>`;

      // The offset table is byte-accurate because each code unit in objects
      // has already been converted to its single-byte WinAnsi representation.
      let contents = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
      const offsets = [0];

      for (let i = 1; i < objects.length; i++) {
        offsets.push(contents.length);
        contents += `${i} 0 obj\n${objects[i]}\nendobj\n`;
      }

      const xrefOffset = contents.length;
      contents += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
      for (let i = 1; i < objects.length; i++) {
        contents += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
      }
      contents += `trailer\n<< /Size ${objects.length} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

      const bytes = new Uint8Array(contents.length);
      for (let i = 0; i < contents.length; i++) {
        bytes[i] = contents.charCodeAt(i) & 255;
      }
      return bytes;
    }
  }

  function generate(data) {
    const pdf = new OfflinePdf();
    const date = new Intl.DateTimeFormat("fr-FR", {
      year: "numeric", month: "long", day: "numeric"
    }).format(new Date());

    pdf.field("Date de la demande", date);
    pdf.heading("Coordonnées du demandeur");
    pdf.field("Profil", data.profil);
    if (data.organisation) pdf.field("Organisation / agence", data.organisation);
    pdf.field("Nom et prénom", `${data.prenom} ${data.nom}`);
    pdf.field("Téléphone", data.telephone);
    pdf.field("E-mail", data.email);
    pdf.field("Adresse du chantier", data.adresse);
    pdf.field("Code postal / commune", [data.codePostal, data.commune].filter(Boolean).join(" "));

    pdf.heading("Votre projet");
    pdf.field("Prestations", data.prestations.join(", "));
    if (data.surface) pdf.field("Surface approximative", `${data.surface} m²`);
    if (data.prestations.includes("Nettoyage de matelas")) {
      pdf.field("Nombre de matelas", data.nombreMatelas);
      pdf.field("Format", data.formatMatelas);
      pdf.field("Motif", data.motifMatelas);
      pdf.field("Accès", data.accesMatelas);
    }
    const textileServices = ["Nettoyage de tapis", "Nettoyage de canapé", "Nettoyage de doudoune", "Nettoyage de textiles / tissus"];
    if (data.prestations.some((service) => textileServices.includes(service))) {
      pdf.field("Articles textiles", data.typeTextile);
      pdf.field("Quantité / pièces", data.quantiteTextile);
      pdf.field("Matière", data.matiereTextile);
      pdf.field("Besoin textile", data.besoinTextile);
    }
    if (data.prestations.includes("Demande liée aux nuisibles")) {
      if (data.nuisiblePrestation) pdf.field("Prestation nuisibles", data.nuisiblePrestation);
      pdf.field("Problème observé", data.nuisibleType);
      pdf.field("Lieu concerné", data.nuisibleZone);
      pdf.field("Depuis quand", data.nuisibleDepuis);
      if (data.nuisibleIndices) pdf.field("Indices observés", data.nuisibleIndices);
    }
    pdf.field("Type d'intervention", data.frequence);
    pdf.field("Délai souhaité", data.delai);
    pdf.field("Visite sur place", data.visite);
    if (data.disponibilites) pdf.field("Disponibilités", data.disponibilites);

    pdf.heading("Description détaillée");
    pdf.paragraph(data.description);

    // The header already states that this is a non-contractual request.
    // Avoid creating an almost empty extra PDF page for a redundant box.
    if (pdf.cursor + 78 <= BOTTOM_LIMIT) {
      pdf.cursor += 11;
      pdf.rect(LEFT, pdf.cursor, CONTENT_WIDTH, 57, [0.94, 0.97, 0.98]);
      pdf.text(LEFT + 13, pdf.cursor + 21, "DOCUMENT NON CONTRACTUEL", 10, PALETTE.navy, true);
      pdf.text(LEFT + 13, pdf.cursor + 37, "Cette demande ne fixe aucun prix ni engagement de l'entreprise.", 9, PALETTE.muted);
      pdf.cursor += 65;
    }

    return pdf.finish();
  }

  window.AlsacePdf = Object.freeze({ generate });
})();
