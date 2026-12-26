<?php

namespace App\DTO;

final readonly class PredictionResult
{
    public function __construct(
        public float $levelPermintaan,
        public float $indeksHari,
        public float $prediksiPorsi,
        public string $source,
        public float $baselinePrediksiPorsi,
        public ?string $reasoning = null,
        public ?string $model = null,
        public ?string $fallbackReason = null,
    ) {}

    /** @return array<string, mixed> */
    public function toMetaArray(): array
    {
        return [
            'source' => $this->source,
            'model' => $this->model,
            'baseline_prediksi_porsi' => $this->baselinePrediksiPorsi,
            'difference_from_baseline' => round($this->prediksiPorsi - $this->baselinePrediksiPorsi, 4),
            'reasoning' => $this->reasoning,
            'fallback_reason' => $this->fallbackReason,
        ];
    }
}
