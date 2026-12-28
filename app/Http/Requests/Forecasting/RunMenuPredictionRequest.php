<?php

namespace App\Http\Requests\Forecasting;

use App\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;

final class RunMenuPredictionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->hasAnyRole(Role::MANAGER);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'prediction_id' => ['required', 'string', 'size:16', 'regex:/^MPR\d{13}$/', 'unique:menu_predictions,prediction_id'],
            'tanggal' => ['required', 'date', 'after_or_equal:today'],
            'alpha' => ['required', 'numeric', 'gt:0', 'lte:1'],
        ];
    }
}
