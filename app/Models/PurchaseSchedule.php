<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $schedule_id
 * @property string $hari_pembelian
 * @property int $panjang_siklus_hari
 * @property bool $aktif
 * @property int|null $managed_by
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class PurchaseSchedule extends Model
{
    protected $table = 'purchase_schedules';

    protected $primaryKey = 'schedule_id';

    protected $fillable = [
        'hari_pembelian',
        'panjang_siklus_hari',
        'aktif',
        'managed_by',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'panjang_siklus_hari' => 'integer',
            'aktif' => 'boolean',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function managedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'managed_by');
    }

    /** @return HasMany<PurchaseRecommendation, $this> */
    public function purchaseRecommendations(): HasMany
    {
        return $this->hasMany(PurchaseRecommendation::class, 'schedule_id', 'schedule_id');
    }

    public function aturHariTinjau(string $hari): void
    {
        $this->hari_pembelian = strtoupper(trim($hari));
        $this->save();
    }

    public function setAktif(bool $aktif): void
    {
        $this->aktif = $aktif;
        $this->save();
    }

    public function hitungRentangSiklus(): int
    {
        return (int) $this->panjang_siklus_hari;
    }
}
