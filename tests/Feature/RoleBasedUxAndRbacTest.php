<?php

use App\Enums\Role;
use App\Models\User;
use Illuminate\Support\Facades\DB;

function makeRoleUser(Role $role): User
{
    return User::factory()->create([
        'role' => $role,
        'email_verified_at' => now(),
    ]);
}

test('manager can access allowed pages and is redirected from operational pages of other roles', function () {
    $manager = makeRoleUser(Role::MANAGER);

    $this->actingAs($manager)->get('/dashboard')->assertOk();
    $this->actingAs($manager)->get('/forecasts')->assertOk();
    $this->actingAs($manager)->get('/purchasing')->assertOk();
    $this->actingAs($manager)->get('/inventory')->assertOk();
    $this->actingAs($manager)->get('/inventory?tab=stock')->assertOk();
    $this->actingAs($manager)->getJson('/api/inventory-batches')->assertOk();
    $this->actingAs($manager)->get('/menus')->assertOk();

    // After visiting /menus (allowed), trying /orders redirects back to /menus
    $this->actingAs($manager)
        ->get('/orders')
        ->assertRedirect('/menus')
        ->assertSessionHas('error');

    // With valid allowed previous URL -> redirects back to previous allowed page
    $this->actingAs($manager)
        ->from('/forecasts')
        ->get('/orders')
        ->assertRedirect('/forecasts')
        ->assertSessionHas('error');

    // With disallowed previous URL -> falls back to dashboard (no loop)
    $this->actingAs($manager)
        ->from('/orders')
        ->get('/orders')
        ->assertRedirect(route('dashboard'));
});

test('kitchen staff can access kitchen pages and is redirected from forbidden pages', function () {
    $kitchen = makeRoleUser(Role::KITCHEN_STAFF);

    $this->actingAs($kitchen)->get('/dashboard')->assertOk();
    $this->actingAs($kitchen)->get('/orders')->assertOk();
    $this->actingAs($kitchen)->get('/inventory')->assertOk();

    $this->actingAs($kitchen)->from('/orders')->get('/purchasing')->assertRedirect('/orders');
    $this->actingAs($kitchen)->from('/purchasing')->get('/forecasts')->assertRedirect(route('dashboard'));
    $this->actingAs($kitchen)->from('/forecasts')->get('/menus')->assertRedirect(route('dashboard'));
});

test('purchasing staff can access purchasing and receiving pages and is redirected from forbidden pages', function () {
    $purchasing = makeRoleUser(Role::PURCHASING_STAFF);

    $this->actingAs($purchasing)->get('/dashboard')->assertOk();
    $this->actingAs($purchasing)->get('/purchasing')->assertOk();
    $this->actingAs($purchasing)->get('/inventory')->assertOk();

    $this->actingAs($purchasing)->from('/purchasing')->get('/orders')->assertRedirect('/purchasing');
    $this->actingAs($purchasing)->from('/orders')->get('/forecasts')->assertRedirect(route('dashboard'));
    $this->actingAs($purchasing)->from('/forecasts')->get('/menus')->assertRedirect(route('dashboard'));
});

test('kasir can access orders and is redirected away from dashboard and forbidden pages', function () {
    $kasir = makeRoleUser(Role::KASIR);

    $this->actingAs($kasir)->get('/dashboard')->assertRedirect(route('orders'));
    $this->actingAs($kasir)->get('/orders')->assertOk();

    $this->actingAs($kasir)->from('/orders')->get('/inventory')->assertRedirect('/orders');
    $this->actingAs($kasir)->from('/inventory')->get('/purchasing')->assertRedirect(route('orders'));
    $this->actingAs($kasir)->from('/purchasing')->get('/forecasts')->assertRedirect(route('orders'));
    $this->actingAs($kasir)->from('/forecasts')->get('/menus')->assertRedirect(route('orders'));
});

test('backend API enforces strict role boundaries across all four roles', function () {
    $manager = makeRoleUser(Role::MANAGER);
    $kitchen = makeRoleUser(Role::KITCHEN_STAFF);
    $purchasing = makeRoleUser(Role::PURCHASING_STAFF);
    $kasir = makeRoleUser(Role::KASIR);

    // Manager cannot execute operational actions of Kasir, Kitchen, or Purchasing Staff
    $this->actingAs($manager)->postJson('/api/orders', [])->assertForbidden();
    $this->actingAs($manager)->postJson('/api/orders/ORD0000000000001/process')->assertForbidden();
    $this->actingAs($manager)->postJson('/api/orders/ORD0000000000001/cancel')->assertForbidden();
    $this->actingAs($manager)->postJson('/api/waste-records', [])->assertForbidden();
    $this->actingAs($manager)->postJson('/api/inventory-batches', [])->assertForbidden();
    $this->actingAs($manager)->postJson('/api/purchases', [])->assertForbidden();
    $this->actingAs($manager)->getJson('/api/suppliers')->assertForbidden();
    $this->actingAs($manager)->postJson('/api/suppliers', [])->assertForbidden();

    // Kitchen Staff cannot create or cancel orders, receive batches, or access purchasing/forecasts
    $this->actingAs($kitchen)->postJson('/api/orders', [])->assertForbidden();
    $this->actingAs($kitchen)->postJson('/api/orders/ORD0000000000001/cancel')->assertForbidden();
    $this->actingAs($kitchen)->postJson('/api/inventory-batches', [])->assertForbidden();
    $this->actingAs($kitchen)->getJson('/api/suppliers')->assertForbidden();
    $this->actingAs($kitchen)->getJson('/api/purchase-plans')->assertForbidden();
    $this->actingAs($kitchen)->postJson('/api/menus/MNU0000000000001/predictions', [])->assertForbidden();

    // Purchasing Staff cannot run predictions, approve plans, record waste, or touch orders
    $this->actingAs($purchasing)->postJson('/api/menus/MNU0000000000001/predictions', [])->assertForbidden();
    $this->actingAs($purchasing)->postJson('/api/purchase-plans', [])->assertForbidden();
    $this->actingAs($purchasing)->postJson('/api/purchase-plans/1/approve', [])->assertForbidden();
    $this->actingAs($purchasing)->postJson('/api/waste-records', [])->assertForbidden();
    $this->actingAs($purchasing)->getJson('/api/orders')->assertForbidden();
    $this->actingAs($purchasing)->postJson('/api/orders', [])->assertForbidden();

    // Kasir cannot process orders or access inventory, purchasing, suppliers, waste, or forecasts
    $this->actingAs($kasir)->postJson('/api/orders/ORD0000000000001/process')->assertForbidden();
    $this->actingAs($kasir)->postJson('/api/orders/ORD0000000000001/complete')->assertForbidden();
    $this->actingAs($kasir)->getJson('/api/ingredients')->assertForbidden();
    $this->actingAs($kasir)->getJson('/api/inventory-batches')->assertForbidden();
    $this->actingAs($kasir)->getJson('/api/suppliers')->assertForbidden();
    $this->actingAs($kasir)->getJson('/api/purchase-plans')->assertForbidden();
    $this->actingAs($kasir)->postJson('/api/waste-records', [])->assertForbidden();
});

test('cross-role purchase plan approval notifies purchasing staff and enforces approved plan for PO and mandatory batch receiving', function () {
    $manager = makeRoleUser(Role::MANAGER);
    $purchasing = makeRoleUser(Role::PURCHASING_STAFF);

    DB::table('ingredients')->insert([
        'ingredient_id' => 'ING901',
        'nama_bahan' => 'Ayam Fillet',
        'satuan' => 'kg',
        'umur_simpan_hari' => 5,
        'faktor_susut' => 0.05,
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    $planId = DB::table('purchase_plans')->insertGetId([
        'tanggal_evaluasi' => today()->toDateString(),
        'periode_mulai' => today()->toDateString(),
        'periode_selesai' => today()->addDays(2)->toDateString(),
        'status' => 'MENUNGGU',
        'created_by' => $manager->id,
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    // Purchasing Staff cannot see unapproved plan
    $this->actingAs($purchasing)->getJson("/api/purchase-plans/{$planId}")->assertForbidden();

    // Manager approves plan -> Purchasing Staff gets notified
    $this->actingAs($manager)
        ->postJson("/api/purchase-plans/{$planId}/approve", [
            'tanggal_beli' => today()->addDay()->toDateString(),
        ])
        ->assertOk();

    $this->assertDatabaseHas('user_notifications', [
        'penerima_id' => $purchasing->id,
        'purchase_plan_id' => $planId,
    ]);

    // Purchasing Staff can now view the approved plan
    $this->actingAs($purchasing)->getJson("/api/purchase-plans/{$planId}")->assertOk();

    // Purchasing Staff creates supplier
    $this->actingAs($purchasing)
        ->postJson('/api/suppliers', [
            'supplier_id' => 'SUP901',
            'nama_supplier' => 'PT Sumber Pangan',
            'lama_pengiriman' => 1,
            'kontak' => '08123456789',
        ])
        ->assertCreated();

    // Purchasing Staff creates PO linked to approved plan
    $this->actingAs($purchasing)
        ->postJson('/api/purchases', [
            'purchase_id' => 'PUR1000000000001',
            'supplier_id' => 'SUP901',
            'purchase_plan_id' => $planId,
            'tanggal_pembelian' => today()->toDateString(),
            'details' => [
                [
                    'purchase_detail_id' => 'PDT1000000000001',
                    'ingredient_id' => 'ING901',
                    'jumlah' => 10,
                    'harga_satuan' => 45000,
                ],
            ],
        ])
        ->assertCreated();

    // Receiving goods without batch_id or tanggal_kedaluwarsa fails validation
    $this->actingAs($purchasing)
        ->postJson('/api/inventory-batches', [
            'ingredient_id' => 'ING901',
            'jumlah_stok' => 10,
            'tanggal_masuk' => today()->toDateString(),
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['batch_id', 'tanggal_kedaluwarsa']);

    // Receiving goods with valid batch_id and tanggal_kedaluwarsa succeeds
    $this->actingAs($purchasing)
        ->postJson('/api/inventory-batches', [
            'batch_id' => 'IBT1000000000001',
            'ingredient_id' => 'ING901',
            'jumlah_stok' => 10,
            'tanggal_masuk' => today()->toDateString(),
            'tanggal_kedaluwarsa' => today()->addDays(5)->toDateString(),
        ])
        ->assertCreated();
});

test('manager can create and update master ingredients while non-manager roles are forbidden', function () {
    $manager = makeRoleUser(Role::MANAGER);
    $kitchen = makeRoleUser(Role::KITCHEN_STAFF);
    $purchasing = makeRoleUser(Role::PURCHASING_STAFF);
    $kasir = makeRoleUser(Role::KASIR);

    $this->actingAs($manager)
        ->postJson('/api/ingredients', [
            'ingredient_id' => 'ING777',
            'nama_bahan' => 'Bawang Merah',
            'satuan' => 'kg',
            'umur_simpan_hari' => 14,
            'faktor_susut' => 0.05,
        ])
        ->assertCreated()
        ->assertJson([
            'ingredient_id' => 'ING777',
            'nama_bahan' => 'Bawang Merah',
            'satuan' => 'kg',
            'umur_simpan_hari' => 14,
        ]);

    $this->actingAs($manager)
        ->patchJson('/api/ingredients/ING777', [
            'nama_bahan' => 'Bawang Merah Kupas',
            'satuan' => 'gram',
            'umur_simpan_hari' => 7,
            'faktor_susut' => 0.1,
        ])
        ->assertOk()
        ->assertJson([
            'ingredient_id' => 'ING777',
            'nama_bahan' => 'Bawang Merah Kupas',
            'satuan' => 'gram',
            'umur_simpan_hari' => 7,
        ]);

    foreach ([$kitchen, $purchasing, $kasir] as $nonManager) {
        $this->actingAs($nonManager)
            ->postJson('/api/ingredients', [
                'ingredient_id' => 'ING778',
                'nama_bahan' => 'Garam',
                'satuan' => 'kg',
                'umur_simpan_hari' => 30,
                'faktor_susut' => 0,
            ])
            ->assertForbidden();

        $this->actingAs($nonManager)
            ->patchJson('/api/ingredients/ING777', [
                'nama_bahan' => 'Unauthorized Edit',
            ])
            ->assertForbidden();
    }
});

test('purchasing staff receives notifications on dashboard and other roles cannot access them', function () {
    $purchasing = makeRoleUser(Role::PURCHASING_STAFF);
    $manager = makeRoleUser(Role::MANAGER);
    $otherUser = makeRoleUser(Role::KASIR);

    $notificationId = DB::table('user_notifications')->insertGetId([
        'penerima_id' => $purchasing->id,
        'pesan' => 'Purchase plan #1 telah disetujui Manager.',
        'sudah_dibaca' => false,
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    $this->actingAs($purchasing)
        ->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('dashboard')
            ->has('notifications', 1)
            ->where('notifications.0.id', $notificationId)
            ->where('notifications.0.sudah_dibaca', false)
        );

    $this->actingAs($manager)
        ->get('/dashboard?tab=notifications')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('dashboard')
            ->has('notifications', 0)
        );

    $this->actingAs($otherUser)
        ->patchJson("/api/notifications/{$notificationId}/read")
        ->assertForbidden();

    $this->actingAs($manager)
        ->patchJson("/api/notifications/{$notificationId}/read")
        ->assertForbidden();

    $this->actingAs($purchasing)
        ->patchJson("/api/notifications/{$notificationId}/read")
        ->assertOk()
        ->assertJson([
            'id' => $notificationId,
            'sudah_dibaca' => true,
        ]);

    $this->assertDatabaseHas('user_notifications', [
        'id' => $notificationId,
        'sudah_dibaca' => true,
    ]);
});
