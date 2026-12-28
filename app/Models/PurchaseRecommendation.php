<?php

namespace App\Models;

use App\Enums\PurchasePlanStatus;
use DomainException;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * @property string $recommendation_id
 * @property string $ingredient_id
 * @property int $schedule_id
 * @property int|null $purchase_plan_id
 * @property Carbon $tanggal_evaluasi
 * @property string $kebutuhan_siklus
 * @property string $safety_stock
 * @property string $target_stock
 * @property string $stok_layak_pakai
 * @property string $jumlah_disarankan
 * @property string|null $jumlah_disetujui
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class PurchaseRecommendation extends Model
{
    protected $table = 'purchase_recommendations';

    protected $primaryKey = 'recommendation_id';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'recommendation_id',
        'ingredient_id',
        'schedule_id',
        'purchase_plan_id',
        'tanggal_evaluasi',
        'kebutuhan_siklus',
        'safety_stock',
        'target_stock',
        'stok_layak_pakai',
        'jumlah_disarankan',
        'jumlah_disetujui',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'tanggal_evaluasi' => 'date',
            'kebutuhan_siklus' => 'decimal:4',
            'safety_stock' => 'decimal:4',
            'target_stock' => 'decimal:4',
            'stok_layak_pakai' => 'decimal:4',
            'jumlah_disarankan' => 'decimal:4',
            'jumlah_disetujui' => 'decimal:4',
        ];
    }

    /** @return BelongsTo<PurchasePlan, $this> */
    public function purchasePlan(): BelongsTo
    {
        return $this->belongsTo(PurchasePlan::class, 'purchase_plan_id');
    }

    /** @return BelongsTo<Ingredient, $this> */
    public function ingredient(): BelongsTo
    {
        return $this->belongsTo(Ingredient::class, 'ingredient_id', 'ingredient_id');
    }

    /** @return BelongsTo<PurchaseSchedule, $this> */
    public function schedule(): BelongsTo
    {
        return $this->belongsTo(PurchaseSchedule::class, 'schedule_id', 'schedule_id');
    }

    public function ubahJumlahDisetujui(float $jumlahBaru): void
    {
        if ($jumlahBaru < 0) {
            throw new DomainException('Jumlah disetujui tidak boleh negatif.');
        }

        DB::transaction(function () use ($jumlahBaru): void {
            /** @var self $recommendation */
            $recommendation = self::query()->whereKey($this->getKey())->lockForUpdate()->firstOrFail();
            $plan = $recommendation->purchasePlan;
            if (! $plan || $plan->status !== PurchasePlanStatus::MENUNGGU) {
                throw new DomainException('Jumlah hanya dapat diubah selama purchase plan menunggu persetujuan.');
            }

            $recommendation->jumlah_disetujui = (string) $jumlahBaru;
            $recommendation->save();
        });

        $this->refresh();
    }

    public function hitungSelisihRelatif(): float
    {
        $recommended = (float) $this->jumlah_disarankan;
        $approved = $this->jumlah_disetujui !== null ? (float) $this->jumlah_disetujui : $recommended;

        if ($recommended <= 0.0) {
            return $approved > 0.0 ? 100.0 : 0.0;
        }

        return abs($approved - $recommended) / $recommended * 100.0;
    }

    public static function calculateRelativeDifference(float $recommended, ?float $approved): ?float
    {
        if ($approved === null) {
            return null;
        }

        if ($recommended == 0.0) {
            return $approved == 0.0 ? 0.0 : null;
        }

        return abs($approved - $recommended) / $recommended * 100.0;
    }

    public function getJumlahDisarankan(): float
    {
        return (float) $this->jumlah_disarankan;
    }

    /** @param array<string, mixed> $attributes */
    public static function buatRekomendasi(array $attributes): self
    {
        return DB::transaction(function () use ($attributes): self {
            $schedule = PurchaseSchedule::query()
                ->whereKey($attributes['schedule_id'])
                ->where('aktif', true)
                ->lockForUpdate()
                ->first();

            if (! $schedule) {
                throw new DomainException('Jadwal pembelian tidak aktif.');
            }

            $attributes['target_stock'] = (float) $attributes['kebutuhan_siklus'] + (float) $attributes['safety_stock'];

            return self::query()->create($attributes);
        });
    }
}
