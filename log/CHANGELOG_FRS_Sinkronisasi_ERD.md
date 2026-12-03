# CHANGELOG: Sinkronisasi Proposal FRS dengan ERD.md

- **Proyek:** Foodwaste Reduction System (FRS)
- **Tanggal:** 2026-12-01
- **Sumber kebenaran:** `ERD.md`
- **Dokumen yang diperbarui:** Claude Doc "Foodwaste Reduction System (FRS) — Proposal & Dokumentasi Database"
- **DBMS:** MySQL

---

## 1. Keputusan Pengguna yang Mendasari Perubahan

| Kode | Keputusan                                                                        |
| :--: | :------------------------------------------------------------------------------- |
|  A   | Prefix ID disetujui sesuai usulan (lihat bagian 6)                               |
|  B   | Relasi `Ingredient` 1:N `RecipeDetail` (arah dibalik dari penulisan ERD.md)      |
|  C   | Relasi `Menu` 1:N `MenuPrediction`, dengan UNIQUE (`menuId`, `tanggalPrediksi`)  |
|  D   | Typo PK diperbaiki: `recipdeDetailId` → `recipeDetailId`, `batchtId` → `batchId` |
|  E   | Perubahan atribut/entitas pada proposal (bagian 2 dan 3) disetujui               |
|  F   | Penamaan FK constraint: `fk_namatabelasal_namatabelrelasi`                       |
|  G   | DBMS: MySQL                                                                      |

---

## 2. Perubahan Entitas (Tabel)

| No  | Perubahan            | Sebelum                           | Sesudah                                              |
| :-: | :------------------- | :-------------------------------- | :--------------------------------------------------- |
|  1  | Entitas diganti nama | `Demand Forecast`                 | `MenuPrediction`                                     |
|  2  | Entitas dipecah      | `Purchase` (satu baris per bahan) | `Purchase` (header) + `PurchaseDetail` (baris bahan) |
|  3  | Entitas baru         | –                                 | `PurchaseDetail`                                     |
|  4  | Jumlah entitas       | 12                                | 13                                                   |

---

## 3. Perubahan Atribut

| Tabel                    | Atribut Sebelum                              | Atribut Sesudah                          | Jenis Perubahan                                                               |
| :----------------------- | :------------------------------------------- | :--------------------------------------- | :---------------------------------------------------------------------------- |
| `MenuPrediction`         | `forecastId`                                 | `predictionId`                           | Ganti nama                                                                    |
| `MenuPrediction`         | `menuId` (nullable)                          | `menuId` (wajib, FK)                     | Dihapus sifat nullable                                                        |
| `Purchase`               | `ingredientId`                               | dipindah ke `PurchaseDetail`             | Dipindah                                                                      |
| `Purchase`               | `jumlahDibeli`                               | dipindah ke `PurchaseDetail.jumlah`      | Dipindah + ganti nama                                                         |
| `Purchase`               | `hargaSatuan`                                | dipindah ke `PurchaseDetail.hargaSatuan` | Dipindah                                                                      |
| `Purchase`               | –                                            | `hargaTotal`                             | Ditambahkan (ERD.md)                                                          |
| `WasteRecord`            | `biayaWaste`                                 | dihapus                                  | Dihapus (biaya dihitung dari `jumlahTerbuang` × `PurchaseDetail.hargaSatuan`) |
| `Supplier`               | `leadTimeHari`                               | `lamaPengiriman`                         | Ganti nama                                                                    |
| `PurchaseRecommendation` | `targetStok`                                 | `targetStock`                            | Ganti nama                                                                    |
| `RecipeDetail`           | `recipeDetailId` (ERD.md: `recipdeDetailId`) | `recipeDetailId`                         | Koreksi typo                                                                  |
| `InventoryBatch`         | `batchId` (ERD.md: `batchtId`)               | `batchId`                                | Koreksi typo                                                                  |

---

## 4. Perubahan Relasi dan Kardinalitas

| No  | Relasi Sebelum (proposal lama)                                                                                                                                                                           | Relasi Sesudah                    | Keterangan                                         |
| :-: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------- | :------------------------------------------------- |
|  1  | `Menu` 1:1 `MenuPrediction`                                                                                                                                                                              | `Menu` 1:N `MenuPrediction`       | Histori prediksi per tanggal (keputusan C)         |
|  2  | `Menu` 1:N `Ingredient`                                                                                                                                                                                  | dihapus                           | Tidak ada di ERD.md                                |
|  3  | –                                                                                                                                                                                                        | `Menu` 1:N `RecipeDetail`         | Sesuai ERD.md                                      |
|  4  | `Ingredient` 1:N `RecipeDetail`                                                                                                                                                                          | `Ingredient` 1:N `RecipeDetail`   | Arah dikoreksi dari penulisan ERD.md (keputusan B) |
|  5  | `Ingredient` 1:N `Purchase`                                                                                                                                                                              | `Ingredient` 1:N `PurchaseDetail` | Mengikuti pemecahan `Purchase`                     |
|  6  | –                                                                                                                                                                                                        | `Purchase` 1:N `PurchaseDetail`   | Relasi baru                                        |
|  7  | `Supplier` 1:N `Purchase`                                                                                                                                                                                | `Supplier` 1:N `Purchase`         | Tetap                                              |
|  8  | Relasi lain (`Order`–`OrderDetail`, `Menu`–`OrderDetail`, `Ingredient`–`WasteRecord`, `Ingredient`–`InventoryBatch`, `Ingredient`–`PurchaseRecommendation`, `PurchaseSchedule`–`PurchaseRecommendation`) | Tidak berubah                     | –                                                  |
|  9  | Jumlah relasi: 11                                                                                                                                                                                        | Jumlah relasi: 12                 | –                                                  |

---

## 5. Penambahan Baru pada Dokumen

| Bagian                    | Isi                                                                                                                                                   |
| :------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Daftar Entitas (proposal) | Paragraf gambaran rancangan database; baris **Relasi** pada setiap entitas; ID memuat format; `scheduleId` pada `PurchaseRecommendation` (FK turunan) |
| Lampiran A                | Struktur 13 tabel: tipe data MySQL, constraint, keterangan                                                                                            |
| Lampiran B                | 12 relasi + 12 FK constraint + junction table + catatan partisipasi                                                                                   |
| Lampiran C                | Standar penomoran ID, daftar prefix, mekanisme counter, rekomendasi MySQL                                                                             |
| Lampiran D                | Rekap, perbandingan lama vs baru, checklist validasi, catatan keputusan                                                                               |

### Kolom FK turunan (tidak tercantum di ERD.md)

| FK Constraint                                | Kolom                                 | Merujuk ke                    |
| :------------------------------------------- | :------------------------------------ | :---------------------------- |
| `fk_orderdetail_order`                       | `OrderDetail.orderId`                 | `Order.orderId`               |
| `fk_orderdetail_menu`                        | `OrderDetail.menuId`                  | `Menu.menuId`                 |
| `fk_menuprediction_menu`                     | `MenuPrediction.menuId`               | `Menu.menuId`                 |
| `fk_recipedetail_menu`                       | `RecipeDetail.menuId`                 | `Menu.menuId`                 |
| `fk_recipedetail_ingredient`                 | `RecipeDetail.ingredientId`           | `Ingredient.ingredientId`     |
| `fk_wasterecord_ingredient`                  | `WasteRecord.ingredientId`            | `Ingredient.ingredientId`     |
| `fk_inventorybatch_ingredient`               | `InventoryBatch.ingredientId`         | `Ingredient.ingredientId`     |
| `fk_purchaserecommendation_ingredient`       | `PurchaseRecommendation.ingredientId` | `Ingredient.ingredientId`     |
| `fk_purchaserecommendation_purchaseschedule` | `PurchaseRecommendation.scheduleId`   | `PurchaseSchedule.scheduleId` |
| `fk_purchasedetail_ingredient`               | `PurchaseDetail.ingredientId`         | `Ingredient.ingredientId`     |
| `fk_purchasedetail_purchase`                 | `PurchaseDetail.purchaseId`           | `Purchase.purchaseId`         |
| `fk_purchase_supplier`                       | `Purchase.supplierId`                 | `Supplier.supplierId`         |

---

## 6. Standar ID

| Format                                | Tabel                    | Prefix | Panjang |
| :------------------------------------ | :----------------------- | :----- | :-----: |
| Standar `XXXYYYYMMDDNNNNN` (10 tabel) | `Order`                  | `ORD`  |   16    |
|                                       | `OrderDetail`            | `ODT`  |   16    |
|                                       | `Menu`                   | `MNU`  |   16    |
|                                       | `MenuPrediction`         | `MPR`  |   16    |
|                                       | `WasteRecord`            | `WST`  |   16    |
|                                       | `InventoryBatch`         | `IBT`  |   16    |
|                                       | `PurchaseRecommendation` | `PRC`  |   16    |
|                                       | `PurchaseSchedule`       | `PSC`  |   16    |
|                                       | `Purchase`               | `PUR`  |   16    |
|                                       | `PurchaseDetail`         | `PDT`  |   16    |
| Khusus `XXXNNN` (3 tabel)             | `RecipeDetail`           | `RCD`  |    6    |
|                                       | `Ingredient`             | `ING`  |    6    |
|                                       | `Supplier`               | `SUP`  |    6    |

---

## 7. Keputusan Tipe Data dan Constraint (ringkas)

| Aspek     | Keputusan                                                                                                                                                        |
| :-------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PK/FK     | `VARCHAR(16)` (standar) / `VARCHAR(6)` (khusus)                                                                                                                  |
| Kuantitas | `DECIMAL(12,4)` (`DECIMAL(14,4)` untuk agregat siklus pembelian)                                                                                                 |
| Uang      | `DECIMAL(12,2)` (`DECIMAL(14,2)` untuk `Purchase.hargaTotal`)                                                                                                    |
| Tanggal   | `DATE`; `Order.tanggalWaktu` memakai `DATETIME`                                                                                                                  |
| Boolean   | `BOOLEAN` (`TINYINT(1)`)                                                                                                                                         |
| UNIQUE    | `Menu.namaMenu`, `Ingredient.namaBahan`, `PurchaseSchedule.hariPembelian`, (`MenuPrediction.menuId`, `tanggalPrediksi`), (`RecipeDetail.menuId`, `ingredientId`) |
| CHECK     | Status pesanan, hari pembelian, nilai kuantitas/harga ≥ 0 atau > 0, `tanggalKedaluwarsa >= tanggalMasuk`                                                         |
| Aturan FK | `ON UPDATE RESTRICT`, `ON DELETE RESTRICT`                                                                                                                       |
| Nullable  | `Ingredient.ukuranKemasan`, `Supplier.kontak`, `PurchaseDetail.hargaSatuan`, `Purchase.hargaTotal`                                                               |

---

## 8. Yang Tidak Diubah

- Seluruh bagian 1.1–1.4 (latar belakang, deskripsi sistem, tujuan, ruang lingkup pengguna).
- Anggota kelompok dan tautan Miro Board.
- Penjelasan atribut, fungsi, dan simbol formula pada entitas yang tidak terdampak.
- Struktur dan urutan proposal asli (entitas baru `PurchaseDetail` disisipkan setelah `Purchase`).

---

## 9. Catatan Terbuka (membutuhkan keputusan pengguna)

| No  | Catatan                                                                                                   |
| :-: | :-------------------------------------------------------------------------------------------------------- |
|  1  | Format ID khusus hanya menampung 999 baris per tabel; `RecipeDetail` paling berisiko mendekati batas      |
|  2  | Mekanisme counter ID memerlukan tabel di luar ERD.md (rekomendasi, belum diterapkan)                      |
|  3  | `Purchase.hargaTotal` dan `PurchaseDetail.hargaSatuan` dibuat nullable; ubah ke NOT NULL bila harga wajib |
|  4  | ERD.md dan diagram Miro sebaiknya diperbarui agar memuat kolom FK                                         |
|  5  | `Order` adalah reserved word MySQL; wajib memakai backtick                                                |
|  6  | ERD.md tidak memuat partisipasi minimum/maksimum relasi                                                   |
|  7  | Tautan Miro Board tidak dibuka; sinkronisasi hanya berdasarkan `ERD.md`                                   |
|  8  | `Ingredient.faktorSusut` dibatasi `>= 0` tanpa batas atas karena rentang tidak ditetapkan                 |
