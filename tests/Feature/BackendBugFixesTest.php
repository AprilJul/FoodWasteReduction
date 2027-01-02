<?php

use App\Enums\Role;
use App\Models\Ingredient;
use App\Models\InventoryBatch;
use App\Models\Menu;
use App\Models\RecipeDetail;
use App\Models\User;
use App\Services\DashboardMetricsService;
use App\Services\Forecasting\ExponentialSmoothingPredictor;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

uses(RefreshDatabase::class);

test('deleting a menu referenced by order_details returns 422 instead of 500 (issue #32)', function () {
    $manager = User::factory()->create(['role' => Role::MANAGER, 'email_verified_at' => now()]);
    $kasir = User::factory()->create(['role' => Role::KASIR, 'email_verified_at' => now()]);

    $ingredient = Ingredient::query()->create([
        'ingredient_id' => 'ING321',
        'nama_bahan' => 'Ayam',
        'satuan' => 'kg',
        'umur_simpan_hari' => 5,
        'faktor_susut' => 0.05,
    ]);

    InventoryBatch::query()->create([
        'batch_id' => 'IBT2027010200321',
        'ingredient_id' => $ingredient->ingredient_id,
        'jumlah_stok' => 10,
        'tanggal_masuk' => today(),
        'tanggal_kedaluwarsa' => today()->addDays(4),
    ]);

    $menu = Menu::query()->create([
        'menu_id' => 'MNU2027010200321',
        'nama_menu' => 'Ayam Goreng',
        'harga_jual' => 25000,
        'status_aktif' => true,
    ]);

    RecipeDetail::query()->create([
        'recipe_detail_id' => 'RCD321',
        'menu_id' => $menu->menu_id,
        'ingredient_id' => $ingredient->ingredient_id,
        'jumlah_per_porsi' => 0.25,
    ]);

    $this->actingAs($kasir)
        ->postJson('/api/orders', [
            'order_id' => 'ORD2027010200321',
            'tanggal_waktu' => now()->format('Y-m-d H:i:s'),
            'details' => [
                ['order_detail_id' => 'ODT2027010200321', 'menu_id' => $menu->menu_id, 'jumlah_porsi' => 2],
            ],
        ])
        ->assertCreated();

    $this->actingAs($manager)
        ->deleteJson("/api/menus/{$menu->menu_id}")
        ->assertUnprocessable()
        ->assertJsonStructure(['message']);

    $this->assertDatabaseHas('menus', ['menu_id' => $menu->menu_id]);
});

test('order creation accounts for other pending MENUNGGU orders to prevent stock oversell (issue #33)', function () {
    $kasir = User::factory()->create(['role' => Role::KASIR, 'email_verified_at' => now()]);

    $ingredient = Ingredient::query()->create([
        'ingredient_id' => 'ING331',
        'nama_bahan' => 'Daging Sapi',
        'satuan' => 'kg',
        'umur_simpan_hari' => 5,
        'faktor_susut' => 0,
    ]);

    InventoryBatch::query()->create([
        'batch_id' => 'IBT2027010200331',
        'ingredient_id' => $ingredient->ingredient_id,
        'jumlah_stok' => 4.5,
        'tanggal_masuk' => today(),
        'tanggal_kedaluwarsa' => today()->addDays(4),
    ]);

    $menu = Menu::query()->create([
        'menu_id' => 'MNU2027010200331',
        'nama_menu' => 'Rendang',
        'harga_jual' => 40000,
        'status_aktif' => true,
    ]);

    RecipeDetail::query()->create([
        'recipe_detail_id' => 'RCD331',
        'menu_id' => $menu->menu_id,
        'ingredient_id' => $ingredient->ingredient_id,
        'jumlah_per_porsi' => 0.25,
    ]);

    // First order reserves 3.0 kg (12 portions), leaving 1.5 kg effective stock
    $this->actingAs($kasir)
        ->postJson('/api/orders', [
            'order_id' => 'ORD2027010200331',
            'tanggal_waktu' => now()->format('Y-m-d H:i:s'),
            'details' => [
                ['order_detail_id' => 'ODT2027010200331', 'menu_id' => $menu->menu_id, 'jumlah_porsi' => 12],
            ],
        ])
        ->assertCreated();

    // Second order needing 3.0 kg exceeds remaining 1.5 kg -> rejected 422
    $this->actingAs($kasir)
        ->postJson('/api/orders', [
            'order_id' => 'ORD2027010200332',
            'tanggal_waktu' => now()->format('Y-m-d H:i:s'),
            'details' => [
                ['order_detail_id' => 'ODT2027010200332', 'menu_id' => $menu->menu_id, 'jumlah_porsi' => 12],
            ],
        ])
        ->assertUnprocessable()
        ->assertJsonStructure(['shortages']);

    // Cancelling the first order releases the reservation so the second order succeeds
    $this->actingAs($kasir)
        ->postJson('/api/orders/ORD2027010200331/cancel')
        ->assertOk();

    $this->actingAs($kasir)
        ->postJson('/api/orders', [
            'order_id' => 'ORD2027010200333',
            'tanggal_waktu' => now()->format('Y-m-d H:i:s'),
            'details' => [
                ['order_detail_id' => 'ODT2027010200333', 'menu_id' => $menu->menu_id, 'jumlah_porsi' => 12],
            ],
        ])
        ->assertCreated();
});

test('exponential smoothing predictor uses full 56-day window and excludes target-day sales from history check (issue #34)', function () {
    $kasir = User::factory()->create(['role' => Role::KASIR, 'email_verified_at' => now()]);
    $menu = Menu::query()->create([
        'menu_id' => 'MNU2027010200341',
        'nama_menu' => 'Soto Ayam',
        'harga_jual' => 22000,
        'status_aktif' => true,
    ]);

    $target = CarbonImmutable::today()->addDay();
    $predictor = new ExponentialSmoothingPredictor;

    // Sale ONLY on target date itself must NOT bypass empty-history validation
    DB::table('orders')->insert([
        'order_id' => 'ORD2027010200340',
        'tanggal_waktu' => $target->setTime(11, 0),
        'status_pesanan' => 'SELESAI',
        'created_by' => $kasir->id,
        'created_at' => now(),
        'updated_at' => now(),
    ]);
    DB::table('order_details')->insert([
        'order_detail_id' => 'ODT2027010200340',
        'order_id' => 'ORD2027010200340',
        'menu_id' => $menu->menu_id,
        'jumlah_porsi' => 20,
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    expect(fn () => $predictor->predict($menu, $target, 0.3))
        ->toThrow(ValidationException::class);

    // Sale exactly 56 days before target date MUST be included
    DB::table('orders')->insert([
        'order_id' => 'ORD2027010200341',
        'tanggal_waktu' => $target->subDays(56)->setTime(12, 0),
        'status_pesanan' => 'SELESAI',
        'created_by' => $kasir->id,
        'created_at' => now(),
        'updated_at' => now(),
    ]);
    DB::table('order_details')->insert([
        'order_detail_id' => 'ODT2027010200341',
        'order_id' => 'ORD2027010200341',
        'menu_id' => $menu->menu_id,
        'jumlah_porsi' => 40,
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    $result = $predictor->predict($menu, $target, 0.3);
    expect($result->prediksiPorsi)->toBeGreaterThanOrEqual(0.0)
        ->and($result->source)->toBe('baseline');
});

test('special-days check rejects invalid date format with 422 instead of 500 (issue #35)', function () {
    $manager = User::factory()->create(['role' => Role::MANAGER, 'email_verified_at' => now()]);

    $this->actingAs($manager)
        ->getJson('/api/special-days/not-a-valid-date')
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['date']);

    $this->actingAs($manager)
        ->getJson('/api/special-days/2027-01-15')
        ->assertOk()
        ->assertJson(['tanggal' => '2027-01-15', 'is_special_day' => false]);
});

test('purchase schedule rejects duplicate hari_pembelian on store and update (issue #36)', function () {
    $manager = User::factory()->create(['role' => Role::MANAGER, 'email_verified_at' => now()]);

    $firstId = $this->actingAs($manager)
        ->postJson('/api/purchase-schedules', ['hari_pembelian' => 'SENIN', 'aktif' => true])
        ->assertCreated()
        ->json('schedule_id');

    $this->actingAs($manager)
        ->postJson('/api/purchase-schedules', ['hari_pembelian' => 'SENIN', 'aktif' => true])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['hari_pembelian']);

    $secondId = $this->actingAs($manager)
        ->postJson('/api/purchase-schedules', ['hari_pembelian' => 'RABU', 'aktif' => true])
        ->assertCreated()
        ->json('schedule_id');

    $this->actingAs($manager)
        ->patchJson("/api/purchase-schedules/{$secondId}", ['hari_pembelian' => 'SENIN'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['hari_pembelian']);

    // Updating same schedule with its own day remains allowed
    $this->actingAs($manager)
        ->patchJson("/api/purchase-schedules/{$firstId}", ['hari_pembelian' => 'SENIN', 'aktif' => false])
        ->assertOk()
        ->assertJson(['schedule_id' => $firstId, 'aktif' => false]);
});

test('manager cannot demote themselves or remove the last active manager (issue #37)', function () {
    $manager = User::factory()->create(['role' => Role::MANAGER, 'email_verified_at' => now()]);
    $kasir = User::factory()->create(['role' => Role::KASIR, 'email_verified_at' => now()]);

    $this->actingAs($manager)
        ->patchJson("/api/users/{$manager->id}/role", ['role' => 'KASIR'])
        ->assertUnprocessable();

    $this->assertDatabaseHas('users', ['id' => $manager->id, 'role' => 'MANAGER']);

    // Changing another user's role still works
    $this->actingAs($manager)
        ->patchJson("/api/users/{$kasir->id}/role", ['role' => 'KITCHEN_STAFF'])
        ->assertOk()
        ->assertJson(['id' => $kasir->id, 'role' => 'KITCHEN_STAFF']);
});

test('dashboard normalizes waste units to kg and excludes cancelled orders from ordersToday (issues #38 and #39)', function () {
    $manager = User::factory()->create(['role' => Role::MANAGER, 'email_verified_at' => now()]);
    $kasir = User::factory()->create(['role' => Role::KASIR, 'email_verified_at' => now()]);
    $kitchen = User::factory()->create(['role' => Role::KITCHEN_STAFF, 'email_verified_at' => now()]);

    Ingredient::query()->create([
        'ingredient_id' => 'ING381',
        'nama_bahan' => 'Ayam',
        'satuan' => 'kg',
        'umur_simpan_hari' => 5,
        'faktor_susut' => 0.05,
    ]);
    Ingredient::query()->create([
        'ingredient_id' => 'ING382',
        'nama_bahan' => 'Bawang Merah',
        'satuan' => 'gram',
        'umur_simpan_hari' => 14,
        'faktor_susut' => 0.05,
    ]);

    DB::table('waste_records')->insert([
        [
            'waste_id' => 'WST2027010200381',
            'ingredient_id' => 'ING381',
            'batch_id' => null,
            'tanggal' => today()->toDateString(),
            'jumlah_terbuang' => 0.25,
            'alasan' => 'Rusak',
            'recorded_by' => $kitchen->id,
            'created_at' => now(),
            'updated_at' => now(),
        ],
        [
            'waste_id' => 'WST2027010200382',
            'ingredient_id' => 'ING382',
            'batch_id' => null,
            'tanggal' => today()->toDateString(),
            'jumlah_terbuang' => 200,
            'alasan' => 'Kedaluwarsa',
            'recorded_by' => $kitchen->id,
            'created_at' => now(),
            'updated_at' => now(),
        ],
    ]);

    DB::table('orders')->insert([
        [
            'order_id' => 'ORD2027010200391',
            'tanggal_waktu' => now(),
            'status_pesanan' => 'SELESAI',
            'created_by' => $kasir->id,
            'created_at' => now(),
            'updated_at' => now(),
        ],
        [
            'order_id' => 'ORD2027010200392',
            'tanggal_waktu' => now(),
            'status_pesanan' => 'BATAL',
            'created_by' => $kasir->id,
            'created_at' => now(),
            'updated_at' => now(),
        ],
    ]);

    $metrics = (new DashboardMetricsService)->forUser($manager);

    // 0.25 kg + 200 gram (0.20 kg) = 0.45 kg
    expect($metrics['summary']['wasteThisMonth'])->toBe(0.45)
        ->and($metrics['summary']['wasteToday'])->toBe(0.45)
        ->and($metrics['summary']['ordersToday'])->toBe(1);
});

test('deleting a purchase schedule referenced by recommendations returns 422 and preserves history (issue #45)', function () {
    $manager = User::factory()->create(['role' => Role::MANAGER, 'email_verified_at' => now()]);

    Ingredient::query()->create([
        'ingredient_id' => 'ING451',
        'nama_bahan' => 'Minyak Goreng',
        'satuan' => 'liter',
        'umur_simpan_hari' => 60,
        'faktor_susut' => 0,
    ]);

    $scheduleId = $this->actingAs($manager)
        ->postJson('/api/purchase-schedules', ['hari_pembelian' => 'KAMIS', 'aktif' => true])
        ->assertCreated()
        ->json('schedule_id');

    $this->actingAs($manager)
        ->postJson('/api/recommendations', [
            'recommendation_id' => 'PRC2027010200451',
            'ingredient_id' => 'ING451',
            'schedule_id' => $scheduleId,
            'tanggal_evaluasi' => today()->toDateString(),
            'kebutuhan_siklus' => 5,
            'safety_stock' => 1,
            'stok_layak_pakai' => 2,
            'jumlah_disarankan' => 4,
        ])
        ->assertCreated();

    $this->actingAs($manager)
        ->deleteJson("/api/purchase-schedules/{$scheduleId}")
        ->assertUnprocessable()
        ->assertJsonStructure(['message']);

    $this->assertDatabaseHas('purchase_schedules', ['schedule_id' => $scheduleId]);
    $this->assertDatabaseHas('purchase_recommendations', ['recommendation_id' => 'PRC2027010200451']);
});

test('deleting the last recipe ingredient of a menu with pending MENUNGGU orders returns 422 (issue #46)', function () {
    $manager = User::factory()->create(['role' => Role::MANAGER, 'email_verified_at' => now()]);
    $kasir = User::factory()->create(['role' => Role::KASIR, 'email_verified_at' => now()]);

    $ingredient = Ingredient::query()->create([
        'ingredient_id' => 'ING461',
        'nama_bahan' => 'Tahu',
        'satuan' => 'kg',
        'umur_simpan_hari' => 4,
        'faktor_susut' => 0,
    ]);

    InventoryBatch::query()->create([
        'batch_id' => 'IBT2027010200461',
        'ingredient_id' => $ingredient->ingredient_id,
        'jumlah_stok' => 5,
        'tanggal_masuk' => today(),
        'tanggal_kedaluwarsa' => today()->addDays(3),
    ]);

    $menu = Menu::query()->create([
        'menu_id' => 'MNU2027010200461',
        'nama_menu' => 'Tahu Crispy',
        'harga_jual' => 15000,
        'status_aktif' => true,
    ]);

    RecipeDetail::query()->create([
        'recipe_detail_id' => 'RCD461',
        'menu_id' => $menu->menu_id,
        'ingredient_id' => $ingredient->ingredient_id,
        'jumlah_per_porsi' => 0.2,
    ]);

    $this->actingAs($kasir)
        ->postJson('/api/orders', [
            'order_id' => 'ORD2027010200461',
            'tanggal_waktu' => now()->format('Y-m-d H:i:s'),
            'details' => [
                ['order_detail_id' => 'ODT2027010200461', 'menu_id' => $menu->menu_id, 'jumlah_porsi' => 2],
            ],
        ])
        ->assertCreated();

    $this->actingAs($manager)
        ->deleteJson("/api/menus/{$menu->menu_id}/recipes/RCD461")
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['recipe']);

    $this->assertDatabaseHas('recipe_details', ['recipe_detail_id' => 'RCD461']);
});
