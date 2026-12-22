<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property string $supplier_id
 * @property string $nama_supplier
 * @property int $lama_pengiriman
 * @property string|null $kontak
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class Supplier extends Model
{
    protected $table = 'suppliers';

    protected $primaryKey = 'supplier_id';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'supplier_id',
        'nama_supplier',
        'lama_pengiriman',
        'kontak',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'lama_pengiriman' => 'integer',
        ];
    }

    /** @return HasMany<Purchase, $this> */
    public function daftarPembelian(): HasMany
    {
        return $this->hasMany(Purchase::class, 'supplier_id', 'supplier_id');
    }

    public function getNamaSupplier(): string
    {
        return $this->nama_supplier;
    }

    public function getLamaPengiriman(): int
    {
        return (int) $this->lama_pengiriman;
    }

    public function getKontak(): ?string
    {
        return $this->kontak;
    }
}
