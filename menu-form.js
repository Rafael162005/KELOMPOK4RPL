(function () {
  'use strict';
  const user = KP.staf('menu', ['Pemilik', 'Admin']);
  if (!user) return;
  const id = new URLSearchParams(location.search).get('id');
  const form = KP.$('#form');
  const pesan = KP.$('#pesan');
  const preview = KP.$('#preview');
  const hapusWrap = KP.$('#hapus-wrap');
  let gambarLama = null;

  form.kategori_id.innerHTML = '<option value="">Pilih kategori</option>' + KPStore.kategori().map((k) => `<option value="${k.id}">${KP.esc(k.nama)}</option>`).join('');

  if (id) {
    KP.$('#judul').textContent = 'Ubah Menu';
    document.title = 'Ubah Menu · Kantin Pelangi';
    const m = KPStore.menuCari(id);
    if (!m) { KP.pesan(pesan, 'err', 'Menu tidak ditemukan.'); form.classList.add('hidden'); return; }
    form.nama.value = m.nama; form.kategori_id.value = m.kategori_id; form.harga.value = m.harga; form.status.value = m.status;
    if (m.gambar) { gambarLama = m.gambar; preview.src = m.gambar; preview.classList.remove('hidden'); hapusWrap.classList.remove('hidden'); }
  }

  form.gambar.addEventListener('change', () => {
    const f = form.gambar.files[0];
    const g = KP.validasiGambar(f);
    if (g) { KP.pesan(pesan, 'err', 'Data belum valid:', [g]); form.gambar.value = ''; return; }
    pesan.classList.add('hidden');
    if (f) { preview.src = URL.createObjectURL(f); preview.classList.remove('hidden'); }
    else if (gambarLama) preview.src = gambarLama; else preview.classList.add('hidden');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const galat = [];
    if (!form.nama.value.trim()) galat.push('Nama menu wajib diisi.');
    if (!form.kategori_id.value) galat.push('Kategori wajib dipilih.');
    if (!(Number(form.harga.value) >= 1) || !Number.isInteger(Number(form.harga.value))) galat.push('Harga harus berupa bilangan bulat lebih dari 0.');
    const f = form.gambar.files[0];
    const g = KP.validasiGambar(f);
    if (g) galat.push(g);
    if (galat.length) { KP.pesan(pesan, 'err', 'Data belum valid:', galat); return; }

    const btn = KP.$('#simpan');
    btn.disabled = true;
    try {
      const data = { nama: form.nama.value, kategori_id: form.kategori_id.value, harga: form.harga.value, status: form.status.value };
      if (f) data.gambar = await KP.prosesGambar(f);
      else if (KP.$('#hapus-gambar').checked) data.gambar = null;
      if (id) KPStore.menuUbah(id, data); else KPStore.menuBuat(data);
      try { sessionStorage.setItem('kp_flash', id ? 'Menu berhasil diubah.' : 'Menu berhasil ditambahkan.'); } catch (e) { /* abaikan */ }
      location.href = 'menu.html';
    } catch (err) {
      KP.pesan(pesan, 'err', KP.galat(err), err && err.errors);
      btn.disabled = false;
    }
  });
})();
