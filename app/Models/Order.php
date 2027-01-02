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

    /**
     * @return array<int, array{ingredient_id: string, nama_bahan: string, dibutuhkan: float, tersedia: float, satuan: string}>
     */
    public function cekKekuranganBahan(): array
    {
        $requirements = $this->hitungKebutuhanBahan();
        if ($requirements === []) {
            throw new DomainException('Pesanan belum memiliki resep bahan baku.');
        }

        $pendingReservations = $this->hitungKebutuhanPesananMenungguLain();
        $shortages = [];

        foreach ($requirements as $ingredientId => $needed) {
            /** @var Ingredient|null $ingredient */
            $ingredient = Ingredient::query()->find($ingredientId);
            if (! $ingredient) {
                throw new DomainException("Bahan baku {$ingredientId} tidak ditemukan.");
            }

            $reserved = $pendingReservations[$ingredientId] ?? 0.0;
            $available = max(0.0, $ingredient->hitungStokLayakPakai($this->tanggal_waktu) - $reserved);
            if ($available + 0.00001 < $needed) {
                $shortages[] = [
                    'ingredient_id' => $ingredientId,
                    'nama_bahan' => $ingredient->nama_bahan,
                    'dibutuhkan' => $needed,
                    'tersedia' => $available,
                    'satuan' => $ingredient->satuan,
                ];
            }
        }

        return $shortages;
    }

    public function prosesPesanan(): void
    {
        DB::transaction(function (): void {
            /** @var self $lockedOrder */
            $lockedOrder = self::query()->whereKey($this->order_id)->lockForUpdate()->firstOrFail();

            if (! $lockedOrder->status_pesanan->canTransitionTo(OrderStatus::DIPROSES)) {
                throw new DomainException('Hanya pesanan berstatus menunggu yang dapat diproses.');
            }

            $requirements = $lockedOrder->hitungKebutuhanBahan();
            if ($requirements === []) {
                throw new DomainException('Pesanan belum memiliki resep bahan baku.');
            }

            foreach ($requirements as $ingredientId => $needed) {
                /** @var Ingredient|null $ingredient */
                $ingredient = Ingredient::query()->find($ingredientId);
                if (! $ingredient) {
                    throw new DomainException("Bahan baku {$ingredientId} tidak ditemukan.");
                }

                $ingredient->kurangiStokFefo($needed, $lockedOrder->tanggal_waktu);
            }

            $lockedOrder->status_pesanan = OrderStatus::DIPROSES;
            $lockedOrder->save();

            $this->status_pesanan = OrderStatus::DIPROSES;
            $this->updated_at = $lockedOrder->updated_at;
        });
    }

    public function selesaikanPesanan(): void
    {
        if (! $this->status_pesanan->canTransitionTo(OrderStatus::SELESAI)) {
            throw new DomainException('Hanya pesanan yang sedang diproses yang dapat diselesaikan.');
        }

        $this->status_pesanan = OrderStatus::SELESAI;
        $this->save();
    }

    public function batalkanPesanan(): void
    {
        if (! $this->status_pesanan->canTransitionTo(OrderStatus::BATAL)) {
            throw new DomainException('Pesanan hanya dapat dibatalkan sebelum bahan dikeluarkan dari stok.');
        }

        $this->status_pesanan = OrderStatus::BATAL;
        $this->save();
    }

    /** @return array<string, float> */
    private function hitungKebutuhanPesananMenungguLain(): array
    {
        $rows = DB::table('orders')
            ->join('order_details', 'order_details.order_id', '=', 'orders.order_id')
            ->join('recipe_details', 'recipe_details.menu_id', '=', 'order_details.menu_id')
            ->where('orders.status_pesanan', OrderStatus::MENUNGGU->value)
            ->where('orders.order_id', '!=', $this->order_id)
            ->groupBy('recipe_details.ingredient_id')
            ->selectRaw('recipe_details.ingredient_id, SUM(order_details.jumlah_porsi * recipe_details.jumlah_per_porsi) as total_needed')
            ->get();

        $reserved = [];
        foreach ($rows as $row) {
            $reserved[(string) $row->ingredient_id] = (float) $row->total_needed;
        }

        return $reserved;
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
