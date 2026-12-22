<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property string $menu_id
 * @property string $nama_menu
 * @property string $harga_jual
 * @property bool $status_aktif
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class Menu extends Model
{
    protected $table = 'menus';

    protected $primaryKey = 'menu_id';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'menu_id',
        'nama_menu',
        'harga_jual',
        'status_aktif',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'harga_jual' => 'decimal:2',
            'status_aktif' => 'boolean',
        ];
    }

    /** @return HasMany<RecipeDetail, $this> */
    public function daftarResep(): HasMany
    {
        return $this->hasMany(RecipeDetail::class, 'menu_id', 'menu_id');
    }

    /** @return HasMany<MenuPrediction, $this> */
    public function daftarPrediksi(): HasMany
    {
        return $this->hasMany(MenuPrediction::class, 'menu_id', 'menu_id');
    }

    /** @return HasMany<OrderDetail, $this> */
    public function orderDetails(): HasMany
    {
        return $this->hasMany(OrderDetail::class, 'menu_id', 'menu_id');
    }

    public function tambahResep(RecipeDetail $detail): void
    {
        $this->daftarResep()->save($detail);
    }

    /** @return Collection<int, RecipeDetail> */
    public function getDaftarResep(): Collection
    {
        return $this->daftarResep()->with('ingredient')->get();
    }

    public function isAktif(): bool
    {
        return (bool) $this->status_aktif;
    }
}
