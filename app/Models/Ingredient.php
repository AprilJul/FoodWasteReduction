<?php

namespace App\Models;

use Carbon\CarbonInterface;
use DomainException;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * @property string $ingredient_id
 * @property string $nama_bahan
 * @property string $satuan
 * @property int $umur_simpan_hari
 * @property string $faktor_susut
 * @property string|null $ukuran_kemasan
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class Ingredient extends Model
{
    protected $table = 'ingredients';

    protected $primaryKey = 'ingredient_id';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'ingredient_id',
        'nama_bahan',
        'satuan',
        'umur_simpan_hari',
        'faktor_susut',
        'ukuran_kemasan',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'umur_simpan_hari' => 'integer',
            'faktor_susut' => 'decimal:4',
            'ukuran_kemasan' => 'decimal:4',
        ];
    }

    /** @return HasMany<InventoryBatch, $this> */
    public function daftarBatch(): HasMany
    {
        return $this->hasMany(InventoryBatch::class, 'ingredient_id', 'ingredient_id');
    }

    /** @return HasMany<WasteRecord, $this> */
    public function daftarWaste(): HasMany
    {
        return $this->hasMany(WasteRecord::class, 'ingredient_id', 'ingredient_id');
    }

    /** @return HasMany<RecipeDetail, $this> */
    public function recipeDetails(): HasMany
    {
        return $this->hasMany(RecipeDetail::class, 'ingredient_id', 'ingredient_id');
    }

    /** @return HasMany<PurchaseRecommendation, $this> */
    public function purchaseRecommendations(): HasMany
    {
        return $this->hasMany(PurchaseRecommendation::class, 'ingredient_id', 'ingredient_id');
    }

    /** @return HasMany<PurchaseDetail, $this> */
    public function purchaseDetails(): HasMany
    {
        return $this->hasMany(PurchaseDetail::class, 'ingredient_id', 'ingredient_id');
    }

    public function tambahBatch(InventoryBatch $batch): void
    {
        $this->daftarBatch()->save($batch);
    }

    public function hitungStokLayakPakai(CarbonInterface|string|null $tanggalAcuan = null): float
    {
        $date = $tanggalAcuan instanceof CarbonInterface
            ? $tanggalAcuan->toDateString()
            : ($tanggalAcuan !== null ? Carbon::parse($tanggalAcuan)->toDateString() : today()->toDateString());

        return (float) $this->daftarBatch()
            ->whereDate('tanggal_kedaluwarsa', '>=', $date)
            ->sum('jumlah_stok');
    }

    public function kurangiStokFefo(float $jumlah, CarbonInterface|string|null $tanggalAcuan = null): void
    {
        $date = $tanggalAcuan instanceof CarbonInterface
            ? $tanggalAcuan->toDateString()
            : ($tanggalAcuan !== null ? Carbon::parse($tanggalAcuan)->toDateString() : today()->toDateString());

        DB::transaction(function () use ($jumlah, $date): void {
            $remaining = $jumlah;
            $batches = $this->daftarBatch()
                ->whereDate('tanggal_kedaluwarsa', '>=', $date)
                ->orderBy('tanggal_kedaluwarsa')
                ->orderBy('tanggal_masuk')
                ->lockForUpdate()
                ->get();

            if ((float) $batches->sum('jumlah_stok') + 0.00001 < $remaining) {
                throw new DomainException("Stok layak pakai bahan {$this->ingredient_id} tidak mencukupi.");
            }

            foreach ($batches as $batch) {
                $take = min($remaining, (float) $batch->jumlah_stok);
                if ($take > 0) {
                    $batch->kurangiStok($take);
                }
                $remaining -= $take;
                if ($remaining <= 0.00001) {
                    break;
                }
            }
        });
    }

    /** @return Collection<int, InventoryBatch> */
    public function getBatchFefo(CarbonInterface|string|null $tanggalAcuan = null): Collection
    {
        $date = $tanggalAcuan instanceof CarbonInterface
            ? $tanggalAcuan->toDateString()
            : ($tanggalAcuan !== null ? Carbon::parse($tanggalAcuan)->toDateString() : today()->toDateString());

        return $this->daftarBatch()
            ->whereDate('tanggal_kedaluwarsa', '>=', $date)
            ->orderBy('tanggal_kedaluwarsa')
            ->orderBy('tanggal_masuk')
            ->get();
    }
}
