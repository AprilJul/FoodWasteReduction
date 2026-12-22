<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request): Response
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

        $wasteThisMonth = (float) DB::table('waste_records')
            ->whereBetween('tanggal', [$startOfMonth->toDateString(), $endOfMonth->toDateString()])
            ->sum('jumlah_terbuang');

        $wasteLastMonth = (float) DB::table('waste_records')
            ->whereBetween('tanggal', [$startOfLastMonth->toDateString(), $endOfLastMonth->toDateString()])
            ->sum('jumlah_terbuang');

        $wasteToday = (float) DB::table('waste_records')
            ->whereDate('tanggal', today())
            ->sum('jumlah_terbuang');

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
            ->where('jumlah_stok', '>', 0)
            ->whereDate('tanggal_kedaluwarsa', '>=', today())
            ->sum('jumlah_stok');

        $purchasedThisMonth = (float) DB::table('purchase_details')
            ->join('purchases', 'purchases.purchase_id', '=', 'purchase_details.purchase_id')
            ->whereBetween('purchases.tanggal_pembelian', [$startOfMonth->toDateString(), $endOfMonth->toDateString()])
            ->sum('purchase_details.jumlah');

        $stockDenominator = max($totalUsableStock + $purchasedThisMonth + $wasteThisMonth, 0.0);
        $wasteRate = $stockDenominator > 0 ? round(($wasteThisMonth / $stockDenominator) * 100, 2) : 0.0;
        $efficiency = $stockDenominator > 0 ? round(max(0.0, min(100.0, 100.0 - $wasteRate)), 1) : 100.0;

        // Build daily actual vs prediction chart series for the current month (or last 14 days)
        $chartStart = $now->copy()->subDays(13)->startOfDay();
        $actualByDate = DB::table('order_details')
            ->join('orders', 'orders.order_id', '=', 'order_details.order_id')
            ->where('orders.status_pesanan', '!=', 'BATAL')
            ->whereBetween('orders.tanggal_waktu', [$chartStart, $now->copy()->endOfDay()])
            ->selectRaw('DATE(orders.tanggal_waktu) as tanggal, SUM(order_details.jumlah_porsi) as total_porsi')
            ->groupByRaw('DATE(orders.tanggal_waktu)')
            ->pluck('total_porsi', 'tanggal');

        $predByDate = DB::table('menu_predictions')
            ->whereBetween('tanggal_prediksi', [$chartStart->toDateString(), $now->toDateString()])
            ->selectRaw('tanggal_prediksi as tanggal, SUM(prediksi_porsi) as total_prediksi')
            ->groupBy('tanggal_prediksi')
            ->pluck('total_prediksi', 'tanggal');

        $chartSeries = [];
        for ($i = 13; $i >= 0; $i--) {
            $day = $now->copy()->subDays($i);
            $key = $day->toDateString();
            $chartSeries[] = [
                'date' => $key,
                'label' => $day->format('j M'),
                'aktual' => round((float) ($actualByDate[$key] ?? 0), 1),
                'prediksi' => round((float) ($predByDate[$key] ?? 0), 1),
            ];
        }

        // Top menus with potential food waste (waste linked through recipes or over-prediction)
        $topWasteMenus = DB::table('menus')
            ->leftJoin('recipe_details', 'recipe_details.menu_id', '=', 'menus.menu_id')
            ->leftJoin('waste_records', function ($join) use ($startOfMonth, $endOfMonth) {
                $join->on('waste_records.ingredient_id', '=', 'recipe_details.ingredient_id')
                    ->whereBetween('waste_records.tanggal', [$startOfMonth->toDateString(), $endOfMonth->toDateString()]);
            })
            ->where('menus.status_aktif', true)
            ->groupBy('menus.menu_id', 'menus.nama_menu', 'menus.harga_jual')
            ->select('menus.menu_id', 'menus.nama_menu', 'menus.harga_jual')
            ->selectRaw('COALESCE(SUM(waste_records.jumlah_terbuang), 0) as total_waste')
            ->orderByDesc('total_waste')
            ->orderBy('menus.nama_menu')
            ->limit(5)
            ->get()
            ->map(fn ($row) => [
                'menu_id' => (string) $row->menu_id,
                'nama_menu' => (string) $row->nama_menu,
                'harga_jual' => (float) $row->harga_jual,
                'total_waste' => round((float) $row->total_waste, 1),
            ])
            ->values()
            ->all();

        // Latest unit prices per ingredient for purchase cost estimates
        $latestUnitPrices = DB::table('purchase_details')
            ->whereNotNull('harga_satuan')
            ->orderByDesc('created_at')
            ->get(['ingredient_id', 'harga_satuan'])
            ->unique('ingredient_id')
            ->pluck('harga_satuan', 'ingredient_id');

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
            ->map(function ($row) use ($latestUnitPrices) {
                $unitPrice = (float) ($latestUnitPrices[$row->ingredient_id] ?? 0);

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
                    'estimasi_biaya' => round((float) $row->jumlah_disarankan * $unitPrice, 0),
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

        $notifications = DB::table('user_notifications')
            ->where('penerima_id', $request->user()?->id)
            ->orderByDesc('created_at')
            ->limit(10)
            ->get(['id', 'pesan', 'sudah_dibaca', 'created_at']);

        return Inertia::render('dashboard', [
            'summary' => [
                'menus' => DB::table('menus')->where('status_aktif', true)->count(),
                'ingredients' => $totalIngredients,
                'availableIngredients' => $availableIngredients > 0 ? $availableIngredients : $totalIngredients,
                'lowStock' => $toPurchase,
                'expiringSoon' => $expiringSoonCount,
                'wasteThisMonth' => $wasteThisMonth,
                'wasteLastMonth' => $wasteLastMonth,
                'wasteToday' => $wasteToday,
                'ordersToday' => DB::table('orders')->whereDate('tanggal_waktu', today())->count(),
                'ordersPending' => DB::table('orders')->whereIn('status_pesanan', ['MENUNGGU', 'DIPROSES'])->count(),
                'salesThisMonth' => $salesThisMonth,
                'salesLastMonth' => $salesLastMonth,
                'salesToday' => $salesToday,
                'wasteRate' => $wasteRate,
                'efficiency' => $efficiency,
                'suppliers' => DB::table('suppliers')->count(),
                'plansPending' => DB::table('purchase_plans')->where('status', 'MENUNGGU')->count(),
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
            'chartSeries' => $chartSeries,
            'topWasteMenus' => $topWasteMenus,
            'notifications' => $notifications,
        ]);
    }
}
