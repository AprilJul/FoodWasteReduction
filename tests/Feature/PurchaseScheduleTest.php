<?php

use App\Enums\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('manager can create purchase schedules for all seven weekdays', function (string $day, int $expectedCycleDays) {
    $manager = User::factory()->create(['role' => Role::MANAGER]);

    $response = $this->actingAs($manager)
        ->postJson('/api/purchase-schedules', [
            'hari_pembelian' => $day,
            'aktif' => true,
        ]);

    $response->assertCreated()
        ->assertJson([
            'hari_pembelian' => $day,
            'panjang_siklus_hari' => $expectedCycleDays,
            'aktif' => true,
            'managed_by' => $manager->id,
        ]);

    $this->assertDatabaseHas('purchase_schedules', [
        'hari_pembelian' => $day,
        'panjang_siklus_hari' => $expectedCycleDays,
        'aktif' => true,
    ]);
})->with([
    'Senin' => ['SENIN', 2],
    'Selasa' => ['SELASA', 2],
    'Rabu' => ['RABU', 2],
    'Kamis' => ['KAMIS', 2],
    'Jumat' => ['JUMAT', 2],
    'Sabtu' => ['SABTU', 2],
    'Minggu' => ['MINGGU', 3],
]);

test('manager can update purchase schedule day across all weekdays and override cycle length', function () {
    $manager = User::factory()->create(['role' => Role::MANAGER]);

    $created = $this->actingAs($manager)
        ->postJson('/api/purchase-schedules', [
            'hari_pembelian' => 'SENIN',
        ])
        ->assertCreated()
        ->json();

    $scheduleId = $created['schedule_id'];

    $this->actingAs($manager)
        ->patchJson("/api/purchase-schedules/{$scheduleId}", [
            'hari_pembelian' => 'MINGGU',
        ])
        ->assertOk()
        ->assertJson([
            'schedule_id' => $scheduleId,
            'hari_pembelian' => 'MINGGU',
            'panjang_siklus_hari' => 3,
        ]);

    $this->actingAs($manager)
        ->patchJson("/api/purchase-schedules/{$scheduleId}", [
            'hari_pembelian' => 'KAMIS',
            'panjang_siklus_hari' => 4,
            'aktif' => false,
        ])
        ->assertOk()
        ->assertJson([
            'schedule_id' => $scheduleId,
            'hari_pembelian' => 'KAMIS',
            'panjang_siklus_hari' => 4,
            'aktif' => false,
        ]);
});

test('purchase schedule rejects invalid weekday values', function () {
    $manager = User::factory()->create(['role' => Role::MANAGER]);

    $this->actingAs($manager)
        ->postJson('/api/purchase-schedules', [
            'hari_pembelian' => 'MONDAY',
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['hari_pembelian']);

    $scheduleId = $this->actingAs($manager)
        ->postJson('/api/purchase-schedules', [
            'hari_pembelian' => 'SELASA',
        ])
        ->assertCreated()
        ->json('schedule_id');

    $this->actingAs($manager)
        ->patchJson("/api/purchase-schedules/{$scheduleId}", [
            'hari_pembelian' => 'INVALID_DAY',
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['hari_pembelian']);
});
