<?php

namespace App\Models;

use App\Enums\OrderStatus;
use DomainException;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * @property string $order_id
 * @property Carbon $tanggal_waktu
 * @property OrderStatus $status_pesanan
 * @property int|null $created_by
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class Order extends Model
{
    protected $table = 'orders';

    protected $primaryKey = 'order_id';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'order_id',
        'tanggal_waktu',
        'status_pesanan',
        'created_by',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'tanggal_waktu' => 'datetime',
            'status_pesanan' => OrderStatus::class,
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /** @return HasMany<OrderDetail, $this> */
    public function daftarDetail(): HasMany
    {
        return $this->hasMany(OrderDetail::class, 'order_id', 'order_id');
    }

    public function tambahDetail(OrderDetail $detail): void
    {
        $this->daftarDetail()->save($detail);
    }

    public function cekKetersediaanBahan(): bool
    {
        $requirements = $this->hitungKebutuhanBahan();
        if ($requirements === []) {
            return false;
        }

        foreach ($requirements as $ingredientId => $needed) {
            $ingredient = Ingredient::query()->find($ingredientId);
            if (! $ingredient || $ingredient->hitungStokLayakPakai($this->tanggal_waktu) + 0.00001 < $needed) {
                return false;
            }
        }

        return true;
    }

    public function prosesPesanan(): void
    {
        if (! $this->status_pesanan->canTransitionTo(OrderStatus::DIPROSES)) {
            throw new DomainException('Transisi status pesanan ke DIPROSES tidak valid.');
        }

        DB::transaction(function (): void {
            $requirements = $this->hitungKebutuhanBahan();
            if ($requirements === []) {
                throw new DomainException('Pesanan belum memiliki resep bahan baku.');
            }

            foreach ($requirements as $ingredientId => $needed) {
                /** @var Ingredient|null $ingredient */
                $ingredient = Ingredient::query()->find($ingredientId);
                if (! $ingredient) {
                    throw new DomainException("Bahan baku {$ingredientId} tidak ditemukan.");
                }

                $ingredient->kurangiStokFefo($needed, $this->tanggal_waktu);
            }

            $this->status_pesanan = OrderStatus::DIPROSES;
            $this->save();
        });
    }

    public function selesaikanPesanan(): void
    {
        if (! $this->status_pesanan->canTransitionTo(OrderStatus::SELESAI)) {
            throw new DomainException('Transisi status pesanan ke SELESAI tidak valid.');
        }

        $this->status_pesanan = OrderStatus::SELESAI;
        $this->save();
    }

    public function batalkanPesanan(): void
    {
        if (! $this->status_pesanan->canTransitionTo(OrderStatus::BATAL)) {
            throw new DomainException('Transisi status pesanan ke BATAL tidak valid.');
        }

        $this->status_pesanan = OrderStatus::BATAL;
        $this->save();
    }

    /** @return array<string, float> */
    private function hitungKebutuhanBahan(): array
    {
        $details = $this->daftarDetail()->with('menu.daftarResep')->get();
        $requirements = [];

        foreach ($details as $detail) {
            $menu = $detail->menu;
            if (! $menu) {
                continue;
            }

            foreach ($menu->daftarResep as $recipe) {
                $requirements[$recipe->ingredient_id] = ($requirements[$recipe->ingredient_id] ?? 0.0)
                    + $recipe->hitungKebutuhanBahan((int) $detail->jumlah_porsi);
            }
        }

        return $requirements;
    }
}
