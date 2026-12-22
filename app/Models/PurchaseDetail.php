<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property string $purchase_detail_id
 * @property string $purchase_id
 * @property string $ingredient_id
 * @property string $jumlah
 * @property string|null $harga_satuan
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class PurchaseDetail extends Model
{
    protected $table = 'purchase_details';

    protected $primaryKey = 'purchase_detail_id';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'purchase_detail_id',
        'purchase_id',
        'ingredient_id',
        'jumlah',
        'harga_satuan',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'jumlah' => 'decimal:4',
            'harga_satuan' => 'decimal:2',
        ];
    }

    /** @return BelongsTo<Purchase, $this> */
    public function purchase(): BelongsTo
    {
        return $this->belongsTo(Purchase::class, 'purchase_id', 'purchase_id');
    }

    /** @return BelongsTo<Ingredient, $this> */
    public function ingredient(): BelongsTo
    {
        return $this->belongsTo(Ingredient::class, 'ingredient_id', 'ingredient_id');
    }

    public function hitungSubtotal(): float
    {
        return (float) $this->jumlah * (float) ($this->harga_satuan ?? 0);
    }

    public function getIngredient(): ?Ingredient
    {
        return $this->ingredient;
    }
}
