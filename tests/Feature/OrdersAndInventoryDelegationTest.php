<?php

use App\Enums\OrderStatus;
use App\Enums\Role;
use App\Models\Ingredient;
use App\Models\InventoryBatch;
use App\Models\Menu;
use App\Models\Order;
use App\Models\OrderDetail;
use App\Models\RecipeDetail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('order endpoints delegate FEFO reduction and status transitions to domain models', function () {
    $kasir = User::factory()->create(['role' => Role::KASIR]);
    $kitchen = User::factory()->create(['role' => Role::KITCHEN_STAFF]);

    $ingredient = Ingredient::query()->create([
        'ingredient_id' => 'ING101',
        'nama_bahan' => 'Ayam',
        'satuan' => 'kg',
        'umur_simpan_hari' => 5,
        'faktor_susut' => 0.2,
    ]);

    $batch1 = InventoryBatch::query()->create([
        'batch_id' => 'IBT0000000000101',
        'ingredient_id' => $ingredient->ingredient_id,
        'jumlah_stok' => 2.0,
        'tanggal_masuk' => today()->subDays(2),
        'tanggal_kedaluwarsa' => today()->addDays(2),
        'recorded_by' => $kitchen->id,
    ]);

    $batch2 = InventoryBatch::query()->create([
        'batch_id' => 'IBT0000000000102',
        'ingredient_id' => $ingredient->ingredient_id,
        'jumlah_stok' => 5.0,
        'tanggal_masuk' => today()->subDay(),
        'tanggal_kedaluwarsa' => today()->addDays(5),
        'recorded_by' => $kitchen->id,
    ]);

    $menu = Menu::query()->create([
        'menu_id' => 'MNU0000000000101',
        'nama_menu' => 'Ayam Bakar',
        'harga_jual' => 30000,
        'status_aktif' => true,
    ]);

    RecipeDetail::query()->create([
        'recipe_detail_id' => 'RCD101',
        'menu_id' => $menu->menu_id,
        'ingredient_id' => $ingredient->ingredient_id,
        'jumlah_per_porsi' => 0.5,
    ]);

    $order = Order::query()->create([
        'order_id' => 'ORD0000000000101',
        'tanggal_waktu' => now(),
        'status_pesanan' => OrderStatus::MENUNGGU,
        'created_by' => $kasir->id,
    ]);

    OrderDetail::query()->create([
        'order_detail_id' => 'ODT0000000000101',
        'order_id' => $order->order_id,
        'menu_id' => $menu->menu_id,
        'jumlah_porsi' => 6,
    ]);

    $this->actingAs($kitchen)
        ->getJson("/api/orders/{$order->order_id}/availability")
        ->assertOk()
        ->assertJson(['available' => true, 'shortages' => []]);

    // 6 portions * 0.5 kg = 3.0 kg (gross recipe amount, no 1 + faktor_susut)
    $this->actingAs($kitchen)
        ->postJson("/api/orders/{$order->order_id}/process")
        ->assertOk()
        ->assertJsonPath('status_pesanan', OrderStatus::DIPROSES->value);

    expect((float) $batch1->fresh()?->jumlah_stok)->toBe(0.0)
        ->and((float) $batch2->fresh()?->jumlah_stok)->toBe(4.0);

    // Processed orders cannot be cancelled
    $this->actingAs($kasir)
        ->postJson("/api/orders/{$order->order_id}/cancel")
        ->assertUnprocessable();

    $this->actingAs($kitchen)
        ->postJson("/api/orders/{$order->order_id}/complete")
        ->assertOk()
        ->assertJsonPath('status_pesanan', OrderStatus::SELESAI->value);
});

test('ingredient, inventory batch, and waste endpoints delegate to domain models and validate via FormRequests', function () {
    $kitchen = User::factory()->create(['role' => Role::KITCHEN_STAFF]);

    $ingredient = Ingredient::query()->create([
        'ingredient_id' => 'ING102',
        'nama_bahan' => 'Wortel',
        'satuan' => 'kg',
        'umur_simpan_hari' => 7,
        'faktor_susut' => 0.1,
    ]);

    $batch = InventoryBatch::query()->create([
        'batch_id' => 'IBT0000000000103',
        'ingredient_id' => $ingredient->ingredient_id,
        'jumlah_stok' => 4.0,
        'tanggal_masuk' => today()->subDay(),
        'tanggal_kedaluwarsa' => today()->addDays(4),
        'recorded_by' => $kitchen->id,
    ]);

    $this->actingAs($kitchen)
        ->getJson("/api/ingredients/{$ingredient->ingredient_id}/usable-stock")
        ->assertOk()
        ->assertJsonPath('stok_layak_pakai', 4);

    $this->actingAs($kitchen)
        ->getJson("/api/inventory-batches/{$batch->batch_id}/usable")
        ->assertOk()
        ->assertJsonPath('layak_pakai', true);

    $this->actingAs($kitchen)
        ->postJson("/api/ingredients/{$ingredient->ingredient_id}/reduce-fefo", ['jumlah' => 1.5])
        ->assertOk();

    expect((float) $batch->fresh()?->jumlah_stok)->toBe(2.5);

    // Waste exceeding remaining batch stock returns 422 on jumlah_terbuang
    $this->actingAs($kitchen)
        ->postJson('/api/waste-records', [
            'waste_id' => 'WST0000000000101',
            'batch_id' => $batch->batch_id,
            'tanggal' => today()->toDateString(),
            'jumlah_terbuang' => 5.0,
            'alasan' => 'Busuk',
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['jumlah_terbuang']);

    // Valid waste record delegates to WasteRecord::catatWaste()
    $this->actingAs($kitchen)
        ->postJson('/api/waste-records', [
            'waste_id' => 'WST0000000000101',
            'batch_id' => $batch->batch_id,
            'tanggal' => today()->toDateString(),
            'jumlah_terbuang' => 1.0,
            'alasan' => 'Busuk',
        ])
        ->assertCreated();

    expect((float) $batch->fresh()?->jumlah_stok)->toBe(1.5);
});

test('order creation rejects orders when usable ingredient stock is insufficient', function () {
    $kasir = User::factory()->create(['role' => Role::KASIR]);
    $kitchen = User::factory()->create(['role' => Role::KITCHEN_STAFF]);

    $ingredient = Ingredient::query()->create([
        'ingredient_id' => 'ING201',
        'nama_bahan' => 'Daging Sapi',
        'satuan' => 'kg',
        'umur_simpan_hari' => 5,
        'faktor_susut' => 0.1,
    ]);

    InventoryBatch::query()->create([
        'batch_id' => 'IBT0000000000201',
        'ingredient_id' => $ingredient->ingredient_id,
        'jumlah_stok' => 1.0,
        'tanggal_masuk' => today()->subDay(),
        'tanggal_kedaluwarsa' => today()->addDays(3),
        'recorded_by' => $kitchen->id,
    ]);

    $menu = Menu::query()->create([
        'menu_id' => 'MNU0000000000201',
        'nama_menu' => 'Rendang Sapi',
        'harga_jual' => 45000,
        'status_aktif' => true,
    ]);

    RecipeDetail::query()->create([
        'recipe_detail_id' => 'RCD201',
        'menu_id' => $menu->menu_id,
        'ingredient_id' => $ingredient->ingredient_id,
        'jumlah_per_porsi' => 0.5,
    ]);

    // 3 portions require 1.5 kg, only 1.0 kg usable -> 422 and rolled back
    $this->actingAs($kasir)
        ->postJson('/api/orders', [
            'order_id' => 'ORD0000000000201',
            'tanggal_waktu' => now()->format('Y-m-d H:i:s'),
            'details' => [
                [
                    'order_detail_id' => 'ODT0000000000201',
                    'menu_id' => $menu->menu_id,
                    'jumlah_porsi' => 3,
                ],
            ],
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['details'])
        ->assertJsonPath('shortages.0.ingredient_id', 'ING201');

    expect(Order::query()->whereKey('ORD0000000000201')->exists())->toBeFalse()
        ->and(OrderDetail::query()->whereKey('ODT0000000000201')->exists())->toBeFalse();

    // 2 portions require 1.0 kg -> 201 Created
    $this->actingAs($kasir)
        ->postJson('/api/orders', [
            'order_id' => 'ORD0000000000202',
            'tanggal_waktu' => now()->format('Y-m-d H:i:s'),
            'details' => [
                [
                    'order_detail_id' => 'ODT0000000000202',
                    'menu_id' => $menu->menu_id,
                    'jumlah_porsi' => 2,
                ],
            ],
        ])
        ->assertCreated()
        ->assertJsonPath('order_id', 'ORD0000000000202');
});

test('order index supports pagination, status filter, and search across more than 20 orders', function () {
    $kasir = User::factory()->create(['role' => Role::KASIR]);

    for ($i = 1; $i <= 25; $i++) {
        Order::query()->create([
            'order_id' => sprintf('ORD00000000003%02d', $i),
            'tanggal_waktu' => now()->subMinutes(30 - $i),
            'status_pesanan' => $i <= 5 ? OrderStatus::SELESAI : OrderStatus::MENUNGGU,
            'created_by' => $kasir->id,
        ]);
    }

    $this->actingAs($kasir)
        ->getJson('/api/orders?page=1')
        ->assertOk()
        ->assertJsonPath('total', 25)
        ->assertJsonPath('last_page', 2)
        ->assertJsonCount(20, 'data');

    $this->actingAs($kasir)
        ->getJson('/api/orders?page=2')
        ->assertOk()
        ->assertJsonPath('current_page', 2)
        ->assertJsonCount(5, 'data');

    $this->actingAs($kasir)
        ->getJson('/api/orders?status=SELESAI')
        ->assertOk()
        ->assertJsonPath('total', 5)
        ->assertJsonCount(5, 'data');

    $this->actingAs($kasir)
        ->getJson('/api/orders?search=ORD0000000000301')
        ->assertOk()
        ->assertJsonPath('total', 1)
        ->assertJsonPath('data.0.order_id', 'ORD0000000000301');
});
