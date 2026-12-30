(function () {
  'use strict';
  const user = KP.staf('menu', ['Pemilik', 'Admin']);
  if (!user) return;
  const isi = KP.$('#isi');
  const pesan = KP.$('#pesan');
  let flash = null;
  try { flash = sessionStorage.getItem('kp_flash'); sessionStorage.removeItem('kp_flash'); } catch (e) { /* abaikan */ }
  if (flash) KP.pesan(pesan, 'ok', flash);

  function muat() {
    try {
      const data = KPStore.menuSemua();
      isi.innerHTML = data.map((m) => `
        <tr data-id="${m.id}" data-nama="${KP.esc(m.nama)}" data-status="${m.status}">
          <td data-l="Gambar"><div class="thumb">${m.gambar ? `<img src="${KP.esc(m.gambar)}" alt="">` : (m.kategori === 'Minuman' ? '🥤' : '🍛')}</div></td>
          <td data-l="Nama"><strong>${KP.esc(m.nama)}</strong></td>
          <td data-l="Kategori">${KP.esc(m.kategori)}</td>
          <td class="num" data-l="Harga">${KP.rupiah(m.harga)}</td>
          <td data-l="Ketersediaan"><span style="display:inline-flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:flex-end">
            <span class="pill pill-${m.status}">${m.status === 'tersedia' ? 'Tersedia' : 'Habis'}</span>
            <button class="btn btn-sm" type="button" data-act="toggle">${m.status === 'tersedia' ? 'Tandai habis' : 'Tandai tersedia'}</button></span></td>
          <td data-l="Aksi"><div class="row-actions"><a class="btn btn-sm" href="menu-form.html?id=${m.id}">Ubah</a>
            <button class="btn btn-sm btn-red" type="button" data-act="hapus">Hapus</button></div></td>
        </tr>`).join('') || '<tr><td colspan="6" class="muted">Belum ada menu.</td></tr>';
    } catch (err) { KP.pesan(pesan, 'err', KP.galat(err)); }
  }

  isi.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const tr = btn.closest('tr');
    const { nama, status } = tr.dataset;
    const id = Number(tr.dataset.id);
    try {
      if (btn.dataset.act === 'toggle') {
        const baru = status === 'tersedia' ? 'habis' : 'tersedia';
        KPStore.menuKetersediaan(id, baru);
        KP.pesan(pesan, 'ok', `Ketersediaan "${nama}" diubah menjadi ${baru}.`);
      } else {
        if (!(await KP.konfirmasi(`Hapus menu "${nama}"? Tindakan ini tidak dapat dibatalkan.`, 'Ya, hapus'))) return;
        KPStore.menuHapus(id);
        KP.pesan(pesan, 'ok', `Menu "${nama}" berhasil dihapus.`);
      }
    } catch (err) { KP.pesan(pesan, 'err', KP.galat(err)); }
    muat();
  });

  KPStore.onChange(muat);
  muat();
})();
