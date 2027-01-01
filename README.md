# FoodWaste Reduction System (FRS)

FRS membantu restoran skala kecil dan menengah merencanakan bahan baku dari data penjualan, resep, dan persediaan. Sistem mencatat menu dan resep, pesanan, batch stok, pembelian, rekomendasi, prediksi menu, serta food waste.

## Teknologi

- Laravel 13, PHP 8.4.1+
- React, TypeScript, Inertia, Tailwind CSS
- PostgreSQL (konfigurasi proyek saat ini), MySQL, atau SQLite

## Menjalankan aplikasi

### Prasyarat

- PHP 8.4.1 atau lebih baru dengan PDO driver untuk database yang dipakai, Composer, Node.js, dan npm.
- Windows: Laragon menyediakan PHP dan Composer. Pilih PHP 8.4 di Laragon, lalu pastikan folder PHP dan Composer sudah ada di `PATH`. Tutup dan buka lagi terminal setelah mengubah `PATH`.

### Setup pertama (PowerShell)

```powershell
composer install
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
if ((Select-String -Path .env -Pattern '^DB_CONNECTION=sqlite$' -Quiet) -and -not (Test-Path database/database.sqlite)) { New-Item -ItemType File database/database.sqlite }
php artisan key:generate
php artisan migrate
npm.cmd install
```

Pertahankan pengaturan database yang sudah ada di `.env`. Konfigurasi proyek ini memakai PostgreSQL; pastikan layanan PostgreSQL berjalan dan database serta kredensial pada `.env` tersedia. Contoh `.env.example` memakai SQLite. Buat `APP_KEY` hanya pada setup pertama atau jika nilainya masih kosong.

### Jalankan aplikasi

Buka dua terminal dari folder project:

```powershell
# Terminal 1: Laravel
php artisan serve
```

```powershell
# Terminal 2: Vite dan React
npm.cmd run dev
```

Buka `http://127.0.0.1:8000`. Untuk build asset produksi, jalankan `npm.cmd run build`.

Registrasi memakai Laravel Fortify dan meminta verifikasi email sebelum fitur operasional bisa dipakai. Konfigurasi mail lokal memakai driver `log` (tidak mengirim email dan tidak memakai API key); tautan verifikasi dicatat di `storage/logs/laravel.log`. Untuk email sungguhan, atur `MAIL_MAILER=smtp` beserta host, port, username, password, dan alamat pengirim dari penyedia email di `.env`, lalu jalankan `php artisan config:clear`.

Untuk pemeriksaan lokal, jalankan `php artisan db:seed`. Seeder hanya berjalan pada environment `local` dan membuat empat akun terverifikasi: `manager@frs.local`, `kasir@frs.local`, `kitchen@frs.local`, dan `purchasing@frs.local`. Password default semuanya `FoodWasteDemo2026!`; sebelum dipakai di jaringan bersama, ubah nilai `FRS_DEMO_PASSWORD` di `.env` lalu jalankan seeder lagi. Akun yang dibuat melalui halaman registrasi tetap ber-role `KASIR` dan mengikuti alur verifikasi email.

### Menjalankan pengujian otomatis

Konfigurasi `phpunit.xml` menggunakan database PostgreSQL terpisah bernama `FoodwasteReductionSystem_testing` agar eksekusi `php artisan test` atau `composer ci:check` tidak menghapus data pada database pengembangan lokal (`FoodwasteReductionSystem`). Pastikan database `FoodwasteReductionSystem_testing` sudah dibuat di PostgreSQL sebelum menjalankan test suite.

## Model data

Skema ERD proposal memiliki 13 entitas: `menus`, `ingredients`, `recipe_details`, `orders`, `order_details`, `menu_predictions`, `inventory_batches`, `suppliers`, `purchases`, `purchase_details`, `purchase_schedules`, `purchase_recommendations`, dan `waste_records`. Untuk class diagram juga tersedia tabel pendukung `purchase_plans`, `special_days`, `user_notifications`, serta kolom role dan pencatatan aktor. Foreign key dan indeks dasar dibuat melalui migration Laravel agar skema dapat dipakai pada PostgreSQL, SQLite, maupun MySQL.

Skema PostgreSQL lengkap untuk partner tersedia di `database/postgresql/schema.sql`. Buat database `FoodwasteReductionSystem` terlebih dahulu, lalu jalankan file SQL tersebut pada database yang masih kosong (misalnya dari HeidiSQL/pgAdmin). File ini berisi struktur dan catatan migration Laravel, tanpa data operasional atau kredensial. Setelah impor, jalankan `php artisan migrate` untuk memastikan tidak ada migration tertunda, kemudian `php artisan db:seed` untuk akun demo lokal.

ID domain disimpan sebagai string sesuai format proposal: ID bertanggal memakai panjang 16 karakter, sedangkan bahan, pemasok, dan detail resep memakai panjang 6 karakter. Seeder atau form operasional yang membuat entitas harus mengikuti prefix serta aturan ID pada dokumen proposal.

Dashboard merangkum menu aktif, jumlah bahan, jumlah rekomendasi pembelian positif pada evaluasi terbaru, food waste bulan ini, batch yang segera kedaluwarsa, dan rekomendasi terbaru.

## Endpoint operasional

UI React tersedia di `/menus`, `/orders`, `/inventory`, `/purchasing`, dan `/forecasts`. Endpoint operasional berada di bawah `/api` dan memerlukan sesi login serta email terverifikasi. Controller mengikuti operasi utama class diagram: pemeriksaan dan pemrosesan pesanan, pengurangan batch dengan FEFO, pengelolaan menu/resep, prediksi dan MAPE, persetujuan purchase plan, pencatatan pembelian, waste, jadwal, supplier, notifikasi, special day, serta pengelolaan role.

ID domain dikirim oleh client sesuai pola pada proposal.

Prediksi memakai exponential smoothing dengan nilai `alpha` yang dikirim pada request dan indeks hari dari histori penjualan 56 hari. Halaman pembelian mencatat hasil evaluasi rekomendasi yang dimasukkan pengguna; safety stock dan jumlah disarankan belum dihitung otomatis dari rumus final proposal.
