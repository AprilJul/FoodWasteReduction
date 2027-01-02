<?php

namespace App\Services;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Support\Facades\DB;

class DashboardMetricsService
{
    private const string NORMALIZED_WASTE_SUM_SQL = "COALESCE(SUM(CASE WHEN LOWER(TRIM(COALESCE(ingredients.satuan, ''))) IN ('g', 'gr', 'gram', 'ml') THEN waste_records.jumlah_terbuang / 1000.0 WHEN LOWER(TRIM(COALESCE(ingredients.satuan, ''))) = 'mg' THEN waste_records.jumlah_terbuang / 1000000.0 WHEN LOWER(TRIM(COALESCE(ingredients.satuan, ''))) = 'ons' THEN waste_records.jumlah_terbuang / 10.0 ELSE waste_records.jumlah_terbuang END), 0) as total";

    private const string NORMALIZED_TOP_WASTE_SUM_SQL = "COALESCE(SUM(CASE WHEN LOWER(TRIM(COALESCE(ingredients.satuan, ''))) IN ('g', 'gr', 'gram', 'ml') THEN waste_records.jumlah_terbuang / 1000.0 WHEN LOWER(TRIM(COALESCE(ingredients.satuan, ''))) = 'mg' THEN waste_records.jumlah_terbuang / 1000000.0 WHEN LOWER(TRIM(COALESCE(ingredients.satuan, ''))) = 'ons' THEN waste_records.jumlah_terbuang / 10.0 ELSE waste_records.jumlah_terbuang END), 0) as total_waste";

    private const string NORMALIZED_STOCK_SUM_SQL = "COALESCE(SUM(CASE WHEN LOWER(TRIM(COALESCE(ingredients.satuan, ''))) IN ('g', 'gr', 'gram', 'ml') THEN inventory_batches.jumlah_stok / 1000.0 WHEN LOWER(TRIM(COALESCE(ingredients.satuan, ''))) = 'mg' THEN inventory_batches.jumlah_stok / 1000000.0 WHEN LOWER(TRIM(COALESCE(ingredients.satuan, ''))) = 'ons' THEN inventory_batches.jumlah_stok / 10.0 ELSE inventory_batches.jumlah_stok END), 0) as total";

    private const string NORMALIZED_PURCHASE_SUM_SQL = "COALESCE(SUM(CASE WHEN LOWER(TRIM(COALESCE(ingredients.satuan, ''))) IN ('g', 'gr', 'gram', 'ml') THEN purchase_details.jumlah / 1000.0 WHEN LOWER(TRIM(COALESCE(ingredients.satuan, ''))) = 'mg' THEN purchase_details.jumlah / 1000000.0 WHEN LOWER(TRIM(COALESCE(ingredients.satuan, ''))) = 'ons' THEN purchase_details.jumlah / 10.0 ELSE purchase_details.jumlah END), 0) as total";

    /** @return array<string, mixed> */
    public function forUser(?Authenticatable $user): array
    {
        $now = now();
        $startOfMonth = $now->copy()->startOfMonth();
        $endOfMonth = $now->copy()->endOfMonth();
        $startOfLastMonth = $now->copy()->subMonthNoOverflow()->startOfMonth();
        $endOfLastMonth = $now->copy()->subMonthNoOverflow()->endOfMonth();

        $latestEvaluation = DB::table('purchase_recommendations')->max('tanggal_evaluasi');
        $toPurchase = $latestEvaluation
            ? DB::table('purchase_recommendations')
                ->whereDate('tanggal_evaluasi', $latestEvaluation)
                ->where('jumlah_disarankan', '>', 0)
                ->distinct()
                ->count('ingredient_id')
            : 0;

        $totalIngredients = DB::table('ingredients')->count();
        $availableIngredients = DB::table('inventory_batches')
            ->where('jumlah_stok', '>', 0)
            ->whereDate('tanggal_kedaluwarsa', '>=', today())
            ->distinct()
            ->count('ingredient_id');

        $expiringSoonCount = DB::table('inventory_batches')
            ->where('jumlah_stok', '>', 0)
            ->whereBetween('tanggal_kedaluwarsa', [today(), today()->addDays(7)])
            ->count();

        $wasteThisMonth = round((float) DB::table('waste_records')
            ->join('ingredients', 'ingredients.ingredient_id', '=', 'waste_records.ingredient_id')
            ->whereBetween('waste_records.tanggal', [$startOfMonth->toDateString(), $endOfMonth->toDateString()])
            ->selectRaw(self::NORMALIZED_WASTE_SUM_SQL)
            ->value('total'), 4);

        $wasteLastMonth = round((float) DB::table('waste_records')
            ->join('ingredients', 'ingredients.ingredient_id', '=', 'waste_records.ingredient_id')
            ->whereBetween('waste_records.tanggal', [$startOfLastMonth->toDateString(), $endOfLastMonth->toDateString()])
            ->selectRaw(self::NORMALIZED_WASTE_SUM_SQL)
            ->value('total'), 4);

        $wasteToday = round((float) DB::table('waste_records')
            ->join('ingredients', 'ingredients.ingredient_id', '=', 'waste_records.ingredient_id')
            ->whereDate('waste_records.tanggal', today())
            ->selectRaw(self::NORMALIZED_WASTE_SUM_SQL)
            ->value('total'), 4);

        $salesThisMonth = (float) DB::table('order_details')
            ->join('orders', 'orders.order_id', '=', 'order_details.order_id')
            ->join('menus', 'menus.menu_id', '=', 'order_details.menu_id')
            ->where('orders.status_pesanan', '!=', 'BATAL')
            ->whereBetween('orders.tanggal_waktu', [$startOfMonth, $endOfMonth])
            ->selectRaw('COALESCE(SUM(order_details.jumlah_porsi * menus.harga_jual), 0) as total')
            ->value('total');

        $salesLastMonth = (float) DB::table('order_details')
            ->join('orders', 'orders.order_id', '=', 'order_details.order_id')
            ->join('menus', 'menus.menu_id', '=', 'order_details.menu_id')
            ->where('orders.status_pesanan', '!=', 'BATAL')
            ->whereBetween('orders.tanggal_waktu', [$startOfLastMonth, $endOfLastMonth])
            ->selectRaw('COALESCE(SUM(order_details.jumlah_porsi * menus.harga_jual), 0) as total')
            ->value('total');

        $salesToday = (float) DB::table('order_details')
            ->join('orders', 'orders.order_id', '=', 'order_details.order_id')
            ->join('menus', 'menus.menu_id', '=', 'order_details.menu_id')
            ->where('orders.status_pesanan', '!=', 'BATAL')
            ->whereDate('orders.tanggal_waktu', today())
            ->selectRaw('COALESCE(SUM(order_details.jumlah_porsi * menus.harga_jual), 0) as total')
            ->value('total');

        $totalUsableStock = (float) DB::table('inventory_batches')
            ->join('ingredients', 'ingredients.ingredient_id', '=', 'inventory_batches.ingredient_id')
            ->where('inventory_batches.jumlah_stok', '>', 0)
            ->whereDate('inventory_batches.tanggal_kedaluwarsa', '>=', today())
            ->selectRaw(self::NORMALIZED_STOCK_SUM_SQL)
            ->value('total');

        $purchasedThisMonth = (float) DB::table('purchase_details')
            ->join('purchases', 'purchases.purchase_id', '=', 'purchase_details.purchase_id')
            ->join('ingredients', 'ingredients.ingredient_id', '=', 'purchase_details.ingredient_id')
            ->whereBetween('purchases.tanggal_pembelian', [$startOfMonth->toDateString(), $endOfMonth->toDateString()])
            ->selectRaw(self::NORMALIZED_PURCHASE_SUM_SQL)
            ->value('total');

        $stockDenominator = max($totalUsableStock + $purchasedThisMonth + $wasteThisMonth, 0.0);
        $wasteRate = $stockDenominator > 0 ? round(($wasteThisMonth / $stockDenominator) * 100, 2) : 0.0;
        $efficiency = $stockDenominator > 0 ? round(max(0.0, min(100.0, 100.0 - $wasteRate)), 1) : 100.0;

        // Build daily actual vs prediction chart series for the last 14 days.
        // Compare apples-to-apples per (date, menu_id) using completed (SELESAI) orders only,
        // so partial menu coverage or pending orders do not distort the accuracy metrics.
        $chartStart = $now->copy()->subDays(13)->startOfDay();
        $predRows = DB::table('menu_predictions')
            ->whereBetween('tanggal_prediksi', [$chartStart->toDateString(), $now->toDateString()])
            ->get(['tanggal_prediksi', 'menu_id', 'prediksi_porsi']);

        /** @var array<string, array<string, float>> $predByDateMenu */
        $predByDateMenu = [];
        /** @var array<string, true> $predictedMenuSet */
        $predictedMenuSet = [];
        foreach ($predRows as $row) {
            $dateKey = substr((string) $row->tanggal_prediksi, 0, 10);
            $menuId = (string) $row->menu_id;
            $predByDateMenu[$dateKey][$menuId] = (float) $row->prediksi_porsi;
            $predictedMenuSet[$menuId] = true;
        }
        $predictedMenuIds = array_keys($predictedMenuSet);

        $actualRows = DB::table('order_details')
            ->join('orders', 'orders.order_id', '=', 'order_details.order_id')
            ->where('orders.status_pesanan', 'SELESAI')
            ->whereBetween('orders.tanggal_waktu', [$chartStart, $now->copy()->endOfDay()])
            ->selectRaw('DATE(orders.tanggal_waktu) as tanggal, order_details.menu_id, SUM(order_details.jumlah_porsi) as total_porsi')
            ->groupByRaw('DATE(orders.tanggal_waktu), order_details.menu_id')
            ->get();

        /** @var array<string, array<string, float>> $actualByDateMenu */
        $actualByDateMenu = [];
        foreach ($actualRows as $row) {
            $dateKey = substr((string) $row->tanggal, 0, 10);
            $actualByDateMenu[$dateKey][(string) $row->menu_id] = (float) $row->total_porsi;
        }

        $chartSeries = [];
        $absErrors = [];
        $pctErrors = [];
        for ($i = 13; $i >= 0; $i--) {
            $day = $now->copy()->subDays($i);
            $key = $day->toDateString();
            $dayPredMenus = $predByDateMenu[$key] ?? [];
            $hasPrediction = $dayPredMenus !== [];

            if ($hasPrediction) {
                $predVal = round(array_sum($dayPredMenus), 1);
                $actualSum = 0.0;
                foreach (array_keys($dayPredMenus) as $menuId) {
                    $actualSum += (float) ($actualByDateMenu[$key][$menuId] ?? 0.0);
                }
                $actualVal = round($actualSum, 1);
            } else {
                $predVal = 0.0;
                $dayActuals = $actualByDateMenu[$key] ?? [];
                if ($predictedMenuIds !== []) {
                    $actualSum = 0.0;
                    foreach ($predictedMenuIds as $menuId) {
                        $actualSum += (float) ($dayActuals[$menuId] ?? 0.0);
                    }
                    $actualVal = round($actualSum, 1);
                } else {
                    $actualVal = round(array_sum($dayActuals), 1);
                }
            }

            $chartSeries[] = [
                'date' => $key,
                'label' => $day->format('j M'),
                'aktual' => $actualVal,
                'prediksi' => $predVal,
            ];

            if ($hasPrediction && $actualVal > 0) {
                $absErrors[] = abs($actualVal - $predVal);
                $pctErrors[] = (abs($actualVal - $predVal) / $actualVal) * 100;
            }
        }

        $comparedDays = count($absErrors);
        $avgAbsError = $comparedDays > 0 ? round(array_sum($absErrors) / $comparedDays, 1) : null;
        $avgPctError = $comparedDays > 0 ? round(array_sum($pctErrors) / $comparedDays, 1) : null;
        $accuracyStatus = match (true) {
            $avgPctError === null => 'Belum ada pembanding',
            $avgPctError <= 15.0 => 'Cukup mendekati aktual',
            $avgPctError <= 30.0 => 'Selisih sedang',
            default => 'Selisih masih cukup besar',
        };
        $accuracyInterpretation = match (true) {
            $avgPctError === null => 'Belum cukup data penjualan dan perkiraan pada tanggal yang sama untuk menilai ketepatan.',
            $avgPctError <= 15.0 => "Rata-rata selisih perkiraan sekitar {$avgAbsError} porsi per hari ({$avgPctError}%). Perkiraan cukup mendekati penjualan aktual dan layak dijadikan acuan persiapan bahan.",
            $avgPctError <= 30.0 => "Rata-rata selisih perkiraan sekitar {$avgAbsError} porsi per hari ({$avgPctError}%). Gunakan sebagai panduan awal dan tetap sesuaikan dengan kondisi ramai/sepi harian.",
            default => "Rata-rata selisih perkiraan sekitar {$avgAbsError} porsi per hari ({$avgPctError}%). Selisih masih cukup besar — biasanya karena data riwayat masih sedikit atau pola penjualan belum stabil.",
        };

        $chartSummary = [
            'comparedDays' => $comparedDays,
            'predictedMenuCount' => count($predictedMenuIds),
            'avgAbsError' => $avgAbsError,
            'avgPctError' => $avgPctError,
            'statusLabel' => $accuracyStatus,
            'interpretation' => $accuracyInterpretation,
        ];

        // Top menus with potential food waste (waste linked through recipes or over-prediction)
        $topWasteMenus = DB::table('menus')
            ->leftJoin('recipe_details', 'recipe_details.menu_id', '=', 'menus.menu_id')
            ->leftJoin('ingredients', 'ingredients.ingredient_id', '=', 'recipe_details.ingredient_id')
            ->leftJoin('waste_records', function ($join) use ($startOfMonth, $endOfMonth) {
                $join->on('waste_records.ingredient_id', '=', 'recipe_details.ingredient_id')
                    ->whereBetween('waste_records.tanggal', [$startOfMonth->toDateString(), $endOfMonth->toDateString()]);
            })
            ->where('menus.status_aktif', true)
            ->groupBy('menus.menu_id', 'menus.nama_menu', 'menus.harga_jual')
            ->select('menus.menu_id', 'menus.nama_menu', 'menus.harga_jual')
            ->selectRaw(self::NORMALIZED_TOP_WASTE_SUM_SQL)
            ->orderByDesc('total_waste')
            ->orderBy('menus.nama_menu')
            ->limit(5)
            ->get()
            ->map(fn ($row) => [
                'menu_id' => (string) $row->menu_id,
                'nama_menu' => (string) $row->nama_menu,
                'harga_jual' => (float) $row->harga_jual,
                'total_waste' => round((float) $row->total_waste, 2),
            ])
            ->values()
            ->all();

        $recommendations = DB::table('purchase_recommendations')
            ->join('ingredients', 'ingredients.ingredient_id', '=', 'purchase_recommendations.ingredient_id')
            ->orderByDesc('tanggal_evaluasi')
            ->limit(10)
            ->get([
                'recommendation_id',
                'purchase_recommendations.ingredient_id',
                'purchase_recommendations.purchase_plan_id',
                'ingredients.nama_bahan',
                'ingredients.satuan',
                'kebutuhan_siklus',
                'stok_layak_pakai',
                'jumlah_disarankan',
                'tanggal_evaluasi',
            ])
            ->map(function ($row) {
                return [
                    'recommendation_id' => (string) $row->recommendation_id,
                    'ingredient_id' => (string) $row->ingredient_id,
                    'purchase_plan_id' => $row->purchase_plan_id,
                    'nama_bahan' => (string) $row->nama_bahan,
                    'satuan' => (string) $row->satuan,
                    'kebutuhan_siklus' => (string) $row->kebutuhan_siklus,
                    'stok_layak_pakai' => (string) $row->stok_layak_pakai,
                    'jumlah_disarankan' => (string) $row->jumlah_disarankan,
                    'tanggal_evaluasi' => (string) $row->tanggal_evaluasi,
                ];
            })
            ->values()
            ->all();

        $usableBatches = DB::table('inventory_batches')
            ->join('ingredients', 'ingredients.ingredient_id', '=', 'inventory_batches.ingredient_id')
            ->where('inventory_batches.jumlah_stok', '>', 0)
            ->orderBy('inventory_batches.tanggal_kedaluwarsa')
            ->limit(30)
            ->get([
                'inventory_batches.batch_id',
                'inventory_batches.ingredient_id',
                'ingredients.nama_bahan',
                'inventory_batches.jumlah_stok',
                'ingredients.satuan',
                'inventory_batches.tanggal_kedaluwarsa',
            ]);

        $approvedPlans = DB::table('purchase_plans')
            ->where('status', 'DISETUJUI')
            ->orderByDesc('is_active')
            ->orderByDesc('tanggal_beli_disetujui')
            ->orderByDesc('id')
            ->limit(10)
            ->get([
                'id',
                'status',
                'is_active',
                'tanggal_evaluasi',
                'periode_mulai',
                'periode_selesai',
                'tanggal_beli_disarankan',
                'tanggal_beli_disetujui',
            ]);

        $notifications = $user instanceof User && $user->hasRole(Role::PURCHASING_STAFF)
            ? DB::table('user_notifications')
                ->where('penerima_id', $user->getAuthIdentifier())
                ->orderByDesc('created_at')
                ->limit(10)
                ->get(['id', 'pesan', 'sudah_dibaca', 'created_at'])
            : collect();

        return [
            'summary' => [
                'menus' => DB::table('menus')->where('status_aktif', true)->count(),
                'ingredients' => $totalIngredients,
                'availableIngredients' => $availableIngredients > 0 ? $availableIngredients : $totalIngredients,
                'lowStock' => $toPurchase,
                'expiringSoon' => $expiringSoonCount,
                'wasteThisMonth' => $wasteThisMonth,
                'wasteLastMonth' => $wasteLastMonth,
                'wasteToday' => $wasteToday,
                'ordersToday' => DB::table('orders')
                    ->where('status_pesanan', '!=', 'BATAL')
                    ->whereDate('tanggal_waktu', today())
                    ->count(),
                'ordersPending' => DB::table('orders')->whereIn('status_pesanan', ['MENUNGGU', 'DIPROSES'])->count(),
                'salesThisMonth' => $salesThisMonth,
                'salesLastMonth' => $salesLastMonth,
                'salesToday' => $salesToday,
                'wasteRate' => $wasteRate,
                'efficiency' => $efficiency,
                'suppliers' => DB::table('suppliers')->count(),
                'plansPending' => ($user instanceof User && $user->hasRole(Role::PURCHASING_STAFF))
                    ? 0
                    : DB::table('purchase_plans')->where('status', 'MENUNGGU')->count(),
            ],
            'expiringBatches' => DB::table('inventory_batches')
                ->join('ingredients', 'ingredients.ingredient_id', '=', 'inventory_batches.ingredient_id')
                ->where('inventory_batches.jumlah_stok', '>', 0)
                ->whereBetween('tanggal_kedaluwarsa', [today(), today()->addDays(7)])
                ->orderBy('tanggal_kedaluwarsa')
                ->limit(8)
                ->get([
                    'inventory_batches.batch_id',
                    'ingredients.nama_bahan',
                    'inventory_batches.jumlah_stok',
                    'ingredients.satuan',
                    'inventory_batches.tanggal_kedaluwarsa',
                ]),
            'usableBatches' => $usableBatches,
            'recommendations' => $recommendations,
            'approvedPlans' => $approvedPlans,
            'chartSeries' => $chartSeries,
            'chartSummary' => $chartSummary,
            'topWasteMenus' => $topWasteMenus,
            'notifications' => $notifications,
        ];
    }
}
