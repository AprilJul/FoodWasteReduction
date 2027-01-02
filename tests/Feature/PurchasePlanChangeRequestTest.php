<?php

use App\Enums\PurchasePlanStatus;
use App\Enums\Role;
use App\Models\Ingredient;
use App\Models\Notification;
use App\Models\PurchasePlan;
use App\Models\PurchaseRecommendation;
use App\Models\PurchaseSchedule;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;

function createBasePurchaseFixtures(): array
{
    $manager = User::factory()->create(['role' => Role::MANAGER]);
    $purchasing = User::factory()->create(['role' => Role::PURCHASING_STAFF]);

    $ing1 = Ingredient::query()->create([
        'ingredient_id' => 'ING901',
        'nama_bahan' => 'Ayam Fillet',
        'satuan' => 'kg',
        'stok_saat_ini' => 5,
    ]);

    $ing2 = Ingredient::query()->create([
        'ingredient_id' => 'ING902',
        'nama_bahan' => 'Beras Pandan',
        'satuan' => 'kg',
        'stok_saat_ini' => 10,
    ]);

    $schedule = PurchaseSchedule::query()->create([
        'hari_pembelian' => 'SENIN',
        'panjang_siklus_hari' => 3,
        'aktif' => true,
        'managed_by' => $manager->id,
    ]);

    $rec1 = PurchaseRecommendation::query()->create([
        'recommendation_id' => 'PRC'.str_pad((string) random_int(1, 9999999999999), 13, '0', STR_PAD_LEFT),
        'ingredient_id' => $ing1->ingredient_id,
        'schedule_id' => $schedule->schedule_id,
        'tanggal_evaluasi' => Carbon::now('Asia/Jakarta')->toDateString(),
        'kebutuhan_siklus' => 20,
        'safety_stock' => 2,
        'target_stock' => 22,
        'stok_layak_pakai' => 5,
        'jumlah_disarankan' => 17,
    ]);

    return compact('manager', 'purchasing', 'ing1', 'ing2', 'schedule', 'rec1');
}

test('creating a purchase plan validates period, auto-approves, and notifies purchasing staff', function () {
    $fx = createBasePurchaseFixtures();
    $todayWib = Carbon::now('Asia/Jakarta')->toDateString();
    $endDateWib = Carbon::now('Asia/Jakarta')->addDays(10)->toDateString();
    $yesterdayWib = Carbon::now('Asia/Jakarta')->subDay()->toDateString();

    // Reject invalid period (start_date > end_date)
    $this->actingAs($fx['manager'])
        ->postJson('/api/purchase-plans', [
            'tanggal_evaluasi' => $todayWib,
            'periode_mulai' => $endDateWib,
            'periode_selesai' => $todayWib,
            'recommendation_ids' => [$fx['rec1']->recommendation_id],
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['periode_selesai']);

    expect(Notification::query()->count())->toBe(0);

    // Valid flexible period auto-approves immediately
    $response = $this->actingAs($fx['manager'])
        ->postJson('/api/purchase-plans', [
            'tanggal_evaluasi' => $todayWib,
            'periode_mulai' => $todayWib,
            'periode_selesai' => $endDateWib,
            'recommendation_ids' => [$fx['rec1']->recommendation_id],
        ])
        ->assertCreated()
        ->assertJsonPath('status', PurchasePlanStatus::DISETUJUI->value)
        ->assertJsonPath('is_active', true);

    $planId = $response->json('id');

    expect(Notification::query()->where('penerima_id', $fx['purchasing']->id)->where('purchase_plan_id', $planId)->count())->toBe(1);
    expect(Notification::query()->where('penerima_id', $fx['manager']->id)->count())->toBe(0);

    // Purchasing Staff can immediately see the approved plan in read-only index
    $this->actingAs($fx['purchasing'])
        ->getJson('/api/purchase-plans')
        ->assertOk()
        ->assertJsonPath('data.0.id', $planId)
        ->assertJsonPath('data.0.is_active', true)
        ->assertJsonPath('data.0.recommendations.0.nama_bahan', 'Ayam Fillet');

    // Create an expired plan and verify scheduled command deactivates it (WIB) while keeping it as history
    $expiredPlan = PurchasePlan::query()->create([
        'tanggal_evaluasi' => $yesterdayWib,
        'periode_mulai' => Carbon::now('Asia/Jakarta')->subDays(5)->toDateString(),
        'periode_selesai' => $yesterdayWib,
        'status' => PurchasePlanStatus::DISETUJUI,
        'is_active' => true,
        'created_by' => $fx['manager']->id,
        'penyetujui_id' => $fx['manager']->id,
    ]);

    Artisan::call('purchase-plans:deactivate-expired');

    expect($expiredPlan->fresh()->is_active)->toBeFalse();
    expect(PurchasePlan::query()->find($planId)->is_active)->toBeTrue();

    // Expired plan remains visible as history
    $this->actingAs($fx['purchasing'])
        ->getJson('/api/purchase-plans')
        ->assertOk()
        ->assertJsonFragment(['id' => $expiredPlan->id, 'is_active' => false]);
});

test('manager can delete draft recommendations and purchasing staff is forbidden', function () {
    $fx = createBasePurchaseFixtures();

    $this->actingAs($fx['purchasing'])
        ->deleteJson("/api/recommendations/{$fx['rec1']->recommendation_id}")
        ->assertForbidden();

    $this->actingAs($fx['manager'])
        ->deleteJson("/api/recommendations/{$fx['rec1']->recommendation_id}")
        ->assertOk()
        ->assertJsonPath('deleted', true);

    expect(PurchaseRecommendation::query()->find($fx['rec1']->recommendation_id))->toBeNull();
});

test('manager can edit purchase plan, purchasing staff is forbidden, and update sends exact notification without duplicates', function () {
    $fx = createBasePurchaseFixtures();
    $todayWib = Carbon::now('Asia/Jakarta')->toDateString();
    $endDateWib = Carbon::now('Asia/Jakarta')->addDays(7)->toDateString();

    $plan = PurchasePlan::buatDenganRekomendasi(
        [
            'tanggal_evaluasi' => $todayWib,
            'periode_mulai' => $todayWib,
            'periode_selesai' => $endDateWib,
        ],
        [$fx['rec1']->recommendation_id],
        $fx['manager'],
    );

    Notification::query()->delete();

    // Purchasing Staff cannot edit (403)
    $this->actingAs($fx['purchasing'])
        ->putJson("/api/purchase-plans/{$plan->id}", [
            'periode_mulai' => $todayWib,
            'periode_selesai' => $endDateWib,
            'items' => [
                [
                    'recommendation_id' => $fx['rec1']->recommendation_id,
                    'ingredient_id' => $fx['ing1']->ingredient_id,
                    'jumlah_disarankan' => 25,
                ],
            ],
        ])
        ->assertForbidden();

    expect(Notification::query()->count())->toBe(0);

    // Failed validation does not send notification
    $this->actingAs($fx['manager'])
        ->putJson("/api/purchase-plans/{$plan->id}", [
            'periode_mulai' => $endDateWib,
            'periode_selesai' => $todayWib,
            'items' => [],
        ])
        ->assertUnprocessable();

    expect(Notification::query()->count())->toBe(0);

    // Manager updates quantity of existing item and adds a new ingredient
    $newEndDate = Carbon::now('Asia/Jakarta')->addDays(14)->toDateString();
    $this->actingAs($fx['manager'])
        ->putJson("/api/purchase-plans/{$plan->id}", [
            'periode_mulai' => $todayWib,
            'periode_selesai' => $newEndDate,
            'items' => [
                [
                    'recommendation_id' => $fx['rec1']->recommendation_id,
                    'ingredient_id' => $fx['ing1']->ingredient_id,
                    'jumlah_disarankan' => 30,
                ],
                [
                    'ingredient_id' => $fx['ing2']->ingredient_id,
                    'jumlah_disarankan' => 12.5,
                ],
            ],
        ])
        ->assertOk()
        ->assertJsonCount(2, 'recommendations');

    // Verify notification format & no duplicates
    $notifications = Notification::query()->where('penerima_id', $fx['purchasing']->id)->get();
    expect($notifications)->toHaveCount(1);
    expect($notifications->first()->pesan)->toBe("Manager telah melakukan pembaruan terhadap purchasing plan #{$plan->id}");
    expect(Notification::query()->where('penerima_id', $fx['manager']->id)->count())->toBe(0);

    // Verify Purchasing Staff sees updated data immediately
    $this->actingAs($fx['purchasing'])
        ->getJson("/api/purchase-plans/{$plan->id}")
        ->assertOk()
        ->assertJsonCount(2, 'recommendations');
});
