/*
 * store.js - "database" Kantin Pelangi di dalam browser (localStorage).
 * Struktur data mengikuti class diagram: kategori_menu, menu, status_pesanan, pesanan,
 * detail_pesanan, antrean, laporan_penjualan, user, sesi.
 * Dapat dijalankan di browser maupun Node.js (untuk pengujian otomatis).
 */
(function (root) {
  'use strict';

  const TZ = 'Asia/Jakarta';
  const DB_KEY = 'kp_db_v1';
  const SESI_KEY = 'kp_sesi_v1';
  const DURASI_MS = 30 * 60 * 1000; // NFR-12: sesi berakhir setelah 30 menit tidak aktif
  const MAKS_ITEM = 50;
  const MAKS_JUMLAH = 99;
  const STATUS = { Menunggu: 1, Diproses: 2, Selesai: 3, Dibatalkan: 4 };
  const NAMA_STATUS = ['', 'Menunggu', 'Diproses', 'Selesai', 'Dibatalkan'];

  class KPError extends Error {
    constructor(pesan, errors) {
      super(pesan);
      this.name = 'KPError';
      this.pesan = pesan;
      this.errors = errors || null;
    }
  }

  /* ---------- SHA-256 (untuk hash password demo) ---------- */
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  function sha256(str) {
    const msg = new TextEncoder().encode(str);
    const l = msg.length;
    const total = ((l + 9 + 63) >> 6) << 6;
    const buf = new Uint8Array(total);
    buf.set(msg);
    buf[l] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(total - 8, Math.floor((l * 8) / 4294967296));
    dv.setUint32(total - 4, (l * 8) >>> 0);
    let h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const w = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let off = 0; off < total; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, hh] = h;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const mj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + mj) >>> 0;
        hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h = [h[0] + a, h[1] + b, h[2] + c, h[3] + d, h[4] + e, h[5] + f, h[6] + g, h[7] + hh].map((x) => x >>> 0);
    }
    return h.map((x) => x.toString(16).padStart(8, '0')).join('');
  }

  const hashPassword = (salt, password) => sha256(salt + ':' + password);

  /* ---------- Tanggal dan waktu (WIB) ---------- */
  const fmt = (ms) => new Date(ms).toLocaleString('sv-SE', { timeZone: TZ });

  function isDate(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return false;
    const [y, m, d] = s.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }

  // Rentang laporan: harian, mingguan (Senin-Minggu), bulanan
  function range(periode, tanggal) {
    const [y, m, d] = tanggal.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const f = (x) => x.toISOString().slice(0, 10);
    if (periode === 'mingguan') {
      const dow = (dt.getUTCDay() + 6) % 7;
      const s = new Date(dt);
      s.setUTCDate(s.getUTCDate() - dow);
      const e = new Date(s);
      e.setUTCDate(e.getUTCDate() + 6);
      return [f(s), f(e)];
    }
    if (periode === 'bulanan') return [f(new Date(Date.UTC(y, m - 1, 1))), f(new Date(Date.UTC(y, m, 0)))];
    return [tanggal, tanggal];
  }

  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function tanggalIndonesia(s) {
    const [y, m, d] = s.split('-').map(Number);
    return `${d} ${BULAN[m - 1]} ${y}`;
  }
  const labelRentang = (awal, akhir) =>
    awal === akhir ? tanggalIndonesia(awal) : `${tanggalIndonesia(awal)} s/d ${tanggalIndonesia(akhir)}`;

  /* ---------- Penyimpanan ---------- */
  function memoryStorage() {
    const m = new Map();
    return {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => { m.set(k, String(v)); },
      removeItem: (k) => { m.delete(k); },
    };
  }

  function seedData() {
    const user = (id, username, nama, role, password) => {
      const salt = 'kp-' + username;
      return { id, username, nama, role, salt, hash: hashPassword(salt, password) };
    };
    return {
      v: 1,
      kategori: [{ id: 1, nama: 'Makanan' }, { id: 2, nama: 'Minuman' }],
      users: [
        user(1, 'petugas', 'Petugas Kantin', 'Petugas', 'petugas123'),
        user(2, 'pemilik', 'Pemilik Kantin', 'Pemilik', 'pemilik123'),
        user(3, 'admin', 'Administrator', 'Admin', 'admin123'),
      ],
      menu: [
        { id: 1, kategori_id: 1, nama: 'Nasi Goreng', harga: 15000, gambar: null, status: 'tersedia' },
        { id: 2, kategori_id: 1, nama: 'Mie Ayam', harga: 12000, gambar: null, status: 'tersedia' },
        { id: 3, kategori_id: 1, nama: 'Soto Ayam', harga: 13000, gambar: null, status: 'habis' },
        { id: 4, kategori_id: 1, nama: 'Ayam Geprek', harga: 14000, gambar: null, status: 'tersedia' },
        { id: 5, kategori_id: 2, nama: 'Es Teh Manis', harga: 5000, gambar: null, status: 'tersedia' },
      ],
      pesanan: [], detail: [], antrean: [], laporan: [],
      seq: { menu: 6, pesanan: 1, detail: 1, antrean: 1, laporan: 1 },
    };
  }

  function createStore(storage, opts) {
    const clock = (opts && opts.clock) || Date.now;
    const now = () => fmt(clock());
    const today = () => now().slice(0, 10);
    const listeners = new Set();
    let channel = null;
    try { if (typeof BroadcastChannel !== 'undefined' && !(opts && opts.noChannel)) channel = new BroadcastChannel('kantin-pelangi'); } catch (e) { channel = null; }

    function load() {
      let db = null;
      try { db = JSON.parse(storage.getItem(DB_KEY)); } catch (e) { db = null; }
      if (!db || db.v !== 1 || !Array.isArray(db.menu)) {
        db = seedData();
        persist(db);
      }
      return db;
    }
    function persist(db) {
      try { storage.setItem(DB_KEY, JSON.stringify(db)); } catch (e) {
        throw new KPError('Penyimpanan browser penuh. Hapus beberapa gambar menu lalu coba lagi.');
      }
    }
    function notify(jenis) {
      listeners.forEach((fn) => { try { fn(jenis); } catch (e) { /* abaikan */ } });
      if (channel) { try { channel.postMessage({ jenis, t: clock() }); } catch (e) { /* abaikan */ } }
    }
    // Menjalankan perubahan data secara atomik: baca -> ubah -> simpan
    function tulis(fn) {
      const db = load();
      const hasil = fn(db);
      persist(db);
      notify('data');
      return hasil;
    }
    const baca = (fn) => fn(load());

    if (channel) channel.onmessage = () => listeners.forEach((fn) => { try { fn('luar'); } catch (e) { /* abaikan */ } });

    /* ---- Menu ---- */
    const bentukMenu = (db, m) => ({
      id: m.id, nama: m.nama, harga: m.harga, gambar: m.gambar, status: m.status,
      kategori_id: m.kategori_id, kategori: (db.kategori.find((k) => k.id === m.kategori_id) || {}).nama || '-',
    });

    function validasiMenu(db, data) {
      const errors = [];
      const nama = String(data.nama || '').trim();
      const kategori_id = Number(data.kategori_id);
      const harga = Number(data.harga);
      const status = String(data.status || 'tersedia');
      if (!nama) errors.push('Nama menu wajib diisi.');
      else if (nama.length > 60) errors.push('Nama menu maksimal 60 karakter.');
      if (!db.kategori.some((k) => k.id === kategori_id)) errors.push('Kategori wajib dipilih.');
      if (!Number.isInteger(harga) || harga < 1 || harga > 10000000) errors.push('Harga harus berupa bilangan bulat lebih dari 0.');
      if (!['tersedia', 'habis'].includes(status)) errors.push('Status ketersediaan tidak valid.');
      if (errors.length) throw new KPError('Data belum valid:', errors);
      return { nama, kategori_id, harga, status };
    }

    /* ---- Pesanan ---- */
    const itemsDari = (db, pesananId) =>
      db.detail.filter((d) => d.pesanan_id === pesananId).map((d) => {
        const m = db.menu.find((x) => x.id === d.menu_id);
        return { nama: m ? m.nama : '(menu dihapus)', jumlah: d.jumlah, harga_satuan: d.harga_satuan, subtotal: d.jumlah * d.harga_satuan, catatan: d.catatan };
      });

    const api = {
      KPError,
      STATUS,
      DURASI_MS,
      today,
      now,
      onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },

      /* ---------- Menu (FR-06 s/d FR-12) ---------- */
      kategori: () => baca((db) => db.kategori.map((k) => ({ ...k }))),
      menuSemua: () => baca((db) => [...db.menu].sort((a, b) => a.kategori_id - b.kategori_id || a.id - b.id).map((m) => bentukMenu(db, m))),
      menuCari: (id) => baca((db) => { const m = db.menu.find((x) => x.id === Number(id)); return m ? bentukMenu(db, m) : null; }),
      jumlahMenu: () => baca((db) => db.menu.length),

      menuBuat: (data) => tulis((db) => {
        const v = validasiMenu(db, data);
        const id = db.seq.menu++;
        db.menu.push({ id, ...v, gambar: data.gambar || null });
        return id;
      }),
      menuUbah: (id, data) => tulis((db) => {
        const m = db.menu.find((x) => x.id === Number(id));
        if (!m) throw new KPError('Menu tidak ditemukan.');
        const v = validasiMenu(db, data);
        Object.assign(m, v);
        if (data.gambar !== undefined) m.gambar = data.gambar || null; // undefined = gambar tidak diubah
      }),
      menuKetersediaan: (id, status) => tulis((db) => {
        const m = db.menu.find((x) => x.id === Number(id));
        if (!m) throw new KPError('Menu tidak ditemukan.');
        if (!['tersedia', 'habis'].includes(status)) throw new KPError('Status ketersediaan tidak valid.');
        m.status = status;
      }),
      menuHapus: (id) => tulis((db) => {
        const m = db.menu.find((x) => x.id === Number(id));
        if (!m) throw new KPError('Menu tidak ditemukan.');
        if (db.detail.some((d) => d.menu_id === m.id)) {
          throw new KPError('Menu yang pernah dipesan tidak dapat dihapus; ubah statusnya menjadi habis.');
        }
        db.menu = db.menu.filter((x) => x.id !== m.id);
      }),

      /* ---------- Pemesanan (FR-13 s/d FR-23) ---------- */
      buatPesanan: (namaInput, itemsInput) => tulis((db) => {
        const nama = String(namaInput || '').trim();
        if (!nama) throw new KPError('Nama pemesan wajib diisi.');
        if (nama.length > 60) throw new KPError('Nama pemesan maksimal 60 karakter.');
        if (!Array.isArray(itemsInput) || itemsInput.length === 0) throw new KPError('Keranjang masih kosong.');
        if (itemsInput.length > MAKS_ITEM) throw new KPError('Jumlah item terlalu banyak.');

        let total = 0;
        const baris = itemsInput.map((it) => {
          const jumlah = Number(it.jumlah);
          if (!Number.isInteger(jumlah) || jumlah < 1 || jumlah > MAKS_JUMLAH) throw new KPError(`Jumlah harus bilangan bulat 1 sampai ${MAKS_JUMLAH}.`);
          const m = db.menu.find((x) => x.id === Number(it.menu_id));
          if (!m) throw new KPError('Ada menu yang tidak ditemukan. Perbarui keranjang Anda.');
          if (m.status !== 'tersedia') throw new KPError(`Menu "${m.nama}" sedang habis. Perbarui keranjang Anda.`);
          total += jumlah * m.harga;
          return { menu_id: m.id, jumlah, harga_satuan: m.harga, catatan: String(it.catatan || '').trim().slice(0, 200) || null };
        });

        const waktu = now();
        const id = db.seq.pesanan++;
        db.pesanan.push({ id, status_id: STATUS.Menunggu, nama_pemesan: nama, total_harga: total, waktu_pesan: waktu, waktu_status: waktu, alasan_batal: null });
        baris.forEach((b) => db.detail.push({ id: db.seq.detail++, pesanan_id: id, ...b }));
        const tanggal = today();
        const nomor = db.antrean.filter((a) => a.tanggal === tanggal).reduce((mx, a) => Math.max(mx, a.nomor), 0) + 1;
        db.antrean.push({ id: db.seq.antrean++, pesanan_id: id, tanggal, nomor });
        return { id, nomor, nama, total };
      }),

      // FR-27: status pesanan berdasarkan nomor antrean hari ini
      cariNomor: (nomor) => baca((db) => {
        const a = db.antrean.find((x) => x.tanggal === today() && x.nomor === Number(nomor));
        if (!a) return null;
        const p = db.pesanan.find((x) => x.id === a.pesanan_id);
        return {
          id: p.id, nomor: a.nomor, nama: p.nama_pemesan, total: p.total_harga, waktu_pesan: p.waktu_pesan, waktu_status: p.waktu_status,
          alasan_batal: p.alasan_batal, status: NAMA_STATUS[p.status_id], items: itemsDari(db, p.id),
        };
      }),

      // FR-21, FR-24: pesanan aktif berurutan dari nomor terkecil
      antreanAktif: () => baca((db) => db.pesanan
        .filter((p) => p.status_id === STATUS.Menunggu || p.status_id === STATUS.Diproses)
        .map((p) => ({ p, a: db.antrean.find((x) => x.pesanan_id === p.id) }))
        .sort((x, y) => (x.a.tanggal < y.a.tanggal ? -1 : x.a.tanggal > y.a.tanggal ? 1 : x.a.nomor - y.a.nomor))
        .map(({ p, a }) => ({
          id: p.id, nomor: a.nomor, tanggal: a.tanggal, nama: p.nama_pemesan, total: p.total_harga, waktu_pesan: p.waktu_pesan,
          jam: p.waktu_pesan.slice(11, 16).replace(':', '.'), status: NAMA_STATUS[p.status_id], items: itemsDari(db, p.id),
        }))),
      jumlahAktif: () => baca((db) => db.pesanan.filter((p) => p.status_id === STATUS.Menunggu || p.status_id === STATUS.Diproses).length),

      // FR-25, FR-26, FR-28: Menunggu -> Diproses -> Selesai
      ubahStatus: (id, tujuan) => tulis((db) => {
        const p = db.pesanan.find((x) => x.id === Number(id));
        if (!p) throw new KPError('Pesanan tidak ditemukan.');
        const syarat = { Diproses: STATUS.Menunggu, Selesai: STATUS.Diproses };
        if (!(tujuan in syarat)) throw new KPError('Status tujuan tidak valid.');
        if (p.status_id !== syarat[tujuan]) {
          throw new KPError(tujuan === 'Diproses' ? 'Hanya pesanan berstatus Menunggu yang dapat diproses.' : 'Hanya pesanan berstatus Diproses yang dapat diselesaikan.');
        }
        p.status_id = STATUS[tujuan];
        p.waktu_status = now();
      }),

      // FR-29, NFR-24: pembatalan hanya untuk status Menunggu dan wajib beralasan
      batalkan: (id, alasanInput) => tulis((db) => {
        const alasan = String(alasanInput || '').trim();
        if (!alasan) throw new KPError('Alasan pembatalan wajib diisi.');
        if (alasan.length > 200) throw new KPError('Alasan pembatalan maksimal 200 karakter.');
        const p = db.pesanan.find((x) => x.id === Number(id));
        if (!p) throw new KPError('Pesanan tidak ditemukan.');
        if (p.status_id !== STATUS.Menunggu) throw new KPError('Pesanan hanya dapat dibatalkan saat berstatus Menunggu.');
        p.status_id = STATUS.Dibatalkan;
        p.waktu_status = now();
        p.alasan_batal = alasan;
      }),

      /* ---------- Laporan (FR-30 s/d FR-33, NFR-27) ---------- */
      rekap(periode, tanggal, userId) {
        if (!['harian', 'mingguan', 'bulanan'].includes(periode)) throw new KPError('Periode harus harian, mingguan, atau bulanan.');
        if (!isDate(tanggal)) throw new KPError('Tanggal acuan tidak valid.');
        const [awal, akhir] = range(periode, tanggal);
        const r = baca((db) => {
          const selesai = db.pesanan.filter((p) => p.status_id === STATUS.Selesai && p.waktu_status.slice(0, 10) >= awal && p.waktu_status.slice(0, 10) <= akhir);
          const transaksi = selesai.map((p) => ({
            id: p.id, nomor: db.antrean.find((a) => a.pesanan_id === p.id).nomor, nama: p.nama_pemesan, total: p.total_harga,
            waktu_status: p.waktu_status, tanggal: p.waktu_status.slice(0, 10), jam: p.waktu_status.slice(11, 16).replace(':', '.'),
          })).sort((a, b) => (a.waktu_status < b.waktu_status ? -1 : a.waktu_status > b.waktu_status ? 1 : 0));
          const peta = new Map();
          selesai.forEach((p) => db.detail.filter((d) => d.pesanan_id === p.id).forEach((d) => {
            const m = db.menu.find((x) => x.id === d.menu_id);
            const e = peta.get(d.menu_id) || { nama: m ? m.nama : '(menu dihapus)', terjual: 0, pendapatan: 0 };
            e.terjual += d.jumlah;
            e.pendapatan += d.jumlah * d.harga_satuan;
            peta.set(d.menu_id, e);
          }));
          const terlaris = [...peta.values()].sort((a, b) => b.terjual - a.terjual || b.pendapatan - a.pendapatan).slice(0, 5);
          return { periode, awal, akhir, total: transaksi.reduce((s, t) => s + t.total, 0), jumlah: transaksi.length, terlaris, transaksi };
        });
        r.label = labelRentang(awal, akhir);
        if (userId) {
          tulis((db) => {
            db.laporan.push({ id: db.seq.laporan++, user_id: userId, periode, tanggal_awal: awal, tanggal_akhir: akhir, total_pendapatan: r.total, jumlah_transaksi: r.jumlah, dibuat_at: now() });
            if (db.laporan.length > 100) db.laporan.splice(0, db.laporan.length - 100);
          });
        }
        return r;
      },
      penjualanHariIni: () => baca((db) => {
        const t = today();
        const s = db.pesanan.filter((p) => p.status_id === STATUS.Selesai && p.waktu_status.slice(0, 10) === t);
        return { total: s.reduce((x, p) => x + p.total_harga, 0), jumlah: s.length };
      }),

      /* ---------- Autentikasi (FR-01 s/d FR-05, NFR-10 s/d NFR-12) ---------- */
      login(username, password) {
        if (!username || !password) throw new KPError('Username dan password wajib diisi.');
        const db = load();
        const u = db.users.find((x) => x.username === String(username).trim());
        const hash = hashPassword(u ? u.salt : 'tiruan', String(password));
        if (!u || hash !== u.hash) throw new KPError('Username atau password salah.');
        storage.setItem(SESI_KEY, JSON.stringify({ userId: u.id, login_at: now(), expires: clock() + DURASI_MS }));
        notify('sesi');
        return { nama: u.nama, role: u.role };
      },
      sesi() {
        let raw = null;
        try { raw = JSON.parse(storage.getItem(SESI_KEY)); } catch (e) { raw = null; }
        if (!raw) return null;
        if (raw.expires <= clock()) { storage.removeItem(SESI_KEY); return null; }
        const u = load().users.find((x) => x.id === raw.userId);
        if (!u) { storage.removeItem(SESI_KEY); return null; }
        return { id: u.id, username: u.username, nama: u.nama, role: u.role, expires: raw.expires };
      },
      // Dipanggil saat ada aktivitas pengguna: memperpanjang sesi 30 menit
      sentuhSesi() {
        let raw = null;
        try { raw = JSON.parse(storage.getItem(SESI_KEY)); } catch (e) { raw = null; }
        if (raw && raw.expires > clock()) {
          raw.expires = clock() + DURASI_MS;
          storage.setItem(SESI_KEY, JSON.stringify(raw));
        }
      },
      logout() { storage.removeItem(SESI_KEY); notify('sesi'); },

      ringkasan(user) {
        const out = { role: user.role, nama: user.nama };
        if (user.role === 'Petugas' || user.role === 'Admin') out.antrean_aktif = api.jumlahAktif();
        if (user.role === 'Pemilik' || user.role === 'Admin') { out.penjualan = api.penjualanHariIni(); out.jumlah_menu = api.jumlahMenu(); }
        return out;
      },

      resetDemo() { persist(seedData()); notify('data'); },
    };
    return api;
  }

  const lib = { createStore, memoryStorage, sha256, hashPassword, range, isDate, tanggalIndonesia, labelRentang, KPError, fmt };
  if (typeof module !== 'undefined' && module.exports) module.exports = lib;
  root.KPLib = lib;
  if (typeof window !== 'undefined') {
    let penyimpanan;
    try { penyimpanan = window.localStorage; penyimpanan.setItem('kp_uji', '1'); penyimpanan.removeItem('kp_uji'); } catch (e) { penyimpanan = memoryStorage(); }
    root.KPStore = createStore(penyimpanan);
  }
})(typeof window !== 'undefined' ? window : globalThis);
