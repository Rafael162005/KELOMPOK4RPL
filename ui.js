/* ui.js - fungsi antarmuka bersama (navigasi, dialog, toast, keranjang, gambar, unduhan). */
const KP = (function () {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  const base = document.body.dataset.base || '';
  const galat = (e) => (e && e.pesan) || 'Terjadi kesalahan. Silakan coba lagi.';

  /* ---------- Keranjang pelanggan (disimpan di browser) ---------- */
  const cart = {
    get() { try { const c = JSON.parse(localStorage.getItem('kp_cart')); return Array.isArray(c) ? c : []; } catch (e) { return []; } },
    set(c) { try { localStorage.setItem('kp_cart', JSON.stringify(c)); } catch (e) { /* abaikan */ } },
    count() { return this.get().reduce((s, i) => s + i.jumlah, 0); },
    total() { return this.get().reduce((s, i) => s + i.jumlah * i.harga, 0); },
    clear() { try { localStorage.removeItem('kp_cart'); } catch (e) { /* abaikan */ } },
  };

  /* ---------- Header dan footer ---------- */
  function pasangHeader(html) {
    $('#nav').innerHTML = html;
    const tombol = $('.nav-toggle');
    const nav = $('.nav');
    if (tombol) {
      tombol.onclick = () => { const buka = nav.classList.toggle('open'); tombol.setAttribute('aria-expanded', String(buka)); };
      document.addEventListener('click', (e) => { if (!e.target.closest('.topbar')) { nav.classList.remove('open'); tombol.setAttribute('aria-expanded', 'false'); } });
    }
  }
  function pasangFooter(html) {
    if ($('.foot')) return;
    const f = document.createElement('footer');
    f.className = 'foot';
    f.innerHTML = html;
    document.body.appendChild(f);
  }

  const burger = '<button class="nav-toggle" type="button" aria-label="Buka menu" aria-expanded="false"><span></span></button>';

  function navPelanggan(aktif) {
    const n = cart.count();
    const a = (href, id, label, extra) => `<a href="${href}" class="${aktif === id ? 'active' : ''}"${aktif === id ? ' aria-current="page"' : ''}>${label}${extra || ''}</a>`;
    pasangHeader(`<header class="topbar"><div class="topbar-inner">
      <a class="brand" href="${base}index.html"><span class="brand-mark" aria-hidden="true"></span>Kantin Pelangi</a>
      ${burger}
      <nav class="nav" aria-label="Navigasi utama">
        ${a(base + 'index.html', 'menu', 'Menu')}
        ${a(base + 'keranjang.html', 'keranjang', 'Keranjang', n ? `<span class="count" aria-label="${n} item">${n}</span>` : '')}
        ${a(base + 'status.html', 'status', 'Cek Status')}
      </nav></div></header>`);
    pasangFooter(`Kantin Pelangi &middot; Bayar tunai di kasir &middot; <a href="${base}staff/login.html">Area Staf</a>`);
  }

  /* ---------- Area staf ---------- */
  const MENU_STAF = {
    Petugas: [['dashboard', 'Dashboard', 'dashboard.html'], ['antrean', 'Antrean', 'antrean.html']],
    Pemilik: [['dashboard', 'Dashboard', 'dashboard.html'], ['menu', 'Kelola Menu', 'menu.html'], ['laporan', 'Laporan', 'laporan.html']],
    Admin: [['dashboard', 'Dashboard', 'dashboard.html'], ['antrean', 'Antrean', 'antrean.html'], ['menu', 'Kelola Menu', 'menu.html'], ['laporan', 'Laporan', 'laporan.html']],
  };

  // Mengembalikan pengguna yang login, atau null (halaman dialihkan / akses ditolak)
  function staf(aktif, perans) {
    const user = KPStore.sesi();
    if (!user) { location.replace('login.html'); return null; }
    KPStore.sentuhSesi();
    pasangHeader(`<header class="topbar"><div class="topbar-inner">
      <span class="brand"><span class="brand-mark" aria-hidden="true"></span>Kantin Pelangi <span class="badge-area">Area Staf</span></span>
      ${burger}
      <nav class="nav" aria-label="Navigasi staf">
        ${MENU_STAF[user.role].map(([id, label, href]) => `<a href="${href}" class="${aktif === id ? 'active' : ''}"${aktif === id ? ' aria-current="page"' : ''}>${label}</a>`).join('')}
        <button class="link" id="btn-keluar" type="button">Keluar (${esc(user.role.toLowerCase())})</button>
      </nav></div></header>`);
    pasangFooter(`<a href="../index.html">Kembali ke halaman pelanggan</a>`);
    $('#btn-keluar').onclick = () => { KPStore.logout(); location.href = 'login.html'; };

    // NFR-12: perpanjang sesi saat ada aktivitas, keluar otomatis bila tidak aktif 30 menit
    let terakhir = 0;
    const aktivitas = () => { const t = Date.now(); if (t - terakhir > 15000) { terakhir = t; KPStore.sentuhSesi(); } };
    ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => document.addEventListener(ev, aktivitas, { passive: true }));
    setInterval(() => {
      if (!KPStore.sesi()) { toast('Sesi berakhir karena tidak aktif. Silakan login kembali.', 'err'); setTimeout(() => location.replace('login.html'), 1200); }
    }, 15000);

    if (perans && !perans.includes(user.role)) {
      $('main').innerHTML = `<div class="card empty"><div class="ico">🔒</div><h1 style="font-size:20px">Akses ditolak</h1>
        <p>Peran ${esc(user.role)} tidak memiliki akses ke halaman ini.</p><a class="btn btn-primary" href="dashboard.html">Kembali ke Dashboard</a></div>`;
      return null;
    }
    return user;
  }

  /* ---------- Dialog, toast, pesan ---------- */
  function konfirmasi(pesan, tombol) {
    return new Promise((resolve) => {
      const el = document.createElement('div');
      el.className = 'modal-bg';
      el.innerHTML = `<div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="mj"><h2 id="mj">Konfirmasi</h2><p>${esc(pesan)}</p>
        <div class="actions"><button class="btn" type="button" data-x="0">Batal</button><button class="btn btn-red" type="button" data-x="1">${esc(tombol || 'Ya, lanjutkan')}</button></div></div>`;
      const tutup = (v) => { document.removeEventListener('keydown', tekan); el.remove(); resolve(v); };
      const tekan = (e) => { if (e.key === 'Escape') tutup(false); };
      el.addEventListener('click', (e) => { const x = e.target.dataset && e.target.dataset.x; if (x !== undefined) tutup(x === '1'); else if (e.target === el) tutup(false); });
      document.addEventListener('keydown', tekan);
      document.body.appendChild(el);
      $('[data-x="0"]', el).focus();
    });
  }

  function toast(teks, tipe) {
    let wadah = $('.toasts');
    if (!wadah) { wadah = document.createElement('div'); wadah.className = 'toasts'; wadah.setAttribute('role', 'status'); wadah.setAttribute('aria-live', 'polite'); document.body.appendChild(wadah); }
    const t = document.createElement('div');
    t.className = 'toast ' + (tipe || '');
    t.textContent = teks;
    wadah.appendChild(t);
    setTimeout(() => t.remove(), 3500);
  }

  function pesan(el, tipe, teks, daftar) {
    el.className = 'alert ' + (tipe === 'ok' ? 'alert-ok' : 'alert-err');
    el.setAttribute('role', tipe === 'ok' ? 'status' : 'alert');
    el.innerHTML = `<div><strong>${esc(teks)}</strong>${daftar && daftar.length ? `<ul>${daftar.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}</div>`;
    el.classList.remove('hidden');
  }

  /* ---------- Foto menu dan gambar ---------- */
  function foto(m) {
    const habis = m.status === 'habis' ? '<span class="pill pill-habis">Habis</span>' : '';
    if (m.gambar) return `<div class="foto"><img src="${esc(m.gambar)}" alt="${esc(m.nama)}">${habis}</div>`;
    const minum = m.kategori === 'Minuman';
    return `<div class="foto ${minum ? 'min' : 'mkn'}"><span class="emoji" aria-hidden="true">${minum ? '🥤' : '🍛'}</span><span class="ket">Foto menu</span>${habis}</div>`;
  }

  const MAKS_GAMBAR = 2 * 1024 * 1024; // SRS bagian 6: maksimal 2 MB
  function validasiGambar(file) {
    if (!file) return null;
    if (!['image/jpeg', 'image/png'].includes(file.type)) return 'Gambar harus berformat JPG atau PNG.';
    if (file.size > MAKS_GAMBAR) return 'Gambar tidak boleh lebih dari 2048 KB (maksimal 2 MB).';
    return null;
  }
  // Mengecilkan gambar (maks. 640 px) agar muat di penyimpanan browser
  function prosesGambar(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const skala = Math.min(1, 640 / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * skala));
        const h = Math.max(1, Math.round(img.height * skala));
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const g = c.getContext('2d');
        g.fillStyle = '#fff';
        g.fillRect(0, 0, w, h);
        g.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject({ pesan: 'Gambar tidak dapat dibaca. Pilih berkas JPG atau PNG yang valid.' }); };
      img.src = url;
    });
  }

  function unduh(nama, bytes, mime) {
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const a = document.createElement('a');
    a.href = url; a.download = nama;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  return { $, $$, esc, rupiah, galat, cart, navPelanggan, staf, konfirmasi, toast, pesan, foto, validasiGambar, prosesGambar, unduh, base };
})();
