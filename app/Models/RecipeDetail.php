<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property string $recipe_detail_id
 * @property string $menu_id
 * @property string $ingredient_id
 * @property string $jumlah_per_porsi
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class RecipeDetail extends Model
{
    protected $table = 'recipe_details';

    protected $primaryKey = 'recipe_detail_id';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'recipe_detail_id',
        'menu_id',
        'ingredient_id',
        'jumlah_per_porsi',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'jumlah_per_porsi' => 'decimal:4',
        ];
    }

    /** @return BelongsTo<Menu, $this> */
    public function menu(): BelongsTo
    {
        return $this->belongsTo(Menu::class, 'menu_id', 'menu_id');
    }

    /** @return BelongsTo<Ingredient, $this> */
    public function ingredient(): BelongsTo
    {
        return $this->belongsTo(Ingredient::class, 'ingredient_id', 'ingredient_id');
    }

    public function hitungKebutuhanBahan(int $jumlahPorsi): float
    {
        return (float) $this->jumlah_per_porsi * $jumlahPorsi;
    }

    public function getIngredient(): ?Ingredient
    {
        return $this->ingredient;
    }
}
