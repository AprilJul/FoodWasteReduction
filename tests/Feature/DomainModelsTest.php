<?php

use App\Enums\OrderStatus;
use App\Enums\PurchasePlanStatus;
use App\Enums\Role;
use App\Models\Ingredient;
use App\Models\InventoryBatch;
use App\Models\Menu;
use App\Models\MenuPrediction;
use App\Models\Notification;
use App\Models\Order;
use App\Models\OrderDetail;
use App\Models\Purchase;
use App\Models\PurchaseDetail;
use App\Models\PurchasePlan;
use App\Models\PurchaseRecommendation;
use App\Models\PurchaseSchedule;
use App\Models\RecipeDetail;
use App\Models\SpecialDay;
use App\Models\Supplier;
use App\Models\User;
use App\Models\WasteRecord;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('OrderStatus enforces valid state transitions', function () {
    expect(OrderStatus::MENUNGGU->canTransitionTo(OrderStatus::DIPROSES))->toBeTrue()
        ->and(OrderStatus::MENUNGGU->canTransitionTo(OrderStatus::BATAL))->toBeTrue()
        ->and(OrderStatus::MENUNGGU->canTransitionTo(OrderStatus::SELESAI))->toBeFalse()
        ->and(OrderStatus::DIPROSES->canTransitionTo(OrderStatus::SELESAI))->toBeTrue()
        ->and(OrderStatus::DIPROSES->canTransitionTo(OrderStatus::BATAL))->toBeFalse()
        ->and(OrderStatus::SELESAI->canTransitionTo(OrderStatus::BATAL))->toBeFalse()
        ->and(OrderStatus::BATAL->canTransitionTo(OrderStatus::DIPROSES))->toBeFalse();
});

test('Menu, RecipeDetail, Ingredient, InventoryBatch, Order, and WasteRecord domain methods work end to end', function () {
    $user = User::factory()->create(['role' => Role::MANAGER]);
    expect($user->hasRole(Role::MANAGER))->toBeTrue();

    $ingredient = Ingredient::query()->create([
        'ingredient_id' => 'ING001',
        'nama_bahan' => 'Beras',
        'satuan' => 'kg',
        'umur_simpan_hari' => 30,
        'faktor_susut' => 0.05,
    ]);

    $batch1 = new InventoryBatch([
        'batch_id' => 'BTC0000000000001',
        'jumlah_stok' => 2.0,
        'tanggal_masuk' => today()->subDays(2),
        'tanggal_kedaluwarsa' => today()->addDays(2),
        'recorded_by' => $user->id,
    ]);
    $ingredient->tambahBatch($batch1);

    $batch2 = new InventoryBatch([
        'batch_id' => 'BTC0000000000002',
        'jumlah_stok' => 5.0,
        'tanggal_masuk' => today()->subDay(),
        'tanggal_kedaluwarsa' => today()->addDays(10),
        'recorded_by' => $user->id,
    ]);
    $ingredient->tambahBatch($batch2);

    expect($ingredient->hitungStokLayakPakai(today()))->toBe(7.0)
        ->and($ingredient->getBatchFefo(today())->first()?->batch_id)->toBe('BTC0000000000001')
        ->and($batch1->isLayakPakai(today()))->toBeTrue();

    $menu = Menu::query()->create([
        'menu_id' => 'MNU0000000000001',
        'nama_menu' => 'Nasi Goreng',
        'harga_jual' => 25000,
        'status_aktif' => true,
    ]);
    $menu->tambahResep(new RecipeDetail([
        'recipe_detail_id' => 'RCP001',
        'ingredient_id' => $ingredient->ingredient_id,
        'jumlah_per_porsi' => 0.5,
    ]));

    expect($menu->isAktif())->toBeTrue()
        ->and($menu->getDaftarResep())->toHaveCount(1)
        ->and($menu->getDaftarResep()->first()?->hitungKebutuhanBahan(6))->toBe(3.0);

    $order = Order::query()->create([
        'order_id' => 'ORD0000000000001',
        'tanggal_waktu' => now(),
        'status_pesanan' => OrderStatus::MENUNGGU,
        'created_by' => $user->id,
    ]);
    $order->tambahDetail(new OrderDetail([
        'order_detail_id' => 'ODT0000000000001',
        'menu_id' => $menu->menu_id,
        'jumlah_porsi' => 6,
    ]));

    expect($order->cekKetersediaanBahan())->toBeTrue();

    $order->prosesPesanan();
    expect($order->fresh()?->status_pesanan)->toBe(OrderStatus::DIPROSES)
        ->and((float) $batch1->fresh()?->jumlah_stok)->toBe(0.0)
        ->and((float) $batch2->fresh()?->jumlah_stok)->toBe(4.0);

    $order->selesaikanPesanan();
    expect($order->fresh()?->status_pesanan)->toBe(OrderStatus::SELESAI);

    $waste = new WasteRecord([
        'waste_id' => 'WST0000000000001',
        'ingredient_id' => $ingredient->ingredient_id,
        'batch_id' => $batch2->batch_id,
        'tanggal' => today(),
        'jumlah_terbuang' => 1.0,
        'alasan' => 'Tumpah',
        'recorded_by' => $user->id,
    ]);
    $waste->catatWaste();

    expect($waste->getJumlahTerbuang())->toBe(1.0)
        ->and((float) $batch2->fresh()?->jumlah_stok)->toBe(3.0);
});

test('SpecialDay, MenuPrediction, PurchaseSchedule, PurchasePlan, PurchaseRecommendation, Purchase, PurchaseDetail, Supplier, and Notification work', function () {
    $manager = User::factory()->create(['role' => Role::MANAGER]);

    SpecialDay::query()->create([
        'tanggal' => today()->toDateString(),
        'keterangan' => 'Hari Libur Nasional',
    ]);
    expect(SpecialDay::isSpecialDay(today()))->toBeTrue();

    $ingredient = Ingredient::query()->create([
        'ingredient_id' => 'ING002',
        'nama_bahan' => 'Ayam',
        'satuan' => 'kg',
        'umur_simpan_hari' => 5,
        'faktor_susut' => 0.1,
    ]);

    $menu = Menu::query()->create([
        'menu_id' => 'MNU0000000000002',
        'nama_menu' => 'Ayam Bakar',
        'harga_jual' => 35000,
        'status_aktif' => true,
    ]);
    $menu->tambahResep(new RecipeDetail([
        'recipe_detail_id' => 'RCP002',
        'ingredient_id' => $ingredient->ingredient_id,
        'jumlah_per_porsi' => 0.25,
    ]));

    $prediction = MenuPrediction::query()->create([
        'prediction_id' => 'MPR0000000000001',
        'menu_id' => $menu->menu_id,
        'tanggal_prediksi' => today()->addDay(),
        'level_permintaan' => 20,
        'indeks_hari' => 1.0,
        'prediksi_porsi' => 20,
        'triggered_by' => $manager->id,
    ]);
    expect($prediction->konversiKebutuhanBahan()['ING002'])->toEqualWithDelta(5.5, 0.0001)
        ->and($prediction->hitungMape(25))->toBe(20.0);

    $schedule = PurchaseSchedule::query()->create([
        'hari_pembelian' => 'SENIN',
        'panjang_siklus_hari' => 3,
        'aktif' => true,
        'managed_by' => $manager->id,
    ]);
    $schedule->aturHariTinjau('selasa');
    expect($schedule->fresh()?->hari_pembelian)->toBe('SELASA')
        ->and($schedule->hitungRentangSiklus())->toBe(3);

    $plan = PurchasePlan::query()->create([
        'tanggal_evaluasi' => today(),
        'periode_mulai' => today(),
        'periode_selesai' => today()->addDays(3),
        'tanggal_beli_disarankan' => today()->addDay(),
        'status' => PurchasePlanStatus::MENUNGGU,
        'created_by' => $manager->id,
    ]);

    $recommendation = PurchaseRecommendation::query()->create([
        'recommendation_id' => 'REC0000000000001',
        'ingredient_id' => $ingredient->ingredient_id,
        'schedule_id' => $schedule->schedule_id,
        'purchase_plan_id' => $plan->id,
        'tanggal_evaluasi' => today(),
        'kebutuhan_siklus' => 10,
        'safety_stock' => 2,
        'target_stock' => 12,
        'stok_layak_pakai' => 2,
        'jumlah_disarankan' => 10,
    ]);
    $recommendation->ubahJumlahDisetujui(11);
    expect($recommendation->hitungSelisihRelatif())->toBe(10.0)
        ->and($plan->isTanpaRevisiBesar())->toBeTrue();

    User::factory()->create(['role' => Role::PURCHASING_STAFF]);
    $plan->setujui($manager, today()->addDays(2));
    expect($plan->fresh()?->status)->toBe(PurchasePlanStatus::DISETUJUI);

    /** @var Notification $notification */
    $notification = $plan->notifications()->firstOrFail();
    expect($notification->isSudahDibaca())->toBeFalse();
    $notification->tandaiDibaca();
    expect($notification->fresh()?->isSudahDibaca())->toBeTrue();

    $supplier = Supplier::query()->create([
        'supplier_id' => 'SUP001',
        'nama_supplier' => 'PT Sumber Pangan',
        'lama_pengiriman' => 2,
        'kontak' => '08123456789',
    ]);
    expect($supplier->getNamaSupplier())->toBe('PT Sumber Pangan')
        ->and($supplier->getLamaPengiriman())->toBe(2)
        ->and($supplier->getKontak())->toBe('08123456789');

    $purchase = Purchase::query()->create([
        'purchase_id' => 'PRC0000000000001',
        'supplier_id' => $supplier->supplier_id,
        'purchase_plan_id' => $plan->id,
        'tanggal_pembelian' => today(),
        'recorded_by' => $manager->id,
    ]);
    $purchase->tambahDetail(new PurchaseDetail([
        'purchase_detail_id' => 'PDT0000000000001',
        'ingredient_id' => $ingredient->ingredient_id,
        'jumlah' => 10,
        'harga_satuan' => 45000,
    ]));

    expect($purchase->hitungTotal())->toBe(450000.0)
        ->and($purchase->getDaftarDetail())->toHaveCount(1);
});
