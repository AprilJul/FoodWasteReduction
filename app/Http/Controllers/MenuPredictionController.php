<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class MenuPredictionController extends Controller
{
    public function run(Request $request, string $menuId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER) || $request->user()->hasRole(Role::PURCHASING_STAFF), 403);
        $data = $request->validate([
            'prediction_id' => ['required', 'string', 'size:16', 'regex:/^MPR\d{13}$/', 'unique:menu_predictions,prediction_id'],
            'tanggal' => ['required', 'date', 'after_or_equal:today'], 'alpha' => ['required', 'numeric', 'gt:0', 'lte:1'],
        ]);
        $menu = DB::table('menus')->where('menu_id', $menuId)->where('status_aktif', true)->first();
        abort_unless($menu !== null, 404, 'Menu tidak ditemukan atau tidak aktif.');

        $target = CarbonImmutable::parse($data['tanggal']);
        $start = $target->subDays(55)->startOfDay();
        $sales = DB::table('order_details')->join('orders', 'orders.order_id', '=', 'order_details.order_id')
            ->where('order_details.menu_id', $menuId)->where('orders.status_pesanan', 'SELESAI')
            ->whereBetween('orders.tanggal_waktu', [$start, $target->endOfDay()])
            ->selectRaw('DATE(orders.tanggal_waktu) as tanggal, SUM(order_details.jumlah_porsi) as porsi')
            ->groupByRaw('DATE(orders.tanggal_waktu)')->pluck('porsi', 'tanggal');

        if ($sales->isEmpty()) {
            throw ValidationException::withMessages(['history' => 'Belum ada penjualan selesai untuk menu ini.']);
        }

        $alpha = (float) $data['alpha'];
        $level = null;
        $weekdayTotals = array_fill(0, 7, 0.0);
        $weekdayCounts = array_fill(0, 7, 0);
        $total = 0.0;
        for ($date = $start; $date->lt($target); $date = $date->addDay()) {
            $actual = (float) ($sales[$date->toDateString()] ?? 0);
            $level = $level === null ? $actual : $alpha * $actual + (1 - $alpha) * $level;
            $weekdayTotals[$date->dayOfWeek] += $actual;
            $weekdayCounts[$date->dayOfWeek]++;
            $total += $actual;
        }
        $overallDailyAverage = $total / 56;
        $targetWeekday = $target->dayOfWeek;
        $weekdayAverage = $weekdayCounts[$targetWeekday] ? $weekdayTotals[$targetWeekday] / $weekdayCounts[$targetWeekday] : $overallDailyAverage;
        $weekdayIndex = $overallDailyAverage > 0 ? $weekdayAverage / $overallDailyAverage : 1.0;
        $prediction = max(0, (float) $level * $weekdayIndex);

        $saved = DB::transaction(function () use ($data, $menuId, $target, $level, $weekdayIndex, $prediction, $request): array {
            $existing = DB::table('menu_predictions')
                ->where('menu_id', $menuId)
                ->whereDate('tanggal_prediksi', $target->toDateString())
                ->lockForUpdate()
                ->first();

            if ($existing !== null) {
                DB::table('menu_predictions')
                    ->where('prediction_id', $existing->prediction_id)
                    ->update([
                        'level_permintaan' => $level,
                        'indeks_hari' => $weekdayIndex,
                        'prediksi_porsi' => $prediction,
                        'triggered_by' => $request->user()->id,
                        'updated_at' => now(),
                    ]);

                return [
                    'record' => DB::table('menu_predictions')->where('prediction_id', $existing->prediction_id)->first(),
                    'updated' => true,
                ];
            }

            DB::table('menu_predictions')->insert([
                'prediction_id' => $data['prediction_id'],
                'menu_id' => $menuId,
                'tanggal_prediksi' => $target->toDateString(),
                'level_permintaan' => $level,
                'indeks_hari' => $weekdayIndex,
                'prediksi_porsi' => $prediction,
                'triggered_by' => $request->user()->id,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return [
                'record' => DB::table('menu_predictions')->where('prediction_id', $data['prediction_id'])->first(),
                'updated' => false,
            ];
        });

        return response()->json([
            'prediction' => $saved['record'],
            'ingredient_requirements' => $this->ingredientRequirements($menuId, $prediction),
            'updated' => $saved['updated'],
        ], $saved['updated'] ? 200 : 201);
    }

    /** @return array<int, array{ingredient_id: string, nama_bahan: string, jumlah: float, satuan: string}> */
    public function ingredientRequirements(string $menuId, ?float $predictedServings = null): array
    {
        $prediction = $predictedServings ?? (float) DB::table('menu_predictions')->where('menu_id', $menuId)->orderByDesc('tanggal_prediksi')->value('prediksi_porsi');

        return DB::table('recipe_details')->join('ingredients', 'ingredients.ingredient_id', '=', 'recipe_details.ingredient_id')
            ->where('recipe_details.menu_id', $menuId)->get(['recipe_details.ingredient_id', 'ingredients.nama_bahan', 'ingredients.satuan', 'ingredients.faktor_susut', 'recipe_details.jumlah_per_porsi'])
            ->map(fn ($recipe) => ['ingredient_id' => (string) $recipe->ingredient_id, 'nama_bahan' => (string) $recipe->nama_bahan,
                'jumlah' => $prediction * (float) $recipe->jumlah_per_porsi * (1 + (float) $recipe->faktor_susut), 'satuan' => (string) $recipe->satuan])
            ->values()->all();
    }

    public function mape(Request $request, string $predictionId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER) || $request->user()->hasRole(Role::PURCHASING_STAFF), 403);
        $data = $request->validate(['penjualan_aktual' => ['required', 'integer', 'min:0']]);
        $prediction = DB::table('menu_predictions')->where('prediction_id', $predictionId)->firstOrFail();
        if ((int) $data['penjualan_aktual'] === 0) {
            throw ValidationException::withMessages(['penjualan_aktual' => 'MAPE tidak terdefinisi saat penjualan aktual bernilai nol.']);
        }
        $mape = abs(((int) $data['penjualan_aktual'] - (float) $prediction->prediksi_porsi) / (int) $data['penjualan_aktual']) * 100;

        return response()->json(['prediction_id' => $predictionId, 'mape' => $mape, 'unit' => 'percent']);
    }

    public function convertRequirements(Request $request, string $predictionId): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::MANAGER) || $request->user()->hasRole(Role::PURCHASING_STAFF), 403);
        $prediction = DB::table('menu_predictions')->where('prediction_id', $predictionId)->firstOrFail();

        return response()->json(['prediction_id' => $predictionId,
            'ingredient_requirements' => $this->ingredientRequirements($prediction->menu_id, (float) $prediction->prediksi_porsi)]);
    }
}
