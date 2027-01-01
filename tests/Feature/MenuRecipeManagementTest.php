<?php

use App\Enums\Role;
use App\Models\Ingredient;
use App\Models\Menu;
use App\Models\RecipeDetail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('manager can add, prevent duplicates, update quantity, and delete recipe ingredients', function () {
    $manager = User::factory()->create(['role' => Role::MANAGER]);
    $kasir = User::factory()->create(['role' => Role::KASIR]);

    $ingredient = Ingredient::query()->create([
        'ingredient_id' => 'ING301',
        'nama_bahan' => 'Beras',
        'satuan' => 'kg',
        'umur_simpan_hari' => 30,
        'faktor_susut' => 0.05,
    ]);

    $menu = Menu::query()->create([
        'menu_id' => 'MNU0000000000301',
        'nama_menu' => 'Nasi Uduk',
        'harga_jual' => 25000,
        'status_aktif' => true,
    ]);

    // Add recipe ingredient
    $this->actingAs($manager)
        ->postJson("/api/menus/{$menu->menu_id}/recipes", [
            'recipe_detail_id' => 'RCD301',
            'ingredient_id' => $ingredient->ingredient_id,
            'jumlah_per_porsi' => 0.15,
        ])
        ->assertCreated()
        ->assertJsonPath('nama_bahan', 'Beras')
        ->assertJsonPath('satuan', 'kg');

    // Duplicate ingredient in same menu is rejected with 422
    $this->actingAs($manager)
        ->postJson("/api/menus/{$menu->menu_id}/recipes", [
            'recipe_detail_id' => 'RCD302',
            'ingredient_id' => $ingredient->ingredient_id,
            'jumlah_per_porsi' => 0.2,
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['ingredient_id']);

    // Invalid quantity (<= 0) is rejected with 422
    $this->actingAs($manager)
        ->patchJson("/api/menus/{$menu->menu_id}/recipes/RCD301", [
            'jumlah_per_porsi' => 0,
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['jumlah_per_porsi']);

    // Update quantity succeeds and persists
    $this->actingAs($manager)
        ->patchJson("/api/menus/{$menu->menu_id}/recipes/RCD301", [
            'jumlah_per_porsi' => 0.25,
        ])
        ->assertOk()
        ->assertJsonPath('nama_bahan', 'Beras');

    expect((float) RecipeDetail::query()->whereKey('RCD301')->value('jumlah_per_porsi'))->toBe(0.25);

    // Non-manager cannot update or delete recipe ingredients
    $this->actingAs($kasir)
        ->patchJson("/api/menus/{$menu->menu_id}/recipes/RCD301", ['jumlah_per_porsi' => 0.3])
        ->assertForbidden();

    $this->actingAs($kasir)
        ->deleteJson("/api/menus/{$menu->menu_id}/recipes/RCD301")
        ->assertForbidden();

    // Manager deletes recipe ingredient
    $this->actingAs($manager)
        ->deleteJson("/api/menus/{$menu->menu_id}/recipes/RCD301")
        ->assertNoContent();

    expect(RecipeDetail::query()->whereKey('RCD301')->exists())->toBeFalse();
});
