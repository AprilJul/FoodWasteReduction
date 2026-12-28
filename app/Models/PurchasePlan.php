<?php

namespace App\Models;

use App\Enums\PurchasePlanStatus;
use App\Enums\Role;
use Carbon\CarbonInterface;
use DomainException;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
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
        $date = $tanggalBeli instanceof CarbonInterface
            ? $tanggalBeli->toDateString()
            : Carbon::parse($tanggalBeli)->toDateString();

        DB::transaction(function () use ($penyetuju, $date): void {
            /** @var self $plan */
            $plan = self::query()->whereKey($this->getKey())->lockForUpdate()->firstOrFail();
            if ($plan->status !== PurchasePlanStatus::MENUNGGU) {
                throw new DomainException('Hanya purchase plan yang menunggu yang dapat disetujui.');
            }

            $plan->status = PurchasePlanStatus::DISETUJUI;
            $plan->tanggal_beli_disetujui = Carbon::parse($date);
            $plan->penyetujui_id = $penyetuju->id;
            $plan->save();

            $recipientIds = User::query()->where('role', Role::PURCHASING_STAFF)->pluck('id')->all();
            $recipientIds = $recipientIds !== [] ? $recipientIds : [$plan->created_by ?? $penyetuju->id];
            foreach (array_unique($recipientIds) as $recipientId) {
                Notification::query()->create([
                    'penerima_id' => $recipientId,
                    'purchase_plan_id' => $plan->id,
                    'pesan' => 'Purchase plan #'.$plan->id.' telah disetujui Manager untuk tanggal beli '.$date.'. Silakan proses Purchase Order.',
                    'sudah_dibaca' => false,
                ]);
            }
        });

        $this->refresh();
    }

    public function tolak(User $penyetuju, string $alasan): void
    {
        if ($this->status !== PurchasePlanStatus::MENUNGGU) {
            throw new DomainException('Hanya purchase plan yang menunggu yang dapat ditolak.');
        }

        DB::transaction(function () use ($penyetuju, $alasan): void {
            /** @var self $plan */
            $plan = self::query()->whereKey($this->getKey())->lockForUpdate()->firstOrFail();
            if ($plan->status !== PurchasePlanStatus::MENUNGGU) {
                throw new DomainException('Hanya purchase plan yang menunggu yang dapat ditolak.');
            }

            $plan->status = PurchasePlanStatus::DITOLAK;
            $plan->alasan_penolakan = $alasan;
            $plan->penyetujui_id = $penyetuju->id;
            $plan->save();

            Notification::query()->create([
                'penerima_id' => $plan->created_by ?? $penyetuju->id,
                'purchase_plan_id' => $plan->id,
                'pesan' => 'Purchase plan #'.$plan->id.' ditolak: '.$alasan,
                'sudah_dibaca' => false,
            ]);
        });

        $this->refresh();
    }

    public function ubahTanggalBeli(CarbonInterface|string $tanggalBaru): void
    {
        $date = $tanggalBaru instanceof CarbonInterface
            ? $tanggalBaru->toDateString()
            : Carbon::parse($tanggalBaru)->toDateString();

        DB::transaction(function () use ($date): void {
            /** @var self $plan */
            $plan = self::query()->whereKey($this->getKey())->lockForUpdate()->firstOrFail();
            if ($plan->status !== PurchasePlanStatus::DISETUJUI) {
                throw new DomainException('Tanggal hanya dapat diubah pada purchase plan yang disetujui.');
            }

            $plan->tanggal_beli_disetujui = Carbon::parse($date);
            $plan->save();
        });

        $this->refresh();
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

    /**
     * @param  array<string, mixed>  $attributes
     * @param  array<int, string>  $recommendationIds
     */
    public static function buatDenganRekomendasi(array $attributes, array $recommendationIds, User $creator): self
    {
        return DB::transaction(function () use ($attributes, $recommendationIds, $creator): self {
            $recommendations = PurchaseRecommendation::query()
                ->whereIn('recommendation_id', $recommendationIds)
                ->whereNull('purchase_plan_id')
                ->lockForUpdate()
                ->get();

            if ($recommendations->count() !== count($recommendationIds)) {
                throw new DomainException('Satu atau lebih rekomendasi sudah terikat pada purchase plan lain.');
            }

            $plan = self::query()->create($attributes + [
                'status' => PurchasePlanStatus::MENUNGGU,
                'created_by' => $creator->id,
            ]);
            $plan->daftarRekomendasi()->saveMany($recommendations);

            return $plan;
        });
    }

    /** @return array{tanpa_revisi_besar: bool, rekomendasi: Collection<int, array{recommendation_id: string, selisih_relatif_persen: float|null, tanpa_revisi_besar: bool}>} */
    public function evaluasiRevisi(float $batasPersen): array
    {
        $checks = $this->daftarRekomendasi()->get()->map(function (PurchaseRecommendation $recommendation) use ($batasPersen): array {
            $difference = PurchaseRecommendation::calculateRelativeDifference(
                (float) $recommendation->jumlah_disarankan,
                $recommendation->jumlah_disetujui === null ? null : (float) $recommendation->jumlah_disetujui,
            );

            return [
                'recommendation_id' => $recommendation->recommendation_id,
                'selisih_relatif_persen' => $difference,
                'tanpa_revisi_besar' => $difference !== null && $difference <= $batasPersen,
            ];
        });

        return [
            'tanpa_revisi_besar' => $checks->isNotEmpty() && $checks->every(fn (array $check): bool => $check['tanpa_revisi_besar']),
            'rekomendasi' => $checks,
        ];
    }
}
