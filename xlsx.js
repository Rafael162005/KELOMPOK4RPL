/*
 * xlsx.js - pembuat berkas Excel (.xlsx) tanpa pustaka luar.
 * Berkas xlsx adalah arsip ZIP; di sini ditulis dengan metode "store" (tanpa kompresi).
 */
(function (root) {
  'use strict';

  const enc = new TextEncoder();

  const CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(buf) {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  // files: [{ nama, isi (string) }] -> Uint8Array ZIP
  function zip(files) {
    const DOS_TANGGAL = ((2026 - 1980) << 9) | (1 << 5) | 1;
    const lokal = [];
    const pusat = [];
    let offset = 0;
    files.forEach((f) => {
      const nama = enc.encode(f.nama);
      const data = enc.encode(f.isi);
      const crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, 0, true); lh.setUint16(12, DOS_TANGGAL, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, nama.length, true); lh.setUint16(28, 0, true);
      lokal.push(new Uint8Array(lh.buffer), nama, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
      ch.setUint16(10, 0, true); ch.setUint16(12, 0, true); ch.setUint16(14, DOS_TANGGAL, true); ch.setUint32(16, crc, true);
      ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, nama.length, true);
      ch.setUint16(30, 0, true); ch.setUint16(32, 0, true); ch.setUint16(34, 0, true); ch.setUint16(36, 0, true);
      ch.setUint32(38, 0, true); ch.setUint32(42, offset, true);
      pusat.push(new Uint8Array(ch.buffer), nama);
      offset += 30 + nama.length + data.length;
    });
    const ukuranPusat = pusat.reduce((s, b) => s + b.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(4, 0, true); end.setUint16(6, 0, true);
    end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, ukuranPusat, true); end.setUint32(16, offset, true); end.setUint16(20, 0, true);
    const semua = [...lokal, ...pusat, new Uint8Array(end.buffer)];
    const out = new Uint8Array(semua.reduce((s, b) => s + b.length, 0));
    let p = 0;
    semua.forEach((b) => { out.set(b, p); p += b.length; });
    return out;
  }

  const xml = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const kolomHuruf = (i) => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };

  // sel: nilai biasa, atau { v, gaya: 'tebal' | 'angka' }
  function lembarXml(lembar) {
    const cols = (lembar.lebar || []).map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
    const rows = lembar.baris.map((baris, r) => {
      const sel = baris.map((c, i) => {
        const o = c !== null && typeof c === 'object' ? c : { v: c };
        if (o.v === '' || o.v === null || o.v === undefined) return '';
        const ref = kolomHuruf(i) + (r + 1);
        const s = o.gaya === 'tebal' ? ' s="1"' : o.gaya === 'angka' ? ' s="2"' : '';
        if (typeof o.v === 'number') return `<c r="${ref}"${s}><v>${o.v}</v></c>`;
        return `<c r="${ref}" t="inlineStr"${s}><is><t xml:space="preserve">${xml(o.v)}</t></is></c>`;
      }).join('');
      return `<row r="${r + 1}">${sel}</row>`;
    }).join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${cols ? `<cols>${cols}</cols>` : ''}<sheetData>${rows}</sheetData></worksheet>`;
  }

  // lembar: [{ nama, baris: [[...]], lebar: [..] }]
  function buat(lembar) {
    const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const n = lembar.length;
    const files = [
      { nama: '[Content_Types].xml', isi: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${lembar.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>` },
      { nama: '_rels/.rels', isi: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
      { nama: 'xl/workbook.xml', isi: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="${NS}" xmlns:r="${R}"><sheets>${lembar.map((l, i) => `<sheet name="${xml(l.nama).slice(0, 31)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>` },
      { nama: 'xl/_rels/workbook.xml.rels', isi: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${lembar.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${n + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>` },
      { nama: 'xl/styles.xml', isi: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>` },
      ...lembar.map((l, i) => ({ nama: `xl/worksheets/sheet${i + 1}.xml`, isi: lembarXml(l) })),
    ];
    return zip(files);
  }

  function laporan(r) {
    const T = (v) => ({ v, gaya: 'tebal' });
    const A = (v) => ({ v, gaya: 'angka' });
    return buat([
      {
        nama: 'Ringkasan', lebar: [30, 34, 18],
        baris: [
          [T('Laporan Penjualan Kantin Pelangi')],
          ['Periode', `${r.periode}: ${r.label}`],
          ['Total pendapatan (Rp)', A(r.total)],
          ['Jumlah transaksi', r.jumlah],
          [],
          [T('Menu Terlaris'), T('Terjual'), T('Pendapatan (Rp)')],
          ...r.terlaris.map((m) => [m.nama, m.terjual, A(m.pendapatan)]),
        ],
      },
      {
        nama: 'Transaksi', lebar: [14, 26, 14, 10, 16],
        baris: [
          [T('No. Antrean'), T('Nama Pemesan'), T('Tanggal'), T('Jam'), T('Total (Rp)')],
          ...r.transaksi.map((t) => [t.nomor, t.nama, t.tanggal, t.jam, A(t.total)]),
        ],
      },
    ]);
  }

  const lib = { buat, laporan, zip, crc32 };
  if (typeof module !== 'undefined' && module.exports) module.exports = lib;
  root.KPXlsx = lib;
})(typeof window !== 'undefined' ? window : globalThis);
