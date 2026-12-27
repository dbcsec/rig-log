/* Local CSV, ICS, PDF, and Excel (.xlsx) export — no CDNs. */
(function (global) {
  const enc = new TextEncoder();
  // Watermark marketing: every exported log/report carries a small Rig Log credit line.
  const RIGLOG_MARK = "Tracked with Rig Log — free offline RV maintenance log at https://getriglog.com";

  function download(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function csvEscape(v) {
    const s = v == null ? "" : String(v);
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  }

  function toCSV(rows) {
    return rows.map((r) => r.map(csvEscape).join(",")).join("\r\n") + "\r\n";
  }

  function downloadCSV(filename, rows) {
    const bom = "\uFEFF";
    const withMark = rows.concat([[]], [[RIGLOG_MARK]]);
    download(filename, new Blob([bom + toCSV(withMark)], { type: "text/csv;charset=utf-8" }));
  }

  function icsEscape(s) {
    return String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  }

  function foldIcs(line) {
    const bytes = [];
    let out = "";
    for (const ch of line) {
      const b = enc.encode(ch).length;
      if (bytes.length + b > 73) { out += "\r\n " + ch; bytes.length = 1 + b; }
      else { out += ch; bytes.push(b); }
    }
    return out;
  }

  function toICS(events, calName) {
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Rig Log//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      `X-WR-CALNAME:${icsEscape(calName || "Rig Log")}`,
    ];
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    events.forEach((ev, i) => {
      const day = (ev.date || "").replace(/-/g, "");
      if (!/^\d{8}$/.test(day)) return;
      const end = ev.endDate ? ev.endDate.replace(/-/g, "") : addDaysYmd(ev.date, 1).replace(/-/g, "");
      lines.push("BEGIN:VEVENT");
      lines.push(`UID:riglog-${ev.id || i}@local`);
      lines.push(`DTSTAMP:${stamp}`);
      lines.push(`DTSTART;VALUE=DATE:${day}`);
      lines.push(`DTEND;VALUE=DATE:${end}`);
      lines.push(foldIcs(`SUMMARY:${icsEscape(ev.title || "Reminder")}`));
      if (ev.description) lines.push(foldIcs(`DESCRIPTION:${icsEscape(ev.description)}`));
      lines.push("END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    return lines.join("\r\n") + "\r\n";
  }

  function addDaysYmd(ymd, n) {
    const [y, m, d] = ymd.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + n);
    const mm = String(dt.getMonth() + 1).padStart(2, "0");
    const dd = String(dt.getDate()).padStart(2, "0");
    return `${dt.getFullYear()}-${mm}-${dd}`;
  }

  function downloadICS(filename, events, calName) {
    download(filename, new Blob([toICS(events, calName)], { type: "text/calendar;charset=utf-8" }));
  }

  /* --- ZIP (for xlsx) --- */
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  // Compression is optional. The old version wrote to the stream before anything was reading from it,
  // which could stall forever on bigger files and made "Download Excel" hang. Now we read and write at
  // the same time, give up after 2 seconds, and fall back to storing the file uncompressed.
  async function deflateRaw(bytes) {
    if (typeof CompressionStream === "undefined") return null;
    try {
      const work = (async () => {
        const cs = new CompressionStream("deflate-raw");
        const reading = new Response(cs.readable).arrayBuffer();
        const writer = cs.writable.getWriter();
        writer.write(bytes).catch(() => {});
        writer.close().catch(() => {});
        return new Uint8Array(await reading);
      })();
      const timeout = new Promise((resolve) => setTimeout(() => resolve(null), 2000));
      return await Promise.race([work, timeout]);
    } catch (e) {
      return null;
    }
  }

  function u16(n) { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, n, true); return b; }
  function u32(n) { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n, true); return b; }

  function concat(parts) {
    const len = parts.reduce((a, p) => a + p.length, 0);
    const out = new Uint8Array(len);
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }

  const DOS_TIME = 0;
  const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1; // 2026-01-01; zip needs a valid date

  async function zipFiles(files) {
    // files: [{name, data: Uint8Array|string}]
    const locals = [];
    const centrals = [];
    let offset = 0;
    for (const f of files) {
      const name = enc.encode(f.name);
      const data = typeof f.data === "string" ? enc.encode(f.data) : f.data;
      const crc = crc32(data);
      let compressed = await deflateRaw(data);
      let method = 8;
      if (!compressed || compressed.length >= data.length) { compressed = data; method = 0; }
      const local = concat([
        u32(0x04034b50), u16(20), u16(0x0800), u16(method), u16(DOS_TIME), u16(DOS_DATE),
        u32(crc), u32(compressed.length), u32(data.length),
        u16(name.length), u16(0), name, compressed,
      ]);
      const central = concat([
        u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(method), u16(DOS_TIME), u16(DOS_DATE),
        u32(crc), u32(compressed.length), u32(data.length),
        u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0),
        u32(offset), name,
      ]);
      locals.push(local);
      centrals.push(central);
      offset += local.length;
    }
    const centralDir = concat(centrals);
    const end = concat([
      u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length),
      u32(centralDir.length), u32(offset), u16(0),
    ]);
    return concat([...locals, centralDir, end]);
  }

  function xmlEscape(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]
    ));
  }

  function sheetXml(rows) {
    let out = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    out += '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>';
    rows.forEach((row, r) => {
      out += `<row r="${r + 1}">`;
      row.forEach((val, c) => {
        const cell = colName(c) + (r + 1);
        if (val == null || val === "") {
          out += `<c r="${cell}"/>`;
        } else if (typeof val === "number" && Number.isFinite(val)) {
          out += `<c r="${cell}"><v>${val}</v></c>`;
        } else {
          out += `<c r="${cell}" t="inlineStr"><is><t>${xmlEscape(String(val))}</t></is></c>`;
        }
      });
      out += "</row>";
    });
    out += "</sheetData></worksheet>";
    return out;
  }

  function colName(i) {
    let s = "";
    i += 1;
    while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
    return s;
  }

  async function downloadXLSX(filename, sheets) {
    // sheets: [{name, rows}]
    const safe = (n, i) => (n || `Sheet${i + 1}`).replace(/[\\/?*[\]:]/g, " ").slice(0, 31);
    const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${sheets.map((s, i) => `<sheet name="${xmlEscape(safe(s.name, i))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets>
</workbook>`;
    const wbRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}
<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    const ctypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}
</Types>`;
    const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;
    const files = [
      { name: "[Content_Types].xml", data: ctypes },
      { name: "_rels/.rels", data: rels },
      { name: "xl/workbook.xml", data: workbook },
      { name: "xl/_rels/workbook.xml.rels", data: wbRels },
      { name: "xl/styles.xml", data: styles },
    ];
    sheets.forEach((s, i) => files.push({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheetXml((s.rows || []).concat([[]], [[RIGLOG_MARK]])) }));
    const bytes = await zipFiles(files);
    download(filename, new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    return bytes;
  }

  /* --- Minimal PDF (text, multipage) --- */
  // PDF text uses the built-in Courier font with WinAnsi encoding (one byte per character). Fancy
  // punctuation is mapped to its WinAnsi byte; anything the font cannot show becomes "?".
  const WINANSI = {
    "\u20AC": 0x80, "\u201A": 0x82, "\u0192": 0x83, "\u201E": 0x84, "\u2026": 0x85, "\u2020": 0x86, "\u2021": 0x87,
    "\u02C6": 0x88, "\u2030": 0x89, "\u0160": 0x8a, "\u2039": 0x8b, "\u0152": 0x8c, "\u017D": 0x8e,
    "\u2018": 0x91, "\u2019": 0x92, "\u201C": 0x93, "\u201D": 0x94, "\u2022": 0x95, "\u2013": 0x96, "\u2014": 0x97,
    "\u02DC": 0x98, "\u2122": 0x99, "\u0161": 0x9a, "\u203A": 0x9b, "\u0153": 0x9c, "\u017E": 0x9e, "\u0178": 0x9f,
    "\u2212": 0x2d, "\u00A0": 0x20, "\u2009": 0x20, "\u202F": 0x20, "\u2192": 0x2d, "\u00B7": 0xb7,
  };
  function winAnsi(s) {
    let out = "";
    for (const ch of String(s ?? "")) {
      const c = ch.codePointAt(0);
      if (c === 9 || c === 10 || c === 13) out += " ";
      else if (c >= 0x20 && c < 0x7f) out += ch;
      else if (WINANSI[ch] != null) out += String.fromCharCode(WINANSI[ch]);
      else if (c >= 0xa0 && c <= 0xff) out += ch;
      else out += "?";
    }
    return out;
  }
  function pdfEscape(s) {
    return winAnsi(s).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  }

  function downloadPDF(filename, { title, lines, footer }) {
    const pageW = 612, pageH = 792;
    const margin = 48;
    const fontSize = 10;
    const lineH = 13;
    const usable = pageH - margin * 2 - 36;
    const perPage = Math.floor(usable / lineH);
    const chunks = [];
    for (let i = 0; i < lines.length; i += perPage) chunks.push(lines.slice(i, i + perPage));
    if (!chunks.length) chunks.push([""]);

    const objects = [];
    const add = (s) => { objects.push(s); return objects.length; };

    add("<< /Type /Catalog /Pages 2 0 R >>");
    const pageIds = [];
    const contentIds = [];
    // placeholder for pages object at 2
    objects.push(null);

    chunks.forEach((chunk, pi) => {
      let stream = "BT\n/F1 14 Tf\n";
      stream += `1 0 0 1 ${margin} ${pageH - margin - 8} Tm\n(${pdfEscape(title || "Rig Log")}) Tj\n`;
      stream += "/F1 9 Tf\n0 -18 Td\n";
      const sub = footer || new Date().toLocaleDateString();
      stream += `(${pdfEscape(sub + "  \u2014  page " + (pi + 1) + " of " + chunks.length)}) Tj\n`;
      stream += `/F1 ${fontSize} Tf\n0 -20 Td\n`;
      chunk.forEach((ln, i) => {
        const t = String(ln ?? "").slice(0, 110);
        if (i) stream += `0 -${lineH} Td\n`;
        stream += `(${pdfEscape(t)}) Tj\n`;
      });
      stream += "ET\n";
      // Small branded credit line at the bottom of every page.
      stream += `BT\n/F1 8 Tf\n1 0 0 1 ${margin} ${margin - 18} Tm\n(${pdfEscape(RIGLOG_MARK)}) Tj\nET\n`;
      const cid = add(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
      contentIds.push(cid);
    });

    chunks.forEach((_, i) => {
      const pid = add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Contents ${contentIds[i]} 0 R /Resources << /Font << /F1 ${objects.length + chunks.length - i + 1} 0 R >> >> >>`);
      pageIds.push(pid);
    });

    const fontId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>");
    void fontId;
    objects[1] = `<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map((id) => id + " 0 R").join(" ")}] >>`;

    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    objects.forEach((body, i) => {
      offsets[i + 1] = pdf.length;
      pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
    });
    const xref = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += "0000000000 65535 f \n";
    for (let i = 1; i <= objects.length; i++) {
      pdf += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
    }
    pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    // Every character is already a single byte (0-255), so write the bytes straight out.
    const out = new Uint8Array(pdf.length);
    for (let i = 0; i < pdf.length; i++) out[i] = pdf.charCodeAt(i) & 0xff;
    download(filename, new Blob([out], { type: "application/pdf" }));
    return out;
  }

  global.RigExport = { download, toCSV, downloadCSV, toICS, downloadICS, downloadXLSX, downloadPDF, addDaysYmd };
})(typeof window !== "undefined" ? window : globalThis);
