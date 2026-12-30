(function () {
  'use strict';
  const user = KP.staf('laporan', ['Pemilik', 'Admin']);
  if (!user) return;
  const form = KP.$('#filter');
  const pesan = KP.$('#pesan');
  const hasil = KP.$('#hasil');
  let terakhir = null;

  form.tanggal.value = KPStore.today();

  function tampil(simpan) {
    try {
      const r = KPStore.rekap(form.periode.value, form.tanggal.value, simpan ? user.id : null);
      terakhir = r;
      pesan.classList.add('hidden');
      KP.$('#label').textContent = `${r.label} · hanya pesanan berstatus Selesai yang dihitung sebagai pendapatan.`;
      KP.$('#total').textContent = KP.rupiah(r.total);
      KP.$('#jumlah').textContent = r.jumlah;
      KP.$('#terlaris').innerHTML = r.terlaris.length
        ? r.terlaris.map((m, i) => `<div class="line-item"><span>${i + 1}. ${KP.esc(m.nama)}</span><span class="muted harga">${m.terjual} terjual · ${KP.rupiah(m.pendapatan)}</span></div>`).join('')
        : '<p class="muted">Belum ada data.</p>';
      KP.$('#transaksi').innerHTML = r.transaksi.length
        ? r.transaksi.map((t) => `<div class="line-item"><span>No. ${t.nomor} · ${KP.esc(t.nama)} · ${t.tanggal.slice(8)}/${t.tanggal.slice(5, 7)} ${t.jam}</span><span class="harga">${KP.rupiah(t.total)}</span></div>`).join('')
        : '<p class="muted">Tidak ada transaksi pada periode ini.</p>';
      hasil.classList.remove('hidden');
    } catch (err) { terakhir = null; hasil.classList.add('hidden'); KP.pesan(pesan, 'err', KP.galat(err)); }
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); tampil(true); });
  KP.$('#pdf').onclick = () => {
    if (!terakhir) return;
    KP.unduh(`laporan-penjualan-${terakhir.periode}-${terakhir.awal}.pdf`, KPPdf.laporan(terakhir), 'application/pdf');
  };
  KP.$('#xlsx').onclick = () => {
    if (!terakhir) return;
    KP.unduh(`laporan-penjualan-${terakhir.periode}-${terakhir.awal}.xlsx`, KPXlsx.laporan(terakhir), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  };
  KPStore.onChange(() => tampil(false));
  tampil(false);
})();
