<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('purchase_plans', 'is_active')) {
            Schema::table('purchase_plans', function (Blueprint $table) {
                $table->boolean('is_active')->default(true)->index()->after('status');
            });

            $todayJakarta = Carbon::now('Asia/Jakarta')->toDateString();

            DB::table('purchase_plans')
                ->whereDate('periode_selesai', '<', $todayJakarta)
                ->update(['is_active' => false]);
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('purchase_plans', 'is_active')) {
            Schema::table('purchase_plans', function (Blueprint $table) {
                $table->dropColumn('is_active');
            });
        }
    }
};
