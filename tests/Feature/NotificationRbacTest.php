<?php

use App\Enums\Role;
use App\Models\Notification;
use App\Models\PurchasePlan;
use App\Models\User;
use App\Services\DashboardMetricsService;

test('only purchasing staff can access notification endpoints', function () {
    $purchasing = User::factory()->create(['role' => Role::PURCHASING_STAFF]);
    $manager = User::factory()->create(['role' => Role::MANAGER]);
    $kitchen = User::factory()->create(['role' => Role::KITCHEN_STAFF]);
    $kasir = User::factory()->create(['role' => Role::KASIR]);

    $notification = Notification::query()->create([
        'penerima_id' => $purchasing->id,
        'pesan' => 'Purchase plan #1 telah disetujui Manager.',
        'sudah_dibaca' => false,
    ]);

    $this->actingAs($purchasing)
        ->getJson('/api/notifications')
        ->assertOk()
        ->assertJsonPath('data.0.id', $notification->id);

    $this->actingAs($purchasing)
        ->patchJson("/api/notifications/{$notification->id}/read")
        ->assertOk()
        ->assertJsonPath('sudah_dibaca', true);

    foreach ([$manager, $kitchen, $kasir] as $otherUser) {
        $this->actingAs($otherUser)
            ->getJson('/api/notifications')
            ->assertForbidden();

        $this->actingAs($otherUser)
            ->patchJson("/api/notifications/{$notification->id}/read")
            ->assertForbidden();
    }
});

test('dashboard metrics only include notifications for purchasing staff', function () {
    $purchasing = User::factory()->create(['role' => Role::PURCHASING_STAFF]);
    $manager = User::factory()->create(['role' => Role::MANAGER]);
    $kitchen = User::factory()->create(['role' => Role::KITCHEN_STAFF]);
    $kasir = User::factory()->create(['role' => Role::KASIR]);

    foreach ([$purchasing, $manager, $kitchen, $kasir] as $user) {
        Notification::query()->create([
            'penerima_id' => $user->id,
            'pesan' => 'Notifikasi untuk '.$user->role->value,
            'sudah_dibaca' => false,
        ]);
    }

    $metrics = app(DashboardMetricsService::class);

    expect($metrics->forUser($purchasing)['notifications'])->toHaveCount(1);
    expect($metrics->forUser($manager)['notifications'])->toHaveCount(0);
    expect($metrics->forUser($kitchen)['notifications'])->toHaveCount(0);
    expect($metrics->forUser($kasir)['notifications'])->toHaveCount(0);
});

test('approving a purchase plan only notifies purchasing staff and never falls back to manager', function () {
    $manager = User::factory()->create(['role' => Role::MANAGER]);
    $kitchen = User::factory()->create(['role' => Role::KITCHEN_STAFF]);
    $kasir = User::factory()->create(['role' => Role::KASIR]);

    $plan = PurchasePlan::query()->create([
        'tanggal_evaluasi' => now()->toDateString(),
        'periode_mulai' => now()->toDateString(),
        'periode_selesai' => now()->addDays(5)->toDateString(),
        'status' => 'MENUNGGU',
        'created_by' => $manager->id,
    ]);

    // When no purchasing staff exists, no notification should be sent to manager/kitchen/kasir
    $plan->setujui($manager, now()->addDay()->toDateString());

    expect(Notification::query()->count())->toBe(0);

    // When purchasing staff exists, only purchasing staff receives the notification
    $purchasing = User::factory()->create(['role' => Role::PURCHASING_STAFF]);

    $plan2 = PurchasePlan::query()->create([
        'tanggal_evaluasi' => now()->toDateString(),
        'periode_mulai' => now()->toDateString(),
        'periode_selesai' => now()->addDays(5)->toDateString(),
        'status' => 'MENUNGGU',
        'created_by' => $manager->id,
    ]);

    $plan2->setujui($manager, now()->addDay()->toDateString());

    expect(Notification::query()->count())->toBe(1);
    expect(Notification::query()->where('penerima_id', $purchasing->id)->count())->toBe(1);
    expect(Notification::query()->whereIn('penerima_id', [$manager->id, $kitchen->id, $kasir->id])->count())->toBe(0);
});
