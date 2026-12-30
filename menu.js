(function () {
  'use strict';
  const root = KP.$('#menu');
  const bar = KP.$('#cartbar');
  const pesan = KP.$('#pesan');
  let daftar = [];

  const jumlahDi = (id) => (KP.cart.get().find((i) => i.id === id) || {}).jumlah || 0;

  function kartu(m) {
    const habis = m.status === 'habis';
    return `
      <article class="menu-card ${habis ? 'habis' : ''}" data-id="${m.id}">
        ${KP.foto(m)}
        <div class="body">
          <div class="nama">${KP.esc(m.nama)}</div>
          <div class="harga">${KP.rupiah(m.harga)}</div>
          <div class="stepper">
            <button type="button" data-act="kurang" ${habis ? 'disabled' : ''} aria-label="Kurangi ${KP.esc(m.nama)}">−</button>
            <span class="n" aria-live="polite">${habis ? 0 : jumlahDi(m.id)}</span>
            <button type="button" data-act="tambah" ${habis ? 'disabled' : ''} aria-label="Tambah ${KP.esc(m.nama)}">+</button>
          </div>
        </div>
      </article>`;
  }

  function renderBar() {
    const n = KP.cart.count();
    bar.innerHTML = `
      <div class="info"><small>${n ? n + ' item di keranjang' : 'Belum ada menu dipilih'}</small><strong>${n ? KP.rupiah(KP.cart.total()) : 'Keranjang kosong'}</strong></div>
      <a class="btn btn-primary" href="keranjang.html">Lanjut ke Keranjang</a>`;
    KP.navPelanggan('menu');
  }

  function render() {
    const kategori = [...new Set(daftar.map((m) => m.kategori))];
    root.innerHTML = kategori.map((k) => {
      const isi = daftar.filter((m) => m.kategori === k);
      return `<div class="kategori"><h2>${KP.esc(k)}</h2><span>${isi.length} menu</span></div><div class="grid">${isi.map(kartu).join('')}</div>`;
    }).join('') || '<div class="card empty"><div class="ico">🍽️</div><p>Belum ada menu.</p></div>';
  }

  function muat() {
    try {
      daftar = KPStore.menuSemua();
      // sinkronkan keranjang dengan menu terbaru (harga berubah / menu habis / dihapus)
      const aktif = new Map(daftar.filter((m) => m.status === 'tersedia').map((m) => [m.id, m]));
      KP.cart.set(KP.cart.get().filter((i) => aktif.has(i.id)).map((i) => ({ ...i, harga: aktif.get(i.id).harga, nama: aktif.get(i.id).nama })));
      pesan.classList.add('hidden');
      render();
      renderBar();
    } catch (err) { root.innerHTML = ''; KP.pesan(pesan, 'err', KP.galat(err)); }
  }

  root.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const id = Number(btn.closest('.menu-card').dataset.id);
    const m = daftar.find((x) => x.id === id);
    if (!m || m.status === 'habis') return;
    const cart = KP.cart.get();
    let item = cart.find((i) => i.id === id);
    if (!item) { item = { id, nama: m.nama, harga: m.harga, jumlah: 0, catatan: '' }; cart.push(item); }
    item.jumlah = Math.max(0, Math.min(99, item.jumlah + (btn.dataset.act === 'tambah' ? 1 : -1)));
    KP.cart.set(cart.filter((i) => i.jumlah > 0));
    btn.parentElement.querySelector('.n').textContent = item.jumlah;
    renderBar();
  });

  KPStore.onChange(muat);
  muat();
})();
