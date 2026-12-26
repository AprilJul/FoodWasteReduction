<?php

use App\Enums\OrderStatus;
use App\Enums\Role;
use App\Models\Ingredient;
use App\Models\Menu;
use App\Models\MenuPrediction;
use App\Models\Order;
use App\Models\OrderDetail;
use App\Models\RecipeDetail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

function setupMenusWithCompletedOrders(): array
{
    $manager = User::factory()->create(['role' => Role::MANAGER]);

    $ingredient = Ingredient::query()->create([
        'ingredient_id' => 'ING020',
        'nama_bahan' => 'Beras',
        'satuan' => 'kg',
        'umur_simpan_hari' => 30,
        'faktor_susut' => 0.05,
    ]);

    $menuA = Menu::query()->create([
        'menu_id' => 'MNU0000000000020',
        'nama_menu' => 'Nasi Goreng Spesial',
        'harga_jual' => 30000,
        'status_aktif' => true,
    ]);

    $menuB = Menu::query()->create([
        'menu_id' => 'MNU0000000000021',
        'nama_menu' => 'Nasi Ayam Geprek',
        'harga_jual' => 28000,
        'status_aktif' => true,
    ]);

    RecipeDetail::query()->create([
        'recipe_detail_id' => 'RCP020',
        'menu_id' => $menuA->menu_id,
        'ingredient_id' => $ingredient->ingredient_id,
        'jumlah_per_porsi' => 0.25,
    ]);

    RecipeDetail::query()->create([
        'recipe_detail_id' => 'RCP021',
        'menu_id' => $menuB->menu_id,
        'ingredient_id' => $ingredient->ingredient_id,
        'jumlah_per_porsi' => 0.2,
    ]);

    Order::query()->create([
        'order_id' => 'ORD0000000000201',
        'tanggal_waktu' => today()->subDays(2)->setTime(12, 0),
        'status_pesanan' => OrderStatus::SELESAI,
        'created_by' => $manager->id,
    ]);

    OrderDetail::query()->create([
        'order_detail_id' => 'ODT0000000000201',
        'order_id' => 'ORD0000000000201',
        'menu_id' => $menuA->menu_id,
        'jumlah_porsi' => 15,
    ]);

    OrderDetail::query()->create([
        'order_detail_id' => 'ODT0000000000202',
        'order_id' => 'ORD0000000000201',
        'menu_id' => $menuB->menu_id,
        'jumlah_porsi' => 10,
    ]);

    return [$manager, $menuA, $menuB];
}

test('prediction updates existing record instead of throwing duplicate key error for same menu and date', function () {
    [$manager, $menuA] = setupMenusWithCompletedOrders();
    $targetDate = today()->addDays(5)->toDateString();

    // A. New prediction
    $first = $this->actingAs($manager)->postJson("/api/menus/{$menuA->menu_id}/predictions", [
        'prediction_id' => 'MPR0000000000301',
        'tanggal' => $targetDate,
        'alpha' => 0.3,
    ]);

    $first->assertCreated()
        ->assertJsonPath('prediction.prediction_id', 'MPR0000000000301')
        ->assertJsonPath('updated', false);

    // B & E. Repeated prediction with same menu and date (and different alpha)
    $second = $this->actingAs($manager)->postJson("/api/menus/{$menuA->menu_id}/predictions", [
        'prediction_id' => 'MPR0000000000302',
        'tanggal' => $targetDate,
        'alpha' => 0.6,
    ]);

    $second->assertOk()
        ->assertJsonPath('prediction.prediction_id', 'MPR0000000000301')
        ->assertJsonPath('updated', true);

    expect(MenuPrediction::query()->where('menu_id', $menuA->menu_id)->whereDate('tanggal_prediksi', $targetDate)->count())
        ->toBe(1);
});

test('prediction creates separate records for different dates and different menus', function () {
    [$manager, $menuA, $menuB] = setupMenusWithCompletedOrders();
    $date1 = today()->addDays(5)->toDateString();
    $date2 = today()->addDays(6)->toDateString();

    // C. Same menu, different date
    $this->actingAs($manager)->postJson("/api/menus/{$menuA->menu_id}/predictions", [
        'prediction_id' => 'MPR0000000000401',
        'tanggal' => $date1,
        'alpha' => 0.3,
    ])->assertCreated();

    $this->actingAs($manager)->postJson("/api/menus/{$menuA->menu_id}/predictions", [
        'prediction_id' => 'MPR0000000000402',
        'tanggal' => $date2,
        'alpha' => 0.3,
    ])->assertCreated();

    // D. Different menu, same date
    $this->actingAs($manager)->postJson("/api/menus/{$menuB->menu_id}/predictions", [
        'prediction_id' => 'MPR0000000000403',
        'tanggal' => $date1,
        'alpha' => 0.3,
    ])->assertCreated();

    expect(MenuPrediction::query()->count())->toBe(3);
});
