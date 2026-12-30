(function () {
  'use strict';
  const user = KP.staf('dashboard');
  if (!user) return;
  const kartuEl = KP.$('#kartu');

  function render() {
    const d = KPStore.ringkasan(user);
    KP.$('#judul').textContent = 'Dashboard ' + d.role;
    KP.$('#sapa').textContent = `Selamat datang, ${d.nama}. Panel menyesuaikan peran: Petugas hanya Antrean, Pemilik hanya Penjualan dan Menu, Admin semuanya.`;
    const kartu = [];
    if (d.antrean_aktif !== undefined) kartu.push(`
      <section class="card"><h2>Antrean Pesanan</h2><div class="stat">${d.antrean_aktif}</div>
      <p class="muted small">pesanan aktif (Menunggu / Diproses)</p>
      <a class="btn btn-primary" href="antrean.html">Buka Antrean</a></section>`);
    if (d.penjualan) kartu.push(`
      <section class="card"><h2>Penjualan Hari Ini</h2><div class="stat">${KP.rupiah(d.penjualan.total)}</div>
      <p class="muted small">${d.penjualan.jumlah} transaksi selesai</p>
      <a class="btn btn-primary" href="laporan.html">Rekap &amp; Laporan</a></section>`);
    if (d.jumlah_menu !== undefined) kartu.push(`
      <section class="card"><h2>Data Menu</h2><div class="stat">${d.jumlah_menu} menu</div>
      <p class="muted small">Tambah, ubah, hapus, dan atur ketersediaan.</p>
      <a class="btn btn-primary" href="menu.html">Kelola Menu</a></section>`);
    if (user.role === 'Admin') kartu.push(`
      <section class="card"><h2>Data Demo</h2><p class="muted small">Data aplikasi disimpan di browser ini. Atur ulang untuk kembali ke data awal (menu contoh, tanpa pesanan).</p>
      <button class="btn btn-ghost-red" id="reset" type="button">Atur ulang data demo</button></section>`);
    kartuEl.innerHTML = kartu.join('');
  }

  kartuEl.addEventListener('click', async (e) => {
    if (e.target.id !== 'reset') return;
    if (!(await KP.konfirmasi('Semua pesanan dan perubahan menu akan dihapus dan dikembalikan ke data awal. Lanjutkan?', 'Ya, atur ulang'))) return;
    KPStore.resetDemo();
    KP.cart.clear();
    KP.toast('Data demo diatur ulang.', 'ok');
    render();
  });

  KPStore.onChange(render);
  render();
})();
