(function () {
  'use strict';
  const isi = KP.$('#isi');
  const tabel = KP.$('#tabel');
  const kosong = KP.$('#kosong');
  const totalEl = KP.$('#total');
  const pesan = KP.$('#pesan');
  const namaEl = KP.$('#nama');
  const kirim = KP.$('#kirim');
  let cart = KP.cart.get();

  try { namaEl.value = localStorage.getItem('kp_nama') || ''; } catch (e) { /* penyimpanan diblokir */ }

  const simpan = () => { KP.cart.set(cart); KP.navPelanggan('keranjang'); };

  function hitung() {
    totalEl.textContent = KP.rupiah(cart.reduce((s, i) => s + i.jumlah * i.harga, 0));
    const ada = cart.length > 0;
    kosong.classList.toggle('hidden', ada);
    tabel.classList.toggle('hidden', !ada);
    kirim.disabled = !ada;
  }

  function render() {
    isi.innerHTML = cart.map((i) => `
      <tr data-id="${i.id}">
        <td data-l="Menu"><strong>${KP.esc(i.nama)}</strong></td>
        <td data-l="Harga">${KP.rupiah(i.harga)}</td>
        <td data-l="Jumlah"><span class="stepper">
          <button type="button" data-act="kurang" aria-label="Kurangi ${KP.esc(i.nama)}">−</button><span class="n">${i.jumlah}</span>
          <button type="button" data-act="tambah" aria-label="Tambah ${KP.esc(i.nama)}">+</button></span></td>
        <td data-l="Catatan"><input data-act="catatan" maxlength="200" placeholder="Catatan (opsional)" aria-label="Catatan untuk ${KP.esc(i.nama)}" value="${KP.esc(i.catatan)}"></td>
        <td class="num" data-l="Subtotal">${KP.rupiah(i.jumlah * i.harga)}</td>
        <td data-l=""><button type="button" class="btn btn-sm btn-ghost-red" data-act="hapus">Hapus</button></td>
      </tr>`).join('');
    hitung();
  }

  isi.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const id = Number(btn.closest('tr').dataset.id);
    const item = cart.find((i) => i.id === id);
    if (!item) return;
    if (btn.dataset.act === 'hapus') cart = cart.filter((i) => i.id !== id);
    else if (btn.dataset.act === 'tambah') item.jumlah = Math.min(99, item.jumlah + 1);
    else if (btn.dataset.act === 'kurang') item.jumlah = Math.max(1, item.jumlah - 1);
    simpan(); render();
  });
  isi.addEventListener('input', (e) => {
    if (e.target.dataset.act !== 'catatan') return;
    const item = cart.find((i) => i.id === Number(e.target.closest('tr').dataset.id));
    if (item) { item.catatan = e.target.value; KP.cart.set(cart); }
  });

  // Sinkronkan harga dan ketersediaan dengan data menu terbaru (FR-11)
  function perbarui(tampilkan) {
    try {
      const peta = new Map(KPStore.menuSemua().map((m) => [m.id, m]));
      const dibuang = [];
      cart = cart.filter((i) => {
        const m = peta.get(i.id);
        if (!m || m.status !== 'tersedia') { dibuang.push(i.nama); return false; }
        i.harga = m.harga; i.nama = m.nama;
        return true;
      });
      simpan(); render();
      if (dibuang.length) KP.pesan(pesan, 'err', `Menu berikut sudah habis dan dihapus dari keranjang: ${dibuang.join(', ')}.`);
      else if (tampilkan) KP.pesan(pesan, 'ok', 'Keranjang diperbarui.');
      else pesan.classList.add('hidden');
    } catch (err) { KP.pesan(pesan, 'err', KP.galat(err)); }
  }

  KP.$('#perbarui').onclick = () => perbarui(true);

  kirim.onclick = () => {
    const nama = namaEl.value.trim();
    if (!nama) { KP.pesan(pesan, 'err', 'Nama pemesan wajib diisi.'); namaEl.focus(); return; }
    kirim.disabled = true;
    try {
      const hasil = KPStore.buatPesanan(nama, cart.map((i) => ({ menu_id: i.id, jumlah: i.jumlah, catatan: i.catatan })));
      try { localStorage.setItem('kp_nama', nama); } catch (e) { /* abaikan */ }
      KP.cart.clear();
      location.href = `status.html?nomor=${hasil.nomor}&baru=1`;
    } catch (err) {
      const teks = KP.galat(err);
      perbarui(false);
      KP.pesan(pesan, 'err', teks);
      kirim.disabled = cart.length === 0;
    }
  };

  KPStore.onChange(() => { if (document.activeElement && document.activeElement.dataset.act === 'catatan') return; perbarui(false); });
  KP.navPelanggan('keranjang');
  render();
  perbarui(false);
})();
