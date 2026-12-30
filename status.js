(function () {
  'use strict';
  const params = new URLSearchParams(location.search);
  const pesan = KP.$('#pesan');
  const form = KP.$('#form-cari');
  const hasil = KP.$('#hasil');
  const TAHAP = ['Menunggu', 'Diproses', 'Selesai'];
  let nomor = Number(params.get('nomor')) || null;
  let awalBaru = params.get('baru') === '1';
  let timer = null;

  KP.navPelanggan('status');

  function tampil(p) {
    KP.$('#no').textContent = p.nomor;
    const badge = KP.$('#badge');
    badge.className = 'pill pill-' + p.status;
    badge.textContent = p.status;

    const steps = KP.$('#steps');
    const info = KP.$('#info');
    if (p.status === 'Dibatalkan') {
      steps.innerHTML = '';
      info.innerHTML = `Pesanan ini dibatalkan oleh petugas.<br>Alasan: <strong>${KP.esc(p.alasan_batal || '-')}</strong>`;
    } else {
      const idx = TAHAP.indexOf(p.status);
      steps.innerHTML = TAHAP.map((t, i) => `<div class="${i <= idx ? 'on' : ''}"><div class="bar"></div><div class="lbl">${t}</div></div>`).join('');
      info.innerHTML = {
        Menunggu: `Pesanan menunggu giliran: nomor <strong>${p.nomor}</strong> · diperbarui otomatis setiap beberapa detik`,
        Diproses: `Sedang diproses: nomor <strong>${p.nomor}</strong> · diperbarui otomatis setiap beberapa detik`,
        Selesai: 'Pesanan selesai. Silakan ambil pesanan dan bayar tunai di kasir.',
      }[p.status];
    }
    KP.$('#items').innerHTML = p.items.map((i) => `
      <div class="line-item"><span>${i.jumlah} × ${KP.esc(i.nama)}${i.catatan ? `<br><span class="catatan">Catatan: ${KP.esc(i.catatan)}</span>` : ''}</span>
      <span class="harga">${KP.rupiah(i.subtotal)}</span></div>`).join('');
    KP.$('#total').textContent = KP.rupiah(p.total);
    hasil.classList.remove('hidden');
  }

  function muat(pertama) {
    clearTimeout(timer);
    const p = nomor ? KPStore.cariNomor(nomor) : null;
    if (!p) {
      hasil.classList.add('hidden');
      form.classList.remove('hidden');
      if (pertama) KP.pesan(pesan, 'err', `Data pesanan dengan nomor antrean ${nomor} tidak ditemukan untuk hari ini.`);
      return;
    }
    if (pertama) {
      if (awalBaru) KP.pesan(pesan, 'ok', `Pesanan berhasil dikirim. Terima kasih, ${p.nama}!`);
      else pesan.classList.add('hidden');
    }
    tampil(p);
    form.classList.add('hidden');
    if (p.status === 'Menunggu' || p.status === 'Diproses') timer = setTimeout(() => muat(false), 5000);
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const n = Number(KP.$('#nomor').value);
    if (!Number.isInteger(n) || n < 1) { KP.pesan(pesan, 'err', 'Masukkan nomor antrean yang valid.'); return; }
    nomor = n;
    awalBaru = false;
    history.replaceState(null, '', 'status.html?nomor=' + nomor);
    muat(true);
  });

  KPStore.onChange(() => { if (nomor) muat(false); });

  if (nomor) muat(true);
  else form.classList.remove('hidden');
})();
