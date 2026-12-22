<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property string $purchase_id
 * @property string $supplier_id
 * @property int|null $purchase_plan_id
 * @property Carbon $tanggal_pembelian
 * @property string|null $harga_total
 * @property int|null $recorded_by
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class Purchase extends Model
{
    protected $table = 'purchases';

    protected $primaryKey = 'purchase_id';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'purchase_id',
        'supplier_id',
        'purchase_plan_id',
        'tanggal_pembelian',
        'harga_total',
        'recorded_by',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'tanggal_pembelian' => 'date',
            'harga_total' => 'decimal:2',
        ];
    }

    /** @return BelongsTo<Supplier, $this> */
    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class, 'supplier_id', 'supplier_id');
    }

    /** @return BelongsTo<PurchasePlan, $this> */
    public function purchasePlan(): BelongsTo
    {
        return $this->belongsTo(PurchasePlan::class, 'purchase_plan_id');
    }

    /** @return BelongsTo<User, $this> */
    public function recordedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }

    /** @return HasMany<PurchaseDetail, $this> */
    public function daftarDetail(): HasMany
    {
        return $this->hasMany(PurchaseDetail::class, 'purchase_id', 'purchase_id');
    }

    public function tambahDetail(PurchaseDetail $detail): void
    {
        $this->daftarDetail()->save($detail);
    }

    public function hitungTotal(): float
    {
        return (float) $this->daftarDetail()
            ->get()
            ->sum(fn (PurchaseDetail $detail): float => $detail->hitungSubtotal());
    }

    /** @return Collection<int, PurchaseDetail> */
    public function getDaftarDetail(): Collection
    {
        return $this->daftarDetail()->with('ingredient')->get();
    }
}
