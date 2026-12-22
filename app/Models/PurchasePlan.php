<?php

namespace App\Models;

use App\Enums\PurchasePlanStatus;
use Carbon\CarbonInterface;
use DomainException;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * @property int $id
 * @property Carbon $tanggal_evaluasi
 * @property Carbon $periode_mulai
 * @property Carbon $periode_selesai
 * @property Carbon|null $tanggal_beli_disarankan
 * @property Carbon|null $tanggal_beli_disetujui
 * @property PurchasePlanStatus $status
 * @property string|null $alasan_penolakan
 * @property int|null $created_by
 * @property int|null $penyetujui_id
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
class PurchasePlan extends Model
{
    protected $table = 'purchase_plans';

    protected $fillable = [
        'tanggal_evaluasi',
        'periode_mulai',
        'periode_selesai',
        'tanggal_beli_disarankan',
        'tanggal_beli_disetujui',
        'status',
        'alasan_penolakan',
        'created_by',
        'penyetujui_id',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'tanggal_evaluasi' => 'date',
            'periode_mulai' => 'date',
            'periode_selesai' => 'date',
            'tanggal_beli_disarankan' => 'date',
            'tanggal_beli_disetujui' => 'date',
            'status' => PurchasePlanStatus::class,
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /** @return BelongsTo<User, $this> */
    public function penyetuju(): BelongsTo
    {
        return $this->belongsTo(User::class, 'penyetujui_id');
    }

    /** @return HasMany<PurchaseRecommendation, $this> */
    public function daftarRekomendasi(): HasMany
    {
        return $this->hasMany(PurchaseRecommendation::class, 'purchase_plan_id');
    }

    /** @return HasMany<Notification, $this> */
    public function notifications(): HasMany
    {
        return $this->hasMany(Notification::class, 'purchase_plan_id');
    }

    /** @return HasMany<Purchase, $this> */
    public function purchases(): HasMany
    {
        return $this->hasMany(Purchase::class, 'purchase_plan_id');
    }

    public function setujui(User $penyetuju, CarbonInterface|string $tanggalBeli): void
    {
        if ($this->status !== PurchasePlanStatus::MENUNGGU) {
            throw new DomainException('Hanya purchase plan yang menunggu yang dapat disetujui.');
        }

        $date = $tanggalBeli instanceof CarbonInterface
            ? $tanggalBeli->toDateString()
            : Carbon::parse($tanggalBeli)->toDateString();

        DB::transaction(function () use ($penyetuju, $date): void {
            $this->status = PurchasePlanStatus::DISETUJUI;
            $this->tanggal_beli_disetujui = Carbon::parse($date);
            $this->penyetujui_id = $penyetuju->id;
            $this->save();

            Notification::query()->create([
                'penerima_id' => $this->created_by ?? $penyetuju->id,
                'purchase_plan_id' => $this->id,
                'pesan' => 'Purchase plan #'.$this->id.' telah disetujui untuk '.$date.'.',
                'sudah_dibaca' => false,
            ]);
        });
    }

    public function tolak(User $penyetuju, string $alasan): void
    {
        if ($this->status !== PurchasePlanStatus::MENUNGGU) {
            throw new DomainException('Hanya purchase plan yang menunggu yang dapat ditolak.');
        }

        DB::transaction(function () use ($penyetuju, $alasan): void {
            $this->status = PurchasePlanStatus::DITOLAK;
            $this->alasan_penolakan = $alasan;
            $this->penyetujui_id = $penyetuju->id;
            $this->save();

            Notification::query()->create([
                'penerima_id' => $this->created_by ?? $penyetuju->id,
                'purchase_plan_id' => $this->id,
                'pesan' => 'Purchase plan #'.$this->id.' ditolak: '.$alasan,
                'sudah_dibaca' => false,
            ]);
        });
    }

    public function ubahTanggalBeli(CarbonInterface|string $tanggalBaru): void
    {
        if ($this->status !== PurchasePlanStatus::DISETUJUI) {
            throw new DomainException('Tanggal hanya dapat diubah pada purchase plan yang disetujui.');
        }

        $date = $tanggalBaru instanceof CarbonInterface
            ? $tanggalBaru->toDateString()
            : Carbon::parse($tanggalBaru)->toDateString();

        $this->tanggal_beli_disetujui = Carbon::parse($date);
        $this->save();
    }

    public function isTanpaRevisiBesar(): bool
    {
        $recommendations = $this->daftarRekomendasi()->get();
        if ($recommendations->isEmpty()) {
            return true;
        }

        foreach ($recommendations as $recommendation) {
            if ($recommendation->hitungSelisihRelatif() > 20.0) {
                return false;
            }
        }

        return true;
    }
}
