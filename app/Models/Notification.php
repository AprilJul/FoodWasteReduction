<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $penerima_id
 * @property int|null $purchase_plan_id
 * @property string $pesan
 * @property bool $sudah_dibaca
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class Notification extends Model
{
    protected $table = 'user_notifications';

    protected $fillable = [
        'penerima_id',
        'purchase_plan_id',
        'pesan',
        'sudah_dibaca',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'sudah_dibaca' => 'boolean',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function penerima(): BelongsTo
    {
        return $this->belongsTo(User::class, 'penerima_id');
    }

    /** @return BelongsTo<PurchasePlan, $this> */
    public function purchasePlan(): BelongsTo
    {
        return $this->belongsTo(PurchasePlan::class, 'purchase_plan_id');
    }

    public function tandaiDibaca(): void
    {
        $this->sudah_dibaca = true;
        $this->save();
    }

    public function isSudahDibaca(): bool
    {
        return (bool) $this->sudah_dibaca;
    }
}
