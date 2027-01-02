<?php

namespace App\Services\Forecasting;

use App\Contracts\MenuPredictorInterface;
use App\DTO\PredictionResult;
use App\Models\Menu;
use App\Models\SpecialDay;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Throwable;

final class GeminiMenuPredictor implements MenuPredictorInterface
{
    public function __construct(
        private readonly ExponentialSmoothingPredictor $baseline,
    ) {}

    public function predict(Menu $menu, CarbonInterface $targetDate, float $alpha = 0.3): PredictionResult
    {
        $baselineResult = $this->baseline->predict($menu, $targetDate, $alpha);

        $apiKey = trim((string) config('services.gemini.api_key', ''));
        $model = trim((string) config('services.gemini.model', 'gemini-2.5-flash'));
        $baseUrl = rtrim((string) config('services.gemini.base_url', 'https://generativelanguage.googleapis.com/v1beta'), '/');
        $timeout = max(5, (int) config('services.gemini.timeout', 20));

        if ($apiKey === '') {
            return $this->fallback($baselineResult, 'missing_api_key');
        }

        $target = CarbonImmutable::parse($targetDate);
        $context = $this->buildContext($menu, $target, $baselineResult);

        try {
            $response = Http::timeout($timeout)
                ->acceptJson()
                ->withHeaders(['x-goog-api-key' => $apiKey])
                ->post("{$baseUrl}/models/{$model}:generateContent", [
                    'contents' => [
                        [
                            'role' => 'user',
                            'parts' => [
                                ['text' => $this->buildPrompt($context)],
                            ],
                        ],
                    ],
                    'generationConfig' => [
                        'temperature' => 0.2,
                        'responseMimeType' => 'application/json',
                    ],
                ]);
        } catch (ConnectionException) {
            return $this->fallback($baselineResult, 'timeout_or_network_error');
        } catch (Throwable) {
            return $this->fallback($baselineResult, 'client_error');
        }

        if ($response->status() === 429) {
            return $this->fallback($baselineResult, 'rate_limited');
        }

        if (in_array($response->status(), [401, 403], true)) {
            return $this->fallback($baselineResult, 'invalid_api_key');
        }

        if (! $response->successful()) {
            return $this->fallback($baselineResult, 'api_error_'.$response->status());
        }

        $parsed = $this->extractPrediction($response->json());
        if ($parsed === null) {
            return $this->fallback($baselineResult, 'invalid_response');
        }

        $predicted = $parsed['prediksi_porsi'];
        $maxAllowed = max(50.0, $context['max_daily_sales'] * 3.0, $baselineResult->prediksiPorsi * 3.0);

        if ($predicted < 0.0 || $predicted > $maxAllowed) {
            return $this->fallback($baselineResult, 'out_of_bounds_prediction');
        }

        return new PredictionResult(
            levelPermintaan: $baselineResult->levelPermintaan,
            indeksHari: $baselineResult->indeksHari,
            prediksiPorsi: round($predicted, 4),
            source: 'gemini',
            baselinePrediksiPorsi: $baselineResult->prediksiPorsi,
            reasoning: $parsed['alasan'],
            model: $model,
        );
    }

    /**
     * @return array{
     *     menu_id: string,
     *     nama_menu: string,
     *     target_date: string,
     *     target_day_name: string,
     *     is_special_day: bool,
     *     recent_sales: array<string, float>,
     *     max_daily_sales: float,
     *     recent_waste_total: float,
     *     baseline_prediksi_porsi: float,
     *     baseline_level: float,
     *     baseline_indeks_hari: float
     * }
     */
    private function buildContext(Menu $menu, CarbonImmutable $target, PredictionResult $baseline): array
    {
        $start = $target->subDays(56)->startOfDay();
        $end = $target->subDay()->endOfDay();
        $sales = DB::table('order_details')
            ->join('orders', 'orders.order_id', '=', 'order_details.order_id')
            ->where('order_details.menu_id', $menu->menu_id)
            ->where('orders.status_pesanan', 'SELESAI')
            ->whereBetween('orders.tanggal_waktu', [$start, $end])
            ->selectRaw('DATE(orders.tanggal_waktu) as tanggal, SUM(order_details.jumlah_porsi) as porsi')
            ->groupByRaw('DATE(orders.tanggal_waktu)')
            ->orderBy('tanggal')
            ->pluck('porsi', 'tanggal')
            ->map(fn ($value): float => (float) $value)
            ->all();

        $ingredientIds = DB::table('recipe_details')
            ->where('menu_id', $menu->menu_id)
            ->pluck('ingredient_id');

        $recentWaste = $ingredientIds->isEmpty()
            ? 0.0
            : round((float) DB::table('waste_records')
                ->join('ingredients', 'ingredients.ingredient_id', '=', 'waste_records.ingredient_id')
                ->whereIn('waste_records.ingredient_id', $ingredientIds)
                ->whereBetween('waste_records.tanggal', [
                    $target->subDays(30)->toDateString(),
                    $target->subDay()->toDateString(),
                ])
                ->selectRaw("COALESCE(SUM(CASE WHEN LOWER(TRIM(COALESCE(ingredients.satuan, ''))) IN ('g', 'gr', 'gram', 'ml') THEN waste_records.jumlah_terbuang / 1000.0 WHEN LOWER(TRIM(COALESCE(ingredients.satuan, ''))) = 'mg' THEN waste_records.jumlah_terbuang / 1000000.0 WHEN LOWER(TRIM(COALESCE(ingredients.satuan, ''))) = 'ons' THEN waste_records.jumlah_terbuang / 10.0 ELSE waste_records.jumlah_terbuang END), 0) as total")
                ->value('total'), 4);

        $maxSales = $sales === [] ? 0.0 : max($sales);

        return [
            'menu_id' => $menu->menu_id,
            'nama_menu' => $menu->nama_menu,
            'target_date' => $target->toDateString(),
            'target_day_name' => $target->englishDayOfWeek,
            'is_special_day' => SpecialDay::isSpecialDay($target),
            'recent_sales' => $sales,
            'max_daily_sales' => $maxSales,
            'recent_waste_total' => $recentWaste,
            'baseline_prediksi_porsi' => round($baseline->prediksiPorsi, 4),
            'baseline_level' => round($baseline->levelPermintaan, 4),
            'baseline_indeks_hari' => round($baseline->indeksHari, 4),
        ];
    }

    /** @param array<string, mixed> $context */
    private function buildPrompt(array $context): string
    {
        $jsonContext = (string) json_encode($context, JSON_PRETTY_PRINT);

        return <<<PROMPT
You are a restaurant demand forecasting assistant for a FoodWaste Reduction System (FRS).
Predict the daily serving demand (prediksi_porsi) for the target menu and date using ONLY the provided historical database context.
Rules:
1. Return valid JSON with exactly two keys: "prediksi_porsi" (non-negative number) and "alasan" (short Indonesian explanation, max 200 chars).
2. Keep the prediction realistic relative to historical daily sales and the statistical baseline to avoid food waste and stockouts.
3. Do not invent external facts not present in the context.

Context:
{$jsonContext}
PROMPT;
    }

    /** @return array{prediksi_porsi: float, alasan: string}|null */
    private function extractPrediction(mixed $payload): ?array
    {
        if (! is_array($payload)) {
            return null;
        }

        $text = data_get($payload, 'candidates.0.content.parts.0.text');
        if (! is_string($text) || trim($text) === '') {
            return null;
        }

        $decoded = json_decode(trim($text), true);
        if (! is_array($decoded) || ! isset($decoded['prediksi_porsi']) || ! is_numeric($decoded['prediksi_porsi'])) {
            return null;
        }

        $alasan = isset($decoded['alasan']) && is_string($decoded['alasan'])
            ? mb_substr(trim($decoded['alasan']), 0, 250)
            : 'Prediksi dihasilkan oleh Gemini AI berdasarkan histori penjualan.';

        return [
            'prediksi_porsi' => (float) $decoded['prediksi_porsi'],
            'alasan' => $alasan,
        ];
    }

    private function fallback(PredictionResult $baseline, string $reason): PredictionResult
    {
        return new PredictionResult(
            levelPermintaan: $baseline->levelPermintaan,
            indeksHari: $baseline->indeksHari,
            prediksiPorsi: $baseline->prediksiPorsi,
            source: 'baseline',
            baselinePrediksiPorsi: $baseline->prediksiPorsi,
            reasoning: $baseline->reasoning,
            model: $baseline->model,
            fallbackReason: $reason,
        );
    }
}
