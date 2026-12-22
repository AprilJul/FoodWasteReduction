<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property string $order_detail_id
 * @property string $order_id
 * @property string $menu_id
 * @property int $jumlah_porsi
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class OrderDetail extends Model
{
    protected $table = 'order_details';

    protected $primaryKey = 'order_detail_id';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'order_detail_id',
        'order_id',
        'menu_id',
        'jumlah_porsi',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'jumlah_porsi' => 'integer',
        ];
    }

    /** @return BelongsTo<Order, $this> */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'order_id', 'order_id');
    }

    /** @return BelongsTo<Menu, $this> */
    public function menu(): BelongsTo
    {
        return $this->belongsTo(Menu::class, 'menu_id', 'menu_id');
    }

    public function getMenu(): ?Menu
    {
        return $this->menu;
    }

    public function getJumlahPorsi(): int
    {
        return (int) $this->jumlah_porsi;
    }
}
