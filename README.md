# Kantin Pelangi

Aplikasi web **Menu Pemesanan Makanan dan Minuman pada Kantin Pelangi** (Tugas Rekayasa Perangkat Lunak, Universitas Indraprasta PGRI), dibuat hanya dengan **HTML, CSS, dan JavaScript** tanpa framework, tanpa server, dan tanpa instalasi.

Pelanggan memesan menu tanpa login, mendapat nomor antrean otomatis, dan memantau status pesanan. Petugas, pemilik, dan admin mengelola antrean, menu, dan laporan penjualan di Area Staf.

## Cara menjalankan

**Cara tercepat:** ekstrak folder ini lalu klik dua kali `index.html`. Tidak perlu perintah apa pun.

**Melalui GitHub Pages (agar bisa dibuka lewat link):**
1. Unggah isi folder ini ke repository GitHub.
2. Buka **Settings → Pages**, pada *Build and deployment* pilih **Deploy from a branch**, branch `main`, folder `/ (root)`, lalu **Save**.
3. Tunggu satu sampai dua menit. Situs tersedia di `https://<username>.github.io/<nama-repo>/`.

Perintah unggah:

```bash
git init
git add .
git commit -m "Aplikasi web Kantin Pelangi"
git branch -M main
git remote add origin https://github.com/<username>/<nama-repo>.git
git push -u origin main
```

## Halaman

| Halaman | Alamat | Untuk |
|---|---|---|
| Daftar Menu | `index.html` | Pelanggan |
| Keranjang | `keranjang.html` | Pelanggan |
| Cek Status | `status.html` | Pelanggan |
| Login Staf | `staff/login.html` | Petugas, Pemilik, Admin |
| Dashboard, Antrean, Kelola Menu, Laporan | `staff/*.html` | Sesuai peran |

### Akun demo Area Staf

| Peran | Username | Password | Akses |
|---|---|---|---|
| Petugas | `petugas` | `petugas123` | Antrean, ubah status, batalkan pesanan |
| Pemilik | `pemilik` | `pemilik123` | Kelola menu, laporan penjualan |
| Admin | `admin` | `admin123` | Semua fitur, atur ulang data demo |

## Fitur dan pemetaan ke SRS

| Fitur | Kebutuhan SRS |
|---|---|
| Login, logout, dashboard sesuai peran | FR-01 s/d FR-05 |
| Kelola menu: tambah, ubah, hapus (dengan konfirmasi), atur ketersediaan, unggah gambar JPG/PNG maks. 2 MB | FR-06 s/d FR-11, NFR-08 |
| Daftar menu, keranjang, total otomatis, catatan per item, nama pemesan wajib, konfirmasi | FR-12 s/d FR-18 |
| Nomor antrean otomatis, berurutan, reset setiap hari, tidak dapat diubah manual | FR-19 s/d FR-23 |
| Antrean berurutan, ubah status Menunggu → Diproses → Selesai, batalkan (wajib alasan, hanya status Menunggu) | FR-21, FR-24 s/d FR-29, NFR-24, NFR-25 |
| Cek status berdasarkan nomor antrean, diperbarui otomatis | FR-27, NFR-05 |
| Rekap harian/mingguan/bulanan, total pendapatan, jumlah transaksi, menu terlaris, ekspor PDF dan Excel (.xlsx) | FR-30 s/d FR-34, NFR-27 |
| Password di-hash, pembatasan akses per peran, sesi berakhir setelah 30 menit tidak aktif, output di-escape | NFR-10 s/d NFR-15 |
| Tampilan responsif (ponsel, tablet, desktop), antarmuka berbahasa Indonesia, mata uang Rupiah | SRS bagian 3.1 dan 6 |

## Cara kerja data (penting)

Aplikasi ini tidak memakai server. Semua data (menu, pesanan, antrean, akun) disimpan di **localStorage browser**, dengan struktur yang mengikuti class diagram. Konsekuensinya:

- Data hanya terlihat di **browser dan perangkat yang sama**. Pesanan dari ponsel pelanggan tidak muncul di komputer petugas. Untuk demo, buka halaman pelanggan dan Area Staf di dua tab pada browser yang sama; status dan antrean saling diperbarui langsung.
- Login staf bersifat **simulasi untuk demonstrasi** (password di-hash, tetapi semua kode berjalan di browser sehingga tidak aman untuk produksi).
- Untuk dipakai sungguhan oleh banyak perangkat dibutuhkan server dan basis data (misalnya versi Node.js + SQLite dari proyek ini yang dibuat terpisah).
- Admin dapat mengembalikan data awal lewat **Dashboard → Atur ulang data demo**.

## Struktur proyek

```
index.html, keranjang.html, status.html     halaman pelanggan
staff/                                       halaman Area Staf
css/app.css                                  seluruh gaya (responsif)
js/store.js                                  "basis data" dan aturan bisnis (localStorage)
js/ui.js                                     navigasi, dialog, toast, gambar, unduhan
js/pdf.js, js/xlsx.js                        pembuat PDF dan Excel tanpa pustaka luar
js/pages/                                    skrip tiap halaman
tests/store.test.js                          pengujian otomatis
```

## Pengujian

Butuh Node.js 18 atau lebih baru (hanya untuk pengujian, aplikasi tidak membutuhkannya):

```bash
node --test
```

Menjalankan 17 pengujian otomatis (login, sesi 30 menit, pemesanan, antrean, alur status, pembatalan, laporan, kelola menu, PDF dan XLSX). Pengujian dijalankan juga otomatis oleh GitHub Actions pada setiap push.
