<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property Carbon $tanggal
 * @property string $keterangan
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class SpecialDay extends Model
{
    protected $table = 'special_days';

    protected $fillable = [
        'tanggal',
        'keterangan',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'tanggal' => 'date',
        ];
    }

    public static function isSpecialDay(CarbonInterface|string $tanggal): bool
    {
        $date = $tanggal instanceof CarbonInterface
            ? $tanggal->toDateString()
            : Carbon::parse($tanggal)->toDateString();

        return static::query()->whereDate('tanggal', $date)->exists();
    }
}
