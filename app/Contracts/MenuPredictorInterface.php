<?php

namespace App\Contracts;

use App\DTO\PredictionResult;
use App\Models\Menu;
use Carbon\CarbonInterface;

interface MenuPredictorInterface
{
    public function predict(Menu $menu, CarbonInterface $targetDate, float $alpha = 0.3): PredictionResult;
}
