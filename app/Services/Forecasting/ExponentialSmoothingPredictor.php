<?php

namespace App\Services\Forecasting;

use App\Contracts\MenuPredictorInterface;
use App\DTO\PredictionResult;
use App\Models\Menu;
use App\Models\SpecialDay;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class ExponentialSmoothingPredictor implements MenuPredictorInterface
{
    public function predict(Menu $menu, CarbonInterface $targetDate, float $alpha = 0.3): PredictionResult
    {
        $target = CarbonImmutable::parse($targetDate);
        $start = $target->subDays(55)->startOfDay();

        $sales = DB::table('order_details')
            ->join('orders', 'orders.order_id', '=', 'order_details.order_id')
            ->where('order_details.menu_id', $menu->menu_id)
            ->where('orders.status_pesanan', 'SELESAI')
            ->whereBetween('orders.tanggal_waktu', [$start, $target->endOfDay()])
            ->selectRaw('DATE(orders.tanggal_waktu) as tanggal, SUM(order_details.jumlah_porsi) as porsi')
            ->groupByRaw('DATE(orders.tanggal_waktu)')
            ->pluck('porsi', 'tanggal');

        if ($sales->isEmpty()) {
            throw ValidationException::withMessages([
                'history' => 'Belum ada penjualan selesai untuk menu ini.',
            ]);
        }

        $specialDates = SpecialDay::query()
            ->whereBetween('tanggal', [$start->toDateString(), $target->toDateString()])
            ->pluck('tanggal')
            ->map(fn ($date): string => CarbonImmutable::parse((string) $date)->toDateString())
            ->flip();

        $level = null;
        $weekdayTotals = array_fill(0, 7, 0.0);
        $weekdayCounts = array_fill(0, 7, 0);
        $total = 0.0;
        $daysCounted = 0;

        for ($date = $start; $date->lt($target); $date = $date->addDay()) {
            $dateString = $date->toDateString();
            if ($specialDates->has($dateString)) {
                continue;
            }

            $actual = (float) ($sales[$dateString] ?? 0);
            $level = $level === null ? $actual : $alpha * $actual + (1 - $alpha) * $level;
            $weekdayTotals[$date->dayOfWeek] += $actual;
            $weekdayCounts[$date->dayOfWeek]++;
            $total += $actual;
            $daysCounted++;
        }

        $overallDailyAverage = $daysCounted > 0 ? $total / $daysCounted : 0.0;
        $targetWeekday = $target->dayOfWeek;
        $weekdayAverage = $weekdayCounts[$targetWeekday] > 0
            ? $weekdayTotals[$targetWeekday] / $weekdayCounts[$targetWeekday]
            : $overallDailyAverage;
        $weekdayIndex = $overallDailyAverage > 0 ? $weekdayAverage / $overallDailyAverage : 1.0;
        $prediction = max(0.0, (float) ($level ?? 0.0) * $weekdayIndex);

        return new PredictionResult(
            levelPermintaan: (float) ($level ?? 0.0),
            indeksHari: $weekdayIndex,
            prediksiPorsi: $prediction,
            source: 'baseline',
            baselinePrediksiPorsi: $prediction,
            reasoning: 'Dihitung dengan Single Exponential Smoothing dan indeks hari dari histori 56 hari.',
            model: 'exponential-smoothing',
        );
    }
}
