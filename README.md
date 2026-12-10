# Portal

Aplikasi web keuangan pribadi (arus kas): catat pemasukan dan pengeluaran, lihat ringkasan dan analitik, dan impor riwayat dari backup aplikasi **Fast Budget** (`.bak`).

Stack: Express, EJS (server-rendered), PostgreSQL, Sequelize. Chart digambar sendiri dengan SVG tanpa library.

## Menjalankan

Butuh Node.js 18+ dan PostgreSQL yang jalan di `127.0.0.1` (user/password sesuai `config/config.json`).

```bash
npm install
cp .env.example .env        # isi SESSION_SECRET; SMTP opsional
npm run db:setup            # buat database, migrasi, isi data demo
npm start                   # http://localhost:3000
```

`npm run dev` me-restart server otomatis saat file berubah. `npm run db:reset` menghapus semua tabel lalu membuatnya ulang dengan data demo.

### Akun demo

| Peran | Email | Password |
|---|---|---|
| User (berisi data demo ±14 bulan) | `userDemo@gmail.com` | `abc123` |
| Admin | `admin1@gmail.com`, `admin2@gmail.com` | `abc123` |

Data demo dibuat oleh generator di `seeders/20261210000100-demo-finance.js`, bukan data asli.

## Fitur

- **Ringkasan**: saldo, pemasukan/pengeluaran/selisih, rasio tabungan, berapa bulan dana bertahan, arus kas bulanan, saldo dari waktu ke waktu, kategori terbesar, tabel kategori × bulan.
- **Analitik**: temuan otomatis, proyeksi bulan ini, deteksi tagihan rutin, perbandingan dengan periode sebelumnya, tren, rasio tabungan, kalender pengeluaran, pola per hari dan per tanggal, ukuran transaksi, kata kunci di catatan, tahun ke tahun.
- **Transaksi**: cari, filter (jenis, kategori, akun), urutkan, tambah/ubah/duplikat/hapus lewat dialog (pintasan `N`), nominal bisa ditulis `50rb` atau `1,5jt`, ekspor CSV.
- **Kategori**: dua tingkat (induk dan sub), ganti nama, pindah induk, hapus dengan memindahkan transaksinya. Halaman detail per kategori.
- **Akun**: beberapa rekening/dompet dengan saldo awal; saldo dihitung dari transaksi.
- **Impor Fast Budget**: unggah `.bak`, semua akun, kategori, dan transaksi diganti isi backup.
- Periode (bulan ini, 3/6/12 bulan, tahun ini, semua, atau rentang bebas) berlaku di semua halaman dan diingat per sesi.
- Mode terang dan gelap mengikuti pengaturan sistem; tampilan menyesuaikan layar HP.

## Struktur

```
app.js                  Express, sesi, static files
routes/index.js         Semua route
middlewares/auth.js     Login, admin, flash message
controllers/            Satu controller per halaman
services/ledger.js      Memuat data user jadi ledger bulanan
services/analytics.js   Semua angka Ringkasan dan Analitik
services/period.js      Periode yang dipilih
services/fastBudgetImport.js  Membaca .bak (SQLite) lewat sql.js
helpers/format.js       Format rupiah, tanggal, parsing nominal
views/                  EJS; partials/ berisi layout dan dialog
public/css/app.css      Seluruh gaya
public/js/charts.js     Renderer chart SVG
public/js/app.js        Dialog, konfirmasi, pintasan
```

## Skema database

![ERD](PP_ERD_Scheme.png)

Sumber gambar: `docs/erd.svg`. Saldo akun tidak disimpan; nilainya `initialBalance` ditambah semua transaksinya.
