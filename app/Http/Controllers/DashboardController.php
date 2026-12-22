<?php

namespace App\Http\Controllers;

use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(): Response
    {
        $latestEvaluation = DB::table('purchase_recommendations')->max('tanggal_evaluasi');
        $toPurchase = $latestEvaluation
            ? DB::table('purchase_recommendations')->whereDate('tanggal_evaluasi', $latestEvaluation)
                ->where('jumlah_disarankan', '>', 0)->distinct()->count('ingredient_id')
            : 0;

        return Inertia::render('dashboard', [
            'summary' => [
                'menus' => DB::table('menus')->where('status_aktif', true)->count(),
                'ingredients' => DB::table('ingredients')->count(),
                'lowStock' => $toPurchase,
                'wasteThisMonth' => (float) DB::table('waste_records')->whereBetween('tanggal', [now()->startOfMonth(), now()->endOfMonth()])->sum('jumlah_terbuang'),
            ],
            'expiringBatches' => DB::table('inventory_batches')
                ->join('ingredients', 'ingredients.ingredient_id', '=', 'inventory_batches.ingredient_id')
                ->whereBetween('tanggal_kedaluwarsa', [today(), today()->addDays(7)])
                ->orderBy('tanggal_kedaluwarsa')->limit(8)
                ->get(['inventory_batches.batch_id', 'ingredients.nama_bahan', 'inventory_batches.jumlah_stok', 'ingredients.satuan', 'inventory_batches.tanggal_kedaluwarsa']),
            'recommendations' => DB::table('purchase_recommendations')
                ->join('ingredients', 'ingredients.ingredient_id', '=', 'purchase_recommendations.ingredient_id')
                ->orderByDesc('tanggal_evaluasi')->limit(8)
                ->get(['recommendation_id', 'ingredients.nama_bahan', 'ingredients.satuan', 'jumlah_disarankan', 'tanggal_evaluasi']),
        ]);
    }
}
