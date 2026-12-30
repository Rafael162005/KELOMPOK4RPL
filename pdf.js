/*
 * pdf.js - pembuat PDF sederhana (teks + tabel) tanpa pustaka luar.
 * Memakai font standar Helvetica; teks dinormalkan ke Latin-1.
 */
(function (root) {
  'use strict';

  // Lebar karakter Helvetica (per 1000 em) untuk kode 32..126
  const LEBAR = [
    278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
    556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
    1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
    667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
    333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
    556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
  ];

  // Teks aman untuk PDF: buang aksen dan karakter di luar Latin-1
  function bersih(s) {
    return String(s == null ? '' : s)
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-')
      .replace(/[^\x20-\x7e]/g, '?');
  }
  const lebarTeks = (s, ukuran, tebal) => {
    let w = 0;
    for (const ch of s) { const c = ch.charCodeAt(0); w += (c >= 32 && c <= 126 ? LEBAR[c - 32] : 556); }
    return (w / 1000) * ukuran * (tebal ? 1.05 : 1);
  };
  const esc = (s) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const num = (n) => (Math.round(n * 100) / 100).toString();

  function potong(s, ukuran, tebal, maks) {
    s = bersih(s);
    if (lebarTeks(s, ukuran, tebal) <= maks) return s;
    while (s.length > 1 && lebarTeks(s + '...', ukuran, tebal) > maks) s = s.slice(0, -1);
    return s + '...';
  }

  class Dokumen {
    constructor() {
      this.W = 595; this.H = 842; this.M = 50;
      this.halaman = [];
      this.baru();
    }
    baru() { this.ops = []; this.halaman.push(this.ops); this.y = this.H - this.M; }
    pastikan(tinggi) { if (this.y - tinggi < this.M + 20) this.baru(); }
    teks(x, y, s, ukuran, tebal, rata, warna) {
      s = bersih(s);
      const w = lebarTeks(s, ukuran, tebal);
      const px = rata === 'r' ? x - w : rata === 'c' ? x - w / 2 : x;
      const g = warna || [0.1, 0.13, 0.2];
      this.ops.push(`BT ${g.map(num).join(' ')} rg /${tebal ? 'F2' : 'F1'} ${ukuran} Tf ${num(px)} ${num(y)} Td (${esc(s)}) Tj ET`);
    }
    kotak(x, y, w, h, warna) { this.ops.push(`${warna.map(num).join(' ')} rg ${num(x)} ${num(y)} ${num(w)} ${num(h)} re f`); }
    garis(x1, y1, x2, y2, warna) { this.ops.push(`${(warna || [0.85, 0.85, 0.85]).map(num).join(' ')} RG 0.6 w ${num(x1)} ${num(y1)} m ${num(x2)} ${num(y2)} l S`); }

    tabel(kolom, baris) {
      const tinggi = 20;
      const kepala = () => {
        this.pastikan(tinggi * 2);
        this.kotak(this.M, this.y - tinggi + 5, this.W - 2 * this.M, tinggi, [0.93, 0.91, 0.97]);
        kolom.forEach((k) => this.teks(k.rata === 'r' ? k.x + k.w : k.x, this.y - 9, k.label, 10, true, k.rata));
        this.y -= tinggi;
      };
      kepala();
      baris.forEach((b) => {
        if (this.y - tinggi < this.M + 20) { this.baru(); kepala(); }
        kolom.forEach((k, i) => this.teks(k.rata === 'r' ? k.x + k.w : k.x, this.y - 9, potong(String(b[i]), 10, false, k.w - 4), 10, false, k.rata));
        this.garis(this.M, this.y - tinggi + 5, this.W - this.M, this.y - tinggi + 5);
        this.y -= tinggi;
      });
    }

    biner(judul) {
      const total = this.halaman.length;
      this.halaman.forEach((ops, i) => {
        const abu = [0.4, 0.4, 0.45];
        ops.push(`BT ${abu.join(' ')} rg /F1 9 Tf ${this.M} 30 Td (${esc('Kantin Pelangi - Laporan Penjualan')}) Tj ET`);
        const t = `Halaman ${i + 1} dari ${total}`;
        ops.push(`BT ${abu.join(' ')} rg /F1 9 Tf ${num(this.W - this.M - lebarTeks(t, 9, false))} 30 Td (${esc(t)}) Tj ET`);
      });
      const bagian = [];
      const offs = [];
      let panjang = 0;
      const tambah = (str) => { const b = new Uint8Array(str.length); for (let i = 0; i < str.length; i++) b[i] = str.charCodeAt(i) & 255; bagian.push(b); panjang += b.length; };
      const obj = (n, isi) => { offs[n] = panjang; tambah(`${n} 0 obj\n${isi}\nendobj\n`); };

      tambah('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
      const kids = this.halaman.map((_, i) => `${6 + i * 2} 0 R`).join(' ');
      obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
      obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${total} >>`);
      obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
      obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
      obj(5, `<< /Title (${esc(bersih(judul))}) /Producer (Kantin Pelangi) >>`);
      this.halaman.forEach((ops, i) => {
        const isi = ops.join('\n');
        obj(6 + i * 2, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.W} ${this.H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${7 + i * 2} 0 R >>`);
        obj(7 + i * 2, `<< /Length ${isi.length} >>\nstream\n${isi}\nendstream`);
      });
      const n = 6 + total * 2;
      const xref = panjang;
      let x = `xref\n0 ${n}\n0000000000 65535 f \n`;
      for (let i = 1; i < n; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
      x += `trailer\n<< /Size ${n} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
      tambah(x);
      const out = new Uint8Array(panjang);
      let p = 0;
      bagian.forEach((b) => { out.set(b, p); p += b.length; });
      return out;
    }
  }

  const rp = (n) => 'Rp ' + Number(n).toLocaleString('id-ID');

  // Laporan penjualan -> PDF (Uint8Array)
  function laporan(r) {
    const d = new Dokumen();
    d.teks(d.W / 2, d.y - 14, 'Laporan Penjualan Kantin Pelangi', 18, true, 'c');
    d.y -= 38;
    d.teks(d.W / 2, d.y, `Periode ${r.periode}: ${r.label}`, 11, false, 'c', [0.4, 0.4, 0.45]);
    d.y -= 30;
    d.teks(d.M, d.y, 'Total pendapatan', 11, false); d.teks(d.M + 130, d.y, ': ' + rp(r.total), 11, true);
    d.y -= 18;
    d.teks(d.M, d.y, 'Jumlah transaksi', 11, false); d.teks(d.M + 130, d.y, ': ' + r.jumlah, 11, true);
    d.y -= 34;

    d.teks(d.M, d.y, 'Menu Terlaris', 13, true);
    d.y -= 14;
    if (r.terlaris.length) {
      d.tabel([
        { label: 'No', x: d.M + 4, w: 30 }, { label: 'Menu', x: d.M + 44, w: 230 },
        { label: 'Terjual', x: d.M + 280, w: 70, rata: 'r' }, { label: 'Pendapatan', x: d.M + 360, w: 135, rata: 'r' },
      ], r.terlaris.map((m, i) => [i + 1, m.nama, m.terjual, rp(m.pendapatan)]));
    } else { d.y -= 8; d.teks(d.M, d.y, 'Belum ada data.', 10, false); d.y -= 14; }

    d.y -= 24;
    d.pastikan(60);
    d.teks(d.M, d.y, 'Daftar Transaksi', 13, true);
    d.y -= 14;
    if (r.transaksi.length) {
      d.tabel([
        { label: 'No. Antrean', x: d.M + 4, w: 70 }, { label: 'Nama Pemesan', x: d.M + 84, w: 150 },
        { label: 'Tanggal', x: d.M + 244, w: 80 }, { label: 'Jam', x: d.M + 330, w: 40 }, { label: 'Total', x: d.M + 380, w: 115, rata: 'r' },
      ], r.transaksi.map((t) => [t.nomor, t.nama, t.tanggal, t.jam, rp(t.total)]));
    } else { d.y -= 8; d.teks(d.M, d.y, 'Tidak ada transaksi pada periode ini.', 10, false); }
    return d.biner('Laporan Penjualan Kantin Pelangi');
  }

  const lib = { laporan, Dokumen, lebarTeks, bersih };
  if (typeof module !== 'undefined' && module.exports) module.exports = lib;
  root.KPPdf = lib;
})(typeof window !== 'undefined' ? window : globalThis);
