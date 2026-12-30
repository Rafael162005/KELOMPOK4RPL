(function () {
  'use strict';
  const user = KP.staf('antrean', ['Petugas', 'Admin']);
  if (!user) return;
  const daftar = KP.$('#daftar');
  const kosong = KP.$('#kosong');
  const pesan = KP.$('#pesan');

  function kartu(p) {
    const items = p.items.map((i) => `<div>${i.jumlah} × ${KP.esc(i.nama)}${i.catatan ? `<div class="catatan">Catatan: ${KP.esc(i.catatan)}</div>` : ''}</div>`).join('');
    const aksi = p.status === 'Menunggu'
      ? `<button class="btn btn-blue btn-sm" type="button" data-act="proses">Proses</button>
         <input data-alasan placeholder="Alasan pembatalan (wajib)" maxlength="200" aria-label="Alasan pembatalan pesanan nomor ${p.nomor}">
         <button class="btn btn-red btn-sm" type="button" data-act="batal">Batalkan</button>`
      : `<button class="btn btn-green btn-sm" type="button" data-act="selesai">Selesai</button>`;
    return `
      <article class="card" data-id="${p.id}">
        <div class="q-head"><div><span class="q-no">No. ${p.nomor}</span> <strong>${KP.esc(p.nama)}</strong>
          <span class="muted small">masuk ${p.jam}</span></div><span class="pill pill-${p.status}">${p.status}</span></div>
        ${items}
        <div style="margin-top:10px"><strong>Total ${KP.rupiah(p.total)}</strong> <span class="muted small">(bayar tunai di kasir)</span></div>
        <div class="q-actions">${aksi}</div>
      </article>`;
  }

  function muat() {
    // pertahankan isian alasan dan fokus saat daftar diperbarui otomatis
    const simpan = {};
    daftar.querySelectorAll('[data-id]').forEach((el) => { const a = el.querySelector('[data-alasan]'); if (a && a.value) simpan[el.dataset.id] = a.value; });
    const fokusEl = document.activeElement && document.activeElement.matches && document.activeElement.matches('[data-alasan]') ? document.activeElement : null;
    const fokus = fokusEl ? fokusEl.closest('[data-id]').dataset.id : null;
    try {
      const data = KPStore.antreanAktif();
      daftar.innerHTML = data.map(kartu).join('');
      kosong.classList.toggle('hidden', data.length > 0);
      Object.entries(simpan).forEach(([id, v]) => { const a = daftar.querySelector(`[data-id="${id}"] [data-alasan]`); if (a) a.value = v; });
      if (fokus) { const a = daftar.querySelector(`[data-id="${fokus}"] [data-alasan]`); if (a) a.focus(); }
    } catch (err) { KP.pesan(pesan, 'err', KP.galat(err)); }
  }

  daftar.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const kartuEl = btn.closest('[data-id]');
    const id = Number(kartuEl.dataset.id);
    try {
      if (btn.dataset.act === 'proses') KPStore.ubahStatus(id, 'Diproses');
      else if (btn.dataset.act === 'selesai') KPStore.ubahStatus(id, 'Selesai');
      else {
        const input = kartuEl.querySelector('[data-alasan]');
        const alasan = input.value.trim();
        if (!alasan) { KP.pesan(pesan, 'err', 'Alasan pembatalan wajib diisi.'); input.focus(); return; }
        if (!(await KP.konfirmasi('Batalkan pesanan ini? Tindakan ini tidak dapat dibatalkan.', 'Ya, batalkan'))) return;
        KPStore.batalkan(id, alasan);
      }
      pesan.classList.add('hidden');
    } catch (err) { KP.pesan(pesan, 'err', KP.galat(err)); }
    muat();
  });

  KPStore.onChange(muat);
  setInterval(muat, 5000);
  muat();
})();
