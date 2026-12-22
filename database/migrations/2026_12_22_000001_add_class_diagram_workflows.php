<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role', 30)->default('KASIR');
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
        });

        Schema::table('menu_predictions', function (Blueprint $table) {
            $table->foreignId('triggered_by')->nullable()->constrained('users')->nullOnDelete();
        });

        if (! Schema::hasColumn('purchase_schedules', 'hari_pembelian')) {
            Schema::table('purchase_schedules', function (Blueprint $table) {
                $table->string('hari_pembelian', 20)->default('MINGGU');
            });
        }
        if (! Schema::hasColumn('purchase_schedules', 'panjang_siklus_hari')) {
            Schema::table('purchase_schedules', function (Blueprint $table) {
                $table->unsignedSmallInteger('panjang_siklus_hari')->default(3);
            });
        }

        Schema::create('special_days', function (Blueprint $table) {
            $table->id();
            $table->date('tanggal')->unique();
            $table->string('keterangan', 255);
            $table->timestamps();
        });

        Schema::create('purchase_plans', function (Blueprint $table) {
            $table->id();
            $table->date('tanggal_evaluasi');
            $table->date('periode_mulai');
            $table->date('periode_selesai');
            $table->date('tanggal_beli_disarankan')->nullable();
            $table->date('tanggal_beli_disetujui')->nullable();
            $table->string('status', 20)->default('MENUNGGU')->index();
            $table->text('alasan_penolakan')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('penyetujui_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::table('purchase_recommendations', function (Blueprint $table) {
            $table->foreignId('purchase_plan_id')->nullable()->constrained('purchase_plans')->cascadeOnDelete();
            $table->decimal('jumlah_disetujui', 18, 4)->nullable();
        });

        Schema::table('purchases', function (Blueprint $table) {
            $table->foreignId('purchase_plan_id')->nullable()->constrained('purchase_plans')->nullOnDelete();
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
        });

        if (! Schema::hasTable('purchase_details')) {
            Schema::create('purchase_details', function (Blueprint $table) {
                $table->string('purchase_detail_id', 16)->primary();
                $table->string('purchase_id', 20);
                $table->string('ingredient_id', 20);
                $table->decimal('jumlah', 18, 4);
                $table->decimal('harga_satuan', 18, 2)->nullable();
                $table->timestamps();
                $table->foreign('purchase_id')->references('purchase_id')->on('purchases')->cascadeOnDelete();
                $table->foreign('ingredient_id')->references('ingredient_id')->on('ingredients')->restrictOnDelete();
            });
        }

        Schema::table('purchase_schedules', function (Blueprint $table) {
            $table->foreignId('managed_by')->nullable()->constrained('users')->nullOnDelete();
        });

        Schema::table('inventory_batches', function (Blueprint $table) {
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
        });

        Schema::table('waste_records', function (Blueprint $table) {
            $table->string('batch_id', 16)->nullable();
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreign('batch_id')->references('batch_id')->on('inventory_batches')->nullOnDelete();
        });

        Schema::create('user_notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('penerima_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('purchase_plan_id')->nullable()->constrained('purchase_plans')->cascadeOnDelete();
            $table->string('pesan', 500);
            $table->boolean('sudah_dibaca')->default(false)->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_notifications');
        Schema::dropIfExists('purchase_details');
        Schema::table('waste_records', function (Blueprint $table) {
            $table->dropForeign(['batch_id']);
            $table->dropConstrainedForeignId('recorded_by');
            $table->dropColumn('batch_id');
        });
        Schema::table('inventory_batches', fn (Blueprint $table) => $table->dropConstrainedForeignId('recorded_by'));
        Schema::table('purchase_schedules', fn (Blueprint $table) => $table->dropConstrainedForeignId('managed_by'));
        Schema::table('purchases', function (Blueprint $table) {
            $table->dropConstrainedForeignId('recorded_by');
            $table->dropConstrainedForeignId('purchase_plan_id');
        });
        Schema::table('purchase_recommendations', function (Blueprint $table) {
            $table->dropConstrainedForeignId('purchase_plan_id');
            $table->dropColumn('jumlah_disetujui');
        });
        Schema::dropIfExists('purchase_plans');
        Schema::dropIfExists('special_days');
        Schema::table('orders', fn (Blueprint $table) => $table->dropConstrainedForeignId('created_by'));
        Schema::table('menu_predictions', fn (Blueprint $table) => $table->dropConstrainedForeignId('triggered_by'));
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('role'));
    }
};
