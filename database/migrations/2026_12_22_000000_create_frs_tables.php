<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Laragon's PostgreSQL may already contain the proposal ERD tables.
        // Leave those tables and their data in place; the following migration
        // adds the class-diagram workflow fields and any missing tables.
        if (Schema::hasTable('menus')) {
            return;
        }

        Schema::create('menus', function (Blueprint $table) {
            $table->string('menu_id', 16)->primary();
            $table->string('nama_menu', 100);
            $table->decimal('harga_jual', 18, 2)->default(0);
            $table->boolean('status_aktif')->default(true);
            $table->timestamps();
        });

        Schema::create('ingredients', function (Blueprint $table) {
            $table->string('ingredient_id', 6)->primary();
            $table->string('nama_bahan', 100);
            $table->string('satuan', 30);
            $table->unsignedInteger('umur_simpan_hari')->default(0);
            $table->decimal('faktor_susut', 10, 4)->default(0);
            $table->decimal('ukuran_kemasan', 18, 4)->nullable();
            $table->timestamps();
        });

        Schema::create('suppliers', function (Blueprint $table) {
            $table->string('supplier_id', 6)->primary();
            $table->string('nama_supplier', 100);
            $table->unsignedInteger('lama_pengiriman')->default(0);
            $table->string('kontak', 100)->nullable();
            $table->timestamps();
        });

        Schema::create('purchase_schedules', function (Blueprint $table) {
            $table->increments('schedule_id');
            $table->string('hari_pembelian', 20);
            $table->unsignedSmallInteger('panjang_siklus_hari');
            $table->boolean('aktif')->default(true);
            $table->timestamps();
        });

        Schema::create('orders', function (Blueprint $table) {
            $table->string('order_id', 16)->primary();
            $table->dateTime('tanggal_waktu')->index();
            $table->string('status_pesanan', 20)->default('MENUNGGU')->index();
            $table->timestamps();
        });

        Schema::create('recipe_details', function (Blueprint $table) {
            $table->string('recipe_detail_id', 6)->primary();
            $table->string('menu_id', 16);
            $table->string('ingredient_id', 6);
            $table->decimal('jumlah_per_porsi', 18, 4);
            $table->timestamps();
            $table->foreign('menu_id')->references('menu_id')->on('menus')->cascadeOnDelete();
            $table->foreign('ingredient_id')->references('ingredient_id')->on('ingredients')->restrictOnDelete();
            $table->unique(['menu_id', 'ingredient_id']);
        });

        Schema::create('order_details', function (Blueprint $table) {
            $table->string('order_detail_id', 16)->primary();
            $table->string('order_id', 16);
            $table->string('menu_id', 16);
            $table->unsignedInteger('jumlah_porsi');
            $table->timestamps();
            $table->foreign('order_id')->references('order_id')->on('orders')->cascadeOnDelete();
            $table->foreign('menu_id')->references('menu_id')->on('menus')->restrictOnDelete();
        });

        Schema::create('menu_predictions', function (Blueprint $table) {
            $table->string('prediction_id', 16)->primary();
            $table->string('menu_id', 16);
            $table->date('tanggal_prediksi');
            $table->double('level_permintaan');
            $table->double('indeks_hari');
            $table->double('prediksi_porsi');
            $table->timestamps();
            $table->foreign('menu_id')->references('menu_id')->on('menus')->cascadeOnDelete();
            $table->unique(['menu_id', 'tanggal_prediksi']);
        });

        Schema::create('inventory_batches', function (Blueprint $table) {
            $table->string('batch_id', 16)->primary();
            $table->string('ingredient_id', 6);
            $table->decimal('jumlah_stok', 18, 4)->default(0);
            $table->date('tanggal_kedaluwarsa')->index();
            $table->date('tanggal_masuk');
            $table->timestamps();
            $table->foreign('ingredient_id')->references('ingredient_id')->on('ingredients')->cascadeOnDelete();
        });

        Schema::create('purchases', function (Blueprint $table) {
            $table->string('purchase_id', 16)->primary();
            $table->string('supplier_id', 6);
            $table->date('tanggal_pembelian')->index();
            $table->decimal('harga_total', 18, 2)->nullable();
            $table->timestamps();
            $table->foreign('supplier_id')->references('supplier_id')->on('suppliers')->restrictOnDelete();
        });

        Schema::create('purchase_details', function (Blueprint $table) {
            $table->string('purchase_detail_id', 16)->primary();
            $table->string('purchase_id', 16);
            $table->string('ingredient_id', 6);
            $table->decimal('jumlah', 18, 4);
            $table->decimal('harga_satuan', 18, 2)->nullable();
            $table->timestamps();
            $table->foreign('purchase_id')->references('purchase_id')->on('purchases')->cascadeOnDelete();
            $table->foreign('ingredient_id')->references('ingredient_id')->on('ingredients')->restrictOnDelete();
        });

        Schema::create('purchase_recommendations', function (Blueprint $table) {
            $table->string('recommendation_id', 16)->primary();
            $table->string('ingredient_id', 6);
            $table->unsignedInteger('schedule_id');
            $table->date('tanggal_evaluasi');
            $table->decimal('kebutuhan_siklus', 18, 4);
            $table->decimal('safety_stock', 18, 4);
            $table->decimal('target_stock', 18, 4);
            $table->decimal('stok_layak_pakai', 18, 4);
            $table->decimal('jumlah_disarankan', 18, 4);
            $table->timestamps();
            $table->foreign('ingredient_id')->references('ingredient_id')->on('ingredients')->cascadeOnDelete();
            $table->foreign('schedule_id')->references('schedule_id')->on('purchase_schedules')->cascadeOnDelete();
        });

        Schema::create('waste_records', function (Blueprint $table) {
            $table->string('waste_id', 16)->primary();
            $table->string('ingredient_id', 6);
            $table->date('tanggal')->index();
            $table->decimal('jumlah_terbuang', 18, 4);
            $table->string('alasan', 255);
            $table->timestamps();
            $table->foreign('ingredient_id')->references('ingredient_id')->on('ingredients')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('waste_records');
        Schema::dropIfExists('purchase_recommendations');
        Schema::dropIfExists('purchase_details');
        Schema::dropIfExists('purchases');
        Schema::dropIfExists('inventory_batches');
        Schema::dropIfExists('menu_predictions');
        Schema::dropIfExists('order_details');
        Schema::dropIfExists('recipe_details');
        Schema::dropIfExists('orders');
        Schema::dropIfExists('purchase_schedules');
        Schema::dropIfExists('suppliers');
        Schema::dropIfExists('ingredients');
        Schema::dropIfExists('menus');
    }
};
