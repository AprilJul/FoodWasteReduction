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
        $start = $target->subDays(56)->startOfDay();
        $end = $target->subDay()->endOfDay();

        $sales = DB::table('order_details')
            ->join('orders', 'orders.order_id', '=', 'order_details.order_id')
            ->where('order_details.menu_id', $menu->menu_id)
            ->where('orders.status_pesanan', 'SELESAI')
            ->whereBetween('orders.tanggal_waktu', [$start, $end])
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
        $hasStarted = false;

        for ($date = $start; $date->lt($target); $date = $date->addDay()) {
            $dateString = $date->toDateString();
            if ($specialDates->has($dateString)) {
                continue;
            }

            $actual = (float) ($sales[$dateString] ?? 0);
            if (! $hasStarted) {
                if ($actual <= 0.0) {
                    continue;
                }
                $hasStarted = true;
            }

            $level = $level === null ? $actual : $alpha * $actual + (1 - $alpha) * $level;
            $weekdayTotals[$date->dayOfWeek] += $actual;
            $weekdayCounts[$date->dayOfWeek]++;
            $total += $actual;
            $daysCounted++;
        }

        if ($daysCounted === 0 || $level === null) {
            throw ValidationException::withMessages([
                'history' => 'Belum ada penjualan selesai di luar hari khusus untuk menu ini.',
            ]);
        }

        $overallDailyAverage = $total / $daysCounted;
        $targetWeekday = $target->dayOfWeek;
        $targetWeekdayCount = $weekdayCounts[$targetWeekday];
        $weekdayAverage = $targetWeekdayCount > 0
            ? $weekdayTotals[$targetWeekday] / $targetWeekdayCount
            : $overallDailyAverage;
        $rawWeekdayIndex = $overallDailyAverage > 0 ? $weekdayAverage / $overallDailyAverage : 1.0;
        // Shrink weekday index toward 1.0 when sample size for that weekday is small to avoid overfitting.
        $shrinkWeight = $targetWeekdayCount / ($targetWeekdayCount + 2.0);
        $weekdayIndex = (1.0 - $shrinkWeight) * 1.0 + $shrinkWeight * $rawWeekdayIndex;
        $prediction = max(0.0, $level * $weekdayIndex);

        return new PredictionResult(
            levelPermintaan: $level,
            indeksHari: $weekdayIndex,
            prediksiPorsi: $prediction,
            source: 'baseline',
            baselinePrediksiPorsi: $prediction,
            reasoning: 'Dihitung dari tren penjualan aktif (hingga 56 hari terakhir) dengan penyesuaian pola hari dalam seminggu.',
            model: 'exponential-smoothing',
        );
    }
}
