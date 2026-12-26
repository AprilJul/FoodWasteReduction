<?php

use App\Enums\OrderStatus;
use App\Enums\Role;
use App\Models\Ingredient;
use App\Models\Menu;
use App\Models\Order;
use App\Models\OrderDetail;
use App\Models\RecipeDetail;
use App\Models\SpecialDay;
use App\Models\User;
use App\Services\Forecasting\ExponentialSmoothingPredictor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

uses(RefreshDatabase::class);

function seedForecastMenuWithHistory(): array
{
    $manager = User::factory()->create(['role' => Role::MANAGER]);

    $ingredient = Ingredient::query()->create([
        'ingredient_id' => 'ING010',
        'nama_bahan' => 'Daging Ayam',
        'satuan' => 'kg',
        'umur_simpan_hari' => 5,
        'faktor_susut' => 0.1,
    ]);

    $menu = Menu::query()->create([
        'menu_id' => 'MNU0000000000010',
        'nama_menu' => 'Ayam Teriyaki',
        'harga_jual' => 38000,
        'status_aktif' => true,
    ]);

    RecipeDetail::query()->create([
        'recipe_detail_id' => 'RCP010',
        'menu_id' => $menu->menu_id,
        'ingredient_id' => $ingredient->ingredient_id,
        'jumlah_per_porsi' => 0.2,
    ]);

    foreach ([1, 2, 6, 13] as $index => $daysAgo) {
        $orderId = sprintf('ORD00000000001%02d', $index + 1);
        $detailId = sprintf('ODT00000000001%02d', $index + 1);

        Order::query()->create([
            'order_id' => $orderId,
            'tanggal_waktu' => today()->subDays($daysAgo)->setTime(12, 0),
            'status_pesanan' => OrderStatus::SELESAI,
            'created_by' => $manager->id,
        ]);

        OrderDetail::query()->create([
            'order_detail_id' => $detailId,
            'order_id' => $orderId,
            'menu_id' => $menu->menu_id,
            'jumlah_porsi' => 20,
        ]);
    }

    return [$manager, $menu];
}

test('baseline predictor is deterministic and excludes special days from baseline average', function () {
    [, $menu] = seedForecastMenuWithHistory();

    $predictor = new ExponentialSmoothingPredictor;
    $first = $predictor->predict($menu, today()->addDay(), 0.3);
    $second = $predictor->predict($menu, today()->addDay(), 0.3);

    expect($first->source)->toBe('baseline')
        ->and($first->prediksiPorsi)->toBe($second->prediksiPorsi)
        ->and($first->prediksiPorsi)->toBeGreaterThan(0.0);

    SpecialDay::query()->create([
        'tanggal' => today()->subDay()->toDateString(),
        'keterangan' => 'Hari Libur Khusus',
    ]);

    $withSpecialDay = $predictor->predict($menu, today()->addDay(), 0.3);
    expect($withSpecialDay->prediksiPorsi)->not->toBe($first->prediksiPorsi);
});

test('prediction endpoint rejects menu with no completed sales history', function () {
    $manager = User::factory()->create(['role' => Role::MANAGER]);
    $menu = Menu::query()->create([
        'menu_id' => 'MNU0000000000099',
        'nama_menu' => 'Menu Baru',
        'harga_jual' => 20000,
        'status_aktif' => true,
    ]);

    $this->actingAs($manager)
        ->postJson("/api/menus/{$menu->menu_id}/predictions", [
            'prediction_id' => 'MPR0000000000099',
            'tanggal' => today()->addDay()->toDateString(),
            'alpha' => 0.3,
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['history']);
});

test('Gemini predictor integrates structured JSON response and compares against baseline', function () {
    [$manager, $menu] = seedForecastMenuWithHistory();

    config()->set('services.gemini.api_key', 'test-fake-key');
    config()->set('services.gemini.model', 'gemini-2.5-flash');

    Http::fake([
        'https://generativelanguage.googleapis.com/*' => Http::response([
            'candidates' => [
                [
                    'content' => [
                        'parts' => [
                            ['text' => json_encode(['prediksi_porsi' => 18.5, 'alasan' => 'Permintaan stabil dalam 2 minggu terakhir.'])],
                        ],
                    ],
                ],
            ],
        ], 200),
    ]);

    $response = $this->actingAs($manager)
        ->postJson("/api/menus/{$menu->menu_id}/predictions", [
            'prediction_id' => 'MPR0000000000101',
            'tanggal' => today()->addDay()->toDateString(),
            'alpha' => 0.3,
        ]);

    $response->assertCreated()
        ->assertJsonPath('prediction.prediksi_porsi', 18.5)
        ->assertJsonPath('meta.source', 'gemini')
        ->assertJsonPath('meta.model', 'gemini-2.5-flash')
        ->assertJsonPath('meta.fallback_reason', null)
        ->assertJsonStructure([
            'prediction',
            'ingredient_requirements',
            'meta' => ['source', 'model', 'baseline_prediksi_porsi', 'difference_from_baseline', 'reasoning', 'fallback_reason'],
        ]);

    Http::assertSent(fn ($request) => $request->hasHeader('x-goog-api-key', 'test-fake-key'));
});

test('Gemini predictor falls back to baseline when API key is missing, rate limited, invalid, timed out, or out of bounds', function (string $scenario, string $expectedFallback) {
    [$manager, $menu] = seedForecastMenuWithHistory();

    config()->set('services.gemini.api_key', $scenario === 'missing_key' ? '' : 'test-fake-key');

    if ($scenario === 'rate_limit') {
        Http::fake(['*' => Http::response(['error' => 'quota exceeded'], 429)]);
    } elseif ($scenario === 'invalid_key') {
        Http::fake(['*' => Http::response(['error' => 'unauthorized'], 401)]);
    } elseif ($scenario === 'server_error') {
        Http::fake(['*' => Http::response(['error' => 'internal error'], 500)]);
    } elseif ($scenario === 'timeout') {
        Http::fake(fn () => throw new ConnectionException('Connection timed out'));
    } elseif ($scenario === 'malformed_json') {
        Http::fake(['*' => Http::response([
            'candidates' => [['content' => ['parts' => [['text' => 'not valid json']]]]],
        ], 200)]);
    } elseif ($scenario === 'out_of_bounds') {
        Http::fake(['*' => Http::response([
            'candidates' => [['content' => ['parts' => [['text' => json_encode(['prediksi_porsi' => 999999, 'alasan' => 'unreal'])]]]]],
        ], 200)]);
    }

    $response = $this->actingAs($manager)
        ->postJson("/api/menus/{$menu->menu_id}/predictions", [
            'prediction_id' => 'MPR0000000000201',
            'tanggal' => today()->addDay()->toDateString(),
            'alpha' => 0.3,
        ]);

    $response->assertCreated()
        ->assertJsonPath('meta.source', 'baseline')
        ->assertJsonPath('meta.fallback_reason', $expectedFallback);
})->with([
    'missing API key' => ['missing_key', 'missing_api_key'],
    'HTTP 429 rate limit' => ['rate_limit', 'rate_limited'],
    'HTTP 401 invalid key' => ['invalid_key', 'invalid_api_key'],
    'HTTP 500 server error' => ['server_error', 'api_error_500'],
    'network timeout' => ['timeout', 'timeout_or_network_error'],
    'malformed JSON' => ['malformed_json', 'invalid_response'],
    'out of bounds prediction' => ['out_of_bounds', 'out_of_bounds_prediction'],
]);
