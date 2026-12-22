<?php

namespace App\Models;

use Carbon\CarbonInterface;
use DomainException;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property string $batch_id
 * @property string $ingredient_id
 * @property string $jumlah_stok
 * @property Carbon $tanggal_kedaluwarsa
 * @property Carbon $tanggal_masuk
 * @property int|null $recorded_by
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class InventoryBatch extends Model
{
    protected $table = 'inventory_batches';

    protected $primaryKey = 'batch_id';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'batch_id',
        'ingredient_id',
        'jumlah_stok',
        'tanggal_kedaluwarsa',
        'tanggal_masuk',
        'recorded_by',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'jumlah_stok' => 'decimal:4',
            'tanggal_kedaluwarsa' => 'date',
            'tanggal_masuk' => 'date',
        ];
    }

    /** @return BelongsTo<Ingredient, $this> */
    public function ingredient(): BelongsTo
    {
        return $this->belongsTo(Ingredient::class, 'ingredient_id', 'ingredient_id');
    }

    /** @return BelongsTo<User, $this> */
    public function recordedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }

    /** @return HasMany<WasteRecord, $this> */
    public function wasteRecords(): HasMany
    {
        return $this->hasMany(WasteRecord::class, 'batch_id', 'batch_id');
    }

    public function kurangiStok(float $jumlah): void
    {
        if ($jumlah <= 0) {
            throw new DomainException('Jumlah pengurangan stok harus lebih dari nol.');
        }

        if ((float) $this->jumlah_stok + 0.00001 < $jumlah) {
            throw new DomainException("Stok batch {$this->batch_id} tidak mencukupi.");
        }

        $this->jumlah_stok = (string) max(0.0, (float) $this->jumlah_stok - $jumlah);
        $this->save();
    }

    public function isLayakPakai(CarbonInterface|string|null $tanggalAcuan = null): bool
    {
        $date = $tanggalAcuan instanceof CarbonInterface
            ? $tanggalAcuan->toDateString()
            : ($tanggalAcuan !== null ? Carbon::parse($tanggalAcuan)->toDateString() : today()->toDateString());

        return $this->tanggal_kedaluwarsa->toDateString() >= $date && (float) $this->jumlah_stok > 0;
    }

    public function getTanggalKedaluwarsa(): Carbon
    {
        return $this->tanggal_kedaluwarsa;
    }
}
