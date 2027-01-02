<?php

use App\Enums\OrderStatus;
use App\Enums\PurchasePlanStatus;
use App\Enums\Role;
use App\Models\Ingredient;
use App\Models\InventoryBatch;
use App\Models\Menu;
use App\Models\MenuPrediction;
use App\Models\Order;
use App\Models\OrderDetail;
use App\Models\PurchasePlan;
use App\Models\RecipeDetail;
use App\Models\SpecialDay;
use App\Models\User;
use App\Models\WasteRecord;
use App\Services\DashboardMetricsService;
use App\Services\Forecasting\ExponentialSmoothingPredictor;
use App\Services\Forecasting\GeminiMenuPredictor;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;

uses(RefreshDatabase::class);

function makeVerifiedUser(Role $role, string $suffix): User
{
    $user = User::factory()->create([
        'name' => "User {$suffix}",
        'email' => "user_{$suffix}@frs.test",
        'role' => $role,
    ]);
    $user->forceFill(['email_verified_at' => now()])->save();

    return $user;
}

it('excludes target-date sales, future waste, and normalizes mixed-unit waste in GeminiMenuPredictor context (Issue #48)', function () {
    $kasir = makeVerifiedUser(Role::KASIR, 'iss48_kasir');
    $kitchen = makeVerifiedUser(Role::KITCHEN_STAFF, 'iss48_kitchen');
    $today = CarbonImmutable::today();

    $ingGram = Ingredient::query()->create([
        'ingredient_id' => 'IG4801',
        'nama_bahan' => 'Kopi Bubuk',
        'satuan' => 'gram',
        'umur_simpan_hari' => 30,
        'faktor_susut' => 0.05,
    ]);
    $ingLiter = Ingredient::query()->create([
        'ingredient_id' => 'IG4802',
        'nama_bahan' => 'Susu Segar',
        'satuan' => 'liter',
        'umur_simpan_hari' => 7,
        'faktor_susut' => 0.04,
    ]);
    $menu = Menu::query()->create([
        'menu_id' => 'MNU0000000004801',
        'nama_menu' => 'Kopi Susu',
        'harga_jual' => 25000,
        'status_aktif' => true,
    ]);
    RecipeDetail::query()->create(['recipe_detail_id' => 'RD4801', 'menu_id' => $menu->menu_id, 'ingredient_id' => $ingGram->ingredient_id, 'jumlah_per_porsi' => 18]);
    RecipeDetail::query()->create(['recipe_detail_id' => 'RD4802', 'menu_id' => $menu->menu_id, 'ingredient_id' => $ingLiter->ingredient_id, 'jumlah_per_porsi' => 0.2]);

    // Sale on t-56 (should be included), t-1 (included), and target day t (MUST NOT leak!)
    foreach ([56 => 12, 1 => 20, 0 => 99] as $offset => $qty) {
        $oid = sprintf('ORD0000000048%03d', $offset);
        Order::query()->create([
            'order_id' => $oid,
            'tanggal_waktu' => $today->subDays($offset)->setTime(12, 0),
            'status_pesanan' => OrderStatus::SELESAI,
            'created_by' => $kasir->id,
        ]);
        OrderDetail::query()->create([
            'order_detail_id' => sprintf('ODT0000000048%03d', $offset),
            'order_id' => $oid,
            'menu_id' => $menu->menu_id,
            'jumlah_porsi' => $qty,
        ]);
    }

    // Past waste: 500 gram (= 0.5 kg) + 1.5 liter = 2.0 normalized
    WasteRecord::query()->create(['waste_id' => 'WST0000000048001', 'ingredient_id' => $ingGram->ingredient_id, 'tanggal' => $today->subDays(2)->toDateString(), 'jumlah_terbuang' => 500, 'alasan' => 'Tumpah', 'recorded_by' => $kitchen->id]);
    WasteRecord::query()->create(['waste_id' => 'WST0000000048002', 'ingredient_id' => $ingLiter->ingredient_id, 'tanggal' => $today->subDay()->toDateString(), 'jumlah_terbuang' => 1.5, 'alasan' => 'Basi', 'recorded_by' => $kitchen->id]);
    // Target-day & future waste (MUST NOT leak!)
    WasteRecord::query()->create(['waste_id' => 'WST0000000048003', 'ingredient_id' => $ingLiter->ingredient_id, 'tanggal' => $today->toDateString(), 'jumlah_terbuang' => 10.0, 'alasan' => 'Target day', 'recorded_by' => $kitchen->id]);
    WasteRecord::query()->create(['waste_id' => 'WST0000000048004', 'ingredient_id' => $ingLiter->ingredient_id, 'tanggal' => $today->addDays(3)->toDateString(), 'jumlah_terbuang' => 25.0, 'alasan' => 'Future', 'recorded_by' => $kitchen->id]);

    $capturedPrompt = '';
    config(['services.gemini.api_key' => 'test-key-48']);
    Http::fake(function ($request) use (&$capturedPrompt) {
        $capturedPrompt = $request->data()['contents'][0]['parts'][0]['text'] ?? '';

        return Http::response([
            'candidates' => [['content' => ['parts' => [['text' => '{"prediksi_porsi": 18.0, "alasan": "Stabil"}']]]]],
        ], 200);
    });

    app(GeminiMenuPredictor::class)->predict($menu, $today, 0.3);

    $pos = strpos($capturedPrompt, "Context:\n");
    expect($pos)->not->toBeFalse();
    $context = json_decode(substr($capturedPrompt, (int) $pos + 9), true);

    expect($context['recent_sales'])->toHaveKey($today->subDays(56)->toDateString())
        ->and($context['recent_sales'])->toHaveKey($today->subDay()->toDateString())
        ->and($context['recent_sales'])->not->toHaveKey($today->toDateString())
        ->and((float) $context['recent_waste_total'])->toBe(2.0);
});

it('computes apples-to-apples daily Prediction vs Actual metrics without dropping zero predictions or counting pending orders (Issue #49)', function () {
    $manager = makeVerifiedUser(Role::MANAGER, 'iss49_mgr');
    $kasir = makeVerifiedUser(Role::KASIR, 'iss49_kasir');
    $today = CarbonImmutable::today();
    $yesterday = $today->subDay();

    $m1 = Menu::query()->create(['menu_id' => 'MNU0000000004901', 'nama_menu' => 'Menu A', 'harga_jual' => 20000, 'status_aktif' => true]);
    $m2 = Menu::query()->create(['menu_id' => 'MNU0000000004902', 'nama_menu' => 'Menu B', 'harga_jual' => 25000, 'status_aktif' => true]);

    // Yesterday: both M1 (20) and M2 (50) sold SELESAI, but ONLY M1 has prediction (0.0 -> 100% error!)
    Order::query()->create(['order_id' => 'ORD0000000049001', 'tanggal_waktu' => $yesterday->setTime(12, 0), 'status_pesanan' => OrderStatus::SELESAI, 'created_by' => $kasir->id]);
    OrderDetail::query()->create(['order_detail_id' => 'ODT0000000049001', 'order_id' => 'ORD0000000049001', 'menu_id' => $m1->menu_id, 'jumlah_porsi' => 20]);
    OrderDetail::query()->create(['order_detail_id' => 'ODT0000000049002', 'order_id' => 'ORD0000000049001', 'menu_id' => $m2->menu_id, 'jumlah_porsi' => 50]);

    // Today: M1 (10) & M2 (10) sold SELESAI + 50 MENUNGGU for M1 (must be excluded!)
    Order::query()->create(['order_id' => 'ORD0000000049002', 'tanggal_waktu' => $today->setTime(12, 0), 'status_pesanan' => OrderStatus::SELESAI, 'created_by' => $kasir->id]);
    OrderDetail::query()->create(['order_detail_id' => 'ODT0000000049003', 'order_id' => 'ORD0000000049002', 'menu_id' => $m1->menu_id, 'jumlah_porsi' => 10]);
    OrderDetail::query()->create(['order_detail_id' => 'ODT0000000049004', 'order_id' => 'ORD0000000049002', 'menu_id' => $m2->menu_id, 'jumlah_porsi' => 10]);
    Order::query()->create(['order_id' => 'ORD0000000049003', 'tanggal_waktu' => $today->setTime(13, 0), 'status_pesanan' => OrderStatus::MENUNGGU, 'created_by' => $kasir->id]);
    OrderDetail::query()->create(['order_detail_id' => 'ODT0000000049005', 'order_id' => 'ORD0000000049003', 'menu_id' => $m1->menu_id, 'jumlah_porsi' => 50]);

    // Predictions: Yesterday M1=0.0 only; Today M1=10.0 & M2=10.0
    MenuPrediction::query()->create(['prediction_id' => 'MPR0000000049001', 'menu_id' => $m1->menu_id, 'tanggal_prediksi' => $yesterday->toDateString(), 'level_permintaan' => 0, 'indeks_hari' => 1, 'prediksi_porsi' => 0.0, 'triggered_by' => $manager->id]);
    MenuPrediction::query()->create(['prediction_id' => 'MPR0000000049002', 'menu_id' => $m1->menu_id, 'tanggal_prediksi' => $today->toDateString(), 'level_permintaan' => 10, 'indeks_hari' => 1, 'prediksi_porsi' => 10.0, 'triggered_by' => $manager->id]);
    MenuPrediction::query()->create(['prediction_id' => 'MPR0000000049003', 'menu_id' => $m2->menu_id, 'tanggal_prediksi' => $today->toDateString(), 'level_permintaan' => 10, 'indeks_hari' => 1, 'prediksi_porsi' => 10.0, 'triggered_by' => $manager->id]);

    $metrics = app(DashboardMetricsService::class)->forUser($manager);
    $series = collect($metrics['chartSeries'])->keyBy('date');

    // Yesterday must pair M1 actual (20) only against M1 pred (0.0), NOT M1+M2 (70)!
    expect($series[$yesterday->toDateString()]['aktual'])->toBe(20.0)
        ->and($series[$yesterday->toDateString()]['prediksi'])->toBe(0.0)
        // Today must exclude MENUNGGU (50) and sum SELESAI M1+M2 (20)
        ->and($series[$today->toDateString()]['aktual'])->toBe(20.0)
        ->and($series[$today->toDateString()]['prediksi'])->toBe(20.0)
        // Both yesterday (100% error) and today (0% error) must be counted -> comparedDays = 2, avgPctError = 50.0
        ->and($metrics['chartSummary']['comparedDays'])->toBe(2)
        ->and($metrics['chartSummary']['avgPctError'])->toBe(50.0);
});

it('throws ValidationException when all historical sales occur on SpecialDay dates (Issue #50)', function () {
    $kasir = makeVerifiedUser(Role::KASIR, 'iss50_kasir');
    $today = CarbonImmutable::today();
    $specialDate = $today->subDays(5);

    SpecialDay::query()->create(['tanggal' => $specialDate->toDateString(), 'keterangan' => 'Libur Khusus']);
    $menu = Menu::query()->create(['menu_id' => 'MNU0000000005001', 'nama_menu' => 'Menu Khusus', 'harga_jual' => 20000, 'status_aktif' => true]);
    Order::query()->create(['order_id' => 'ORD0000000050001', 'tanggal_waktu' => $specialDate->setTime(12, 0), 'status_pesanan' => OrderStatus::SELESAI, 'created_by' => $kasir->id]);
    OrderDetail::query()->create(['order_detail_id' => 'ODT0000000050001', 'order_id' => 'ORD0000000050001', 'menu_id' => $menu->menu_id, 'jumlah_porsi' => 25]);

    expect(fn () => app(ExponentialSmoothingPredictor::class)->predict($menu, $today, 0.3))
        ->toThrow(ValidationException::class);
});

it('allows Manager to delete unused ingredients and blocks deleting referenced ingredients with 422 (Issue #53)', function () {
    $manager = makeVerifiedUser(Role::MANAGER, 'iss53_mgr');
    $kitchen = makeVerifiedUser(Role::KITCHEN_STAFF, 'iss53_kit');

    $unused = Ingredient::query()->create(['ingredient_id' => 'IG5301', 'nama_bahan' => 'Bahan Bebas', 'satuan' => 'kg', 'umur_simpan_hari' => 10, 'faktor_susut' => 0.05]);
    $used = Ingredient::query()->create(['ingredient_id' => 'IG5302', 'nama_bahan' => 'Bahan Terpakai', 'satuan' => 'kg', 'umur_simpan_hari' => 10, 'faktor_susut' => 0.05]);
    InventoryBatch::query()->create(['batch_id' => 'BCH0000000053001', 'ingredient_id' => $used->ingredient_id, 'jumlah_stok' => 5, 'tanggal_masuk' => today()->toDateString(), 'tanggal_kedaluwarsa' => today()->addDays(5)->toDateString(), 'recorded_by' => $kitchen->id]);

    // Non-manager forbidden
    $this->actingAs($kitchen)->deleteJson("/api/ingredients/{$unused->ingredient_id}")->assertForbidden();

    // Manager deleting referenced ingredient -> 422
    $this->actingAs($manager)->deleteJson("/api/ingredients/{$used->ingredient_id}")->assertStatus(422);

    // Manager deleting unused ingredient -> 200
    $this->actingAs($manager)->deleteJson("/api/ingredients/{$unused->ingredient_id}")->assertOk();
    $this->assertDatabaseMissing('ingredients', ['ingredient_id' => $unused->ingredient_id]);
});

it('redirects Kasir away from /dashboard to /orders and uses orders as default route (Issue #55)', function () {
    $kasir = makeVerifiedUser(Role::KASIR, 'iss55_kasir');
    $manager = makeVerifiedUser(Role::MANAGER, 'iss55_mgr');

    expect(Role::KASIR->defaultDashboardRoute())->toBe('orders')
        ->and(Role::KASIR->canAccessPath('/dashboard'))->toBeFalse()
        ->and(Role::KASIR->canAccessPath('/orders'))->toBeTrue();

    $this->actingAs($kasir)->get('/dashboard')->assertRedirect(route('orders'));
    $this->actingAs($kasir)->get('/orders')->assertOk();
    $this->actingAs($manager)->get('/dashboard')->assertOk();
});

it('enforces Purchasing Staff Purchase Plan visibility and authorization across API and DashboardMetricsService (Issue #58)', function () {
    $manager = makeVerifiedUser(Role::MANAGER, 'iss58_mgr');
    $purchasing = makeVerifiedUser(Role::PURCHASING_STAFF, 'iss58_pur');

    $approved = PurchasePlan::query()->create([
        'tanggal_evaluasi' => today()->toDateString(),
        'periode_mulai' => today()->toDateString(),
        'periode_selesai' => today()->addDays(2)->toDateString(),
        'tanggal_beli_disarankan' => today()->toDateString(),
        'tanggal_beli_disetujui' => today()->toDateString(),
        'status' => PurchasePlanStatus::DISETUJUI,
        'created_by' => $manager->id,
        'penyetujui_id' => $manager->id,
    ]);
    $pending = PurchasePlan::query()->create([
        'tanggal_evaluasi' => today()->toDateString(),
        'periode_mulai' => today()->toDateString(),
        'periode_selesai' => today()->addDays(2)->toDateString(),
        'tanggal_beli_disarankan' => today()->toDateString(),
        'status' => PurchasePlanStatus::MENUNGGU,
        'created_by' => $manager->id,
    ]);
    $rejected = PurchasePlan::query()->create([
        'tanggal_evaluasi' => today()->toDateString(),
        'periode_mulai' => today()->toDateString(),
        'periode_selesai' => today()->addDays(2)->toDateString(),
        'tanggal_beli_disarankan' => today()->toDateString(),
        'status' => PurchasePlanStatus::DITOLAK,
        'alasan_penolakan' => 'Stok cukup',
        'created_by' => $manager->id,
        'penyetujui_id' => $manager->id,
    ]);

    // Purchasing Staff index returns ONLY DISETUJUI
    $list = $this->actingAs($purchasing)->getJson('/api/purchase-plans')->assertOk()->json('data');
    expect(collect($list)->pluck('id')->all())->toBe([$approved->id]);

    // Purchasing Staff show allowed for DISETUJUI, forbidden for MENUNGGU & DITOLAK
    $this->actingAs($purchasing)->getJson("/api/purchase-plans/{$approved->id}")->assertOk();
    $this->actingAs($purchasing)->getJson("/api/purchase-plans/{$pending->id}")->assertForbidden();
    $this->actingAs($purchasing)->getJson("/api/purchase-plans/{$rejected->id}")->assertForbidden();

    // Purchasing Staff forbidden on Manager mutations
    $this->actingAs($purchasing)->postJson("/api/purchase-plans/{$pending->id}/approve", ['tanggal_beli' => today()->toDateString()])->assertForbidden();
    $this->actingAs($purchasing)->postJson("/api/purchase-plans/{$pending->id}/reject", ['alasan' => 'Test'])->assertForbidden();
    $this->actingAs($purchasing)->patchJson("/api/purchase-plans/{$approved->id}/purchase-date", ['tanggal_beli' => today()->addDay()->toDateString()])->assertForbidden();

    // DashboardMetricsService hides plansPending count from Purchasing Staff
    $purMetrics = app(DashboardMetricsService::class)->forUser($purchasing);
    $mgrMetrics = app(DashboardMetricsService::class)->forUser($manager);
    expect($purMetrics['summary']['plansPending'])->toBe(0)
        ->and($mgrMetrics['summary']['plansPending'])->toBe(1);
});
