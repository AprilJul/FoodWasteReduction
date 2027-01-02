<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

/**
 * @property string $prediction_id
 * @property string $menu_id
 * @property Carbon $tanggal_prediksi
 * @property float $level_permintaan
 * @property float $indeks_hari
 * @property float $prediksi_porsi
 * @property int|null $triggered_by
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class MenuPrediction extends Model
{
    protected $table = 'menu_predictions';

    protected $primaryKey = 'prediction_id';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'prediction_id',
        'menu_id',
        'tanggal_prediksi',
        'level_permintaan',
        'indeks_hari',
        'prediksi_porsi',
        'triggered_by',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'tanggal_prediksi' => 'date',
            'level_permintaan' => 'float',
            'indeks_hari' => 'float',
            'prediksi_porsi' => 'float',
        ];
    }

    /** @return BelongsTo<Menu, $this> */
    public function menu(): BelongsTo
    {
        return $this->belongsTo(Menu::class, 'menu_id', 'menu_id');
    }

    /** @return BelongsTo<User, $this> */
    public function triggeredBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'triggered_by');
    }

    public function jalankanPrediksi(CarbonInterface|string $tanggal, float $alpha = 0.3): float
    {
        $target = CarbonImmutable::parse($tanggal);
        $start = $target->subDays(56)->startOfDay();
        $end = $target->subDay()->endOfDay();

        $sales = DB::table('order_details')
            ->join('orders', 'orders.order_id', '=', 'order_details.order_id')
            ->where('order_details.menu_id', $this->menu_id)
            ->where('orders.status_pesanan', 'SELESAI')
            ->whereBetween('orders.tanggal_waktu', [$start, $end])
            ->selectRaw('DATE(orders.tanggal_waktu) as tanggal, SUM(order_details.jumlah_porsi) as porsi')
            ->groupByRaw('DATE(orders.tanggal_waktu)')
            ->pluck('porsi', 'tanggal');

        $level = null;
        $weekdayTotals = array_fill(0, 7, 0.0);
        $weekdayCounts = array_fill(0, 7, 0);
        $total = 0.0;
        $daysCounted = 0;
        $hasStarted = false;

        for ($date = $start; $date->lt($target); $date = $date->addDay()) {
            if (SpecialDay::isSpecialDay($date)) {
                continue;
            }

            $actual = (float) ($sales[$date->toDateString()] ?? 0);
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
        $shrinkWeight = $targetWeekdayCount / ($targetWeekdayCount + 2.0);
        $weekdayIndex = (1.0 - $shrinkWeight) * 1.0 + $shrinkWeight * $rawWeekdayIndex;
        $prediction = max(0.0, $level * $weekdayIndex);

        $this->tanggal_prediksi = Carbon::parse($target->toDateString());
        $this->level_permintaan = $level;
        $this->indeks_hari = $weekdayIndex;
        $this->prediksi_porsi = $prediction;

        return $prediction;
    }

    /** @return array<string, float> */
    public function konversiKebutuhanBahan(): array
    {
        $menu = $this->menu()->with('daftarResep.ingredient')->first();
        if (! $menu) {
            return [];
        }

        $requirements = [];
        foreach ($menu->daftarResep as $recipe) {
            $ingredient = $recipe->ingredient;
            if (! $ingredient) {
                continue;
            }

            $requirements[$ingredient->ingredient_id] = (float) $this->prediksi_porsi
                * (float) $recipe->jumlah_per_porsi
                * (1 + (float) $ingredient->faktor_susut);
        }

        return $requirements;
    }

    public function hitungMape(int $penjualanAktual): float
    {
        if ($penjualanAktual === 0) {
            throw new InvalidArgumentException('MAPE tidak terdefinisi saat penjualan aktual bernilai nol.');
        }

        return abs(($penjualanAktual - (float) $this->prediksi_porsi) / $penjualanAktual) * 100;
    }
}
