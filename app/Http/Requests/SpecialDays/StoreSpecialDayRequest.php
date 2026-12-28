<?php

namespace App\Http\Requests\SpecialDays;

use App\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;

final class StoreSpecialDayRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->hasAnyRole(Role::MANAGER);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'tanggal' => ['required', 'date', 'unique:special_days,tanggal'],
            'keterangan' => ['required', 'string', 'max:255'],
        ];
    }
}
