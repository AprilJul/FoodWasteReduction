<?php

namespace App\Http\Requests\Ingredients;

use App\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;

final class ReduceFefoStockRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->hasAnyRole(Role::KITCHEN_STAFF);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'jumlah' => ['required', 'numeric', 'gt:0'],
        ];
    }
}
