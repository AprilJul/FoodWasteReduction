# FOODWASTE REDUCTION SYSTEM

**Sistem Prediksi Kebutuhan Bahan Baku Restoran untuk Mengurangi Overstock, Understock, dan Food Waste**

**Anggota Kelompok:**

1. `2572002` - Theodore Edbert Suryo
2. `2572027` - Silalahi, Lorenzo Julio Pardamean

_Dokumen ini telah disinkronkan dengan ERD terbaru (ERD.md). DBMS yang digunakan: MySQL. Dokumentasi teknis database terdapat pada Lampiran A–D._

---

## 1.1 Latar Belakang

Restoran harus memastikan bahan baku selalu tersedia agar setiap menu dapat disajikan sesuai pesanan pelanggan. Akan tetapi, pembelian yang tidak berlandaskan data berpotensi menimbulkan dua persoalan. _Overstock_ muncul ketika bahan yang dibeli melampaui kebutuhan, sehingga bahan rentan busuk atau melewati masa kedaluwarsa. _Understock_ muncul ketika persediaan tidak mencukupi, sehingga kegiatan operasional terhambat dan sebagian menu tidak dapat disajikan. Pencatatan stok secara manual juga mempersulit restoran dalam mengaitkan data penjualan dengan jumlah bahan yang sebenarnya diperlukan. Karena itu, FRS dikembangkan untuk menyatukan data penjualan, resep, persediaan, pembelian, dan _food waste_ dalam satu sistem.

## 1.2 Deskripsi Sistem

FRS adalah aplikasi berbasis Java yang memperkirakan kebutuhan bahan baku restoran dengan memanfaatkan data penjualan historis dan komposisi resep. Hasil perkiraan tersebut dipakai untuk menghitung kebutuhan _ingredient_, lalu dibandingkan dengan stok yang ada guna menghasilkan rekomendasi pembelian. Selain itu, sistem menyediakan fitur pemantauan stok, tanggal kadaluarsa, dan laporan _food waste_.

## 1.3 Tujuan

- Memperkirakan kebutuhan bahan baku berdasarkan proyeksi penjualan menu.
- Menyesuaikan jumlah pembelian agar terhindar dari _overstock_ maupun _understock_.
- Memonitor jumlah stok, batas stok minimum, dan tanggal kadaluarsa.
- Mencatat pemakaian bahan baku serta bahan yang terbuang.
- Menunjang pengambilan keputusan operasional melalui laporan dan rekomendasi berbasis data.

## 1.4 Ruang Lingkup Pengguna

Sistem ini diperuntukkan bagi restoran skala kecil hingga menengah. Pada versi awal, data penjualan dan penerimaan bahan diinput secara manual oleh pengguna. Integrasi otomatis dengan mesin kasir maupun sistem supplier eksternal belum termasuk dalam ruang lingkup.

---

## Daftar Entitas

**Gambaran rancangan database.** Database FRS terdiri dari 13 entitas (tabel) yang dikelompokkan dalam lima alur proses: (1) penjualan dan prediksi (`Order`, `OrderDetail`, `Menu`, `MenuPrediction`), (2) resep dan bahan baku (`RecipeDetail`, `Ingredient`), (3) stok dan limbah (`InventoryBatch`, `WasteRecord`), (4) perencanaan pembelian (`PurchaseSchedule`, `PurchaseRecommendation`), dan (5) pengadaan (`Supplier`, `Purchase`, `PurchaseDetail`). Database diimplementasikan pada MySQL. Seluruh Primary Key bertipe string dengan format ID terstandar (lihat Lampiran C). Kolom Foreign Key pada tabel di bawah diturunkan dari relasi pada ERD dan dinamai dengan pola `fk_namatabelasal_namatabelrelasi`. Spesifikasi tipe data dan constraint lengkap terdapat pada Lampiran A.

### 1. Menu

Mewakili makanan/minuman yang dijual restoran.

| Attribute     | Tipe Data    | Penjelasan                                | Fungsi                                         |
| :------------ | :----------- | :---------------------------------------- | :--------------------------------------------- |
| `menuId`      | `String`     | ID unik menu (format `MNUYYYYMMDDNNNNN`). | Identitas objek menu.                          |
| `namaMenu`    | `String`     | Nama makanan/minuman.                     | Menampilkan dan mencari menu.                  |
| `hargaJual`   | `BigDecimal` | Harga jual per porsi.                     | Informasi harga menu.                          |
| `statusAktif` | `boolean`    | Menandakan menu masih dijual.             | Mencegah menu nonaktif masuk prediksi pesanan. |

**Fungsi entitas:** Menyimpan katalog menu yang menjadi dasar pencatatan pesanan, prediksi permintaan, dan perhitungan kebutuhan bahan. **Relasi:** `Menu` 1:N `OrderDetail`; `Menu` 1:N `RecipeDetail`; `Menu` 1:N `MenuPrediction`.

---

### 2. Ingredient (BahanBaku)

Mewakili satu jenis bahan baku yang digunakan restoran.

| Attribute        | Tipe Data    | Penjelasan                                                                          | Fungsi                                                                                   |
| :--------------- | :----------- | :---------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------- |
| `ingredientId`   | `String`     | ID unik bahan baku (format khusus `INGNNN`).                                        | Identitas bahan.                                                                         |
| `namaBahan`      | `String`     | Nama bahan, misalnya ayam atau beras.                                               | Menampilkan bahan dalam inventori dan rekomendasi.                                       |
| `satuan`         | `String`     | Satuan dasar, misalnya kg, gram, liter, atau butir.                                 | Menyamakan satuan perhitungan resep dan stok.                                            |
| `umurSimpanHari` | `int`        | Umur simpan bahan dalam hari (`H(i)`).                                              | Membatasi pembelian agar tidak melebihi jumlah yang dapat digunakan sebelum kedaluwarsa. |
| `faktorSusut`    | `double`     | Faktor susut pengolahan `w(i)`; gunakan `0` jika resep sudah memperhitungkan susut. | Menyesuaikan kebutuhan bahan hasil prediksi.                                             |
| `ukuranKemasan`  | `BigDecimal` | Jumlah isi per kemasan; opsional.                                                   | Membulatkan rekomendasi ke ukuran kemasan bila data tersedia.                            |

**Fungsi entitas:** Menjadi pusat data bahan baku, satuan, umur simpan, susut, dan ukuran kemasan. **Relasi:** `Ingredient` 1:N `RecipeDetail`; 1:N `WasteRecord`; 1:N `InventoryBatch`; 1:N `PurchaseRecommendation`; 1:N `PurchaseDetail`.

---

### 3. RecipeDetail (DetailResep)

Menghubungkan menu dengan bahan baku serta takaran bahan per porsi.

| Attribute        | Tipe Data    | Penjelasan                                          | Fungsi                                                |
| :--------------- | :----------- | :-------------------------------------------------- | :---------------------------------------------------- |
| `recipeDetailId` | `String`     | ID unik detail resep (format khusus `RCDNNN`).      | Identitas baris resep.                                |
| `menuId`         | `String`     | ID menu yang menggunakan bahan (FK).                | Menghubungkan detail resep ke `Menu`.                 |
| `ingredientId`   | `String`     | ID bahan yang digunakan (FK).                       | Menghubungkan detail resep ke `Ingredient`.           |
| `jumlahPerPorsi` | `BigDecimal` | Takaran bahan i untuk satu porsi menu m (`r(i,m)`). | Mengubah prediksi porsi menjadi kebutuhan bahan baku. |

**Fungsi entitas:** Menyediakan data _Bill of Materials_ untuk menghitung `U(i,t)` dan prakiraan kebutuhan bahan `D̂(i,t)`. Tabel ini menjadi penghubung (_junction table_) relasi banyak-ke-banyak antara `Menu` dan `Ingredient`. **Relasi:** `Menu` 1:N `RecipeDetail`; `Ingredient` 1:N `RecipeDetail`.

---

### 4. Order (Pesanan)

Mewakili transaksi pesanan pada suatu waktu.

| Attribute       | Tipe Data       | Penjelasan                                            | Fungsi                                          |
| :-------------- | :-------------- | :---------------------------------------------------- | :---------------------------------------------- |
| `orderId`       | `String`        | ID unik pesanan (format `ORDYYYYMMDDNNNNN`).          | Identitas transaksi.                            |
| `tanggalWaktu`  | `LocalDateTime` | Tanggal dan waktu pesanan dibuat.                     | Mengelompokkan pesanan berdasarkan hari t.      |
| `statusPesanan` | `String`        | Status, misalnya `SELESAI`, `BATAL`, atau `DIPROSES`. | Memastikan hanya pesanan yang relevan dihitung. |

**Fungsi entitas:** Menyimpan waktu dan status transaksi sebagai sumber riwayat permintaan. **Relasi:** `Order` 1:N `OrderDetail`.

---

### 5. OrderDetail (DetailPesanan)

Menyimpan menu dan jumlah porsi pada satu pesanan.

| Attribute       | Tipe Data | Penjelasan                                          | Fungsi                                                 |
| :-------------- | :-------- | :-------------------------------------------------- | :----------------------------------------------------- |
| `orderDetailId` | `String`  | ID unik detail pesanan (format `ODTYYYYMMDDNNNNN`). | Identitas baris transaksi.                             |
| `orderId`       | `String`  | ID pesanan induk (FK).                              | Menghubungkan detail dengan `Order`.                   |
| `menuId`        | `String`  | ID menu yang dipesan (FK).                          | Menentukan menu yang permintaannya dihitung.           |
| `jumlahPorsi`   | `int`     | Jumlah porsi menu yang dipesan, `q(m,t)`.           | Mengagregasi pesanan per menu per hari untuk prediksi. |

**Fungsi entitas:** Menjadi sumber data utama jumlah porsi menu per hari. Nilai `q(m,t)` diperoleh dengan menjumlahkan detail pesanan yang valid. Tabel ini menjadi penghubung relasi banyak-ke-banyak antara `Order` dan `Menu`. **Relasi:** `Order` 1:N `OrderDetail`; `Menu` 1:N `OrderDetail`.

---

### 6. MenuPrediction (Prediksi Permintaan Menu)

Menyimpan hasil perhitungan prediksi permintaan porsi menu per tanggal. _(Sebelumnya bernama `Demand Forecast`; `forecastId` kini menjadi `predictionId`.)_

| Attribute         | Tipe Data   | Penjelasan                                          | Fungsi                                        |
| :---------------- | :---------- | :-------------------------------------------------- | :-------------------------------------------- |
| `predictionId`    | `String`    | ID unik hasil prediksi (format `MPRYYYYMMDDNNNNN`). | Identitas hasil kalkulasi.                    |
| `menuId`          | `String`    | Menu yang diprediksi (FK, wajib diisi).             | Menentukan objek prediksi menu.               |
| `tanggalPrediksi` | `LocalDate` | Tanggal yang diprediksi.                            | Menentukan hari target dan indeks hari.       |
| `levelPermintaan` | `double`    | Nilai level `A(m,t)` dari _exponential smoothing_.  | Menyimpan level permintaan terhaluskan.       |
| `indeksHari`      | `double`    | Nilai indeks `s(d)` untuk hari target.              | Menyesuaikan prediksi terhadap pola mingguan. |
| `prediksiPorsi`   | `double`    | Prediksi jumlah porsi `q̂(m,t)`.                     | Menjadi dasar konversi ke kebutuhan bahan.    |

**Fungsi entitas:** Menyimpan hasil _forecast_ per menu per tanggal sehingga histori prediksi tetap tersimpan. Satu menu hanya memiliki satu prediksi untuk satu tanggal. Kebutuhan bahan baku tidak disimpan pada tabel ini, melainkan dihitung dari `prediksiPorsi` dan `RecipeDetail`. **Relasi:** `Menu` 1:N `MenuPrediction`.

---

### 7. InventoryBatch (BatchPersediaan)

Mewakili stok bahan baku per batch yang memiliki tanggal kedaluwarsa.

| Attribute            | Tipe Data Java | Penjelasan                                     | Fungsi                                                    |
| :------------------- | :------------- | :--------------------------------------------- | :-------------------------------------------------------- |
| `batchId`            | `String`       | ID unik batch (format `IBTYYYYMMDDNNNNN`).     | Membedakan stok berdasarkan batch.                        |
| `ingredientId`       | `String`       | ID bahan baku (FK).                            | Menghubungkan batch dengan `Ingredient`.                  |
| `jumlahStok`         | `BigDecimal`   | Jumlah stok yang tersedia pada batch (`s(b)`). | Menghitung stok per batch.                                |
| `tanggalKedaluwarsa` | `LocalDate`    | Tanggal kedaluwarsa batch (`e(b)`).            | Menentukan apakah stok masih layak dipakai selama siklus. |
| `tanggalMasuk`       | `LocalDate`    | Tanggal batch diterima/dicatat.                | Membantu pelacakan umur dan urutan stok.                  |

**Fungsi entitas:** Mendukung perhitungan stok layak pakai `SU(i)` menggunakan **FEFO** (_First Expired, First Out_): batch dengan tanggal kedaluwarsa terdekat diprioritaskan. **Relasi:** `Ingredient` 1:N `InventoryBatch`.

---

### 8. Supplier

Mewakili pemasok bahan baku restoran.

| Attribute        | Tipe Data | Penjelasan                                                             | Fungsi                                               |
| :--------------- | :-------- | :--------------------------------------------------------------------- | :--------------------------------------------------- |
| `supplierId`     | `String`  | ID unik supplier (format khusus `SUPNNN`).                             | Identitas pemasok.                                   |
| `namaSupplier`   | `String`  | Nama pemasok.                                                          | Menampilkan sumber pembelian.                        |
| `lamaPengiriman` | `int`     | Lama waktu pengiriman dalam hari (`L`). _(Sebelumnya `leadTimeHari`.)_ | Digunakan dalam masa perlindungan `T(k) = R(k) + L`. |
| `kontak`         | `String`  | Nomor telepon/email supplier; opsional.                                | Memudahkan tindak lanjut pemesanan.                  |

**Fungsi entitas:** Menyimpan pemasok dan lama pengiriman (_lead time_) yang memengaruhi _safety stock_ serta waktu pemesanan. **Relasi:** `Supplier` 1:N `Purchase`.

---

### 9. Purchase (Pembelian)

Mencatat header transaksi pembelian bahan baku ke supplier. Rincian bahan yang dibeli dicatat pada `PurchaseDetail`. _(Sebelumnya satu record `Purchase` mewakili satu baris bahan; kini dipecah menjadi header dan detail.)_

| Attribute          | Tipe Data    | Penjelasan                                     | Fungsi                                 |
| :----------------- | :----------- | :--------------------------------------------- | :------------------------------------- |
| `purchaseId`       | `String`     | ID unik pembelian (format `PURYYYYMMDDNNNNN`). | Identitas transaksi pembelian.         |
| `supplierId`       | `String`     | Supplier yang memasok (FK).                    | Menghubungkan pembelian ke `Supplier`. |
| `tanggalPembelian` | `LocalDate`  | Tanggal pembelian dilakukan.                   | Mencatat `P(i,t)` berdasarkan tanggal. |
| `hargaTotal`       | `BigDecimal` | Total harga transaksi pembelian.               | Mencatat nilai total pembelian.        |

**Fungsi entitas:** Menyimpan header transaksi pembelian per supplier dan tanggal. **Relasi:** `Supplier` 1:N `Purchase`; `Purchase` 1:N `PurchaseDetail`.

---

### 10. PurchaseDetail (DetailPembelian)

Menyimpan rincian item bahan baku pada setiap transaksi pembelian. _(Entitas baru pada ERD terbaru.)_

| Attribute          | Tipe Data    | Penjelasan                                            | Fungsi                                                         |
| :----------------- | :----------- | :---------------------------------------------------- | :------------------------------------------------------------- |
| `purchaseDetailId` | `String`     | ID unik detail pembelian (format `PDTYYYYMMDDNNNNN`). | Identitas baris pembelian.                                     |
| `purchaseId`       | `String`     | ID pembelian induk (FK).                              | Menghubungkan detail dengan `Purchase`.                        |
| `ingredientId`     | `String`     | Bahan baku yang dibeli (FK).                          | Menghubungkan detail dengan `Ingredient`.                      |
| `jumlah`           | `BigDecimal` | Jumlah bahan yang dibeli (`P(i,t)`).                  | Memperbarui stok dan menjadi pembanding dalam laporan _waste_. |
| `hargaSatuan`      | `BigDecimal` | Harga per satuan bahan; opsional.                     | Menghitung biaya _food waste_ bila tersedia.                   |

**Fungsi entitas:** Mencatat jumlah dan harga per bahan pada setiap pembelian. Tabel ini menjadi penghubung relasi banyak-ke-banyak antara `Purchase` dan `Ingredient`. **Relasi:** `Purchase` 1:N `PurchaseDetail`; `Ingredient` 1:N `PurchaseDetail`.

---

### 11. PurchaseSchedule (Jadwal Pembelian)

Mewakili jadwal _periodic review_ restoran.

| Attribute           | Tipe Data | Penjelasan                                              | Fungsi                                                         |
| :------------------ | :-------- | :------------------------------------------------------ | :------------------------------------------------------------- |
| `scheduleId`        | `String`  | ID unik jadwal (format `PSCYYYYMMDDNNNNN`).             | Identitas jadwal.                                              |
| `hariPembelian`     | `String`  | Hari pembelian: `MINGGU`, `RABU`, atau `JUMAT`.         | Menentukan kapan evaluasi dan rekomendasi pembelian dilakukan. |
| `panjangSiklusHari` | `int`     | Panjang siklus `R(k)`: Minggu = 3, Rabu = 2, Jumat = 2. | Menentukan total kebutuhan selama satu siklus.                 |
| `aktif`             | `boolean` | Menandakan jadwal digunakan.                            | Mengaktifkan atau menonaktifkan jadwal.                        |

**Fungsi entitas:** Menentukan periode tinjau dan siklus kebutuhan `μ(i,k)`. Jadwal ini mengikuti ketentuan pada PDF. **Relasi:** `PurchaseSchedule` 1:N `PurchaseRecommendation`.

---

### 12. PurchaseRecommendation (RekomendasiPembelian)

Menyimpan hasil perhitungan jumlah bahan yang disarankan untuk dibeli.

| Attribute          | Tipe Data    | Penjelasan                                                                                | Fungsi                                                                    |
| :----------------- | :----------- | :---------------------------------------------------------------------------------------- | :------------------------------------------------------------------------ |
| `recommendationId` | `String`     | ID unik rekomendasi (format `PRCYYYYMMDDNNNNN`).                                          | Identitas hasil rekomendasi.                                              |
| `ingredientId`     | `String`     | Bahan baku yang direkomendasikan (FK).                                                    | Menentukan bahan yang harus dibeli.                                       |
| `scheduleId`       | `String`     | Jadwal pembelian yang menjadi dasar evaluasi (FK).                                        | Menentukan siklus `R(k)` yang dipakai.                                    |
| `tanggalEvaluasi`  | `LocalDate`  | Tanggal sistem melakukan evaluasi.                                                        | Menentukan siklus pembelian yang sedang dihitung.                         |
| `kebutuhanSiklus`  | `BigDecimal` | Total kebutuhan prakiraan selama satu siklus, `μ(i,k)`.                                   | Menentukan kebutuhan rata-rata selama periode perlindungan.               |
| `safetyStock`      | `BigDecimal` | Stok pengaman `SS(i,k)`.                                                                  | Memberi cadangan untuk ketidakpastian permintaan.                         |
| `targetStock`      | `BigDecimal` | Target stok `S*(i,k) = kebutuhan siklus + safety stock`. _(Sebelumnya `targetStok`.)_     | Menetapkan jumlah stok yang diharapkan setelah pembelian.                 |
| `stokLayakPakai`   | `BigDecimal` | Stok yang diperkirakan masih dapat digunakan (`SU(i)`).                                   | Menghindari pembelian untuk stok yang akan kedaluwarsa sebelum digunakan. |
| `jumlahDisarankan` | `BigDecimal` | Jumlah pembelian `Q(i,k)`, setelah batas umur simpan dan pembulatan kemasan bila berlaku. | Menampilkan jumlah yang sebaiknya dibeli.                                 |

**Fungsi entitas:** Menyimpan hasil akhir perhitungan: kebutuhan siklus, _safety stock_, target stok, stok layak pakai, dan jumlah pembelian. **Relasi:** `Ingredient` 1:N `PurchaseRecommendation`; `PurchaseSchedule` 1:N `PurchaseRecommendation`.

---

### 13. WasteRecord (CatatanFoodWaste)

Mencatat bahan baku yang terbuang.

| Attribute        | Tipe Data    | Penjelasan                                               | Fungsi                                      |
| :--------------- | :----------- | :------------------------------------------------------- | :------------------------------------------ |
| `wasteId`        | `String`     | ID unik catatan _waste_ (format `WSTYYYYMMDDNNNNN`).     | Identitas kejadian _waste_.                 |
| `ingredientId`   | `String`     | Bahan baku yang terbuang (FK).                           | Menentukan bahan yang mengalami _waste_.    |
| `tanggal`        | `LocalDate`  | Tanggal bahan dicatat terbuang.                          | Mengelompokkan _waste_ berdasarkan periode. |
| `jumlahTerbuang` | `BigDecimal` | Jumlah bahan yang dibuang.                               | Menghitung _waste rate_ dan total _waste_.  |
| `alasan`         | `String`     | Alasan, misalnya kedaluwarsa, rusak, atau sisa produksi. | Menganalisis penyebab pemborosan.           |

**Fungsi entitas:** Menyediakan data laporan _food waste_, _waste rate_, dan evaluasi hasil rekomendasi pembelian. Atribut `biayaWaste` tidak lagi disimpan; nilai kerugian dihitung saat pelaporan dari `jumlahTerbuang` × `hargaSatuan` pada `PurchaseDetail` bahan terkait bila harga tersedia. **Relasi:** `Ingredient` 1:N `WasteRecord`.

---

## ERD

- **Tautan Miro Board:** https://miro.com/app/board/uXjVEKNTgrs=/?share\_link\_id=762278204835

### Ringkasan Relasi pada Diagram ERD

Diagram ERD terbaru memuat 13 entitas (`Order`, `OrderDetail`, `Menu`, `MenuPrediction`, `RecipeDetail`, `Ingredient`, `WasteRecord`, `InventoryBatch`, `PurchaseRecommendation`, `PurchaseSchedule`, `PurchaseDetail`, `Purchase`, dan `Supplier`) dengan 12 relasi berikut. Penjelasan lengkap tersedia pada Lampiran B.

| Entitas A          | Kardinalitas |   Relasi   | Kardinalitas | Entitas B                |
| :----------------- | :----------: | :--------: | :----------: | :----------------------- |
| `Order`            |     `1`      |  Memiliki  |     `N`      | `OrderDetail`            |
| `Menu`             |     `1`      |   Dapat    |     `N`      | `OrderDetail`            |
| `Menu`             |     `1`      |  Memiliki  |     `N`      | `MenuPrediction`         |
| `Menu`             |     `1`      |  Memiliki  |     `N`      | `RecipeDetail`           |
| `Ingredient`       |     `1`      |  Memiliki  |     `N`      | `RecipeDetail`           |
| `Ingredient`       |     `1`      |  Memiliki  |     `N`      | `WasteRecord`            |
| `Ingredient`       |     `1`      |  Terdapat  |     `N`      | `InventoryBatch`         |
| `Ingredient`       |     `1`      |  Memiliki  |     `N`      | `PurchaseRecommendation` |
| `PurchaseSchedule` |     `1`      |  Memiliki  |     `N`      | `PurchaseRecommendation` |
| `Ingredient`       |     `1`      |   Dibeli   |     `N`      | `PurchaseDetail`         |
| `Purchase`         |     `1`      |   Dibeli   |     `N`      | `PurchaseDetail`         |
| `Supplier`         |     `1`      | Distribusi |     `N`      | `Purchase`               |

---

# LAMPIRAN A: DOKUMENTASI STRUKTUR DATABASE

## A.0 Ketentuan Umum

- **DBMS:** MySQL. Constraint `CHECK` hanya ditegakkan (_enforced_) mulai MySQL 8.0.16; gunakan versi tersebut atau yang lebih baru. Seluruh tabel menggunakan mesin penyimpanan InnoDB agar Foreign Key berfungsi.
- **Urutan tabel** mengikuti ERD.md: `Order`, `OrderDetail`, `Menu`, `MenuPrediction`, `RecipeDetail`, `Ingredient`, `WasteRecord`, `InventoryBatch`, `PurchaseRecommendation`, `PurchaseSchedule`, `PurchaseDetail`, `Purchase`, `Supplier`.
- **Primary Key (ID):** `VARCHAR(16)` untuk format standar `XXXYYYYMMDDNNNNN` dan `VARCHAR(6)` untuk format khusus `XXXNNN` (lihat Lampiran C).
- **Kuantitas** menggunakan `DECIMAL(12,4)` (dan `DECIMAL(14,4)` untuk agregat siklus pembelian). **Nilai uang** menggunakan `DECIMAL(12,2)` (`DECIMAL(14,2)` untuk total transaksi). Tipe `FLOAT`/`DOUBLE` tidak dipakai agar tidak terjadi kesalahan pembulatan biner.
- **Foreign Key** dinamai `fk_namatabelasal_namatabelrelasi` (tabel asal = tabel yang memuat kolom FK). Aturan referensial: `ON UPDATE RESTRICT` dan `ON DELETE RESTRICT`, agar data transaksi historis tidak terhapus bersama data induknya.
- **Kolom FK turunan:** ERD.md hanya mencantumkan Primary Key dan atribut non-key. Kolom FK pada tabel di bawah ditandai _FK turunan_ karena diturunkan dari relasi pada ERD.md, bukan atribut baru yang mengubah rancangan ERD.
- **Penamaan constraint lain:** `uq_` untuk UNIQUE dan `chk_` untuk CHECK.
- **Catatan nama tabel:** `Order` merupakan _reserved word_ pada MySQL sehingga wajib ditulis dengan _backtick_ (`` `Order` ``) pada seluruh query dan DDL. Nama tabel tidak diubah karena mengikuti ERD.md.

---

## A.1 Tabel `Order`

**Deskripsi:** Menyimpan header transaksi pesanan pelanggan beserta waktu dan statusnya. Menjadi sumber riwayat permintaan harian yang diagregasi bersama `OrderDetail`. **Format ID:** standar (`ORD`).

| Nama Atribut    | Tipe Data     | Constraint                                                                      | Keterangan                                                      |
| :-------------- | :------------ | :------------------------------------------------------------------------------ | :-------------------------------------------------------------- |
| `orderId`       | `VARCHAR(16)` | PRIMARY KEY, NOT NULL                                                           | ID unik pesanan. Format `ORDYYYYMMDDNNNNN`.                     |
| `tanggalWaktu`  | `DATETIME`    | NOT NULL                                                                        | Tanggal dan waktu pesanan dibuat; dasar pengelompokan per hari. |
| `statusPesanan` | `VARCHAR(10)` | NOT NULL, CHECK `chk_order_statuspesanan` (`IN ('SELESAI','BATAL','DIPROSES')`) | Status pesanan; menentukan pesanan yang relevan untuk dihitung. |

## A.2 Tabel `OrderDetail`

**Deskripsi:** Menyimpan rincian menu dan jumlah porsi pada setiap `Order`. Sumber utama jumlah porsi per menu per hari; juga menjadi penghubung relasi M:N antara `Order` dan `Menu`. **Format ID:** standar (`ODT`).

| Nama Atribut    | Tipe Data     | Constraint                                                     | Keterangan                                         |
| :-------------- | :------------ | :------------------------------------------------------------- | :------------------------------------------------- |
| `orderDetailId` | `VARCHAR(16)` | PRIMARY KEY, NOT NULL                                          | ID unik detail pesanan. Format `ODTYYYYMMDDNNNNN`. |
| `orderId`       | `VARCHAR(16)` | FOREIGN KEY `fk_orderdetail_order` → `Order.orderId`, NOT NULL | _FK turunan._ Pesanan induk.                       |
| `menuId`        | `VARCHAR(16)` | FOREIGN KEY `fk_orderdetail_menu` → `Menu.menuId`, NOT NULL    | _FK turunan._ Menu yang dipesan.                   |
| `jumlahPorsi`   | `INT`         | NOT NULL, CHECK `chk_orderdetail_jumlahporsi` (`> 0`)          | Jumlah porsi menu yang dipesan.                    |

## A.3 Tabel `Menu`

**Deskripsi:** Katalog makanan/minuman yang dijual restoran; dasar pencatatan pesanan, prediksi permintaan, dan resep. **Format ID:** standar (`MNU`).

| Nama Atribut  | Tipe Data                | Constraint                                    | Keterangan                                                             |
| :------------ | :----------------------- | :-------------------------------------------- | :--------------------------------------------------------------------- |
| `menuId`      | `VARCHAR(16)`            | PRIMARY KEY, NOT NULL                         | ID unik menu. Format `MNUYYYYMMDDNNNNN`.                               |
| `namaMenu`    | `VARCHAR(100)`           | NOT NULL, UNIQUE `uq_menu_namamenu`           | Nama menu; UNIQUE mencegah entri ganda pada katalog.                   |
| `hargaJual`   | `DECIMAL(12,2)`          | NOT NULL, CHECK `chk_menu_hargajual` (`>= 0`) | Harga jual per porsi.                                                  |
| `statusAktif` | `BOOLEAN` (`TINYINT(1)`) | NOT NULL, DEFAULT `TRUE`                      | Penanda menu masih dijual; menu nonaktif tidak masuk prediksi pesanan. |

## A.4 Tabel `MenuPrediction`

**Deskripsi:** Menyimpan hasil prediksi permintaan porsi per menu per tanggal (level _exponential smoothing_, indeks hari, dan prediksi porsi). Histori prediksi disimpan; satu menu hanya memiliki satu prediksi untuk satu tanggal. **Format ID:** standar (`MPR`).

| Nama Atribut      | Tipe Data       | Constraint                                                     | Keterangan                                                |
| :---------------- | :-------------- | :------------------------------------------------------------- | :-------------------------------------------------------- |
| `predictionId`    | `VARCHAR(16)`   | PRIMARY KEY, NOT NULL                                          | ID unik hasil prediksi. Format `MPRYYYYMMDDNNNNN`.        |
| `menuId`          | `VARCHAR(16)`   | FOREIGN KEY `fk_menuprediction_menu` → `Menu.menuId`, NOT NULL | _FK turunan._ Menu yang diprediksi.                       |
| `tanggalPrediksi` | `DATE`          | NOT NULL                                                       | Tanggal yang diprediksi.                                  |
| `levelPermintaan` | `DECIMAL(12,4)` | NOT NULL, CHECK `chk_menuprediction_level` (`>= 0`)            | Level permintaan terhaluskan.                             |
| `indeksHari`      | `DECIMAL(8,4)`  | NOT NULL, CHECK `chk_menuprediction_indeks` (`> 0`)            | Indeks pola mingguan untuk hari target.                   |
| `prediksiPorsi`   | `DECIMAL(12,2)` | NOT NULL, CHECK `chk_menuprediction_porsi` (`>= 0`)            | Prediksi jumlah porsi; dasar konversi ke kebutuhan bahan. |

Constraint tingkat tabel: UNIQUE `uq_menuprediction_menu_tanggal` (`menuId`, `tanggalPrediksi`).

## A.5 Tabel `RecipeDetail`

**Deskripsi:** Komposisi (_Bill of Materials_) bahan baku per porsi untuk setiap menu; menjadi penghubung relasi M:N antara `Menu` dan `Ingredient`. **Format ID:** khusus (`RCD`).

| Nama Atribut     | Tipe Data       | Constraint                                                                     | Keterangan                                                                                       |
| :--------------- | :-------------- | :----------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------- |
| `recipeDetailId` | `VARCHAR(6)`    | PRIMARY KEY, NOT NULL                                                          | ID unik detail resep. Format `RCDNNN`. _(Penulisan pada ERD.md: `recipdeDetailId`; diperbaiki.)_ |
| `menuId`         | `VARCHAR(16)`   | FOREIGN KEY `fk_recipedetail_menu` → `Menu.menuId`, NOT NULL                   | _FK turunan._ Menu pemilik resep.                                                                |
| `ingredientId`   | `VARCHAR(6)`    | FOREIGN KEY `fk_recipedetail_ingredient` → `Ingredient.ingredientId`, NOT NULL | _FK turunan._ Bahan yang digunakan.                                                              |
| `jumlahPerPorsi` | `DECIMAL(12,4)` | NOT NULL, CHECK `chk_recipedetail_jumlah` (`> 0`)                              | Takaran bahan untuk satu porsi menu.                                                             |

Constraint tingkat tabel: UNIQUE `uq_recipedetail_menu_ingredient` (`menuId`, `ingredientId`) agar satu bahan hanya muncul satu kali pada resep satu menu.

## A.6 Tabel `Ingredient`

**Deskripsi:** Master data bahan baku: satuan, umur simpan, faktor susut pengolahan, dan ukuran kemasan. **Format ID:** khusus (`ING`).

| Nama Atribut     | Tipe Data       | Constraint                                                         | Keterangan                                                            |
| :--------------- | :-------------- | :----------------------------------------------------------------- | :-------------------------------------------------------------------- |
| `ingredientId`   | `VARCHAR(6)`    | PRIMARY KEY, NOT NULL                                              | ID unik bahan. Format `INGNNN`.                                       |
| `namaBahan`      | `VARCHAR(100)`  | NOT NULL, UNIQUE `uq_ingredient_namabahan`                         | Nama bahan; UNIQUE mencegah master bahan ganda.                       |
| `satuan`         | `VARCHAR(20)`   | NOT NULL                                                           | Satuan dasar (kg, gram, liter, butir, dll.).                          |
| `umurSimpanHari` | `INT`           | NOT NULL, CHECK `chk_ingredient_umursimpan` (`> 0`)                | Umur simpan bahan dalam hari.                                         |
| `faktorSusut`    | `DECIMAL(5,4)`  | NOT NULL, DEFAULT `0`, CHECK `chk_ingredient_faktorsusut` (`>= 0`) | Faktor susut pengolahan; `0` bila resep sudah memperhitungkan susut.  |
| `ukuranKemasan`  | `DECIMAL(12,4)` | NULL, CHECK `chk_ingredient_kemasan` (`> 0`)                       | Isi per kemasan (opsional); NULL berarti tidak dibulatkan ke kemasan. |

## A.7 Tabel `WasteRecord`

**Deskripsi:** Mencatat bahan baku yang terbuang beserta tanggal, jumlah, dan alasannya; sumber laporan _food waste_ dan _waste rate_. **Format ID:** standar (`WST`).

| Nama Atribut     | Tipe Data       | Constraint                                                                    | Keterangan                                                 |
| :--------------- | :-------------- | :---------------------------------------------------------------------------- | :--------------------------------------------------------- |
| `wasteId`        | `VARCHAR(16)`   | PRIMARY KEY, NOT NULL                                                         | ID unik catatan _waste_. Format `WSTYYYYMMDDNNNNN`.        |
| `ingredientId`   | `VARCHAR(6)`    | FOREIGN KEY `fk_wasterecord_ingredient` → `Ingredient.ingredientId`, NOT NULL | _FK turunan._ Bahan yang terbuang.                         |
| `tanggal`        | `DATE`          | NOT NULL                                                                      | Tanggal bahan dicatat terbuang.                            |
| `jumlahTerbuang` | `DECIMAL(12,4)` | NOT NULL, CHECK `chk_wasterecord_jumlah` (`> 0`)                              | Jumlah bahan yang dibuang (dalam `Ingredient.satuan`).     |
| `alasan`         | `VARCHAR(100)`  | NOT NULL                                                                      | Alasan terbuang (kedaluwarsa, rusak, sisa produksi, dll.). |

## A.8 Tabel `InventoryBatch`

**Deskripsi:** Stok bahan baku per batch masuk beserta tanggal kedaluwarsanya; dasar perhitungan stok layak pakai dengan prinsip FEFO. **Format ID:** standar (`IBT`).

| Nama Atribut         | Tipe Data       | Constraint                                                                       | Keterangan                                                                                   |
| :------------------- | :-------------- | :------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------- |
| `batchId`            | `VARCHAR(16)`   | PRIMARY KEY, NOT NULL                                                            | ID unik batch. Format `IBTYYYYMMDDNNNNN`. _(Penulisan pada ERD.md: `batchtId`; diperbaiki.)_ |
| `ingredientId`       | `VARCHAR(6)`    | FOREIGN KEY `fk_inventorybatch_ingredient` → `Ingredient.ingredientId`, NOT NULL | _FK turunan._ Bahan pada batch.                                                              |
| `jumlahStok`         | `DECIMAL(12,4)` | NOT NULL, CHECK `chk_inventorybatch_stok` (`>= 0`)                               | Jumlah stok tersedia pada batch.                                                             |
| `tanggalKedaluwarsa` | `DATE`          | NOT NULL                                                                         | Tanggal kedaluwarsa batch.                                                                   |
| `tanggalMasuk`       | `DATE`          | NOT NULL                                                                         | Tanggal batch diterima/dicatat.                                                              |

Constraint tingkat tabel: CHECK `chk_inventorybatch_tanggal` (`tanggalKedaluwarsa >= tanggalMasuk`).

## A.9 Tabel `PurchaseRecommendation`

**Deskripsi:** Menyimpan hasil kalkulasi rekomendasi pembelian per bahan pada satu evaluasi: kebutuhan siklus, _safety stock_, target stok, stok layak pakai, dan jumlah yang disarankan. **Format ID:** standar (`PRC`).

| Nama Atribut       | Tipe Data       | Constraint                                                                                         | Keterangan                                                                         |
| :----------------- | :-------------- | :------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------- |
| `recommendationId` | `VARCHAR(16)`   | PRIMARY KEY, NOT NULL                                                                              | ID unik rekomendasi. Format `PRCYYYYMMDDNNNNN`.                                    |
| `ingredientId`     | `VARCHAR(6)`    | FOREIGN KEY `fk_purchaserecommendation_ingredient` → `Ingredient.ingredientId`, NOT NULL           | _FK turunan._ Bahan yang direkomendasikan.                                         |
| `scheduleId`       | `VARCHAR(16)`   | FOREIGN KEY `fk_purchaserecommendation_purchaseschedule` → `PurchaseSchedule.scheduleId`, NOT NULL | _FK turunan._ Jadwal pembelian yang menjadi dasar evaluasi.                        |
| `tanggalEvaluasi`  | `DATE`          | NOT NULL                                                                                           | Tanggal sistem melakukan evaluasi.                                                 |
| `kebutuhanSiklus`  | `DECIMAL(14,4)` | NOT NULL, CHECK `chk_purchaserecommendation_kebutuhan` (`>= 0`)                                    | Total kebutuhan prakiraan selama satu siklus.                                      |
| `safetyStock`      | `DECIMAL(14,4)` | NOT NULL, CHECK `chk_purchaserecommendation_safety` (`>= 0`)                                       | Stok pengaman.                                                                     |
| `targetStock`      | `DECIMAL(14,4)` | NOT NULL, CHECK `chk_purchaserecommendation_target` (`>= 0`)                                       | Target stok = kebutuhan siklus + _safety stock_.                                   |
| `stokLayakPakai`   | `DECIMAL(14,4)` | NOT NULL, CHECK `chk_purchaserecommendation_layak` (`>= 0`)                                        | Stok yang diperkirakan masih dapat digunakan.                                      |
| `jumlahDisarankan` | `DECIMAL(14,4)` | NOT NULL, CHECK `chk_purchaserecommendation_jumlah` (`>= 0`)                                       | Jumlah pembelian yang disarankan setelah batas umur simpan dan pembulatan kemasan. |

## A.10 Tabel `PurchaseSchedule`

**Deskripsi:** Konfigurasi jadwal _periodic review_ dan panjang siklus pembelian (Minggu = 3 hari, Rabu = 2 hari, Jumat = 2 hari). **Format ID:** standar (`PSC`).

| Nama Atribut        | Tipe Data                | Constraint                                                                                                      | Keterangan                                                        |
| :------------------ | :----------------------- | :-------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------- |
| `scheduleId`        | `VARCHAR(16)`            | PRIMARY KEY, NOT NULL                                                                                           | ID unik jadwal. Format `PSCYYYYMMDDNNNNN`.                        |
| `hariPembelian`     | `VARCHAR(6)`             | NOT NULL, UNIQUE `uq_purchaseschedule_hari`, CHECK `chk_purchaseschedule_hari` (`IN ('MINGGU','RABU','JUMAT')`) | Hari pembelian; UNIQUE mencegah jadwal ganda pada hari yang sama. |
| `panjangSiklusHari` | `INT`                    | NOT NULL, CHECK `chk_purchaseschedule_siklus` (`> 0`)                                                           | Panjang siklus dalam hari.                                        |
| `aktif`             | `BOOLEAN` (`TINYINT(1)`) | NOT NULL, DEFAULT `TRUE`                                                                                        | Penanda jadwal digunakan.                                         |

## A.11 Tabel `PurchaseDetail`

**Deskripsi:** Rincian bahan baku, jumlah, dan harga satuan pada setiap `Purchase`; menjadi penghubung relasi M:N antara `Purchase` dan `Ingredient`. **Format ID:** standar (`PDT`).

| Nama Atribut       | Tipe Data       | Constraint                                                                       | Keterangan                                                         |
| :----------------- | :-------------- | :------------------------------------------------------------------------------- | :----------------------------------------------------------------- |
| `purchaseDetailId` | `VARCHAR(16)`   | PRIMARY KEY, NOT NULL                                                            | ID unik detail pembelian. Format `PDTYYYYMMDDNNNNN`.               |
| `purchaseId`       | `VARCHAR(16)`   | FOREIGN KEY `fk_purchasedetail_purchase` → `Purchase.purchaseId`, NOT NULL       | _FK turunan._ Transaksi pembelian induk.                           |
| `ingredientId`     | `VARCHAR(6)`    | FOREIGN KEY `fk_purchasedetail_ingredient` → `Ingredient.ingredientId`, NOT NULL | _FK turunan._ Bahan yang dibeli.                                   |
| `jumlah`           | `DECIMAL(12,4)` | NOT NULL, CHECK `chk_purchasedetail_jumlah` (`> 0`)                              | Jumlah bahan yang dibeli.                                          |
| `hargaSatuan`      | `DECIMAL(12,2)` | NULL, CHECK `chk_purchasedetail_harga` (`>= 0`)                                  | Harga per satuan bahan; opsional (NULL bila harga tidak tersedia). |

## A.12 Tabel `Purchase`

**Deskripsi:** Header transaksi pembelian bahan baku ke supplier (tanggal dan total harga). **Format ID:** standar (`PUR`).

| Nama Atribut       | Tipe Data       | Constraint                                                           | Keterangan                                                         |
| :----------------- | :-------------- | :------------------------------------------------------------------- | :----------------------------------------------------------------- |
| `purchaseId`       | `VARCHAR(16)`   | PRIMARY KEY, NOT NULL                                                | ID unik pembelian. Format `PURYYYYMMDDNNNNN`.                      |
| `supplierId`       | `VARCHAR(6)`    | FOREIGN KEY `fk_purchase_supplier` → `Supplier.supplierId`, NOT NULL | _FK turunan._ Supplier yang memasok.                               |
| `tanggalPembelian` | `DATE`          | NOT NULL                                                             | Tanggal pembelian dilakukan.                                       |
| `hargaTotal`       | `DECIMAL(14,2)` | NULL, CHECK `chk_purchase_hargatotal` (`>= 0`)                       | Total harga transaksi; NULL bila harga satuan item belum tersedia. |

## A.13 Tabel `Supplier`

**Deskripsi:** Master data pemasok bahan baku dan lama pengiriman yang memengaruhi _safety stock_ serta waktu pemesanan. **Format ID:** khusus (`SUP`).

| Nama Atribut     | Tipe Data      | Constraint                                             | Keterangan                               |
| :--------------- | :------------- | :----------------------------------------------------- | :--------------------------------------- |
| `supplierId`     | `VARCHAR(6)`   | PRIMARY KEY, NOT NULL                                  | ID unik supplier. Format `SUPNNN`.       |
| `namaSupplier`   | `VARCHAR(100)` | NOT NULL                                               | Nama pemasok.                            |
| `lamaPengiriman` | `INT`          | NOT NULL, CHECK `chk_supplier_lamapengiriman` (`>= 0`) | Lama pengiriman dalam hari.              |
| `kontak`         | `VARCHAR(100)` | NULL                                                   | Nomor telepon/email supplier (opsional). |

---

# LAMPIRAN B: DOKUMENTASI RELASI DAN KARDINALITAS

## B.1 Daftar Relasi

Notasi `1:N` dibaca dari tabel pertama ke tabel kedua: satu baris tabel pertama dapat berhubungan dengan banyak baris tabel kedua, sedangkan satu baris tabel kedua berhubungan dengan satu baris tabel pertama. Kolom FK berada di tabel kedua (sisi N).

| No  | Tabel Pertama      | Tabel Kedua              | Kardinalitas | Penjelasan                                                                                                                                                                                                                                                                                               |
| :-: | :----------------- | :----------------------- | :----------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|  1  | `Order`            | `OrderDetail`            |     1:N      | Satu pesanan memiliki banyak detail pesanan. Satu detail pesanan menjadi bagian dari satu pesanan (FK `OrderDetail.orderId`).                                                                                                                                                                            |
|  2  | `Menu`             | `OrderDetail`            |     1:N      | Satu menu dapat muncul pada banyak detail pesanan. Satu detail pesanan merujuk satu menu (FK `OrderDetail.menuId`).                                                                                                                                                                                      |
|  3  | `Menu`             | `MenuPrediction`         |     1:N      | Satu menu memiliki banyak prediksi (satu per tanggal). Satu prediksi milik satu menu (FK `MenuPrediction.menuId`; UNIQUE `menuId` + `tanggalPrediksi`). _ERD.md menuliskan 1:1; diubah menjadi 1:N atas persetujuan pengguna agar histori prediksi tersimpan._                                           |
|  4  | `Menu`             | `RecipeDetail`           |     1:N      | Satu menu memiliki banyak rincian resep (satu baris per bahan). Satu rincian resep milik satu menu (FK `RecipeDetail.menuId`).                                                                                                                                                                           |
|  5  | `Ingredient`       | `RecipeDetail`           |     1:N      | Satu bahan baku dapat dipakai pada banyak rincian resep. Satu rincian resep merujuk satu bahan (FK `RecipeDetail.ingredientId`). _ERD.md menuliskan arah `RecipeDetail` 1:N `Ingredient`; dibalik atas persetujuan pengguna karena bertentangan dengan fungsi `RecipeDetail` sebagai Bill of Materials._ |
|  6  | `Ingredient`       | `WasteRecord`            |     1:N      | Satu bahan baku dapat memiliki banyak catatan _waste_. Satu catatan _waste_ untuk satu bahan (FK `WasteRecord.ingredientId`).                                                                                                                                                                            |
|  7  | `Ingredient`       | `InventoryBatch`         |     1:N      | Satu bahan baku dapat tersimpan dalam banyak batch. Satu batch berisi satu bahan (FK `InventoryBatch.ingredientId`).                                                                                                                                                                                     |
|  8  | `Ingredient`       | `PurchaseRecommendation` |     1:N      | Satu bahan baku dapat memiliki banyak rekomendasi pembelian. Satu rekomendasi untuk satu bahan (FK `PurchaseRecommendation.ingredientId`).                                                                                                                                                               |
|  9  | `PurchaseSchedule` | `PurchaseRecommendation` |     1:N      | Satu jadwal pembelian dapat menghasilkan banyak rekomendasi. Satu rekomendasi bersumber dari satu jadwal (FK `PurchaseRecommendation.scheduleId`).                                                                                                                                                       |
| 10  | `Ingredient`       | `PurchaseDetail`         |     1:N      | Satu bahan baku dapat dibeli pada banyak rincian pembelian. Satu rincian pembelian untuk satu bahan (FK `PurchaseDetail.ingredientId`).                                                                                                                                                                  |
| 11  | `Purchase`         | `PurchaseDetail`         |     1:N      | Satu transaksi pembelian terdiri dari banyak rincian item. Satu rincian item milik satu transaksi (FK `PurchaseDetail.purchaseId`).                                                                                                                                                                      |
| 12  | `Supplier`         | `Purchase`               |     1:N      | Satu supplier dapat melayani banyak transaksi pembelian. Satu transaksi pembelian ke satu supplier (FK `Purchase.supplierId`).                                                                                                                                                                           |

Seluruh 12 relasi pada ERD.md telah tercantum.

## B.2 Daftar Foreign Key Constraint

Pola penamaan: `fk_namatabelasal_namatabelrelasi`. Seluruh FK: `NOT NULL`, `ON UPDATE RESTRICT`, `ON DELETE RESTRICT`.

| No  | Nama Constraint                              | Kolom FK (tabel asal)                 | Merujuk ke (tabel relasi)     | Tipe Data     |
| :-: | :------------------------------------------- | :------------------------------------ | :---------------------------- | :------------ |
|  1  | `fk_orderdetail_order`                       | `OrderDetail.orderId`                 | `Order.orderId`               | `VARCHAR(16)` |
|  2  | `fk_orderdetail_menu`                        | `OrderDetail.menuId`                  | `Menu.menuId`                 | `VARCHAR(16)` |
|  3  | `fk_menuprediction_menu`                     | `MenuPrediction.menuId`               | `Menu.menuId`                 | `VARCHAR(16)` |
|  4  | `fk_recipedetail_menu`                       | `RecipeDetail.menuId`                 | `Menu.menuId`                 | `VARCHAR(16)` |
|  5  | `fk_recipedetail_ingredient`                 | `RecipeDetail.ingredientId`           | `Ingredient.ingredientId`     | `VARCHAR(6)`  |
|  6  | `fk_wasterecord_ingredient`                  | `WasteRecord.ingredientId`            | `Ingredient.ingredientId`     | `VARCHAR(6)`  |
|  7  | `fk_inventorybatch_ingredient`               | `InventoryBatch.ingredientId`         | `Ingredient.ingredientId`     | `VARCHAR(6)`  |
|  8  | `fk_purchaserecommendation_ingredient`       | `PurchaseRecommendation.ingredientId` | `Ingredient.ingredientId`     | `VARCHAR(6)`  |
|  9  | `fk_purchaserecommendation_purchaseschedule` | `PurchaseRecommendation.scheduleId`   | `PurchaseSchedule.scheduleId` | `VARCHAR(16)` |
| 10  | `fk_purchasedetail_ingredient`               | `PurchaseDetail.ingredientId`         | `Ingredient.ingredientId`     | `VARCHAR(6)`  |
| 11  | `fk_purchasedetail_purchase`                 | `PurchaseDetail.purchaseId`           | `Purchase.purchaseId`         | `VARCHAR(16)` |
| 12  | `fk_purchase_supplier`                       | `Purchase.supplierId`                 | `Supplier.supplierId`         | `VARCHAR(6)`  |

## B.3 Junction Table (Penghubung Relasi Many-to-Many)

ERD.md tidak memuat relasi M:N secara langsung. Namun, beberapa tabel berfungsi sebagai penghubung dua entitas yang secara bisnis berhubungan M:N:

| Junction Table           | Entitas yang Dihubungkan            | Cara Menghubungkan                                                                                                                                                  |
| :----------------------- | :---------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `RecipeDetail`           | `Menu` dan `Ingredient`             | Satu menu memakai banyak bahan dan satu bahan dipakai banyak menu. Setiap baris `RecipeDetail` memuat satu pasangan menu–bahan beserta `jumlahPerPorsi`.            |
| `OrderDetail`            | `Order` dan `Menu`                  | Satu pesanan berisi banyak menu dan satu menu dipesan di banyak pesanan. Setiap baris memuat satu pasangan pesanan–menu beserta `jumlahPorsi`.                      |
| `PurchaseDetail`         | `Purchase` dan `Ingredient`         | Satu pembelian berisi banyak bahan dan satu bahan dibeli di banyak pembelian. Setiap baris memuat satu pasangan pembelian–bahan beserta `jumlah` dan `hargaSatuan`. |
| `PurchaseRecommendation` | `Ingredient` dan `PurchaseSchedule` | Satu bahan dievaluasi pada banyak jadwal dan satu jadwal mengevaluasi banyak bahan. Setiap baris memuat satu pasangan bahan–jadwal beserta hasil kalkulasinya.      |

## B.4 Partisipasi Minimum dan Maksimum

ERD.md tidak merepresentasikan partisipasi minimum/maksimum (total/parsial), sehingga ketentuan tersebut **tidak ditentukan** pada dokumen ini. Partisipasi maksimum sisi 1 dan sisi N mengikuti kardinalitas pada B.1. Pemberian `NOT NULL` pada kolom FK merupakan keputusan implementasi (setiap baris anak harus memiliki induk), bukan penetapan bahwa tabel induk wajib memiliki baris anak.

---

# LAMPIRAN C: STANDAR PENOMORAN ID

## C.1 Format ID Standar

Berlaku untuk 10 tabel (seluruh tabel selain `RecipeDetail`, `Ingredient`, dan `Supplier`). Format: `XXXYYYYMMDDNNNNN` (panjang 16 karakter).

| Komponen | Panjang | Penjelasan                            | Contoh  |
| :------- | :-----: | :------------------------------------ | :------ |
| `XXX`    |    3    | Prefix 3 huruf berdasarkan nama tabel | `ORD`   |
| `YYYY`   |    4    | Tahun pembuatan ID                    | `2026`  |
| `MM`     |    2    | Bulan pembuatan ID                    | `12`    |
| `DD`     |    2    | Tanggal pembuatan ID                  | `01`    |
| `NNNNN`  |    5    | Nomor urut, dimulai `00001`           | `00001` |

Contoh: `ORD2026120100001`, `ORD2026120100002`, `PUR2026120100001`, `ORD2026120200001`. Nomor urut di-reset setiap hari dan dihitung terpisah untuk setiap tabel (tidak dibagikan secara global antartabel).

## C.2 Format ID Khusus

Berlaku hanya untuk `RecipeDetail`, `Ingredient`, dan `Supplier`. Format: `XXXNNN` (panjang 6 karakter).

| Komponen | Panjang | Penjelasan                                                                | Contoh |
| :------- | :-----: | :------------------------------------------------------------------------ | :----- |
| `XXX`    |    3    | Prefix 3 huruf berdasarkan nama tabel                                     | `ING`  |
| `NNN`    |    3    | Nomor urut, dimulai `001`, bertambah berurutan, **tidak** di-reset harian | `001`  |

Contoh: `ING001`, `ING002`, `ING003`.

## C.3 Daftar Prefix

Prefix telah disetujui pengguna untuk menghindari benturan (mis. `PUR` untuk `Purchase`, `PDT` untuk `PurchaseDetail`, `PSC` untuk `PurchaseSchedule`, `PRC` untuk `PurchaseRecommendation`).

| No  | Nama Tabel               | Prefix | Format ID          | Panjang ID | Contoh             |
| :-: | :----------------------- | :----: | :----------------- | :--------: | :----------------- |
|  1  | `Order`                  | `ORD`  | `XXXYYYYMMDDNNNNN` |     16     | `ORD2026120100001` |
|  2  | `OrderDetail`            | `ODT`  | `XXXYYYYMMDDNNNNN` |     16     | `ODT2026120100001` |
|  3  | `Menu`                   | `MNU`  | `XXXYYYYMMDDNNNNN` |     16     | `MNU2026120100001` |
|  4  | `MenuPrediction`         | `MPR`  | `XXXYYYYMMDDNNNNN` |     16     | `MPR2026120100001` |
|  5  | `RecipeDetail`           | `RCD`  | `XXXNNN`           |     6      | `RCD001`           |
|  6  | `Ingredient`             | `ING`  | `XXXNNN`           |     6      | `ING001`           |
|  7  | `WasteRecord`            | `WST`  | `XXXYYYYMMDDNNNNN` |     16     | `WST2026120100001` |
|  8  | `InventoryBatch`         | `IBT`  | `XXXYYYYMMDDNNNNN` |     16     | `IBT2026120100001` |
|  9  | `PurchaseRecommendation` | `PRC`  | `XXXYYYYMMDDNNNNN` |     16     | `PRC2026120100001` |
| 10  | `PurchaseSchedule`       | `PSC`  | `XXXYYYYMMDDNNNNN` |     16     | `PSC2026120100001` |
| 11  | `PurchaseDetail`         | `PDT`  | `XXXYYYYMMDDNNNNN` |     16     | `PDT2026120100001` |
| 12  | `Purchase`               | `PUR`  | `XXXYYYYMMDDNNNNN` |     16     | `PUR2026120100001` |
| 13  | `Supplier`               | `SUP`  | `XXXNNN`           |     6      | `SUP001`           |

Seluruh prefix unik dan terdiri dari tepat 3 huruf.

## C.4 Mekanisme Nomor Urut

- **Format standar:** satu counter untuk setiap kombinasi (prefix, tanggal). Counter dimulai dari `1` pada hari pertama ID diterbitkan dan kembali ke `1` pada tanggal berikutnya.
- **Format khusus:** satu counter per prefix tanpa tanggal; tidak pernah di-reset.
- Nomor yang telah diterbitkan tidak dipakai ulang, termasuk bila transaksi yang memakainya gagal atau dibatalkan. Celah (_gap_) pada urutan diperbolehkan karena yang diwajibkan adalah keunikan dan tidak ada pemakaian ulang, bukan urutan tanpa celah.
- Panjang kolom: `VARCHAR(16)` untuk format standar, `VARCHAR(6)` untuk format khusus. Seluruh ID bertipe string, bukan numerik.

## C.5 Rekomendasi Implementasi Teknis (MySQL)

**Status: rekomendasi. Memerlukan persetujuan pengguna karena menambah satu tabel infrastruktur di luar ERD.md.**

1. **Tabel counter** (mis. `id_counter`) dengan kolom `prefix` (`CHAR(3)`), `tanggalKey` (`CHAR(8)`, berisi `YYYYMMDD` untuk format standar dan `00000000` untuk format khusus), dan `lastNo` (`INT UNSIGNED`), dengan PRIMARY KEY (`prefix`, `tanggalKey`).
2. **Pengambilan nomor secara atomik** dalam satu statement, sehingga baris counter terkunci selama pembaruan dan dua transaksi bersamaan tidak memperoleh nomor yang sama:

```sql
INSERT INTO id_counter (prefix, tanggalKey, lastNo)
VALUES (?, ?, LAST_INSERT_ID(1))
ON DUPLICATE KEY UPDATE lastNo = LAST_INSERT_ID(lastNo + 1);
SELECT LAST_INSERT_ID();
```

3. **Transaksi terpisah (autocommit).** Pengambilan nomor dilakukan di luar transaksi bisnis agar nomor tetap terpakai walaupun transaksi bisnis di-_rollback_. Dengan begitu ID yang pernah diterbitkan tidak pernah diterbitkan lagi.
4. **Perakitan ID di aplikasi:** prefix + `YYYYMMDD` + nomor dengan _left padding_ nol (5 digit; 3 digit untuk format khusus). Tanggal yang dipakai adalah tanggal saat ID dibuat, dengan satu zona waktu yang konsisten.
5. **Jangan memakai `MAX(ID) + 1`**: rawan duplikasi pada transaksi bersamaan dan dapat memakai ulang nomor setelah baris dihapus.
6. **Karakter set kolom ID:** kolom PK dan FK yang saling merujuk harus memakai _character set_ dan _collation_ yang sama (mis. `ascii` dengan `ascii_bin`) agar Foreign Key valid dan pencarian ID bersifat _case-sensitive_.
7. **Validasi format (opsional):** CHECK dengan `REGEXP`, mis. `orderId REGEXP '^ORD[0-9]{13}$'` untuk format standar dan `ingredientId REGEXP '^ING[0-9]{3}$'` untuk format khusus.

## C.6 Batas Kapasitas

- Format standar: maksimal 99.999 ID per tabel per hari.
- Format khusus: maksimal 999 ID selama masa hidup tabel (`RCD001`–`RCD999`, `ING001`–`ING999`, `SUP001`–`SUP999`). Karena `RecipeDetail` berisi satu baris per pasangan menu–bahan, jumlah barisnya paling mungkin mendekati batas ini (lihat D.4 poin 1).

---

# LAMPIRAN D: LAPORAN VALIDASI

## D.1 Rekap Hasil

| Item                           | Jumlah |
| :----------------------------- | :----: |
| Tabel yang didokumentasikan    |   13   |
| Relasi yang didokumentasikan   |   12   |
| Foreign Key constraint         |   12   |
| Tabel dengan format ID standar |   10   |
| Tabel dengan format ID khusus  |   3    |

## D.2 Perbandingan Proposal Lama dengan ERD.md

| No  | Bagian                                 | Proposal Lama                                                               | Setelah Sinkronisasi                                                                       | Dasar                        |
| :-: | :------------------------------------- | :-------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------- | :--------------------------- |
|  1  | Jumlah entitas                         | 12                                                                          | 13                                                                                         | ERD.md                       |
|  2  | `Demand Forecast`                      | `forecastId`; `menuId` nullable                                             | Diganti `MenuPrediction`; `predictionId`; `menuId` wajib diisi                             | ERD.md, persetujuan pengguna |
|  3  | `Purchase`                             | Satu baris per bahan (memuat `ingredientId`, `jumlahDibeli`, `hargaSatuan`) | Header (`purchaseId`, `supplierId`, `tanggalPembelian`, `hargaTotal`)                      | ERD.md                       |
|  4  | `PurchaseDetail`                       | Tidak ada                                                                   | Entitas baru: `purchaseDetailId`, `purchaseId`, `ingredientId`, `jumlah`, `hargaSatuan`    | ERD.md                       |
|  5  | `WasteRecord.biayaWaste`               | Ada                                                                         | Dihapus; biaya dihitung dari `jumlahTerbuang` × `hargaSatuan` (`PurchaseDetail`)           | ERD.md, persetujuan pengguna |
|  6  | `Supplier.leadTimeHari`                | `leadTimeHari`                                                              | `lamaPengiriman`                                                                           | ERD.md                       |
|  7  | `PurchaseRecommendation.targetStok`    | `targetStok`                                                                | `targetStock`                                                                              | ERD.md                       |
|  8  | Relasi `Menu`–`Ingredient`             | `Menu` 1:N `Ingredient`                                                     | Dihapus; diganti `Menu` 1:N `RecipeDetail`                                                 | ERD.md                       |
|  9  | Relasi `Ingredient`–`RecipeDetail`     | `Ingredient` 1:N `RecipeDetail` (pada ringkasan lama)                       | `Ingredient` 1:N `RecipeDetail` (arah dikoreksi dari penulisan ERD.md)                     | Persetujuan pengguna         |
| 10  | Relasi `Menu`–`MenuPrediction`         | 1:1                                                                         | 1:N                                                                                        | Persetujuan pengguna         |
| 11  | Relasi `Ingredient`–`Purchase`         | `Ingredient` 1:N `Purchase`                                                 | `Ingredient` 1:N `PurchaseDetail`; `Purchase` 1:N `PurchaseDetail`                         | ERD.md                       |
| 12  | Jumlah relasi                          | 11                                                                          | 12                                                                                         | ERD.md                       |
| 13  | Nama PK                                | `recipeDetailId`, `batchId`                                                 | Tetap; penulisan `recipdeDetailId` dan `batchtId` pada ERD.md dikoreksi                    | Persetujuan pengguna         |
| 14  | FK `PurchaseRecommendation.scheduleId` | Tidak ada pada atribut                                                      | Ditambahkan sebagai FK turunan dari relasi `PurchaseSchedule` 1:N `PurchaseRecommendation` | ERD.md                       |
| 15  | Format ID, tipe data MySQL, constraint | Tidak ada                                                                   | Ditambahkan (Lampiran A dan C)                                                             | Permintaan pengguna          |

## D.3 Hasil Checklist

| Kategori          | Item                                                                                                                                       | Hasil |
| :---------------- | :----------------------------------------------------------------------------------------------------------------------------------------- | :---: |
| A. Struktur Tabel | Seluruh 13 tabel pada ERD.md didokumentasikan                                                                                              | Lulus |
| A. Struktur Tabel | Tidak ada tabel tambahan pada skema (tabel counter ID hanya rekomendasi, belum diterapkan)                                                 | Lulus |
| A. Struktur Tabel | Seluruh atribut ERD.md tercantum; kolom FK ditandai _FK turunan_                                                                           | Lulus |
| B. Relasi         | Seluruh 12 relasi dan kardinalitas didokumentasikan                                                                                        | Lulus |
| B. Relasi         | Arah relasi benar; dua koreksi dari ERD.md disetujui pengguna                                                                              | Lulus |
| B. Relasi         | Junction table dijelaskan (B.3)                                                                                                            | Lulus |
| B. Relasi         | Partisipasi min/max tidak dikarang (B.4)                                                                                                   | Lulus |
| C. Tipe Data      | Seluruh atribut memiliki tipe data, constraint, dan keterangan                                                                             | Lulus |
| C. Tipe Data      | PK dan FK kompatibel (`VARCHAR(16)` atau `VARCHAR(6)` sesuai tabel yang dirujuk)                                                           | Lulus |
| D. Format ID      | 10 tabel format standar (16 karakter), 3 tabel format khusus (6 karakter)                                                                  | Lulus |
| D. Format ID      | Prefix 3 huruf, unik, tanpa benturan                                                                                                       | Lulus |
| D. Format ID      | Mekanisme reset harian dan larangan pemakaian ulang dijelaskan                                                                             | Lulus |
| E. Proposal       | Struktur proposal asli dipertahankan; deskripsi, atribut, dan relasi diperbarui                                                            | Lulus |
| E. Proposal       | Tidak ada penyebutan entitas/atribut lama (`Demand Forecast`, `biayaWaste`, `leadTimeHari`, `targetStok`) selain sebagai catatan perubahan | Lulus |

## D.4 Catatan dan Keputusan yang Masih Dibutuhkan

1. **Kapasitas ID khusus (999 ID).** Format `XXXNNN` hanya menampung 999 baris. `RecipeDetail` berisi satu baris per pasangan menu–bahan, sehingga dapat mendekati batas pada restoran dengan banyak menu. Apakah batas ini dapat diterima? Format tidak diubah karena ditetapkan oleh pengguna.
2. **Tabel counter ID.** Mekanisme pada C.5 memerlukan satu tabel di luar ERD.md. Belum diterapkan sampai disetujui.
3. **Nilai NULL.** `Purchase.hargaTotal` dan `PurchaseDetail.hargaSatuan` dibuat _nullable_ agar konsisten dengan proposal lama yang menyatakan harga satuan opsional. Jika harga wajib diisi, kedua kolom dapat diubah menjadi `NOT NULL`.
4. **Kolom FK turunan.** Kolom FK diturunkan dari relasi karena ERD.md tidak mencantumkannya. Disarankan ERD.md dan diagram Miro diperbarui agar memuat kolom FK tersebut.
5. **Nama tabel `Order`.** Merupakan _reserved word_ MySQL; wajib memakai _backtick_. Nama tidak diubah.
6. **Partisipasi relasi.** ERD.md tidak memuat partisipasi minimum/maksimum; jika dibutuhkan, informasinya perlu ditambahkan pada ERD.
7. **Sumber ERD.** Sinkronisasi hanya memakai ERD.md; tautan Miro Board tidak dibuka dan dipertahankan apa adanya pada proposal.
8. **Faktor susut.** `faktorSusut` dibatasi `>= 0` tanpa batas atas karena proposal tidak menetapkan rentang nilainya.
