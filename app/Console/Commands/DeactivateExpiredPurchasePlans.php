<?php

namespace App\Console\Commands;

use App\Models\PurchasePlan;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;

class DeactivateExpiredPurchasePlans extends Command
{
    protected $signature = 'purchase-plans:deactivate-expired';

    protected $description = 'Nonaktifkan purchase plan yang telah melewati tanggal akhir periode (WIB / Asia/Jakarta)';

    public function handle(): int
    {
        $todayJakarta = Carbon::now('Asia/Jakarta')->toDateString();

        $updated = PurchasePlan::query()
            ->where('is_active', true)
            ->whereDate('periode_selesai', '<', $todayJakarta)
            ->update([
                'is_active' => false,
                'updated_at' => Carbon::now(),
            ]);

        $this->info("Dinonaktifkan {$updated} purchase plan yang melewati periode akhir ({$todayJakarta} WIB).");

        return self::SUCCESS;
    }
}
