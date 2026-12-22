<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * @property string $waste_id
 * @property string $ingredient_id
 * @property string|null $batch_id
 * @property Carbon $tanggal
 * @property string $jumlah_terbuang
 * @property string $alasan
 * @property int|null $recorded_by
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class WasteRecord extends Model
{
    protected $table = 'waste_records';

    protected $primaryKey = 'waste_id';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'waste_id',
        'ingredient_id',
        'batch_id',
        'tanggal',
        'jumlah_terbuang',
        'alasan',
        'recorded_by',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'tanggal' => 'date',
            'jumlah_terbuang' => 'decimal:4',
        ];
    }

    /** @return BelongsTo<Ingredient, $this> */
    public function ingredient(): BelongsTo
    {
        return $this->belongsTo(Ingredient::class, 'ingredient_id', 'ingredient_id');
    }

    /** @return BelongsTo<InventoryBatch, $this> */
    public function inventoryBatch(): BelongsTo
    {
        return $this->belongsTo(InventoryBatch::class, 'batch_id', 'batch_id');
    }

    /** @return BelongsTo<User, $this> */
    public function recordedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }

    public function catatWaste(): void
    {
        DB::transaction(function (): void {
            if ($this->batch_id !== null) {
                $batch = $this->inventoryBatch()->lockForUpdate()->first();
                if ($batch) {
                    $batch->kurangiStok((float) $this->jumlah_terbuang);
                }
            }

            $this->save();
        });
    }

    public function getJumlahTerbuang(): float
    {
        return (float) $this->jumlah_terbuang;
    }
}
