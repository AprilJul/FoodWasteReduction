<?php

namespace App\Http\Requests\Forecasting;

use App\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;

final class CalculateMapeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->hasAnyRole(Role::MANAGER);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'penjualan_aktual' => ['required', 'integer', 'min:0'],
        ];
    }
}
