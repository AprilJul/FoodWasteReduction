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
 * @property bool $is_active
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
        'is_active',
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
            'is_active' => 'boolean',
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

            $todayJakarta = Carbon::now('Asia/Jakarta')->toDateString();
            $endDate = Carbon::parse((string) $attributes['periode_selesai'])->toDateString();
            $approvedDate = isset($attributes['tanggal_beli_disarankan'])
                ? Carbon::parse((string) $attributes['tanggal_beli_disarankan'])->toDateString()
                : Carbon::parse((string) $attributes['periode_mulai'])->toDateString();

            $plan = self::query()->create($attributes + [
                'status' => PurchasePlanStatus::DISETUJUI,
                'is_active' => $endDate >= $todayJakarta,
                'tanggal_beli_disetujui' => $approvedDate,
                'created_by' => $creator->id,
                'penyetujui_id' => $creator->id,
            ]);
            $plan->daftarRekomendasi()->saveMany($recommendations);

            $planId = $plan->id;
            DB::afterCommit(function () use ($planId, $approvedDate): void {
                $recipientIds = User::query()->where('role', Role::PURCHASING_STAFF)->pluck('id')->all();
                foreach (array_unique($recipientIds) as $recipientId) {
                    Notification::query()->create([
                        'penerima_id' => $recipientId,
                        'purchase_plan_id' => $planId,
                        'pesan' => 'Purchase plan #'.$planId.' telah disetujui Manager untuk tanggal beli '.$approvedDate.'. Silakan proses Purchase Order.',
                        'sudah_dibaca' => false,
                    ]);
                }
            });

            return $plan;
        });
    }

    /**
     * @param  array{periode_mulai: string, periode_selesai: string}  $attributes
     * @param  array<int, array{recommendation_id?: string|null, ingredient_id: string, jumlah_disarankan: float|int|string}>  $items
     */
    public function perbaruiPlan(array $attributes, array $items, User $manager): void
    {
        if ($items === []) {
            throw new DomainException('Purchase plan harus memiliki minimal satu bahan baku.');
        }

        $startDate = Carbon::parse($attributes['periode_mulai'])->toDateString();
        $endDate = Carbon::parse($attributes['periode_selesai'])->toDateString();
        if ($startDate > $endDate) {
            throw new DomainException('Tanggal mulai periode tidak boleh lebih besar dari tanggal berakhir.');
        }

        DB::transaction(function () use ($startDate, $endDate, $items): void {
            /** @var self $plan */
            $plan = self::query()->whereKey($this->getKey())->lockForUpdate()->firstOrFail();

            $todayJakarta = Carbon::now('Asia/Jakarta')->toDateString();
            $plan->periode_mulai = Carbon::parse($startDate);
            $plan->periode_selesai = Carbon::parse($endDate);
            $plan->is_active = $endDate >= $todayJakarta;
            $plan->save();

            $existingRecommendations = $plan->daftarRekomendasi()->lockForUpdate()->get()->keyBy('recommendation_id');
            $firstRecommendation = $existingRecommendations->first();
            $defaultScheduleId = $firstRecommendation !== null
                ? $firstRecommendation->schedule_id
                : (PurchaseSchedule::query()->where('aktif', true)->value('schedule_id')
                    ?? PurchaseSchedule::query()->value('schedule_id'));

            $keptIds = [];
            foreach ($items as $item) {
                $recId = isset($item['recommendation_id']) && $item['recommendation_id'] !== ''
                    ? $item['recommendation_id']
                    : null;
                $quantity = (float) $item['jumlah_disarankan'];

                if ($recId !== null && $existingRecommendations->has($recId)) {
                    /** @var PurchaseRecommendation $existing */
                    $existing = $existingRecommendations->get($recId);
                    $existing->jumlah_disarankan = (string) $quantity;
                    $existing->jumlah_disetujui = (string) $quantity;
                    $existing->save();
                    $keptIds[] = $recId;
                } else {
                    if ($defaultScheduleId === null) {
                        throw new DomainException('Tidak ada jadwal pembelian yang tersedia untuk menambahkan bahan baku baru.');
                    }

                    $newId = 'PRC'.str_pad((string) random_int(1, 9999999999999), 13, '0', STR_PAD_LEFT);
                    while (PurchaseRecommendation::query()->whereKey($newId)->exists()) {
                        $newId = 'PRC'.str_pad((string) random_int(1, 9999999999999), 13, '0', STR_PAD_LEFT);
                    }

                    PurchaseRecommendation::query()->create([
                        'recommendation_id' => $newId,
                        'ingredient_id' => $item['ingredient_id'],
                        'schedule_id' => (int) $defaultScheduleId,
                        'purchase_plan_id' => $plan->id,
                        'tanggal_evaluasi' => $plan->tanggal_evaluasi->toDateString(),
                        'kebutuhan_siklus' => $quantity,
                        'safety_stock' => 0,
                        'target_stock' => $quantity,
                        'stok_layak_pakai' => 0,
                        'jumlah_disarankan' => $quantity,
                        'jumlah_disetujui' => $quantity,
                    ]);
                    $keptIds[] = $newId;
                }
            }

            $toDeleteIds = $existingRecommendations->keys()->diff($keptIds)->all();
            if ($toDeleteIds !== []) {
                PurchaseRecommendation::query()
                    ->where('purchase_plan_id', $plan->id)
                    ->whereIn('recommendation_id', $toDeleteIds)
                    ->delete();
            }

            $planId = $plan->id;
            DB::afterCommit(function () use ($planId): void {
                $recipientIds = User::query()->where('role', Role::PURCHASING_STAFF)->pluck('id')->all();
                foreach (array_unique($recipientIds) as $recipientId) {
                    Notification::query()->create([
                        'penerima_id' => $recipientId,
                        'purchase_plan_id' => $planId,
                        'pesan' => "Manager telah melakukan pembaruan terhadap purchasing plan #{$planId}",
                        'sudah_dibaca' => false,
                    ]);
                }
            });
        });

        $this->refresh();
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
